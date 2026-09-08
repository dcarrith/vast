"""Tests for app_protocol.constants (network genesis challenges + iters cap)."""

from chia.consensus.default_constants import DEFAULT_CONSTANTS

import pytest

from app_protocol.constants import build_constants, iters_limit

MAINNET_GC = "ccd5bb71183532bff220ba46c268991a3ff07eb358e8255a65c30a2dce0e5fbb"
TESTNET0_GC = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
TESTNET11_GC = "37a90eb5185a9c4439a91ddc98bbadce7b4feba060d50116a067de66bf236615"


def test_mainnet_genesis_challenge() -> None:
    c = build_constants("mainnet")
    assert bytes(c.GENESIS_CHALLENGE).hex() == MAINNET_GC


def test_testnet11_genesis_challenge() -> None:
    c = build_constants("testnet11")
    assert bytes(c.GENESIS_CHALLENGE).hex() == TESTNET11_GC


def test_testnet0_genesis_challenge() -> None:
    c = build_constants("testnet0")
    assert bytes(c.GENESIS_CHALLENGE).hex() == TESTNET0_GC


def test_explicit_genesis_override_known_network() -> None:
    # An explicit challenge wins over the per-network table entry.
    c = build_constants("mainnet", genesis_challenge=TESTNET11_GC)
    assert bytes(c.GENESIS_CHALLENGE).hex() == TESTNET11_GC


def test_explicit_genesis_override_unknown_network() -> None:
    c = build_constants("mainnet7", genesis_challenge=MAINNET_GC)
    assert bytes(c.GENESIS_CHALLENGE).hex() == MAINNET_GC


def test_override_with_0x_prefix_accepted() -> None:
    c = build_constants("custom", genesis_challenge="0x" + MAINNET_GC)
    assert bytes(c.GENESIS_CHALLENGE).hex() == MAINNET_GC


def test_unknown_network_without_challenge_raises() -> None:
    with pytest.raises(ValueError, match="Unknown network"):
        build_constants("does-not-exist")


def test_invalid_genesis_challenge_length_raises() -> None:
    with pytest.raises(ValueError, match="32-byte"):
        build_constants("custom", genesis_challenge="abcd")


def test_iters_limit_is_pool_sub_slot_iters_over_64() -> None:
    c = build_constants("mainnet")
    assert iters_limit(c) == int(c.POOL_SUB_SLOT_ITERS) // 64
    assert iters_limit(c) == int(DEFAULT_CONSTANTS.POOL_SUB_SLOT_ITERS) // 64


def test_iters_limit_invariant_across_networks() -> None:
    # POOL_SUB_SLOT_ITERS is network-invariant, so the cap must be too.
    a = iters_limit(build_constants("mainnet"))
    b = iters_limit(build_constants("testnet11"))
    c = iters_limit(build_constants("testnet0"))
    assert a == b == c


def test_result_is_cached_per_network() -> None:
    assert build_constants("mainnet") is build_constants("mainnet")


def test_cache_keys_override_separately_from_network() -> None:
    a = build_constants("custom", genesis_challenge=MAINNET_GC)
    b = build_constants("custom", genesis_challenge=TESTNET11_GC)
    assert a is not b
