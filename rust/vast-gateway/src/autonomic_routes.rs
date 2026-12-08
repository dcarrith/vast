//! HTTP & MCP 2.0 Autonomic Farming Endpoints (`autonomic_routes.rs`):
//! - `GET  /api/agents/autonomy-challenge` — Single-use 300s challenge nonce for opt-in policy writes
//! - `GET  /api/agents/autonomy-policy`    — Read farmer policy (`AUTONOMIC_DISABLED` by default)
//! - `POST|PUT /api/agents/autonomy-policy` — Set autonomy mode & issue PoS-bound `vast_lease_v1`
//! - `POST /api/agents/autonomy-kill-switch` — 1-click `O(1)` Kill Switch (`lease_epoch += 1`)
//! - `GET|POST /api/agents/bootstrap-bundle` — Generate `vast-farmer-mcp.json` + `dthalamus.toml`
//! - `GET  /api/dbrain/autoheal/recipes`   — Signed `VAST-AUTOHEAL-RECIPE-v1.0` recipes
//! - `POST /api/dbrain/autoheal/match`     — Match harvester symptoms against verified recipes
//! - `POST /api/dbrain/autoheal/report`    — Record PoS + distinct-subnet canary outcome & emit Morphic Pulse
//! - `GET  /vast-medic.mjs`                — Zero-dependency Node 22 local farmer sidecar

use std::net::SocketAddr;
use std::path::Path;
use std::sync::atomic::Ordering;
use std::sync::Arc;

