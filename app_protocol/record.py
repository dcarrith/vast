"""Farmer record — the pool's per-singleton bookkeeping row.

A plain frozen dataclass (not ``@streamable``) so ``dataclasses.replace`` works
and so we control serialization explicitly. ``singleton_tip`` /
``singleton_tip_state`` are chain-derived and are persisted as raw bytes so a
restarted pool can resume the singleton walk from the last buried tip instead of
re-walking from the launcher coin.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any, Dict, Optional

from chia.pools.pool_wallet_info import PoolState
from chia.types.blockchain_format.coin import Coin
from chia_rs.sized_bytes import bytes32
from chia.types.coin_spend import CoinSpend
from chia_rs.sized_ints import uint64
from chia_rs import G1Element


@dataclass(frozen=True)
class FarmerRecord:
    launcher_id: bytes32  # Uniquely identifies the singleton on-chain (the farmer id)
    p2_singleton_puzzle_hash: bytes32  # Derived from launcher_id + delay_time + delay_puzzle_hash
    delay_time: uint64  # Backup delay after which a farmer can claim rewards directly
    delay_puzzle_hash: bytes32  # Backup puzzle hash to claim rewards
    authentication_public_key: G1Element  # Latest public key of the farmer (signs partials)
    singleton_tip: Optional[CoinSpend]  # Last buried coin spend for this singleton (cache)
    singleton_tip_state: Optional[PoolState]  # Current state of the singleton (cache)
    points: uint64  # Points accumulated since last payout/reset
    difficulty: uint64  # Current (suggested) difficulty for this farmer
    payout_instructions: str  # xch address or 32-byte puzzle hash hex
    is_pool_member: bool  # False once the farmer has left the pool

    # --- serialization for persistence -----------------------------------
    def to_dict(self) -> Dict[str, Any]:
        return {
            "launcher_id": bytes(self.launcher_id).hex(),
            "p2_singleton_puzzle_hash": bytes(self.p2_singleton_puzzle_hash).hex(),
            "delay_time": int(self.delay_time),
            "delay_puzzle_hash": bytes(self.delay_puzzle_hash).hex(),
            "authentication_public_key": bytes(self.authentication_public_key).hex(),
            "singleton_tip": self.singleton_tip.to_bytes().hex() if self.singleton_tip else None,
            "singleton_tip_state": (
                self.singleton_tip_state.stream_to_bytes().hex() if self.singleton_tip_state else None
            ),
            "points": int(self.points),
            "difficulty": int(self.difficulty),
            "payout_instructions": self.payout_instructions,
            "is_pool_member": self.is_pool_member,
        }

    @staticmethod
    def from_dict(d: Dict[str, Any]) -> "FarmerRecord":
        tip = d.get("singleton_tip")
        state = d.get("singleton_tip_state")
        return FarmerRecord(
            launcher_id=bytes32(bytes.fromhex(d["launcher_id"])),
            p2_singleton_puzzle_hash=bytes32(bytes.fromhex(d["p2_singleton_puzzle_hash"])),
            delay_time=uint64(int(d["delay_time"])),
            delay_puzzle_hash=bytes32(bytes.fromhex(d["delay_puzzle_hash"])),
            authentication_public_key=G1Element.from_bytes(
                bytes.fromhex(d["authentication_public_key"])
            ),
            singleton_tip=CoinSpend.from_bytes(bytes.fromhex(tip)) if tip else None,
            singleton_tip_state=PoolState.from_bytes(bytes.fromhex(state)) if state else None,
            points=uint64(int(d.get("points", 0))),
            difficulty=uint64(int(d["difficulty"])),
            payout_instructions=d["payout_instructions"],
            is_pool_member=bool(d.get("is_pool_member", True)),
        )
