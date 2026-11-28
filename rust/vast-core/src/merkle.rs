//! Deterministic Chia DataLayer SHA-256 Merkle Key-Value Tree & DIG Network Capsule Engine.
//!
//! Anchors Vast.Farm pool state, farmer accounting (`points`, `pos1_points`, `pos2_points`,
//! `difficulty`, `payout_instructions`), blocks, and Secure-The-Bag payout trees into an
//! auditable, domain-separated binary Merkle tree whose inclusion proofs can be verified
//! completely client-side in WebAssembly / WebCrypto without trusting any server.

use std::collections::BTreeMap;

use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

/// Sibling position during bottom-up Merkle proof verification.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum SiblingSide {
    Left,
    Right,
}

/// Single step in a binary Merkle inclusion proof.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct MerkleProofStep {
    pub sibling_hash: String,
    pub side: SiblingSide,
}

/// Complete cryptographic Merkle inclusion proof for a DataLayer key-value entry.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct MerkleProof {
    pub store_id: String,
    pub epoch: u64,
    pub key: String,
    pub value: String,
    pub leaf_hash: String,
    pub root_hash: String,
    pub steps: Vec<MerkleProofStep>,
}

/// Diff operation matching Chia DataLayer `get_kv_diff` changelist semantics.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct KvDiffEntry {
    pub op: String, // "INSERT", "UPDATE", "DELETE"
    pub key: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub previous_value: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub value: Option<String>,
}

/// DIG Network (`dig://`) serverless capsule manifest (`dig.json`).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DigManifest {
    pub protocol: String,
    pub version: String,
    pub store_id: String,
    pub network: String,
    pub dig_uri: String,
    pub epoch: u64,
    pub root_hash: String,
    pub generated_at_unix: u64,
    pub entrypoint: String,
    pub endpoints: Vec<String>,
    pub files: BTreeMap<String, String>,
}

/// Domain-separated leaf hash: `SHA256(b"vast:dl:leaf:v1:" || key || b":" || SHA256(value))`
pub fn compute_leaf_hash(key: &str, value: &str) -> [u8; 32] {
    let val_digest = Sha256::digest(value.as_bytes());
    let mut hasher = Sha256::new();
    hasher.update(b"vast:dl:leaf:v1:");
    hasher.update(key.as_bytes());
    hasher.update(b":");
    hasher.update(val_digest);
    let out = hasher.finalize();
    let mut arr = [0u8; 32];
    arr.copy_from_slice(&out);
    arr
}

/// Domain-separated internal node hash: `SHA256(b"vast:dl:node:v1:" || left || right)`
pub fn compute_node_hash(left: &[u8; 32], right: &[u8; 32]) -> [u8; 32] {
    let mut hasher = Sha256::new();
    hasher.update(b"vast:dl:node:v1:");
    hasher.update(left);
    hasher.update(right);
    let out = hasher.finalize();
    let mut arr = [0u8; 32];
    arr.copy_from_slice(&out);
    arr
}

/// Domain-separated empty store root hash: `SHA256(b"vast:dl:empty:v1")`
pub fn empty_root_hash() -> [u8; 32] {
    let out = Sha256::digest(b"vast:dl:empty:v1");
    let mut arr = [0u8; 32];
    arr.copy_from_slice(&out);
    arr
}

/// Verify a `MerkleProof` completely statelessly against `expected_root_hash`.
pub fn verify_merkle_proof(proof: &MerkleProof, expected_root_hash: &str) -> bool {
    let expected_norm = expected_root_hash
        .trim()
        .strip_prefix("0x")
        .unwrap_or(expected_root_hash.trim())
        .to_ascii_lowercase();
    let proof_root_norm = proof
        .root_hash
        .trim()
        .strip_prefix("0x")
        .unwrap_or(proof.root_hash.trim())
        .to_ascii_lowercase();

    if expected_norm.len() != 64 || hex::decode(&expected_norm).is_err() || expected_norm != proof_root_norm {
        return false;
    }

    let mut current = compute_leaf_hash(&proof.key, &proof.value);
    let leaf_norm = proof
        .leaf_hash
        .trim()
        .strip_prefix("0x")
        .unwrap_or(proof.leaf_hash.trim())
        .to_ascii_lowercase();
    if hex::encode(current) != leaf_norm {
        return false;
    }

    for step in &proof.steps {
        let sib_hex = step
            .sibling_hash
            .trim()
            .strip_prefix("0x")
            .unwrap_or(step.sibling_hash.trim());
        let Ok(sib_vec) = hex::decode(sib_hex) else {
            return false;
        };
        if sib_vec.len() != 32 {
            return false;
        }
        let mut sib = [0u8; 32];
        sib.copy_from_slice(&sib_vec);
        current = match step.side {
            SiblingSide::Left => compute_node_hash(&sib, &current),
            SiblingSide::Right => compute_node_hash(&current, &sib),
        };
    }

    hex::encode(current) == expected_norm
}

/// Deterministic sorted Chia DataLayer Key-Value Store.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DataLayerStore {
    pub store_id: String,
    pub epoch: u64,
    pub entries: BTreeMap<String, String>,
}

impl DataLayerStore {
    pub fn new(store_id: impl Into<String>, epoch: u64) -> Self {
        Self {
            store_id: store_id.into(),
            epoch,
            entries: BTreeMap::new(),
        }
    }