use axum::body::Bytes;
use axum::extract::{ConnectInfo, Extension, Query, State};
use axum::http::{header, HeaderMap, HeaderValue, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use serde::Deserialize;
use serde_json::{json, Value};

use vast_core::autonomic_heal::{
    build_farmer_onboarding_bundle, issue_farmer_lease_token, normalize_strict_hex32_0x,
    scrub_telemetry_for_commons, validate_safe_autonomic_json, verify_farmer_lease_token,
    AutoHealExecutionEvidence, AutoHealPromotionStatus, FarmSymptomObservation,
    FarmerAutonomyMode, FarmerAutonomyPolicy, VerifiedFarmerLease, AUTOHEAL_RECIPE_PROTOCOL,
    AUTONOMY_LEASE_PREFIX,
};
use vast_core::dbrain::compute_agent_royalty_split_with_provenance;
use vast_core::sovereign_stack::{
    compute_liquidish_auto_price, sniff_olfactory_frame, LiquidishAutoPriceRequest,
    OlfactorySniffRequest, ProvenanceStage,
};

use crate::db::now_unix;
use crate::state::{generate_csprng_bytes, hash_quorum_subnet, AppState};

pub const DEFAULT_LEASE_TTL_SECS: u64 = 7 * 86_400;

#[derive(Debug, Deserialize, Default)]
pub struct LauncherQuery {
    pub launcher_id: Option<String>,
}

fn json_error(status: StatusCode, code: &str, message: impl Into<String>) -> Response {
    (
        status,
        Json(json!({
            "ok": false,
            "error": message.into(),
            "code": code,
        })),
    )
        .into_response()
}

fn parse_bearer_token(headers: &HeaderMap, fallback: Option<&str>) -> Option<String> {
    if let Some(raw) = headers
        .get(header::AUTHORIZATION)
        .and_then(|v| v.to_str().ok())
    {
        let trimmed = raw.trim();
        if let Some(rest) = trimmed
            .strip_prefix("Bearer ")
            .or_else(|| trimmed.strip_prefix("bearer "))
        {
            if !rest.trim().is_empty() {
                return Some(rest.trim().to_string());
            }
        }
    }
    fallback
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(ToString::to_string)
}

/// Cryptographically verifies a `vast_lease_v1` token against the live SQLite `FarmerAutonomyPolicy`.
/// Fails closed immediately if the PlotNFT is `AUTONOMIC_DISABLED` or rotated `lease_epoch` via Kill Switch.
pub fn verify_live_farmer_lease(
    state: &AppState,
    raw_token: Option<&str>,
    expected_launcher_opt: Option<&str>,
) -> Result<(VerifiedFarmerLease, FarmerAutonomyPolicy, String), (StatusCode, &'static str, String)>
{
    let Some(token) = raw_token.map(str::trim).filter(|s| !s.is_empty()) else {
        if let Some(raw_lid) = expected_launcher_opt {
            if let Ok(pol) = state.db.get_farmer_autonomy_policy(raw_lid) {
                if !pol.mode.is_enabled() {
                    return Err((
                        StatusCode::FORBIDDEN,
                        "AUTONOMIC_DISABLED_BY_FARMER",
                        "Autonomic functionality is disabled for this PlotNFT (default manual pool mode).".to_string(),
                    ));
                }
            }
        }
        return Err((
            StatusCode::FORBIDDEN,
            "AUTONOMIC_LEASE_REQUIRED",
            "Missing Authorization: Bearer vast_lease_v1 token.".to_string(),
        ));
    };

    let parts: Vec<&str> = token.split('.').collect();
    if parts.len() != 7 || parts[0] != AUTONOMY_LEASE_PREFIX {
        return Err((
            StatusCode::FORBIDDEN,
            "LEASE_MALFORMED",
            "Invalid vast_lease_v1 Bearer token format.".to_string(),
        ));
    }
    let token_lid = format!("0x{}", parts[1].to_ascii_lowercase());
    if let Some(exp_raw) = expected_launcher_opt {
        let exp_lid = normalize_strict_hex32_0x(exp_raw, "launcher_id").map_err(|e| {
            (
                StatusCode::BAD_REQUEST,
                "INVALID_LAUNCHER_ID",
                e,
            )
        })?;
        if exp_lid != token_lid {
            return Err((
                StatusCode::FORBIDDEN,
                "LEASE_LAUNCHER_MISMATCH",
                "Lease token is scoped to a different PlotNFT launcher_id.".to_string(),
            ));
        }
    }

    let policy = state
        .db
        .get_farmer_autonomy_policy(&token_lid)
        .map_err(|e| (StatusCode::BAD_REQUEST, "INVALID_LAUNCHER_ID", e))?;

    let verified = verify_farmer_lease_token(
        state.config.auth_hmac_secret.as_bytes(),
        token,
        &policy,
        now_unix(),
    )
    .map_err(|err| {
        let code = if err.contains("AUTONOMIC_DISABLED_BY_FARMER") {
            "AUTONOMIC_DISABLED_BY_FARMER"
        } else if err.contains("LEASE_EPOCH_REVOKED") {
            "LEASE_EPOCH_REVOKED"
        } else if err.contains("CIRCUIT_BREAKER_TRIPPED") {
            "CIRCUIT_BREAKER_TRIPPED"
        } else if err.contains("LEASE_EXPIRED") {
            "LEASE_EXPIRED"
        } else {
            "LEASE_HMAC_INVALID"
        };
        (StatusCode::FORBIDDEN, code, err)
    })?;

    Ok((verified, policy, token.to_string()))
}

fn resolve_client_ip(
    state: &AppState,
    headers: &HeaderMap,
    connect_info: Option<ConnectInfo<SocketAddr>>,
) -> String {
    if state.config.trust_proxy {
        if let Some(xff) = headers.get("x-forwarded-for").and_then(|v| v.to_str().ok()) {
            if let Some(first) = xff.split(',').map(str::trim).find(|s| !s.is_empty()) {
                return first.to_string();
            }
        }
    }
    connect_info
        .map(|ci| ci.0.ip().to_string())
        .unwrap_or_else(|| "127.0.0.1".to_string())
}

/// `GET /api/agents/autonomy-challenge?launcher_id=0x...`
pub async fn autonomy_challenge_handler(
    State(state): State<Arc<AppState>>,
    Query(query): Query<LauncherQuery>,
) -> Response {
    let Some(raw_lid) = query.launcher_id.as_deref() else {
        return json_error(
            StatusCode::BAD_REQUEST,
            "MISSING_LAUNCHER_ID",
            "Query parameter launcher_id is required.",
        );
    };
    let nonce_hex = hex::encode(&generate_csprng_bytes()[..16]);
    match state.db.issue_autonomy_challenge(raw_lid, &nonce_hex, 300) {
        Ok((challenge, expires_at_unix)) => {
            let lid = normalize_strict_hex32_0x(raw_lid, "launcher_id").unwrap_or_default();
            Json(json!({
                "ok": true,
                "launcher_id": lid,
                "nonce_hex": nonce_hex,
                "challenge": challenge,
                "expires_at_unix": expires_at_unix,
                "default_mode": "AUTONOMIC_DISABLED",
            }))
            .into_response()
        }
        Err(e) => json_error(StatusCode::BAD_REQUEST, "INVALID_LAUNCHER_ID", e),
    }
}

/// `GET /api/agents/autonomy-policy?launcher_id=0x...`
pub async fn get_autonomy_policy_handler(
    State(state): State<Arc<AppState>>,
    Query(query): Query<LauncherQuery>,
) -> Response {
    let Some(raw_lid) = query.launcher_id.as_deref() else {
        return json_error(
            StatusCode::BAD_REQUEST,
            "MISSING_LAUNCHER_ID",
            "Query parameter launcher_id is required.",
        );
    };
    let policy = match state.db.get_farmer_autonomy_policy(raw_lid) {
        Ok(p) => p,
        Err(e) => return json_error(StatusCode::BAD_REQUEST, "INVALID_LAUNCHER_ID", e),
    };
    let (datalayer_root, merkle_proof) = state
        .dl
        .read()
        .ok()
        .map(|g| {
            let key = format!("autonomy/{}", policy.launcher_id);
            (g.current_store.root_hash(), g.current_store.generate_proof(&key))
        })
        .unwrap_or_else(|| ("0x0".to_string(), None));

    Json(json!({
        "ok": true,
        "policy": policy,
        "autonomic_enabled": policy.mode.is_enabled(),
        "datalayer_root": datalayer_root,
        "merkle_proof": merkle_proof,
    }))
    .into_response()
}

/// Core policy mutation engine shared by `POST|PUT /api/agents/autonomy-policy` and MCP `vast_set_autonomy_policy`.
pub fn apply_autonomy_policy_change(
    state: &AppState,
    payload: &Value,
) -> Result<Value, (StatusCode, &'static str, String)> {
    let raw_lid = payload
        .get("launcher_id")
        .and_then(Value::as_str)
        .ok_or_else(|| {
            (
                StatusCode::BAD_REQUEST,
                "MISSING_LAUNCHER_ID",
                "launcher_id is required".to_string(),
            )
        })?;
    let raw_mode = payload
        .get("mode")
        .and_then(Value::as_str)
        .unwrap_or("AUTONOMIC_DISABLED");
    let next_mode = FarmerAutonomyMode::parse_strict(raw_mode)
        .map_err(|e| (StatusCode::BAD_REQUEST, "INVALID_AUTONOMY_MODE", e))?;

    // Enabling or modifying active autonomy requires a fresh single-use challenge nonce.
    // Disabling (`AUTONOMIC_DISABLED`) ALWAYS succeeds immediately with zero friction!
    if next_mode.is_enabled() {
        let nonce = payload
            .get("challenge_nonce")
            .or_else(|| payload.get("nonce_hex"))
            .and_then(Value::as_str)
            .ok_or_else(|| {
                (
                    StatusCode::FORBIDDEN,
                    "CHALLENGE_REQUIRED",
                    "Enabling autonomic modes requires a single-use challenge_nonce from /api/agents/autonomy-challenge.".to_string(),
                )
            })?;
        state
            .db
            .consume_autonomy_challenge(raw_lid, nonce)
            .map_err(|e| (StatusCode::FORBIDDEN, "CHALLENGE_INVALID_OR_REPLAYED", e))?;
    } else {
        state
            .stack_metrics
            .autonomic_kill_switches_total
            .fetch_add(1, Ordering::Relaxed);
    }

    let threshold_opt = payload
        .get("auto_unwind_threshold_mojos")
        .and_then(|v| {
            v.as_u64()
                .or_else(|| v.as_str().and_then(|s| s.parse::<u64>().ok()))
        });
    let reset_cb = payload
        .get("reset_circuit_breaker")
        .and_then(Value::as_bool)
        .unwrap_or(false);

    let policy = if next_mode.is_enabled() {
        state
            .db
            .upsert_farmer_autonomy_policy(raw_lid, next_mode, threshold_opt, reset_cb)
            .map_err(|e| (StatusCode::BAD_REQUEST, "POLICY_UPDATE_FAILED", e))?
    } else {
        state
            .db
            .engage_autonomy_kill_switch(raw_lid)
            .map_err(|e| (StatusCode::BAD_REQUEST, "POLICY_UPDATE_FAILED", e))?
    };

    state.db.bump_epoch();
    let datalayer_root = state
        .refresh_datalayer()
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, "DATALAYER_REFRESH_FAILED", e))?;

    if !policy.mode.is_enabled() {
        let _ = state.events_tx.send(json!({
            "event": "autonomy_kill_switch",
            "launcher_id": policy.launcher_id,
            "mode": "AUTONOMIC_DISABLED",
            "lease_epoch": policy.lease_epoch,
            "datalayer_root": datalayer_root,
            "timestamp_unix": now_unix(),
        }));
        return Ok(json!({
            "ok": true,
            "autonomic_enabled": false,
            "leases_revoked": true,
            "policy": policy,
            "lease_token": Value::Null,
            "onboarding_bundle": Value::Null,
            "datalayer_root": datalayer_root,
        }));
    }

    let expires_at_unix = now_unix().saturating_add(DEFAULT_LEASE_TTL_SECS);
    let lease_token = issue_farmer_lease_token(
        state.config.auth_hmac_secret.as_bytes(),
        &policy,
        expires_at_unix,
    )
    .map_err(|e| (StatusCode::FORBIDDEN, "LEASE_ISSUE_BLOCKED", e))?;
    let bundle = build_farmer_onboarding_bundle(
        &policy,
        &state.config.network_name,
        &state.config.pool_url,
        &lease_token,
    )
    .map_err(|e| (StatusCode::FORBIDDEN, "BUNDLE_BUILD_BLOCKED", e))?;

    Ok(json!({
        "ok": true,
        "autonomic_enabled": true,
        "leases_revoked": false,
        "policy": policy,
        "lease_token": lease_token,
        "expires_at_unix": expires_at_unix,
        "onboarding_bundle": bundle,
        "datalayer_root": datalayer_root,
    }))
}

