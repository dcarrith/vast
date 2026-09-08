"""PoolStore persistence tests — real SQLite via aiosqlite.

Covers the farmer + partial tables: round-trips, upserts, difficulty/
singleton updates, payout-instruction reads (incl. 0x-prefixed hex that must
never wedge the payout loop), points clearing, and partial ordering/limits.
"""

from __future__ import annotations

import dataclasses

from chia.pools.pool_wallet_info import PoolSingletonState, PoolState
from chia.types.blockchain_format.coin import Coin
from chia_rs import CoinSpend, Program
from chia_rs.sized_bytes import bytes32
from chia_rs.sized_ints import uint32, uint64

from app_protocol.record import FarmerRecord
from app_protocol.store import PoolStore
from app_protocol.types import PoolConfig
from app_protocol.util import RequestMetadata

from conftest import LAUNCHER_ID, TARGET_PH, PAYOUT_PH, ph


def _coin_spend():
    # 2.7.3 CoinSpend is Rust-backed and requires chia_rs.Program (not the
    # Python CLVM wrapper from chia.types.blockchain_format.program).
    coin = Coin(ph(0x01), ph(0x02), uint64(1))
    return CoinSpend(coin, Program.to(1), Program.to(1))


def _pooled_state(owner_pubkey) -> PoolState:
    # 2.7.3 PoolState: version/state/target_puzzle_hash/owner_pubkey/pool_url/relative_lock_height
    return PoolState(
        version=1,
        state=PoolSingletonState.FARMING_TO_POOL.value,
        target_puzzle_hash=TARGET_PH,
        owner_pubkey=owner_pubkey,
        pool_url="http://test.pool",
        relative_lock_height=uint32(100),
    )


async def test_farmer_record_round_trip(store: PoolStore, farmer_record: FarmerRecord, metadata: RequestMetadata) -> None:
    await store.add_farmer_record(farmer_record, metadata)
    got = await store.get_farmer_record(LAUNCHER_ID)
    assert got is not None
    assert got.launcher_id == farmer_record.launcher_id
    assert got.p2_singleton_puzzle_hash == farmer_record.p2_singleton_puzzle_hash
    assert got.delay_time == farmer_record.delay_time
    assert got.delay_puzzle_hash == farmer_record.delay_puzzle_hash
    assert got.authentication_public_key == farmer_record.authentication_public_key
    assert got.singleton_tip is None
    assert got.singleton_tip_state is None
    assert got.points == farmer_record.points
    assert got.difficulty == farmer_record.difficulty
    assert got.payout_instructions == farmer_record.payout_instructions
    assert got.is_pool_member is True


async def test_farmer_record_round_trip_with_singleton_state(
    store: PoolStore, farmer_record: FarmerRecord, metadata: RequestMetadata
) -> None:
    spend = _coin_spend()
    state = _pooled_state(farmer_record.authentication_public_key)
    record = dataclasses.replace(
        farmer_record, singleton_tip=spend, singleton_tip_state=state
    )
    await store.add_farmer_record(record, metadata)
    got = await store.get_farmer_record(LAUNCHER_ID)
    assert got is not None
    assert got.singleton_tip == spend
    assert got.singleton_tip_state == state
    assert got.singleton_tip_state.state == PoolSingletonState.FARMING_TO_POOL.value


async def test_get_unknown_farmer_returns_none(store: PoolStore) -> None:
    assert await store.get_farmer_record(ph(0xFF)) is None


async def test_add_farmer_record_is_upsert(
    store: PoolStore, farmer_record: FarmerRecord, metadata: RequestMetadata
) -> None:
    await store.add_farmer_record(farmer_record, metadata)
    updated = dataclasses.replace(farmer_record, points=uint64(5), difficulty=uint64(20))
    await store.add_farmer_record(updated, metadata)
    got = await store.get_farmer_record(LAUNCHER_ID)
    assert got is not None
    assert got.points == uint64(5)
    assert got.difficulty == uint64(20)
    # exactly one row
    assert await store.get_pay_to_singleton_phs() == {TARGET_PH}


async def test_update_difficulty(store: PoolStore, farmer_record: FarmerRecord, metadata: RequestMetadata) -> None:
    await store.add_farmer_record(farmer_record, metadata)
    await store.update_difficulty(LAUNCHER_ID, uint64(42))
    got = await store.get_farmer_record(LAUNCHER_ID)
    assert got is not None and got.difficulty == uint64(42)


async def test_update_singleton(
    store: PoolStore, farmer_record: FarmerRecord, metadata: RequestMetadata
) -> None:
    await store.add_farmer_record(farmer_record, metadata)
    spend = _coin_spend()
    state = _pooled_state(farmer_record.authentication_public_key)
    await store.update_singleton(LAUNCHER_ID, spend, state, False)
    got = await store.get_farmer_record(LAUNCHER_ID)
    assert got is not None
    assert got.singleton_tip == spend
    assert got.singleton_tip_state == state
    assert got.is_pool_member is False


