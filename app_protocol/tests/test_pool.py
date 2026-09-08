"""PoolProtocol unit tests.

Covers the pure-logic surface that needs no node or wallet RPC:
config-derived identity (``get_pool_info``), payout-instruction validation,
and the first two partial-verification checks (aggregate BLS signature and
pool-contract puzzle hash) — both run before any chain lookup.
"""

from __future__ import annotations

import pytest
from chia.protocols.pool_protocol import PoolErrorCode, PostPartialPayload, PostPartialRequest
from chia.types.blockchain_format.proof_of_space import ProofOfSpace
from chia.util.bech32m import encode_puzzle_hash
from chia_rs import AugSchemeMPL, G2Element
from chia_rs.sized_bytes import bytes32
from chia_rs.sized_ints import uint16, uint32, uint64, uint8

from app_protocol.pool import PoolProtocol
from app_protocol.record import FarmerRecord
from conftest import LAUNCHER_ID, TARGET_PH, PAYOUT_PH, ph



from app_protocol.constants import iters_limit
# ---------------------------------------------------------------------- #
# identity
# ---------------------------------------------------------------------- #
def test_pool_info_shape_and_values(pool: PoolProtocol, config) -> None:
    info = pool.get_pool_info()
    assert info["name"] == "Vast Test Pool"
    assert info["description"] == config.description
    assert info["logo_url"] == config.logo_url
    assert info["protocol_version"] == 1
    assert info["fee"] == "0.01"
    assert info["minimum_difficulty"] == 10
    assert info["relative_lock_height"] == 100
    assert info["authentication_token_timeout"] == 5
    assert info["target_puzzle_hash"] == "0x" + bytes(TARGET_PH).hex()


def test_identity_fields_from_config(pool: PoolProtocol, config) -> None:
    assert pool.pool_name == config.name
    assert pool.pool_logo_url == config.logo_url
    assert pool.pool_description == config.description
    assert pool.pool_fee == config.fee
    assert pool.default_target_puzzle_hash == config.target_puzzle_hash
    # no dedicated fee hash configured -> fees fall back to the target hash
    assert pool.pool_fee_puzzle_hash == config.target_puzzle_hash
    assert pool.authentication_token_timeout == config.authentication_token_timeout
    assert pool.relative_lock_height == uint32(config.relative_lock_height)
    assert pool.min_difficulty == uint64(config.minimum_difficulty)
    assert pool.default_difficulty == uint64(config.default_difficulty)
    assert pool.number_of_partials_target == config.number_of_partials_target
    assert pool.time_target == config.time_target
    assert pool.partial_time_limit == config.partial_time_limit
    assert pool.farmer_update_cooldown_seconds == config.farmer_update_cooldown_seconds
    assert pool.confirmation_security_threshold == config.confirmation_security_threshold
    assert pool.max_additions_per_transaction == config.max_additions_per_tx
    assert pool.min_payout == config.min_payout
    assert pool.wallet_id == config.wallet_id
    # network-derived consensus values
    assert pool.iters_limit == iters_limit(pool.constants)
    assert bytes(pool.constants.GENESIS_CHALLENGE).hex() == bytes(ph(0x37)).hex()


# ---------------------------------------------------------------------- #
# payout instruction validation
# ---------------------------------------------------------------------- #
@pytest.mark.parametrize(
    "instructions, expected",
    [
        ("xch1" + "a" * 50, None),  # not a valid bech32m checksum
        (PAYOUT_PH.hex(), PAYOUT_PH.hex()),  # plain 64-char hex passes through
        ("0x" + PAYOUT_PH.hex(), "0x" + PAYOUT_PH.hex()),  # 0x-prefixed hex passes through
        ("abcd", None),  # too short
        ("" , None),  # empty
    ],
)
async def test_validate_payout_instructions(pool: PoolProtocol, instructions: str, expected) -> None:
    assert await pool.validate_payout_instructions(instructions) == expected


