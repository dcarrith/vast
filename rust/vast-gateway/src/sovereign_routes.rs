//! Sovereign 4-Organ AI Stack (`dolfactory` · `dthalamus` · `dbrain` · `liquidi.sh`),
//! 16-Repo Open-Source `SKILL.md` Commons, Line-Addressed `grep`/`read`, `DTHALAMUS-GUARD`
//! Presets, `DBRAIN-OSS-UPSTREAM-PR-v1.0`, and Agent Discovery HTTP Routes.
//!
//! Extracted as a narrow-interface Deep Module (`mattpocock/skills` + `tt-a1i/archify` + `DietrichGebert/ponytail`)
//! so `protocol.rs` stays focused on Chia Pooling v1/v2, DataLayer Merkle proofs, and Founder Admin custody.

use std::path::Path;
use std::sync::atomic::Ordering;
use std::sync::Arc;

use axum::extract::{Query, State};
use axum::http::{header, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use serde::Deserialize;
use serde_json::{json, Value};

use vast_core::bag::BagTarget;
use vast_core::consensus::{
    consensus_constants_json, sanitize_untrusted_text, validate_external_endpoint,
};
use vast_core::dbrain::{
    attest_quorum_epoch, chip0059_decentralization_matrix,
    compute_agent_royalty_split_with_provenance, derive_mips_vault_puzzle_hash,
    mint_dbrain_capsule, CognitiveLobe, DbrainCapsule, PoolAgentRecord, QuorumAttestationRequest,
    DBRAIN_PROTOCOL_VERSION,
};
use vast_core::pos2::{POS2_ALLOWED_K_SIZES, POS2_MAX_STRENGTH, POS2_MIN_STRENGTH};
use vast_core::sovereign_oss::{
    curated_oss_skill_commons_catalog, evaluate_guard_checklist_preset,
    evaluate_oss_upstream_pr_gate, evaluate_pass_at_k_and_pass_hat_k, grep_capsules_line_addressed,
    grep_olfactory_intelligence, read_capsule_lines, store_priority_rank,
    verify_shrincs_leaf_monotonicity, CorticalGrepRequest, GuardChecklistEvalRequest,
    OssUpstreamPrGateRequest, DOLFACTORY_GREP_PROTOCOL, OSS_SKILLS_COMMONS_PROTOCOL,
};
use vast_core::sovereign_stack::{
    builtin_sep2640_skills, compute_liquidish_auto_price, grade_episode_provenance,
    sniff_olfactory_frame, verify_multi_gateway_root_quorum, verify_vno_chaff_envelope_with_epoch,
    GatewayRootObservation, LiquidishAutoPriceRequest, MultiGatewayQuorumRequest,
    OlfactorySniffRequest, ProvenanceGradeRequest, ProvenanceStage, DIG_CAT2_ASSET_ID,
    MOJOS_PER_DIG_CAT2, SEP2640_EXTENSION_ID,
};

use crate::db::{normalize_launcher_id, now_unix};
use crate::protocol::build_sovereign_stack_summary;
use crate::state::{AppState, VAST_VERSION};

fn sort_stores_canonical_first(mut stores: Vec<Value>) -> Vec<Value> {
    stores.sort_by_key(|s| {
        let label = s
            .get("slug")
            .or_else(|| s.get("name"))
            .and_then(Value::as_str)
            .unwrap_or("");
        store_priority_rank(label)
    });
    stores
}

// ============================================================================
// 1. Ring `1` `dbrain.to` (`DBRAIN-v1.3` + `DBRAIN-CORTICAL-GREP-v1.0` + `DBRAIN-OSS-SKILLS-COMMONS-v1.0`)
// ============================================================================

/// `GET /api/dbrain/status`
pub async fn dbrain_status_handler(State(state): State<Arc<AppState>>) -> Response {
    let (live_ok, stores_payload) = state.fetch_dbrain_stores_summary().await;

    let agents = state.db.list_agents().unwrap_or_default();
    let verifier_agents: Vec<PoolAgentRecord> = agents
        .iter()
        .filter(|a| a.status == "ACTIVE_QUORUM")
        .cloned()
        .collect();
    let dids: Vec<String> = verifier_agents.iter().map(|a| a.did.clone()).collect();
    let mips_vault_hash = derive_mips_vault_puzzle_hash(3, &dids);
    let local_capsules = state
        .db
        .list_dbrain_capsules(None, None, 20)
        .unwrap_or_default();

    let telemetry = state
        .telemetry
        .read()
        .map(|t| t.clone())
        .unwrap_or_default();
    let raw_stores = stores_payload
        .get("stores")
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default();
    let ranked_stores = sort_stores_canonical_first(raw_stores);
    let oss_catalog = curated_oss_skill_commons_catalog();

    Json(json!({
        "protocol": DBRAIN_PROTOCOL_VERSION,
        "dbrain_reachable": live_ok,
        "dbrain_public_url": state.config.dbrain_public_url,
        "dbrain_mcp_url": state.config.dbrain_mcp_url,
        "quorum_threshold": 3,
        "total_verifier_agents": verifier_agents.len(),
        "mips_custody_vault_hash": mips_vault_hash,
        "local_anchored_capsules": local_capsules.len(),
        "sovereign_stack": build_sovereign_stack_summary(&state, &telemetry),
        "sep2640_skills_count": builtin_sep2640_skills().len(),
        "oss_skills_commons": {
            "protocol": OSS_SKILLS_COMMONS_PROTOCOL,
            "repositories": oss_catalog.len(),
            "total_capsules": oss_catalog.iter().map(|r| r.capsule_count).sum::<usize>(),
        },
        "stores": ranked_stores,
        "agents": agents,
        "chip0059_decentralization_matrix": chip0059_decentralization_matrix(),
    }))
    .into_response()
}

/// `GET /api/dbrain/stores`
pub async fn dbrain_stores_handler(State(state): State<Arc<AppState>>) -> Response {
    let (live_ok, mut val) = state.fetch_dbrain_stores_summary().await;
    if let Some(arr) = val.get("stores").and_then(Value::as_array).cloned() {
        val["stores"] = json!(sort_stores_canonical_first(arr));
    }
    Json(json!({
        "live_dbrain": live_ok,
        "protocol": DBRAIN_PROTOCOL_VERSION,
        "data": val,
    }))
    .into_response()
}

/// `GET /api/dbrain/oss/commons`
pub async fn dbrain_oss_commons_handler() -> impl IntoResponse {
    let repos = curated_oss_skill_commons_catalog();
    let total_capsules: usize = repos.iter().map(|r| r.capsule_count).sum();
    Json(json!({
        "protocol": OSS_SKILLS_COMMONS_PROTOCOL,
        "pricing_model": "OPEN_BY_CITATION",
        "direct_price_dig_mojos": 0,
        "dig_cat2_asset_id": DIG_CAT2_ASSET_ID,
        "mojos_per_dig": MOJOS_PER_DIG_CAT2,
        "total_repositories": repos.len(),
        "total_capsules": total_capsules,
        "guard_presets": [
            "CAP-OSS-OBRA-F827CE1CE2CC",
            "CAP-OSS-OBRA-BE4622C23845",
            "CAP-OSS-OBRA-0846A462A6C8",
            "CAP-OSS-ADDYOSMA-09862D41844F"
        ],
        "repositories": repos,
    }))
}

#[derive(Debug, Deserialize, Default)]
pub struct DbrainRecallParams {
    #[serde(default)]
    pub query: Option<String>,
    #[serde(default)]
    pub lobe: Option<String>,
    #[serde(default)]
    pub store_id: Option<String>,
    #[serde(default)]
    pub limit: Option<usize>,
    #[serde(default)]
    pub specializations: Option<Vec<String>>,
    #[serde(default)]
    pub seen_capsule_ids: Option<Vec<String>>,
    #[serde(default)]
    pub hop_index: Option<u32>,
}

/// `GET /api/dbrain/recall`
pub async fn dbrain_recall_get_handler(
    State(state): State<Arc<AppState>>,
    Query(params): Query<DbrainRecallParams>,
) -> Response {
    execute_dbrain_recall(state, params).await
}

/// `POST /api/dbrain/recall`
pub async fn dbrain_recall_post_handler(
    State(state): State<Arc<AppState>>,
    Json(params): Json<DbrainRecallParams>,
) -> Response {
    execute_dbrain_recall(state, params).await
}

fn summarize_plain_capsule_text(raw: &str, max_chars: usize) -> String {
    let stripped = raw
        .replace(['`', '*'], "")
        .replace("[[", "")
        .replace("]]", "");
    let lines: Vec<String> = stripped
        .lines()
        .map(|l| l.trim().trim_start_matches('#').trim())
        .filter(|l| {
            !l.is_empty() && !l.starts_with("Status::") && !l.starts_with("Next_Milestone::")
        })
        .map(|l| {
            if let Some(idx) = l.find("SKILL PROCEDURE") {
                if let Some(colon) = l[idx..].find(':') {
                    return l[idx + colon + 1..].trim().to_string();
                }
            }
            l.to_string()
        })
        .filter(|l| !l.is_empty())
        .collect();

    let collapsed = lines
        .join(" ")
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ");

    let char_count = collapsed.chars().count();
    if char_count <= max_chars {
        return collapsed;
    }
    let slice: String = collapsed.chars().take(max_chars.saturating_sub(1)).collect();
    if let Some(space_idx) = slice.rfind(' ') {
        if space_idx > max_chars / 2 {
            return format!(
                "{}…",
                slice[..space_idx].trim_end_matches([',', ';', '.', ':', '-'])
            );
        }
    }
    format!("{}…", slice.trim_end())
}

fn normalize_remote_dbrain_capsule(raw: &Value) -> Value {
    let raw_id = raw
        .get("id")
        .or_else(|| raw.get("capsuleId"))
        .or_else(|| raw.get("digCapsuleId"))
        .and_then(Value::as_str)
        .unwrap_or("cap_remote");
    let short_id: String = raw_id.chars().take(32).collect();
    let lobe = raw
        .get("lobe")
        .and_then(Value::as_str)
        .unwrap_or("semantic");
    let title = summarize_plain_capsule_text(
        raw.get("title")
            .and_then(Value::as_str)
            .unwrap_or("dBrain Capsule"),
        76,
    );
    let body_src = raw
        .get("content")
        .and_then(Value::as_str)
        .filter(|s| !s.trim().is_empty())
        .or_else(|| raw.get("summary").and_then(Value::as_str))
        .unwrap_or("");
    let clean_body = summarize_plain_capsule_text(body_src, 136);
    let dig_urn = raw
        .get("digCapsuleUri")
        .or_else(|| raw.get("dig_urn"))
        .or_else(|| raw.get("chiaUri"))
        .and_then(Value::as_str)
        .unwrap_or("");

    json!({
        "id": short_id,
        "lobe": lobe,
        "title": title,
        "summary": clean_body,
        "content": clean_body,
        "dig_urn": dig_urn,
    })
}

async fn execute_dbrain_recall(state: Arc<AppState>, params: DbrainRecallParams) -> Response {
    let limit = params.limit.unwrap_or(6).clamp(1, 20);
    let parsed_lobe = match params.lobe.as_deref() {
        Some(raw) if !raw.trim().is_empty() && raw.trim() != "all" => {
            match CognitiveLobe::parse_lobe(raw) {
                Ok(l) => Some(l),
                Err(e) => {
                    return (StatusCode::BAD_REQUEST, Json(json!({ "error": e }))).into_response();
                }
            }
        }
        _ => None,
    };

    let query_str = params
        .query
        .clone()
        .filter(|s| !s.trim().is_empty())
        .unwrap_or_else(|| "pos2 chip-0059 datalayer".to_string());

    let seen_set = params.seen_capsule_ids.clone().unwrap_or_default();
    let local_caps: Vec<DbrainCapsule> = state
        .db
        .list_dbrain_capsules(parsed_lobe, params.query.as_deref(), limit)
        .unwrap_or_default()
        .into_iter()
        .filter(|c| !seen_set.contains(&c.id))
        .map(|mut c| {
            c.title = summarize_plain_capsule_text(&c.title, 76);
            c.content = summarize_plain_capsule_text(&c.content, 136);
            c
        })
        .collect();

    let mut mcp_args = json!({
        "query": query_str,
        "limit": limit.min(4),
    });
    if let Some(l) = parsed_lobe {
        mcp_args["lobe"] = json!(l.as_str());
    }
    if let Some(sid) = params.store_id.as_deref().filter(|s| !s.trim().is_empty()) {
        mcp_args["storeId"] = json!(sid);
    }
    if let Some(ref specs) = params.specializations {
        if !specs.is_empty() {
            mcp_args["specializations"] = json!(specs);
        }
    }
    if !seen_set.is_empty() {
        mcp_args["seenCapsuleIds"] = json!(seen_set);
    }
    if let Some(hop) = params.hop_index {
        mcp_args["hopIndex"] = json!(hop);
    }

    let (live_dbrain, remote_capsules) =
        match state.call_dbrain_mcp("dbrain_recall", mcp_args).await {
            Ok(val) => {
                let caps: Vec<Value> = val
                    .get("capsules")
                    .or_else(|| val.get("results"))
                    .and_then(|v| v.as_array())
                    .map(|arr| {
                        arr.iter()
                            .take(3)
                            .map(normalize_remote_dbrain_capsule)
                            .collect()
                    })
                    .unwrap_or_default();
                (true, caps)
            }
            Err(_) => (false, Vec::new()),
        };

    Json(json!({
        "protocol": DBRAIN_PROTOCOL_VERSION,
        "live_dbrain": live_dbrain,
        "query": query_str,
        "lobe": parsed_lobe.map(|l| l.as_str()).unwrap_or("all"),
        "pool_capsules": local_caps,
        "remote_dbrain_capsules": remote_capsules,
    }))
    .into_response()
}

/// `GET /api/dbrain/grep`
pub async fn dbrain_grep_get_handler(
    State(state): State<Arc<AppState>>,
    Query(req): Query<CorticalGrepRequest>,
) -> Response {
    execute_dbrain_grep(state, req)
}

/// `POST /api/dbrain/grep`
pub async fn dbrain_grep_post_handler(
    State(state): State<Arc<AppState>>,
    Json(req): Json<CorticalGrepRequest>,
) -> Response {
    execute_dbrain_grep(state, req)
}

fn execute_dbrain_grep(state: Arc<AppState>, req: CorticalGrepRequest) -> Response {
    state
        .stack_metrics
        .dbrain_cortical_greps_total
        .fetch_add(1, Ordering::Relaxed);
    let capsules = state
        .db
        .list_dbrain_capsules(None, None, 250)
        .unwrap_or_default();
    let res = grep_capsules_line_addressed(&capsules, &req);
    let status = if res.ok {
        StatusCode::OK
    } else {
        StatusCode::UNPROCESSABLE_ENTITY
    };
    (status, Json(res)).into_response()
}

#[derive(Debug, Deserialize, Default)]
pub struct DbrainReadQuery {
    /// Supports `CAP-ID:START-END` shorthand (`target`) or explicit `capsule_id`, `start_line`, `end_line`.
    #[serde(default)]
    pub target: Option<String>,
    #[serde(default)]
    pub capsule_id: Option<String>,
    #[serde(default)]
    pub start_line: Option<usize>,
    #[serde(default)]
    pub end_line: Option<usize>,
}

/// `GET /api/dbrain/read`
pub async fn dbrain_read_get_handler(
    State(state): State<Arc<AppState>>,
    Query(q): Query<DbrainReadQuery>,
) -> Response {
    let (cap_id, start_l, end_l) = if let Some(ref raw_target) = q.target {
        if let Some((cid, range)) = raw_target.split_once(':') {
            let (s, e) = range
                .split_once('-')
                .map(|(a, b)| (a.parse().unwrap_or(1), b.parse().unwrap_or(40)))
                .unwrap_or_else(|| {
                    let single = range.parse().unwrap_or(1);
                    (single, single)
                });
            (cid.trim().to_string(), s, e)
        } else {
            (
                raw_target.trim().to_string(),
                q.start_line.unwrap_or(1),
                q.end_line.unwrap_or(40),
            )
        }
    } else {
        (
            q.capsule_id.unwrap_or_default().trim().to_string(),
            q.start_line.unwrap_or(1),
            q.end_line.unwrap_or(40),
        )
    };

    if cap_id.is_empty() {
        return (
            StatusCode::BAD_REQUEST,
            Json(json!({ "error": "Missing target or capsule_id" })),
        )
            .into_response();
    }

    let capsules = state
        .db
        .list_dbrain_capsules(None, None, 250)
        .unwrap_or_default();
    let Some(found) = capsules.iter().find(|c| c.id == cap_id) else {
        return (
            StatusCode::NOT_FOUND,
            Json(json!({ "error": "Capsule not found" })),
        )
            .into_response();
    };
    Json(read_capsule_lines(found, start_l, end_l)).into_response()
}

#[derive(Debug, Deserialize)]
pub struct PassHatKBody {
    #[serde(default = "default_trials")]
    pub total_trials: u32,
    #[serde(default = "default_trials")]
    pub passing_trials: u32,
    #[serde(default = "default_k")]
    pub k: u32,
    #[serde(default)]
    pub benign_false_positives: u32,
    #[serde(default = "default_min_pass_hat")]
    pub min_pass_hat_k: f64,
}

fn default_trials() -> u32 {
    5
}
fn default_k() -> u32 {
    5
}
fn default_min_pass_hat() -> f64 {
    0.80
}

/// `GET /api/dbrain/eval/pass-hat-k`
pub async fn dbrain_pass_hat_k_get_handler(Query(q): Query<PassHatKBody>) -> impl IntoResponse {
    Json(evaluate_pass_at_k_and_pass_hat_k(
        q.total_trials,
        q.passing_trials,
        q.k,
        q.benign_false_positives,
        q.min_pass_hat_k,
    ))
}

/// `POST /api/dbrain/eval/pass-hat-k`
pub async fn dbrain_pass_hat_k_post_handler(Json(body): Json<PassHatKBody>) -> impl IntoResponse {
    Json(evaluate_pass_at_k_and_pass_hat_k(
        body.total_trials,
        body.passing_trials,
        body.k,
        body.benign_false_positives,
        body.min_pass_hat_k,
    ))
}

#[derive(Debug, Deserialize)]
pub struct DbrainRememberBody {
    pub title: String,
    pub content: String,
    pub lobe: String,
    #[serde(default)]
    pub store_id: Option<String>,
    #[serde(default)]
    pub author_did: Option<String>,
    #[serde(default)]
    pub tags: Option<Vec<String>>,
    #[serde(default)]
    pub visibility: Option<String>,
    #[serde(default)]
    pub public_commons_opt_in: Option<bool>,
    #[serde(default)]
    pub envelope_version: Option<String>,
    #[serde(default)]
    pub ciphertext_bytes: Option<usize>,
}

/// `POST /api/dbrain/remember`
pub async fn dbrain_remember_handler(
    State(state): State<Arc<AppState>>,
    Json(body): Json<DbrainRememberBody>,
) -> Response {
    let sniff = sniff_olfactory_frame(&OlfactorySniffRequest {
        payload: format!("{}\n{}", body.title, body.content),
        channel: Some("ingress".to_string()),
        envelope_version: body.envelope_version.clone(),
        ciphertext_bytes: body.ciphertext_bytes,
        visibility: body.visibility.clone(),
        public_commons_opt_in: body.public_commons_opt_in,
        ..Default::default()
    });
    if sniff.quarantined {
        state
            .stack_metrics
            .dolfactory_ips_quarantined_total
            .fetch_add(1, Ordering::Relaxed);
        if sniff
            .triggered_receptors
            .iter()
            .any(|r| r.receptor_id == "OR-013")
        {
            state
                .stack_metrics
                .dthalamus_anti_surveillance_blocks_total
                .fetch_add(1, Ordering::Relaxed);
        }
        return (
            StatusCode::UNPROCESSABLE_ENTITY,
            Json(json!({
                "error": format!(
                    "Quarantined by Ring -1 dolfactory ({}): {}",
                    sniff.triggered_receptors.first().map(|r| r.receptor_id.as_str()).unwrap_or("CN-I"),
                    sniff.triggered_receptors.first().map(|r| r.detail.as_str()).unwrap_or("adversarial or secret odor detected")
                ),
                "code": "DOLFACTORY_IPS_QUARANTINED",
                "olfactory_sniff": sniff,
            })),
        )
            .into_response();
    }

    let clean_title = sanitize_untrusted_text(&body.title, 160);
    let clean_content = sanitize_untrusted_text(&body.content, 8_192);
    if clean_title.len() < 3 {
        return (
            StatusCode::BAD_REQUEST,
            Json(json!({ "error": "Capsule title must be at least 3 characters." })),
        )
            .into_response();
    }
    if clean_content.len() < 8 {
        return (
            StatusCode::BAD_REQUEST,
            Json(json!({ "error": "Capsule content must be at least 8 characters." })),
        )
            .into_response();
    }
    let lobe = match CognitiveLobe::parse_lobe(&body.lobe) {
        Ok(l) => l,
        Err(e) => return (StatusCode::BAD_REQUEST, Json(json!({ "error": e }))).into_response(),
    };

    let store_id = body.store_id.unwrap_or_else(|| {
        "0x9e2a984416feafe7fddb158441479a137f42ecbfce4a70484864f0fc8019c3a1".to_string()
    });
    let author_did = body.author_did.unwrap_or_else(|| {
        "did:chia109d7zvka4n9y7na0c6n5u3aa3srz67fa267eht6h2af4jun4k07qst9eyx".to_string()
    });
    let mut tags = body
        .tags
        .unwrap_or_else(|| vec!["vast-farm".to_string(), "pos2".to_string()]);
    for spec in &sniff.domain_specializations {
        if !tags.contains(spec) {
            tags.push(spec.clone());
        }
    }

    let eff_visibility = body
        .visibility
        .clone()
        .unwrap_or_else(|| "PUBLIC_SHARED_CORTEX".to_string());
    let liquidish_quote = compute_liquidish_auto_price(&LiquidishAutoPriceRequest {
        title: clean_title.clone(),
        content: clean_content.clone(),
        lobe: Some(lobe.as_str().to_string()),
        tags: tags.clone(),
        visibility: Some(eff_visibility),
        biba_tainted: false,
    });

    let remote_res = state
        .call_dbrain_mcp(
            "dbrain_remember",
            json!({
                "title": &clean_title,
                "content": &clean_content,
                "lobe": lobe.as_str(),
                "storeId": store_id,
                "tags": tags,
            }),
        )
        .await;
    let live_anchored = remote_res.is_ok();

    let capsule = mint_dbrain_capsule(
        &store_id,
        lobe,
        &clean_title,
        &clean_content,
        &author_did,
        tags,
        now_unix(),
        live_anchored,
    );

    if let Err(e) = state.db.insert_dbrain_capsule(&capsule) {
        return (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "error": e })),
        )
            .into_response();
    }

    state.db.bump_epoch();
    let root = state.refresh_datalayer().unwrap_or_default();
    let dl_key = format!("dbrain/{}", capsule.id);
    let merkle_proof = state
        .dl
        .read()
        .ok()
        .and_then(|g| g.current_store.generate_proof(&dl_key));

    let _ = state.events_tx.send(json!({
        "event": "dbrain_capsule_anchored",
        "capsule_id": capsule.id,
        "lobe": capsule.lobe.as_str(),
        "live_anchored": live_anchored,
        "datalayer_root": root,
        "timestamp_unix": now_unix(),
    }));

    Json(json!({
        "anchored": true,
        "live_dbrain_anchored": live_anchored,
        "capsule": capsule,
        "olfactory_sniff": sniff,
        "liquidish_quote": liquidish_quote,
        "datalayer_root": root,
        "merkle_proof": merkle_proof,
        "remote_receipt": remote_res.ok(),
    }))
    .into_response()
}

