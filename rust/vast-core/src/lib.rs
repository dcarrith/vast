//! `vast-core`: Shared Rust + WebAssembly cryptographic & consensus core for **Vast.Farm v3.1**.
//!
//! Provides:
//! - Chia CLVM wire serialization, `tree_hash`, and `Coin.name()` (`clvm`)
//! - Chia **Secure-The-Bag** CLVM coin-tree builder & permissionless `SpendBundle` unwinder (`bag`)
//! - Chia DataLayer SHA-256 Merkle Key-Value Store, inclusion proofs & DIG manifest (`merkle`)
//! - Chia 3.0 Proof-of-Space 2.0 (`CHIP-0048` / `CHIP-0059` / `create2`) validator & simulator (`pos2`)
//! - BIP-350 `bech32m` (`xch1` / `txch1`) <-> `bytes32` puzzle hash codec (`bech32m`)
//! - Decentralized Agentic Pooling & `dbrain.to` (`DBRAIN-v1.3`) Verifier Quorum (`dbrain`)

pub mod autonomic_heal;
pub mod bag;
pub mod bech32m;
pub mod clvm;
pub mod consensus;
pub mod dbrain;
pub mod merkle;
pub mod pos2;
pub mod sovereign_oss;
pub mod sovereign_stack;

/// Compact C-ABI / WebAssembly linear-memory exports when compiled for `wasm32-unknown-unknown`.
/// Allows browser clients and the serverless `/dApp/` DIG capsule to execute identical Rust
/// cryptographic verification directly in WebAssembly with zero external JS glue dependencies.
#[cfg(target_arch = "wasm32")]
pub mod wasm_ffi {
    use std::slice;

    use crate::bag::{build_frontier_unwind_plan, secure_the_bag, BagTarget};
    use crate::dbrain::{attest_quorum_epoch, PoolAgentRecord, QuorumAttestationRequest};
    use crate::merkle::{verify_merkle_proof, MerkleProof};
    use crate::pos2::{simulate_pos2, Pos2SimRequest};

    #[no_mangle]
    pub extern "C" fn vast_alloc(size: usize) -> *mut u8 {
        let mut buf = Vec::<u8>::with_capacity(size);
        let ptr = buf.as_mut_ptr();
        std::mem::forget(buf);
        ptr
    }

    #[no_mangle]
    pub unsafe extern "C" fn vast_dealloc(ptr: *mut u8, capacity: usize) {
        if !ptr.is_null() && capacity > 0 {
            let _ = Vec::from_raw_parts(ptr, 0, capacity);
        }
    }

    /// Verify a JSON-serialized `MerkleProof` against `expected_root_hash` (`{"proof":..., "root_hash":"..."}`).
    /// Returns `1` if cryptographically valid, `0` otherwise.
    #[no_mangle]
    pub unsafe extern "C" fn vast_verify_merkle_json(ptr: *const u8, len: usize) -> i32 {
        #[derive(serde::Deserialize)]
        struct Input {
            proof: MerkleProof,
            root_hash: String,
        }
        let bytes = slice::from_raw_parts(ptr, len);
        let Ok(input) = serde_json::from_slice::<Input>(bytes) else {
            return 0;
        };
        if verify_merkle_proof(&input.proof, &input.root_hash) {
            1
        } else {
            0
        }
    }

    /// Run `simulate_pos2` or `build_unwind_plan` in WASM; writes length-prefixed `[u32_le_len || utf8_json]`.
    #[no_mangle]
    pub unsafe extern "C" fn vast_pos2_simulate_json(ptr: *const u8, len: usize) -> *mut u8 {
        let bytes = slice::from_raw_parts(ptr, len);
        let json_out = match serde_json::from_slice::<Pos2SimRequest>(bytes)
            .map_err(|e| e.to_string())
            .and_then(|req| simulate_pos2(&req))
        {
            Ok(resp) => serde_json::to_vec(&resp).unwrap_or_default(),
            Err(err) => serde_json::to_vec(&serde_json::json!({ "valid": false, "error": err }))
                .unwrap_or_default(),
        };
        pack_result(&json_out)
    }

    #[no_mangle]
    pub unsafe extern "C" fn vast_unwind_bag_json(ptr: *const u8, len: usize) -> *mut u8 {
        #[derive(serde::Deserialize)]
        struct Input {
            targets: Vec<BagTarget>,
            leaf_width: usize,
            genesis_parent_coin_info: String,
            target_puzzle_hash: String,
            #[serde(default)]
            spent_puzzle_hashes: Vec<String>,
        }
        let bytes = slice::from_raw_parts(ptr, len);
        let json_out = match serde_json::from_slice::<Input>(bytes)
            .map_err(|e| e.to_string())
            .and_then(|inp| {
                let bag = secure_the_bag(&inp.targets, inp.leaf_width)?;
                build_frontier_unwind_plan(
                    &bag,
                    &inp.genesis_parent_coin_info,
                    &inp.target_puzzle_hash,
                    &inp.spent_puzzle_hashes,
                )
            }) {
            Ok(plan) => serde_json::to_vec(&plan).unwrap_or_default(),
            Err(err) => {
                serde_json::to_vec(&serde_json::json!({ "error": err })).unwrap_or_default()
            }
        };
        pack_result(&json_out)
    }

    #[no_mangle]
    pub unsafe extern "C" fn vast_quorum_attest_json(ptr: *const u8, len: usize) -> *mut u8 {
        #[derive(serde::Deserialize)]
        struct Input {
            request: QuorumAttestationRequest,
            verifier_agents: Vec<PoolAgentRecord>,
        }
        let bytes = slice::from_raw_parts(ptr, len);
        let json_out = match serde_json::from_slice::<Input>(bytes)
            .map_err(|e| e.to_string())
            .and_then(|inp| attest_quorum_epoch(&inp.request, &inp.verifier_agents))
        {
            Ok(bundle) => serde_json::to_vec(&bundle).unwrap_or_default(),
            Err(err) => {
                serde_json::to_vec(&serde_json::json!({ "valid": false, "error": err }))
                    .unwrap_or_default()
            }
        };
        pack_result(&json_out)
    }

    fn pack_result(payload: &[u8]) -> *mut u8 {
        let total = 4 + payload.len();
        let mut out = Vec::with_capacity(total);
        out.extend_from_slice(&(payload.len() as u32).to_le_bytes());
        out.extend_from_slice(payload);
        let ptr = out.as_mut_ptr();
        std::mem::forget(out);
        ptr
    }
}