async def test_get_pay_to_singleton_phs_is_distinct(
    store: PoolStore, farmer_record: FarmerRecord, metadata: RequestMetadata
) -> None:
    await store.add_farmer_record(farmer_record, metadata)
    # second farmer sharing the same p2_singleton_puzzle_hash
    second = dataclasses.replace(farmer_record, launcher_id=ph(0xBB), p2_singleton_puzzle_hash=TARGET_PH)
    await store.add_farmer_record(second, metadata)
    assert await store.get_pay_to_singleton_phs() == {TARGET_PH}


async def test_get_farmer_records_for_p2_singleton_phs(
    store: PoolStore, farmer_record: FarmerRecord, metadata: RequestMetadata
) -> None:
    assert await store.get_farmer_records_for_p2_singleton_phs(set()) == []
    await store.add_farmer_record(farmer_record, metadata)
    hits = await store.get_farmer_records_for_p2_singleton_phs({TARGET_PH})
    assert [r.launcher_id for r in hits] == [LAUNCHER_ID]
    assert await store.get_farmer_records_for_p2_singleton_phs({ph(0xEE)}) == []


async def test_points_and_payout_instructions_only_with_points(
    store: PoolStore, farmer_record: FarmerRecord, metadata: RequestMetadata
) -> None:
    # zero points -> excluded
    await store.add_farmer_record(farmer_record, metadata)
    assert await store.get_farmer_points_and_payout_instructions() == []

    # with points -> included
    await store.add_farmer_record(dataclasses.replace(farmer_record, points=uint64(7)), metadata)
    rows = await store.get_farmer_points_and_payout_instructions()
    assert rows == [(PAYOUT_PH, uint64(7), LAUNCHER_ID.hex())]


async def test_points_and_payout_instructions_accept_0x_prefixed_hex(
    store: PoolStore, farmer_record: FarmerRecord, metadata: RequestMetadata
) -> None:
    # A 0x-prefixed payout hash (accepted by validate_payout_instructions) must
    # still be readable — never wedge the payout loop on a legacy row.
    prefixed = dataclasses.replace(
        farmer_record, points=uint64(3), payout_instructions="0x" + PAYOUT_PH.hex()
    )
    await store.add_farmer_record(prefixed, metadata)
    rows = await store.get_farmer_points_and_payout_instructions()
    assert rows == [(PAYOUT_PH, uint64(3), LAUNCHER_ID.hex())]


async def test_points_and_payout_instructions_filtered_by_puzzle_hash(
    store: PoolStore, farmer_record: FarmerRecord, metadata: RequestMetadata
) -> None:
    await store.add_farmer_record(dataclasses.replace(farmer_record, points=uint64(9)), metadata)
    assert await store.get_farmer_points_and_payout_instructions({TARGET_PH}) == [
        (PAYOUT_PH, uint64(9), LAUNCHER_ID.hex())
    ]
    assert await store.get_farmer_points_and_payout_instructions({ph(0xEE)}) == []
    assert await store.get_farmer_points_and_payout_instructions(set()) == []


async def test_clear_farmer_points_all_and_filtered(
    store: PoolStore, farmer_record: FarmerRecord, metadata: RequestMetadata
) -> None:
    other = dataclasses.replace(farmer_record, launcher_id=ph(0xBB), p2_singleton_puzzle_hash=ph(0x38))
    await store.add_farmer_record(dataclasses.replace(farmer_record, points=uint64(5)), metadata)
    await store.add_farmer_record(dataclasses.replace(other, points=uint64(6)), metadata)

    await store.clear_farmer_points({TARGET_PH})
    rows = await store.get_farmer_points_and_payout_instructions()
    assert [r[1] for r in rows] == [uint64(6)]

    await store.clear_farmer_points()
    assert await store.get_farmer_points_and_payout_instructions() == []


async def test_add_partial_and_get_recent_partials(store: PoolStore) -> None:
    for ts, diff in [(uint64(1000), uint64(10)), (uint64(2000), uint64(20)), (uint64(3000), uint64(40))]:
        await store.add_partial(LAUNCHER_ID, ts, diff)
    # most-recent-first
    assert await store.get_recent_partials(LAUNCHER_ID, 20) == [
        (uint64(3000), uint64(40)),
        (uint64(2000), uint64(20)),
        (uint64(1000), uint64(10)),
    ]
    # count limit
    assert await store.get_recent_partials(LAUNCHER_ID, 2) == [
        (uint64(3000), uint64(40)),
        (uint64(2000), uint64(20)),
    ]
    # isolated per launcher
    assert await store.get_recent_partials(ph(0xCC), 10) == []


async def test_close_and_reconnect_persists(
    config: PoolConfig, farmer_record: FarmerRecord, metadata: RequestMetadata
) -> None:
    """Farmer state must survive a process restart (WAL SQLite on disk)."""
    s = PoolStore(config.db_path)
    await s.connect()
    await s.add_farmer_record(farmer_record, metadata)
    await s.close()

    await s.connect()
    got = await s.get_farmer_record(LAUNCHER_ID)
    assert got is not None
    assert got.launcher_id == LAUNCHER_ID
    assert got.payout_instructions == PAYOUT_PH.hex()
    await s.close()