#[derive(Debug, Deserialize)]
pub struct DbrainRoyaltyBody {
    #[serde(default)]
    pub capsule_id: Option<String>,
    #[serde(default)]
    pub author_did: Option<String>,
    #[serde(default)]
    pub invocation_count: Option<u64>,
    #[serde(default)]
    pub gross_pool_reward_mojos: Option<u64>,
    #[serde(default)]
    pub agent_royalty_bps: Option<u16>,
    #[serde(default)]
    pub provenance_stage: Option<String>,
    #[serde(default)]
    pub dig_cat2_gross_mojos: Option<u64>,
}

/// `POST /api/dbrain/royalty`
pub async fn dbrain_royalty_handler(
    State(state): State<Arc<AppState>>,
    Json(body): Json<DbrainRoyaltyBody>,
) -> Response {
    let cap_id = body
        .capsule_id
        .unwrap_or_else(|| "cap_chip0048_strength_tuner".to_string());
    let did = body.author_did.unwrap_or_else(|| {
        "did:chia109d7zvka4n9y7na0c6n5u3aa3srz67fa267eht6h2af4jun4k07qst9eyx".to_string()
    });
    let invocations = body.invocation_count.unwrap_or(128);
    let gross_mojos = body.gross_pool_reward_mojos.unwrap_or(875_000_000_000);
    let bps = body.agent_royalty_bps.unwrap_or(50);
    let stage = body
        .provenance_stage
        .as_deref()
        .map(ProvenanceStage::parse_stage)
        .unwrap_or(ProvenanceStage::Executed);
    let dig_pool_mojos = body.dig_cat2_gross_mojos.unwrap_or(25_000);

    let split = compute_agent_royalty_split_with_provenance(
        &cap_id,
        &did,
        invocations,
        gross_mojos,
        bps,
        stage,
        dig_pool_mojos,
    );
    let remote = state
        .call_dbrain_mcp(
            "dbrain_royalty_stream",
            json!({
                "capsuleId": cap_id,
                "authorDid": did,
                "invocationCount": invocations,
                "provenanceStage": stage.as_str(),
            }),
        )
        .await
        .ok();

    Json(json!({
        "protocol": DBRAIN_PROTOCOL_VERSION,
        "dig_cat2_asset_id": DIG_CAT2_ASSET_ID,
        "mojos_per_dig": MOJOS_PER_DIG_CAT2,
        "split": split,
        "dbrain_stream": remote,
    }))
    .into_response()
}