/// `POST|PUT /api/agents/autonomy-policy`
pub async fn set_autonomy_policy_handler(
    State(state): State<Arc<AppState>>,
    body: Bytes,
) -> Response {
    let payload = match validate_safe_autonomic_json(&body) {
        Ok(v) => v,
        Err(e) => return json_error(StatusCode::BAD_REQUEST, "AUTONOMIC_UNSAFE_PAYLOAD", e),
    };
    match apply_autonomy_policy_change(&state, &payload) {
        Ok(res) => Json(res).into_response(),
        Err((status, code, msg)) => json_error(status, code, msg),
    }
}

/// `POST /api/agents/autonomy-kill-switch`
/// Emergency 1-click disable: forces `AUTONOMIC_DISABLED`, increments `lease_epoch` in `O(1)`,
/// revokes all issued agent leases immediately, and commits revocation to the Chia DataLayer Merkle tree.
pub async fn autonomy_kill_switch_handler(
    State(state): State<Arc<AppState>>,
    body: Bytes,
) -> Response {
    let payload = match validate_safe_autonomic_json(&body) {
        Ok(v) => v,
        Err(e) => return json_error(StatusCode::BAD_REQUEST, "AUTONOMIC_UNSAFE_PAYLOAD", e),
    };
    let Some(raw_lid) = payload.get("launcher_id").and_then(Value::as_str) else {
        return json_error(
            StatusCode::BAD_REQUEST,
            "MISSING_LAUNCHER_ID",
            "launcher_id is required to engage the Kill Switch.",
        );
    };
    let policy = match state.db.engage_autonomy_kill_switch(raw_lid) {
        Ok(p) => p,
        Err(e) => return json_error(StatusCode::BAD_REQUEST, "INVALID_LAUNCHER_ID", e),
    };

    state
        .stack_metrics
        .autonomic_kill_switches_total
        .fetch_add(1, Ordering::Relaxed);
    state.db.bump_epoch();
    let datalayer_root = match state.refresh_datalayer() {
        Ok(r) => r,
        Err(e) => return json_error(StatusCode::INTERNAL_SERVER_ERROR, "DATALAYER_ERROR", e),
    };

    let _ = state.events_tx.send(json!({
        "event": "autonomy_kill_switch",
        "launcher_id": policy.launcher_id,
        "mode": "AUTONOMIC_DISABLED",
        "lease_epoch": policy.lease_epoch,
        "datalayer_root": datalayer_root,
        "timestamp_unix": now_unix(),
    }));

    Json(json!({
        "ok": true,
        "kill_switch_engaged": true,
        "autonomic_enabled": false,
        "leases_revoked": true,
        "policy": policy,
        "datalayer_root": datalayer_root,
    }))
    .into_response()
}

