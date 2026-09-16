# Secure-The-Bag Pool Payouts (v2 engine)

Payout mechanism for the vast.farm pool's v2 (Chia 3.0 / PoS2, `chia_pool`) engine.
Replaces the stock `max_additions_per_transaction` chunked `send_transaction` payout with
a permissionless on-chain **coin tree** escrow that scales to any farmer count and decouples
network fees from the farmers.

Source of truth: the `chia_rs`/`clvm`/`chia` core in this package. The engine (Laravel, v1
`app_protocol/`) never holds this logic — it forwards verbatim.

---

## 1. The mechanism: a coin tree, not a Merkle tree

A **bag** is a tree of plain XCH coins. Each internal **node** coin's puzzle is the
elementary solutionless node puzzle:

```clvm
(1 (60) (51 <leaf_ph_1> <amt_1> <leaf_ph_1>) (51 <leaf_ph_2> <amt_2> <leaf_ph_2>) ...)
```

i.e. `Program.to((1, conds))` — a node puzzle that, **given no solution at all**, emits a
fixed list of conditions: a `CREATE_COIN_ANNOUNCEMENT(b"$")` anchor plus one
`CREATE_COIN(leaf_puzzle_hash, amount)` per child. It accepts no arguments, so **anyone**
can spend a node coin (permissionless); the spend carries no signature (`G2Element()`).

- **Value is conserved level by level.** Every node's amount equals the sum of its
  children's amounts, so `root_amount == sum(leaf amounts)`. No mojas are lost in the tree.
- **The leaf is the farmer's existing payout `puzzle_hash`** — no new puzzle, no new
  wallet. A hint (`[leaf_ph]`) is attached to each `CREATE_COIN` so the recipient's
  wallet can discover the coin via `full_node get_coin_records_by_hint`.
- **The root coin is created by the pool's secure transaction** (a standard signed pool-wallet
  spend). The root is deliberately absent from the bag's internal-node lookup: it is the
  genesis, not created by any bag node.

This is deliberately simpler than the CAT admin tool's `secure_the_bag` (which wraps a CAT
outer layer + TAIL + lineage proofs). The XCH bag strips that away: bag coins are plain
coins whose puzzle is the solutionless node puzzle, so an unwind is just
`CoinSpend(node_coin, node_puzzle, Program.to([]))`.

### Tree construction (`bag.py`)

`secure_the_bag(targets, leaf_width)` groups the payout `targets` into batches of
`leaf_width` (last may be short), builds a node puzzle per batch, then recurses on the
batch nodes. Returns `(root_puzzle_hash, root_amount, parent_puzzle_lookup)` where the
lookup maps each non-root coin's puzzle hash to the node that creates it. A
single-target bag is the target itself (the root coin *is* the payout — no tree).

`leaf_width` is a **config** (default 2). Cost of the secure tx and the per-level unwind
bundle scales with tree **width**, not farmer count; tree depth = `ceil(log_leaf_width
(farmer_count))`.

---

## 2. Unwinding: one node level per block, resumable

Unwinding a bag spends its node coins from the top down. A node coin spends to **create its
children** (the next level's node coins and/or leaves).

**Consensus constraint (verified by design + SpendSim):** a coin created in block *N*
cannot be spent in block *N* — the mempool/chain validates removals against the *pre-block*
coin store. So the no-signature chain is inherently **multi-block: one depth-level per
block**. Siblings at the same depth share one `SpendBundle`. A single bundle for the whole
chain is **not possible**.

This is exactly what makes the payout loop **resumable / crash-proof**: each tick spends only
the current frontier (the highest unspent nodes per branch); if the process dies, the next
tick re-derives the frontier from the on-chain coin store and continues. Independent
branches confirm together, so each confirmation advances every active branch one level.

### Per-tick algorithm (`payouts.py`)

1. Fetch on-chain coin records for every bag node puzzle hash (incl. spent).
2. For each target, walk the tree root→leaf; the **frontier** is the deepest node on that
   path whose coin is still unspent (or the root, if it has no unspent parent).
3. Spends the frontier in one `SpendBundle` (fee = `POOL_V2_BAG_UNWIND_FEE`, default 0).
4. A bag is **unwound** when every farmer's leaf coin exists on-chain (created, spent or
   not).