/// `GET /api/dbrain/mcp/skills`
pub async fn dbrain_mcp_skills_handler(State(state): State<Arc<AppState>>) -> Response {
    let skills = builtin_sep2640_skills();
    Json(json!({
        "extension": SEP2640_EXTENSION_ID,
        "protocol": DBRAIN_PROTOCOL_VERSION,
        "total_listed": skills.len(),
        "unlisted_capsule_uri_template": "skill://capsules/{capsule_id}/SKILL.md",
        "two_tier_upstream_uri_template": "skill://capsules/{capsule_id}/references/upstream-SKILL.md",
        "skills": skills,
        "reads_total": state.stack_metrics.dbrain_mcp_skill_reads_total.load(Ordering::Relaxed),
    }))
    .into_response()
}

// ============================================================================
// 2. Verifier Agent Quorum & AgentReady Discovery (`llms.txt` · `constants`)
// ============================================================================

/// `GET /api/agents`
pub async fn list_agents_handler(State(state): State<Arc<AppState>>) -> Response {
    match state.db.list_agents() {
        Ok(agents) => {
            let dids: Vec<String> = agents.iter().map(|a| a.did.clone()).collect();
            let mips_hash = derive_mips_vault_puzzle_hash(3, &dids);
            Json(json!({
                "protocol": DBRAIN_PROTOCOL_VERSION,
                "quorum_threshold": 3,
                "mips_custody_vault_hash": mips_hash,
                "agents": agents,
            }))
            .into_response()
        }
        Err(e) => (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "error": e })),
        )
            .into_response(),
    }
}

