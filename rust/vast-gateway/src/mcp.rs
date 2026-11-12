//! Streamable HTTP Telemetry (`GET /api/stream`) & Model Context Protocol (`2025-03-26`) Server (`POST /api/mcp`).

use std::convert::Infallible;
use std::sync::Arc;
use std::time::Duration;

use axum::body::Body;
use axum::extract::{Query, State};
use axum::http::{header, HeaderValue, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use futures_util::StreamExt;
use serde::Deserialize;
use serde_json::{json, Value};
use tokio_stream::wrappers::BroadcastStream;

use vast_core::bag::build_unwind_plan;
use vast_core::dbrain::{
    attest_quorum_epoch, chip0059_decentralization_matrix, derive_mips_vault_puzzle_hash,
    mint_dbrain_capsule, CognitiveLobe, PoolAgentRecord, QuorumAttestationRequest,
    DBRAIN_PROTOCOL_VERSION,
};
use vast_core::merkle::{verify_merkle_proof, MerkleProof};
use vast_core::pos2::{simulate_pos2, Pos2SimRequest};

use crate::db::now_unix;
use crate::state::{AppState, VAST_VERSION};

#[derive(Debug, Deserialize)]
pub struct StreamQuery {
    pub frames: Option<usize>,
}

/// Unbuffered Streamable HTTP NDJSON telemetry (`GET /api/stream`).
/// Supports `?frames=N` so automated tests and CLI tools can deterministically consume `N` frames.
pub async fn stream_handler(
    State(state): State<Arc<AppState>>,
    Query(query): Query<StreamQuery>,
) -> Response {
    let max_frames = query.frames.unwrap_or(usize::MAX).max(1);
    let root_hash = state
        .dl
        .read()
        .map(|g| g.current_store.root_hash())
        .unwrap_or_default();
    let epoch = state.db.current_epoch();
    let recent = state.db.recent_partials(3).unwrap_or_default();
    let height = state
        .telemetry
        .read()
        .map(|t| t.live_blockchain_height)
        .unwrap_or(5_413_218);

    let hello_frame = json!({
        "event": "hello",
        "service": "vast-gateway",
        "version": VAST_VERSION,
        "protocol": "streamable-ndjson",
        "epoch": epoch,
        "datalayer_root": root_hash,
        "blockchain_height": height,
        "recent_partials": recent,
        "timestamp_unix": now_unix(),
    });

    let mut initial_frames = vec![format!("{}\n", hello_frame)];
    if max_frames > 1 && query.frames.is_some() {
        // When `?frames=N` is explicitly requested, emit immediate deterministic telemetry frames
        // so callers do not block waiting on background intervals.
        for idx in 1..max_frames.min(5) {
            let synth = json!({
                "event": "telemetry_tick",
                "seq": idx,
                "epoch": epoch,
                "datalayer_root": root_hash,
                "pos2_ready": true,
                "timestamp_unix": now_unix(),
            });
            initial_frames.push(format!("{}\n", synth));
        }
    }

    let initial_len = initial_frames.len();
    let initial_stream =
        futures_util::stream::iter(initial_frames.into_iter().map(Ok::<String, Infallible>));

    let body = if initial_len >= max_frames {
        Body::from_stream(initial_stream)
    } else {
        let remaining = max_frames - initial_len;
        let rx = state.events_tx.subscribe();
        let live_stream = BroadcastStream::new(rx)
            .filter_map(|msg| async move {
                match msg {
                    Ok(val) => Some(Ok::<String, Infallible>(format!("{}\n", val))),
                    Err(_) => None,
                }
            })
            .take(remaining);
        let ticker = futures_util::stream::unfold(0u64, |seq| async move {
            tokio::time::sleep(Duration::from_secs(15)).await;
            let frame = json!({
                "event": "keepalive",
                "seq": seq + 1,
                "timestamp_unix": now_unix(),
            });
            Some((Ok::<String, Infallible>(format!("{}\n", frame)), seq + 1))
        });
        let merged = futures_util::stream::select(live_stream, ticker).take(remaining);
        Body::from_stream(initial_stream.chain(merged))
    };

    let mut resp = Response::new(body);
    *resp.status_mut() = StatusCode::OK;
    let headers = resp.headers_mut();
    headers.insert(
        header::CONTENT_TYPE,
        HeaderValue::from_static("application/x-ndjson; charset=utf-8"),
    );
    headers.insert(
        header::CACHE_CONTROL,
        HeaderValue::from_static("no-cache, no-transform"),
    );
    headers.insert(
        "X-Accel-Buffering",
        HeaderValue::from_static("no"),
    );
    resp
}

/// Informational descriptor on `GET /api/mcp`.
pub async fn mcp_info_handler(State(state): State<Arc<AppState>>) -> impl IntoResponse {
    Json(json!({
        "protocol": "Model Context Protocol",
        "protocolVersion": "2025-03-26",
        "transport": "streamable-http",
        "serverInfo": {
            "name": "vast-farm-mcp",
            "version": VAST_VERSION
        },
        "datalayerStoreId": state.config.datalayer_store_id,
        "dbrainProtocol": DBRAIN_PROTOCOL_VERSION,
        "tools": mcp_tools_schema()
    }))
}

/// JSON-RPC 2.0 Model Context Protocol (`2025-03-26`) handler (`POST /api/mcp`).
pub async fn mcp_rpc_handler(
    State(state): State<Arc<AppState>>,
    Json(payload): Json<Value>,
) -> Response {
    let id = payload.get("id").cloned().unwrap_or(Value::Null);
    let method = payload
        .get("method")
        .and_then(Value::as_str)
        .unwrap_or_default();
    let params = payload.get("params").cloned().unwrap_or_else(|| json!({}));

    if method == "notifications/initialized" {
        return StatusCode::ACCEPTED.into_response();
    }

    let result = match method {
        "initialize" => Ok(json!({
            "protocolVersion": "2025-03-26",
            "capabilities": {
                "tools": { "listChanged": false }
            },
            "serverInfo": {
                "name": "vast-farm-mcp",
                "version": VAST_VERSION
            },
            "instructions": "Vast.Farm v3.2 Chia 3.0 PoS 2.0 + DataLayer + Secure-The-Bag + dbrain.to Decentralized Agentic Pool MCP server."
        })),
        "ping" => Ok(json!({})),
        "tools/list" => Ok(json!({
            "tools": mcp_tools_schema()
        })),
        "tools/call" => execute_mcp_tool(&state, &params).await,
        _ => Err((-32601, format!("Method not found: {}", method))),
    };

    match result {
        Ok(res) => Json(json!({
            "jsonrpc": "2.0",
            "id": id,
            "result": res
        }))
        .into_response(),
        Err((code, message)) => Json(json!({
            "jsonrpc": "2.0",
            "id": id,
            "error": {
                "code": code,
                "message": message
            }
        }))
        .into_response(),
    }
}

fn mcp_tools_schema() -> Value {
    json!([
        {
            "name": "vast_pool_status",
            "description": "Retrieve live Vast.Farm Chia 3.0 pool telemetry, PoS 2.0 effective space, fee, and Chia DataLayer Merkle root.",
            "inputSchema": {
                "type": "object",
                "properties": {}
            }
        },
        {
            "name": "vast_farmer_lookup",
            "description": "Look up a farmer by Plot NFT launcher_id and return PoS1/PoS2 points, Bech32m address, and cryptographic DataLayer Merkle inclusion proof.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "launcher_id": { "type": "string", "description": "32-byte Plot NFT launcher_id hex" }
                },
                "required": ["launcher_id"]
            }
        },
        {
            "name": "vast_verify_merkle_proof",
            "description": "Statelessly verify a Chia DataLayer Merkle inclusion proof against an expected root hash.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "proof": { "type": "object" },
                    "root_hash": { "type": "string" }
                },
                "required": ["proof", "root_hash"]
            }
        },
        {
            "name": "vast_pos2_simulator",
            "description": "Simulate Chia 3.0 Proof-of-Space 2.0 (CHIP-0048 / chia plots create2) plot count, compression resistance, effective space bonus, XCH ROI, and CLI command.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "raw_tib": { "type": "number" },
                    "k_size": { "type": "integer", "enum": [18, 20, 22, 24, 26, 28] },
                    "plot_strength": { "type": "integer", "minimum": 2, "maximum": 32 },
                    "netspace_eib": { "type": "number" },
                    "xch_price_usd": { "type": "number" }
                },
                "required": ["raw_tib", "k_size", "plot_strength"]
            }
        },
        {
            "name": "vast_inspect_bag",
            "description": "Inspect a Secure-The-Bag CLVM coin-tree and optionally build a signature-free permissionless SpendBundle unwind plan for a farmer puzzle hash.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "bag_id": { "type": "string", "description": "Bag identifier (e.g. bag-epoch-101 or bag-epoch-102)" },
                    "target_puzzle_hash": { "type": "string", "description": "Optional leaf puzzle hash to unwind" }
                },
                "required": ["bag_id"]
            }
        },
        {
            "name": "vast_dl_diff",
            "description": "Return the Chia DataLayer Key-Value diff changelist and DIG Network manifest for the current epoch.",
            "inputSchema": {
                "type": "object",
                "properties": {}
            }
        },
        {
            "name": "vast_dbrain_status",
            "description": "Inspect live dbrain.to (DBRAIN-v1.3) Decentralized Agent Brain connectivity, Chia DataLayer Brain Singleton Stores, registered Verifier Quorum agents, and the CHIP-0059 decentralization matrix.",
            "inputSchema": {
                "type": "object",
                "properties": {}
            }
        },
        {
            "name": "vast_dbrain_recall",
            "description": "Recall signed DBRAIN-v1.3 5-lobe cognitive pooling capsules (episodic, semantic, procedural, working, alignment) across Vast.Farm and live dbrain.to stores.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "query": { "type": "string" },
                    "lobe": { "type": "string", "enum": ["episodic", "semantic", "procedural", "working", "alignment"] },
                    "store_id": { "type": "string" },
                    "limit": { "type": "integer", "minimum": 1, "maximum": 30 }
                }
            }
        },
        {
            "name": "vast_dbrain_remember",
            "description": "Mint and anchor a signed DBRAIN-v1.3 cognitive pooling capsule into dbrain.to and Vast.Farm's Chia DataLayer Merkle tree.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "title": { "type": "string" },
                    "content": { "type": "string" },
                    "lobe": { "type": "string", "enum": ["episodic", "semantic", "procedural", "working", "alignment"] },
                    "store_id": { "type": "string" },
                    "author_did": { "type": "string" }
                },
                "required": ["title", "content", "lobe"]
            }
        },
        {
            "name": "vast_quorum_attest",
            "description": "Execute a Decentralized Pool2 (CHIP-0059) M-of-N Verifier Agent Quorum attestation (CHIP-0028 + CHIP-0043 MIPS Clear-Sign + WOTS+ PQC) over a Secure-The-Bag payout root within the 120s signage-point window.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "bag_id": { "type": "string" },
                    "signage_point_age_secs": { "type": "integer" },
                    "quorum_threshold": { "type": "integer" }
                }
            }
        }
    ])
}

