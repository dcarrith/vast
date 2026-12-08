# Backend Test Report — Vast.Farm v3.7.0 (Rust)

**Generated**: 2026-12-08 15:35:10
**Release**: `v3.7.0`
**Toolchain**: `cargo test` (`vast-core` v3.7.0 + `vast-gateway` v3.7.0)
**Status**: ✅ **ALL 38 TESTS PASSED (0 Failures)**

## Verified Suites
- `vast-core::clvm` — CLVM integer/atom/pair wire encoding & `tree_hash`
- `vast-core::bag` — Official Chia CAT-admin-tool `Secure-The-Bag` SHA-256 vectors & permissionless `SpendBundle` unwinder
- `vast-core::merkle` — Chia DataLayer binary Merkle KV store, inclusion proofs & KV diff
- `vast-core::pos2` — Chia 3.0 `CHIP-0048` / `chia plots create2` even `k_size` & `plot_strength` validator + ROI simulator
- `vast-core::bech32m` — BIP-350 `xch1` / `txch1` puzzle hash codec
- `vast-core::dbrain` — `DBRAIN-v1.3` 5-lobe capsules, `CHIP-0043` MIPS quorum attestation & 60/25/10/5 Citation-DAG royalties
- `vast-gateway` — Pooling v1/v2 (`CHIP-0059` + `PR #21479`), DataLayer proofs, Streamable NDJSON, MCP `2025-03-26`, and DID-Gated `/admin` + `403` Report Lockdown

## Raw Test Output
```text
Compiling vast-core v3.7.0 (/Users/dcarrith/Repositories/vast/rust/vast-core)
   Compiling vast-gateway v3.7.0 (/Users/dcarrith/Repositories/vast/rust/vast-gateway)
    Finished `test` profile [unoptimized + debuginfo] target(s) in 8.28s
     Running unittests src/lib.rs (rust/target/debug/deps/vast_core-5ac001dea3ee9bc6)

running 27 tests
test clvm::tests::test_nil_serialization ... ok
test bech32m::tests::test_parse_payout_instructions_enforces_network_hrp ... ok
test bech32m::tests::test_bech32m_roundtrip_xch_and_txch ... ok
test consensus::tests::test_confirmation_depth_tiers ... ok
test clvm::tests::test_clvm_int_encoding ... ok
test autonomic_heal::tests::test_default_disabled_and_kill_switch_revokes_leases_o1 ... ok
test consensus::tests::test_sanitize_untrusted_text_strips_bidi_and_zero_width ... ok
test consensus::tests::test_validate_external_endpoint_ssrf_and_schemes ... ok
test dbrain::tests::test_mint_dbrain_capsule_and_citation_royalty_conservation ... ok
test merkle::tests::test_kv_diff ... ok
test bag::tests::test_duplicate_targets_are_aggregated_preserving_order ... ok
test bag::tests::test_frontier_unwind_prunes_already_spent_ancestors ... ok
test pos2::tests::test_pos2_simulator_monotonic_strength_bonus ... ok
test pos2::tests::test_pos2_validation_rules ... ok
test bag::tests::test_zero_amount_targets_filtered_and_above_max_safe_integer_precision ... ok
test autonomic_heal::tests::test_12_vector_adversarial_exploit_guards ... ok
test bag::tests::test_secure_the_bag_matches_chia_vectors_bit_for_bit ... ok
test sovereign_oss::tests::test_splitmix64_property_invariants_pass_hat_k_and_mojo_conservation ... ok
test sovereign_oss::tests::test_redos_guard_and_1_to_1_cortical_grep_read_parity ... ok
test sovereign_stack::tests::test_dolfactory_receptors_and_4kib_sealed_exemption ... ok
test sovereign_stack::tests::test_provenance_grader_and_liquidish_dig_cat2_autoprice ... ok
test dbrain::tests::test_quorum_attestation_validates_bag_root_and_time_limit ... ok
test sovereign_oss::tests::test_oss_skills_commons_two_tier_sep2640_and_open_by_citation_pricing ... ok
test sovereign_stack::tests::test_vno_4kib_poisson_chaff_drop_and_dthalamus_split_view_quorum ... ok
test merkle::tests::test_merkle_proof_generation_and_verification_across_odd_and_even_trees ... ok
test sovereign_oss::tests::test_guard_presets_oss_pr_gate_shrincs_and_homoglyph_vno_v2 ... ok
test autonomic_heal::tests::test_splitmix64_fuzz_actuator_bounds_and_lease_tampering ... ok

test result: ok. 27 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out; finished in 0.00s

     Running unittests src/lib.rs (rust/target/debug/deps/vast_gateway-9d00e491e88ea3bd)

running 11 tests
test tests::test_health_and_pooling_v1_v2_descriptors ... ok
test tests::test_mcp_2025_03_26_and_ndjson_stream ... ok
test tests::test_datalayer_merkle_proof_and_secure_the_bag_unwinder ... ok
test tests::test_no_more_slop_rate_limiting_trust_proxy_and_openmetrics ... ok
test tests::test_did_gated_admin_portal_and_reports_lockdown ... ok
test tests::test_pos2_partial_validation_and_pr21479_put_farmer_null_signature ... ok
test tests::test_v3_3_chia_for_agents_mcp_resources_llms_txt_frontier_and_ssrf_guards ... ok
test tests::test_oss_skills_commons_cortical_grep_batch_mcp_and_ipv6_rate_buckets ... ok
test tests::test_v3_4_sovereign_stack_dolfactory_dthalamus_sep2640_and_liquidish ... ok
test tests::test_dbrain_bridge_agent_registry_and_quorum_attestation ... ok
test tests::test_mcp2_autonomic_kill_switch_distinct_subnet_pos_quorum_and_12_vector_exploits ... ok

test result: ok. 11 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out; finished in 0.09s

     Running unittests src/main.rs (rust/target/debug/deps/vast_gateway-1eade94cb09b2c88)

running 0 tests

test result: ok. 0 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out; finished in 0.00s

   Doc-tests vast_core

running 0 tests

test result: ok. 0 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out; finished in 0.00s

   Doc-tests vast_gateway

running 0 tests

test result: ok. 0 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out; finished in 0.00s
```
