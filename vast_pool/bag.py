"""
Secure-the-bag coin-tree construction for XCH pool payouts (pure, no I/O).

This is the Chia variant of Jeremy Rubin's "secure the bag" (the Bitcoin
Merkle-proof airdrop) as deployed in the Chia-Network CAT-admin-tool since
July 2022 — realized as a TREE OF COINS, not a Merkle tree. Each internal
"node" coin's puzzle is a solution-ignoring program that emits hardcoded
conditions (a CREATE_COIN_ANNOUNCEMENT(b"$") anchor + one CREATE_COIN per
child), so spending a node needs NO signature (anyone can spend it).
"Unwinding" to a recipient = spending the chain of node coins from the highest
unspent ancestor down to the recipient's leaf.

XCH adaptation (vs. the CAT-admin-tool, which bags CATs): there is no CAT outer
layer, no LineageProof, no tail hash. A bag node is a plain XCH coin whose
puzzle is ``Program.to((1, [conditions]))``; the recipient's leaf is the
farmer's existing payout puzzle hash (no new leaf puzzle), discovered in the
wallet via the hint attached to each CREATE_COIN.

The node puzzle is byte-identical to the CAT-admin-tool's *inner* node puzzle,
so committed tree vectors (root/node hashes, coin names) match exactly — used
by the pure tests.

This module is pure: no network, no DB, no wallet. The on-chain secure/unwind
I/O lives in :mod:`vast_pool.payouts`.
"""

from __future__ import annotations

from typing import Any

from chia.types.blockchain_format.coin import Coin
from chia.types.blockchain_format.program import Program
from chia.types.coin_spend import make_spend
from chia.types.condition_opcodes import ConditionOpcode
from chia_rs import CoinSpend
from chia_rs.sized_bytes import bytes32
from chia_rs.sized_ints import uint64

# Emitted by every node puzzle. The node puzzle ignores its solution, so the
# message content is free-form; b"$" matches the CAT-admin-tool reference.
EMPTY_COIN_ANNOUNCEMENT = [ConditionOpcode.CREATE_COIN_ANNOUNCEMENT, b"$"]


class Target:
    """A bag leaf (farmer payout) or internal node: a puzzle hash + amount."""

    puzzle_hash: bytes32
    amount: uint64

    def __init__(self, puzzle_hash: bytes32, amount: uint64) -> None:
        self.puzzle_hash = puzzle_hash
        self.amount = amount

    def create_coin_condition(self) -> list[Any]:
        # The hint (== puzzle_hash) lets the recipient's wallet discover the
        # coin via full_node get_coin_records_by_hint.
        return [
            ConditionOpcode.CREATE_COIN,
            self.puzzle_hash,
            self.amount,
            [self.puzzle_hash],
        ]


class TargetCoin:
    """A bag node: the puzzle that creates its children, plus the node amount."""

    target: Target  # the node's own target (puzzle_hash == node puzzle hash)
    puzzle: Program
    puzzle_hash: bytes32
    amount: uint64

    def __init__(self, target: Target, puzzle: Program, amount: uint64) -> None:
        self.target = target
        self.puzzle = puzzle
        self.puzzle_hash = puzzle.get_tree_hash()
        self.amount = amount


def batch_the_bag(targets: list[Target], leaf_width: int) -> list[list[Target]]:
    """Group targets into batches of at most ``leaf_width`` (last may be short)."""
    results: list[list[Target]] = []
    current: list[Target] = []
    for index, target in enumerate(targets):
        current.append(target)
        if len(current) == leaf_width or index == len(targets) - 1:
            results.append(current)
            current = []
    return results


def aggregate_targets(targets: list[Target]) -> list[Target]:
    """Collapse targets that share a puzzle hash; drop zero-amount targets.

    Two farmers may use the same payout address. If two such targets land in
    the same node batch, that node's spend emits two ``CREATE_COIN`` conditions
    with the identical ``(puzzle_hash, amount)`` — the mempool rejects that
    spend as a duplicate output, making the node coin (and the whole bag) 
    unspendable. Summing per puzzle hash removes the duplicate. A target with
    ``amount == 0`` is also invalid (chia has no 0-amount coins), so it is
    dropped. Relative order is preserved by first appearance.
    """
    totals: dict[bytes32, int] = {}
    order: list[bytes32] = []
    for target in targets:
        if target.amount == 0:
            continue
        ph = target.puzzle_hash
        if ph not in totals:
            order.append(ph)
            totals[ph] = 0
        totals[ph] += int(target.amount)
    return [Target(ph, uint64(totals[ph])) for ph in order]


