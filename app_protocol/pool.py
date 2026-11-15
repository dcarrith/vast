"""Pool protocol engine — the pool's core state machine.

Ported from the chia reference pool (``reference/pool/pool.py``) and adapted to
the chia-blockchain **2.7.3** runtime + the ``app_protocol`` package layout:

* Persistence is :class:`app_protocol.store.PoolStore` (SQLite / aiosqlite).
* Singleton resolution + reward absorption is :mod:`app_protocol.singleton`.
* RPC clients come from :mod:`app_protocol.rpc` (2.7.3 layout).
* Consensus constants via :mod:`app_protocol.constants` (network genesis).
* Per-farmer difficulty via :mod:`app_protocol.difficulty_adjustment`.

2.7.3 API changes handled here (vs. the 2.6.0 reference):

* ``calculate_iterations_quality`` now takes the full ``ConsensusConstants`` as
  its first argument (not just ``DIFFICULTY_CONSTANT_FACTOR``).
* ``verify_and_get_quality_string`` now requires ``prev_transaction_block_height``.
* ``blockchain_state["peak"]`` is a ``BlockRecord`` (``.height``,
  ``.prev_transaction_block_height``) rather than a plain dict.
* Wallet sync status is ``get_sync_status() -> GetSyncStatusResponse`` (was
  ``get_synced() -> bool``).
* ``FullNodeRpcClient`` / ``WalletRpcClient`` live under ``chia.full_node`` /
  ``chia.wallet`` (not ``chia.rpc``).
"""

from __future__ import annotations

import asyncio
import dataclasses
import logging
import time
import traceback
from math import floor
from typing import Any, Callable, Dict, List, Optional, Set, Tuple

from chia.consensus.block_rewards import calculate_pool_reward
from chia.consensus.pot_iterations import calculate_iterations_quality
from chia.pools.pool_puzzles import (
    get_delayed_puz_info_from_launcher_spend,
    get_most_recent_singleton_coin_from_coin_spend,
    launcher_id_to_p2_puzzle_hash,
)
from chia.pools.pool_wallet_info import PoolSingletonState, PoolState
from chia.protocols.pool_protocol import (
    POOL_PROTOCOL_VERSION,
    PoolErrorCode,
    PostFarmerRequest,
    PostFarmerResponse,
    PostPartialRequest,
    PostPartialResponse,
    PutFarmerRequest,
)
from chia.types.blockchain_format.coin import Coin
from chia.types.blockchain_format.proof_of_space import verify_and_get_quality_string
from chia.util.bech32m import bech32_decode, decode_puzzle_hash
from chia.util.byte_types import hexstr_to_bytes
from chia.util.hash import std_hash
from chia.util.lru_cache import LRUCache
from chia.util.streamable import Streamable, streamable
from chia.wallet.wallet_request_types import (
    Addition,
    GetTransaction,
    GetWalletBalance,
    LogIn,
    SendTransactionMulti,
)
from chia_rs import AugSchemeMPL, CoinRecord, CoinSpend, G1Element, G2Element
from chia_rs.sized_bytes import bytes32
from chia_rs.sized_ints import uint8, uint16, uint32, uint64

from .constants import build_constants, iters_limit
from .difficulty_adjustment import get_new_difficulty
from .record import FarmerRecord
from .rpc import close_client, create_node_client, create_wallet_client
from .singleton import (
    create_absorb_transaction,
    get_coin_spend,
    get_singleton_state,
)
from .store import PoolStore
from .types import PoolConfig
from .util import RequestMetadata, error_dict

# Reasonable operational defaults for values the reference pulls from its
# operator ``config.yaml``. These are overridable via ``PoolConfig`` where the
# field exists; the rest are fixed policy knobs (documented per-constant).
_PARTIAL_CONFIRMATION_DELAY = 1800  # seconds; reorg-safety delay before crediting points
_COLLECT_INTERVAL = 120  # seconds between pool-reward scans
_PAYMENT_INTERVAL = 120  # seconds between payout-creation passes
_DEFAULT_CLAIM_FEE = 0  # mojo fee to attach when claiming a block reward

# Chia 3.0 Proof of Space 2.0 (CHIP-0048) & chia plots create2 (PR #21430) constants:
# PoS2 plots are standardized at k=28 (~1 GiB) with wire `size == 0` and `strength` in 2..32.
# `chia plots create2` also supports even k-sizes 18..28 for testing.
POS2_K_SIZE = uint8(28)
POS2_MIN_K_SIZE = uint8(18)
POS2_MIN_STRENGTH = uint8(2)
POS2_MAX_STRENGTH = uint8(32)


@streamable
@dataclasses.dataclass(frozen=True)
class PutFarmerPayloadBackCompat(Streamable):
    """5-field V1 PUT /farmer payload layout from chia-blockchain PR #21479.

    Chia 3.0 added ``authentication_token_v2: str = ""`` to ``PutFarmerPayload``.
    When talking to a V1 pool (``pool_config.version == 1``), post-#21479 Chia 3.0
    farmers sign ``PutFarmerPayloadBackCompat.get_hash()`` (without
    ``authentication_token_v2``) while sending the 6-field ``PutFarmerPayload``
    over the wire. Pre-#21479 Chia 3.0 farmers signed the 6-field payload hash.
    """

    launcher_id: bytes32
    authentication_token: uint64
    authentication_public_key: Optional[G1Element]
    payout_instructions: Optional[str]
    suggested_difficulty: Optional[uint64]


