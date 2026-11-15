"""
End-to-end proof that the XCH coin-tree bag unlocks under REAL consensus.

Funds a bag root with a standard (p2_delegated) wallet spend on chia's
SpendSim mempool + coin-store chain, then drives the actual
:mod:`vast_pool.payouts` functions through thin NodeRPC/Wallet adapters. It
asserts that each farmer ends up owning a coin of EXACTLY their leaf amount,
that every internal node coin gets spent, and that the unwind is resumable
(one node spend per confirmation — a created coin cannot be spent in the same
block), which is the property that makes the payout loop crash-proof.

This is the load-bearing guarantee: the funds are in on-chain escrow after
``secure`` and can only reach a farmer by walking the node chain (no
signatures anywhere). Run inside the v2 container:

    python -m pytest vast_pool/tests/test_bag_sim.py -c vast_pool/tests/pytest.ini -v
"""

from __future__ import annotations

from chia_rs import AugSchemeMPL, PrivateKey, SpendBundle
from chia_rs.sized_bytes import bytes32
from chia_rs.sized_ints import uint64
from chia.consensus.default_constants import DEFAULT_CONSTANTS
from chia.types.coin_spend import make_spend
from chia.types.condition_opcodes import ConditionOpcode
from chia._tests.util.spend_sim import sim_and_client
from chia.wallet.puzzles import p2_delegated_puzzle_or_hidden_puzzle as p2

from vast_pool import payouts
from vast_pool.bag import Target, secure_the_bag


# 3 farmers, leaf_width=2 -> tree of depth 2 (root -> {node1(t1,t2), node2(t3)}).
# Amounts are small so a single farm reward can fund the root.
T1 = Target(bytes32(b"\x01" * 32), uint64(100_000_000_000))  # 1 XCH
T2 = Target(bytes32(b"\x02" * 32), uint64(321_000_000_000))  # 3.21 XCH
T3 = Target(bytes32(b"\x03" * 32), uint64(700_000_000_000))  # 7 XCH
LEAF_WIDTH = 2


_BASE_SK = PrivateKey.from_bytes(
    bytes32(b"\x01\x02\x03\x04\x05\x06\x07\x08\x09\x0a\x0b\x0c\x0d\x0e\x0f\x10\x11\x12\x13\x14\x15\x16\x17\x18\x19\x1a\x1b\x1c\x1d\x1e\x1f\x20")
)
_SYN_SK = p2.calculate_synthetic_secret_key(_BASE_SK, p2.DEFAULT_HIDDEN_PUZZLE_HASH)
# Real wallet key; the p2 puzzle embeds the synthetic offset internally, and the
# AGG_SIG_ME signature is made with the synthetic secret key.
_WALLET_PUZZLE = p2.puzzle_for_pk(_BASE_SK.get_g1())
_WALLET_PH = _WALLET_PUZZLE.get_tree_hash()

async def _fund_root(client, sim, root_ph: bytes32, root_amount: uint64) -> None:
    """Farm a standard-wallet coin and spend it to create the bag root coin."""
    await sim.farm_block(_WALLET_PH)
    records = await client.get_coin_records_by_puzzle_hash(_WALLET_PH)
    coin = max((r.coin for r in records), key=lambda c: c.amount)  # the farmer reward
    conds = [[ConditionOpcode.CREATE_COIN, root_ph, root_amount]]
    change = coin.amount - root_amount
    if change > 0:
        conds.append([ConditionOpcode.CREATE_COIN, _WALLET_PH, change])
    delegated = p2.puzzle_for_conditions(conds)
    signature = AugSchemeMPL.sign(
        _SYN_SK, delegated.get_tree_hash() + coin.name() + DEFAULT_CONSTANTS.AGG_SIG_ME_ADDITIONAL_DATA
    )
    spend = make_spend(coin, _WALLET_PUZZLE, p2.solution_for_conditions(conds))
    status, error = await client.push_tx(SpendBundle([spend], signature))
    assert error is None, f"funding spend rejected: {status} {error}"
    await sim.farm_block()


