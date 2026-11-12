"""HTTP front-end for the Chia pool protocol (aiohttp).

Exposes the canonical pool endpoints the chia farmer client talks to:

    GET  /            -> index
    GET  /pool_info   -> GetPoolInfoResponse
    GET  /farmer      -> GetFarmerResponse      (auth: token + BLS signature)
    POST /farmer      -> PostFarmerResponse     (auth: token, then add_farmer)
    PUT  /farmer      -> update response dict   (auth: token, then update_farmer)
    POST /partial     -> PostPartialResponse    (auth: token, then process_partial)
    GET  /login       -> farmer record + recent partials (auth: token + signature)

All protocol logic (BLS aggregate verification, singleton-state resolution,
proof-of-space verification, difficulty adjustment, reward collection, payouts)
lives in :class:`app_protocol.pool.PoolProtocol`; this module only parses HTTP,
enforces the authentication-token + signature gate, and serializes responses.
"""

from __future__ import annotations

import hmac
import logging
import time
import traceback
from typing import Any, Dict, Optional

from aiohttp import web
from chia.protocols.pool_protocol import (
    AuthenticationPayload,
    GetFarmerResponse,
    GetPoolInfoResponse,
    POOL_PROTOCOL_VERSION,
    PoolErrorCode,
    PostFarmerRequest,
    PostFarmerResponse,
    PostPartialRequest,
    PostPartialResponse,
    PutFarmerRequest,
    validate_authentication_token,
)
from chia.util.byte_types import hexstr_to_bytes
from chia.util.hash import std_hash
from chia_rs import AugSchemeMPL, G2Element
from chia_rs.sized_bytes import bytes32
from chia_rs.sized_ints import uint32, uint64

from .pool import PoolProtocol
from .record import FarmerRecord
from .types import PoolConfig
from .util import RequestMetadata


def _allow_cors(response: web.Response) -> web.Response:
    response.headers["Access-Control-Allow-Origin"] = "*"
    response.headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, OPTIONS"
    response.headers["Access-Control-Allow-Headers"] = "Content-Type"
    return response


def _error_response(code: PoolErrorCode, message: str) -> web.Response:
    return web.json_response(
        {"error_code": int(code.value), "error_message": message}, status=200
    )