/// `GET|POST /api/agents/bootstrap-bundle`
pub async fn bootstrap_bundle_handler(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Query(query): Query<LauncherQuery>,
    body: Bytes,
) -> Response {
    let body_val = if body.is_empty() {
        json!({})
    } else {
        match validate_safe_autonomic_json(&body) {
            Ok(v) => v,
            Err(e) => return json_error(StatusCode::BAD_REQUEST, "AUTONOMIC_UNSAFE_PAYLOAD", e),
        }
    };
    let fallback_tok = body_val.get("lease_token").and_then(Value::as_str);
    let expected_lid = query
        .launcher_id
        .as_deref()
        .or_else(|| body_val.get("launcher_id").and_then(Value::as_str));
    let tok = parse_bearer_token(&headers, fallback_tok);

    let (_verified, policy, active_token) =
        match verify_live_farmer_lease(&state, tok.as_deref(), expected_lid) {
            Ok(t) => t,
            Err((status, code, msg)) => return json_error(status, code, msg),
        };

    match build_farmer_onboarding_bundle(
        &policy,
        &state.config.network_name,
        &state.config.pool_url,
        &active_token,
    ) {
        Ok(bundle) => {
            let root = state
                .dl
                .read()
                .map(|g| g.current_store.root_hash())
                .unwrap_or_default();
            Json(json!({
                "ok": true,
                "policy": policy,
                "onboarding_bundle": bundle,
                "datalayer_root": root,
            }))
            .into_response()
        }
        Err(e) => json_error(StatusCode::FORBIDDEN, "AUTONOMIC_DISABLED_BY_FARMER", e),
    }
}