async def test_bag_unlocks_on_chain() -> None:
    targets = [T1, T2, T3]
    root_ph, root_amount, _lookup = secure_the_bag(targets, LEAF_WIDTH)
    assert root_amount == uint64(1_121_000_000_000)  # t1 + t2 + t3

    async with sim_and_client() as (sim, client):
        await _fund_root(client, sim, root_ph, root_amount)

        bag = payouts.Bag(
            bag_id=1, root_ph=root_ph, root_amount=root_amount, leaf_width=LEAF_WIDTH,
            targets=targets, status="secured", tx_id=None, created_at=uint64(1),
        )
        node_rpc = _SimNodeRPC(client)
        wallet = _SimWallet(client)

        # Before unwinding: root exists unspent; farmers have NO coin (locked).
        for target in targets:
            assert not await client.get_coin_records_by_puzzle_hash(target.puzzle_hash)

        # Tick 1: only the root is the frontier -> push 1 spend (root).
        assert await payouts.unwind_bag_tick(node_rpc=node_rpc, wallet=wallet, bag=bag) == 1
        await sim.farm_block()

        # Tick 2: both nodes are the frontier (siblings) -> push 2 spends.
        assert await payouts.unwind_bag_tick(node_rpc=node_rpc, wallet=wallet, bag=bag) == 2
        await sim.farm_block()

        # Tick 3: nothing payable -> the bag is fully unwound.
        assert await payouts.unwind_bag_tick(node_rpc=node_rpc, wallet=wallet, bag=bag) == 0

        # Every farmer holds EXACTLY their leaf amount, unspent.
        for target in targets:
            recs = await client.get_coin_records_by_puzzle_hash(target.puzzle_hash)
            unspent = [r.coin for r in recs if r.spent_block_index == 0]
            assert len(unspent) == 1, f"farmer {target.puzzle_hash.hex()} should hold exactly 1 coin"
            assert unspent[0].amount == target.amount, f"farmer got {unspent[0].amount} != {target.amount}"

        # Every internal node coin was spent (the whole tree unwound).
        for ph in bag.node_puzzle_hashes:
            recs = await client.get_coin_records_by_puzzle_hash(ph)
            assert recs and all(r.spent_block_index > 0 for r in recs), f"node {ph.hex()} not fully spent"

        assert await payouts.is_bag_unwound(node_rpc=node_rpc, bag=bag)


# Thin adapters: map the SpendSim SimClient onto the chia_pool NodeRPC / Wallet
# method signatures that vast_pool.payouts calls.
class _SimNodeRPC:
    def __init__(self, client) -> None:
        self._c = client

    async def get_coin_records_by_puzzle_hashes(
        self, *, puzzle_hashes, include_spent_coins, start_height, end_height=None
    ) -> dict:
        recs = await self._c.get_coin_records_by_puzzle_hashes(
            puzzle_hashes=list(puzzle_hashes), include_spent_coins=include_spent_coins, start_height=start_height
        )
        return {"coin_records": recs}


class _SimWallet:
    def __init__(self, client) -> None:
        self._c = client

    async def submit_transaction(self, *, spend_bundle: SpendBundle, fee: uint64) -> None:
        status, error = await self._c.push_tx(spend_bundle)
        assert error is None, f"unwind spend rejected: {status} {error}"

    async def send_transaction(self, *, payments, fee: uint64):  # not exercised here
        raise NotImplementedError


async def test_bag_store_created_height_and_congestion_mempool_guard(tmp_path) -> None:
    store = payouts.BagStore(tmp_path / "bags.sqlite")
    try:
        targets = [T1, T2]
        root_ph, root_amount, _ = secure_the_bag(targets, LEAF_WIDTH)
        tx_id = bytes32(b"\xaa" * 32)
        bag_id = await store.add_pending(
            root_ph=root_ph,
            root_amount=root_amount,
            leaf_width=LEAF_WIDTH,
            targets=targets,
            tx_id=tx_id,
            created_at=uint64(1_000),
            created_height=42_500,
        )
        pending = await store.get_by_status("pending")
        assert len(pending) == 1
        assert pending[0].bag_id == bag_id
        assert pending[0].created_height == 42_500

        seen_start_heights: list[int] = []
        send_calls: list[int] = []

        class _MempoolAwareNode:
            def __init__(self, in_mempool: bool) -> None:
                self.in_mempool = in_mempool

            async def get_coin_records_by_puzzle_hashes(
                self, *, puzzle_hashes, include_spent_coins, start_height, end_height=None
            ) -> dict:
                seen_start_heights.append(start_height)
                return {"coin_records": []}

            async def get_mempool_item_by_tx_id(self, q_tx_id: bytes32) -> dict:
                assert q_tx_id == tx_id
                return {"mempool_item": {"cost": 9_401_710} if self.in_mempool else None}

        class _CountingWallet:
            async def send_transaction(self, *, payments, fee: uint64):
                send_calls.append(len(payments))

                class _Resp:
                    tx_ids = [bytes32(b"\xbb" * 32)]

                return _Resp()

        # 1. While original tx is still in mempool, even past PENDING_RETRY_SECONDS, NEVER re-send!
        await payouts.promote_pending_bags(
            node_rpc=_MempoolAwareNode(in_mempool=True),
            wallet=_CountingWallet(),
            bag_store=store,
            now=uint64(1_000 + payouts.PENDING_RETRY_SECONDS + 120),
        )
        assert seen_start_heights == [42_500]
        assert send_calls == []

        # 2. Once evicted from mempool (`in_mempool=False`), re-secure cleanly once!
        await payouts.promote_pending_bags(
            node_rpc=_MempoolAwareNode(in_mempool=False),
            wallet=_CountingWallet(),
            bag_store=store,
            now=uint64(1_000 + payouts.PENDING_RETRY_SECONDS + 120),
        )
        assert send_calls == [1]
    finally:
        await store.close()


