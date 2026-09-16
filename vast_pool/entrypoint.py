"""
vast_pool entrypoint — start the v2 (chia_pool) engine with the secure-the-bag
payout overlay.

Same startup as :func:`chia_pool.reference.start_async` (node + wallet RPC,
store, farmer RPC server, pooling tasks), but:

- the service is a :class:`vast_pool.service.BagService` (payouts escrowed in
  coin trees instead of a chunked wallet send), and
- one extra pooling loop runs :meth:`BagService.bag_maintenance` on the same
  ``service_loop_intervals`` cadence, advancing bag unwinds.

Invoked by the v2 engine image as ``python -m vast_pool.entrypoint`` with
``POOL_V2_AUTH_SK`` + ``POOL_ROOT`` in the environment.
"""

from __future__ import annotations

import asyncio
import logging
import os
import pathlib

from chia_rs.sized_bytes import bytes32

from chia_pool.api.server import CONFIG_FILE_NAME, Config as ServerConfig
from chia_pool.config_loading import canonical_load_config
from chia_pool.farmer_rpc import v2
from chia_pool.node.rpc_wrapper import NodeRPC
from chia_pool.server.config import ConfigSchema
from chia_pool.server.farmer_rpc import FarmerRPCServer
from chia_pool.server.pooling_tasks import PoolServer, _create_loop
from chia_pool.store.sqlite import Store
from chia_pool.wallet.rpc_wrapper import WalletRPC
from chia_pool.server.logging import setup_logging

from vast_pool.service import BagService

logger = logging.getLogger("vast_pool")


async def start_async(*, auth_sk: bytes32, root_path: pathlib.Path) -> None:
    server_config = canonical_load_config(
        root_path=root_path, config_filename=CONFIG_FILE_NAME, schema_validation=ConfigSchema(), config_type=ServerConfig
    )
    interval = server_config["service_loop_intervals"]
    # Pool tasks log to the "pool_server" logger (configured by PoolServer);
    # mirror the stdout handler onto "vast_pool" so bag escrow/unwind activity
    # is visible in pod logs too.
    setup_logging(logger, server_config["logging"])
    async with (
        NodeRPC.create(root_path=root_path) as node_rpc,
        WalletRPC.create(root_path=root_path) as wallet_rpc,
        Store.create(root_path=root_path) as store,
    ):
        service = await BagService.start(store=store, full_node=node_rpc, wallet=wallet_rpc, root_path=root_path)
        async with (
            PoolServer.create_pooling_tasks(service=service, root_path=root_path),
            FarmerRPCServer.create_rpc(
                farmer_rpcs={"v2": v2.METADATA},
                service=service,
                token_sk=auth_sk,
                root_path=root_path,
            ),
        ):
            # One extra loop on the same cadence advances bag unwinds.
            logger.info("starting bag maintenance loop (interval=%ss)", interval)
            await _create_loop(func=service.bag_maintenance, interval=interval, logger=logger)()


def main() -> None:
    auth_sk = bytes32.from_hexstr(os.environ["POOL_V2_AUTH_SK"])
    root_path = pathlib.Path(os.environ.get("POOL_ROOT", "/root/.chia-pool"))
    asyncio.run(start_async(auth_sk=auth_sk, root_path=root_path))


if __name__ == "__main__":
    main()