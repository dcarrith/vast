"""
On-chain secure-the-bag payout path for the v2 (chia_pool) engine — the I/O
layer for the pure coin-tree in :mod:`vast_pool.bag`.

Model (Chia coin-tree secure-the-bag, see vast_pool/bag.py):

- ``secure_bag``      one wallet transaction creates the bag ROOT coin. From
  that block on the payout funds are in on-chain escrow: the coins can only
  reach a farmer by walking the bag's node chain (no signatures anywhere).
- ``unwind_bag_tick`` stateless, resumable progress. Every tick it re-derives
  the on-chain node state (one batched coin-records fetch) and pushes the
  frontier — every node coin that exists on-chain and is still unspent — in a
  single no-signature SpendBundle. Independent branches advance together, so a
  bag of depth ``d`` fully unwinds in ``d`` confirmations regardless of farmer
  count. A crash/restart mid-unwind simply re-derives on the next tick; there
  is no in-memory state to lose.

Consensus constraint: a coin created by a spend cannot itself be spent until
the NEXT block. So the frontier advances one node per confirmation — this is
why the loop is tick-based and resumable rather than a single multi-tx burst.

``node_rpc`` / ``wallet`` are the chia_pool NodeRPC / Wallet protocols; the
simulator test (tests/test_bag_sim.py) drives the real functions against
chia's SpendSim harness by supplying thin adapters with the same method
signatures.
"""

from __future__ import annotations

import json
import logging
import pathlib
from typing import Any

import aiosqlite
from chia_rs import CoinSpend, G2Element, SpendBundle
from chia_rs.sized_bytes import bytes32
from chia_rs.sized_ints import uint64

from chia_pool.api.node_rpc import NodeRPC
from chia_pool.api.wallet_rpc import Payment, Wallet

from vast_pool.bag import Target, aggregate_targets, secure_the_bag, spend_chain

logger = logging.getLogger(__name__)

# How long a pending secure tx may sit unconfirmed before a re-send is
# attempted (after re-checking on-chain that no root coin exists yet).
PENDING_RETRY_SECONDS = 600
# Max node spends per unwind bundle (independent branches; a size bound only).
UNWIND_BATCH_SIZE = 256


class Bag:
    """One secured payout bag: root coin + farmer targets + tree parameters."""

    bag_id: int
    root_ph: bytes32
    root_amount: uint64
    leaf_width: int
    targets: list[Target]
    status: str  # "pending" | "secured" | "unwound"
    tx_id: bytes32 | None
    created_at: uint64
    created_height: int

    def __init__(
        self,
        bag_id: int,
        root_ph: bytes32,
        root_amount: uint64,
        leaf_width: int,
        targets: list[Target],
        status: str,
        tx_id: bytes32 | None,
        created_at: uint64,
        created_height: int = 0,
    ) -> None:
        self.bag_id = bag_id
        self.root_ph = root_ph
        self.root_amount = root_amount
        self.leaf_width = leaf_width
        self.targets = targets
        self.status = status
        self.tx_id = tx_id
        self.created_at = created_at
        self.created_height = max(0, int(created_height))

    @property
    def parent_puzzle_lookup(self) -> dict[str, Any]:
        return secure_the_bag(self.targets, self.leaf_width)[2]

    @property
    def node_puzzle_hashes(self) -> list[bytes32]:
        """Every internal node's puzzle hash (root included, deduped)."""
        phs = [self.root_ph, *[tc.puzzle_hash for tc in self.parent_puzzle_lookup.values()]]
        return list(dict.fromkeys(phs))