#[derive(Debug, Deserialize)]
pub struct RegisterAgentBody {
    pub did: String,
    pub name: String,
    #[serde(default)]
    pub role: Option<String>,
    #[serde(default)]
    pub launcher_id: Option<String>,
    #[serde(default)]
    pub dbrain_store_id: Option<String>,
    #[serde(default)]
    pub procedural_capsule_id: Option<String>,
    #[serde(default)]
    pub endpoint_uri: Option<String>,
    #[serde(default)]
    pub royalty_bps: Option<u16>,
}

/// `POST /api/agents/register`
pub async fn register_agent_handler(
    State(state): State<Arc<AppState>>,
    Json(body): Json<RegisterAgentBody>,
) -> Response {
    let did = body.did.trim();
    if !did.starts_with("did:chia1") || did.len() < 18 {
        return (
            StatusCode::BAD_REQUEST,
            Json(json!({ "error": "Agent DID must start with 'did:chia1' and be at least 18 characters." })),
        )
            .into_response();
    }
    let sniff = sniff_olfactory_frame(&OlfactorySniffRequest {
        payload: format!(
            "{} {}",
            body.name,
            body.procedural_capsule_id.as_deref().unwrap_or("")
        ),
        channel: Some("agent_register".to_string()),
        ..Default::default()
    });
    if sniff.quarantined {
        state
            .stack_metrics
            .dolfactory_ips_quarantined_total
            .fetch_add(1, Ordering::Relaxed);
        return (
            StatusCode::UNPROCESSABLE_ENTITY,
            Json(json!({
                "error": "Agent registration quarantined by Ring -1 dolfactory CN-I sniffer.",
                "code": "DOLFACTORY_IPS_QUARANTINED",
                "olfactory_sniff": sniff,
            })),
        )
            .into_response();
    }
    let clean_name = sanitize_untrusted_text(&body.name, 80);
    if clean_name.len() < 3 {
        return (
            StatusCode::BAD_REQUEST,
            Json(json!({ "error": "Agent name must be at least 3 characters." })),
        )
            .into_response();
    }

    let now = now_unix();
    let did_suffix = &did[did.len().saturating_sub(8)..];
    let agent_id = format!("agent-{}", did_suffix.to_ascii_lowercase());
    let store_id = body.dbrain_store_id.unwrap_or_else(|| {
        "0x9e2a984416feafe7fddb158441479a137f42ecbfce4a70484864f0fc8019c3a1".to_string()
    });
    let lid = normalize_launcher_id(
        body.launcher_id
            .as_deref()
            .unwrap_or(crate::db::HERO_LAUNCHER_ID),
    );
    let candidate_endpoint = body
        .endpoint_uri
        .unwrap_or_else(|| format!("dig://{}/agent", store_id.trim_start_matches("0x")));
    let validated_endpoint = match validate_external_endpoint(&candidate_endpoint, true, false) {
        Ok(uri) => uri,
        Err(e) => {
            return (
                StatusCode::BAD_REQUEST,
                Json(json!({ "error": format!("Invalid endpoint_uri: {}", e) })),
            )
                .into_response()
        }
    };

    let record = PoolAgentRecord {
        agent_id: agent_id.clone(),
        did: did.to_string(),
        name: clean_name,
        role: body.role.unwrap_or_else(|| "pos2_verifier".to_string()),
        launcher_id: lid,
        dbrain_store_id: store_id,
        procedural_capsule_id: body
            .procedural_capsule_id
            .unwrap_or_else(|| "cap_chip0048_strength_tuner".to_string()),
        endpoint_uri: validated_endpoint,
        public_key_hex: format!("0x89{:094x}", now),
        pqc_public_key_hex: format!("0x{:064x}", now),
        partials_witnessed: 1,
        royalty_bps: body.royalty_bps.unwrap_or(25).min(1_000),
        status: "ACTIVE_QUORUM".to_string(),
        registered_at_unix: now,
    };

    match state.db.upsert_agent(&record) {
        Ok(saved) => {
            state.db.bump_epoch();
            let root = state.refresh_datalayer().unwrap_or_default();
            let key = format!("agent/{}", saved.agent_id);
            let proof = state
                .dl
                .read()
                .ok()
                .and_then(|g| g.current_store.generate_proof(&key));
            Json(json!({
                "agent": saved,
                "datalayer_root": root,
                "merkle_proof": proof,
            }))
            .into_response()
        }
        Err(e) => (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "error": e })),
        )
            .into_response(),
    }
}

