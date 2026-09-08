"""Pool persistence store (SQLite via ``aiosqlite``).

Ported from the reference pool (``store/abstract.py`` + ``store/sqlite_store.py``)
to the chia 2.7.3 runtime. The pool keeps exactly two tables:

* ``farmer`` — one row per registered singleton (launcher_id is the primary key)
* ``partial`` — accepted partials (for per-farmer difficulty adjustment)

All state that must survive a restart lives here; the in-memory caches
(recent partials, singleton walk tips) are derived from the chain and rebuilt
on demand. WAL + ``synchronous=NORMAL`` matches the reference for durability
without write amplification.
"""

from __future__ import annotations

import asyncio
from pathlib import Path
from typing import List, Optional, Set, Tuple

import aiosqlite
from chia.pools.pool_wallet_info import PoolState
from chia.util.byte_types import hexstr_to_bytes
from chia_rs import CoinSpend, G1Element
from chia_rs.sized_bytes import bytes32
from chia_rs.sized_ints import uint64

from .record import FarmerRecord
from .util import RequestMetadata


class PoolStore:
    """SQLite-backed farmer + partial store.

    A single process-wide ``asyncio.Lock`` (``self.lock``) serializes
    read-modify-write transactions (e.g. "get record, add points, write back")
    so two concurrent partials for the same farmer cannot lose an update.
    """

    def __init__(self, db_path: Path = Path("pooldb.sqlite")):
        self.db_path = db_path
        self.connection: Optional[aiosqlite.Connection] = None
        self.lock = asyncio.Lock()

    # ------------------------------------------------------------------ #
    # lifecycle
    # ------------------------------------------------------------------ #
    async def connect(self) -> None:
        self.connection = await aiosqlite.connect(self.db_path)
        await self.connection.execute("pragma journal_mode=wal")
        await self.connection.execute("pragma synchronous=2")
        await self.connection.execute(
            (
                "CREATE TABLE IF NOT EXISTS farmer("
                "launcher_id text PRIMARY KEY,"
                " p2_singleton_puzzle_hash text,"
                " delay_time bigint,"
                " delay_puzzle_hash text,"
                " authentication_public_key text,"
                " singleton_tip blob,"
                " singleton_tip_state blob,"
                " points bigint,"
                " difficulty bigint,"
                " payout_instructions text,"
                " is_pool_member tinyint)"
            )
        )
        await self.connection.execute(
            "CREATE TABLE IF NOT EXISTS partial(launcher_id text, timestamp bigint, difficulty bigint)"
        )
        await self.connection.execute(
            "CREATE INDEX IF NOT EXISTS scan_ph on farmer(p2_singleton_puzzle_hash)"
        )
        await self.connection.execute(
            "CREATE INDEX IF NOT EXISTS timestamp_index on partial(timestamp)"
        )
        await self.connection.execute(
            "CREATE INDEX IF NOT EXISTS launcher_id_index on partial(launcher_id)"
        )
        await self.connection.commit()

    async def close(self) -> None:
        if self.connection is not None:
            await self.connection.close()
            self.connection = None

    # ------------------------------------------------------------------ #
    # row mapping
    # ------------------------------------------------------------------ #
    @staticmethod
    def _row_to_farmer_record(row) -> FarmerRecord:
        return FarmerRecord(
            launcher_id=bytes32(bytes.fromhex(row[0])),
            p2_singleton_puzzle_hash=bytes32(bytes.fromhex(row[1])),
            delay_time=uint64(row[2]),
            delay_puzzle_hash=bytes32(bytes.fromhex(row[3])),
            authentication_public_key=G1Element.from_bytes(bytes.fromhex(row[4])),
            singleton_tip=CoinSpend.from_bytes(row[5]) if row[5] else None,
            singleton_tip_state=PoolState.from_bytes(row[6]) if row[6] else None,
            points=uint64(row[7]),
            difficulty=uint64(row[8]),
            payout_instructions=row[9],
            is_pool_member=True if row[10] == 1 else False,
        )

    # ------------------------------------------------------------------ #
    # farmer
    # ------------------------------------------------------------------ #
    async def add_farmer_record(self, farmer_record: FarmerRecord, metadata: RequestMetadata) -> None:
        assert self.connection
        await self.connection.execute(
            (
                "INSERT OR REPLACE INTO farmer"
                "(launcher_id, p2_singleton_puzzle_hash, delay_time, delay_puzzle_hash,"
                " authentication_public_key, singleton_tip, singleton_tip_state, points,"
                " difficulty, payout_instructions, is_pool_member)"
                " VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
            ),
            (
                bytes(farmer_record.launcher_id).hex(),
                bytes(farmer_record.p2_singleton_puzzle_hash).hex(),
                int(farmer_record.delay_time),
                bytes(farmer_record.delay_puzzle_hash).hex(),
                bytes(farmer_record.authentication_public_key).hex(),
                farmer_record.singleton_tip.to_bytes() if farmer_record.singleton_tip else None,
                (
                    farmer_record.singleton_tip_state.stream_to_bytes()
                    if farmer_record.singleton_tip_state
                    else None
                ),
                int(farmer_record.points),
                int(farmer_record.difficulty),
                farmer_record.payout_instructions,
                1 if farmer_record.is_pool_member else 0,
            ),
        )
        await self.connection.commit()

    async def get_farmer_record(self, launcher_id: bytes32) -> Optional[FarmerRecord]:
        assert self.connection
        cursor = await self.connection.execute(
            "SELECT * FROM farmer WHERE launcher_id = ?", (bytes(launcher_id).hex(),)
        )
        row = await cursor.fetchone()
        await cursor.close()
        if row is None:
            return None
        return self._row_to_farmer_record(row)

    async def update_difficulty(self, launcher_id: bytes32, difficulty: uint64) -> None:
        assert self.connection
        await self.connection.execute(
            "UPDATE farmer SET difficulty = ? WHERE launcher_id = ?",
            (int(difficulty), bytes(launcher_id).hex()),
        )
        await self.connection.commit()

    async def update_singleton(
        self,
        launcher_id: bytes32,
        singleton_tip: CoinSpend,
        singleton_tip_state: PoolState,
        is_pool_member: bool,
    ) -> None:
        assert self.connection
        await self.connection.execute(
            "UPDATE farmer SET singleton_tip = ?, singleton_tip_state = ?, is_pool_member = ?"
            " WHERE launcher_id = ?",
            (
                singleton_tip.to_bytes(),
                singleton_tip_state.stream_to_bytes(),
                1 if is_pool_member else 0,
                bytes(launcher_id).hex(),
            ),
        )
        await self.connection.commit()

    async def get_pay_to_singleton_phs(self) -> Set[bytes32]:
        """All p2_singleton_puzzle_hashes the pool should scan for rewards on."""
        assert self.connection
        cursor = await self.connection.execute(
            "SELECT DISTINCT p2_singleton_puzzle_hash FROM farmer"
        )
        rows = await cursor.fetchall()
        await cursor.close()
        return {bytes32(bytes.fromhex(row[0])) for row in rows if row[0]}

    async def get_farmer_records_for_p2_singleton_phs(
        self, puzzle_hashes: Set[bytes32]
    ) -> List[FarmerRecord]:
        if len(puzzle_hashes) == 0:
            return []
        assert self.connection
        phs = [bytes(ph).hex() for ph in puzzle_hashes]
        placeholders = ",".join("?" for _ in phs)
        cursor = await self.connection.execute(
            f"SELECT * FROM farmer WHERE p2_singleton_puzzle_hash IN ({placeholders})",
            phs,
        )
        rows = await cursor.fetchall()
        await cursor.close()
        return [self._row_to_farmer_record(row) for row in rows]

    async def get_farmer_points_and_payout_instructions(
        self, puzzle_hashes: Optional[Set[bytes32]] = None
    ) -> List[Tuple[bytes32, uint64, str]]:
        """``(payout_instructions, points, launcher_id)`` for farmers with points."""
        assert self.connection
        if puzzle_hashes is None:
            cursor = await self.connection.execute(
                "SELECT payout_instructions, points, launcher_id FROM farmer WHERE points > 0"
            )
        else:
            if len(puzzle_hashes) == 0:
                return []
            phs = [bytes(ph).hex() for ph in puzzle_hashes]
            placeholders = ",".join("?" for _ in phs)
            cursor = await self.connection.execute(
                f"SELECT payout_instructions, points, launcher_id FROM farmer"
                f" WHERE points > 0 AND p2_singleton_puzzle_hash IN ({placeholders})",
                phs,
            )
        rows = await cursor.fetchall()
        await cursor.close()
        return [
            # payout_instructions is normalized at write time (validate_payout_instructions)
            # to a 32-byte hex, but farmers may have submitted it 0x-prefixed; accept both
            # so a legacy row can never wedge the payout loop.
            (bytes32(hexstr_to_bytes(row[0])), uint64(row[1]), row[2]) for row in rows
        ]

    async def clear_farmer_points(
        self, puzzle_hashes: Optional[Set[bytes32]] = None
    ) -> None:
        assert self.connection
        if puzzle_hashes is None:
            await self.connection.execute("UPDATE farmer SET points = 0")
        else:
            if len(puzzle_hashes) == 0:
                return
            phs = [bytes(ph).hex() for ph in puzzle_hashes]
            placeholders = ",".join("?" for _ in phs)
            await self.connection.execute(
                f"UPDATE farmer SET points = 0 WHERE p2_singleton_puzzle_hash IN ({placeholders})",
                phs,
            )
        await self.connection.commit()

    # ------------------------------------------------------------------ #
    # partials
    # ------------------------------------------------------------------ #
    async def add_partial(self, launcher_id: bytes32, timestamp: uint64, difficulty: uint64) -> None:
        assert self.connection
        await self.connection.execute(
            "INSERT INTO partial (launcher_id, timestamp, difficulty) VALUES (?, ?, ?)",
            (bytes(launcher_id).hex(), int(timestamp), int(difficulty)),
        )
        await self.connection.commit()

    async def get_recent_partials(self, launcher_id: bytes32, count: int) -> List[Tuple[uint64, uint64]]:
        """Last ``count`` partials ``(timestamp, difficulty)`` most-recent-first."""
        assert self.connection
        cursor = await self.connection.execute(
            "SELECT timestamp, difficulty FROM partial WHERE launcher_id = ?"
            " ORDER BY timestamp DESC LIMIT ?",
            (bytes(launcher_id).hex(), count),
        )
        rows = await cursor.fetchall()
        await cursor.close()
        return [(uint64(row[0]), uint64(row[1])) for row in rows]