def secure_the_bag(
    targets: list[Target], leaf_width: int, parent_puzzle_lookup: dict[str, TargetCoin] | None = None
) -> tuple[bytes32, uint64, dict[str, TargetCoin]]:
    """
    Build the secure-the-bag coin tree.

    Returns ``(root_puzzle_hash, root_amount, parent_puzzle_lookup)`` where
    ``parent_puzzle_lookup`` maps every NON-root coin's puzzle hash (hex) to the
    :class:`TargetCoin` (node puzzle + amount) that creates it. The root coin is
    deliberately absent from the lookup: it is the genesis coin, created by the
    pool's secure transaction, not by any bag node.

    Value is conserved level by level: every node's amount is the sum of its
    children's amounts, so ``root_amount == sum(target.amount for target in
    targets)``.

    Raises ``ValueError`` on an empty target list (a bag needs at least one
    payout).
    """
    if not targets:
        raise ValueError("secure_the_bag requires at least one target")
    if parent_puzzle_lookup is None:
        parent_puzzle_lookup = {}

    if len(targets) == 1:
        return targets[0].puzzle_hash, targets[0].amount, parent_puzzle_lookup

    results: list[Target] = []
    for batch_targets in batch_the_bag(targets, leaf_width):
        conditions: list[Any] = [EMPTY_COIN_ANNOUNCEMENT, *(t.create_coin_condition() for t in batch_targets)]
        puzzle = Program.to((1, conditions))
        puzzle_hash = puzzle.get_tree_hash()
        amount = uint64(sum(t.amount for t in batch_targets))
        results.append(Target(puzzle_hash, amount))
        for t in batch_targets:
            parent_puzzle_lookup[t.puzzle_hash.hex()] = TargetCoin(t, puzzle, amount)

    return secure_the_bag(results, leaf_width, parent_puzzle_lookup)


def parent_of_puzzle_hash(
    genesis_coin_name: bytes32,
    puzzle_hash: bytes32,
    parent_puzzle_lookup: dict[str, TargetCoin],
) -> tuple[CoinSpend | None, bytes32]:
    """
    Return ``(spend, coin_name)`` where ``spend`` is the :class:`CoinSpend` for
    the bag node that creates ``puzzle_hash`` (empty solution — no signature) and
    ``coin_name`` is that node's coin name (the parent coin id of the coin at
    ``puzzle_hash``).

    If ``puzzle_hash`` is the root (not in the lookup), returns
    ``(None, genesis_coin_name)`` — the bag's genesis coin is created by the
    pool's secure tx, not by any node.
    """
    parent = parent_puzzle_lookup.get(puzzle_hash.hex())
    if parent is None:
        return None, genesis_coin_name

    # The node's own parent_coin_info is the name of the node that creates the
    # node — recurse one level up to obtain it.
    _, parent_coin_info = parent_of_puzzle_hash(
        genesis_coin_name, parent.puzzle_hash, parent_puzzle_lookup
    )

    coin = Coin(parent_coin_info, parent.puzzle_hash, parent.amount)
    return make_spend(coin, parent.puzzle, Program.to([])), coin.name()


def spend_chain(
    farmer_puzzle_hash: bytes32,
    root_name: bytes32,
    parent_puzzle_lookup: dict[str, TargetCoin],
) -> list[CoinSpend]:
    """
    The full node-spend chain required to pay ``farmer_puzzle_hash``, in
    ROOT→LEAF order (root node first, the farmer's direct parent last).

    Assumes a fresh bag (nothing yet spent); the I/O layer
    (:mod:`vast_pool.payouts`) walks this chain against on-chain coin state to
    find the unspent suffix to push. The farmer's leaf coin itself is not a
    spend (it is created by the last node's spend).
    """
    chain: list[CoinSpend] = []
    current_ph = farmer_puzzle_hash
    while True:
        spend, _ = parent_of_puzzle_hash(root_name, current_ph, parent_puzzle_lookup)
        if spend is None:
            break  # reached the root
        chain.append(spend)
        current_ph = spend.coin.puzzle_hash
    chain.reverse()  # ROOT→LEAF
    return chain