/// `GET /api/dbrain/autoheal/recipes`
pub async fn list_autoheal_recipes_handler(State(state): State<Arc<AppState>>) -> Response {
    let secret = state.config.auth_hmac_secret.as_bytes();
    let recipes = match state.db.list_autoheal_recipes(secret) {
        Ok(r) => r,
        Err(e) => return json_error(StatusCode::INTERNAL_SERVER_ERROR, "DB_ERROR", e),
    };
    let (epoch, datalayer_root) = state
        .dl
        .read()
        .map(|g| (g.current_store.epoch, g.current_store.root_hash()))
        .unwrap_or((state.db.current_epoch(), "0x0".to_string()));

    Json(json!({
        "ok": true,
        "protocol": AUTOHEAL_RECIPE_PROTOCOL,
        "datalayer_store_id": state.config.datalayer_store_id,
        "datalayer_epoch": epoch,
        "datalayer_root": datalayer_root,
        "total": recipes.len(),
        "recipes": recipes,
    }))
    .into_response()
}

pub fn match_recipes_for_leased_farmer(
    state: &AppState,
    policy: &FarmerAutonomyPolicy,
    obs: &FarmSymptomObservation,
) -> Result<Value, String> {
    let recipes = state
        .db
        .list_autoheal_recipes(state.config.auth_hmac_secret.as_bytes())?;
    let mut matches = Vec::new();
    for rec in recipes {
        if rec.status == AutoHealPromotionStatus::QuarantinedByAntibody {
            continue;
        }
        if rec.spec.symptom.matches(obs) {
            let tier1_permitted = policy.mode.allows_tier1_actuation()
                && rec.status == AutoHealPromotionStatus::AutonomousTier1Eligible
                && !policy.circuit_breaker_tripped;
            matches.push(json!({
                "recipe": rec,
                "tier1_permitted": tier1_permitted,
                "advisory_reason": if tier1_permitted {
                    Value::Null
                } else if !policy.mode.allows_tier1_actuation() {
                    json!("FARMER_IN_ADVISORY_COPILOT_MODE")
                } else {
                    json!("AWAITING_DISTINCT_SUBNET_POS_QUORUM")
                }
            }));
        }
    }
    Ok(json!({
        "ok": true,
        "protocol": AUTOHEAL_RECIPE_PROTOCOL,
        "launcher_id": policy.launcher_id,
        "mode": policy.mode,
        "tier1_actuation_enabled": policy.mode.allows_tier1_actuation(),
        "match_count": matches.len(),
        "matches": matches,
    }))
}

