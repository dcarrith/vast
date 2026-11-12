//! Chia **Secure-The-Bag** CLVM Coin-Tree Engine & Permissionless `SpendBundle` Unwinder.
//!
//! Implements the exact recursive `n`-ary Merkle coin-tree payout commitment protocol from
//! Chia CAT-admin-tool & `vast_pool/bag.py`. Every internal node commits deterministically
//! to `CREATE_COIN (51)` outputs via `(1 . conditions)` (`q . conditions`), enabling any
//! farmer to permissionlessly unwind their own payout from a single on-chain root coin with
//! zero signatures (`G2Element` infinity) even if the pool disappears forever.

use std::collections::HashMap;

use serde::{Deserialize, Serialize};

use crate::clvm::{coin_name, normalize_hex32, parse_bytes32, ClvmNode};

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
    pub depth_from_leaves: usize,
    pub puzzle_reveal_hex: String,
    pub children: Vec<BagTarget>,
}

/// Complete built Secure-The-Bag payout tree.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SecuredBag {
    pub root_puzzle_hash: String,
    pub total_amount_mojos: u64,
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
    pub genesis_parent_coin_info: String,
    pub root_coin_id: String,
    pub final_leaf_coin_id: String,
    pub hops: usize,
    pub value_conserved: bool,
    pub spend_bundle: ChiaSpendBundle,
}

/// Merge duplicate target puzzle hashes while preserving first-seen insertion order
/// (matches Python 3.7+ `dict` ordering in `vast_pool/bag.py::aggregate_targets`).
pub fn aggregate_targets(targets: &[BagTarget]) -> Result<Vec<BagTarget>, String> {
    let mut index_map: HashMap<String, usize> = HashMap::new();
    let mut aggregated: Vec<BagTarget> = Vec::new();

    for t in targets {
        let norm_ph = normalize_hex32(&t.puzzle_hash)?;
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

/// Generate a signature-free Chia `SpendBundle` that permissionlessly unwinds a specific
/// leaf payout (`target_puzzle_hash`) from the funded root coin (`genesis_parent_coin_info`).
pub fn build_unwind_plan(
    bag: &SecuredBag,
    genesis_parent_coin_info: &str,
    target_puzzle_hash: &str,
) -> Result<UnwindPlan, String> {
    let genesis_bytes = parse_bytes32(genesis_parent_coin_info)?;
    let norm_target = normalize_hex32(target_puzzle_hash)?;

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

    // Reverse so we spend top-down: root coin first, down to the immediate parent of leaf.
    ancestor_hashes.reverse();

    let mut current_parent = genesis_bytes;
    let mut coin_spends = Vec::with_capacity(ancestor_hashes.len());
    let mut root_coin_id = String::new();
    let mut all_conserved = true;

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
        if idx == 0 {
            root_coin_id = format!("0x{}", hex::encode(this_coin_id));
        }

        coin_spends.push(ChiaCoinSpend {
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

    Ok(UnwindPlan {
        target_puzzle_hash: format!("0x{}", norm_target),
        target_amount_mojos: leaf.amount,
        genesis_parent_coin_info: format!("0x{}", hex::encode(genesis_bytes)),
        root_coin_id,
        final_leaf_coin_id: format!("0x{}", hex::encode(final_leaf_id)),
        hops: coin_spends.len(),
        value_conserved: all_conserved,
        spend_bundle: ChiaSpendBundle {
            coin_spends,
            aggregated_signature: G2_INFINITY_SIGNATURE.to_string(),
        },
    })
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
}
