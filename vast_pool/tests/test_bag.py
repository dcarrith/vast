"""Pure tests for vast_pool.bag (coin-tree construction, no I/O).

Run in the v2 dependency set (chia-blockchain @ 23d9f9d, chia_rs 0.44.0):
    python -m pytest vast_pool/tests/test_bag.py

Vectors (root hash, node hashes, coin names) are taken from the
Chia-Network CAT-admin-tool committed tests (tests/cats/test_secure_the_bag.py)
— the XCH node puzzle is byte-identical to the CAT tool's *inner* node puzzle,
so the tree hashes must match exactly.

Lookup semantics: parent_puzzle_lookup[ph] is the node that CREATES the coin
at ph (ph's parent), keyed by ph. So to get node_1 (the parent of t1) use
lookup[T1_PH]; to get the root use lookup[NODE_1_PH].
"""

from __future__ import annotations

import pytest
from chia.types.blockchain_format.program import Program
from chia.types.condition_opcodes import ConditionOpcode
from chia_rs.sized_bytes import bytes32
from chia_rs.sized_ints import uint64

from vast_pool.bag import Target, aggregate_targets, batch_the_bag, parent_of_puzzle_hash, secure_the_bag, spend_chain

T1_PH = bytes32.fromhex("4bc6435b409bcbabe53870dae0f03755f6aabb4594c5915ec983acf12a5d1fba")
T1_AMOUNT = uint64(10000000000000000)
T2_PH = bytes32.fromhex("f3d5162330c4d6c8b9a0aba5eed999178dd2bf466a7a0289739acc8209122e2c")
T2_AMOUNT = uint64(32100000000)
T3_PH = bytes32.fromhex("7ffdeca4f997bde55d249b4a3adb8077782bc4134109698e95b10ea306a138b4")
T3_AMOUNT = uint64(10000000000000000)

NODE_1_PH = bytes32.fromhex("f2cff3b95ddbaa61a214220d67a20901c584ff16df12ec769844f391d513835c")
NODE_2_PH = bytes32.fromhex("f45579725598a28c5572d8c534be3edf095830de0f984f0eb3d9bb251c71134b")
ROOT_HASH = bytes32.fromhex("2a21783e7b1f5ab453e45315a35c1e02c4dd7234f3f41d2d64541819431d049d")
GENESIS = bytes32.fromhex("2676b64fab1f562cc4788cb2a9dbbe31da09da9cc23118dfccf6ad741d652328")
NODE_1_NAME = bytes32.fromhex("32d17491d882934307218e5581b1de2d4eb27905c654afed0f0c3f8b44aa84eb")
ROOT_NAME = bytes32.fromhex("f3153d27c1d14581971203f10082fa2db2fbc0fd786a9b210e43f227eca499b5")


def _targets() -> list[Target]:
    return [Target(T1_PH, T1_AMOUNT), Target(T2_PH, T2_AMOUNT), Target(T3_PH, T3_AMOUNT)]


@pytest.fixture(scope="module")
def tree():
    return secure_the_bag(_targets(), 2)


def test_batch_the_bag() -> None:
    results = batch_the_bag(_targets(), 2)
    assert [len(b) for b in results] == [2, 1]
    assert results[0][0].puzzle_hash == T1_PH
    assert results[0][1].amount == T2_AMOUNT
    assert results[1][0].puzzle_hash == T3_PH


def test_batch_the_bag_single() -> None:
    results = batch_the_bag([Target(T1_PH, T1_AMOUNT)], 4)
    assert len(results) == 1 and len(results[0]) == 1
    assert results[0][0].puzzle_hash == T1_PH


def test_aggregate_targets_collapses_duplicates_and_drops_zero() -> None:
    # Two farmers, same payout address (common: shared pool wallet): must
    # collapse to one target so the node spend has no duplicate (ph, amount) output.
    a = Target(T1_PH, uint64(100))
    b = Target(T1_PH, uint64(7))
    c = Target(T2_PH, uint64(0))  # 0-amount is invalid → dropped
    d = Target(T3_PH, uint64(5))
    out = aggregate_targets([a, b, c, d])
    assert [t.puzzle_hash for t in out] == [T1_PH, T3_PH]
    assert out[0].amount == uint64(107)  # 100 + 7, collapsed
    assert out[1].amount == uint64(5)
    # Distinct addresses keep order by first appearance, none dropped.
    out2 = aggregate_targets([Target(T1_PH, uint64(1)), Target(T2_PH, uint64(2)), Target(T3_PH, uint64(3))])
    assert [t.puzzle_hash for t in out2] == [T1_PH, T2_PH, T3_PH]
    assert sum(t.amount for t in out2) == uint64(6)


