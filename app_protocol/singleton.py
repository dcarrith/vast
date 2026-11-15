"""Singleton (plot-NFT) state resolution and reward absorption.

Ported from the chia reference pool (``reference/pool/singleton.py``) and
adapted to the chia-blockchain 2.7.3 API:

* ``CoinRecord`` / ``SpendBundle`` / ``CoinSpend`` are imported from ``chia_rs``
  (they moved out of ``chia.types.*`` in the 2.7.x reorganization).
* ``get_most_recent_singleton_coin_from_coin_spend`` now takes only the
  ``CoinSpend`` (no genesis/launcher args).
* ``create_absorb_spend`` returns ``list[CoinSpend]``.

The functions here are framework-agnostic and operate on a ``FullNodeRpcClient``
plus an optional ``WalletRpcClient`` (for fee announcements).
"""

from __future__ import annotations

import logging
from typing import List, Optional, Tuple

from chia.consensus.coinbase import pool_parent_id
from chia.full_node.full_node_rpc_client import FullNodeRpcClient
from chia.pools.pool_puzzles import (
    create_absorb_spend,
    create_full_puzzle,
    get_delayed_puz_info_from_launcher_spend,
    get_most_recent_singleton_coin_from_coin_spend,
    launcher_id_to_p2_puzzle_hash,
    pool_state_to_inner_puzzle,
    solution_to_pool_state,
)
from chia.pools.pool_wallet import PoolSingletonState
from chia.pools.pool_wallet_info import PoolState
from chia.types.blockchain_format.coin import Coin
from chia.types.blockchain_format.program import Program
from chia_rs.sized_bytes import bytes32
from chia_rs.sized_ints import uint32, uint64
from chia.wallet.conditions import AssertCoinAnnouncement, Condition
from chia.wallet.util.tx_config import DEFAULT_TX_CONFIG
from chia.wallet.wallet_rpc_client import WalletRpcClient
from chia.wallet.wallet_request_types import Addition, CreateSignedTransaction

from chia_rs import CoinRecord, CoinSpend, G2Element, SpendBundle

from .record import FarmerRecord

log = logging.getLogger(__name__)


async def get_coin_spend(
    node_rpc_client: FullNodeRpcClient, coin_record: CoinRecord
) -> Optional[CoinSpend]:
    """Fetch the ``CoinSpend`` for a spent coin, or ``None`` if unspent."""
    if coin_record.spent_block_index == 0:
        return None
    return await node_rpc_client.get_puzzle_and_solution(
        coin_record.coin.name(), coin_record.spent_block_index
    )


def validate_puzzle_hash(
    launcher_id: bytes32,
    delay_puzzle_hash: bytes32,
    delay_time: uint64,
    pool_state: PoolState,
    outer_puzzle_hash: bytes32,
    genesis_challenge: bytes32,
) -> bool:
    """Check that ``outer_puzzle_hash`` is the singleton tip implied by ``pool_state``."""
    inner_puzzle: Program = pool_state_to_inner_puzzle(
        pool_state, launcher_id, genesis_challenge, delay_time, delay_puzzle_hash
    )
    new_full_puzzle: Program = create_full_puzzle(inner_puzzle, launcher_id)
    return new_full_puzzle.get_tree_hash() == outer_puzzle_hash


async def get_singleton_state(
    node_rpc_client: FullNodeRpcClient,
    launcher_id: bytes32,
    farmer_record: Optional[FarmerRecord],
    peak_height: uint32,
    confirmation_security_threshold: int,
    genesis_challenge: bytes32,
) -> Optional[Tuple[CoinSpend, PoolState, PoolState]]:
    """Walk the singleton lineage and return
    ``(buried_tip_spend, buried_tip_state, current_tip_state)``.

    Returns ``None`` when the singleton is invalid / does not exist.
    """
    last_spend: Optional[CoinSpend]
    try:
        if farmer_record is None:
            launcher_coin: Optional[CoinRecord] = await node_rpc_client.get_coin_record_by_name(
                launcher_id
            )
            if launcher_coin is None:
                log.warning("Can not find genesis coin %s", launcher_id)
                return None
            if launcher_coin.spent_block_index == 0:
                log.warning("Genesis coin %s not spent", launcher_id)
                return None

            last_spend = await get_coin_spend(node_rpc_client, launcher_coin)
            if last_spend is None:
                raise RuntimeError(
                    f"Failed to get_coin_spend for singleton {launcher_coin}"
                )
            delay_time, delay_puzzle_hash = get_delayed_puz_info_from_launcher_spend(last_spend)
            saved_state = solution_to_pool_state(last_spend)
            if saved_state is None:
                raise RuntimeError(f"Failed to decode PoolState from launcher spend {last_spend}")
        else:
            assert farmer_record.singleton_tip is not None
            last_spend = farmer_record.singleton_tip
            saved_state = farmer_record.singleton_tip_state
            assert saved_state is not None
            delay_time = farmer_record.delay_time
            delay_puzzle_hash = farmer_record.delay_puzzle_hash

        saved_spend = last_spend
        last_not_none_state: PoolState = saved_state

        while True:
            next_coin: Optional[Coin] = get_most_recent_singleton_coin_from_coin_spend(last_spend)
            if next_coin is None:
                # This means the singleton is invalid
                return None
            next_coin_record: Optional[CoinRecord] = await node_rpc_client.get_coin_record_by_name(
                next_coin.name()
            )
            if next_coin_record is None:
                return None

            if next_coin_record.spent_block_index == 0:
                if not validate_puzzle_hash(
                    launcher_id,
                    delay_puzzle_hash,
                    delay_time,
                    last_not_none_state,
                    next_coin_record.coin.puzzle_hash,
                    genesis_challenge,
                ):
                    log.warning("Invalid singleton puzzle_hash for %s", launcher_id)
                    return None
                break

            last_spend = await get_coin_spend(node_rpc_client, next_coin_record)
            if last_spend is None:
                return None

            pool_state: Optional[PoolState] = solution_to_pool_state(last_spend)
            if pool_state is not None:
                last_not_none_state = pool_state
            if peak_height - confirmation_security_threshold >= next_coin_record.spent_block_index:
                # There is a state transition, and it is sufficiently buried
                saved_spend = last_spend
                saved_state = last_not_none_state

        return saved_spend, saved_state, last_not_none_state
    except Exception:  # noqa: BLE001 - surface a clean None like the reference
        log.exception("Error getting singleton state for %s", launcher_id)
        return None