class BagStore:
    """Durable store for bag records (own SQLite file, PVC-backed).

    Everything else about an unwind (which nodes are spent, which farmers are
    paid) is re-derived from the chain every tick; only the bag identity
    (targets + tree parameters + tx id) is persisted.
    """

    def __init__(self, db_path: pathlib.Path) -> None:
        self._db_path = db_path
        self._db: aiosqlite.Connection | None = None

    async def _connect(self) -> aiosqlite.Connection:
        if self._db is None:
            self._db = await aiosqlite.connect(self._db_path)
            self._db.row_factory = aiosqlite.Row
            await self._db.execute(
                """CREATE TABLE IF NOT EXISTS bags (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    root_ph BLOB NOT NULL,
                    root_amount INTEGER NOT NULL,
                    leaf_width INTEGER NOT NULL,
                    targets BLOB NOT NULL,
                    status TEXT NOT NULL,
                    tx_id BLOB,
                    created_at INTEGER NOT NULL,
                    created_height INTEGER NOT NULL DEFAULT 0,
                    UNIQUE (root_ph)
                )"""
            )
            cursor = await self._db.execute("PRAGMA table_info(bags)")
            cols = {row[1] for row in await cursor.fetchall()}
            if "created_height" not in cols:
                await self._db.execute(
                    "ALTER TABLE bags ADD COLUMN created_height INTEGER NOT NULL DEFAULT 0"
                )
            await self._db.commit()
        return self._db

    @staticmethod
    def _serialize_targets(targets: list[Target]) -> bytes:
        return json.dumps([{"puzzle_hash": t.puzzle_hash.hex(), "amount": int(t.amount)} for t in targets]).encode()

    @staticmethod
    def _deserialize_targets(raw: bytes) -> list[Target]:
        return [Target(bytes32.fromhex(t["puzzle_hash"]), uint64(t["amount"])) for t in json.loads(raw)]

    async def add_pending(
        self,
        *,
        root_ph: bytes32,
        root_amount: uint64,
        leaf_width: int,
        targets: list[Target],
        tx_id: bytes32,
        created_at: uint64,
        created_height: int = 0,
    ) -> int:
        db = await self._connect()
        cursor = await db.execute(
            "INSERT INTO bags (root_ph, root_amount, leaf_width, targets, status, tx_id, created_at, created_height) "
            "VALUES (?, ?, ?, ?, 'pending', ?, ?, ?)",
            (
                bytes(root_ph),
                int(root_amount),
                int(leaf_width),
                self._serialize_targets(targets),
                bytes(tx_id),
                int(created_at),
                max(0, int(created_height)),
            ),
        )
        await db.commit()
        return int(cursor.lastrowid)

    async def set_status(self, bag_id: int, status: str) -> None:
        db = await self._connect()
        await db.execute("UPDATE bags SET status = ? WHERE id = ?", (status, bag_id))
        await db.commit()

    async def get_by_status(self, status: str) -> list[Bag]:
        db = await self._connect()
        cursor = await db.execute("SELECT * FROM bags WHERE status = ? ORDER BY id", (status,))
        rows = await cursor.fetchall()
        return [
            Bag(
                bag_id=row["id"],
                root_ph=bytes32(row["root_ph"]),
                root_amount=uint64(row["root_amount"]),
                leaf_width=row["leaf_width"],
                targets=self._deserialize_targets(row["targets"]),
                status=row["status"],
                tx_id=bytes32(row["tx_id"]) if row["tx_id"] is not None else None,
                created_at=uint64(row["created_at"]),
                created_height=int(row["created_height"]) if "created_height" in row.keys() else 0,
            )
            for row in rows
        ]

    async def close(self) -> None:
        if self._db is not None:
            await self._db.close()
            self._db = None


# --------------------------------------------------------------------------
# On-chain helpers
# --------------------------------------------------------------------------

async def _node_records(node_rpc: NodeRPC, bag: Bag) -> dict[bytes32, Any]:
    """On-chain coin record for every internal node (root + nodes), keyed by the
    node's puzzle hash. One batched fetch bounded by ``bag.created_height`` so we
    never re-scan from genesis (`chia-for-agents` Mistake #29)."""
    response = await node_rpc.get_coin_records_by_puzzle_hashes(
        puzzle_hashes=bag.node_puzzle_hashes,
        include_spent_coins=True,
        start_height=max(0, int(bag.created_height)),
    )
    return {cr.coin.puzzle_hash: cr for cr in response["coin_records"]}


async def _root_record(node_rpc: NodeRPC, bag: Bag) -> Any | None:
    records = await _node_records(node_rpc, bag)
    return records.get(bag.root_ph)


