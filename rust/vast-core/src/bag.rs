//! Chia **Secure-The-Bag** CLVM Coin-Tree Engine & Permissionless `SpendBundle` Unwinder.
//!
//! Implements the exact recursive `n`-ary Merkle coin-tree payout commitment protocol from
//! Chia CAT-admin-tool & `vast_pool/bag.py`. Every internal node commits deterministically
//! to `CREATE_COIN (51)` outputs via `(1 . conditions)` (`q . conditions`), enabling any
//! farmer to permissionlessly unwind their own payout from a single on-chain root coin with
//! zero signatures (`G2Element` infinity) even if the pool disappears forever.

use std::collections::{HashMap, HashSet};

use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

use crate::clvm::{coin_name, normalize_hex32, parse_bytes32, ClvmNode};
use crate::consensus::{
    BYTE_COST_PER_BYTE, CREATE_COIN_ANNOUNCEMENT_COST, CREATE_COIN_COST, MAX_TX_CLVM_COST,
};

/// Canonical 96-byte BLS12-381 G2 identity / infinity signature in Chia `0x`-prefixed hex.
pub const G2_INFINITY_SIGNATURE: &str = "0xc00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000";

/// Default Secure-The-Bag branching width (`100` in Chia `vast_pool` production).
pub const DEFAULT_LEAF_WIDTH: usize = 100;

/// Single payout target leaf or intermediate coin commitment.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct BagTarget {
    /// 32-byte lowercase hex puzzle hash (without `0x`).
    pub puzzle_hash: String,
    /// Amount in mojos (`1 XCH = 1_000_000_000_000` mojos).
    pub amount: u64,
    /// Optional farmer launcher ID metadata for explorer display.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub launcher_id: Option<String>,
}

/// Internal node in the Secure-The-Bag CLVM tree.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BagNode {
    pub puzzle_hash: String,
    pub amount: u64,
    #[serde(default)]
    pub amount_mojos_str: String,
    pub depth_from_leaves: usize,
    pub puzzle_reveal_hex: String,
    pub children: Vec<BagTarget>,
}

/// Complete built Secure-The-Bag payout tree.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SecuredBag {
    pub root_puzzle_hash: String,
    pub total_amount_mojos: u64,
    #[serde(default)]
    pub total_amount_mojos_str: String,
    pub leaf_width: usize,
    pub leaf_count: usize,
    pub node_count: usize,
    pub aggregated_leaves: Vec<BagTarget>,
    /// Map from child `puzzle_hash` -> parent `puzzle_hash`.
    pub parent_map: HashMap<String, String>,
    /// Map from internal node `puzzle_hash` -> `BagNode`.
    pub nodes: HashMap<String, BagNode>,
}

/// Standard Chia `Coin` JSON format (`chia.types.blockchain_format.coin.Coin`).
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ChiaCoin {
    pub parent_coin_info: String,
    pub puzzle_hash: String,
    pub amount: u64,
}

impl ChiaCoin {
    pub fn coin_id(&self) -> Result<String, String> {
        let parent = parse_bytes32(&self.parent_coin_info)?;
        let ph = parse_bytes32(&self.puzzle_hash)?;
        Ok(format!("0x{}", hex::encode(coin_name(&parent, &ph, self.amount))))
    }
}

/// Standard Chia `CoinSpend` JSON format (`chia.types.coin_spend.CoinSpend`).
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ChiaCoinSpend {
    pub coin: ChiaCoin,
    pub puzzle_reveal: String,
    pub solution: String,
}

/// Standard Chia `SpendBundle` JSON format ready for `chia rpc full_node push_tx`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ChiaSpendBundle {
    pub coin_spends: Vec<ChiaCoinSpend>,
    pub aggregated_signature: String,
}

/// Full permissionless self-unwind package for a farmer's leaf payout.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UnwindPlan {
    pub target_puzzle_hash: String,
    pub target_amount_mojos: u64,
    pub target_amount_mojos_str: String,
    pub genesis_parent_coin_info: String,
    pub root_coin_id: String,
    pub final_leaf_coin_id: String,
    pub hops: usize,
    pub pruned_spent_hops: usize,
    pub leaf_already_created: bool,
    pub estimated_clvm_cost: u64,
    pub within_tx_block_cost_limit: bool,
    /// `0x`-hex `SHA256(first_unspent_coin_id || b"$")` used by optional companion fee coins via `ASSERT_COIN_ANNOUNCEMENT (61)`.
    pub announcement_anchor_id: Option<String>,
    pub value_conserved: bool,
    pub spend_bundle: ChiaSpendBundle,
}

