"""Consensus constants for the network the pool serves.

The production ``chia_rs``-only venv (and the full chia 2.7.3 node-container
env) both expose ``chia.consensus.default_constants.DEFAULT_CONSTANTS``. That
object is the **mainnet** constants. PoS-relevant fields
(``POOL_SUB_SLOT_ITERS``, ``DIFFICULTY_CONSTANT_FACTOR``) are network-invariant,
but the ``GENESIS_CHALLENGE`` differs per network and drives singleton / plot-NFT
puzzle construction and reward absorption.

``build_constants`` therefore starts from ``DEFAULT_CONSTANTS`` and overrides the
network-specific genesis challenge (and any other network-specific fields) to
produce a ``ConsensusConstants`` that matches the network the live node serves.
"""

from __future__ import annotations

import logging
from typing import Optional

from chia.consensus.default_constants import DEFAULT_CONSTANTS
from chia_rs import ConsensusConstants
from chia_rs.sized_bytes import bytes32

log = logging.getLogger(__name__)

# Known network genesis challenges (hex, no 0x prefix).
_GENESIS_CHALLENGES = {
    "mainnet": "ccd5bb71183532bff220ba46c268991a3ff07eb358e8255a65c30a2dce0e5fbb",
    "testnet0": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    "testnet11": "37a90eb5185a9c4439a91ddc98bbadce7b4feba060d50116a067de66bf236615",
}

_cache: dict[str, ConsensusConstants] = {}


def _hex_to_bytes32(value: str) -> bytes32:
    b = bytes.fromhex(value.replace("0x", ""))
    if len(b) != 32:
        raise ValueError(f"Expected a 32-byte hex value, got {len(b)} bytes: {value!r}")
    return bytes32(b)


def build_constants(
    network: str = "mainnet",
    *,
    genesis_challenge: Optional[str] = None,
) -> ConsensusConstants:
    """Return a ``ConsensusConstants`` for ``network``.

    Args:
        network: One of ``mainnet``/``testnet0``/``testnet11`` (or any label for
            which an explicit ``genesis_challenge`` is supplied).
        genesis_challenge: Explicit genesis challenge hex. Overrides the table.
    """
    if genesis_challenge is not None:
        key = f"{network}:{genesis_challenge}"
    else:
        key = network

    cached = _cache.get(key)
    if cached is not None:
        return cached

    gc_hex = genesis_challenge or _GENESIS_CHALLENGES.get(network)
    if gc_hex is None:
        raise ValueError(
            f"Unknown network {network!r} and no genesis_challenge supplied. "
            f"Known networks: {sorted(_GENESIS_CHALLENGES)}"
        )

    constants = DEFAULT_CONSTANTS.replace(GENESIS_CHALLENGE=_hex_to_bytes32(gc_hex))
    _cache[key] = constants
    log.debug(
        "Built %s constants: genesis=%s POOL_SUB_SLOT_ITERS=%s iters_limit=%s",
        key,
        bytes(constants.GENESIS_CHALLENGE).hex(),
        int(constants.POOL_SUB_SLOT_ITERS),
        int(constants.POOL_SUB_SLOT_ITERS) // 64,
    )
    return constants


def iters_limit(constants: ConsensusConstants) -> int:
    """Per-pool iteration cap: ``POOL_SUB_SLOT_ITERS // 64``.

    This number must be held constant and consistent across every pool on the
    network (see chia reference pool).
    """
    return int(constants.POOL_SUB_SLOT_ITERS) // 64