async def _is_tx_still_pending(node_rpc: Any, wallet: Any, bag: Bag) -> bool:
    """Three-way pending/mempool check (`chia-for-agents` Mistake #13 & #27).

    Returns ``True`` when the bag's root-funding transaction is still in the wallet's
    mempool queue or full-node mempool (preventing duplicate double-payout re-sends
    under fee congestion), and ``False`` only when confirmed absent/evicted/failed.
    """
    if bag.tx_id is None:
        return False

    get_tx = getattr(wallet, "get_transaction", None)
    if callable(get_tx):
        try:
            tx = await get_tx(tx_id=bag.tx_id)
        except TypeError:
            tx = await get_tx(bag.tx_id)
        if tx is not None:
            in_mp = getattr(tx, "is_in_mempool", None)
            if callable(in_mp) and in_mp():
                return True
            sent_to = getattr(tx, "sent_to", None) or []
            for peer_entry in sent_to:
                if isinstance(peer_entry, (list, tuple)) and len(peer_entry) >= 2:
                    status_name = str(peer_entry[1]).upper()
                    if "PENDING" in status_name or "SUCCESS" in status_name:
                        return True

    get_mp_by_tx = getattr(node_rpc, "get_mempool_item_by_tx_id", None)
    if callable(get_mp_by_tx):
        try:
            mp_resp = await get_mp_by_tx(bag.tx_id)
        except Exception:  # noqa: BLE001
            mp_resp = None
        if isinstance(mp_resp, dict) and mp_resp.get("mempool_item") is not None:
            return True
        if mp_resp is not None and not isinstance(mp_resp, dict):
            return True

    get_all_mp = getattr(node_rpc, "get_all_mempool_items", None)
    if callable(get_all_mp):
        try:
            all_mp = await get_all_mp()
        except Exception:  # noqa: BLE001
            all_mp = None
        items = all_mp.get("mempool_items", {}) if isinstance(all_mp, dict) else {}
        root_hex = bag.root_ph.hex()
        for item in items.values():
            additions = item.get("additions", []) if isinstance(item, dict) else getattr(item, "additions", [])
            for coin in additions:
                c_ph = coin.get("puzzle_hash", "") if isinstance(coin, dict) else getattr(coin, "puzzle_hash", b"")
                c_hex = c_ph.removeprefix("0x").lower() if isinstance(c_ph, str) else bytes(c_ph).hex()
                if c_hex == root_hex:
                    return True

    return False


# --------------------------------------------------------------------------
# Secure + unwind
# --------------------------------------------------------------------------


async def secure_bag(
    *, wallet: Wallet, targets: list[Target], leaf_width: int
) -> tuple[bytes32, uint64, bytes32]:
    """Secure the payout bag: build the tree and create the root coin with one
    wallet transaction. Returns ``(root_ph, root_amount, tx_id)``.

    The pool wallet keeps the coins; the root coin (puzzle = root node, amount
    = total payout) is the escrow. The wallet's coin selection decides the
    root coin's parent, so the actual root COIN NAME is read from-chain by the
    unwind loop (never assumed).
    """

    # Collapse same-address farmers and drop zero-amount targets: a duplicate
    # (ph, amount) CREATE_COIN in one node spend is mempool-rejected (unspendable
    # bag), and chia has no 0-amount coins.
    targets = aggregate_targets(targets)
    if not targets:
        raise ValueError("secure_bag: no non-zero targets to secure")
    root_ph, root_amount, _lookup = secure_the_bag(targets, leaf_width)
    response = await wallet.send_transaction(
        payments=[Payment(puzzle_hash=root_ph, amount=root_amount, memos=[root_ph.hex()])],
        fee=uint64(0),
    )
    tx_id = response.tx_ids[0]
    logger.info("secured bag root=%s amount=%s tx=%s", root_ph.hex(), root_amount, tx_id.hex())
    return root_ph, root_amount, tx_id


def frontier(bag: Bag, node_records: dict[bytes32, Any], root_parent_name: bytes32) -> tuple[dict[bytes32, CoinSpend], bool]:
    """Pure per-target frontier walk over on-chain node records.

    Returns ``(payable, all_paid)`` where ``payable`` maps a frontier node's
    coin name to its (no-signature) :class:`CoinSpend` and ``all_paid`` is True
    when every farmer's leaf has been created.

    The bag unwinds top-down: a node's children only exist on-chain once the
    node is spent. Walking each target's chain ROOT→LEAF, the first existing
    node is either unspent (the frontier — payable this tick) or its children
    exist and we continue; if the whole chain is spent, the farmer's leaf was
    created (paid). Because the bag is a tree and the walk is deterministic,
    siblings' frontiers dedupe to a single spend.
    """
    lookup = bag.parent_puzzle_lookup
    payable: dict[bytes32, CoinSpend] = {}
    all_paid = True
    for target in bag.targets:
        chain = spend_chain(target.puzzle_hash, root_parent_name, lookup)  # ROOT→LEAF
        if not chain:  # single-target bag: the root coin is the payout itself
            all_paid = all_paid and (target.puzzle_hash in node_records)
            continue
        paid = False
        for spend in chain:
            rec = node_records.get(spend.coin.puzzle_hash)
            if rec is None:
                break  # not created yet — frontier is higher up (nothing to push)
            if rec.spent_block_index == 0:
                payable.setdefault(spend.coin.name(), spend)  # frontier (dedupe)
                break
            # spent: continue toward the leaf
        else:
            paid = True  # whole chain spent → farmer's leaf created
        if not paid:
            all_paid = False
    return payable, all_paid