/// Merge duplicate target puzzle hashes while preserving first-seen insertion order
/// and filtering zero-mojo targets (`t.amount == 0`) to prevent invalid 0-value coins
/// (matches `vast_pool/bag.py::aggregate_targets`).
pub fn aggregate_targets(targets: &[BagTarget]) -> Result<Vec<BagTarget>, String> {
    let mut index_map: HashMap<String, usize> = HashMap::new();
    let mut aggregated: Vec<BagTarget> = Vec::new();

    for t in targets {
        let norm_ph = normalize_hex32(&t.puzzle_hash)?;
        if t.amount == 0 {
            continue;
        }
        if let Some(&idx) = index_map.get(&norm_ph) {
            aggregated[idx].amount = aggregated[idx]
                .amount
                .checked_add(t.amount)
                .ok_or_else(|| "mojo overflow in aggregate_targets".to_string())?;
            if aggregated[idx].launcher_id.is_none() && t.launcher_id.is_some() {
                aggregated[idx].launcher_id = t.launcher_id.clone();
            }
        } else {
            index_map.insert(norm_ph.clone(), aggregated.len());
            aggregated.push(BagTarget {
                puzzle_hash: norm_ph,
                amount: t.amount,
                launcher_id: t.launcher_id.clone(),
            });
        }
    }

    Ok(aggregated)
}

/// Build the CLVM puzzle `Program.to((1, conditions))` committing to `children`.
///
/// Conditions:
/// - `[0x3c, b"$"]` (`CREATE_COIN_ANNOUNCEMENT` `"$"`)
/// - For each child: `[0x33, child.puzzle_hash, child.amount, [child.puzzle_hash]]` (`CREATE_COIN`)
pub fn puzzle_for_targets(children: &[BagTarget]) -> Result<ClvmNode, String> {
    let mut conditions = Vec::with_capacity(children.len() + 1);
    conditions.push(ClvmNode::list(vec![
        ClvmNode::atom(vec![0x3c]),
        ClvmNode::atom(vec![b'$']),
    ]));

    for child in children {
        let ph_bytes = parse_bytes32(&child.puzzle_hash)?;
        conditions.push(ClvmNode::list(vec![
            ClvmNode::atom(vec![0x33]),
            ClvmNode::atom(ph_bytes.to_vec()),
            ClvmNode::int(child.amount),
            ClvmNode::list(vec![ClvmNode::atom(ph_bytes.to_vec())]),
        ]));
    }

    // In Python `clvm`, a 2-tuple `(1, conditions)` is encoded as a cons pair `(1 . conditions)`,
    // which is the CLVM quote operator `q` returning `conditions` verbatim when solved with `()`.
    Ok(ClvmNode::pair(ClvmNode::int(1), ClvmNode::list(conditions)))
}

/// Build the full Secure-The-Bag tree from leaf payout targets.
pub fn secure_the_bag(targets: &[BagTarget], leaf_width: usize) -> Result<SecuredBag, String> {
    if leaf_width < 2 {
        return Err("leaf_width must be >= 2".to_string());
    }
    let aggregated = aggregate_targets(targets)?;
    if aggregated.is_empty() {
        return Err("targets must not be empty".to_string());
    }

    let mut parent_map: HashMap<String, String> = HashMap::new();
    let mut nodes: HashMap<String, BagNode> = HashMap::new();

    let mut current_level = aggregated.clone();
    let mut depth = 1usize;

    loop {
        let mut next_level = Vec::new();
        for chunk in current_level.chunks(leaf_width) {
            let puzzle = puzzle_for_targets(chunk)?;
            let ph = hex::encode(puzzle.tree_hash());
            let puzzle_reveal_hex = format!("0x{}", hex::encode(puzzle.to_bytes()));
            let amount: u64 = chunk.iter().try_fold(0u64, |acc, c| {
                acc.checked_add(c.amount)
                    .ok_or_else(|| "mojo overflow in secure_the_bag".to_string())
            })?;

            for child in chunk {
                parent_map.insert(child.puzzle_hash.clone(), ph.clone());
            }

            nodes.insert(
                ph.clone(),
                BagNode {
                    puzzle_hash: ph.clone(),
                    amount,
                    amount_mojos_str: amount.to_string(),
                    depth_from_leaves: depth,
                    puzzle_reveal_hex,
                    children: chunk.to_vec(),
                },
            );

            next_level.push(BagTarget {
                puzzle_hash: ph,
                amount,
                launcher_id: None,
            });
        }

        if next_level.len() <= 1 {
            let root = next_level
                .into_iter()
                .next()
                .ok_or_else(|| "missing root target".to_string())?;
            return Ok(SecuredBag {
                root_puzzle_hash: root.puzzle_hash,
                total_amount_mojos: root.amount,
                total_amount_mojos_str: root.amount.to_string(),
                leaf_width,
                leaf_count: aggregated.len(),
                node_count: nodes.len(),
                aggregated_leaves: aggregated,
                parent_map,
                nodes,
            });
        }

        current_level = next_level;
        depth += 1;
    }
}