def verify_put_farmer_signature(
    owner_pubkey: G1Element,
    payload: Any,
    signature: Optional[G2Element],
) -> bool:
    """Verify a V1 ``PUT /farmer`` owner signature across Chia 2.x and Chia 3.0 (PR #21479).

    Accepts signatures computed over either:
    1. ``PutFarmerPayloadBackCompat`` (5 fields, no ``authentication_token_v2``) — used by
       Chia 2.x and Chia 3.0 farmers with PR #21479.
    2. 6-field ``PutFarmerPayload`` (with ``authentication_token_v2: str`` appended) — used
       by Chia 3.0 builds prior to PR #21479 or when ``payload`` is a Chia 3.0 struct.
    """
    if signature is None:
        return False

    back_compat = PutFarmerPayloadBackCompat(
        launcher_id=payload.launcher_id,
        authentication_token=payload.authentication_token,
        authentication_public_key=payload.authentication_public_key,
        payout_instructions=payload.payout_instructions,
        suggested_difficulty=payload.suggested_difficulty,
    )
    back_compat_bytes = bytes(back_compat)
    back_compat_hash = std_hash(back_compat_bytes)

    auth_token_v2 = getattr(payload, "authentication_token_v2", "") or ""
    auth_token_bytes = auth_token_v2.encode("utf-8")
    v2_extended_hash = std_hash(
        back_compat_bytes + len(auth_token_bytes).to_bytes(4, "big") + auth_token_bytes
    )

    candidate_hashes = [payload.get_hash()]
    for h in (back_compat_hash, v2_extended_hash):
        if h not in candidate_hashes:
            candidate_hashes.append(h)

    return any(AugSchemeMPL.verify(owner_pubkey, h, signature) for h in candidate_hashes)


def validate_pos_format(pos: Any) -> Optional[str]:
    """Validate ProofOfSpace format fields for both PoS1 (version=0) and Chia 3.0 PoS2 (version=1, CHIP-0048).

    Supports both canonical wire PoS2 proofs (``size == 0``, ``k=28``) and ``chia plots create2``
    test plots (even ``size`` in ``18..28``, ``strength`` in ``2..32`` per PR #21430).
    Returns ``None`` if valid, or a human-readable error string if invalid.
    """
    version = int(getattr(pos, "version", 0))
    if version not in (0, 1):
        return f"Unsupported proof of space version: {version}"
    if version == 1:
        size = int(getattr(pos, "size", 0))
        strength = int(getattr(pos, "strength", 0))
        if size != 0 and (size < int(POS2_MIN_K_SIZE) or size > int(POS2_K_SIZE) or size % 2 != 0):
            return (
                f"Invalid PoS2 plot size {size}; CHIP-0048 requires size=0 on wire "
                f"(or even k-size {int(POS2_MIN_K_SIZE)}..{int(POS2_K_SIZE)} for chia plots create2)"
            )
        if strength < int(POS2_MIN_STRENGTH) or strength > int(POS2_MAX_STRENGTH):
            return (
                f"Invalid PoS2 plot strength {strength}; strength must be between "
                f"{int(POS2_MIN_STRENGTH)} and {int(POS2_MAX_STRENGTH)} (inclusive)"
            )
    else:
        size = int(getattr(pos, "size", 0))
        if size < 18:
            return f"Invalid PoS1 plot size {size}"
    return None


def resolve_pos_param_or_size(pos: Any) -> Any:
    """Resolve the PlotParam or k-size argument for ``calculate_iterations_quality``.

    In Chia 3.0 (``chia_rs >= 0.40``), ``ProofOfSpace.param()`` returns a ``PlotParam``
    encoding either v1 ``size`` or v2 ``(plot_index, meta_group, strength)``.
    In older ``chia_rs`` builds without ``param()``, PoS2 proofs use ``POS2_K_SIZE`` (k=28).
    """
    if hasattr(pos, "param") and callable(pos.param):
        return pos.param()
    if int(getattr(pos, "version", 0)) == 1:
        return POS2_K_SIZE
    return pos.size


