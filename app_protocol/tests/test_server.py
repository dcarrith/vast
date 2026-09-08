"""PoolServer HTTP tests — real aiohttp app over a test server.

Exercises the protocol endpoints end-to-end without node RPC: /health, /,
/pool_info, /farmer GET, /login, /internal/farmer, the token + signature
gates, error envelopes, and CORS headers.
"""

from __future__ import annotations

import time

import pytest
from aiohttp.test_utils import TestClient
from chia.protocols.pool_protocol import AuthenticationPayload, PoolErrorCode
from chia.util.hash import std_hash
from chia_rs import AugSchemeMPL, G2Element
from chia_rs.sized_ints import uint64

from app_protocol.store import PoolStore

from conftest import LAUNCHER_ID, TARGET_PH, PAYOUT_PH, ph


def _auth_signature(farmer_sk, method: str, token: uint64) -> str:
    """Sign the pool authentication payload the way a chia farmer does."""
    message = std_hash(AuthenticationPayload(method, LAUNCHER_ID, TARGET_PH, token))
    return "0x" + AugSchemeMPL.sign(farmer_sk, message).to_bytes().hex()


async def _register_farmer(store: PoolStore, farmer_record, metadata) -> None:
    await store.add_farmer_record(farmer_record, metadata)


# ---------------------------------------------------------------------- #
# non-protocol endpoints
# ---------------------------------------------------------------------- #
async def test_index(client: TestClient) -> None:
    res = await client.get("/")
    assert res.status == 200
    assert (await res.text()) == "vast.farm Chia pool"


async def test_health_returns_ok(client: TestClient) -> None:
    res = await client.get("/health")
    assert res.status == 200
    assert await res.json() == {"status": "ok"}


async def test_unknown_route_404(client: TestClient) -> None:
    res = await client.get("/nope")
    assert res.status == 404


# ---------------------------------------------------------------------- #
# /pool_info
# ---------------------------------------------------------------------- #
async def test_pool_info_shape(client: TestClient) -> None:
    res = await client.get("/pool_info")
    assert res.status == 200
    body = await res.json()
    assert body == {
        "name": "Vast Test Pool",
        "logo_url": "https://vast.farm/logo.png",
        "minimum_difficulty": 10,
        "relative_lock_height": 100,
        "protocol_version": 1,
        "fee": "0.01",
        "description": "Chia pool by vast.farm",
        "target_puzzle_hash": "0x" + bytes(TARGET_PH).hex(),
        "authentication_token_timeout": 5,
    }


# ---------------------------------------------------------------------- #
# /farmer GET
# ---------------------------------------------------------------------- #
async def test_get_farmer_success(
    client: TestClient, store: PoolStore, farmer_record, farmer_sk, metadata, valid_token
) -> None:
    await _register_farmer(store, farmer_record, metadata)
    sig = _auth_signature(farmer_sk, "get_farmer", valid_token)
    res = await client.get(f"/farmer?launcher_id=0x{LAUNCHER_ID.hex()}&authentication_token={valid_token}&signature={sig}")
    assert res.status == 200
    body = await res.json()
    assert body["authentication_public_key"] == "0x" + bytes(farmer_record.authentication_public_key).hex()
    assert body["payout_instructions"] == PAYOUT_PH.hex()
    assert body["current_difficulty"] == 10
    assert body["current_points"] == 0


async def test_get_farmer_invalid_token(
    client: TestClient, store: PoolStore, farmer_record, farmer_sk, metadata, valid_token
) -> None:
    """A token far outside the rolling window (100 buckets away) must be rejected."""
    await _register_farmer(store, farmer_record, metadata)
    stale_token = uint64(int(valid_token) + 100)
    sig = _auth_signature(farmer_sk, "get_farmer", stale_token)
    res = await client.get(f"/farmer?launcher_id=0x{LAUNCHER_ID.hex()}&authentication_token={stale_token}&signature={sig}")
    assert res.status == 200  # protocol errors are 200 + error_code
    body = await res.json()
    assert body["error_code"] == int(PoolErrorCode.INVALID_AUTHENTICATION_TOKEN.value)


async def test_get_farmer_invalid_signature(
    client: TestClient, store: PoolStore, farmer_record, metadata, valid_token
) -> None:
    await _register_farmer(store, farmer_record, metadata)
    other_sk = AugSchemeMPL.key_gen(ph(0xDE))
    sig = _auth_signature(other_sk, "get_farmer", valid_token)
    res = await client.get(f"/farmer?launcher_id=0x{LAUNCHER_ID.hex()}&authentication_token={valid_token}&signature={sig}")
    body = await res.json()
    assert body["error_code"] == int(PoolErrorCode.INVALID_SIGNATURE.value)