def get_farmed_height(
    reward_coin_record: CoinRecord, genesis_challenge: bytes32
) -> Optional[uint32]:
    """Return the height at which ``reward_coin_record`` was a pool coinbase reward,
    otherwise ``None``.
    """
    for block_index in range(
        reward_coin_record.confirmed_block_index,
        reward_coin_record.confirmed_block_index - 128,
        -1,
    ):
        if block_index < 0:
            break
        pool_parent = pool_parent_id(uint32(block_index), genesis_challenge)
        if pool_parent == reward_coin_record.coin.parent_coin_info:
            return uint32(block_index)
    return None


async def create_absorb_transaction(
    node_rpc_client: FullNodeRpcClient,
    farmer_record: FarmerRecord,
    peak_height: uint32,
    reward_coin_records: List[CoinRecord],
    genesis_challenge: bytes32,
    fee_amount: uint64 = uint64(0),
    wallet_rpc_client: Optional[WalletRpcClient] = None,
    fee_target_puzzle_hash: Optional[bytes32] = None,
) -> Optional[SpendBundle]:
    """Build the ``SpendBundle`` that absorbs the given pool-reward coins into the
    pool's payout via the singleton's absorb spend.
    """
    singleton_state_tuple = await get_singleton_state(
        node_rpc_client,
        farmer_record.launcher_id,
        farmer_record,
        peak_height,
        0,
        genesis_challenge,
    )
    if singleton_state_tuple is None:
        log.info("Invalid singleton %s.", farmer_record.launcher_id)
        return None
    last_spend, last_state, last_state_2 = singleton_state_tuple
    # Using 0 as the security threshold, buried state == latest state
    assert last_state == last_state_2

    if last_state.state == PoolSingletonState.SELF_POOLING.value:
        log.info("Don't try to absorb from former farmer %s.", farmer_record.launcher_id)
        return None

    launcher_coin_record = await node_rpc_client.get_coin_record_by_name(
        farmer_record.launcher_id
    )
    if launcher_coin_record is None:
        return None
    coin_announcements: Tuple[Condition, ...] = tuple()

    all_spends: List[CoinSpend] = []
    for reward_coin_record in reward_coin_records:
        found_block_index = get_farmed_height(reward_coin_record, genesis_challenge)
        if not found_block_index:
            log.info(
                "Received reward %s that is not a pool reward.", reward_coin_record.coin
            )
            continue
        absorb_spend: List[CoinSpend] = create_absorb_spend(
            last_spend,
            last_state,
            launcher_coin_record.coin,
            found_block_index,
            genesis_challenge,
            farmer_record.delay_time,
            farmer_record.delay_puzzle_hash,
        )
        if fee_amount > 0:
            coin_announcements = (
                *coin_announcements,
                AssertCoinAnnouncement(asserted_id=reward_coin_record.coin.name(), asserted_msg=b"$"),
            )
        last_spend = absorb_spend[0]
        all_spends += absorb_spend

    if len(coin_announcements) > 0:
        assert wallet_rpc_client is not None
        signed_transaction = await wallet_rpc_client.create_signed_transactions(
            CreateSignedTransaction(
                fee=uint64(fee_amount * len(coin_announcements)),
                allow_unsynced=False,
                additions=[Addition(amount=uint64(1), puzzle_hash=fee_target_puzzle_hash)],
                coin_announcements=[],
                puzzle_announcements=[],
            ),
            tx_config=DEFAULT_TX_CONFIG,
            extra_conditions=(*coin_announcements,),
        )
        fee_spend_bundle = signed_transaction.signed_tx.spend_bundle
    else:
        fee_spend_bundle = None

    if len(all_spends) == 0:
        return None

    spend_bundle = SpendBundle(all_spends, G2Element())
    if fee_spend_bundle is not None:
        spend_bundle = SpendBundle.aggregate([spend_bundle, fee_spend_bundle])

    return spend_bundle