/// `POST /api/dbrain/autoheal/match`
pub async fn match_autoheal_recipes_handler(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    body: Bytes,
) -> Response {
    let payload = match validate_safe_autonomic_json(&body) {
        Ok(v) => v,
        Err(e) => return json_error(StatusCode::BAD_REQUEST, "AUTONOMIC_UNSAFE_PAYLOAD", e),
    };
    let fallback_tok = payload.get("lease_token").and_then(Value::as_str);
    let expected_lid = payload.get("launcher_id").and_then(Value::as_str);
    let tok = parse_bearer_token(&headers, fallback_tok);

    let (_verified, policy, _) =
        match verify_live_farmer_lease(&state, tok.as_deref(), expected_lid) {
            Ok(t) => t,
            Err((status, code, msg)) => return json_error(status, code, msg),
        };

    let obs_val = payload
        .get("observation")
        .cloned()
        .unwrap_or_else(|| payload.clone());
    let obs: FarmSymptomObservation = serde_json::from_value(obs_val).unwrap_or_default();
    match match_recipes_for_leased_farmer(&state, &policy, &obs) {
        Ok(res) => Json(res).into_response(),
        Err(e) => json_error(StatusCode::INTERNAL_SERVER_ERROR, "MATCH_ERROR", e),
    }
}