    pub fn upsert(&mut self, key: impl Into<String>, value: impl Into<String>) {
        self.entries.insert(key.into(), value.into());
    }

    pub fn remove(&mut self, key: &str) -> Option<String> {
        self.entries.remove(key)
    }

    /// Compute the `0x`-prefixed 32-byte Merkle root of all sorted `(key, value)` pairs.
    pub fn root_hash(&self) -> String {
        if self.entries.is_empty() {
            return format!("0x{}", hex::encode(empty_root_hash()));
        }
        let mut level: Vec<[u8; 32]> = self
            .entries
            .iter()
            .map(|(k, v)| compute_leaf_hash(k, v))
            .collect();

        while level.len() > 1 {
            let mut next = Vec::with_capacity(level.len().div_ceil(2));
            for chunk in level.chunks(2) {
                if chunk.len() == 2 {
                    next.push(compute_node_hash(&chunk[0], &chunk[1]));
                } else {
                    // Odd trailing node promoted cleanly to next level
                    next.push(chunk[0]);
                }
            }
            level = next;
        }

        format!("0x{}", hex::encode(level[0]))
    }

    /// Generate a cryptographic Merkle inclusion proof for `key`.
    pub fn generate_proof(&self, key: &str) -> Option<MerkleProof> {
        let keys: Vec<&String> = self.entries.keys().collect();
        let mut idx = keys.iter().position(|k| k.as_str() == key)?;
        let value = self.entries.get(key)?.clone();

        let leaf = compute_leaf_hash(key, &value);
        let mut level: Vec<[u8; 32]> = self
            .entries
            .iter()
            .map(|(k, v)| compute_leaf_hash(k, v))
            .collect();

        let mut steps = Vec::new();
        while level.len() > 1 {
            if idx % 2 == 0 {
                if idx + 1 < level.len() {
                    steps.push(MerkleProofStep {
                        sibling_hash: format!("0x{}", hex::encode(level[idx + 1])),
                        side: SiblingSide::Right,
                    });
                }
            } else {
                steps.push(MerkleProofStep {
                    sibling_hash: format!("0x{}", hex::encode(level[idx - 1])),
                    side: SiblingSide::Left,
                });
            }

            let mut next = Vec::with_capacity(level.len().div_ceil(2));
            for chunk in level.chunks(2) {
                if chunk.len() == 2 {
                    next.push(compute_node_hash(&chunk[0], &chunk[1]));
                } else {
                    next.push(chunk[0]);
                }
            }
            level = next;
            idx /= 2;
        }

        Some(MerkleProof {
            store_id: self.store_id.clone(),
            epoch: self.epoch,
            key: key.to_string(),
            value,
            leaf_hash: format!("0x{}", hex::encode(leaf)),
            root_hash: format!("0x{}", hex::encode(level[0])),
            steps,
        })
    }

    /// Compute the deterministic KV diff from `previous` store state to `self`.
    pub fn diff_from(&self, previous: &DataLayerStore) -> Vec<KvDiffEntry> {
        let mut diffs = Vec::new();
        for (k, prev_v) in &previous.entries {
            match self.entries.get(k) {
                None => diffs.push(KvDiffEntry {
                    op: "DELETE".to_string(),
                    key: k.clone(),
                    previous_value: Some(prev_v.clone()),
                    value: None,
                }),
                Some(curr_v) if curr_v != prev_v => diffs.push(KvDiffEntry {
                    op: "UPDATE".to_string(),
                    key: k.clone(),
                    previous_value: Some(prev_v.clone()),
                    value: Some(curr_v.clone()),
                }),
                _ => {}
            }
        }
        for (k, curr_v) in &self.entries {
            if !previous.entries.contains_key(k) {
                diffs.push(KvDiffEntry {
                    op: "INSERT".to_string(),
                    key: k.clone(),
                    previous_value: None,
                    value: Some(curr_v.clone()),
                });
            }
        }
        diffs
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_merkle_proof_generation_and_verification_across_odd_and_even_trees() {
        let mut store = DataLayerStore::new("0xvast_dl_store", 42);
        for i in 0..7 {
            store.upsert(
                format!("farmer/0x{:064x}", i + 1),
                format!("{{\"points\":{},\"pos2\":true}}", (i + 1) * 100),
            );
        }
        let root = store.root_hash();
        for i in 0..7 {
            let key = format!("farmer/0x{:064x}", i + 1);
            let proof = store.generate_proof(&key).expect("proof exists");
            assert!(verify_merkle_proof(&proof, &root));

            // Tampered value MUST fail verification!
            let mut tampered = proof.clone();
            tampered.value = "{\"points\":999999999}".to_string();
            assert!(!verify_merkle_proof(&tampered, &root));
        }
    }

    #[test]
    fn test_kv_diff() {
        let mut s1 = DataLayerStore::new("store", 1);
        s1.upsert("a", "1");
        s1.upsert("b", "2");

        let mut s2 = DataLayerStore::new("store", 2);
        s2.upsert("b", "20");
        s2.upsert("c", "3");

        let diff = s2.diff_from(&s1);
        assert_eq!(diff.len(), 3);
        assert!(diff.iter().any(|d| d.op == "DELETE" && d.key == "a"));
        assert!(diff.iter().any(|d| d.op == "UPDATE" && d.key == "b"));
        assert!(diff.iter().any(|d| d.op == "INSERT" && d.key == "c"));
    }
}
