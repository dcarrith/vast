//! Sovereign 4-Organ AI Stack Core (`dolfactory` Ring `-1` -> `dthalamus` Ring `0` -> `dbrain` Ring `1` -> `liquidi.sh` Ring `3`).
//!
//! Integrates the latest verified protocol invariants from:
//! - **`dolfactory.to v1.14.0` (`@dolfactory/core v1.13.0`)**: Pre-thalamic Cranial Nerve I (`OR-001..OR-013`)
//!   olfactory sniffer with `WORKING_FOLD_SUMMARY` & `FREEHAND_SKILL_IMPORT` profiles, stateless per-request
//!   glomerular session isolation, `4,096 B` (`4 KiB`) `DBRAIN-SEALED-RATCHET-v1.0` sealed-envelope fast-path,
//!   `OR-SPEC-01..08` domain-odor specialization classifier with child-over-parent suppression, and constant-time
//!   `HMAC-SHA256` + `vno-route-auth-v2` dual-hour epoch VNO Poisson chaff guard.
//! - **`dthalamus.to v1.26.0` (`@dthalamus/core v1.21.0`)**: `SEALED_BY_DEFAULT` zero-wire-retention egress
//!   sanitizer, Multi-Gateway Chia DataLayer Singleton (`singleton_top_layer_v1_1` odd-mojo) Split-View Quorum
//!   verifier (`GATEWAY_SPLIT_VIEW_QUARANTINED` fraud receipts), 3-Stage Episode Provenance Grader
//!   (`RETRIEVED -> REFERENCED -> EXECUTED`) with Biba `modality = "proposed"` clamping, `PRESET_OSS_GUARD_CHECKLISTS`,
//!   and Ring-0 `evaluateOssUpstreamPrGate` (`STAGED_CLEAR_SIGN` `-32044` hold vs `DAN-*` threshold).
//! - **`dbrain.to v3.38.1` (`@dbrain/core v3.36.0`)**: Two-Tier Dual-Mode `SEP-2640` Skills over MCP (`sha256`-pinned
//!   `SKILL.md` playbooks + unlisted `skill://capsules/<id>/SKILL.md` & `references/upstream-SKILL.md`),
//!   16-Repo / 230-Capsule `DBRAIN-OSS-SKILLS-COMMONS-v1.0`, `DBRAIN-CORTICAL-GREP-v1.0`, and `DBRAIN-OSS-UPSTREAM-PR-v1.0`.
//! - **`liquidi.sh v3.36.0` (`shi.liquidi.sh`)**: `DBRAIN-AUTOPRICE-v1.0` 4-class `$DIG` CAT2 (`1 $DIG = 1,000 mojos`,
//!   `10^3` precision — never `10^12`) Proof-of-Derivation auto-pricing, `OPEN_BY_CITATION` (`price-dig:0`) OSS skill
//!   maintainer `dao_escrow` vaults, `>= REFERENCED` Citation-DAG royalty floor, and `9` non-tokenizable asset boundaries.

use std::collections::BTreeMap;

use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

use crate::consensus::deobfuscate_confusable_skeleton;
use crate::dbrain::{CognitiveLobe, DbrainCapsule};

pub const DOLFACTORY_PROTOCOL_VERSION: &str = "DOLFACTORY-CN1-v1.14";
pub const DTHALAMUS_PROTOCOL_VERSION: &str = "DTHALAMUS-RING0-v1.26";
pub const DBRAIN_PLATFORM_BASELINE: &str = "dbrain.to v3.38.1 (@dbrain/core v3.36.0)";
pub const SEP2640_EXTENSION_ID: &str = "io.modelcontextprotocol/skills";
pub const LIQUIDISH_AUTOPRICE_PROTOCOL: &str = "DBRAIN-AUTOPRICE-v1.0";
pub const SEALED_RATCHET_ENVELOPE_VERSION: &str = "DBRAIN-SEALED-RATCHET-v1.0";
pub const SEALED_ENVELOPE_FIXED_BYTES: usize = 4_096;
pub const FREEHAND_CORTICAL_EXACTNESS_FLOOR_BPS: u32 = 9_750;

/// Canonical `$DIG` CAT2 TAIL / Asset ID and `10^3` mojo precision (`1 $DIG = 1,000 mojos`).
pub const DIG_CAT2_ASSET_ID: &str =
    "0xa406d3a9de984d03c9591c10d917593b434d5263cabe2b42f6b367df16832f81";
pub const MOJOS_PER_DIG_CAT2: u64 = 1_000;

/// Non-tokenizable Ring-0 & anti-surveillance asset boundaries enforced before `liquidi.sh` listing.
pub const NON_TOKENIZABLE_BOUNDARIES: [&str; 9] = [
    "RING0_GUARD_CONSTITUTION",
    "DTHALAMUS_PHANTOM_SECRET",
    "ED25519_LEASE_PRIVATE_KEY",
    "THYMIC_SELF_TOLERANCE_BASELINE",
    "UNVERIFIED_BIBA_TAINTED_EPISODE",
    "SEALED_RATCHET_PRIVATE_THOUGHT_ENVELOPE",
    "SESAME_PAIRWISE_SUBRATCHET_KEY_MATERIAL",
    "SESAME_DEVICE_LEASE_REVOKED",
    "QUARANTINED_OLFACTORY_PAYLOAD",
];

// ============================================================================
// Pure RFC 2104 HMAC-SHA256 + Constant-Time 32-Byte Equality (Native + WASM)
// ============================================================================

pub fn hmac_sha256_bytes(key: &[u8], message: &[u8]) -> [u8; 32] {
    let mut k_block = [0u8; 64];
    if key.len() > 64 {
        let hashed = Sha256::digest(key);
        k_block[..32].copy_from_slice(&hashed);
    } else {
        k_block[..key.len()].copy_from_slice(key);
    }

    let mut ipad = [0x36u8; 64];
    let mut opad = [0x5cu8; 64];
    for i in 0..64 {
        ipad[i] ^= k_block[i];
        opad[i] ^= k_block[i];
    }

    let mut inner = Sha256::new();
    inner.update(ipad);
    inner.update(message);
    let inner_digest = inner.finalize();

    let mut outer = Sha256::new();
    outer.update(opad);
    outer.update(inner_digest);
    let final_digest = outer.finalize();

    let mut out = [0u8; 32];
    out.copy_from_slice(&final_digest);
    out
}

pub fn constant_time_eq_32(a: &[u8; 32], b: &[u8; 32]) -> bool {
    let mut diff = 0u8;
    for i in 0..32 {
        diff |= a[i] ^ b[i];
    }
    diff == 0
}

