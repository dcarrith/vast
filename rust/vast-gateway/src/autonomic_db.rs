//! SQLite WAL persistence for MCP 2.0 Farmer Autonomy Policies, Single-Use Challenges,
//! `VAST-AUTOHEAL-RECIPE-v1.0` Collective Recipes, and PoS + Distinct-Subnet Canary Executions.

use rusqlite::{params, OptionalExtension};

use vast_core::autonomic_heal::{
    build_autonomy_policy_challenge, builtin_autoheal_recipe_seeds, compute_autoheal_recipe_digest,
    evaluate_autoheal_promotion, normalize_strict_hex32_0x, sign_autoheal_recipe_record,
    AutoHealExecutionEvidence, AutoHealPromotionStatus, AutoHealRecipeRecord, AutoHealRecipeSpec,
    FarmerAutonomyMode, FarmerAutonomyPolicy, AUTOHEAL_RECIPE_PROTOCOL,
    DEFAULT_AUTO_UNWIND_THRESHOLD_MOJOS,
};

use crate::db::{now_unix, PoolDatabase};

impl PoolDatabase {
    pub(crate) fn seed_autoheal_recipes_if_empty(&self) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let count: i64 = conn
            .query_row("SELECT COUNT(*) FROM autoheal_recipes", [], |r| r.get(0))
            .map_err(|e| e.to_string())?;
        if count > 0 {
            return Ok(());
        }