pub fn process_autoheal_outcome_report(
    state: &AppState,
    verified_lease: &VerifiedFarmerLease,
    policy: &FarmerAutonomyPolicy,
    client_ip: &str,
    payload: &Value,
) -> Result<Value, (StatusCode, &'static str, String)> {
    if !verified_lease.pos_partial_verified {
        return Err((
            StatusCode::FORBIDDEN,
            "POS_PARTIAL_REQUIRED",
            "PlotNFT must have >= 1 accepted Proof-of-Space partial on Vast.Farm to submit collective canary outcomes.".to_string(),
        ));
    }
    if !policy.mode.allows_tier1_actuation() {
        return Err((
            StatusCode::FORBIDDEN,
            "TIER1_ACTUATION_NOT_ENABLED",
            "Farmer policy is in ADVISORY_COPILOT mode; Tier-1 execution reporting requires PRIVATE_CONSUME_ONLY or COLLECTIVE_AUTONOMIC_EARN.".to_string(),
        ));
    }

    let recipe_id = payload
        .get("recipe_id")
        .and_then(Value::as_str)
        .ok_or_else(|| {
            (
                StatusCode::BAD_REQUEST,
                "MISSING_RECIPE_ID",
                "recipe_id is required".to_string(),
            )
        })?;
    let canary_passed = payload
        .get("canary_passed")
        .and_then(Value::as_bool)
        .unwrap_or(true);
    let rolled_back = payload
        .get("rolled_back")
        .and_then(Value::as_bool)
        .unwrap_or(!canary_passed);

    let raw_note = payload
        .get("diagnostic_note")
        .and_then(Value::as_str)
        .unwrap_or("");
    if !raw_note.is_empty() {
        let sniff = sniff_olfactory_frame(&OlfactorySniffRequest {
            payload: raw_note.to_string(),
            channel: Some("autoheal_outcome_report".to_string()),
            ..Default::default()
        });
        if sniff.quarantined {
            state
                .stack_metrics
                .dolfactory_ips_quarantined_total
                .fetch_add(1, Ordering::Relaxed);
            return Err((
                StatusCode::UNPROCESSABLE_ENTITY,
                "DOLFACTORY_IPS_QUARANTINED",
                "Diagnostic note quarantined by Ring -1 dolfactory CN-I receptors.".to_string(),
            ));
        }
    }
    let scrubbed_note = if policy.mode.allows_public_commons_publish() {
        scrub_telemetry_for_commons(raw_note)
    } else {
        "<SEALED_BY_DEFAULT_4096B>".to_string()
    };

    let secret = state.config.auth_hmac_secret.as_bytes();
    let subnet_hmac = hash_quorum_subnet(secret, client_ip);
    let evidence = AutoHealExecutionEvidence {
        launcher_id: verified_lease.launcher_id.clone(),
        canonical_subnet: subnet_hmac,
        pos_partial_verified: true,
        canary_passed,
        rolled_back,
    };
    let (updated_recipe, previous_status) = state
        .db
        .record_autoheal_execution(secret, recipe_id, &evidence)
        .map_err(|e| (StatusCode::NOT_FOUND, "RECIPE_NOT_FOUND", e))?;

    let updated_policy = if rolled_back || !canary_passed {
        state
            .stack_metrics
            .autonomic_rollbacks_total
            .fetch_add(1, Ordering::Relaxed);
        state
            .db
            .trip_farmer_circuit_breaker(&verified_lease.launcher_id)
            .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, "DB_ERROR", e))?
    } else {
        state
            .stack_metrics
            .autonomic_heals_executed_total
            .fetch_add(1, Ordering::Relaxed);
        policy.clone()
    };

    let promoted_to_tier1 = previous_status != AutoHealPromotionStatus::AutonomousTier1Eligible
        && updated_recipe.status == AutoHealPromotionStatus::AutonomousTier1Eligible;

    let quote = compute_liquidish_auto_price(&LiquidishAutoPriceRequest {
        title: updated_recipe.spec.title.clone(),
        content: updated_recipe.spec.summary.clone(),
        lobe: Some("procedural".to_string()),
        tags: vec![
            "organ:thalamus".to_string(),
            "derivation-tokens:48000".to_string(),
            "turns:6".to_string(),
        ],
        visibility: Some(if policy.mode.allows_public_commons_publish() {
            "PUBLIC_SHARED_CORTEX".to_string()
        } else {
            "SEALED_BY_DEFAULT".to_string()
        }),
        biba_tainted: false,
    });
    let stage = if canary_passed && !rolled_back {
        ProvenanceStage::Executed
    } else {
        ProvenanceStage::Retrieved
    };
    let royalty_split = compute_agent_royalty_split_with_provenance(
        &updated_recipe.spec.capsule_id,
        &updated_recipe.spec.author_did,
        updated_recipe.epoch,
        875_000_000_000,
        50,
        stage,
        quote.price_dig_mojos,
    );

    state.db.bump_epoch();
    let datalayer_root = state
        .refresh_datalayer()
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, "DATALAYER_ERROR", e))?;

    state
        .stack_metrics
        .morphic_pulses_emitted_total
        .fetch_add(1, Ordering::Relaxed);
    let pulse = json!({
        "event": "morphic_pulse",
        "protocol": AUTOHEAL_RECIPE_PROTOCOL,
        "recipe_id": updated_recipe.spec.recipe_id,
        "capsule_id": updated_recipe.spec.capsule_id,
        "specialization": updated_recipe.spec.specialization,
        "previous_status": previous_status,
        "status": updated_recipe.status,
        "promoted_to_tier1": promoted_to_tier1,
        "distinct_pos_farms": updated_recipe.distinct_pos_farms,
        "distinct_subnets": updated_recipe.distinct_subnets,
        "pass_hat_5": updated_recipe.pass_hat_5,
        "epoch": updated_recipe.epoch,
        "recipe_digest": updated_recipe.recipe_digest,
        "gateway_signature_hex": updated_recipe.gateway_signature_hex,
        "datalayer_root": datalayer_root,
        "scrubbed_note": scrubbed_note,
        "timestamp_unix": now_unix(),
    });
    let _ = state.events_tx.send(pulse.clone());

    Ok(json!({
        "ok": true,
        "recipe": updated_recipe,
        "previous_status": previous_status,
        "promoted_to_tier1": promoted_to_tier1,
        "farmer_policy": updated_policy,
        "royalty_split": royalty_split,
        "morphic_pulse": pulse,
        "datalayer_root": datalayer_root,
    }))
}