#[derive(Debug, Deserialize)]
pub struct QuorumAttestBody {
    #[serde(default)]
    pub bag_id: Option<String>,
    #[serde(default)]
    pub signage_point_hash: Option<String>,
    #[serde(default)]
    pub signage_point_age_secs: Option<u64>,
    #[serde(default)]
    pub quorum_threshold: Option<usize>,
    #[serde(default)]
    pub expected_bag_root_hash: Option<String>,
    #[serde(default)]
    pub targets: Option<Vec<BagTarget>>,
    #[serde(default)]
    pub leaf_width: Option<usize>,
}

/// `POST /api/agents/quorum-attest`
pub async fn quorum_attest_handler(
    State(state): State<Arc<AppState>>,
    Json(body): Json<QuorumAttestBody>,
) -> Response {
    let (epoch, targets, leaf_width) = if let Some(custom_targets) = body.targets {
        (
            state.db.current_epoch(),
            custom_targets,
            body.leaf_width.unwrap_or(2),
        )
    } else {
        let bag_id = body.bag_id.unwrap_or_else(|| "bag-epoch-101".to_string());
        let Ok(Some((summary, _))) = state.db.get_bag_detail(&bag_id) else {
            return (
                StatusCode::NOT_FOUND,
                Json(json!({ "error": format!("Bag {} not found", bag_id) })),
            )
                .into_response();
        };
        (summary.epoch, summary.targets, summary.leaf_width)
    };

    let dl_root = state
        .dl
        .read()
        .map(|g| g.current_store.root_hash())
        .unwrap_or_default();

    let agents = state.db.list_agents().unwrap_or_default();
    let verifiers: Vec<PoolAgentRecord> = agents
        .into_iter()
        .filter(|a| a.status == "ACTIVE_QUORUM")
        .collect();

    let req = QuorumAttestationRequest {
        epoch,
        signage_point_hash: body
            .signage_point_hash
            .unwrap_or_else(|| state.config.genesis_challenge.clone()),
        signage_point_age_secs: body.signage_point_age_secs.unwrap_or(14),
        datalayer_root_hash: dl_root,
        targets,
        leaf_width,
        expected_bag_root_hash: body.expected_bag_root_hash,
        quorum_threshold: body.quorum_threshold.unwrap_or(3),
    };

    match attest_quorum_epoch(&req, &verifiers) {
        Ok(bundle) => Json(bundle).into_response(),
        Err(err) => (
            StatusCode::BAD_REQUEST,
            Json(json!({ "valid": false, "error": err })),
        )
            .into_response(),
    }
}