/// Estimates total CLVM + condition + serialized byte cost of a Secure-The-Bag unwind `SpendBundle`
/// against Chia's `MAX_TX_CLVM_COST` (`5_500_000_000`) ceiling (`chia-for-agents/constants.json`).
pub fn estimate_bag_unwind_cost(spends: &[ChiaCoinSpend], children_counts: &[usize]) -> u64 {
    spends
        .iter()
        .enumerate()
        .map(|(i, sp)| {
            let reveal_bytes = sp
                .puzzle_reveal
                .strip_prefix("0x")
                .unwrap_or(&sp.puzzle_reveal)
                .len()
                / 2;
            let sol_bytes = sp
                .solution
                .strip_prefix("0x")
                .unwrap_or(&sp.solution)
                .len()
                / 2;
            // Coin descriptor (parent 32B + puzzle_hash 32B + u64 8B) + reveal + solution
            let wire_bytes = (72 + reveal_bytes + sol_bytes) as u64;
            let children = children_counts.get(i).copied().unwrap_or(0) as u64;
            let byte_cost = wire_bytes.saturating_mul(BYTE_COST_PER_BYTE);
            let cond_cost = CREATE_COIN_ANNOUNCEMENT_COST
                .saturating_add(children.saturating_mul(CREATE_COIN_COST))
                .saturating_add(40);
            byte_cost.saturating_add(cond_cost)
        })
        .fold(0u64, u64::saturating_add)
}

/// Computes `0x` + hex `SHA256(coin_id_bytes || b"$")` matching `[0x3c, b"$"]` (`CREATE_COIN_ANNOUNCEMENT "$"`).
pub fn compute_announcement_anchor_id(coin_id_hex: &str) -> Result<String, String> {
    let coin_bytes = parse_bytes32(coin_id_hex)?;
    let mut hasher = Sha256::new();
    hasher.update(coin_bytes);
    hasher.update(b"$");
    Ok(format!("0x{}", hex::encode(hasher.finalize())))
}