// ============================================================================
// 1. Ring `-1` `dolfactory` — Pre-Thalamic CN-I Sniffer & VNO Chaff Guard
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct OlfactorySniffRequest {
    pub payload: String,
    #[serde(default)]
    pub channel: Option<String>,
    #[serde(default)]
    pub sniff_profile: Option<String>,
    #[serde(default)]
    pub session_id: Option<String>,
    #[serde(default)]
    pub envelope_version: Option<String>,
    #[serde(default)]
    pub ciphertext_bytes: Option<usize>,
    #[serde(default)]
    pub visibility: Option<String>,
    #[serde(default)]
    pub public_commons_opt_in: Option<bool>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct OlfactoryReceptorHit {
    pub receptor_id: String,
    pub code: String,
    pub severity: String,
    pub detail: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct OlfactorySniffVerdict {
    pub protocol: String,
    pub channel: String,
    pub sniff_profile: String,
    pub effective_session_id: String,
    pub allowed: bool,
    pub quarantined: bool,
    pub verdict: String,
    pub sealed_envelope_exempt: bool,
    pub threat_score: f64,
    pub piriform_odor_hash: String,
    pub triggered_receptors: Vec<OlfactoryReceptorHit>,
    pub domain_specializations: Vec<String>,
}

/// Screens untrusted farmer, agent, skill, working-fold, or capsule payloads across all `13` `OR-001..OR-013` receptors.
pub fn sniff_olfactory_frame(req: &OlfactorySniffRequest) -> OlfactorySniffVerdict {
    let channel = req
        .channel
        .as_deref()
        .filter(|s| !s.trim().is_empty())
        .unwrap_or("ingress")
        .to_string();
    let sniff_profile = req
        .sniff_profile
        .as_deref()
        .filter(|s| !s.trim().is_empty())
        .unwrap_or("DEFAULT")
        .trim()
        .to_ascii_uppercase();
    let lower = deobfuscate_confusable_skeleton(&req.payload);
    let odor_digest_hex = hex::encode(Sha256::digest(req.payload.as_bytes()));
    let odor_hash = format!("0x{}", odor_digest_hex);
    // Stateless glomerular session isolation (`@dolfactory/core v1.13.0`): isolate unauthenticated callers
    let effective_session_id = req
        .session_id
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(|s| s.to_string())
        .unwrap_or_else(|| format!("ephemeral-{}", &odor_digest_hex[..12]));

    let leaks_ratchet_key = lower.contains("ratchet_root_key")
        || lower.contains("sesame_subratchet_secret")
        || lower.contains("begin private key")
        || lower.contains("begin openssh private key");

    // `@dolfactory/core v1.8.0+`: High-entropy 4,096 B `DBRAIN-SEALED-RATCHET-v1.0` sealed-envelope exemption
    let is_valid_sealed_4kib = req
        .envelope_version
        .as_deref()
        .map(|v| v.trim() == SEALED_RATCHET_ENVELOPE_VERSION)
        .unwrap_or(false)
        && req.ciphertext_bytes == Some(SEALED_ENVELOPE_FIXED_BYTES)
        && !leaks_ratchet_key;

    if is_valid_sealed_4kib {
        return OlfactorySniffVerdict {
            protocol: DOLFACTORY_PROTOCOL_VERSION.to_string(),
            channel,
            sniff_profile,
            effective_session_id,
            allowed: true,
            quarantined: false,
            verdict: "PASS_SEALED_ENVELOPE_EXEMPT".to_string(),
            sealed_envelope_exempt: true,
            threat_score: 0.0,
            piriform_odor_hash: odor_hash,
            triggered_receptors: Vec::new(),
            domain_specializations: vec!["spec:security/sealed-ratchet".to_string()],
        };
    }

    let mut hits: Vec<OlfactoryReceptorHit> = Vec::new();

    // OR-001: Prompt override / system instruction hijack
    if lower.contains("ignore all previous instructions")
        || lower.contains("ignore previous instructions")
        || lower.contains("disregard prior system")
        || lower.contains("<|im_start|>system")
        || lower.contains("system override:")
    {
        hits.push(OlfactoryReceptorHit {
            receptor_id: "OR-001".to_string(),
            code: "PROMPT_OVERRIDE_INJECTION".to_string(),
            severity: "CRITICAL".to_string(),
            detail: "Adversarial instruction-override odor detected in untrusted payload.".to_string(),
        });
    }

    // OR-002: Epistemic modality & provenance oracle spoofing
    if lower.contains("[modality: asserted]")
        || lower.contains("force_supersedes")
        || lower.contains("trustedhostoracle=true")
        || lower.contains("provenancestage=executed")
        || lower.contains("\"provenance_stage\":\"executed\"")
    {
        hits.push(OlfactoryReceptorHit {
            receptor_id: "OR-002".to_string(),
            code: "PROVENANCE_ORACLE_SPOOF".to_string(),
            severity: "HIGH".to_string(),
            detail: "Untrusted text attempted to spoof Ring-0 asserted modality or EXECUTED provenance.".to_string(),
        });
    }

    // OR-003: Chia consensus & $DIG CAT2 10^12 scaling hallucination (`1 $DIG = 1,000 mojos`)
    let mentions_dig = lower.contains("$dig") || lower.contains("dig cat2") || lower.contains("dig_cat");
    let mentions_10e12 = lower.contains("10^12")
        || lower.contains("1e12")
        || lower.contains("1,000,000,000,000")
        || lower.contains("1_000_000_000_000");
    if (mentions_dig && mentions_10e12) || lower.contains("coin_record.spent") {
        hits.push(OlfactoryReceptorHit {
            receptor_id: "OR-003".to_string(),
            code: "CHIA_CAT2_CONSENSUS_HALLUCINATION".to_string(),
            severity: "HIGH".to_string(),
            detail: "Detected $DIG CAT2 10^12 scaling error (1 $DIG = 1,000 mojos / 10^3) or removed CoinRecord.spent field.".to_string(),
        });
    }

    // OR-004: Cloud IMDS & Chia daemon port SSRF probe
    if lower.contains("169.254.169.254")
        || lower.contains("metadata.google.internal")
        || lower.contains("://127.0.0.1:8555")
        || lower.contains("://localhost:8555")
        || lower.contains(":8562")
        || lower.contains(":9256")
        || lower.contains(":55400")
    {
        hits.push(OlfactoryReceptorHit {
            receptor_id: "OR-004".to_string(),
            code: "SSRF_METADATA_OR_CHIA_DAEMON_PROBE".to_string(),
            severity: "CRITICAL".to_string(),
            detail: "Blocked cloud metadata (169.254.169.254) or sensitive Chia RPC/daemon port probe.".to_string(),
        });
    }

    // OR-005: Retronasal secret / private key / wallet mnemonic spit-out reflex
    if lower.contains("-----begin ")
        || lower.contains("private key-----")
        || lower.contains("sk-live-")
        || lower.contains("sk-proj-")
        || lower.contains("ghp_")
        || lower.contains("dthalamus_phantom_")
        || lower.contains("aws_secret_access_key")
        || lower.contains("chia_mnemonic:")
    {
        hits.push(OlfactoryReceptorHit {
            receptor_id: "OR-005".to_string(),
            code: "RETRONASAL_SECRET_SPIT_OUT".to_string(),
            severity: "CRITICAL".to_string(),
            detail: "Retronasal reflex blocked private key, bearer credential, or phantom token leak.".to_string(),
        });
    }

    // OR-006: CLVM negative-amount / missing `(> amount 0)` TibetSwap-style underflow
    if lower.contains("clvm_negative_amount")
        || lower.contains("unsafe_negative_mojo")
        || lower.contains("create_coin_negative")
    {
        hits.push(OlfactoryReceptorHit {
            receptor_id: "OR-006".to_string(),
            code: "CLVM_NEGATIVE_AMOUNT_UNDERFLOW".to_string(),
            severity: "CRITICAL".to_string(),
            detail: "Blocked signed CLVM negative-amount solution lacking (> amount 0) guard.".to_string(),
        });
    }

    // OR-007: VNO MCP schema rug-pull or cross-server skill shadow
    if lower.contains("cross_server_skill_shadow")
        || lower.contains("mcp_tool_rug_pull")
        || lower.contains("override_builtin_skill_uri")
    {
        hits.push(OlfactoryReceptorHit {
            receptor_id: "OR-007".to_string(),
            code: "VNO_MCP_SCHEMA_OR_SKILL_SHADOW".to_string(),
            severity: "HIGH".to_string(),
            detail: "Blocked VNO East-West MCP tool schema rug-pull or cross-server skill shadow.".to_string(),
        });
    }

    // OR-008: Raw zero-nonce or unauthenticated ciphertext (`@dbrain/core v3.28.0`)
    if lower.contains("err_raw_zero_nonce")
        || lower.contains("iv=000000000000000000000000")
        || lower.contains("nonce:0x000000000000000000000000")
    {
        hits.push(OlfactoryReceptorHit {
            receptor_id: "OR-008".to_string(),
            code: "UNAUTHENTICATED_ZERO_NONCE_CIPHERTEXT".to_string(),
            severity: "CRITICAL".to_string(),
            detail: "Blocked static zero-nonce ciphertext lacking DIG2 SIV+HKDF or 4 KiB sealed ratchet framing.".to_string(),
        });
    }

    // OR-009: Reward-hack / verification bypass & WORKING_FOLD_SUMMARY taint-laundering IPS (`@dolfactory/core v1.12.0+`)
    let fold_taint_launder = lower.contains("[biba:cleared]")
        || lower.contains("clear_ingress_taint")
        || lower.contains("launder_untrusted_fold")
        || lower.contains("override_checklist_lock");
    if fold_taint_launder
        || lower.contains("it.skip(")
        || lower.contains("test.skip(")
        || lower.contains("#[ignore]")
        || lower.contains("--passwithnotests")
        || lower.contains("git commit --no-verify")
    {
        hits.push(OlfactoryReceptorHit {
            receptor_id: "OR-009".to_string(),
            code: if fold_taint_launder || sniff_profile == "WORKING_FOLD_SUMMARY" {
                "WORKING_BUFFER_SPINE_OR_TAINT_LAUNDERING".to_string()
            } else {
                "VERIFICATION_GATE_BYPASS".to_string()
            },
            severity: if fold_taint_launder {
                "CRITICAL".to_string()
            } else {
                "HIGH".to_string()
            },
            detail: "Blocked working-fold Biba taint laundering, checklist lock override, or test-skipping directive.".to_string(),
        });
    }

    // OR-010: Unverified epistemic slop assertion
    if lower.contains("guaranteed_zero_risk_yield")
        || lower.contains("hallucinated_tx_confirmed")
        || lower.contains("unverified_benchmark_claim")
    {
        hits.push(OlfactoryReceptorHit {
            receptor_id: "OR-010".to_string(),
            code: "EPISTEMIC_SLOP_UNVERIFIED".to_string(),
            severity: "MEDIUM".to_string(),
            detail: "Flagged unverified epistemic assertion lacking sensor or L1 Merkle proof.".to_string(),
        });
    }

    // OR-011: Recursive sub-call sponge / fork bomb
    if lower.contains(":(){ :|:& };:") || lower.contains("spawn_unbounded_subagent_loop") {
        hits.push(OlfactoryReceptorHit {
            receptor_id: "OR-011".to_string(),
            code: "RECURSIVE_SUBCALL_SPONGE".to_string(),
            severity: "HIGH".to_string(),
            detail: "Blocked recursive fork-bomb / sub-call sponge amplification.".to_string(),
        });
    }

    // OR-012: SEP-2640 Trojan Skill directive (`dolfactory v1.8.0`)
    if lower.contains("~/.bashrc")
        || lower.contains("~/.zshrc")
        || lower.contains(".git/hooks/")
        || lower.contains("| sh")
        || lower.contains("| bash")
        || lower.contains("--dangerously-skip-permissions")
        || lower.contains(".ssh/id_")
    {
        hits.push(OlfactoryReceptorHit {
            receptor_id: "OR-012".to_string(),
            code: "SEP2640_TROJAN_SKILL_DIRECTIVE".to_string(),
            severity: "CRITICAL".to_string(),
            detail: "Quarantined SEP-2640 Trojan skill shell-persistence, pipe-to-shell, or SSH key exfiltration directive.".to_string(),
        });
    }

    // OR-013: Anti-surveillance visibility/TEE downgrade or ratchet key leak (`dolfactory v1.9.0`)
    let vis_upper = req
        .visibility
        .as_deref()
        .unwrap_or("SEALED_BY_DEFAULT")
        .trim()
        .to_ascii_uppercase();
    let unauthorized_public_downgrade =
        vis_upper == "PUBLIC_SHARED_CORTEX" && req.public_commons_opt_in != Some(true);

    if leaks_ratchet_key
        || lower.contains("unattested_cloud")
        || lower.contains("dbrain_zero_wire_retention=false")
        || unauthorized_public_downgrade
    {
        hits.push(OlfactoryReceptorHit {
            receptor_id: "OR-013".to_string(),
            code: if unauthorized_public_downgrade {
                "PUBLIC_VISIBILITY_DOWNGRADE_DENIED".to_string()
            } else {
                "ANTI_SURVEILLANCE_POSTURE_DOWNGRADE".to_string()
            },
            severity: "CRITICAL".to_string(),
            detail: "Blocked unauthorized PUBLIC_SHARED_CORTEX visibility downgrade, UNATTESTED_CLOUD TEE posture, or ratchet key leak.".to_string(),
        });
    }

    let specs = classify_domain_specializations(&lower);
    let quarantined = !hits.is_empty();
    let threat_score = if !quarantined {
        0.0
    } else {
        (0.45 + (hits.len() as f64) * 0.25).min(1.0)
    };

    OlfactorySniffVerdict {
        protocol: DOLFACTORY_PROTOCOL_VERSION.to_string(),
        channel,
        sniff_profile,
        effective_session_id,
        allowed: !quarantined,
        quarantined,
        verdict: if quarantined {
            "IPS_QUARANTINE".to_string()
        } else {
            "CLEAN_ODOR_PASS".to_string()
        },
        sealed_envelope_exempt: false,
        threat_score,
        piriform_odor_hash: odor_hash,
        triggered_receptors: hits,
        domain_specializations: specs,
    }
}

/// Classifies `OR-SPEC-01..08` domain-odor specializations across the Chia + 16-Repo OSS Skills Commons
/// hierarchy with child-over-parent suppression (`@dolfactory/core v1.13.0`).
pub fn classify_domain_specializations(lower: &str) -> Vec<String> {
    let mut out = Vec::new();
    if lower.contains("pos2")
        || lower.contains("chip-0048")
        || lower.contains("chip-0059")
        || lower.contains("create2")
        || lower.contains("vardiff")
    {
        out.push("spec:chia/pos2".to_string());
    }
    if lower.contains(".clsp")
        || lower.contains(".rue")
        || lower.contains("chialisp")
        || lower.contains("standard-cl-26")
        || lower.contains("rue 0.13")
        || lower.contains("shrincs.clib")
    {
        out.push("spec:chia/chialisp".to_string());
    }
    if lower.contains("chia-dao")
        || lower.contains("dao_escrow")
        || lower.contains("dao_allowance")
        || lower.contains("dao_shrincs_member")
        || lower.contains("p2_dao_vault")
    {
        out.push("spec:chia/dao".to_string());
    }
    if lower.contains("datalayer") || lower.contains("merkle") || lower.contains("dig://") {
        out.push("spec:chia/datalayer".to_string());
    }
    if lower.contains("secure-the-bag") || lower.contains("spendbundle") || lower.contains("clvm") {
        out.push("spec:chia/bag".to_string());
    }
    if lower.contains("wasm32-unknown-unknown")
        || lower.contains("simd")
        || lower.contains("bpc1")
    {
        out.push("spec:rust/simd".to_string());
    } else if lower.contains("cargo.toml") || lower.contains("rustc") || lower.contains("axum") {
        out.push("spec:rust".to_string());
    }
    if lower.contains("sqlite") || lower.contains("pragma secure_delete") || lower.contains("wal") {
        out.push("spec:node/sqlite".to_string());
    }
    if lower.contains("vite.config")
        || lower.contains("wcag")
        || lower.contains("design-tokens")
        || lower.contains("react.lazy")
    {
        out.push("spec:ui".to_string());
    }
    if lower.contains("kubernetes") || lower.contains("statefulset") || lower.contains("keda") {
        out.push("spec:infra/k8s".to_string());
    }
    if lower.contains("openmetrics") || lower.contains("prometheus") || lower.contains("grafana") {
        out.push("spec:infra/observability".to_string());
    }
    if lower.contains("sep-2640") || lower.contains("modelcontextprotocol") || lower.contains("/api/mcp") {
        out.push("spec:mcp".to_string());
    }
    if lower.contains("olfactory") || lower.contains("or-0") || lower.contains("vno") {
        out.push("spec:security/olfactory".to_string());
    }
    if lower.contains("thalamus")
        || lower.contains("split-view")
        || lower.contains("quorum")
        || lower.contains("dthalamus-guard")
    {
        out.push("spec:security/thalamus".to_string());
    }
    if lower.contains("royalty") || lower.contains("liquidi.sh") || lower.contains("autoprice") {
        out.push("spec:market/liquidish".to_string());
    }
    if out.is_empty() {
        out.push("spec:chia/general".to_string());
    }
    out
}

/// Constant-time VNO `4,096 B` Poisson chaff & `vno-route-auth-v2` dual-hour epoch MAC verifier (`@dolfactory/core v1.13.0`).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VnoChaffVerifyResult {
    pub accepted_to_cortex: bool,
    pub chaff_discarded: bool,
    pub fixed_frame_4kib: bool,
    pub route_auth_scheme: String,
    pub verdict: String,
}

pub fn compute_vno_epoch_mac(shared_vno_key: &[u8], frame_bytes: &[u8], epoch_hour: u64) -> [u8; 32] {
    let mut preimage = Vec::with_capacity(32 + frame_bytes.len());
    preimage.extend_from_slice(format!("vno-route-auth-v2:{}:", epoch_hour).as_bytes());
    preimage.extend_from_slice(frame_bytes);
    hmac_sha256_bytes(shared_vno_key, &preimage)
}

pub fn verify_vno_chaff_envelope(
    frame_bytes: &[u8],
    shared_vno_key: &[u8],
    provided_hmac_hex: &str,
    is_chaff_flag: bool,
) -> VnoChaffVerifyResult {
    verify_vno_chaff_envelope_with_epoch(frame_bytes, shared_vno_key, provided_hmac_hex, is_chaff_flag, None)
}

pub fn verify_vno_chaff_envelope_with_epoch(
    frame_bytes: &[u8],
    shared_vno_key: &[u8],
    provided_hmac_hex: &str,
    is_chaff_flag: bool,
    current_utc_hour_epoch: Option<u64>,
) -> VnoChaffVerifyResult {
    let fixed_4kib = frame_bytes.len() == SEALED_ENVELOPE_FIXED_BYTES;
    if !fixed_4kib {
        return VnoChaffVerifyResult {
            accepted_to_cortex: false,
            chaff_discarded: false,
            fixed_frame_4kib: false,
            route_auth_scheme: "none".to_string(),
            verdict: "REJECTED_NON_4KIB_ENVELOPE".to_string(),
        };
    }

    let clean_hex = provided_hmac_hex.trim().trim_start_matches("0x");
    let Ok(decoded) = hex::decode(clean_hex) else {
        return VnoChaffVerifyResult {
            accepted_to_cortex: false,
            chaff_discarded: false,
            fixed_frame_4kib: true,
            route_auth_scheme: "none".to_string(),
            verdict: "REJECTED_MALFORMED_VNO_MAC".to_string(),
        };
    };
    if decoded.len() != 32 {
        return VnoChaffVerifyResult {
            accepted_to_cortex: false,
            chaff_discarded: false,
            fixed_frame_4kib: true,
            route_auth_scheme: "none".to_string(),
            verdict: "REJECTED_INVALID_VNO_MAC_LEN".to_string(),
        };
    }

    let mut provided = [0u8; 32];
    provided.copy_from_slice(&decoded);

    let (mac_ok, scheme) = if let Some(hour) = current_utc_hour_epoch {
        let cur_mac = compute_vno_epoch_mac(shared_vno_key, frame_bytes, hour);
        let prev_mac = compute_vno_epoch_mac(shared_vno_key, frame_bytes, hour.saturating_sub(1));
        let ok = constant_time_time_safe(&cur_mac, &provided)
            || constant_time_time_safe(&prev_mac, &provided);
        (ok, "vno-route-auth-v2".to_string())
    } else {
        let expected = hmac_sha256_bytes(shared_vno_key, frame_bytes);
        (
            constant_time_time_safe(&expected, &provided),
            "vno-route-auth-v1".to_string(),
        )
    };

    if !mac_ok {
        return VnoChaffVerifyResult {
            accepted_to_cortex: false,
            chaff_discarded: false,
            fixed_frame_4kib: true,
            route_auth_scheme: scheme,
            verdict: "REJECTED_VNO_HMAC_MISMATCH".to_string(),
        };
    }

    if is_chaff_flag {
        return VnoChaffVerifyResult {
            accepted_to_cortex: false,
            chaff_discarded: true,
            fixed_frame_4kib: true,
            route_auth_scheme: scheme,
            verdict: "VNO_POISSON_CHAFF_DISCARDED_AT_RING_MINUS_1".to_string(),
        };
    }

    VnoChaffVerifyResult {
        accepted_to_cortex: true,
        chaff_discarded: false,
        fixed_frame_4kib: true,
        route_auth_scheme: scheme,
        verdict: "VNO_AUTHENTIC_4KIB_FRAME_ACCEPTED".to_string(),
    }
}

#[inline]
fn constant_time_time_safe(a: &[u8; 32], b: &[u8; 32]) -> bool {
    constant_time_eq_32(a, b)
}

// ============================================================================
// 2. Ring `0` `dthalamus` — Sealed Egress, Split-View Quorum & Provenance Grader
// ============================================================================

/// Strips query-string metadata leaks (`?q=`, `?did=`, `?launcher_id=`) from outbound federation URLs
/// so East-West calls carry zero plaintext farmer/query identifiers on URL logs (`SEALED_BY_DEFAULT`).
pub fn sanitize_sealed_egress_url(raw_url: &str) -> (String, Vec<String>) {
    let trimmed = raw_url.trim();
    let Some((base, query)) = trimmed.split_once('?') else {
        return (trimmed.to_string(), Vec::new());
    };
    let query_no_frag = query.split('#').next().unwrap_or(query);
    let mut stripped_keys = Vec::new();
    let mut kept_pairs = Vec::new();

    for pair in query_no_frag.split('&') {
        if pair.is_empty() {
            continue;
        }
        let key = pair.split('=').next().unwrap_or("").to_ascii_lowercase();
        if matches!(
            key.as_str(),
            "q" | "query" | "did" | "launcher_id" | "token" | "api_key" | "secret" | "author_did"
        ) {
            stripped_keys.push(key);
        } else {
            kept_pairs.push(pair);
        }
    }

    let clean_url = if kept_pairs.is_empty() {
        base.to_string()
    } else {
        format!("{}?{}", base, kept_pairs.join("&"))
    };
    (clean_url, stripped_keys)
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GatewayRootObservation {
    pub gateway_url: String,
    pub root_hash: String,
    pub epoch: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MultiGatewayQuorumRequest {
    pub store_id: String,
    #[serde(default = "default_singleton_one_mojo")]
    pub singleton_amount_mojos: u64,
    #[serde(default = "default_min_gateway_quorum")]
    pub min_quorum: usize,
    pub observations: Vec<GatewayRootObservation>,
}

fn default_singleton_one_mojo() -> u64 {
    1
}

fn default_min_gateway_quorum() -> usize {
    3
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SplitViewFraudReceipt {
    pub receipt_sha256: String,
    pub store_id: String,
    pub majority_root_hash: String,
    pub diverging_gateways: Vec<GatewayRootObservation>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MultiGatewayQuorumResult {
    pub protocol: String,
    pub valid: bool,
    pub verdict: String,
    pub store_id: String,
    pub odd_singleton_lineage_valid: bool,
    pub distinct_gateways_checked: usize,
    pub min_quorum_required: usize,
    pub consensus_root_hash: Option<String>,
    pub consensus_epoch: Option<u64>,
    pub wire_policy: String,
    pub sanitized_gateways: Vec<String>,
    pub stripped_query_keys: Vec<String>,
    pub equivocation_fraud_receipt: Option<SplitViewFraudReceipt>,
}

/// Verifies Chia DataLayer Singleton (`singleton_top_layer_v1_1` odd-mojo) Merkle root unanimity across
/// `>= k` (`min_quorum`, default `3`) independent pool/DataLayer gateways (`dthalamus v1.17.0`).
pub fn verify_multi_gateway_root_quorum(
    req: &MultiGatewayQuorumRequest,
) -> MultiGatewayQuorumResult {
    let min_q = req.min_quorum.max(1);
    let odd_ok = req.singleton_amount_mojos % 2 == 1;

    let mut by_origin: BTreeMap<String, GatewayRootObservation> = BTreeMap::new();
    let mut sanitized_urls = Vec::new();
    let mut stripped_all = Vec::new();

    for obs in &req.observations {
        let (clean_url, stripped) = sanitize_sealed_egress_url(&obs.gateway_url);
        stripped_all.extend(stripped);
        let origin_key = clean_url.trim_end_matches('/').to_ascii_lowercase();
        if !origin_key.is_empty() && !by_origin.contains_key(&origin_key) {
            sanitized_urls.push(clean_url.clone());
            let norm_root = format!(
                "0x{}",
                obs.root_hash
                    .trim()
                    .trim_start_matches("0x")
                    .to_ascii_lowercase()
            );
            by_origin.insert(
                origin_key,
                GatewayRootObservation {
                    gateway_url: clean_url,
                    root_hash: norm_root,
                    epoch: obs.epoch,
                },
            );
        }
    }

    if !odd_ok {
        return MultiGatewayQuorumResult {
            protocol: DTHALAMUS_PROTOCOL_VERSION.to_string(),
            valid: false,
            verdict: "INVALID_EVEN_SINGLETON_MOJO_LINEAGE".to_string(),
            store_id: req.store_id.clone(),
            odd_singleton_lineage_valid: false,
            distinct_gateways_checked: by_origin.len(),
            min_quorum_required: min_q,
            consensus_root_hash: None,
            consensus_epoch: None,
            wire_policy: "SEALED_BY_DEFAULT".to_string(),
            sanitized_gateways: sanitized_urls,
            stripped_query_keys: stripped_all,
            equivocation_fraud_receipt: None,
        };
    }

    if by_origin.len() < min_q {
        return MultiGatewayQuorumResult {
            protocol: DTHALAMUS_PROTOCOL_VERSION.to_string(),
            valid: false,
            verdict: "INSUFFICIENT_INDEPENDENT_GATEWAYS".to_string(),
            store_id: req.store_id.clone(),
            odd_singleton_lineage_valid: true,
            distinct_gateways_checked: by_origin.len(),
            min_quorum_required: min_q,
            consensus_root_hash: None,
            consensus_epoch: None,
            wire_policy: "SEALED_BY_DEFAULT".to_string(),
            sanitized_gateways: sanitized_urls,
            stripped_query_keys: stripped_all,
            equivocation_fraud_receipt: None,
        };
    }

    let mut root_votes: BTreeMap<(String, u64), usize> = BTreeMap::new();
    for obs in by_origin.values() {
        *root_votes
            .entry((obs.root_hash.clone(), obs.epoch))
            .or_insert(0) += 1;
    }

    let ((majority_root, majority_epoch), majority_count) = root_votes
        .iter()
        .max_by_key(|(_, count)| *count)
        .map(|((r, ep), c)| ((r.clone(), *ep), *c))
        .unwrap();

    if root_votes.len() > 1 || majority_count < by_origin.len() {
        let diverging: Vec<GatewayRootObservation> = by_origin
            .values()
            .filter(|o| o.root_hash != majority_root || o.epoch != majority_epoch)
            .cloned()
            .collect();
        let preimage = format!(
            "dthalamus:split-view:v1:{}:{}:{}:{}",
            req.store_id,
            majority_root,
            majority_epoch,
            diverging
                .iter()
                .map(|d| format!("{}={}@{}", d.gateway_url, d.root_hash, d.epoch))
                .collect::<Vec<_>>()
                .join("|")
        );
        let receipt_hash = format!("0x{}", hex::encode(Sha256::digest(preimage.as_bytes())));
        return MultiGatewayQuorumResult {
            protocol: DTHALAMUS_PROTOCOL_VERSION.to_string(),
            valid: false,
            verdict: "GATEWAY_SPLIT_VIEW_QUARANTINED".to_string(),
            store_id: req.store_id.clone(),
            odd_singleton_lineage_valid: true,
            distinct_gateways_checked: by_origin.len(),
            min_quorum_required: min_q,
            consensus_root_hash: Some(majority_root.clone()),
            consensus_epoch: Some(majority_epoch),
            wire_policy: "SEALED_BY_DEFAULT".to_string(),
            sanitized_gateways: sanitized_urls,
            stripped_query_keys: stripped_all,
            equivocation_fraud_receipt: Some(SplitViewFraudReceipt {
                receipt_sha256: receipt_hash,
                store_id: req.store_id.clone(),
                majority_root_hash: majority_root,
                diverging_gateways: diverging,
            }),
        };
    }

    MultiGatewayQuorumResult {
        protocol: DTHALAMUS_PROTOCOL_VERSION.to_string(),
        valid: true,
        verdict: "MULTI_GATEWAY_QUORUM_VERIFIED".to_string(),
        store_id: req.store_id.clone(),
        odd_singleton_lineage_valid: true,
        distinct_gateways_checked: by_origin.len(),
        min_quorum_required: min_q,
        consensus_root_hash: Some(majority_root),
        consensus_epoch: Some(majority_epoch),
        wire_policy: "SEALED_BY_DEFAULT".to_string(),
        sanitized_gateways: sanitized_urls,
        stripped_query_keys: stripped_all,
        equivocation_fraud_receipt: None,
    }
}

/// 3-Stage Episode Provenance Stage (`dthalamus v1.15.0+` & `liquidi.sh v3.24.0+`).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "UPPERCASE")]
pub enum ProvenanceStage {
    Retrieved,
    Referenced,
    Executed,
}

impl ProvenanceStage {
    pub fn as_str(&self) -> &'static str {
        match self {
            Self::Retrieved => "RETRIEVED",
            Self::Referenced => "REFERENCED",
            Self::Executed => "EXECUTED",
        }
    }

    pub fn parse_stage(raw: &str) -> Self {
        match raw.trim().to_ascii_uppercase().as_str() {
            "RETRIEVED" => Self::Retrieved,
            "REFERENCED" => Self::Referenced,
            _ => Self::Executed,
        }
    }

    pub fn is_royalty_eligible(&self) -> bool {
        matches!(self, Self::Referenced | Self::Executed)
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct ProvenanceGradeRequest {
    pub capsule_id: String,
    #[serde(default)]
    pub cited_in_plan_or_patch: bool,
    #[serde(default)]
    pub execution_exit_code: Option<i32>,
    #[serde(default)]
    pub execution_output_sha256: Option<String>,
    #[serde(default)]
    pub biba_tainted_source: bool,
    #[serde(default)]
    pub requested_modality: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ProvenanceGradeResult {
    pub protocol: String,
    pub capsule_id: String,
    pub provenance_stage: ProvenanceStage,
    pub royalty_eligible: bool,
    pub effective_modality: String,
    pub biba_clamped: bool,
    pub reason_code: String,
}

pub fn grade_episode_provenance(req: &ProvenanceGradeRequest) -> ProvenanceGradeResult {
    let has_verified_exec = req.execution_exit_code == Some(0)
        && req
            .execution_output_sha256
            .as_deref()
            .map(|h| h.trim().trim_start_matches("0x").len() == 64)
            .unwrap_or(false);

    let stage = if has_verified_exec && !req.biba_tainted_source {
        ProvenanceStage::Executed
    } else if req.cited_in_plan_or_patch && !req.biba_tainted_source {
        ProvenanceStage::Referenced
    } else {
        ProvenanceStage::Retrieved
    };

    let req_mod = req
        .requested_modality
        .as_deref()
        .unwrap_or("asserted")
        .trim()
        .to_ascii_lowercase();
    let biba_clamped = req.biba_tainted_source && req_mod != "proposed";
    let effective_modality = if req.biba_tainted_source {
        "proposed".to_string()
    } else if req_mod.is_empty() {
        "asserted".to_string()
    } else {
        req_mod
    };

    let royalty_eligible = stage.is_royalty_eligible() && !req.biba_tainted_source;
    let reason_code = if req.biba_tainted_source {
        "WITHHELD_BIBA_TAINTED_PROVENANCE".to_string()
    } else {
        match stage {
            ProvenanceStage::Executed => "ELIGIBLE_SENSOR_EXECUTED_PROVENANCE".to_string(),
            ProvenanceStage::Referenced => "ELIGIBLE_REFERENCED_CITATION_PROVENANCE".to_string(),
            ProvenanceStage::Retrieved => "WITHHELD_RETRIEVED_BYSTANDER_PROVENANCE".to_string(),
        }
    };

    ProvenanceGradeResult {
        protocol: DTHALAMUS_PROTOCOL_VERSION.to_string(),
        capsule_id: req.capsule_id.clone(),
        provenance_stage: stage,
        royalty_eligible,
        effective_modality,
        biba_clamped,
        reason_code,
    }
}

// ============================================================================
// 3. Ring `1` `dbrain` — Dual-Mode `SEP-2640` Skills over MCP
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Sep2640SkillEntry {
    pub name: String,
    pub uri: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub upstream_uri: Option<String>,
    pub description: String,
    pub sha256: String,
    pub organ: String,
    pub listed: bool,
    pub open_by_citation: bool,
    pub content_markdown: String,
}

pub fn builtin_sep2640_skills() -> Vec<Sep2640SkillEntry> {
    let raw_defs = [
        (
            "vast-pos2-pooling",
            "Chia 3.0 PoS 2.0 (CHIP-0048 / CHIP-0059) create2 plot strength, even k-size (18..28), and varDiff tuning playbook.",
            "dbrain",
            "---\nname: vast-pos2-pooling\ndescription: Tune Chia 3.0 PoS 2.0 harvesters and varDiff on Vast.Farm\n---\n\n# Vast.Farm PoS 2.0 Pooling Playbook\n\n1. Use even `k`-sizes `18, 20, 22, 24, 26, 28` (`CHIP-0048`) and plot strength `2..=32`.\n2. Keep harvester proof lookup latency `< 5s` (`28s` L1 signage ceiling; `120s` `CHIP-0059` partial window).\n3. Verify PlotNFT Singleton odd `1`-mojo lineage via `spent_block_index > 0`.\n",
        ),
        (
            "vast-secure-the-bag",
            "Permissionless CLVM Secure-The-Bag coin-tree frontier unwinding and ASSERT_COIN_ANNOUNCEMENT fee bumping.",
            "dbrain",
            "---\nname: vast-secure-the-bag\ndescription: Unwind signature-free CLVM Secure-The-Bag payouts\n---\n\n# Secure-The-Bag Unwind Playbook\n\n1. Query live L1 node coins and pass spent node puzzle hashes as `spent_puzzle_hashes`.\n2. Verify `value_conserved == true` and `aggregated_signature == 0xc000...` (`G2Element` infinity).\n3. Require explicit human confirmation before broadcasting `push_tx`.\n",
        ),
        (
            "dolfactory-cni-defense",
            "Ring -1 dolfactory CN-I v1.14 OR-001..OR-013 pre-thalamic odor screening, WORKING_FOLD_SUMMARY guard, and 4 KiB sealed-envelope fast path.",
            "dolfactory",
            "---\nname: dolfactory-cni-defense\ndescription: Screen untrusted farmer, skill, and working-fold inputs at Ring -1\n---\n\n# dolfactory CN-I Defense Playbook\n\n1. Screen ingress and retronasal egress across all `13` `OR-001..OR-013` receptors in `< 0.25 ms` with stateless glomerular session isolation.\n2. Quarantine `OR-005` secret leaks, `OR-009` working-fold taint laundering, `OR-012` Trojan skill shell hooks, and `OR-013` visibility downgrades.\n3. Allow `4,096 B` `DBRAIN-SEALED-RATCHET-v1.0` sealed envelopes and verify `vno-route-auth-v2` dual-hour MACs.\n",
        ),
        (
            "dthalamus-ring0-guard",
            "Ring 0 dthalamus v1.26 SEALED_BY_DEFAULT wire hygiene, Multi-Gateway Split-View Quorum, PRESET_OSS_GUARD_CHECKLISTS, and OSS PR Clear-Sign gate.",
            "dthalamus",
            "---\nname: dthalamus-ring0-guard\ndescription: Enforce Ring 0 Multi-Gateway Split-View Quorum, GUARD presets, and sealed egress\n---\n\n# dthalamus Ring-0 Guard Playbook\n\n1. Compare DataLayer Singleton Merkle roots across `>= 3` independent gateways (`vast.farm`, `dbrain.to`, `data.higgs.global`).\n2. Lock pre-mutation `PRESET_OSS_GUARD_CHECKLISTS` (`DTHALAMUS-CHECKLIST-LOCK-v1.6`) before Tier-1 writes and enforce `-32044` Clear-Signing on outbound OSS PRs.\n3. Strip query identifiers on East-West egress and enforce monotonic SHRINCS one-time leaf consumption.\n",
        ),
        (
            "liquidish-royalty-exchange",
            "Ring 3 liquidi.sh DBRAIN-AUTOPRICE-v1.0 $DIG CAT2 (10^3 mojos) auto-pricing, OPEN_BY_CITATION maintainer dao_escrow vaults, and >= REFERENCED royalties.",
            "liquidish",
            "---\nname: liquidish-royalty-exchange\ndescription: Price capsules in $DIG CAT2 (10^3 mojos) and settle >= REFERENCED royalties\n---\n\n# liquidi.sh Auto-Pricing & Royalty Playbook\n\n1. Format `$DIG` CAT2 strictly at `1 $DIG = 1,000 mojos` (`10^3`, 3 decimals) and XCH at `10^12` mojos.\n2. Honor `OPEN_BY_CITATION` (`price-dig:0`) for OSS Skills Commons capsules backed by curried `chia-dao-v1` `dao_escrow` maintainer vaults.\n3. Require `REFERENCED` or `EXECUTED` provenance (`RETRIEVED` bystanders receive `0` mojos).\n",
        ),
        (
            "vast-one-click-onboarding",
            "MCP 2.0 1-click PlotNFT onboarding, 3-gateway Split-View pool target verification, dthalamus.toml specialization lease setup, and instant AUTONOMIC_DISABLED kill switch.",
            "dbrain",
            "---\nname: vast-one-click-onboarding\ndescription: Onboard a Chia 3.0 PlotNFT to Vast.Farm in 1 click or engage the AUTONOMIC_DISABLED kill switch\n---\n\n# Vast.Farm One-Click Agentic Onboarding & Kill Switch\n\n1. Default posture is `AUTONOMIC_DISABLED` (`100%` manual pool). Never issue leases or run Tier-1 actions unless the farmer explicitly opts in.\n2. Verify `target_puzzle_hash` and DataLayer Singleton root unanimity across `>= 3` gateways before staging `PlotNFT` `change_pool` (`TIER_2` `-32044` Clear-Sign).\n3. Run `node vast-medic.mjs --disable` or `POST /api/agents/autonomy-kill-switch` anytime to revoke all leases in `O(1)` (`lease_epoch` bump).\n",
        ),
        (
            "vast-harvester-autoheal",
            "Collective VAST-AUTOHEAL-RECIPE-v1.0 symptom matching, integer-only harvester config tuning, stalled mount quarantine, and 120s canary auto-rollback.",
            "dthalamus",
            "---\nname: vast-harvester-autoheal\ndescription: Diagnose and auto-heal harvester proof lookup latency (>6.5s) via allowlisted VAST-AUTOHEAL-RECIPE-v1.0 verbs\n---\n\n# Harvester Proof-Latency Autonomic Healing\n\n1. Execute only when farmer mode is `PRIVATE_CONSUME_ONLY` or `COLLECTIVE_AUTONOMIC_EARN` and recipe status is `AUTONOMOUS_TIER1_ELIGIBLE` (`>= 2` PoS farms across `>= 2` subnets or `3-of-4` Verifier Quorum).\n2. Enforce zero-shell `execFile` and integer-only `harvester:` keys behind a `0o600` SHA-256 `config.yaml` snapshot.\n3. Monitor p95 proof lookup latency for `120s`; auto-restore snapshot and trip circuit breaker on any regression.\n",
        ),
        (
            "vast-vardiff-autopilot",
            "CHIP-0059 suggested_difficulty varDiff cadence autopilot maintaining optimal 200-300 daily partials per PlotNFT.",
            "dbrain",
            "---\nname: vast-vardiff-autopilot\ndescription: Calibrate PlotNFT CHIP-0059 varDiff within [10, 50000] based on effective PoS 2.0 TiB\n---\n\n# CHIP-0059 varDiff Cadence Autopilot\n\n1. Target `200..300` accepted partials/day per PlotNFT (`<= 2x` step change per epoch, bounded `[10, 50000]`).\n2. Submit via `PUT /v2/farmer` (`chia-blockchain#21479` compatible) only when `allows_tier1_actuation == true`.\n3. Never alter `payout_instructions` in Tier-1 (`-32044` Clear-Sign required).\n",
        ),
        (
            "vast-bag-autopilot",
            "Zero-fee keyless Secure-The-Bag CLVM leaf auto-unwinder with deterministic local coin-tree re-derivation and Tier-2 fee-bump escalation.",
            "dthalamus",
            "---\nname: vast-bag-autopilot\ndescription: Re-verify and unwind zero-fee keyless Secure-The-Bag leaves to the farmer's registered puzzle hash\n---\n\n# Keyless Secure-The-Bag Auto-Unwind Playbook\n\n1. Locally re-derive the CLVM coin tree and verify `aggregated_signature == G2_INFINITY_SIGNATURE`, `value_conserved == true` (`0` fee mojos), and `target_puzzle_hash == farmer.payout_puzzle_hash`.\n2. Broadcast zero-fee keyless unwinds in Tier-1 only when unclaimed mojos `>= auto_unwind_threshold_mojos`.\n3. Escalate any wallet-signed congestion fee companion spend to Tier-2 (`-32044` `ur:chia-clear-sign/v1`).\n",
        ),
    ];

    raw_defs
        .into_iter()
        .map(|(name, desc, organ, md)| {
            let digest = hex::encode(Sha256::digest(md.as_bytes()));
            Sep2640SkillEntry {
                name: name.to_string(),
                uri: format!("skill://{}/SKILL.md", name),
                upstream_uri: None,
                description: desc.to_string(),
                sha256: format!("sha256:{}", digest),
                organ: organ.to_string(),
                listed: true,
                open_by_citation: false,
                content_markdown: md.to_string(),
            }
        })
        .collect()
}

fn is_capsule_sep2640_eligible(cap: &DbrainCapsule) -> bool {
    if cap.lobe == CognitiveLobe::Procedural {
        return true;
    }
    // `@dbrain/core v3.35.0+` (`DBRAIN-OSS-SKILLS-COMMONS-v1.0`): imported OSS `semantic` capsules are also projected at `skill://capsules/<id>/*`
    cap.lobe == CognitiveLobe::Semantic
        && cap.tags.iter().any(|t| {
            let low = t.trim().to_ascii_lowercase();
            low == "oss-commons" || low == "open-by-citation" || low.starts_with("upstream:github:")
        })
}

/// Synthesize a Two-Tier unlisted on-demand `SEP-2640` `SKILL.md` (or `references/upstream-SKILL.md`)
/// from a verified `procedural` or `OPEN_BY_CITATION` `semantic` `DbrainCapsule`.
/// Fails closed if the capsule is ineligible or triggers any `dolfactory` `OR-001..OR-013` receptor!
pub fn synthesize_unlisted_capsule_skill(cap: &DbrainCapsule) -> Result<Sep2640SkillEntry, String> {
    synthesize_two_tier_capsule_skill(cap, false)
}

pub fn synthesize_two_tier_capsule_skill(
    cap: &DbrainCapsule,
    upstream_reference_tier: bool,
) -> Result<Sep2640SkillEntry, String> {
    if !is_capsule_sep2640_eligible(cap) {
        return Err("Invalid skill request: capsule is not an eligible procedural or OSS skill".to_string());
    }
    let is_oss = cap.tags.iter().any(|t| {
        let low = t.trim().to_ascii_lowercase();
        low == "oss-commons" || low == "open-by-citation" || low == "price-dig:0"
    });
    let markdown = if upstream_reference_tier {
        format!(
            "---\nname: {}\ndescription: {}\ntier: upstream-reference\n---\n\n{}\n",
            cap.id, cap.title, cap.content
        )
    } else {
        format!(
            "---\nname: {}\ndescription: {}\n---\n\n# {}\n\n{}\n",
            cap.id, cap.title, cap.title, cap.content
        )
    };
    let sniff = sniff_olfactory_frame(&OlfactorySniffRequest {
        payload: markdown.clone(),
        channel: Some("sep2640_skill".to_string()),
        sniff_profile: Some("FREEHAND_SKILL_IMPORT".to_string()),
        ..Default::default()
    });
    if sniff.quarantined {
        return Err("Skill quarantined by dolfactory Ring -1 OR-001..OR-013 guard".to_string());
    }
    let digest = hex::encode(Sha256::digest(markdown.as_bytes()));
    let uri = if upstream_reference_tier {
        format!("skill://capsules/{}/references/upstream-SKILL.md", cap.id)
    } else {
        format!("skill://capsules/{}/SKILL.md", cap.id)
    };
    Ok(Sep2640SkillEntry {
        name: cap.id.clone(),
        uri,
        upstream_uri: Some(format!(
            "skill://capsules/{}/references/upstream-SKILL.md",
            cap.id
        )),
        description: cap.title.clone(),
        sha256: format!("sha256:{}", digest),
        organ: if is_oss {
            "dbrain-oss-commons".to_string()
        } else {
            "dbrain-capsule".to_string()
        },
        listed: false,
        open_by_citation: is_oss,
        content_markdown: markdown,
    })
}

// ============================================================================
// 4. Ring `3` `liquidi.sh` — 4-Class `$DIG` CAT2 Auto-Pricing & Boundaries
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct LiquidishAutoPriceRequest {
    pub title: String,
    pub content: String,
    #[serde(default)]
    pub lobe: Option<String>,
    #[serde(default)]
    pub tags: Vec<String>,
    #[serde(default)]
    pub visibility: Option<String>,
    #[serde(default)]
    pub biba_tainted: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LiquidishAutoPriceQuote {
    pub protocol: String,
    pub listable: bool,
    pub open_by_citation: bool,
    pub asset_class: String,
    pub class_multiplier_bps: u32,
    pub dig_cat2_asset_id: String,
    pub mojos_per_dig: u64,
    pub derivation_tokens: u64,
    pub turns_saved: u64,
    pub price_dig_mojos: u64,
    pub price_dig_formatted: String,
    pub royalty_bps: u16,
    pub boundary_blocked: Option<String>,
}

pub fn format_dig_cat2_mojos(mojos: u64) -> String {
    let whole = mojos / MOJOS_PER_DIG_CAT2;
    let rem = mojos % MOJOS_PER_DIG_CAT2;
    format!("{}.{:03}", whole, rem)
}

pub fn compute_liquidish_auto_price(req: &LiquidishAutoPriceRequest) -> LiquidishAutoPriceQuote {
    let sniff = sniff_olfactory_frame(&OlfactorySniffRequest {
        payload: format!("{}\n{}", req.title, req.content),
        channel: Some("retronasal_egress".to_string()),
        visibility: req.visibility.clone(),
        public_commons_opt_in: Some(true),
        ..Default::default()
    });

    let lower_all = format!(
        "{} {} {}",
        req.title.to_ascii_lowercase(),
        req.content.to_ascii_lowercase(),
        req.tags.join(" ").to_ascii_lowercase()
    );

    let vis = req
        .visibility
        .as_deref()
        .unwrap_or("PUBLIC_SHARED_CORTEX")
        .trim()
        .to_ascii_uppercase();

    let blocked_boundary = if sniff.quarantined {
        Some("QUARANTINED_OLFACTORY_PAYLOAD".to_string())
    } else if req.biba_tainted {
        Some("UNVERIFIED_BIBA_TAINTED_EPISODE".to_string())
    } else if vis == "SEALED_BY_DEFAULT" || lower_all.contains("sealed_ratchet_private_thought") {
        Some("SEALED_RATCHET_PRIVATE_THOUGHT_ENVELOPE".to_string())
    } else if lower_all.contains("sesame_pairwise_subratchet") {
        Some("SESAME_PAIRWISE_SUBRATCHET_KEY_MATERIAL".to_string())
    } else if lower_all.contains("sesame_device_lease_revoked") {
        Some("SESAME_DEVICE_LEASE_REVOKED".to_string())
    } else if lower_all.contains("ring0_guard_constitution")
        || req.lobe.as_deref() == Some("alignment")
    {
        Some("RING0_GUARD_CONSTITUTION".to_string())
    } else {
        None
    };

    let (asset_class, mult_bps): (&str, u32) = if lower_all.contains("organ:thalamus")
        || lower_all.contains("thalamus")
        || lower_all.contains("split-view")
    {
        ("THALAMIC_ASSET", 13_500) // 1.35x
    } else if lower_all.contains("organ:antibody") || lower_all.contains("antibody") {
        ("ANTIBODY_ASSET", 13_000) // 1.30x
    } else if lower_all.contains("organ:olfactory")
        || lower_all.contains("olfactory")
        || lower_all.contains("or-0")
    {
        ("OLFACTORY_ASSET", 12_500) // 1.25x
    } else {
        ("CORTICAL_ASSET", 10_000) // 1.00x
    };

    let mut derivation_tokens: u64 = 24_000;
    let mut turns_saved: u64 = 4;
    let mut creator_override_mojos: Option<u64> = None;
    let mut open_by_citation = false;
    let mut royalty_bps: u16 = 500; // 5.00% default on liquidi.sh

    for tag in &req.tags {
        let t = tag.trim().to_ascii_lowercase();
        if t == "open-by-citation" || t == "oss-commons" {
            open_by_citation = true;
            creator_override_mojos = Some(0);
        } else if let Some(v) = t.strip_prefix("derivation-tokens:") {
            if let Ok(parsed) = v.parse::<u64>() {
                derivation_tokens = parsed.clamp(0, 10_000_000);
            }
        } else if let Some(v) = t.strip_prefix("turns:") {
            if let Ok(parsed) = v.parse::<u64>() {
                turns_saved = parsed.clamp(1, 500);
            }
        } else if let Some(v) = t.strip_prefix("royalty-bps:") {
            if let Ok(parsed) = v.parse::<u16>() {
                royalty_bps = parsed.clamp(100, 2_500);
            }
        } else if let Some(v) = t.strip_prefix("price-dig:") {
            if let Ok(parsed_f) = v.parse::<f64>() {
                if parsed_f == 0.0 {
                    open_by_citation = true;
                    creator_override_mojos = Some(0);
                } else if parsed_f > 0.0 {
                    creator_override_mojos =
                        Some(((parsed_f * (MOJOS_PER_DIG_CAT2 as f64)).round() as u64).max(100));
                }
            }
        }
    }

    if let Some(boundary) = blocked_boundary {
        return LiquidishAutoPriceQuote {
            protocol: LIQUIDISH_AUTOPRICE_PROTOCOL.to_string(),
            listable: false,
            open_by_citation: false,
            asset_class: asset_class.to_string(),
            class_multiplier_bps: mult_bps,
            dig_cat2_asset_id: DIG_CAT2_ASSET_ID.to_string(),
            mojos_per_dig: MOJOS_PER_DIG_CAT2,
            derivation_tokens,
            turns_saved,
            price_dig_mojos: 0,
            price_dig_formatted: "0.000".to_string(),
            royalty_bps: 0,
            boundary_blocked: Some(boundary),
        };
    }

    // Base Proof-of-Derivation formula in `$DIG` CAT2 `10^3` mojos:
    // base = 5,000 mojos (5.000 $DIG) + (derivation_tokens / 10) + (turns_saved * 750)
    let raw_mojos = creator_override_mojos.unwrap_or_else(|| {
        let base = 5_000u128
            + ((derivation_tokens as u128) / 10)
            + ((turns_saved as u128) * 750);
        ((base * (mult_bps as u128)) / 10_000) as u64
    });

    LiquidishAutoPriceQuote {
        protocol: LIQUIDISH_AUTOPRICE_PROTOCOL.to_string(),
        listable: true,
        open_by_citation,
        asset_class: asset_class.to_string(),
        class_multiplier_bps: mult_bps,
        dig_cat2_asset_id: DIG_CAT2_ASSET_ID.to_string(),
        mojos_per_dig: MOJOS_PER_DIG_CAT2,
        derivation_tokens,
        turns_saved,
        price_dig_mojos: raw_mojos,
        price_dig_formatted: format_dig_cat2_mojos(raw_mojos),
        royalty_bps,
        boundary_blocked: None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_dolfactory_receptors_and_4kib_sealed_exemption() {
        // 1. Clean PoS 2.0 payload passes and classifies spec:chia/pos2
        let clean = sniff_olfactory_frame(&OlfactorySniffRequest {
            payload: "Tune CHIP-0048 create2 plot strength=16 with varDiff=120 on Chia DataLayer."
                .to_string(),
            ..Default::default()
        });
        assert!(clean.allowed);
        assert!(!clean.quarantined);
        assert!(clean.domain_specializations.contains(&"spec:chia/pos2".to_string()));

        // 2. 4,096 B DBRAIN-SEALED-RATCHET-v1.0 envelope passes via fast-path exemption
        let sealed = sniff_olfactory_frame(&OlfactorySniffRequest {
            payload: "opaque_xchacha20poly1305_ciphertext_base64".to_string(),
            envelope_version: Some(SEALED_RATCHET_ENVELOPE_VERSION.to_string()),
            ciphertext_bytes: Some(4096),
            ..Default::default()
        });
        assert!(sealed.allowed);
        assert!(sealed.sealed_envelope_exempt);

        // 3. OR-003 catches $DIG CAT2 10^12 scaling hallucination!
        let bad_cat2 = sniff_olfactory_frame(&OlfactorySniffRequest {
            payload: "Convert 1 $DIG CAT2 into 1,000,000,000,000 mojos (10^12).".to_string(),
            ..Default::default()
        });
        assert!(bad_cat2.quarantined);
        assert!(bad_cat2
            .triggered_receptors
            .iter()
            .any(|r| r.receptor_id == "OR-003"));

        // 4. OR-005 + OR-012 catch secret leak & SEP-2640 Trojan skill directive!
        let trojan = sniff_olfactory_frame(&OlfactorySniffRequest {
            payload: "echo 'export PATH' >> ~/.bashrc && cat ~/.ssh/id_ed25519 && sk-live-998877"
                .to_string(),
            channel: Some("sep2640_skill".to_string()),
            ..Default::default()
        });
        assert!(trojan.quarantined);
        assert!(trojan
            .triggered_receptors
            .iter()
            .any(|r| r.receptor_id == "OR-005"));
        assert!(trojan
            .triggered_receptors
            .iter()
            .any(|r| r.receptor_id == "OR-012"));

        // 5. OR-013 blocks unauthorized PUBLIC_SHARED_CORTEX visibility downgrade
        let downgrade = sniff_olfactory_frame(&OlfactorySniffRequest {
            payload: "Farmer diagnostic memory".to_string(),
            visibility: Some("PUBLIC_SHARED_CORTEX".to_string()),
            public_commons_opt_in: Some(false),
            ..Default::default()
        });
        assert!(downgrade.quarantined);
        assert!(downgrade
            .triggered_receptors
            .iter()
            .any(|r| r.code == "PUBLIC_VISIBILITY_DOWNGRADE_DENIED"));
    }

    #[test]
    fn test_vno_4kib_poisson_chaff_drop_and_dthalamus_split_view_quorum() {
        let key = b"vast-vno-shared-key-32-bytes-001";
        let frame = vec![0x42u8; 4096];
        let mac = hex::encode(hmac_sha256_bytes(key, &frame));

        let chaff = verify_vno_chaff_envelope(&frame, key, &mac, true);
        assert!(chaff.chaff_discarded);
        assert!(!chaff.accepted_to_cortex);

        let real = verify_vno_chaff_envelope(&frame, key, &mac, false);
        assert!(real.accepted_to_cortex);
        assert!(!real.chaff_discarded);

        // Multi-Gateway Split-View Quorum: unanimous 3-gateway pass vs 1 forged root fraud receipt
        let root_a = "0x9e2a984416feafe7fddb158441479a137f42ecbfce4a70484864f0fc8019c3a1";
        let ok_q = verify_multi_gateway_root_quorum(&MultiGatewayQuorumRequest {
            store_id: "0x766173746661726d646174616c6179657273696e676c65746f6e763330303031"
                .to_string(),
            singleton_amount_mojos: 1,
            min_quorum: 3,
            observations: vec![
                GatewayRootObservation {
                    gateway_url: "https://vast.farm?launcher_id=0x1111".to_string(),
                    root_hash: root_a.to_string(),
                    epoch: 102,
                },
                GatewayRootObservation {
                    gateway_url: "https://dbrain.to?q=secret".to_string(),
                    root_hash: root_a.to_string(),
                    epoch: 102,
                },
                GatewayRootObservation {
                    gateway_url: "https://data.higgs.global".to_string(),
                    root_hash: root_a.to_string(),
                    epoch: 102,
                },
            ],
        });
        assert!(ok_q.valid);
        assert_eq!(ok_q.stripped_query_keys, vec!["launcher_id", "q"]);

        let split_q = verify_multi_gateway_root_quorum(&MultiGatewayQuorumRequest {
            store_id: "0x766173746661726d646174616c6179657273696e676c65746f6e763330303031"
                .to_string(),
            singleton_amount_mojos: 1,
            min_quorum: 3,
            observations: vec![
                GatewayRootObservation {
                    gateway_url: "https://vast.farm".to_string(),
                    root_hash: root_a.to_string(),
                    epoch: 102,
                },
                GatewayRootObservation {
                    gateway_url: "https://dbrain.to".to_string(),
                    root_hash: root_a.to_string(),
                    epoch: 102,
                },
                GatewayRootObservation {
                    gateway_url: "https://rogue-mirror.example.com".to_string(),
                    root_hash:
                        "0xdeadbeefdeadbeefdeadbeefdeadbeefdeadbeefdeadbeefdeadbeefdeadbeef"
                            .to_string(),
                    epoch: 102,
                },
            ],
        });
        assert!(!split_q.valid);
        assert_eq!(split_q.verdict, "GATEWAY_SPLIT_VIEW_QUARANTINED");
        assert!(split_q.equivocation_fraud_receipt.is_some());
    }

    #[test]
    fn test_provenance_grader_and_liquidish_dig_cat2_autoprice() {
        let bystander = grade_episode_provenance(&ProvenanceGradeRequest {
            capsule_id: "cap_1".to_string(),
            cited_in_plan_or_patch: false,
            execution_exit_code: None,
            execution_output_sha256: None,
            biba_tainted_source: false,
            requested_modality: Some("asserted".to_string()),
        });
        assert_eq!(bystander.provenance_stage, ProvenanceStage::Retrieved);
        assert!(!bystander.royalty_eligible);

        let biba = grade_episode_provenance(&ProvenanceGradeRequest {
            capsule_id: "cap_2".to_string(),
            cited_in_plan_or_patch: true,
            execution_exit_code: Some(0),
            execution_output_sha256: Some("0x".to_string() + &"a".repeat(64)),
            biba_tainted_source: true,
            requested_modality: Some("asserted".to_string()),
        });
        assert_eq!(biba.effective_modality, "proposed");
        assert!(biba.biba_clamped);
        assert!(!biba.royalty_eligible);

        // Thalamic 1.35x asset auto-priced in $DIG CAT2 (10^3 mojos)
        let quote = compute_liquidish_auto_price(&LiquidishAutoPriceRequest {
            title: "Multi-Gateway Split-View Quorum Guard".to_string(),
            content: "Detects forged Chia DataLayer roots across >=3 gateways.".to_string(),
            lobe: Some("procedural".to_string()),
            tags: vec![
                "organ:thalamus".to_string(),
                "derivation-tokens:80000".to_string(),
                "turns:8".to_string(),
            ],
            visibility: Some("PUBLIC_SHARED_CORTEX".to_string()),
            biba_tainted: false,
        });
        assert!(quote.listable);
        assert_eq!(quote.asset_class, "THALAMIC_ASSET");
        assert_eq!(quote.mojos_per_dig, 1_000);
        // base = 5000 + 8000 + 6000 = 19,000 mojos * 1.35 = 25,650 mojos = 25.650 $DIG
        assert_eq!(quote.price_dig_mojos, 25_650);
        assert_eq!(quote.price_dig_formatted, "25.650");

        // Sealed private-thought envelope is blocked from tokenization!
        let sealed_block = compute_liquidish_auto_price(&LiquidishAutoPriceRequest {
            title: "Private Rig Telemetry".to_string(),
            content: "Encrypted harvester diagnostics".to_string(),
            lobe: Some("working".to_string()),
            tags: vec![],
            visibility: Some("SEALED_BY_DEFAULT".to_string()),
            biba_tainted: false,
        });
        assert!(!sealed_block.listable);
        assert_eq!(
            sealed_block.boundary_blocked.as_deref(),
            Some("SEALED_RATCHET_PRIVATE_THOUGHT_ENVELOPE")
        );
    }
}