/// `GET /api/consensus/constants`
pub async fn consensus_constants_handler(State(state): State<Arc<AppState>>) -> impl IntoResponse {
    let mut base = consensus_constants_json();
    if let Some(obj) = base.as_object_mut() {
        obj.insert(
            "pool_config".to_string(),
            json!({
                "pool_name": state.config.pool_name,
                "version": VAST_VERSION,
                "active_network": state.config.network_name,
                "datalayer_store_id": state.config.datalayer_store_id,
                "target_puzzle_hash": state.config.target_puzzle_hash,
                "pool_claim_hash": state.config.pool_claim_hash,
                "fee_basis_points": state.config.pool_fee_bps,
                "minimum_difficulty": state.config.pool_min_difficulty,
                "relative_lock_height": state.config.relative_lock_height,
                "pos2_allowed_k_sizes": POS2_ALLOWED_K_SIZES,
                "pos2_strength_range": [POS2_MIN_STRENGTH, POS2_MAX_STRENGTH],
            }),
        );
    }
    Json(base)
}

fn read_llms_doc(state: &AppState, filename: &str) -> Option<String> {
    let dist_path = Path::new(&state.config.static_dist_dir).join(filename);
    if let Ok(text) = std::fs::read_to_string(&dist_path) {
        return Some(text);
    }
    let public_path = Path::new("public").join(filename);
    std::fs::read_to_string(&public_path).ok()
}

/// `GET /llms.txt`
pub async fn llms_txt_handler(State(state): State<Arc<AppState>>) -> Response {
    let body = read_llms_doc(&state, "llms.txt").unwrap_or_else(|| {
        format!(
            "# Vast.Farm Decentralized Chia 3.0 Pool (v{})\n\n> Verifiable Chia 3.0 PoS 2.0 (`CHIP-0048` / `CHIP-0059`), Secure-The-Bag permissionless CLVM payout escrow, Chia DataLayer + DIG Network (`/dApp/`), 4-Organ Sovereign AI Stack (`dolfactory v1.14`, `dthalamus v1.26`, `dbrain v3.38.1`, `liquidi.sh`), and Model Context Protocol (`2024-11-05..2026-07-28`) at `/api/mcp`.\n\n- [Full Agent Reference](/llms-full.txt)\n- [Consensus Constants JSON](/api/consensus/constants)\n- [16-Repo OSS Skills Commons](/api/dbrain/oss/commons)\n- [MCP Server](/api/mcp)\n- [Serverless DIG dApp](/dApp/index.html)\n",
            VAST_VERSION
        )
    });
    (
        StatusCode::OK,
        [(header::CONTENT_TYPE, "text/plain; charset=utf-8")],
        body,
    )
        .into_response()
}

