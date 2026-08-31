"""Full-node + wallet RPC clients (chia 2.7.3 layout).

In chia 2.7.3 the typed RPC clients moved out of ``chia.rpc``:
- node   -> ``chia.full_node.full_node_rpc_client.FullNodeRpcClient``
- wallet -> ``chia.wallet.wallet_rpc_client.WalletRpcClient``

Both ``.create(...)`` coroutines require the chia root path (for the SSL
context) and the loaded config (``net_config``). We centralise that here so
callers never touch the SSL plumbing directly.
"""

from __future__ import annotations

from pathlib import Path
from typing import Optional

from chia.util.config import load_config
from chia.util.default_root import DEFAULT_ROOT_PATH

from app_protocol.types import PoolConfig


def _root_path(config: PoolConfig) -> Path:
    # load_config() and the RPC client .create() both require a pathlib.Path.
    return Path(config.root_path) if config.root_path else Path(DEFAULT_ROOT_PATH)


def _load_net_config(config: PoolConfig) -> dict:
    # load_config(root_path, filename) -> full config dict (includes private_ssl_ca)
    return load_config(_root_path(config), "config.yaml")


async def create_node_client(config: PoolConfig):
    from chia.full_node.full_node_rpc_client import FullNodeRpcClient

    return await FullNodeRpcClient.create(
        config.node_host,
        config.node_port,
        _root_path(config),
        _load_net_config(config),
    )


async def create_wallet_client(config: PoolConfig):
    from chia.wallet.wallet_rpc_client import WalletRpcClient

    return await WalletRpcClient.create(
        config.wallet_host,
        config.wallet_port,
        _root_path(config),
        _load_net_config(config),
    )


async def node_and_wallet(config: PoolConfig) -> tuple:
    """Return ``(node_client, wallet_client)``. Caller owns closing them."""
    node = await create_node_client(config)
    wallet = await create_wallet_client(config)
    return node, wallet


def close_client(client: Optional[object]) -> None:
    """Chia 2.7.3 ``close()`` is synchronous and returns None (not awaitable)."""
    if client is None:
        return
    close = getattr(client, "close", None)
    if close is not None:
        close()