async def test_validate_payout_instructions_bech32m_mainnet(pool: PoolProtocol) -> None:
    address = encode_puzzle_hash(PAYOUT_PH, "xch")
    assert address.startswith("xch1")
    assert await pool.validate_payout_instructions(address) == PAYOUT_PH.hex()


async def test_validate_payout_instructions_bech32m_testnet(pool: PoolProtocol) -> None:
    address = encode_puzzle_hash(PAYOUT_PH, "txch")
    assert address.startswith("txch1")
    assert await pool.validate_payout_instructions(address) == PAYOUT_PH.hex()


# ---------------------------------------------------------------------- #
# partial verification — checks 1 & 2 (pre-node-RPC)
# ---------------------------------------------------------------------- #
def _build_partial(
    plot_sk,
    farmer_sk,
    pool_contract_puzzle_hash: bytes32,
    aggregate_ok: bool,
) -> PostPartialRequest:
    plot_pk = plot_sk.public_key()
    pos = ProofOfSpace(
        ph(0x02),  # challenge
        None,  # pool_public_key (plot is keyed for the contract, not a raw key)
        pool_contract_puzzle_hash,
        plot_pk,
        uint8(0),  # v1
        uint16(0),  # plot_index
        uint8(0),  # meta_group
        uint8(0),  # strength
        uint8(32),  # k size
        b"",  # proof bytes (never validated before the node checks)
    )
    payload = PostPartialPayload(LAUNCHER_ID, uint64(123), pos, ph(0x03), False, ph(0x04))
    message = payload.get_hash()
    sig_plot = AugSchemeMPL.sign(plot_sk, message)
    sig_farmer = AugSchemeMPL.sign(farmer_sk, message)
    if aggregate_ok:
        aggregate = AugSchemeMPL.aggregate([sig_plot, sig_farmer])
    else:
        # aggregate only one of the two required signatures -> must fail
        aggregate = sig_plot
    return PostPartialRequest(payload, aggregate)


async def test_partial_invalid_aggregate_signature(
    pool: PoolProtocol, farmer_record: FarmerRecord, farmer_sk
) -> None:
    plot_sk = AugSchemeMPL.key_gen(ph(0xC1))
    partial = _build_partial(plot_sk, farmer_sk, TARGET_PH, aggregate_ok=False)
    result = await pool.process_partial(partial, farmer_record, uint64(1000))
    assert result["error_code"] == int(PoolErrorCode.INVALID_SIGNATURE.value)


async def test_partial_identity_signature_rejected(
    pool: PoolProtocol, farmer_record: FarmerRecord
) -> None:
    """The BLS identity element must never verify."""
    plot_sk = AugSchemeMPL.key_gen(ph(0xC2))
    pos = ProofOfSpace(
        ph(0x02), None, TARGET_PH, plot_sk.public_key(),
        uint8(0), uint16(0), uint8(0), uint8(0), uint8(32), b"",
    )
    partial = PostPartialRequest(
        PostPartialPayload(LAUNCHER_ID, uint64(123), pos, ph(0x03), False, ph(0x04)),
        G2Element(),
    )
    result = await pool.process_partial(partial, farmer_record, uint64(1000))
    assert result["error_code"] == int(PoolErrorCode.INVALID_SIGNATURE.value)
async def test_partial_wrong_pool_contract_puzzle_hash(
    pool: PoolProtocol, farmer_record: FarmerRecord, farmer_sk
) -> None:
    """A correctly signed partial for the *wrong* singleton must be rejected.

    This exercises the real BLS aggregate verify (it passes) and then the
    contract-hash match (it fails) — no node RPC involved.
    """
    plot_sk = AugSchemeMPL.key_gen(ph(0xC3))
    partial = _build_partial(plot_sk, farmer_sk, ph(0x99), aggregate_ok=True)
    result = await pool.process_partial(partial, farmer_record, uint64(1000))
    assert result["error_code"] == int(PoolErrorCode.INVALID_P2_SINGLETON_PUZZLE_HASH.value)