async def test_get_farmer_malformed_signature(
    client: TestClient, store: PoolStore, farmer_record, metadata, valid_token
) -> None:
    await _register_farmer(store, farmer_record, metadata)
    res = await client.get(f"/farmer?launcher_id=0x{LAUNCHER_ID.hex()}&authentication_token={valid_token}&signature=zzz")
    body = await res.json()
    assert body["error_code"] == int(PoolErrorCode.INVALID_SIGNATURE.value)
    assert "Malformed" in body["error_message"]


async def test_get_farmer_unknown_launcher(client: TestClient, valid_token) -> None:
    res = await client.get(f"/farmer?launcher_id=0x{ph(0xEE).hex()}&authentication_token={valid_token}&signature=0x00")
    body = await res.json()
    assert body["error_code"] == int(PoolErrorCode.FARMER_NOT_KNOWN.value)


# ---------------------------------------------------------------------- #
# /login GET
# ---------------------------------------------------------------------- #
async def test_login_success(
    client: TestClient, store: PoolStore, farmer_record, farmer_sk, metadata, valid_token
) -> None:
    await _register_farmer(store, farmer_record, metadata)
    await store.add_partial(LAUNCHER_ID, uint64(int(time.time()) - 60), uint64(10))
    sig = _auth_signature(farmer_sk, "get_login", valid_token)
    res = await client.get(f"/login?launcher_id=0x{LAUNCHER_ID.hex()}&authentication_token={valid_token}&signature={sig}")
    assert res.status == 200
    body = await res.json()
    assert body["farmer_record"]["launcher_id"] == LAUNCHER_ID.hex()
    assert body["farmer_record"]["payout_instructions"] == PAYOUT_PH.hex()
    assert body["recent_partials"] == [{"timestamp": body["recent_partials"][0]["timestamp"], "difficulty": 10}]


async def test_login_missing_params_error_envelope(client: TestClient) -> None:
    """Missing query params surface as the protocol error envelope (200 + code)."""
    res = await client.get("/login")
    assert res.status == 200
    body = await res.json()
    assert "error_code" in body and "error_message" in body


# ---------------------------------------------------------------------- #
# /internal/farmer (non-protocol, token-gated)
# ---------------------------------------------------------------------- #
async def test_internal_farmer_disabled_without_token(
    config_without_internal_token, tmp_path
) -> None:
    """With no internal_api_token configured, /internal/farmer is 503."""
    from aiohttp.test_utils import TestServer

    from app_protocol.server import PoolServer
    from app_protocol.store import PoolStore

    store = PoolStore(str(tmp_path / "no-token.sqlite"))
    await store.connect()
    try:
        app = PoolServer(config_without_internal_token, store=store).create_app()
        async with TestClient(TestServer(app)) as c:
            res = await c.get(f"/internal/farmer?launcher_id=0x{LAUNCHER_ID.hex()}")
            assert res.status == 503
            body = await res.json()
        assert body["error_message"] == "internal API disabled"
    finally:
        await store.close()


async def test_internal_farmer_unauthorized(
    client: TestClient, store: PoolStore, farmer_record, metadata
) -> None:
    await _register_farmer(store, farmer_record, metadata)
    res = await client.get(f"/internal/farmer?launcher_id=0x{LAUNCHER_ID.hex()}", headers={"X-Pool-Internal": "wrong"})
    assert res.status == 403


async def test_internal_farmer_success(
    client: TestClient, store: PoolStore, farmer_record, metadata
) -> None:
    await _register_farmer(store, farmer_record, metadata)
    res = await client.get(f"/internal/farmer?launcher_id=0x{LAUNCHER_ID.hex()}", headers={"X-Pool-Internal": "test-internal-token"})
    assert res.status == 200
    body = await res.json()
    assert body["farmer_record"]["launcher_id"] == LAUNCHER_ID.hex()
    assert body["farmer_record"]["payout_instructions"] == PAYOUT_PH.hex()


async def test_internal_farmer_unknown_launcher(
    client: TestClient, store: PoolStore, metadata
) -> None:
    res = await client.get(f"/internal/farmer?launcher_id=0x{ph(0xEE).hex()}", headers={"X-Pool-Internal": "test-internal-token"})
    assert res.status == 404


# ---------------------------------------------------------------------- #
# CORS
# ---------------------------------------------------------------------- #
async def test_cors_headers_present(client: TestClient) -> None:
    res = await client.get("/pool_info")
    assert res.headers.get("Access-Control-Allow-Origin") == "*"


async def test_cors_on_error_response(client: TestClient) -> None:
    res = await client.get("/login")
    assert res.headers.get("Access-Control-Allow-Origin") == "*"
