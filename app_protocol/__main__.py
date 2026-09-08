"""Run the vast.farm pool protocol engine as a standalone service.

    python -m app_protocol

Configuration is read from environment variables (``POOL_*``) with sensible
defaults that match :class:`app_protocol.types.PoolConfig`. This is the
production entry point: it boots the :class:`app_protocol.pool.PoolProtocol`
(loops, store, RPC clients) and serves the Chia pool HTTP API
(:mod:`app_protocol.server`).
"""

from __future__ import annotations

import asyncio
import logging
import os
import signal
import sys
from typing import Optional

from aiohttp import web
from chia_rs.sized_bytes import bytes32

from .server import PoolServer
from .types import PoolConfig


def _env(name: str, default: str) -> str:
    return os.environ.get(name, default)


def _env_int(name: str, default: int) -> int:
    try:
        return int(os.environ.get(name, str(default)))
    except (ValueError, TypeError):
        return default


def _env_bytes32(name: str, default: Optional[str] = None) -> Optional["bytes32"]:
    """Read a 32-byte hex value from the environment (optional 0x prefix)."""
    raw = os.environ.get(name)
    if raw is None:
        raw = default
    if raw is None:
        return None
    value = raw.removeprefix("0x")
    if len(value) != 64:
        raise ValueError(f"{name} must be a 32-byte hex value, got {raw!r}")
    return bytes32(bytes.fromhex(value))


def build_config_from_env() -> PoolConfig:
    """Assemble a :class:`PoolConfig` from ``POOL_*`` environment variables."""
    return PoolConfig(
        name=_env("POOL_NAME", "vast.farm"),
        description=_env("POOL_DESCRIPTION", "Chia pool by vast.farm"),
        logo_url=_env("POOL_LOGO_URL", "https://vast.farm/logo.png"),
        fee=float(_env("POOL_FEE", "0.01")),
        minimum_difficulty=_env_int("POOL_MIN_DIFFICULTY", 10),
        default_difficulty=_env_int("POOL_DEFAULT_DIFFICULTY", 10),
        protocol_version=_env_int("POOL_PROTOCOL_VERSION", 1),
        relative_lock_height=_env_int("POOL_RELATIVE_LOCK_HEIGHT", 100),
        target_puzzle_hash=_env_bytes32(
            "POOL_TARGET_PUZZLE_HASH",
            "344587cf06a39db471d2cc027504e8688a0a67cce961253500c956c73603fd58",
        ),
        genesis_challenge=_env_bytes32("CHIA_GENESIS_CHALLENGE"),
        authentication_token_timeout=_env_int("POOL_AUTH_TOKEN_TIMEOUT", 5),
        min_payout=_env_int("POOL_MIN_PAYOUT", 100_000_000),
        max_additions_per_tx=_env_int("POOL_MAX_ADDITIONS", 400),
        welcome_message=_env("POOL_WELCOME", "Welcome to vast.farm. Happy farming."),
        partial_time_limit=_env_int("POOL_PARTIAL_TIME_LIMIT", 120),
        farmer_update_cooldown_seconds=_env_int("POOL_FARMER_UPDATE_COOLDOWN", 120),
        confirmation_security_threshold=_env_int("POOL_CONFIRMATION_THRESHOLD", 180),
        number_of_partials_target=_env_int("POOL_PARTIALS_TARGET", 3),
        time_target=_env_int("POOL_TIME_TARGET", 1200),
        node_host=_env("POOL_NODE_HOST", "127.0.0.1"),
        node_port=_env_int("POOL_NODE_PORT", 8555),
        wallet_host=_env("POOL_WALLET_HOST", "127.0.0.1"),
        wallet_port=_env_int("POOL_WALLET_PORT", 9256),
        wallet_id=_env_int("POOL_WALLET_ID", 1),
        wallet_fingerprint=_env_int("POOL_WALLET_FINGERPRINT", 0),
        db_path=_env("POOL_DB_PATH", "pooldb.sqlite"),
        server_host=_env("POOL_SERVER_HOST", "0.0.0.0"),
        server_port=_env_int("POOL_SERVER_PORT", 8443),
        root_path=os.environ.get("CHIA_ROOT") or None,
        network=_env("POOL_NETWORK", "mainnet"),
        internal_api_token=os.environ.get("POOL_INTERNAL_API_TOKEN") or None,
    )


async def _run() -> None:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(name)s %(levelname)s %(message)s")
    log = logging.getLogger("app_protocol")

    config = build_config_from_env()
    server = PoolServer(config)
    await server.start()

    app = server.create_app()
    runner = web.AppRunner(app, access_log=None)
    await runner.setup()
    site = web.TCPSite(runner, config.server_host, config.server_port)
    await site.start()
    log.info("Pool HTTP API listening on %s:%s", config.server_host, config.server_port)

    # Run until interrupted.
    stop = asyncio.Event()

    def _shutdown() -> None:
        log.info("Received shutdown signal")
        stop.set()

    loop = asyncio.get_running_loop()
    for sig in (signal.SIGINT, signal.SIGTERM):
        try:
            loop.add_signal_handler(sig, _shutdown)
        except (NotImplementedError, RuntimeError):
            pass

    await stop.wait()

    await runner.cleanup()
    await server.stop()
    log.info("Pool engine shut down cleanly")


def main() -> int:
    try:
        asyncio.run(_run())
    except KeyboardInterrupt:
        pass
    return 0


if __name__ == "__main__":
    sys.exit(main())