**A farmer receives their coins as soon as *their* leaf is created** — they do not wait for
the whole bag to unwind. A leaf's parent is the last node on its root→leaf chain.

---

## 3. Fee model (decoupled from farmers)

| Phase | What | Who pays the network fee |
|-------|------|--------------------------|
| Secure | pool wallet spends to create the root coin (`send_transaction`) | **pool** (currently fee=0, as the stock service does) |
| Unwind | solutionless node spends, one level/tick | **pool** (`POOL_V2_BAG_UNWIND_FEE`, default 0) |

The pool absorbs the unwind fees; farmers receive **exactly** their leaf amount. This is the
*decoupled/optimizable* property: the pool chooses the fee at unwind time (a flat fee per
bundle) rather than baking a per-condition `RESERVE_FEE` into every node, so a farmer's
payout is never reduced by fee rounding and the pool can optimise the fee to network
conditions.

### The priority-fee hook (next step, not yet wired)

Each node puzzle emits a `CREATE_COIN_ANNOUNCEMENT(b"$")` anchor. The CAT tool links a
recipient-paid fee by having the unwinder's **signed** fee tx assert each node's announcement
(`AssertAnnouncement(coin_not_puzzle=True, asserted_origin_id=node_coin_id,
asserted_msg=b"$")`), merged into the unwind bundle — fee = `unwind_fee × len(node_spends)`.
The coin tree already emits the anchor, so adding a farmer-paid priority fee is a
`extra_conditions` change to the unwind tx, not a puzzle change. The `POOL_V2_BAG_UNWIND_FEE`
knob is where that plugs in.

---

## 4. Where it lives in the v2 engine

| File | Role |
|------|------|
| `bag.py` | Pure tree: `Target`, `TargetCoin`, `batch_the_bag`, `secure_the_bag`, `spend_chain`, `parent_of_puzzle_hash`. Only `chia_rs`+`clvm`+`chia.types` — portable to v1 (2.7.3) and v2 (2.7.2.dev). |
| `payouts.py` | I/O layer: `Bag`/`BagStore` (SQLite), `secure_bag` (fund root), `unwind_bag_tick`/`is_bag_unwound`/`frontier`, `promote_pending_bags`. Talks to `chia_pool` `NodeRPC`/`Wallet` + the aiosqlite store. |
| `service.py` | `BagService(Service)` — the v2 engine overlay. Overrides `submit_payments` (same point→payout computation, but escrows via `secure_bag` instead of chunked `send_transaction`) + `bag_maintenance` (promote + unwind + mark-unwound). |
| `entrypoint.py` | `python -m vast_pool.entrypoint` — same startup as `chia_pool.reference.start_async` but with `BagService` + one extra `bag_maintenance` pooling loop on the same `service_loop_intervals` cadence. |

### Payout lifecycle

```
farmer farms → partials confirmed → reward claimed (Plot NFT forwarded to pool_claim_hash)
   → BagService.submit_payments: compute points→mojas, escrow in a new bag (pending)
   → BagService.bag_maintenance: root coin confirmed on-chain → secured
   → bag_maintenance: unwind one node level per tick (resumable)
   → every farmer's leaf exists on-chain → bag marked unwound
```

A `pending` bag becomes `secured` only when its root coin is confirmed on-chain (checked via
`get_transaction_status` on the secure tx, then on-chain coin presence). A stuck `pending`
tx older than 600s with no root coin is re-sent.

### Config (env, all defaulted — no ConfigMap change required)

