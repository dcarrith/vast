"""vast.farm Chia pool protocol layer.

Implements the canonical Chia pooling protocol (protocol version 1, with the
PoS-2.0 / CHIP-0059 surface) against a live full-node + wallet RPC.

This package is the deterministic "Layer 3" execution core for the pool:
BLS signature verification, singleton-state validation, proof-of-space
verification, reward absorption, and payout construction.

It is intentionally framework-agnostic: the same functions back the HTTP
service (``app_protocol.server``), the CLI (``app_protocol.cli``) and the
PHP-side subprocess bridge (``app_protocol.bridge``).
"""

from app_protocol.pool import PoolProtocol
from app_protocol.types import PoolConfig

__all__ = ["PoolProtocol", "PoolConfig"]
__version__ = "1.0.0"