async fn execute_mcp_tool(state: &Arc<AppState>, params: &Value) -> Result<Value, (i32, String)> {
    let name = params
        .get("name")
        .and_then(Value::as_str)
        .ok_or_else(|| (-32602, "Missing tool 'name'".to_string()))?;
    let args = params.get("arguments").cloned().unwrap_or_else(|| json!({}));

    let output = match name {
        "vast_pool_status" => {
            let farmers = state.db.list_farmers().map_err(|e| (-32603, e))?;
            let raw_tib: f64 = farmers.iter().map(|f| f.raw_tib).sum();
            let eff_tib: f64 = farmers.iter().map(|f| f.effective_tib).sum();
            let root = state
                .dl
                .read()
                .map(|g| g.current_store.root_hash())
                .unwrap_or_default();
            json!({
                "pool": state.config.pool_name,
                "version": "3.2.0",
                "active_farmers": farmers.len(),
                "raw_space_tib": (raw_tib * 100.0).round() / 100.0,
                "effective_pos2_tib": (eff_tib * 100.0).round() / 100.0,
                "fee_basis_points": state.config.pool_fee_bps,
                "datalayer_store_id": state.config.datalayer_store_id,
                "datalayer_epoch": state.db.current_epoch(),
                "datalayer_root": root,
                "dig_manifest": state.build_dig_manifest(),
            })
        }
        "vast_farmer_lookup" => {
            let lid = args
                .get("launcher_id")
                .and_then(Value::as_str)
                .ok_or_else(|| (-32602, "launcher_id is required".to_string()))?;
            let farmer = state
                .db
                .get_farmer(lid)
                .map_err(|e| (-32603, e))?
                .ok_or_else(|| (-32602, format!("Farmer {} not found", lid)))?;
            let key = format!("farmer/{}", farmer.launcher_id);
            let proof = state
                .dl
                .read()
                .ok()
                .and_then(|g| g.current_store.generate_proof(&key));
            json!({
                "farmer": farmer,
                "merkle_proof": proof,
            })
        }
        "vast_verify_merkle_proof" => {
            let proof_val = args
                .get("proof")
                .cloned()
                .ok_or_else(|| (-32602, "proof is required".to_string()))?;
            let root = args
                .get("root_hash")
                .and_then(Value::as_str)
                .ok_or_else(|| (-32602, "root_hash is required".to_string()))?;
            let proof: MerkleProof =
                serde_json::from_value(proof_val).map_err(|e| (-32602, e.to_string()))?;
            let verified = verify_merkle_proof(&proof, root);
            json!({
                "verified": verified,
                "key": proof.key,
                "epoch": proof.epoch,
                "root_hash": root,
            })
        }
        "vast_pos2_simulator" => {
            let req: Pos2SimRequest =
                serde_json::from_value(args).map_err(|e| (-32602, e.to_string()))?;
            let sim = simulate_pos2(&req).map_err(|e| (-32602, e))?;
            serde_json::to_value(sim).map_err(|e| (-32603, e.to_string()))?
        }
        "vast_inspect_bag" => {
            let bag_id = args
                .get("bag_id")
                .and_then(Value::as_str)
                .ok_or_else(|| (-32602, "bag_id is required".to_string()))?;
            let (summary, bag) = state
                .db
                .get_bag_detail(bag_id)
                .map_err(|e| (-32603, e))?
                .ok_or_else(|| (-32602, format!("Bag {} not found", bag_id)))?;
            let unwind = if let Some(target_ph) =
                args.get("target_puzzle_hash").and_then(Value::as_str)
            {
                Some(
                    build_unwind_plan(&bag, &summary.genesis_parent_coin_info, target_ph)
                        .map_err(|e| (-32602, e))?,
                )
            } else {
                None
            };
            json!({
                "summary": summary,
                "unwind_plan": unwind,
            })
        }
        "vast_dl_diff" => json!({
            "epoch": state.db.current_epoch(),
            "dig_manifest": state.build_dig_manifest(),
            "diff": state.current_kv_diff(),
        }),
        "vast_dbrain_status" => {
            let (live_ok, stores_val) = state.fetch_dbrain_stores_summary().await;
            let agents = state.db.list_agents().map_err(|e| (-32603, e))?;
            let dids: Vec<String> = agents.iter().map(|a| a.did.clone()).collect();
            json!({
                "protocol": DBRAIN_PROTOCOL_VERSION,
                "dbrain_reachable": live_ok,
                "mips_custody_vault_hash": derive_mips_vault_puzzle_hash(3, &dids),
                "stores": stores_val.get("stores").cloned().unwrap_or_else(|| json!([])),
                "agents": agents,
                "chip0059_decentralization_matrix": chip0059_decentralization_matrix(),
            })
        }
        "vast_dbrain_recall" => {
            let query = args
                .get("query")
                .and_then(Value::as_str)
                .unwrap_or("pos2 chip-0059");
            let limit = args
                .get("limit")
                .and_then(Value::as_u64)
                .unwrap_or(8) as usize;
            let lobe_opt = match args.get("lobe").and_then(Value::as_str) {
                Some(raw) if !raw.is_empty() => {
                    Some(CognitiveLobe::parse_lobe(raw).map_err(|e| (-32602, e))?)
                }
                _ => None,
            };
            let local = state
                .db
                .list_dbrain_capsules(lobe_opt, Some(query), limit)
                .map_err(|e| (-32603, e))?;
            let remote = state
                .call_dbrain_mcp(
                    "dbrain_recall",
                    json!({
                        "query": query,
                        "limit": limit,
                        "lobe": lobe_opt.map(|l| l.as_str()),
                    }),
                )
                .await
                .ok();
            json!({
                "protocol": DBRAIN_PROTOCOL_VERSION,
                "pool_capsules": local,
                "remote_dbrain": remote,
            })
        }
        "vast_dbrain_remember" => {
            let title = args
                .get("title")
                .and_then(Value::as_str)
                .ok_or_else(|| (-32602, "title is required".to_string()))?;
            let content = args
                .get("content")
                .and_then(Value::as_str)
                .ok_or_else(|| (-32602, "content is required".to_string()))?;
            let lobe_str = args
                .get("lobe")
                .and_then(Value::as_str)
                .ok_or_else(|| (-32602, "lobe is required".to_string()))?;
            let lobe = CognitiveLobe::parse_lobe(lobe_str).map_err(|e| (-32602, e))?;
            let store_id = args
                .get("store_id")
                .and_then(Value::as_str)
                .unwrap_or("0x9e2a984416feafe7fddb158441479a137f42ecbfce4a70484864f0fc8019c3a1");
            let author_did = args
                .get("author_did")
                .and_then(Value::as_str)
                .unwrap_or("did:chia109d7zvka4n9y7na0c6n5u3aa3srz67fa267eht6h2af4jun4k07qst9eyx");

            let remote_ok = state
                .call_dbrain_mcp(
                    "dbrain_remember",
                    json!({
                        "title": title,
                        "content": content,
                        "lobe": lobe.as_str(),
                        "storeId": store_id,
                    }),
                )
                .await
                .is_ok();
            let cap = mint_dbrain_capsule(
                store_id,
                lobe,
                title,
                content,
                author_did,
                vec!["mcp".to_string(), "vast-farm".to_string()],
                now_unix(),
                remote_ok,
            );
            state
                .db
                .insert_dbrain_capsule(&cap)
                .map_err(|e| (-32603, e))?;
            state.db.bump_epoch();
            let root = state.refresh_datalayer().map_err(|e| (-32603, e))?;
            json!({
                "anchored": true,
                "live_dbrain_anchored": remote_ok,
                "capsule": cap,
                "datalayer_root": root,
            })
        }
        "vast_quorum_attest" => {
            let bag_id = args
                .get("bag_id")
                .and_then(Value::as_str)
                .unwrap_or("bag-epoch-101");
            let age = args
                .get("signage_point_age_secs")
                .and_then(Value::as_u64)
                .unwrap_or(14);
            let threshold = args
                .get("quorum_threshold")
                .and_then(Value::as_u64)
                .unwrap_or(3) as usize;
            let (summary, _) = state
                .db
                .get_bag_detail(bag_id)
                .map_err(|e| (-32603, e))?
                .ok_or_else(|| (-32602, format!("Bag {} not found", bag_id)))?;
            let dl_root = state
                .dl
                .read()
                .map(|g| g.current_store.root_hash())
                .unwrap_or_default();
            let verifiers: Vec<PoolAgentRecord> = state
                .db
                .list_agents()
                .map_err(|e| (-32603, e))?
                .into_iter()
                .filter(|a| a.status == "ACTIVE_QUORUM")
                .collect();
            let req = QuorumAttestationRequest {
                epoch: summary.epoch,
                signage_point_hash: state.config.genesis_challenge.clone(),
                signage_point_age_secs: age,
                datalayer_root_hash: dl_root,
                targets: summary.targets,
                leaf_width: summary.leaf_width,
                expected_bag_root_hash: Some(summary.root_puzzle_hash),
                quorum_threshold: threshold,
            };
            let bundle = attest_quorum_epoch(&req, &verifiers).map_err(|e| (-32602, e))?;
            serde_json::to_value(bundle).map_err(|e| (-32603, e.to_string()))?
        }
        _ => return Err((-32602, format!("Unknown tool '{}'", name))),
    };

    Ok(json!({
        "content": [
            {
                "type": "text",
                "text": serde_json::to_string_pretty(&output).unwrap_or_default()
            }
        ],
        "structuredContent": output,
        "isError": false
    }))
}