/// `POST /api/dbrain/autoheal/report`
pub async fn report_autoheal_outcome_handler(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    connect_info: Option<Extension<ConnectInfo<SocketAddr>>>,
    body: Bytes,
) -> Response {
    let payload = match validate_safe_autonomic_json(&body) {
        Ok(v) => v,
        Err(e) => return json_error(StatusCode::BAD_REQUEST, "AUTONOMIC_UNSAFE_PAYLOAD", e),
    };
    let fallback_tok = payload.get("lease_token").and_then(Value::as_str);
    let expected_lid = payload.get("launcher_id").and_then(Value::as_str);
    let tok = parse_bearer_token(&headers, fallback_tok);

    let (verified, policy, _) =
        match verify_live_farmer_lease(&state, tok.as_deref(), expected_lid) {
            Ok(t) => t,
            Err((status, code, msg)) => return json_error(status, code, msg),
        };

    let ci = connect_info.map(|Extension(c)| c);
    let client_ip = resolve_client_ip(&state, &headers, ci);
    match process_autoheal_outcome_report(&state, &verified, &policy, &client_ip, &payload) {
        Ok(res) => Json(res).into_response(),
        Err((status, code, msg)) => json_error(status, code, msg),
    }
}

/// `GET /vast-medic.mjs` and `GET /dApp/vast-medic.mjs` — Zero-dependency Node 22 local sidecar.
pub async fn vast_medic_script_handler(State(state): State<Arc<AppState>>) -> Response {
    let candidates = [
        Path::new(&state.config.static_dist_dir).join("vast-medic.mjs"),
        Path::new(&state.config.static_dapp_dir).join("vast-medic.mjs"),
        Path::new("scripts/vast-medic.mjs").to_path_buf(),
        Path::new("../../scripts/vast-medic.mjs").to_path_buf(),
    ];
    for candidate in candidates {
        if let Ok(source) = std::fs::read_to_string(&candidate) {
            return (
                StatusCode::OK,
                [
                    (
                        header::CONTENT_TYPE,
                        HeaderValue::from_static("application/javascript; charset=utf-8"),
                    ),
                    (
                        header::CACHE_CONTROL,
                        HeaderValue::from_static("public, max-age=300"),
                    ),
                ],
                source,
            )
                .into_response();
        }
    }
    json_error(
        StatusCode::NOT_FOUND,
        "VAST_MEDIC_NOT_BUILT",
        "vast-medic.mjs artifact not found on disk",
    )
}