class PoolProtocol:
    """The pool: farmer registry, partial intake, reward collection, payouts.

    A single instance owns one :class:`PoolStore`, one full-node RPC client and
    (optionally) one wallet RPC client, and runs the background loops that make
    a Chia pool operate. The public protocol entry points (``add_farmer``,
    ``update_farmer``, ``process_partial``, ``get_farmer_info``,
    ``get_pool_info``) are the surface the HTTP layer (:mod:`app_protocol.server`)
    and the PHP bridge call into.
    """

    def __init__(
        self,
        config: PoolConfig,
        store: Optional[PoolStore] = None,
        db_path=None,
    ) -> None:
        self.config = config
        self.log = logging.getLogger("app_protocol.pool")

        # Consensus constants for the network this pool serves. The genesis
        # challenge drives plot-NFT puzzle construction + reward absorption.
        self.constants = build_constants(
            config.network,
            genesis_challenge=(
                None if not config.genesis_challenge else bytes(config.genesis_challenge).hex()
            ),
        )

        # This number is held constant and consistent for every pool on the network.
        self.iters_limit = iters_limit(self.constants)

        self.store: PoolStore = store or PoolStore(
            db_path if db_path is not None else config.db_path
        )

        # Pool identity (fixed; farmers embed these into their singletons on-chain).
        self.pool_name = config.name
        self.pool_logo_url = config.logo_url
        self.pool_description = config.description
        self.welcome_message = config.welcome_message
        self.pool_fee = config.fee
        self.relative_lock_height = uint32(config.relative_lock_height)
        self.default_target_puzzle_hash = config.target_puzzle_hash
        # Fees go to a separate key than the target hash (else they'd be paid to farmers).
        self.pool_fee_puzzle_hash = (
            config.fee_puzzle_hash if config.fee_puzzle_hash is not None else config.target_puzzle_hash
        )
        self.authentication_token_timeout = config.authentication_token_timeout

        # Difficulty policy.
        self.min_difficulty = uint64(config.minimum_difficulty)
        self.default_difficulty = uint64(config.default_difficulty)
        self.difficulty_function: Callable = get_new_difficulty
        self.number_of_partials_target = config.number_of_partials_target
        self.time_target = config.time_target

        # Partial-acceptance policy.
        self.partial_time_limit = config.partial_time_limit
        self.partial_confirmation_delay = _PARTIAL_CONFIRMATION_DELAY
        self.farmer_update_blocked: Set[bytes32] = set()
        self.farmer_update_cooldown_seconds = config.farmer_update_cooldown_seconds

        # Reward collection / payout policy.
        self.collect_pool_rewards_interval = _COLLECT_INTERVAL
        self.payment_interval = _PAYMENT_INTERVAL
        self.claim_fee = uint64(_DEFAULT_CLAIM_FEE)
        self.confirmation_security_threshold = config.confirmation_security_threshold
        self.max_additions_per_transaction = config.max_additions_per_tx
        self.min_payout = config.min_payout

        # Where the block rewards are paid to (the pool must support this forever).
        self.wallet_id = config.wallet_id

        # Scan from the start of the chain by default (operator may narrow later).
        self.scan_start_height = uint32(0)
        self.scan_p2_singleton_puzzle_hashes: Set[bytes32] = set()

        # Runtime state.
        self.recent_points_added: LRUCache = LRUCache(20000)
        self.pending_point_partials: Optional[asyncio.Queue] = None
        self.pending_payments: Optional[asyncio.Queue] = None
        self.blockchain_state: Dict[str, Any] = {"peak": None, "sync": {"synced": False}}
        self.wallet_synced = False
        self.follow_singleton_tasks: Dict[bytes32, "asyncio.Task"] = {}

        # RPC clients (created in start()).
        self.node_rpc_client = None
        self.wallet_rpc_client = None

        # Background loop tasks.
        self.confirm_partials_loop_task: Optional["asyncio.Task"] = None
        self.collect_pool_rewards_loop_task: Optional["asyncio.Task"] = None
        self.create_payment_loop_task: Optional["asyncio.Task"] = None
        self.submit_payment_loop_task: Optional["asyncio.Task"] = None
        self.get_peak_loop_task: Optional["asyncio.Task"] = None

    # ------------------------------------------------------------------ #
    # lifecycle
    # ------------------------------------------------------------------ #
    async def start(self) -> None:
        await self.store.connect()
        self.pending_point_partials = asyncio.Queue()
        self.pending_payments = asyncio.Queue()

        self.node_rpc_client = await create_node_client(self.config)
        try:
            self.wallet_rpc_client = await create_wallet_client(self.config)
        except Exception as e:  # noqa: BLE001 - wallet is optional for the core protocol
            self.log.warning("Wallet RPC unavailable (payouts disabled): %s", e)
            self.wallet_rpc_client = None

        # Initial blockchain state. The node may still be booting or syncing
        # (fresh cluster, node restart); retry with backoff instead of crashing
        # the process. If the node stays down past the k8s liveness budget the
        # pod restarts and re-enters this loop — no state is lost either way.
        _retry_delay = 5
        while True:
            try:
                self.blockchain_state = await self.node_rpc_client.get_blockchain_state()
                break
            except asyncio.CancelledError:
                raise
            except Exception as e:  # noqa: BLE001
                self.log.warning("Node RPC not ready (%s); retrying in %ss", e, _retry_delay)
                await asyncio.sleep(_retry_delay)
                _retry_delay = min(_retry_delay * 2, 60)
        if self.wallet_rpc_client is not None:
            if await self._wallet_log_in():
                balance = await self.wallet_rpc_client.get_wallet_balance(
                    GetWalletBalance(wallet_id=uint32(self.wallet_id))
                )
                self.log.info("Wallet balance: %s", balance)

        self.scan_p2_singleton_puzzle_hashes = await self.store.get_pay_to_singleton_phs()

        self.confirm_partials_loop_task = asyncio.create_task(self.confirm_partials_loop())
        self.collect_pool_rewards_loop_task = asyncio.create_task(self.collect_pool_rewards_loop())
        self.create_payment_loop_task = asyncio.create_task(self.create_payment_loop())
        self.submit_payment_loop_task = asyncio.create_task(self.submit_payment_loop())
        self.get_peak_loop_task = asyncio.create_task(self.get_peak_loop())
        self.log.info("PoolProtocol started (network=%s)", self.config.network)

    async def stop(self) -> None:
        for task in (
            self.confirm_partials_loop_task,
            self.collect_pool_rewards_loop_task,
            self.create_payment_loop_task,
            self.submit_payment_loop_task,
            self.get_peak_loop_task,
        ):
            if task is not None:
                task.cancel()
        close_client(self.wallet_rpc_client)
        close_client(self.node_rpc_client)
        await self.store.close()
        self.log.info("PoolProtocol stopped")

    async def _wallet_log_in(self) -> bool:
        """Log in to the wallet (2.7.3 ``log_in(LogIn(fingerprint=...))``).

        Returns True on success. The wallet is optional for the core protocol
        (partial verification, farmer add/update); it is only required for
        reward-claim fees and payouts, so a failure is logged, not fatal.
        """
        if self.wallet_rpc_client is None:
            return False
        try:
            await self.wallet_rpc_client.log_in(
                LogIn(fingerprint=uint32(self.config.wallet_fingerprint))
            )
            return True
        except Exception as e:  # noqa: BLE001
            self.log.warning("Wallet log_in failed (payouts disabled): %s", e)
            return False

    # ------------------------------------------------------------------ #
    # background loops
    # ------------------------------------------------------------------ #
    async def get_peak_loop(self) -> None:
        """Periodically refresh the full-node sync state (+ wallet sync when available)."""
        while True:
            try:
                self.blockchain_state = await self.node_rpc_client.get_blockchain_state()
            except asyncio.CancelledError:
                self.log.info("Cancelled get_peak_loop, closing")
                return
            except Exception as e:  # noqa: BLE001
                self.log.error("Unexpected error in get_peak_loop: %s", e)
            # Wallet sync is best-effort; a downed wallet must not stop peak refresh.
            if self.wallet_rpc_client is not None:
                try:
                    status = await self.wallet_rpc_client.get_sync_status()
                    self.wallet_synced = bool(getattr(status, "synced", bool(status)))
                except Exception as e:  # noqa: BLE001
                    self.wallet_synced = False
                    self.log.debug("Wallet sync status unavailable: %s", e)
            await asyncio.sleep(30)

    async def collect_pool_rewards_loop(self) -> None:
        """Scan for pool block rewards and claim them into the pool's target hash."""
        assert self.node_rpc_client
        while True:
            try:
                if not self.blockchain_state.get("sync", {}).get("synced"):
                    await asyncio.sleep(60)
                    continue

                scan_phs: List[bytes32] = list(self.scan_p2_singleton_puzzle_hashes)
                if not scan_phs:
                    await asyncio.sleep(self.collect_pool_rewards_interval)
                    continue

                peak = self.blockchain_state["peak"]
                peak_height = peak.height
                coin_records: List[CoinRecord] = (
                    await self.node_rpc_client.get_coin_records_by_puzzle_hashes(
                        scan_phs,
                        include_spent_coins=False,
                        start_height=self.scan_start_height,
                    )
                )
                self.log.info(
                    "Scanning for block rewards from %s to %s. Found: %s",
                    self.scan_start_height, peak_height, len(coin_records),
                )

                ph_to_amounts: Dict[bytes32, int] = {}
                ph_to_coins: Dict[bytes32, List[CoinRecord]] = {}
                not_buried_amounts = 0
                for cr in coin_records:
                    if not cr.coinbase:
                        self.log.info("Non coinbase coin: %s, ignoring", cr.coin)
                        continue
                    if cr.confirmed_block_index > peak_height - self.confirmation_security_threshold:
                        not_buried_amounts += cr.coin.amount
                        continue
                    ph_to_amounts[cr.coin.puzzle_hash] = ph_to_amounts.get(cr.coin.puzzle_hash, 0) + cr.coin.amount
                    ph_to_coins.setdefault(cr.coin.puzzle_hash, []).append(cr)

                farmer_records = await self.store.get_farmer_records_for_p2_singleton_phs(
                    set(ph_to_amounts.keys())
                )

                claimable = not_claimable = 0
                for rec in farmer_records:
                    amt = ph_to_amounts.get(rec.p2_singleton_puzzle_hash, 0)
                    if rec.is_pool_member:
                        claimable += amt
                    else:
                        not_claimable += amt
                if coin_records:
                    self.log.info(
                        "Claimable=%s XCH, not-claimable=%s XCH, not-buried=%s XCH",
                        claimable / 1e12, not_claimable / 1e12, not_buried_amounts / 1e12,
                    )

                for rec in farmer_records:
                    if not rec.is_pool_member:
                        continue
                    if rec.singleton_tip is None:
                        continue
                    singleton_tip: Optional[Coin] = get_most_recent_singleton_coin_from_coin_spend(rec.singleton_tip)
                    if singleton_tip is None:
                        continue
                    singleton_coin_record = await self.node_rpc_client.get_coin_record_by_name(singleton_tip.name())
                    if singleton_coin_record is None:
                        continue
                    if singleton_coin_record.spent_block_index > 0:
                        self.log.warning("Singleton coin %s is spent; will not claim", singleton_coin_record.coin.name())
                        continue

                    spend_bundle = await create_absorb_transaction(
                        self.node_rpc_client,
                        rec,
                        peak.height,
                        ph_to_coins[rec.p2_singleton_puzzle_hash],
                        self.constants.GENESIS_CHALLENGE,
                        self.claim_fee,
                        self.wallet_rpc_client,
                        self.default_target_puzzle_hash,
                    )
                    if spend_bundle is None:
                        continue
                    push_tx_response: Dict = await self.node_rpc_client.push_tx(spend_bundle)
                    tx_status = push_tx_response.get("status")
                    if tx_status == "SUCCESS":
                        self.log.info("Submitted claim tx: %s", spend_bundle.name().hex())
                    elif tx_status == "PENDING":
                        self.log.warning(
                            "Claim tx %s returned PENDING (mempool conflict / unconfirmed ancestor; will retry next cycle): %s",
                            spend_bundle.name().hex(),
                            push_tx_response,
                        )
                    else:
                        structured = push_tx_response.get("structuredError") or {}
                        structured_data = structured.get("data") if isinstance(structured, dict) else None
                        err_detail = (
                            (structured_data.get("error") if isinstance(structured_data, dict) else None)
                            or push_tx_response.get("error")
                            or push_tx_response
                        )
                        self.log.error("Error submitting claim tx %s: %s", spend_bundle.name().hex(), err_detail)
                await asyncio.sleep(self.collect_pool_rewards_interval)
            except asyncio.CancelledError:
                self.log.info("Cancelled collect_pool_rewards_loop, closing")
                return
            except Exception as e:  # noqa: BLE001
                self.log.error("Unexpected error in collect_pool_rewards_loop: %s %s", e, traceback.format_exc())
                await asyncio.sleep(self.collect_pool_rewards_interval)

    async def create_payment_loop(self) -> None:
        """Split the pool's collected funds among farmers proportional to points."""
        while True:
            try:
                if not self.blockchain_state.get("sync", {}).get("synced"):
                    self.log.warning("Not synced, waiting")
                    await asyncio.sleep(60)
                    continue
                assert self.pending_payments
                if self.pending_payments.qsize() != 0:
                    self.log.warning("Pending payments (%s), waiting", self.pending_payments.qsize())
                    await asyncio.sleep(60)
                    continue
                assert self.node_rpc_client
                self.log.info("Starting to create payment")

                coin_records: List[CoinRecord] = (
                    await self.node_rpc_client.get_coin_records_by_puzzle_hash(
                        self.default_target_puzzle_hash,
                        include_spent_coins=False,
                        start_height=self.scan_start_height,
                    )
                )
                if len(coin_records) == 0:
                    self.log.info("No funds to distribute.")
                    await asyncio.sleep(self.payment_interval)
                    continue

                total_amount_claimed = sum([c.coin.amount for c in coin_records])
                if total_amount_claimed < self.min_payout:
                    self.log.info("Not enough funds to distribute: %s, skipping", total_amount_claimed)
                    await asyncio.sleep(self.payment_interval)
                    continue

                pool_coin_amount = int(total_amount_claimed * self.pool_fee)
                amount_to_distribute = total_amount_claimed - pool_coin_amount
                self.log.info(
                    "Total=%s XCH, pool-fee=%s XCH, to-distribute=%s XCH",
                    total_amount_claimed / 1e12, pool_coin_amount / 1e12, amount_to_distribute / 1e12,
                )

                async with self.store.lock:
                    points_and_ph = await self.store.get_farmer_points_and_payout_instructions()
                    total_points = sum([pt for (_ph, pt, _lid) in points_and_ph])
                    if total_points > 0:
                        mojo_per_point = floor(amount_to_distribute / total_points)
                        self.log.info("Paying out %s mojo / point", mojo_per_point)
                        additions_sub_list: List[Dict] = [
                            {"puzzle_hash": self.pool_fee_puzzle_hash, "amount": pool_coin_amount}
                        ]
                        for ph, pt, _lid in points_and_ph:
                            if pt > 0:
                                additions_sub_list.append({"puzzle_hash": ph, "amount": pt * mojo_per_point})
                            if len(additions_sub_list) == self.max_additions_per_transaction:
                                await self.pending_payments.put(additions_sub_list.copy())
                                additions_sub_list = []
                        if len(additions_sub_list) > 0:
                            await self.pending_payments.put(additions_sub_list.copy())
                        await self.store.clear_farmer_points()
                    else:
                        self.log.info("No points for any farmer. Waiting %ss", self.payment_interval)
                await asyncio.sleep(self.payment_interval)
            except asyncio.CancelledError:
                self.log.info("Cancelled create_payment_loop, closing")
                return
            except Exception as e:  # noqa: BLE001
                self.log.error("Unexpected error in create_payment_loop: %s %s", e, traceback.format_exc())
                await asyncio.sleep(self.payment_interval)

    async def submit_payment_loop(self) -> None:
        """Submit queued payouts via the wallet and wait for confirmations."""
        while True:
            try:
                if self.wallet_rpc_client is None:
                    await asyncio.sleep(60)
                    continue
                peak = self.blockchain_state["peak"]
                peak_height = peak.height
                if not await self._wallet_log_in():
                    await asyncio.sleep(60)
                    continue
                if not self.blockchain_state.get("sync", {}).get("synced") or not self.wallet_synced:
                    self.log.warning("Waiting for wallet sync")
                    await asyncio.sleep(60)
                    continue

                assert self.pending_payments
                payment_targets = await self.pending_payments.get()
                assert len(payment_targets) > 0
                self.log.info("Submitting a payment: %s", payment_targets)

                from chia.wallet.util.tx_config import TXConfig
                from chia.consensus.default_constants import DEFAULT_CONSTANTS

                tx_config = TXConfig(
                    max_coin_amount=uint64(DEFAULT_CONSTANTS.MAX_COIN_AMOUNT),
                    min_coin_amount=uint64(0),
                    excluded_coin_amounts=[uint64(0)],
                    excluded_coin_ids=[],
                    included_coin_ids=[],
                    primary_coin=None,
                    reuse_puzhash=False,
                )
                try:
                    # 2.7.3 typed API: each {"puzzle_hash", "amount"} target becomes
                    # an Addition; puzzle_hash arrives as bytes32 (fee row) or hex str
                    # (store payout_instructions) — normalize to bytes32.
                    additions = [
                        Addition(
                            amount=uint64(target["amount"]),
                            puzzle_hash=(
                                bytes32.from_hexstr(target["puzzle_hash"])
                                if isinstance(target["puzzle_hash"], str)
                                else target["puzzle_hash"]
                            ),
                        )
                        for target in payment_targets
                    ]
                    response = await self.wallet_rpc_client.send_transaction_multi(
                        SendTransactionMulti(
                            fee=uint64(0),
                            allow_unsynced=False,
                            wallet_id=uint32(self.wallet_id),
                            additions=additions,
                        ),
                        tx_config,
                    )
                    transaction = response.transaction
                except ValueError as e:
                    self.log.error("Error making payment: %s", e)
                    await asyncio.sleep(10)
                    await self.pending_payments.put(payment_targets)
                    continue

                self.log.info("Transaction: %s", transaction)
                while (
                    not transaction.confirmed
                    or not (peak_height - transaction.confirmed_at_height) > self.confirmation_security_threshold
                ):
                    transaction = await self.wallet_rpc_client.get_transaction(
                        GetTransaction(transaction_id=transaction.name)
                    )
                    peak = self.blockchain_state["peak"]
                    peak_height = peak.height
                    if not transaction.confirmed:
                        self.log.info("Not confirmed. In mempool? %s", transaction.is_in_mempool())
                    else:
                        self.log.info("Confirmations: %s", peak_height - transaction.confirmed_at_height)
                    await asyncio.sleep(10)
                self.log.info("Successfully confirmed payments %s", payment_targets)
            except asyncio.CancelledError:
                self.log.info("Cancelled submit_payment_loop, closing")
                return
            except Exception as e:  # noqa: BLE001
                self.log.error("Unexpected error in submit_payment_loop: %s", e)
                await asyncio.sleep(60)

    async def confirm_partials_loop(self) -> None:
        """Drain accepted partials, wait out the reorg window, then credit points."""
        while True:
            try:
                assert self.pending_point_partials
                partial, time_received, points_received = await self.pending_point_partials.get()
                await asyncio.sleep(max(0, time_received + self.partial_confirmation_delay - time.time() - 5))
                asyncio.create_task(self.check_and_confirm_partial(partial, points_received))
            except asyncio.CancelledError:
                self.log.info("Cancelled confirm_partials_loop, closing")
                return
            except Exception as e:  # noqa: BLE001
                self.log.error("Unexpected error: %s", e)

    async def check_and_confirm_partial(self, partial: PostPartialRequest, points_received: uint64) -> None:
        if self.node_rpc_client is None:
            self.log.error("check_and_confirm_partial called with node_rpc_client=None")
            return
        try:
            if partial.payload.end_of_sub_slot:
                response = await self.node_rpc_client.get_recent_signage_point_or_eos(None, partial.payload.sp_hash)
                if response is None or response["reverted"]:
                    self.log.info("Partial EOS reverted: %s", partial.payload.sp_hash)
                    return
            else:
                response = await self.node_rpc_client.get_recent_signage_point_or_eos(partial.payload.sp_hash, None)
                if response is None or response["reverted"]:
                    self.log.info("Partial SP reverted: %s", partial.payload.sp_hash)
                    return

            pos_hash = partial.payload.proof_of_space.get_hash()
            if self.recent_points_added.get(pos_hash):
                self.log.info("Double signage point submitted for proof: %s", partial.payload)
                return
            self.recent_points_added.put(pos_hash, uint64(1))

            singleton_state_tuple = await self.get_and_validate_singleton_state(partial.payload.launcher_id)
            if singleton_state_tuple is None:
                self.log.info("Invalid singleton %s", partial.payload.launcher_id)
                return
            _, _, is_member = singleton_state_tuple
            if not is_member:
                self.log.info("Singleton %s is not assigned to this pool", partial.payload.launcher_id)
                return

            async with self.store.lock:
                farmer_record = await self.store.get_farmer_record(partial.payload.launcher_id)
                if farmer_record is None:
                    raise RuntimeError(f"get_farmer_record failed for {partial.payload.launcher_id}")
                assert partial.payload.proof_of_space.pool_contract_puzzle_hash == farmer_record.p2_singleton_puzzle_hash
                if farmer_record.is_pool_member:
                    await self.store.add_partial(
                        partial.payload.launcher_id, uint64(int(time.time())), points_received
                    )
                    self.log.info(
                        "Farmer %s updated points to: %s",
                        farmer_record.launcher_id, farmer_record.points + points_received,
                    )
        except Exception as e:  # noqa: BLE001
            self.log.error("Exception in confirming partial: %s %s", e, traceback.format_exc())

    # ------------------------------------------------------------------ #
    # helpers
    # ------------------------------------------------------------------ #
    async def validate_payout_instructions(self, payout_instructions: str) -> Optional[str]:
        """Return the 32-byte puzzle hash hex if the instructions are valid for this pool's network, else None."""
        cleaned = payout_instructions.strip()
        if not cleaned:
            return None
        expected_hrp = "xch" if str(self.config.network).strip().lower() == "mainnet" else "txch"
        if "1" in cleaned and not cleaned.startswith("0x") and len(cleaned) != 64:
            try:
                hrp, _data = bech32_decode(cleaned)
                if hrp != expected_hrp:
                    self.log.warning(
                        "Rejected payout address with HRP '%s' on network '%s' (expected '%s')",
                        hrp,
                        self.config.network,
                        expected_hrp,
                    )
                    return None
                ph = decode_puzzle_hash(cleaned)
                if len(ph) == 32:
                    return ph.hex()
            except (ValueError, Exception):  # noqa: BLE001 - invalid bech32m address
                return None
            return None
        try:
            if len(hexstr_to_bytes(cleaned)) == 32:
                return cleaned
        except (ValueError, Exception):  # noqa: BLE001 - not a puzzle hash
            pass
        return None

    # ------------------------------------------------------------------ #
    # protocol entry points (called by the HTTP layer / PHP bridge)
    # ------------------------------------------------------------------ #
    def get_pool_info(self) -> Dict[str, Any]:
        return {
            "name": self.pool_name,
            "logo_url": self.pool_logo_url,
            "description": self.pool_description,
            "fee": str(self.pool_fee),
            "minimum_difficulty": int(self.min_difficulty),
            "relative_lock_height": int(self.relative_lock_height),
            "protocol_version": int(POOL_PROTOCOL_VERSION),
            "target_puzzle_hash": "0x" + bytes(self.default_target_puzzle_hash).hex(),
            "authentication_token_timeout": int(self.authentication_token_timeout),
            "welcome_message": self.welcome_message,
        }

    async def get_farmer_info(self, launcher_id: bytes32) -> Optional[Dict[str, Any]]:
        """Farmer's current record (auth is enforced by the caller)."""
        record: Optional[FarmerRecord] = await self.store.get_farmer_record(launcher_id)
        if record is None:
            return None
        return {
            "authentication_public_key": "0x" + bytes(record.authentication_public_key).hex(),
            "payout_instructions": record.payout_instructions,
            "current_difficulty": int(record.difficulty),
            "current_points": int(record.points),
        }

    async def add_farmer(self, request: PostFarmerRequest, metadata: RequestMetadata) -> Dict:
        async with self.store.lock:
            farmer_record: Optional[FarmerRecord] = await self.store.get_farmer_record(
                request.payload.launcher_id
            )
            if farmer_record is not None:
                return error_dict(
                    PoolErrorCode.FARMER_ALREADY_KNOWN,
                    f"Farmer with launcher_id {request.payload.launcher_id} already known.",
                )

            singleton_state_tuple = await self.get_and_validate_singleton_state(request.payload.launcher_id)
            if singleton_state_tuple is None:
                return error_dict(
                    PoolErrorCode.INVALID_SINGLETON, f"Invalid singleton {request.payload.launcher_id}"
                )

            last_spend, last_state, is_member = singleton_state_tuple
            if is_member is None or not is_member:
                return error_dict(
                    PoolErrorCode.INVALID_SINGLETON,
                    f"Singleton {request.payload.launcher_id} is not assigned to this pool",
                )

            difficulty = (
                self.default_difficulty
                if request.payload.suggested_difficulty is None
                or request.payload.suggested_difficulty < self.min_difficulty
                else uint64(request.payload.suggested_difficulty)
            )

            puzzle_hash = await self.validate_payout_instructions(request.payload.payout_instructions)
            if puzzle_hash is None:
                return error_dict(
                    PoolErrorCode.INVALID_PAYOUT_INSTRUCTIONS,
                    "Payout instructions must be an xch address or puzzle hash. Got: "
                    f"[{request.payload.payout_instructions}]",
                )

            if not AugSchemeMPL.verify(last_state.owner_pubkey, request.payload.get_hash(), request.signature):
                return error_dict(PoolErrorCode.INVALID_SIGNATURE, f"Invalid signature: {request.signature}")

            assert self.node_rpc_client
            launcher_coin = await self.node_rpc_client.get_coin_record_by_name(request.payload.launcher_id)
            if launcher_coin is None or launcher_coin.spent_block_index == 0:
                return error_dict(PoolErrorCode.INVALID_SINGLETON, f"Invalid singleton {request.payload.launcher_id}")
            launcher_solution = await get_coin_spend(self.node_rpc_client, launcher_coin)
            if launcher_solution is None:
                return error_dict(PoolErrorCode.INVALID_SINGLETON, f"Invalid singleton {request.payload.launcher_id}")
            delay_time, delay_puzzle_hash = get_delayed_puz_info_from_launcher_spend(launcher_solution)
            if delay_time < 3600:
                return error_dict(PoolErrorCode.DELAY_TIME_TOO_SHORT, "Delay time too short, must be at least 1 hour")

            p2_singleton_puzzle_hash = launcher_id_to_p2_puzzle_hash(
                request.payload.launcher_id, delay_time, delay_puzzle_hash
            )

            farmer_record = FarmerRecord(
                request.payload.launcher_id,
                p2_singleton_puzzle_hash,
                delay_time,
                delay_puzzle_hash,
                request.payload.authentication_public_key,
                last_spend,
                last_state,
                uint64(0),
                difficulty,
                puzzle_hash,
                True,
            )
            self.scan_p2_singleton_puzzle_hashes.add(p2_singleton_puzzle_hash)
            await self.store.add_farmer_record(farmer_record, metadata)
            return PostFarmerResponse(self.welcome_message).to_json_dict()

    async def update_farmer(self, request: PutFarmerRequest, metadata: RequestMetadata) -> Dict:
        launcher_id = request.payload.launcher_id
        if launcher_id in self.farmer_update_blocked:
            return error_dict(PoolErrorCode.REQUEST_FAILED, "Cannot update farmer yet.")

        farmer_record: Optional[FarmerRecord] = await self.store.get_farmer_record(launcher_id)
        if farmer_record is None:
            return error_dict(PoolErrorCode.FARMER_NOT_KNOWN, f"Farmer with launcher_id {launcher_id} not known.")

        singleton_state_tuple = await self.get_and_validate_singleton_state(launcher_id)
        if singleton_state_tuple is None:
            return error_dict(PoolErrorCode.INVALID_SINGLETON, f"Invalid singleton {request.payload.launcher_id}")

        last_spend, last_state, is_member = singleton_state_tuple
        if is_member is None:
            return error_dict(
                PoolErrorCode.INVALID_SINGLETON, f"Singleton {request.payload.launcher_id} is not assigned to this pool"
            )

        if not verify_put_farmer_signature(last_state.owner_pubkey, request.payload, request.signature):
            return error_dict(PoolErrorCode.INVALID_SIGNATURE, f"Invalid signature {request.signature}")

        updated_record: FarmerRecord = dataclasses.replace(farmer_record)
        response_dict: Dict[str, bool] = {}
        if request.payload.authentication_public_key is not None:
            is_new_value = farmer_record.authentication_public_key != request.payload.authentication_public_key
            response_dict["authentication_public_key"] = is_new_value
            if is_new_value:
                updated_record = dataclasses.replace(
                    updated_record, authentication_public_key=request.payload.authentication_public_key
                )
        if request.payload.payout_instructions is not None:
            new_ph = await self.validate_payout_instructions(request.payload.payout_instructions)
            if new_ph is None:
                return error_dict(PoolErrorCode.INVALID_PAYOUT_INSTRUCTIONS, "Failed to validate payout instructions.")
            response_dict["payout_instructions"] = farmer_record.payout_instructions != new_ph
            if response_dict["payout_instructions"]:
                updated_record = dataclasses.replace(updated_record, payout_instructions=new_ph)

        if updated_record != farmer_record:
            self.log.info("Update farmer record to %s", updated_record)
            await self.store.add_farmer_record(updated_record, metadata)

        async def update_difficulty_later() -> None:
            await asyncio.sleep(self.farmer_update_cooldown_seconds)
            await self.store.update_difficulty(launcher_id, request.payload.suggested_difficulty)
            self.farmer_update_blocked.discard(launcher_id)
            self.log.info(
                "Updated difficulty for %s: %ss delayed to %s",
                launcher_id, self.farmer_update_cooldown_seconds, request.payload.suggested_difficulty,
            )

        if request.payload.suggested_difficulty is not None:
            is_new_value = (
                updated_record.difficulty != request.payload.suggested_difficulty
                and request.payload.suggested_difficulty >= self.min_difficulty
            )
            response_dict["suggested_difficulty"] = is_new_value
            if is_new_value:
                self.farmer_update_blocked.add(launcher_id)
                asyncio.create_task(update_difficulty_later())
        return response_dict

    async def get_and_validate_singleton_state(
        self, launcher_id: bytes32
    ) -> Optional[Tuple[CoinSpend, PoolState, bool]]:
        """Resolve the buried singleton state and whether it is assigned to this pool.

        Returns ``(buried_tip_spend, buried_tip_state, is_pool_member)`` or ``None``
        when the singleton is invalid / does not exist.
        """
        singleton_task: Optional["asyncio.Task"] = self.follow_singleton_tasks.get(launcher_id, None)
        remove_after = False
        farmer_rec: Optional[FarmerRecord] = None
        assert self.node_rpc_client
        if singleton_task is None or singleton_task.done():
            farmer_rec = await self.store.get_farmer_record(launcher_id)
            singleton_task = asyncio.create_task(
                get_singleton_state(
                    self.node_rpc_client,
                    launcher_id,
                    farmer_rec,
                    uint32(self.blockchain_state["peak"].height),
                    self.confirmation_security_threshold,
                    self.constants.GENESIS_CHALLENGE,
                )
            )
            self.follow_singleton_tasks[launcher_id] = singleton_task
            remove_after = True

        optional_result: Optional[Tuple[CoinSpend, PoolState, PoolState]] = await singleton_task
        if remove_after and launcher_id in self.follow_singleton_tasks:
            self.follow_singleton_tasks.pop(launcher_id)

        if optional_result is None:
            return None
        buried_singleton_tip, buried_singleton_tip_state, singleton_tip_state = optional_result

        is_pool_member = True
        if singleton_tip_state.target_puzzle_hash != self.default_target_puzzle_hash:
            self.log.info("Wrong target puzzle hash: %s for %s", singleton_tip_state.target_puzzle_hash, launcher_id)
            is_pool_member = False
        elif singleton_tip_state.relative_lock_height != self.relative_lock_height:
            self.log.info("Wrong relative lock height: %s for %s", singleton_tip_state.relative_lock_height, launcher_id)
            is_pool_member = False
        elif singleton_tip_state.version != POOL_PROTOCOL_VERSION:
            self.log.info("Wrong version %s for %s", singleton_tip_state.version, launcher_id)
            is_pool_member = False
        elif singleton_tip_state.state == PoolSingletonState.SELF_POOLING.value:
            self.log.info("Invalid singleton state %s for %s", singleton_tip_state.state, launcher_id)
            is_pool_member = False
        elif singleton_tip_state.state == PoolSingletonState.LEAVING_POOL.value:
            coin_record = await self.node_rpc_client.get_coin_record_by_name(buried_singleton_tip.coin.name())
            if coin_record is not None and (
                self.blockchain_state["peak"].height - coin_record.confirmed_block_index
                > self.relative_lock_height
            ):
                self.log.info("launcher_id %s got enough confirmations to leave the pool", launcher_id)
                is_pool_member = False

        self.log.info("Is %s pool member: %s", launcher_id, is_pool_member)

        if farmer_rec is not None and (
            farmer_rec.singleton_tip != buried_singleton_tip
            or farmer_rec.singleton_tip_state != buried_singleton_tip_state
        ):
            self.log.info("Updating singleton state for %s", launcher_id)
            await self.store.update_singleton(
                launcher_id, buried_singleton_tip, buried_singleton_tip_state, is_pool_member
            )
        return buried_singleton_tip, buried_singleton_tip_state, is_pool_member

    async def process_partial(
        self,
        partial: PostPartialRequest,
        farmer_record: FarmerRecord,
        time_received_partial: uint64,
    ) -> Dict:
        """Verify an incoming partial (BLS aggregate + PoS) and queue it for confirmation."""
        # 1. Aggregate BLS signature: plot key + farmer auth key, both over the payload hash.
        message: bytes32 = partial.payload.get_hash()
        pk1: G1Element = partial.payload.proof_of_space.plot_public_key
        pk2: G1Element = farmer_record.authentication_public_key
        valid_sig = AugSchemeMPL.aggregate_verify([pk1, pk2], [message, message], partial.aggregate_signature)
        if not valid_sig:
            return error_dict(
                PoolErrorCode.INVALID_SIGNATURE,
                f"The aggregate signature is invalid {partial.aggregate_signature}",
            )

        # 2. The proof's pool-contract hash must match the registered singleton.
        if partial.payload.proof_of_space.pool_contract_puzzle_hash != farmer_record.p2_singleton_puzzle_hash:
            return error_dict(
                PoolErrorCode.INVALID_P2_SINGLETON_PUZZLE_HASH,
                f"Invalid pool contract puzzle hash {partial.payload.proof_of_space.pool_contract_puzzle_hash}",
            )

        # 3. The signage point / EOS must still be in the chain (not reverted).
        async def get_signage_point_or_eos() -> Optional[Dict]:
            if partial.payload.end_of_sub_slot:
                return await self.node_rpc_client.get_recent_signage_point_or_eos(None, partial.payload.sp_hash)
            return await self.node_rpc_client.get_recent_signage_point_or_eos(partial.payload.sp_hash, None)

        response = await get_signage_point_or_eos()
        if response is None:
            await asyncio.sleep(10)
            response = await get_signage_point_or_eos()
        if response is None or response["reverted"]:
            return error_dict(
                PoolErrorCode.NOT_FOUND,
                f"Did not find signage point or EOS {partial.payload.sp_hash}, {response}",
            )
        node_time_received_sp = response["time_received"]

        signage_point = response.get("signage_point", None)
        end_of_sub_slot = response.get("eos", None)

        if time_received_partial - node_time_received_sp > self.partial_time_limit:
            return error_dict(
                PoolErrorCode.TOO_LATE,
                f"Received partial in {time_received_partial - node_time_received_sp}s. "
                f"Response must happen in less than {self.partial_time_limit}s.",
            )

        # 4. Recover the original challenge hash from the SP / EOS.
        if signage_point is not None:
            assert signage_point.cc_vdf
            challenge_hash: bytes32 = signage_point.cc_vdf.challenge
        else:
            assert end_of_sub_slot is not None
            challenge_hash = end_of_sub_slot.challenge_chain.get_hash()

        # 5. Verify the proof of space for the *next* block and check it is good enough.
        pos = partial.payload.proof_of_space
        pos_format_error = validate_pos_format(pos)
        if pos_format_error is not None:
            return error_dict(PoolErrorCode.INVALID_PROOF, pos_format_error)

        peak = self.blockchain_state["peak"]
        peak_height = uint32(peak.height)
        prev_tb_height = uint32(peak.prev_transaction_block_height)
        quality_string = verify_and_get_quality_string(
            pos,
            self.constants,
            challenge_hash,
            partial.payload.sp_hash,
            height=uint32(peak_height + 1),
            prev_transaction_block_height=prev_tb_height,
        )
        if quality_string is None:
            return error_dict(PoolErrorCode.INVALID_PROOF, f"Invalid proof of space {partial.payload.sp_hash}")

        current_difficulty = farmer_record.difficulty
        pos_param_or_size = resolve_pos_param_or_size(pos)
        try:
            required_iters: uint64 = calculate_iterations_quality(
                self.constants,
                quality_string,
                pos_param_or_size,
                current_difficulty,
                partial.payload.sp_hash,
            )
        except TypeError:
            # Fallback if chia_rs calculate_iterations_quality expects raw uint8 k-size instead of PlotParam
            fallback_size = POS2_K_SIZE if int(getattr(pos, "version", 0)) == 1 else pos.size
            required_iters = calculate_iterations_quality(
                self.constants,
                quality_string,
                fallback_size,
                current_difficulty,
                partial.payload.sp_hash,
            )
        if required_iters >= self.iters_limit:
            return error_dict(
                PoolErrorCode.PROOF_NOT_GOOD_ENOUGH,
                f"Proof of space has required iters {required_iters}, too high for difficulty {current_difficulty}",
            )

        assert self.pending_point_partials is not None
        await self.pending_point_partials.put((partial, time_received_partial, current_difficulty))

        # 6. Persist the partial and maybe adjust the farmer's difficulty.
        async with self.store.lock:
            farmer_record_from_store = await self.store.get_farmer_record(partial.payload.launcher_id)
            if farmer_record_from_store is not None:
                current_difficulty = farmer_record_from_store.difficulty
                recent_partials = await self.store.get_recent_partials(
                    partial.payload.launcher_id, self.number_of_partials_target
                )
                new_difficulty: uint64 = self.difficulty_function(
                    recent_partials,
                    int(self.number_of_partials_target),
                    int(self.time_target),
                    current_difficulty,
                    uint64(time_received_partial),
                    self.min_difficulty,
                )
                if current_difficulty != new_difficulty:
                    await self.store.update_difficulty(partial.payload.launcher_id, new_difficulty)
                    current_difficulty = new_difficulty
        return PostPartialResponse(current_difficulty).to_json_dict()