class PoolServer:
    """aiohttp wrapper around :class:`PoolProtocol`."""

    def __init__(
        self,
        config: PoolConfig,
        store=None,
    ) -> None:
        self.log = logging.getLogger("app_protocol.server")
        self.config = config
        self.pool = PoolProtocol(config, store=store)
        self.host = config.server_host
        self.port = config.server_port

    # ------------------------------------------------------------------ #
    # lifecycle
    # ------------------------------------------------------------------ #
    async def start(self) -> None:
        await self.pool.start()

    async def stop(self) -> None:
        await self.pool.stop()

    # ------------------------------------------------------------------ #
    # request helpers
    # ------------------------------------------------------------------ #
    def _metadata(self, request: web.Request) -> RequestMetadata:
        return RequestMetadata(
            url=str(request.url),
            scheme=request.scheme,
            headers=dict(request.headers),
            cookies=dict(request.cookies),
            query=dict(request.query),
            remote=request.remote,
        )

    def _check_token(self, launcher_id: bytes32, token: uint64) -> Optional[web.Response]:
        if not validate_authentication_token(token, self.pool.authentication_token_timeout):
            return _error_response(
                PoolErrorCode.INVALID_AUTHENTICATION_TOKEN,
                f"authentication_token {token} invalid for farmer {launcher_id.hex()}.",
            )
        return None

    def _verify_farmer_signature(
        self,
        farmer_record: FarmerRecord,
        method_name: str,
        launcher_id: bytes32,
        token: uint64,
        signature_hex: str,
    ) -> Optional[web.Response]:
        try:
            signature = G2Element.from_bytes(hexstr_to_bytes(signature_hex))
        except Exception as e:  # noqa: BLE001
            return _error_response(PoolErrorCode.INVALID_SIGNATURE, f"Malformed signature: {e}")
        message = std_hash(
            AuthenticationPayload(
                method_name, launcher_id, self.pool.default_target_puzzle_hash, token
            )
        )
        if not AugSchemeMPL.verify(farmer_record.authentication_public_key, message, signature):
            return _error_response(
                PoolErrorCode.INVALID_SIGNATURE,
                f"Failed to verify signature for launcher_id {launcher_id.hex()}.",
            )
        return None

    def _wrap(self, handler):
        async def inner(request: web.Request) -> web.Response:
            try:
                res = await handler(request)
                if res is None:
                    res = web.Response()
            except Exception as e:  # noqa: BLE001
                self.log.warning("Error while handling message: %s", traceback.format_exc())
                msg = e.args[0] if len(e.args) > 0 else str(e)
                res = _error_response(PoolErrorCode.SERVER_EXCEPTION, f"{msg}")
            return _allow_cors(res)

        return inner

    # ------------------------------------------------------------------ #
    # handlers
    # ------------------------------------------------------------------ #
    async def _index(self, request: web.Request) -> web.Response:
        return web.Response(text="vast.farm Chia pool")

    async def _health(self, request: web.Request) -> web.Response:
        """Liveness/readiness probe. Not part of the Chia pool protocol.

        Deliberately unwrapped: a probe must never be masked by the protocol
        error envelope (which always answers 200).
        """
        return web.json_response({"status": "ok"})

    async def _get_pool_info(self, request: web.Request) -> web.Response:
        info = self.pool.get_pool_info()
        res = GetPoolInfoResponse(
            info["name"],
            info["logo_url"],
            uint64(info["minimum_difficulty"]),
            uint32(info["relative_lock_height"]),
            POOL_PROTOCOL_VERSION,
            info["fee"],
            info["description"],
            bytes32(bytes.fromhex(info["target_puzzle_hash"].removeprefix("0x"))),
            info["authentication_token_timeout"],
        )
        return web.json_response(res.to_json_dict())

    async def _get_farmer(self, request: web.Request) -> web.Response:
        launcher_id = bytes32(hexstr_to_bytes(request.rel_url.query["launcher_id"]))
        token = uint64(int(request.rel_url.query["authentication_token"]))

        token_error = self._check_token(launcher_id, token)
        if token_error is not None:
            return token_error

        farmer_record = await self.pool.store.get_farmer_record(launcher_id)
        if farmer_record is None:
            return _error_response(
                PoolErrorCode.FARMER_NOT_KNOWN,
                f"Farmer with launcher_id {launcher_id.hex()} unknown.",
            )

        sig_error = self._verify_farmer_signature(
            farmer_record, "get_farmer", launcher_id, token, request.rel_url.query["signature"]
        )
        if sig_error is not None:
            return sig_error

        res = GetFarmerResponse(
            farmer_record.authentication_public_key,
            farmer_record.payout_instructions,
            farmer_record.difficulty,
            farmer_record.points,
        )
        self.log.info("get_farmer response %s", res.to_json_dict())
        return web.json_response(res.to_json_dict())

    async def _post_farmer(self, request: web.Request) -> web.Response:
        post_farmer_request: PostFarmerRequest = PostFarmerRequest.from_json_dict(
            await request.json()
        )
        token_error = self._check_token(
            post_farmer_request.payload.launcher_id,
            post_farmer_request.payload.authentication_token,
        )
        if token_error is not None:
            return token_error

        response = await self.pool.add_farmer(
            post_farmer_request, self._metadata(request)
        )
        self.log.info(
            "post_farmer response %s launcher_id=%s",
            response, post_farmer_request.payload.launcher_id.hex(),
        )
        return web.json_response(response)

    async def _put_farmer(self, request: web.Request) -> web.Response:
        raw_body = await request.json()
        if isinstance(raw_body, dict) and isinstance(raw_body.get("payload"), dict):
            raw_body["payload"].setdefault("authentication_token_v2", "")
        put_farmer_request: PutFarmerRequest = PutFarmerRequest.from_json_dict(raw_body)
        token_error = self._check_token(
            put_farmer_request.payload.launcher_id,
            put_farmer_request.payload.authentication_token,
        )
        if token_error is not None:
            return token_error

        response = await self.pool.update_farmer(
            put_farmer_request, self._metadata(request)
        )
        self.log.info(
            "put_farmer response %s launcher_id=%s",
            response, put_farmer_request.payload.launcher_id.hex(),
        )
        return web.json_response(response)

    async def _post_partial(self, request: web.Request) -> web.Response:
        start_time = time.time()
        raw_body = await request.json()
        if isinstance(raw_body, dict):
            raw_body.setdefault("authentication_token_v2", "")
        partial: PostPartialRequest = PostPartialRequest.from_json_dict(raw_body)
        token_error = self._check_token(
            partial.payload.launcher_id, partial.payload.authentication_token
        )
        if token_error is not None:
            return token_error

        farmer_record = await self.pool.store.get_farmer_record(partial.payload.launcher_id)
        if farmer_record is None:
            return _error_response(
                PoolErrorCode.FARMER_NOT_KNOWN,
                f"Farmer with launcher_id {partial.payload.launcher_id.hex()} not known.",
            )

        response = await self.pool.process_partial(
            partial, farmer_record, uint64(int(start_time))
        )
        self.log.info(
            "post_partial response %s time=%s launcher_id=%s",
            response, time.time() - start_time, partial.payload.launcher_id.hex(),
        )
        return web.json_response(response)

    async def _get_login(self, request: web.Request) -> web.Response:
        launcher_id = bytes32(hexstr_to_bytes(request.rel_url.query["launcher_id"]))
        token = uint64(int(request.rel_url.query["authentication_token"]))

        token_error = self._check_token(launcher_id, token)
        if token_error is not None:
            return token_error

        farmer_record = await self.pool.store.get_farmer_record(launcher_id)
        if farmer_record is None:
            return _error_response(
                PoolErrorCode.FARMER_NOT_KNOWN,
                f"Farmer with launcher_id {launcher_id.hex()} unknown.",
            )

        sig_error = self._verify_farmer_signature(
            farmer_record, "get_login", launcher_id, token, request.rel_url.query["signature"]
        )
        if sig_error is not None:
            return sig_error

        self.log.info("Login successful for launcher_id: %s", launcher_id.hex())
        recent_partials = await self.pool.store.get_recent_partials(launcher_id, 20)
        response: Dict[str, Any] = {
            "farmer_record": farmer_record.to_dict(),
            "recent_partials": [
                {"timestamp": int(ts), "difficulty": int(diff)} for ts, diff in recent_partials
            ],
        }
        return web.json_response(response)

    async def _get_internal_farmer(self, request: web.Request) -> web.Response:
        """Internal (non-protocol) endpoint: mirror the farmer record to the dashboard.

        Requires the ``X-Pool-Internal`` header to match ``internal_api_token``.
        Disabled (503) when no token is configured. Not part of the Chia pool
        protocol; only the PHP dashboard calls it.
        """
        expected = self.config.internal_api_token
        if not expected:
            return web.json_response(
                {"error_code": 1, "error_message": "internal API disabled"}, status=503
            )
        provided = request.headers.get("X-Pool-Internal", "")
        if not hmac.compare_digest(provided, expected):
            return web.json_response(
                {"error_code": 1, "error_message": "unauthorized"}, status=403
            )
        launcher_hex = (request.rel_url.query.get("launcher_id") or "").removeprefix("0x")
        try:
            launcher_id = bytes32(bytes.fromhex(launcher_hex))
        except Exception:  # noqa: BLE001
            return web.json_response(
                {"error_code": 1, "error_message": "invalid launcher_id"}, status=400
            )
        record = await self.pool.store.get_farmer_record(launcher_id)
        if record is None:
            return web.json_response(
                {"error_code": 1, "error_message": f"farmer {launcher_id.hex()} unknown"}, status=404
            )
        return web.json_response({"farmer_record": record.to_dict()})

    # ------------------------------------------------------------------ #
    # app
    # ------------------------------------------------------------------ #
    def create_app(self) -> web.Application:
        app = web.Application()
        app.add_routes(
            [
                web.get("/", self._wrap(self._index)),
                web.options("/", self._wrap(self._index)),
                web.get("/health", self._health),
                web.get("/pool_info", self._wrap(self._get_pool_info)),
                web.get("/farmer", self._wrap(self._get_farmer)),
                web.post("/farmer", self._wrap(self._post_farmer)),
                web.put("/farmer", self._wrap(self._put_farmer)),
                web.options("/farmer", self._wrap(self._index)),
                web.post("/partial", self._wrap(self._post_partial)),
                web.options("/partial", self._wrap(self._index)),
                web.get("/login", self._wrap(self._get_login)),
                web.get("/internal/farmer", self._wrap(self._get_internal_farmer)),
            ]
        )
        return app
