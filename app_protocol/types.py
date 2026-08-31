"""Configuration + shared types for the pool protocol layer.

The pool identity (target puzzle hash, relative lock height, fee, protocol
version, genesis challenge) is fixed configuration that the pool operator
chooses once and that farmers embed into their singletons on-chain. It is
passed into :class:`PoolProtocol` and never mutated at runtime.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Optional

from chia_rs.sized_bytes import bytes32


def _hex_to_bytes32(value: str) -> bytes32:
    value = value.removeprefix("0x")
    b = bytes.fromhex(value)
    if len(b) != 32:
        raise ValueError(f"expected 32-byte value, got {len(b)} bytes: {value!r}")
    return bytes32(b)


@dataclass(frozen=True)
class PoolConfig:
    """Fixed pool identity + policy, mirroring ``config/pool.php``."""

    name: str = "vast.farm"
    description: str = "Chia pool by vast.farm"
    logo_url: str = "https://vast.farm/logo.png"
    fee: float = 0.01  # fraction of pool reward (0.01 == 1%)
    minimum_difficulty: int = 10
    default_difficulty: int = 10
    protocol_version: int = 1
    relative_lock_height: int = 100
    target_puzzle_hash: bytes32 = field(
        default_factory=lambda: _hex_to_bytes32(
            "344587cf06a39db471d2cc027504e8688a0a67cce961253500c956c73603fd58"
        )
    )
    fee_puzzle_hash: Optional[bytes32] = None
    authentication_token_timeout: int = 5  # minutes
    genesis_challenge: bytes32 = field(
        default_factory=lambda: _hex_to_bytes32(
            "37a90eb5185a9c4439a91ddc98bbadce7b4feba060d50116a067de66bf236615"
        )
    )
    min_payout: int = 100_000_000  # mojos (0.1 XCH)
    max_additions_per_tx: int = 400
    max_payout_attempts: int = 3
    welcome_message: str = "Welcome to vast.farm. Happy farming."

    # Partial-acceptance policy (seconds). Mirrors the reference pool.
    partial_time_limit: int = 120  # max age of a partial at receipt
    farmer_update_cooldown_seconds: int = 120
    confirmation_security_threshold: int = 180
    number_of_partials_target: int = 3
    time_target: int = 1200  # seconds between partials at target difficulty

    # --- runtime / connectivity ------------------------------------------
    node_host: str = "127.0.0.1"
    node_port: int = 8555
    wallet_host: str = "127.0.0.1"
    wallet_port: int = 9256
    wallet_id: int = 1
    wallet_fingerprint: int = 0  # fingerprint of the wallet that spends the pool funds
    db_path: str = "pooldb.sqlite"  # SQLite path for the pool store
    server_host: str = "0.0.0.0"  # bind address for the pool HTTP API
    server_port: int = 8443  # port for the pool HTTP API
    root_path: Optional[str] = None  # chia root path (for SSL config)
    network: str = "testnet11"

    # --- internal API ------------------------------------------------------
    # Shared secret gating the non-protocol /internal/* endpoints (the PHP
    # dashboard mirror). Unset (the default) disables the internal API.
    internal_api_token: Optional[str] = None

    @property
    def target_puzzle_hash_hex(self) -> str:
        return "0x" + self.target_puzzle_hash.hex()

    @property
    def genesis_challenge_hex(self) -> str:
        return "0x" + self.genesis_challenge.hex()


class PoolError(Exception):
    """A protocol error: numeric code (:class:`PoolErrorCode`) + human message.

    Raisable so protocol methods can ``raise PoolError(...)`` and the HTTP
    layer can serialize it to the chia farmer wire format.
    """

    def __init__(self, code: int, message: str):
        self.code = code
        self.message = message
        super().__init__(f"[{code}] {message}")

    def to_dict(self) -> dict:
        # Matches chia.protocols.pool_protocol.ErrorResponse.to_json_dict()
        return {"error_code": int(self.code), "error_message": self.message}


@dataclass
class VerifyResult:
    """Outcome of a verification call.

    ``ok`` is True only when the request is fully valid. ``data`` carries the
    success payload (e.g. the farmer's record fields) and ``error`` the
    :class:`PoolError` when not ok.
    """

    ok: bool
    data: Optional[dict] = None
    error: Optional[PoolError] = None

    @classmethod
    def success(cls, data: Optional[dict] = None) -> "VerifyResult":
        return cls(ok=True, data=data)

    @classmethod
    def fail(cls, code: int, message: str) -> "VerifyResult":
        return cls(ok=False, error=PoolError(code, message))