        let now = now_unix();
        for (spec, quorum_attested) in builtin_autoheal_recipe_seeds() {
            let spec_json = serde_json::to_string(&spec).map_err(|e| e.to_string())?;
            conn.execute(
                "INSERT INTO autoheal_recipes (
                    recipe_id, spec_json, verifier_quorum_attested, epoch, created_at_unix
                ) VALUES (?1, ?2, ?3, 122, ?4)",
                params![spec.recipe_id, spec_json, i64::from(quorum_attested), now],
            )
            .map_err(|e| e.to_string())?;
        }

        // Seed 1/2 PoS canary evidence on `heal-vardiff-cadence-drift` so it begins as `ADVISORY_ONLY`
        // awaiting a second distinct PoS farm across a distinct `/24` or `/64` subnet to promote.
        conn.execute(
            "INSERT INTO autoheal_executions (
                recipe_id, launcher_id, subnet_hmac, pos_verified, canary_passed, rolled_back, created_at_unix
            ) VALUES (?1, ?2, ?3, 1, 1, 0, ?4)",
            params![
                "heal-vardiff-cadence-drift",
                "0x3333333333333333333333333333333333333333333333333333333333333333",
                "seed_subnet_alpha_01",
                now
            ],
        )
        .map_err(|e| e.to_string())?;

        Ok(())
    }

    pub fn has_accepted_pos_partial(&self, launcher_id: &str) -> Result<bool, String> {
        let lid = normalize_strict_hex32_0x(launcher_id, "launcher_id")?;
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let cnt: i64 = conn
            .query_row(
                "SELECT COUNT(*) FROM partials WHERE launcher_id = ?1 AND points_awarded > 0",
                params![lid],
                |r| r.get(0),
            )
            .map_err(|e| e.to_string())?;
        Ok(cnt > 0)
    }

    pub fn get_farmer_autonomy_policy(
        &self,
        launcher_id: &str,
    ) -> Result<FarmerAutonomyPolicy, String> {
        let lid = normalize_strict_hex32_0x(launcher_id, "launcher_id")?;
        let pos_verified = self.has_accepted_pos_partial(&lid)?;
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let row: Option<(String, u64, u64, i64, u64)> = conn
            .query_row(
                "SELECT mode, lease_epoch, auto_unwind_threshold_mojos, circuit_breaker_tripped, updated_at_unix
                 FROM farmer_autonomy_policies WHERE launcher_id = ?1",
                params![lid],
                |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?)),
            )
            .optional()
            .map_err(|e| e.to_string())?;

        match row {
            Some((mode_str, lease_epoch, thresh, cb_tripped, updated_at)) => {
                let mode = FarmerAutonomyMode::parse_strict(&mode_str)
                    .unwrap_or(FarmerAutonomyMode::AutonomicDisabled);
                Ok(FarmerAutonomyPolicy {
                    launcher_id: lid,
                    mode,
                    lease_epoch: lease_epoch.max(1),
                    auto_unwind_threshold_mojos: thresh,
                    auto_unwind_threshold_mojos_str: thresh.to_string(),
                    pos_partial_verified: pos_verified,
                    circuit_breaker_tripped: cb_tripped != 0,
                    updated_at_unix: updated_at,
                })
            }
            None => FarmerAutonomyPolicy::default_disabled(&lid, pos_verified, now_unix()),
        }
    }

    pub fn list_persisted_autonomy_policies(&self) -> Result<Vec<FarmerAutonomyPolicy>, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let mut stmt = conn
            .prepare(
                "SELECT launcher_id, mode, lease_epoch, auto_unwind_threshold_mojos, circuit_breaker_tripped, updated_at_unix
                 FROM farmer_autonomy_policies ORDER BY launcher_id ASC",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map([], |r| {
                let lid: String = r.get(0)?;
                let mode_str: String = r.get(1)?;
                let epoch: u64 = r.get(2)?;
                let thresh: u64 = r.get(3)?;
                let cb: i64 = r.get(4)?;
                let ts: u64 = r.get(5)?;
                Ok(FarmerAutonomyPolicy {
                    launcher_id: lid,
                    mode: FarmerAutonomyMode::parse_strict(&mode_str)
                        .unwrap_or(FarmerAutonomyMode::AutonomicDisabled),
                    lease_epoch: epoch.max(1),
                    auto_unwind_threshold_mojos: thresh,
                    auto_unwind_threshold_mojos_str: thresh.to_string(),
                    pos_partial_verified: false,
                    circuit_breaker_tripped: cb != 0,
                    updated_at_unix: ts,
                })
            })
            .map_err(|e| e.to_string())?;
        rows.collect::<Result<Vec<_>, _>>()
            .map_err(|e| e.to_string())
    }

    pub fn issue_autonomy_challenge(
        &self,
        launcher_id: &str,
        nonce_hex: &str,
        ttl_secs: u64,
    ) -> Result<(String, u64), String> {
        let lid = normalize_strict_hex32_0x(launcher_id, "launcher_id")?;
        let now = now_unix();
        let expires_at = now.saturating_add(ttl_secs.clamp(30, 900));
        let clean_nonce = nonce_hex.trim().to_ascii_lowercase();
        let challenge = build_autonomy_policy_challenge(&lid, &clean_nonce, expires_at)?;

        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let _ = conn.execute(
            "DELETE FROM autonomy_challenges WHERE expires_at_unix < ?1",
            params![now],
        );
        conn.execute(
            "INSERT INTO autonomy_challenges (nonce_hex, launcher_id, expires_at_unix, consumed)
             VALUES (?1, ?2, ?3, 0)",
            params![clean_nonce, lid, expires_at],
        )
        .map_err(|e| e.to_string())?;
        Ok((challenge, expires_at))
    }

    pub fn consume_autonomy_challenge(
        &self,
        launcher_id: &str,
        nonce_hex: &str,
    ) -> Result<(), String> {
        let lid = normalize_strict_hex32_0x(launcher_id, "launcher_id")?;
        let clean_nonce = nonce_hex.trim().to_ascii_lowercase();
        if clean_nonce.len() < 16 || !clean_nonce.chars().all(|c| c.is_ascii_hexdigit()) {
            return Err("CHALLENGE_INVALID_NONCE: malformed single-use challenge nonce".to_string());
        }
        let now = now_unix();
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let updated = conn
            .execute(
                "UPDATE autonomy_challenges
                 SET consumed = 1
                 WHERE nonce_hex = ?1
                   AND launcher_id = ?2
                   AND consumed = 0
                   AND expires_at_unix >= ?3",
                params![clean_nonce, lid, now],
            )
            .map_err(|e| e.to_string())?;
        if updated != 1 {
            return Err(
                "CHALLENGE_INVALID_OR_REPLAYED: single-use challenge nonce expired, mismatched, or already consumed"
                    .to_string(),
            );
        }
        Ok(())
    }

    pub fn upsert_farmer_autonomy_policy(
        &self,
        launcher_id: &str,
        next_mode: FarmerAutonomyMode,
        auto_unwind_threshold_mojos: Option<u64>,
        reset_circuit_breaker: bool,
    ) -> Result<FarmerAutonomyPolicy, String> {
        let current = self.get_farmer_autonomy_policy(launcher_id)?;
        let next_epoch = if !next_mode.is_enabled() || current.mode != next_mode {
            current.lease_epoch.saturating_add(1)
        } else {
            current.lease_epoch
        };
        let thresh = auto_unwind_threshold_mojos.unwrap_or(
            if current.auto_unwind_threshold_mojos > 0 {
                current.auto_unwind_threshold_mojos
            } else {
                DEFAULT_AUTO_UNWIND_THRESHOLD_MOJOS
            },
        );
        let cb_tripped = if reset_circuit_breaker || !next_mode.is_enabled() {
            false
        } else {
            current.circuit_breaker_tripped
        };
        let now = now_unix();
        {
            let conn = self.conn.lock().map_err(|e| e.to_string())?;
            conn.execute(
                "INSERT INTO farmer_autonomy_policies (
                    launcher_id, mode, lease_epoch, auto_unwind_threshold_mojos, circuit_breaker_tripped, updated_at_unix
                ) VALUES (?1, ?2, ?3, ?4, ?5, ?6)
                ON CONFLICT(launcher_id) DO UPDATE SET
                    mode = excluded.mode,
                    lease_epoch = excluded.lease_epoch,
                    auto_unwind_threshold_mojos = excluded.auto_unwind_threshold_mojos,
                    circuit_breaker_tripped = excluded.circuit_breaker_tripped,
                    updated_at_unix = excluded.updated_at_unix",
                params![
                    current.launcher_id,
                    next_mode.as_str(),
                    next_epoch,
                    thresh,
                    i64::from(cb_tripped),
                    now
                ],
            )
            .map_err(|e| e.to_string())?;
        }
        self.get_farmer_autonomy_policy(&current.launcher_id)
    }

    pub fn engage_autonomy_kill_switch(
        &self,
        launcher_id: &str,
    ) -> Result<FarmerAutonomyPolicy, String> {
        let current = self.get_farmer_autonomy_policy(launcher_id)?;
        let revoked_epoch = current.lease_epoch.saturating_add(1).max(2);
        let now = now_unix();
        {
            let conn = self.conn.lock().map_err(|e| e.to_string())?;
            conn.execute(
                "INSERT INTO farmer_autonomy_policies (
                    launcher_id, mode, lease_epoch, auto_unwind_threshold_mojos, circuit_breaker_tripped, updated_at_unix
                ) VALUES (?1, 'AUTONOMIC_DISABLED', ?2, ?3, 0, ?4)
                ON CONFLICT(launcher_id) DO UPDATE SET
                    mode = 'AUTONOMIC_DISABLED',
                    lease_epoch = excluded.lease_epoch,
                    circuit_breaker_tripped = 0,
                    updated_at_unix = excluded.updated_at_unix",
                params![
                    current.launcher_id,
                    revoked_epoch,
                    current.auto_unwind_threshold_mojos,
                    now
                ],
            )
            .map_err(|e| e.to_string())?;
        }
        self.get_farmer_autonomy_policy(&current.launcher_id)
    }

    pub fn trip_farmer_circuit_breaker(
        &self,
        launcher_id: &str,
    ) -> Result<FarmerAutonomyPolicy, String> {
        let current = self.get_farmer_autonomy_policy(launcher_id)?;
        let next_epoch = current.lease_epoch.saturating_add(1);
        let now = now_unix();
        {
            let conn = self.conn.lock().map_err(|e| e.to_string())?;
            conn.execute(
                "INSERT INTO farmer_autonomy_policies (
                    launcher_id, mode, lease_epoch, auto_unwind_threshold_mojos, circuit_breaker_tripped, updated_at_unix
                ) VALUES (?1, 'ADVISORY_COPILOT', ?2, ?3, 1, ?4)
                ON CONFLICT(launcher_id) DO UPDATE SET
                    mode = 'ADVISORY_COPILOT',
                    lease_epoch = excluded.lease_epoch,
                    circuit_breaker_tripped = 1,
                    updated_at_unix = excluded.updated_at_unix",
                params![
                    current.launcher_id,
                    next_epoch,
                    current.auto_unwind_threshold_mojos,
                    now
                ],
            )
            .map_err(|e| e.to_string())?;
        }
        self.get_farmer_autonomy_policy(&current.launcher_id)
    }

    pub fn list_autoheal_recipes(
        &self,
        hmac_secret: &[u8],
    ) -> Result<Vec<AutoHealRecipeRecord>, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let mut stmt = conn
            .prepare(
                "SELECT recipe_id, spec_json, verifier_quorum_attested, epoch
                 FROM autoheal_recipes ORDER BY created_at_unix ASC, recipe_id ASC",
            )
            .map_err(|e| e.to_string())?;
        let recipe_rows: Vec<(String, String, i64, u64)> = stmt
            .query_map([], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?)))
            .map_err(|e| e.to_string())?
            .collect::<Result<Vec<_>, _>>()
            .map_err(|e| e.to_string())?;

        let mut exec_stmt = conn
            .prepare(
                "SELECT launcher_id, subnet_hmac, pos_verified, canary_passed, rolled_back
                 FROM autoheal_executions WHERE recipe_id = ?1 ORDER BY created_at_unix ASC",
            )
            .map_err(|e| e.to_string())?;

        let mut out = Vec::with_capacity(recipe_rows.len());
        for (rid, spec_json, quorum_flag, epoch) in recipe_rows {
            let spec: AutoHealRecipeSpec =
                serde_json::from_str(&spec_json).map_err(|e| e.to_string())?;
            let execs: Vec<AutoHealExecutionEvidence> = exec_stmt
                .query_map(params![rid], |r| {
                    Ok(AutoHealExecutionEvidence {
                        launcher_id: r.get(0)?,
                        canonical_subnet: r.get(1)?,
                        pos_partial_verified: r.get::<_, i64>(2)? != 0,
                        canary_passed: r.get::<_, i64>(3)? != 0,
                        rolled_back: r.get::<_, i64>(4)? != 0,
                    })
                })
                .map_err(|e| e.to_string())?
                .collect::<Result<Vec<_>, _>>()
                .map_err(|e| e.to_string())?;

            let total_executions = execs.len() as u32;
            let passing_executions = execs
                .iter()
                .filter(|e| e.canary_passed && !e.rolled_back)
                .count() as u32;
            let rollbacks = execs
                .iter()
                .filter(|e| e.rolled_back || !e.canary_passed)
                .count() as u32;
            let quorum_attested = quorum_flag != 0;
            let (status, distinct_pos_farms, distinct_subnets, pass_hat_5) =
                evaluate_autoheal_promotion(&spec, quorum_attested, &execs)?;
            let recipe_digest = compute_autoheal_recipe_digest(&spec)?;
            let gateway_signature_hex =
                sign_autoheal_recipe_record(hmac_secret, &recipe_digest, status, epoch);

            out.push(AutoHealRecipeRecord {
                protocol: AUTOHEAL_RECIPE_PROTOCOL.to_string(),
                spec,
                status,
                verifier_quorum_attested: quorum_attested,
                distinct_pos_farms,
                distinct_subnets,
                total_executions,
                passing_executions,
                rollbacks,
                pass_hat_5,
                epoch,
                recipe_digest,
                gateway_signature_hex,
            });
        }
        Ok(out)
    }

    pub fn record_autoheal_execution(
        &self,
        hmac_secret: &[u8],
        recipe_id: &str,
        ev: &AutoHealExecutionEvidence,
    ) -> Result<(AutoHealRecipeRecord, AutoHealPromotionStatus), String> {
        let lid = normalize_strict_hex32_0x(&ev.launcher_id, "launcher_id")?;
        let before = self
            .list_autoheal_recipes(hmac_secret)?
            .into_iter()
            .find(|r| r.spec.recipe_id == recipe_id.trim())
            .ok_or_else(|| format!("RECIPE_NOT_FOUND: unknown recipe '{}'", recipe_id.trim()))?;
        let prev_status = before.status;
        let now = now_unix();

        {
            let conn = self.conn.lock().map_err(|e| e.to_string())?;
            conn.execute(
                "INSERT INTO autoheal_executions (
                    recipe_id, launcher_id, subnet_hmac, pos_verified, canary_passed, rolled_back, created_at_unix
                ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
                ON CONFLICT(recipe_id, launcher_id) DO UPDATE SET
                    subnet_hmac = excluded.subnet_hmac,
                    pos_verified = excluded.pos_verified,
                    canary_passed = excluded.canary_passed,
                    rolled_back = excluded.rolled_back,
                    created_at_unix = excluded.created_at_unix",
                params![
                    before.spec.recipe_id,
                    lid,
                    ev.canonical_subnet,
                    i64::from(ev.pos_partial_verified),
                    i64::from(ev.canary_passed),
                    i64::from(ev.rolled_back),
                    now
                ],
            )
            .map_err(|e| e.to_string())?;

            conn.execute(
                "UPDATE autoheal_recipes SET epoch = epoch + 1 WHERE recipe_id = ?1",
                params![before.spec.recipe_id],
            )
            .map_err(|e| e.to_string())?;
        }

        let updated = self
            .list_autoheal_recipes(hmac_secret)?
            .into_iter()
            .find(|r| r.spec.recipe_id == before.spec.recipe_id)
            .ok_or_else(|| "RECIPE_NOT_FOUND_AFTER_UPDATE".to_string())?;
        Ok((updated, prev_status))
    }
}
