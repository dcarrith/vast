"""Wallet-RPC contract + payout-path tests.

In chia 2.7.3 the wallet RPC methods migrated to typed request objects
(``GetWalletBalance``, ``SendTransactionMulti``, ...). Calling them with raw
arguments crashed the engine on first deploy (``get_wallet_balance(int)``).
These tests pin that contract and exercise the engine's wallet-facing paths
against stubs, since no wallet exists in the test environment:

- ``start()``/``stop()`` lifecycle with stub node+wallet clients
- one ``submit_payment_loop`` iteration (typed send + confirmation poll)
- signature pins for every wallet-RPC method the engine calls
"""

from __future__ import annotations

import asyncio
import contextlib
import inspect
import time
from types import SimpleNamespace

from chia.wallet.wallet_request_types import (
    CreateSignedTransaction,
    GetTransaction,
    GetWalletBalance,
    LogIn,
    SendTransactionMulti,
)
from chia.wallet.wallet_rpc_client import WalletRpcClient
from chia_rs.sized_bytes import bytes32
from chia_rs.sized_ints import uint32, uint64

from app_protocol import pool as pool_module
from app_protocol.pool import PoolProtocol
from app_protocol.store import PoolStore
from conftest import PAYOUT_PH, ph


class StubNodeClient:
    """Minimal full-node RPC surface used by the background loops."""

    def __init__(self) -> None:
        self.state = {
            "sync": {"synced": True, "progress": 1.0},
            "peak": SimpleNamespace(height=1000, timestamp=0),
        }
        self.closed = False

    async def get_blockchain_state(self):
        return self.state

    async def get_coin_records_by_puzzle_hash(self, *args, **kwargs):
        return []

    async def get_coin_record_by_name(self, *args, **kwargs):
        return None

    def close(self) -> None:
        self.closed = True


class StubWalletClient:
    """Records typed-request calls; the payout path's only wallet surface."""

    def __init__(self) -> None:
        self.calls: list = []
        self.last_send_request = None
        self.closed = False

    async def log_in(self, request):
        self.calls.append(("log_in", type(request).__name__))
        return {"fingerprint": 1, "success": True, "state": "running"}

    async def get_sync_status(self):
        return SimpleNamespace(synced=True, progress=1.0)

    async def get_wallet_balance(self, request):
        self.calls.append(("get_wallet_balance", type(request).__name__))
        return {"unspent": 0, "spent": 0, "confirmed": 0, "pending": 0}

    async def send_transaction_multi(self, request, tx_config, *args, **kwargs):
        self.calls.append(("send_transaction_multi", type(request).__name__))
        self.last_send_request = request
        # First observation: unconfirmed (in mempool) so the confirmation
        # poll (get_transaction) runs before the loop exits.
        return SimpleNamespace(
            transaction=SimpleNamespace(
                name=bytes32(b"t" * 32),
                confirmed=False,
                confirmed_at_height=0,
                is_in_mempool=lambda: True,
            )
        )

    async def get_transaction(self, request):
        self.calls.append(("get_transaction", type(request).__name__))
        return SimpleNamespace(
            name=request.transaction_id,
            confirmed=True,
            confirmed_at_height=1,
            is_in_mempool=lambda: False,
        )

    def close(self) -> None:
        self.closed = True


async def test_start_stop_with_stubbed_rpc(config, tmp_path, monkeypatch) -> None:
    """start() connects the typed clients, logs in, reads the balance and runs
    the five background loops; stop() tears them all down."""
    node_stub = StubNodeClient()
    wallet_stub = StubWalletClient()

    async def fake_node(cfg):
        return node_stub

    async def fake_wallet(cfg):
        return wallet_stub

    monkeypatch.setattr(pool_module, "create_node_client", fake_node)
    monkeypatch.setattr(pool_module, "create_wallet_client", fake_wallet)

    store = PoolStore(str(tmp_path / "start-stop.sqlite"))
    pool = PoolProtocol(config, store=store)
    await pool.start()
    try:
        for task in (
            pool.confirm_partials_loop_task,
            pool.collect_pool_rewards_loop_task,
            pool.create_payment_loop_task,
            pool.submit_payment_loop_task,
            pool.get_peak_loop_task,
        ):
            assert task is not None and not task.done()
        assert ("log_in", "LogIn") in wallet_stub.calls
        assert ("get_wallet_balance", "GetWalletBalance") in wallet_stub.calls
    finally:
        await pool.stop()
        # Let the cancelled loops wind down before the loop closes.
        await asyncio.sleep(0.05)
    assert node_stub.closed and wallet_stub.closed


async def test_submit_payment_loop_sends_typed_request(pool) -> None:
    """One payout iteration: SendTransactionMulti with normalized additions
    (bytes32 fee row + hex-string payout row) and a GetTransaction poll."""
    wallet_stub = StubWalletClient()
    pool.wallet_rpc_client = wallet_stub
    pool.wallet_synced = True
    pool.blockchain_state = {"sync": {"synced": True}, "peak": SimpleNamespace(height=1000)}
    pool.pending_payments = asyncio.Queue()
    fee_ph = ph(0xF1)
    await pool.pending_payments.put(
        [
            {"puzzle_hash": fee_ph, "amount": 20_000_000_000},  # pool-fee row (bytes32)
            {"puzzle_hash": PAYOUT_PH.hex(), "amount": 100_000_000},  # farmer payout (hex str)
        ]
    )

    task = asyncio.create_task(pool.submit_payment_loop())
    deadline = time.monotonic() + 5
    while time.monotonic() < deadline:
        if any(name == "get_transaction" for name, _ in wallet_stub.calls):
            break
        await asyncio.sleep(0.01)
    task.cancel()
    with contextlib.suppress(asyncio.CancelledError):
        await task

    assert ("send_transaction_multi", "SendTransactionMulti") in wallet_stub.calls
    assert ("get_transaction", "GetTransaction") in wallet_stub.calls
    request = wallet_stub.last_send_request
    assert isinstance(request, SendTransactionMulti)
    assert request.wallet_id == uint32(pool.wallet_id)
    assert [a.amount for a in request.additions] == [uint64(20_000_000_000), uint64(100_000_000)]
    assert request.additions[0].puzzle_hash == fee_ph
    assert request.additions[1].puzzle_hash == PAYOUT_PH  # hex string normalized to bytes32


def test_wallet_rpc_typed_request_contract() -> None:
    """Signature pins: every wallet-RPC method the engine calls must take a
    typed request object (the raw-argument API was removed in 2.7.3)."""
    expected = {
        "get_wallet_balance": "GetWalletBalance",
        "get_transaction": "GetTransaction",
        "send_transaction_multi": "SendTransactionMulti",
        "create_signed_transactions": "CreateSignedTransaction",
        "log_in": "LogIn",
    }
    for method, request_type in expected.items():
        sig = inspect.signature(getattr(WalletRpcClient, method))
        assert request_type in str(sig.parameters["request"].annotation), (
            f"WalletRpcClient.{method} no longer accepts a typed {request_type} request"
        )
