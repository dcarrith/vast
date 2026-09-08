"""Shared fixtures for the app_protocol test suite.

The suite runs with ``asyncio_mode = auto`` (see ``pytest.ini``) inside the
engine image, so ``chia`` / ``chia_rs`` / ``aiosqlite`` are importable and
each test gets its own SQLite file under pytest's ``tmp_path``. No network:
nothing here talks to a node or wallet.
"""

from __future__ import annotations

import dataclasses
from pathlib import Path
from typing import AsyncGenerator

import pytest
from aiohttp.test_utils import TestClient, TestServer
from chia.protocols.pool_protocol import get_current_authentication_token
from chia_rs import AugSchemeMPL, G1Element
from chia_rs.sized_bytes import bytes32
from chia_rs.sized_ints import uint64

from app_protocol.pool import PoolProtocol
from app_protocol.record import FarmerRecord
from app_protocol.server import PoolServer
from app_protocol.store import PoolStore
from app_protocol.types import PoolConfig
from app_protocol.util import RequestMetadata


def ph(seed: int) -> bytes32:
    """Deterministic 32-byte puzzle hash / id derived from a single seed byte."""
    return bytes32(bytes([seed & 0xFF]) * 32)


# Shared identities. LAUNCHER_ID is the farmer's on-chain singleton id.
LAUNCHER_ID = ph(0xAA)
TARGET_PH = ph(0x34)
PAYOUT_PH = ph(0x36)


@pytest.fixture
def config(tmp_path: Path) -> PoolConfig:
    return PoolConfig(
        name="Vast Test Pool",
        fee=0.01,
        minimum_difficulty=10,
        default_difficulty=10,
        relative_lock_height=100,
        target_puzzle_hash=TARGET_PH,
        genesis_challenge=ph(0x37),
        min_payout=100_000_000,
        db_path=str(tmp_path / "test-pool.sqlite"),
        network="testnet11",
        internal_api_token="test-internal-token",
    )


@pytest.fixture
def config_without_internal_token(config: PoolConfig) -> PoolConfig:
    return dataclasses.replace(config, internal_api_token=None)


@pytest.fixture
async def store(config: PoolConfig) -> AsyncGenerator[PoolStore, None]:
    store = PoolStore(config.db_path)
    await store.connect()
    try:
        yield store
    finally:
        await store.close()


@pytest.fixture
def pool(config: PoolConfig, store: PoolStore) -> PoolProtocol:
    return PoolProtocol(config, store=store)


@pytest.fixture
def app(config: PoolConfig, store: PoolStore):
    return PoolServer(config, store=store).create_app()


@pytest.fixture
async def client(app) -> AsyncGenerator[TestClient, None]:
    async with TestClient(TestServer(app)) as c:
        yield c


@pytest.fixture
def farmer_sk():
    """The farmer's authentication secret key (32-byte seed -> deterministic)."""
    return AugSchemeMPL.key_gen(ph(0xB1))


@pytest.fixture
def farmer_pubkey(farmer_sk) -> G1Element:
    return farmer_sk.public_key()


@pytest.fixture
def farmer_record(farmer_pubkey: G1Element) -> FarmerRecord:
    return FarmerRecord(
        launcher_id=LAUNCHER_ID,
        p2_singleton_puzzle_hash=TARGET_PH,
        delay_time=uint64(1800),
        delay_puzzle_hash=ph(0x35),
        authentication_public_key=farmer_pubkey,
        singleton_tip=None,
        singleton_tip_state=None,
        points=uint64(0),
        difficulty=uint64(10),
        payout_instructions=PAYOUT_PH.hex(),
        is_pool_member=True,
    )


@pytest.fixture
def metadata() -> RequestMetadata:
    return RequestMetadata(
        url="http://test/pool", scheme="http", headers={"host": "test"}, remote="127.0.0.1"
    )


@pytest.fixture
def valid_token() -> uint64:
    """Current chia 2.7.3 rolling-window token: (now // 60) // timeout.

    2.7.3 changed the scheme from ``token ~= time.time()`` to a bucket index
    validated by ``abs(token - current) <= timeout``; chia farmers of that
    release generate exactly this value.
    """
    return get_current_authentication_token(5)