/// `GET /llms-full.txt`
pub async fn llms_full_txt_handler(State(state): State<Arc<AppState>>) -> Response {
    let body = read_llms_doc(&state, "llms-full.txt").unwrap_or_else(|| {
        format!(
            "# Vast.Farm — Complete Agent & Farmer Reference (v{})\n\nNetwork: `{}` | DataLayer Store: `{}`\n\n## Core Endpoints\n- `POST /api/mcp`: MCP `2024-11-05..2026-07-28` (`tools/list`, `tools/call`, Two-Tier `SEP-2640` `skills/*`, bounded `<= 16` JSON-RPC batches)\n- `GET|POST /api/dbrain/grep` & `GET /api/dbrain/read`: Line-addressed `DBRAIN-CORTICAL-GREP-v1.0` discovery\n- `GET /api/dbrain/oss/commons`: 16-Repo (`230`-capsule) `OPEN_BY_CITATION` Skills Commons & `dao_escrow` maintainer vaults\n- `POST /api/dthalamus/guard/checklist` & `POST /api/dthalamus/oss/pr-gate`: Ring-0 `PRESET_OSS_GUARD_CHECKLISTS` & Clear-Sign PR governance\n- `POST /api/bags/unwind`: Permissionless Secure-The-Bag `SpendBundle` builder\n",
            VAST_VERSION, state.config.network_name, state.config.datalayer_store_id
        )
    });
    (
        StatusCode::OK,
        [(header::CONTENT_TYPE, "text/plain; charset=utf-8")],
        body,
    )
        .into_response()
}

// ============================================================================
// 3. Ring `-1` `dolfactory`, Ring `0` `dthalamus` & Ring `3` `liquidi.sh`
// ============================================================================

#[derive(Debug, Deserialize, Default)]
pub struct SniffQuery {
    #[serde(default)]
    pub payload: Option<String>,
    #[serde(default)]
    pub channel: Option<String>,
    #[serde(default)]
    pub sniff_profile: Option<String>,
}

fn record_sniff_metrics(state: &AppState, req: &OlfactorySniffRequest, quarantined: bool) {
    let prof = req
        .sniff_profile
        .as_deref()
        .unwrap_or("")
        .to_ascii_uppercase();
    let chan = req.channel.as_deref().unwrap_or("").to_ascii_lowercase();
    if prof == "FREEHAND_SKILL_IMPORT" || chan.contains("skill") {
        state
            .stack_metrics
            .dolfactory_freehand_skill_sniffs_total
            .fetch_add(1, Ordering::Relaxed);
    }
    if quarantined {
        state
            .stack_metrics
            .dolfactory_ips_quarantined_total
            .fetch_add(1, Ordering::Relaxed);
        if prof == "WORKING_FOLD_SUMMARY" || chan == "retronasal_egress" {
            state
                .stack_metrics
                .dolfactory_retronasal_fold_quarantines_total
                .fetch_add(1, Ordering::Relaxed);
        }
    }
}

/// `GET /api/dolfactory/sniff`
pub async fn dolfactory_sniff_get_handler(
    State(state): State<Arc<AppState>>,
    Query(q): Query<SniffQuery>,
) -> Response {
    let req = OlfactorySniffRequest {
        payload: q
            .payload
            .unwrap_or_else(|| "Tune CHIP-0048 PoS 2.0 k28 strength=16 varDiff=120".to_string()),
        channel: q.channel,
        sniff_profile: q.sniff_profile,
        ..Default::default()
    };
    let verdict = sniff_olfactory_frame(&req);
    record_sniff_metrics(&state, &req, verdict.quarantined);
    Json(verdict).into_response()
}

/// `POST /api/dolfactory/sniff`
pub async fn dolfactory_sniff_post_handler(
    State(state): State<Arc<AppState>>,
    Json(req): Json<OlfactorySniffRequest>,
) -> Response {
    let verdict = sniff_olfactory_frame(&req);
    record_sniff_metrics(&state, &req, verdict.quarantined);
    let status = if verdict.quarantined {
        StatusCode::UNPROCESSABLE_ENTITY
    } else {
        StatusCode::OK
    };
    (status, Json(verdict)).into_response()
}

#[derive(Debug, Deserialize, Default)]
pub struct OlfactoryGrepQuery {
    #[serde(default)]
    pub pattern: String,
    #[serde(default)]
    pub fixed_strings: bool,
    #[serde(default = "default_ignore_case")]
    pub ignore_case: bool,
}

fn default_ignore_case() -> bool {
    true
}

/// `GET /api/dolfactory/grep`
pub async fn dolfactory_grep_get_handler(Query(q): Query<OlfactoryGrepQuery>) -> Response {
    execute_dolfactory_grep(q)
}

/// `POST /api/dolfactory/grep`
pub async fn dolfactory_grep_post_handler(Json(q): Json<OlfactoryGrepQuery>) -> Response {
    execute_dolfactory_grep(q)
}

fn execute_dolfactory_grep(q: OlfactoryGrepQuery) -> Response {
    let pat = if q.pattern.trim().is_empty() {
        "OR-0".to_string()
    } else {
        q.pattern
    };
    match grep_olfactory_intelligence(&pat, q.fixed_strings, q.ignore_case) {
        Ok(matches) => Json(json!({
            "protocol": DOLFACTORY_GREP_PROTOCOL,
            "ok": true,
            "pattern": pat,
            "total_matches": matches.len(),
            "matches": matches,
        }))
        .into_response(),
        Err(err) => (
            StatusCode::UNPROCESSABLE_ENTITY,
            Json(json!({
                "protocol": DOLFACTORY_GREP_PROTOCOL,
                "ok": false,
                "error": err,
            })),
        )
            .into_response(),
    }
}

#[derive(Debug, Deserialize)]
pub struct VnoVerifyBody {
    pub frame_hex: String,
    pub hmac_hex: String,
    #[serde(default)]
    pub is_chaff: bool,
    #[serde(default)]
    pub epoch_hour: Option<u64>,
}

/// `POST /api/dolfactory/vno/verify`
pub async fn dolfactory_vno_verify_handler(
    State(state): State<Arc<AppState>>,
    Json(body): Json<VnoVerifyBody>,
) -> Response {
    let Ok(frame_bytes) = hex::decode(body.frame_hex.trim().trim_start_matches("0x")) else {
        return (
            StatusCode::BAD_REQUEST,
            Json(json!({ "error": "Malformed hex in frame_hex" })),
        )
            .into_response();
    };
    let res = verify_vno_chaff_envelope_with_epoch(
        &frame_bytes,
        state.config.auth_hmac_secret.as_bytes(),
        &body.hmac_hex,
        body.is_chaff,
        body.epoch_hour,
    );
    if res.chaff_discarded {
        state
            .stack_metrics
            .dolfactory_vno_chaff_discarded_total
            .fetch_add(1, Ordering::Relaxed);
    }
    Json(res).into_response()
}