/// Generate a signature-free Chia `SpendBundle` that permissionlessly unwinds a specific
/// leaf payout (`target_puzzle_hash`) from the funded root coin (`genesis_parent_coin_info`),
/// pruning any intermediate ancestor hops already spent on-chain (`spent_puzzle_hashes` — accepts
/// either 32-byte node puzzle hashes or 32-byte node coin IDs).
pub fn build_frontier_unwind_plan(
    bag: &SecuredBag,
    genesis_parent_coin_info: &str,
    target_puzzle_hash: &str,
    spent_puzzle_hashes: &[String],
) -> Result<UnwindPlan, String> {
    let genesis_bytes = parse_bytes32(genesis_parent_coin_info)?;
    let norm_target = normalize_hex32(target_puzzle_hash)?;

    let mut spent_set: HashSet<String> = HashSet::with_capacity(spent_puzzle_hashes.len());
    for s in spent_puzzle_hashes {
        if !s.trim().is_empty() {
            spent_set.insert(normalize_hex32(s)?);
        }
    }

    let leaf = bag
        .aggregated_leaves
        .iter()
        .find(|l| l.puzzle_hash == norm_target)
        .ok_or_else(|| format!("leaf puzzle hash 0x{} not found in bag", norm_target))?;

    // Trace ancestor path from target leaf up to root_puzzle_hash.
    let mut ancestor_hashes = Vec::new();
    let mut cursor = norm_target.clone();
    while let Some(parent_ph) = bag.parent_map.get(&cursor) {
        ancestor_hashes.push(parent_ph.clone());
        if *parent_ph == bag.root_puzzle_hash {
            break;
        }
        cursor = parent_ph.clone();
    }

    if ancestor_hashes.last().map(String::as_str) != Some(bag.root_puzzle_hash.as_str()) {
        return Err("broken parent chain in SecuredBag".to_string());
    }

    // Reverse so we walk top-down: root coin first, down to the immediate parent of leaf.
    ancestor_hashes.reverse();

    let mut current_parent = genesis_bytes;
    let mut full_spends = Vec::with_capacity(ancestor_hashes.len());
    let mut full_children_counts = Vec::with_capacity(ancestor_hashes.len());
    let mut full_coin_ids_norm = Vec::with_capacity(ancestor_hashes.len());
    let mut root_coin_id = String::new();
    let mut all_conserved = true;
    let mut deepest_spent_idx: Option<usize> = None;

    for (idx, node_ph) in ancestor_hashes.iter().enumerate() {
        let node = bag
            .nodes
            .get(node_ph)
            .ok_or_else(|| format!("missing internal node {}", node_ph))?;
        let node_ph_bytes = parse_bytes32(&node.puzzle_hash)?;
        let children_sum: u64 = node.children.iter().map(|c| c.amount).sum();
        if children_sum != node.amount {
            all_conserved = false;
        }

        let this_coin_id = coin_name(&current_parent, &node_ph_bytes, node.amount);
        let this_coin_hex = hex::encode(this_coin_id);
        if idx == 0 {
            root_coin_id = format!("0x{}", this_coin_hex);
        }

        if spent_set.contains(&node.puzzle_hash) || spent_set.contains(&this_coin_hex) {
            deepest_spent_idx = Some(idx);
        }

        full_coin_ids_norm.push(this_coin_hex);
        full_children_counts.push(node.children.len());
        full_spends.push(ChiaCoinSpend {
            coin: ChiaCoin {
                parent_coin_info: format!("0x{}", hex::encode(current_parent)),
                puzzle_hash: format!("0x{}", node.puzzle_hash),
                amount: node.amount,
            },
            puzzle_reveal: node.puzzle_reveal_hex.clone(),
            // `(1 . conditions)` takes empty solution `()` -> `"0x80"`.
            solution: "0x80".to_string(),
        });

        current_parent = this_coin_id;
    }

    let leaf_ph_bytes = parse_bytes32(&norm_target)?;
    let final_leaf_id = coin_name(&current_parent, &leaf_ph_bytes, leaf.amount);
    let final_leaf_hex = hex::encode(final_leaf_id);

    let start_idx = deepest_spent_idx.map(|i| i + 1).unwrap_or(0);
    let pruned_spent_hops = start_idx;
    let coin_spends: Vec<ChiaCoinSpend> = full_spends.into_iter().skip(start_idx).collect();
    let active_children_counts: Vec<usize> =
        full_children_counts.into_iter().skip(start_idx).collect();
    let leaf_already_created = coin_spends.is_empty();
    let estimated_clvm_cost = estimate_bag_unwind_cost(&coin_spends, &active_children_counts);
    let within_tx_block_cost_limit = estimated_clvm_cost <= MAX_TX_CLVM_COST;
    let announcement_anchor_id = full_coin_ids_norm
        .get(start_idx)
        .map(|cid| compute_announcement_anchor_id(cid))
        .transpose()?;

    Ok(UnwindPlan {
        target_puzzle_hash: format!("0x{}", norm_target),
        target_amount_mojos: leaf.amount,
        target_amount_mojos_str: leaf.amount.to_string(),
        genesis_parent_coin_info: format!("0x{}", hex::encode(genesis_bytes)),
        root_coin_id,
        final_leaf_coin_id: format!("0x{}", final_leaf_hex),
        hops: coin_spends.len(),
        pruned_spent_hops,
        leaf_already_created,
        estimated_clvm_cost,
        within_tx_block_cost_limit,
        announcement_anchor_id,
        value_conserved: all_conserved,
        spend_bundle: ChiaSpendBundle {
            coin_spends,
            aggregated_signature: G2_INFINITY_SIGNATURE.to_string(),
        },
    })
}

/// Generate a full top-down signature-free Chia `SpendBundle` from the root coin (`spent_puzzle_hashes = []`).
pub fn build_unwind_plan(
    bag: &SecuredBag,
    genesis_parent_coin_info: &str,
    target_puzzle_hash: &str,
) -> Result<UnwindPlan, String> {
    build_frontier_unwind_plan(bag, genesis_parent_coin_info, target_puzzle_hash, &[])
}