async def unwind_bag_tick(
    *, node_rpc: NodeRPC, wallet: Wallet, bag: Bag, fee: uint64 = uint64(0)
) -> int:
    """Progress one secured bag one level. Returns the number of node spends
    pushed (0 when the bag is fully unwound or the root isn't mined yet).

    See :func:`frontier` for the walk. The frontier nodes are pushed in a
    single no-signature SpendBundle (``G2Element()``); independent branches
    confirm together, so each confirmation advances every active branch one
    level.
    """
    root_record = await _root_record(node_rpc, bag)
    if root_record is None:
        return 0  # root not mined yet
    # spend_chain/parent_of_puzzle_hash need the root coin's PARENT name (the
    # wallet coin the secure tx spent) to derive node coin names, not the root
    # coin's own name.
    root_parent_name = root_record.coin.parent_coin_info
    node_records = await _node_records(node_rpc, bag)
    payable, _all_paid = frontier(bag, node_records, root_parent_name)
    if not payable:
        return 0  # fully unwound (or nothing payable yet this tick)
    spends = list(payable.values())[:UNWIND_BATCH_SIZE]
    await wallet.submit_transaction(spend_bundle=SpendBundle(spends, G2Element()), fee=fee)
    logger.info("unwound bag %s: %d node spends pushed", bag.bag_id, len(spends))
    return len(spends)


async def is_bag_unwound(node_rpc: NodeRPC, bag: Bag) -> bool:
    """True when every farmer's leaf coin exists on-chain (created, spent or
    not) — i.e. the bag is fully unwound and farmers hold their coins."""
    root_record = await _root_record(node_rpc, bag)
    if root_record is None:
        return False
    root_parent_name = root_record.coin.parent_coin_info
    node_records = await _node_records(node_rpc, bag)
    _payable, all_paid = frontier(bag, node_records, root_parent_name)
    return all_paid


async def promote_pending_bags(
    *, node_rpc: NodeRPC, wallet: Wallet, bag_store: BagStore, now: uint64
) -> None:
    """Advance pending secure txs: root coin confirmed on-chain → secured."""
    for bag in await bag_store.get_by_status("pending"):
        if await _root_record(node_rpc, bag) is not None:
            await bag_store.set_status(bag.bag_id, "secured")
            logger.info("bag %s root confirmed", bag.bag_id)
            continue
        # Root not mined yet. If the secure tx has been dead a long time
        # (failed / dropped from the mempool), re-secure. Re-checking the chain
        # right before re-sending means a duplicate root would require the
        # original tx to land inside the re-send window (logged loudly).
        if bag.tx_id is not None and (now - bag.created_at) > PENDING_RETRY_SECONDS:
            if await _is_tx_still_pending(node_rpc, wallet, bag):
                logger.info(
                    "bag %s tx %s still pending in mempool (>%ss); skipping duplicate re-secure",
                    bag.bag_id,
                    bag.tx_id.hex(),
                    PENDING_RETRY_SECONDS,
                )
                continue
            logger.warning("re-securing bag %s (tx %s unconfirmed & evicted >%ss)", bag.bag_id, bag.tx_id.hex(), PENDING_RETRY_SECONDS)
            new_root_ph, _amount, new_tx_id = await secure_bag(wallet=wallet, targets=bag.targets, leaf_width=bag.leaf_width)
            await bag_store.set_status(bag.bag_id, "pending")
            db = await bag_store._connect()  # update root + tx + attempt time in place
            await db.execute(
                "UPDATE bags SET root_ph = ?, tx_id = ?, created_at = ? WHERE id = ?",
                (bytes(new_root_ph), bytes(new_tx_id), int(now), bag.bag_id),
            )
            await db.commit()


async def complete_unwound_bags(*, node_rpc: NodeRPC, bag_store: BagStore) -> None:
    """Mark bags fully unwound (every farmer's leaf coin exists on-chain)."""
    for bag in await bag_store.get_by_status("secured"):
        if await is_bag_unwound(node_rpc, bag):
            await bag_store.set_status(bag.bag_id, "unwound")
            logger.info("bag %s fully unwound", bag.bag_id)