/// `GET /api/dthalamus/quorum/verify`
pub async fn dthalamus_quorum_get_handler(State(state): State<Arc<AppState>>) -> Response {
    let (epoch, root_hash) = state
        .dl
        .read()
        .map(|g| (g.current_store.epoch, g.current_store.root_hash()))
        .unwrap_or((102, "0x0".to_string()));
    let req = MultiGatewayQuorumRequest {
        store_id: state.config.datalayer_store_id.clone(),
        singleton_amount_mojos: 1,
        min_quorum: 3,
        observations: vec![
            GatewayRootObservation {
                gateway_url: state.config.pool_url.clone(),
                root_hash: root_hash.clone(),
                epoch,
            },
            GatewayRootObservation {
                gateway_url: state.config.dbrain_public_url.clone(),
                root_hash: root_hash.clone(),
                epoch,
            },
            GatewayRootObservation {
                gateway_url: "https://data.higgs.global".to_string(),
                root_hash,
                epoch,
            },
        ],
    };
    Json(verify_multi_gateway_root_quorum(&req)).into_response()
}

/// `POST /api/dthalamus/quorum/verify`
pub async fn dthalamus_quorum_post_handler(
    State(state): State<Arc<AppState>>,
    Json(req): Json<MultiGatewayQuorumRequest>,
) -> Response {
    let res = verify_multi_gateway_root_quorum(&req);
    if !res.valid {
        state
            .stack_metrics
            .dthalamus_anti_surveillance_blocks_total
            .fetch_add(1, Ordering::Relaxed);
    }
    let status = if res.valid {
        StatusCode::OK
    } else {
        StatusCode::CONFLICT
    };
    (status, Json(res)).into_response()
}

/// `POST /api/dthalamus/provenance/grade`
pub async fn dthalamus_provenance_grade_handler(
    State(state): State<Arc<AppState>>,
    Json(req): Json<ProvenanceGradeRequest>,
) -> Response {
    state
        .stack_metrics
        .dthalamus_provenance_gradings_total
        .fetch_add(1, Ordering::Relaxed);
    Json(grade_episode_provenance(&req)).into_response()
}

/// `POST /api/dthalamus/guard/checklist`
pub async fn dthalamus_guard_checklist_handler(
    State(state): State<Arc<AppState>>,
    Json(req): Json<GuardChecklistEvalRequest>,
) -> Response {
    state
        .stack_metrics
        .dthalamus_guard_checklists_total
        .fetch_add(1, Ordering::Relaxed);
    match evaluate_guard_checklist_preset(&req) {
        Ok(receipt) => Json(receipt).into_response(),
        Err(err) => (
            StatusCode::BAD_REQUEST,
            Json(json!({ "error": err, "code": "UNKNOWN_PRESET_CAPSULE_CHECKLIST" })),
        )
            .into_response(),
    }
}

/// `POST /api/dthalamus/oss/pr-gate`
pub async fn dthalamus_oss_pr_gate_handler(
    Json(req): Json<OssUpstreamPrGateRequest>,
) -> Response {
    let decision = evaluate_oss_upstream_pr_gate(&req);
    let status = if decision.allowed {
        StatusCode::OK
    } else if decision.jsonrpc_code == -32044 {
        StatusCode::ACCEPTED
    } else {
        StatusCode::UNPROCESSABLE_ENTITY
    };
    (status, Json(decision)).into_response()
}

#[derive(Debug, Deserialize)]
pub struct ShrincsVerifyBody {
    pub member_did: String,
    #[serde(default)]
    pub previous_leaf_index: Option<u64>,
    pub proposed_leaf_index: u64,
    #[serde(default = "default_shrincs_max_leaves")]
    pub tree_max_leaves: u64,
}

fn default_shrincs_max_leaves() -> u64 {
    1_024
}

/// `POST /api/dthalamus/shrincs/verify`
pub async fn dthalamus_shrincs_verify_handler(Json(body): Json<ShrincsVerifyBody>) -> Response {
    let verdict = verify_shrincs_leaf_monotonicity(
        &body.member_did,
        body.previous_leaf_index,
        body.proposed_leaf_index,
        body.tree_max_leaves,
    );
    let status = if verdict.allowed {
        StatusCode::OK
    } else {
        StatusCode::CONFLICT
    };
    (status, Json(verdict)).into_response()
}

#[derive(Debug, Deserialize, Default)]
pub struct AutopriceQuery {
    #[serde(default)]
    pub title: Option<String>,
    #[serde(default)]
    pub organ: Option<String>,
    #[serde(default)]
    pub derivation_tokens: Option<u64>,
    #[serde(default)]
    pub turns: Option<u64>,
    #[serde(default)]
    pub open_by_citation: Option<bool>,
}

/// `GET /api/liquidish/pricing/auto`
pub async fn liquidish_autoprice_get_handler(Query(q): Query<AutopriceQuery>) -> Response {
    let organ_tag = format!("organ:{}", q.organ.unwrap_or_else(|| "cortical".to_string()));
    let mut tags = vec![
        organ_tag,
        format!("derivation-tokens:{}", q.derivation_tokens.unwrap_or(45_000)),
        format!("turns:{}", q.turns.unwrap_or(6)),
    ];
    if q.open_by_citation == Some(true) {
        tags.push("open-by-citation".to_string());
        tags.push("price-dig:0".to_string());
    }
    let req = LiquidishAutoPriceRequest {
        title: q
            .title
            .unwrap_or_else(|| "Chia 3.0 PoS 2.0 Adaptive Harvester Skill".to_string()),
        content: "Tunes CHIP-0048 plot strength and signage-point batching.".to_string(),
        lobe: Some("procedural".to_string()),
        tags,
        visibility: Some("PUBLIC_SHARED_CORTEX".to_string()),
        biba_tainted: false,
    };
    Json(compute_liquidish_auto_price(&req)).into_response()
}

/// `POST /api/liquidish/pricing/auto`
pub async fn liquidish_autoprice_post_handler(
    Json(req): Json<LiquidishAutoPriceRequest>,
) -> Response {
    Json(compute_liquidish_auto_price(&req)).into_response()
}