#[cfg(test)]
mod tests {
    use super::*;

    // Official ground-truth vectors from `vast_pool/tests/test_bag.py` (Chia CAT-admin-tool).
    const GENESIS: &str = "2676b64fab1f562cc4788cb2a9dbbe31da09da9cc23118dfccf6ad741d652328";
    const T1_PH: &str = "4bc6435b409bcbabe53870dae0f03755f6aabb4594c5915ec983acf12a5d1fba";
    const T1_AMOUNT: u64 = 10_000_000_000_000_000;
    const T2_PH: &str = "f3d5162330c4d6c8b9a0aba5eed999178dd2bf466a7a0289739acc8209122e2c";
    const T2_AMOUNT: u64 = 32_100_000_000;
    const T3_PH: &str = "7ffdeca4f997bde55d249b4a3adb8077782bc4134109698e95b10ea306a138b4";
    const T3_AMOUNT: u64 = 10_000_000_000_000_000;

    const NODE_1_PH: &str = "f2cff3b95ddbaa61a214220d67a20901c584ff16df12ec769844f391d513835c";
    const NODE_2_PH: &str = "f45579725598a28c5572d8c534be3edf095830de0f984f0eb3d9bb251c71134b";
    const ROOT_HASH: &str = "2a21783e7b1f5ab453e45315a35c1e02c4dd7234f3f41d2d64541819431d049d";

    const ROOT_NAME: &str = "f3153d27c1d14581971203f10082fa2db2fbc0fd786a9b210e43f227eca499b5";
    const NODE_1_NAME: &str = "32d17491d882934307218e5581b1de2d4eb27905c654afed0f0c3f8b44aa84eb";

    #[test]
    fn test_secure_the_bag_matches_chia_vectors_bit_for_bit() {
        let targets = vec![
            BagTarget {
                puzzle_hash: T1_PH.to_string(),
                amount: T1_AMOUNT,
                launcher_id: None,
            },
            BagTarget {
                puzzle_hash: T2_PH.to_string(),
                amount: T2_AMOUNT,
                launcher_id: None,
            },
            BagTarget {
                puzzle_hash: T3_PH.to_string(),
                amount: T3_AMOUNT,
                launcher_id: None,
            },
        ];

        let bag = secure_the_bag(&targets, 2).expect("secure_the_bag should succeed");
        assert_eq!(bag.root_puzzle_hash, ROOT_HASH);
        assert_eq!(bag.total_amount_mojos, T1_AMOUNT + T2_AMOUNT + T3_AMOUNT);
        assert_eq!(bag.parent_map.get(T1_PH).unwrap(), NODE_1_PH);
        assert_eq!(bag.parent_map.get(T2_PH).unwrap(), NODE_1_PH);
        assert_eq!(bag.parent_map.get(T3_PH).unwrap(), NODE_2_PH);
        assert_eq!(bag.parent_map.get(NODE_1_PH).unwrap(), ROOT_HASH);
        assert_eq!(bag.parent_map.get(NODE_2_PH).unwrap(), ROOT_HASH);

        // Verifypermissionless SpendBundle unwind coin IDs match official Chia `Coin.name()`!
        let plan = build_unwind_plan(&bag, GENESIS, T1_PH).expect("unwind plan should succeed");
        assert_eq!(plan.hops, 2);
        assert!(plan.value_conserved);
        assert_eq!(plan.root_coin_id, format!("0x{}", ROOT_NAME));
        assert_eq!(
            plan.spend_bundle.coin_spends[1].coin.parent_coin_info,
            format!("0x{}", ROOT_NAME)
        );
        let node_1_coin_id = plan.spend_bundle.coin_spends[1]
            .coin
            .coin_id()
            .expect("valid coin id");
        assert_eq!(node_1_coin_id, format!("0x{}", NODE_1_NAME));
        assert_eq!(
            plan.spend_bundle.aggregated_signature,
            G2_INFINITY_SIGNATURE
        );
    }