| Var | Default | Meaning |
|-----|---------|---------|
| `POOL_V2_BAG_ENABLED` | `true` | `false` reverts `submit_payments` to stock chunked send (A/B cutover switch). |
| `POOL_V2_BAG_DB_PATH` | `/var/pool-v2/bags.sqlite` | Bag store (PVC-backed, same volume as the pool store). |
| `POOL_V2_BAG_LEAF_WIDTH` | `2` | Fan-out of the coin tree. |
| `POOL_V2_BAG_MAX_BUNDLES` | `256` | Frontier spends per tick. |
| `POOL_V2_BAG_UNWIND_FEE` | `0` | Network fee on each unwind bundle (pool-paid). |

`POOL_V2_BAG_DB_PATH` defaults into the already-mounted `vast-engine-v2-db` PVC
(`/var/pool-v2`), so the bag store is persistent with no manifest change.

### Robustness invariants (stranded-fund guards)

Both are enforced before a bag is ever mined, because a bad tree is unrecoverable:

- **Per-address aggregation + zero drop** (`aggregate_targets`, `bag.py`): before the tree
  is built, targets sharing a `puzzle_hash` are summed and `amount == 0` targets dropped.
  Without this, two farmers on the same payout address in one node batch emit two identical
  `(ph, amount)` `CREATE_COIN`s in one node spend — the mempool rejects that spend as a
  duplicate output, making the node coin (and the whole bag) unspendable. Zero-amount coins
  don't exist in chia, so a 0-amount leaf is consensus-invalid outright.
- **Bounded re-secure** (`promote_pending_bags`, `payouts.py`): a `pending` bag whose secure
  tx is unconfirmed past `PENDING_RETRY_SECONDS` (600s) is re-sent **once per window** —
  the re-send resets `created_at`, so it does not re-fire every tick (which would emit
  duplicate escrow txs). The on-chain root-coin check runs before every re-send, so a late
  original landing is not double-escrowed.

---

## 5. Tradeoffs & risks

- **Multi-block payout delay.** A farmer's leaf lands after `tree_depth` blocks (~depth ×
  block time). At `leaf_width=2` and 3000 farmers, depth ≈ 12 → a handful of minutes, not
  hours. Acceptable for a pool; not for instant claims. Raise `leaf_width` to trade a larger
  secure-tx for fewer levels.
- **Pool-paid unwind fees.** The pool absorbs `num_unwind_bundles × POOL_V2_BAG_UNWIND_FEE`
  per payout round. At the default fee=0 this is zero now; the priority-fee hook (above) is
  the path to shift it to farmers if it becomes material.
- **Bag store is SQLite (single-writer, same as the pool store).** Fine for the single
  engine replica; the `BagService` is single-process by construction (one pod, `Recreate`
  strategy).
- **Escrow is on-chain and immutable once mined.** The secure tx, once confirmed, cannot be
  reversed; the only path to the farmers is the unwind. This is a *feature* (permissionless,
  no pool-key trust) but means a bug in `unwind_bag_tick` could strand funds — hence the
  SpendSim proof in `tests/test_bag_sim.py` and the per-bag error isolation in
  `bag_maintenance`.
- **`POOL_V2_BAG_ENABLED=false` is the safety valve.** It reverts to the exact stock
  chunked-send payout, so the cutover can be A/B'd per-deployment and rolled back with a
  single env flip + `kubectl rollout restart`.

---

## 6. Verification

- `tests/test_bag.py` — pure tree: batching, the node puzzle's emitted conditions, tree
  shape, value conservation, single-target identity, empty-input error, the
  root→leaf `spend_chain` walk, and a vector match against the CAT admin tool's
  `secure_the_bag` reference.
- `tests/test_bag_sim.py` — **real-consensus proof** via `chia._tests.util.spend_sim
  sim_and_client`: funds a bag root with a real standard-wallet spend, drives the *actual*
  `payouts.unwind_bag_tick`/`is_bag_unwound` through the node/wallet adapters, and asserts
  each farmer ends holding **exactly** their leaf amount, every node coin is spent, and the
  unwind is resumable. This is the load-bearing test that a bug here = unrecoverable locked
  funds.

Both run in the `vast-engine-v2` image against the pinned chia set.