def test_tree_matches_cat_admin_tool_vectors(tree) -> None:
    root_hash, root_amount, lookup = tree
    # Committed CAT-admin-tool root for these three targets, leaf_width=2.
    assert root_hash == ROOT_HASH
    assert root_amount == T1_AMOUNT + T2_AMOUNT + T3_AMOUNT

    # t1 & t2 created by node 1; t3 by node 2; node 1 & 2 by the root.
    assert lookup[T1_PH.hex()].puzzle_hash == NODE_1_PH
    assert lookup[T2_PH.hex()].puzzle_hash == NODE_1_PH
    assert lookup[T3_PH.hex()].puzzle_hash == NODE_2_PH
    assert lookup[NODE_1_PH.hex()].puzzle_hash == ROOT_HASH
    assert lookup[NODE_2_PH.hex()].puzzle_hash == ROOT_HASH
    # Value conserved at every node: a node's amount is the sum of its children.
    assert lookup[T1_PH.hex()].amount == T1_AMOUNT + T2_AMOUNT  # node 1
    assert lookup[T3_PH.hex()].amount == T3_AMOUNT  # node 2
    assert lookup[NODE_1_PH.hex()].amount == T1_AMOUNT + T2_AMOUNT + T3_AMOUNT  # root
    # Root is not a node: absent from the lookup.
    assert ROOT_HASH.hex() not in lookup
    # Every lookup entry's target is the keyed coin (the node creates it).
    for ph_hex, tc in lookup.items():
        assert tc.target.puzzle_hash.hex() == ph_hex


def test_node_puzzle_emits_hardcoded_conditions(tree) -> None:
    _, _, lookup = tree
    node_1 = lookup[T1_PH.hex()]  # node 1 is the parent that creates t1
    expected = Program.to(
        [
            [ConditionOpcode.CREATE_COIN_ANNOUNCEMENT, b"$"],
            [ConditionOpcode.CREATE_COIN, T1_PH, T1_AMOUNT, [T1_PH]],
            [ConditionOpcode.CREATE_COIN, T2_PH, T2_AMOUNT, [T2_PH]],
        ]
    )
    # The node puzzle is solution-ignoring: running with ANY solution returns
    # its hardcoded conditions verbatim (verified against CAT-admin-tool test).
    assert node_1.puzzle.run(0).get_tree_hash() == expected.get_tree_hash()
    assert node_1.puzzle.run(12345).get_tree_hash() == expected.get_tree_hash()


def test_single_target_is_the_target_itself() -> None:
    root_hash, root_amount, lookup = secure_the_bag([Target(T1_PH, T1_AMOUNT)], 2)
    assert root_hash == T1_PH
    assert root_amount == T1_AMOUNT
    assert lookup == {}


def test_empty_targets_raise() -> None:
    with pytest.raises(ValueError):
        secure_the_bag([], 2)


def test_parent_of_puzzle_hash_walks_to_genesis(tree) -> None:
    _, _, lookup = tree
    # t1 lives in node 1; node 1 lives in the root.
    spend, coin_name = parent_of_puzzle_hash(GENESIS, T1_PH, lookup)
    assert spend is not None
    assert spend.coin.name() == NODE_1_NAME
    assert coin_name == NODE_1_NAME

    spend, coin_name = parent_of_puzzle_hash(GENESIS, spend.coin.puzzle_hash, lookup)
    assert spend is not None
    assert spend.coin.puzzle_hash == ROOT_HASH
    assert spend.coin.name() == ROOT_NAME
    assert coin_name == ROOT_NAME

    # The root is not in the lookup: it is the genesis coin.
    spend, coin_name = parent_of_puzzle_hash(GENESIS, spend.coin.puzzle_hash, lookup)
    assert spend is None
    assert coin_name == GENESIS


def test_spend_chain_root_to_leaf(tree) -> None:
    _, _, lookup = tree
    chain = spend_chain(T1_PH, GENESIS, lookup)
    # root node -> node 1 (t1 sits in node 1): exactly 2 spends, root first.
    assert len(chain) == 2
    assert chain[0].coin.puzzle_hash == ROOT_HASH
    assert chain[1].coin.puzzle_hash == NODE_1_PH
    assert chain[1].coin.parent_coin_info == ROOT_NAME
    # (The condition content — node 1 creating the t1 & t2 farmer leaves — is
    # asserted in test_node_puzzle_emits_hardcoded_conditions; here we check
    # chain structure and the signature-free property.)
    # Each spend's solution is empty (no signature required anywhere).
    empty_solution_hash = Program.to([]).get_tree_hash()
    for spend in chain:
        assert spend.solution.get_tree_hash() == empty_solution_hash