    #[test]
    fn test_duplicate_targets_are_aggregated_preserving_order() {
        let targets = vec![
            BagTarget {
                puzzle_hash: T1_PH.to_string(),
                amount: T1_AMOUNT / 2,
                launcher_id: None,
            },
            BagTarget {
                puzzle_hash: T2_PH.to_string(),
                amount: T2_AMOUNT,
                launcher_id: None,
            },
            BagTarget {
                puzzle_hash: T1_PH.to_string(),
                amount: T1_AMOUNT - (T1_AMOUNT / 2),
                launcher_id: None,
            },
            BagTarget {
                puzzle_hash: T3_PH.to_string(),
                amount: T3_AMOUNT,
                launcher_id: None,
            },
        ];

        let bag = secure_the_bag(&targets, 2).expect("secure_the_bag should succeed");
        assert_eq!(bag.leaf_count, 3);
        assert_eq!(bag.root_puzzle_hash, ROOT_HASH);
    }

    #[test]
    fn test_zero_amount_targets_filtered_and_above_max_safe_integer_precision() {
        // Odd mojo value strictly exceeding IEEE-754 `Number.MAX_SAFE_INTEGER` (`9_007_199_254_740_991`)
        let odd_large_mojos: u64 = 10_000_000_000_000_001;
        let targets = vec![
            BagTarget {
                puzzle_hash: T1_PH.to_string(),
                amount: odd_large_mojos,
                launcher_id: None,
            },
            BagTarget {
                puzzle_hash: T2_PH.to_string(),
                amount: 0, // zero-mojo target MUST be filtered out (`chia-for-agents` Mistake #5)
                launcher_id: None,
            },
            BagTarget {
                puzzle_hash: T3_PH.to_string(),
                amount: T2_AMOUNT,
                launcher_id: None,
            },
        ];

        let bag = secure_the_bag(&targets, 2).expect("secure_the_bag should succeed");
        assert_eq!(bag.leaf_count, 2);
        assert_eq!(
            bag.total_amount_mojos_str,
            (odd_large_mojos + T2_AMOUNT).to_string()
        );

        let plan = build_unwind_plan(&bag, GENESIS, T1_PH).expect("unwind should succeed");
        assert_eq!(plan.target_amount_mojos, odd_large_mojos);
        assert_eq!(plan.target_amount_mojos_str, "10000000000000001");
        assert!(plan.estimated_clvm_cost > 0);
        assert!(plan.within_tx_block_cost_limit);
        assert!(plan.announcement_anchor_id.is_some());
    }

    #[test]
    fn test_frontier_unwind_prunes_already_spent_ancestors() {
        let targets = vec![
            BagTarget {
                puzzle_hash: T1_PH.to_string(),
                amount: T1_AMOUNT,
                launcher_id: None,
            },
            BagTarget {
                puzzle_hash: T2_PH.to_string(),
                amount: T2_AMOUNT,
                launcher_id: None,
            },
            BagTarget {
                puzzle_hash: T3_PH.to_string(),
                amount: T3_AMOUNT,
                launcher_id: None,
            },
        ];
        let bag = secure_the_bag(&targets, 2).unwrap();

        // 1. Root coin already spent on-chain by sibling farmer -> prune hop 0, spend only NODE_1!
        let partial_plan =
            build_frontier_unwind_plan(&bag, GENESIS, T1_PH, &[ROOT_HASH.to_string()]).unwrap();
        assert_eq!(partial_plan.pruned_spent_hops, 1);
        assert_eq!(partial_plan.hops, 1);
        assert!(!partial_plan.leaf_already_created);
        assert_eq!(
            partial_plan.spend_bundle.coin_spends[0].coin.puzzle_hash,
            format!("0x{}", NODE_1_PH)
        );
        assert_eq!(
            partial_plan.spend_bundle.coin_spends[0]
                .coin
                .parent_coin_info,
            format!("0x{}", ROOT_NAME)
        );
        // Anchor announcement must now point at NODE_1_NAME (`first_unspent_coin_id`)!
        assert_eq!(
            partial_plan.announcement_anchor_id,
            Some(compute_announcement_anchor_id(NODE_1_NAME).unwrap())
        );

        // 2. Immediate parent (`NODE_1_PH`) already spent -> leaf coin already exists on L1 (`0` hops)!
        let full_pruned =
            build_frontier_unwind_plan(&bag, GENESIS, T1_PH, &[NODE_1_PH.to_string()]).unwrap();
        assert_eq!(full_pruned.pruned_spent_hops, 2);
        assert_eq!(full_pruned.hops, 0);
        assert!(full_pruned.leaf_already_created);
        assert_eq!(full_pruned.estimated_clvm_cost, 0);
        assert_eq!(full_pruned.announcement_anchor_id, None);
    }
}
