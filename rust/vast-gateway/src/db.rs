//! SQLite WAL persistence & deterministic DataLayer state hydration for `vast-gateway`.

use std::collections::BTreeMap;
use std::path::Path;
use std::sync::Mutex;
use std::time::{SystemTime, UNIX_EPOCH};

use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};

use vast_core::bag::{secure_the_bag, BagTarget, SecuredBag};
use vast_core::bech32m::encode_puzzle_hash;
use vast_core::dbrain::{mint_dbrain_capsule, CognitiveLobe, DbrainCapsule, PoolAgentRecord};
use vast_core::merkle::DataLayerStore;
use vast_core::pos2::pos2_effective_multiplier;

pub const HERO_LAUNCHER_ID: &str =
    "0x1111111111111111111111111111111111111111111111111111111111111111";

type SeedFarmerRow<'a> = (&'a str, &'a str, &'a str, u64, u64, u64, u64, f64, u8, u8, u64);
type SeedBlockRow<'a> = (u64, &'a str, &'a str, &'a str, u8, u8, u8, &'a str, &'a str, u64);
type BagDbRow = (String, u64, u64, String, usize, String, u64, String);

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FarmerRecord {
    pub launcher_id: String,
    pub display_name: String,
    pub auth_public_key: String,
    pub payout_puzzle_hash: String,
    pub payout_address_xch: String,
    pub payout_address_txch: String,
    pub difficulty: u64,
    pub points_24h: u64,
    pub pos1_points: u64,
    pub pos2_points: u64,
    pub raw_tib: f64,
    pub effective_tib: f64,
    pub avg_plot_strength: u8,
    pub preferred_k_size: u8,
    pub blocks_won: u64,
    pub total_paid_mojos: u64,
    pub is_pool_member: bool,
    pub last_seen_unix: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PartialRecord {
    pub id: i64,
    pub launcher_id: String,
    pub proof_version: u8, // 1 or 2
    pub k_size: u8,
    pub plot_strength: u8,
    pub difficulty: u64,
    pub points_awarded: u64,
    pub harvester_id: String,
    pub timestamp_unix: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BlockRecord {
    pub height: u64,
    pub header_hash: String,
    pub farmer_launcher_id: String,
    pub farmer_name: String,
    pub proof_version: u8,
    pub k_size: u8,
    pub plot_strength: u8,
    pub reward_mojos: u64,
    pub reward_xch: f64,
    pub luck_pct: f64,
    pub bag_id: String,
    pub bag_root_hash: String,
    pub timestamp_unix: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StoredBagSummary {
    pub bag_id: String,
    pub epoch: u64,
    pub block_height: u64,
    pub genesis_parent_coin_info: String,
    pub root_puzzle_hash: String,
    pub root_coin_id: String,
    pub total_amount_mojos: u64,
    pub leaf_width: usize,
    pub leaf_count: usize,
    pub node_count: usize,
    pub status: String,
    pub created_at_unix: u64,
    pub targets: Vec<BagTarget>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DailyMetricPoint {
    pub day_label: String,
    pub raw_space_tib: f64,
    pub effective_pos2_tib: f64,
    pub netspace_eib: f64,
    pub avg_difficulty: u64,
    pub etw_hours: f64,
    pub luck_pct: f64,
    pub farmers: u64,
    pub partials_pos1: u64,
    pub partials_pos2: u64,
    pub blocks: u64,
    pub gross_mined_xch: f64,
    pub fee_revenue_xch: f64,
    pub farmer_payout_xch: f64,
}

pub fn now_unix() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(1_760_000_000)
}

pub struct PoolDatabase {
    pub(crate) conn: Mutex<Connection>,
}

impl PoolDatabase {
    pub fn open(path: &str) -> Result<Self, String> {
        let conn = if path == ":memory:" {
            Connection::open_in_memory().map_err(|e| e.to_string())?
        } else {
            if let Some(parent) = Path::new(path).parent() {
                let _ = std::fs::create_dir_all(parent);
            }
            Connection::open(path).map_err(|e| e.to_string())?
        };

        conn.execute_batch(
            "
            PRAGMA journal_mode = WAL;
            PRAGMA synchronous = NORMAL;
            PRAGMA foreign_keys = ON;
            PRAGMA busy_timeout = 5000;

            CREATE TABLE IF NOT EXISTS meta (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS farmers (
                launcher_id TEXT PRIMARY KEY,
                display_name TEXT NOT NULL,
                auth_public_key TEXT NOT NULL,
                payout_puzzle_hash TEXT NOT NULL,
                difficulty INTEGER NOT NULL DEFAULT 10,
                points_24h INTEGER NOT NULL DEFAULT 0,
                pos1_points INTEGER NOT NULL DEFAULT 0,
                pos2_points INTEGER NOT NULL DEFAULT 0,
                raw_tib REAL NOT NULL DEFAULT 0.0,
                effective_tib REAL NOT NULL DEFAULT 0.0,
                avg_plot_strength INTEGER NOT NULL DEFAULT 8,
                preferred_k_size INTEGER NOT NULL DEFAULT 28,
                blocks_won INTEGER NOT NULL DEFAULT 0,
                total_paid_mojos INTEGER NOT NULL DEFAULT 0,
                is_pool_member INTEGER NOT NULL DEFAULT 1,
                last_seen_unix INTEGER NOT NULL
            );

            CREATE TABLE IF NOT EXISTS partials (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                launcher_id TEXT NOT NULL,
                proof_version INTEGER NOT NULL,
                k_size INTEGER NOT NULL,
                plot_strength INTEGER NOT NULL,
                difficulty INTEGER NOT NULL,
                points_awarded INTEGER NOT NULL,
                harvester_id TEXT NOT NULL,
                timestamp_unix INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_partials_ts ON partials(timestamp_unix DESC);
            CREATE INDEX IF NOT EXISTS idx_partials_farmer ON partials(launcher_id, timestamp_unix DESC);

            CREATE TABLE IF NOT EXISTS blocks (
                height INTEGER PRIMARY KEY,
                header_hash TEXT NOT NULL,
                farmer_launcher_id TEXT NOT NULL,
                farmer_name TEXT NOT NULL,
                proof_version INTEGER NOT NULL,
                k_size INTEGER NOT NULL,
                plot_strength INTEGER NOT NULL,
                reward_mojos INTEGER NOT NULL,
                bag_id TEXT NOT NULL,
                bag_root_hash TEXT NOT NULL,
                timestamp_unix INTEGER NOT NULL
            );

            CREATE TABLE IF NOT EXISTS bags (
                bag_id TEXT PRIMARY KEY,
                epoch INTEGER NOT NULL,
                block_height INTEGER NOT NULL,
                genesis_parent_coin_info TEXT NOT NULL,
                leaf_width INTEGER NOT NULL,
                status TEXT NOT NULL,
                created_at_unix INTEGER NOT NULL,
                targets_json TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS pool_agents (
                agent_id TEXT PRIMARY KEY,
                did TEXT NOT NULL,
                name TEXT NOT NULL,
                role TEXT NOT NULL,
                launcher_id TEXT NOT NULL,
                dbrain_store_id TEXT NOT NULL,
                procedural_capsule_id TEXT NOT NULL,
                endpoint_uri TEXT NOT NULL,
                public_key_hex TEXT NOT NULL,
                pqc_public_key_hex TEXT NOT NULL,
                partials_witnessed INTEGER NOT NULL DEFAULT 0,
                royalty_bps INTEGER NOT NULL DEFAULT 25,
                status TEXT NOT NULL,
                registered_at_unix INTEGER NOT NULL
            );

            CREATE TABLE IF NOT EXISTS dbrain_capsules (
                id TEXT PRIMARY KEY,
                store_id TEXT NOT NULL,
                lobe TEXT NOT NULL,
                title TEXT NOT NULL,
                content TEXT NOT NULL,
                author_did TEXT NOT NULL,
                tags_json TEXT NOT NULL,
                capsule_json TEXT NOT NULL,
                created_at_unix INTEGER NOT NULL
            );

            CREATE TABLE IF NOT EXISTS farmer_autonomy_policies (
                launcher_id TEXT PRIMARY KEY,
                mode TEXT NOT NULL DEFAULT 'AUTONOMIC_DISABLED',
                lease_epoch INTEGER NOT NULL DEFAULT 1,
                auto_unwind_threshold_mojos INTEGER NOT NULL DEFAULT 250000000000,
                circuit_breaker_tripped INTEGER NOT NULL DEFAULT 0,
                updated_at_unix INTEGER NOT NULL
            );

            CREATE TABLE IF NOT EXISTS autonomy_challenges (
                nonce_hex TEXT PRIMARY KEY,
                launcher_id TEXT NOT NULL,
                expires_at_unix INTEGER NOT NULL,
                consumed INTEGER NOT NULL DEFAULT 0
            );

            CREATE TABLE IF NOT EXISTS autoheal_recipes (
                recipe_id TEXT PRIMARY KEY,
                spec_json TEXT NOT NULL,
                verifier_quorum_attested INTEGER NOT NULL DEFAULT 0,
                epoch INTEGER NOT NULL DEFAULT 122,
                created_at_unix INTEGER NOT NULL
            );

            CREATE TABLE IF NOT EXISTS autoheal_executions (
                recipe_id TEXT NOT NULL,
                launcher_id TEXT NOT NULL,
                subnet_hmac TEXT NOT NULL,
                pos_verified INTEGER NOT NULL,
                canary_passed INTEGER NOT NULL,
                rolled_back INTEGER NOT NULL,
                created_at_unix INTEGER NOT NULL,
                PRIMARY KEY (recipe_id, launcher_id)
            );
            ",
        )
        .map_err(|e| format!("failed to initialize schema: {}", e))?;

        let db = Self {
            conn: Mutex::new(conn),
        };
        db.seed_if_empty()?;
        db.seed_dbrain_swarm_if_empty()?;
        db.seed_autoheal_recipes_if_empty()?;
        Ok(db)
    }

    fn seed_if_empty(&self) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let count: i64 = conn
            .query_row("SELECT COUNT(*) FROM farmers", [], |r| r.get(0))
            .map_err(|e| e.to_string())?;
        if count > 0 {
            return Ok(());
        }

        let now = now_unix();

        // Seed 8 realistic PoS 2.0 & hybrid PoS 1.0/2.0 farmers, including the canonical
        // Hero Farmer (`0x1111...1111`) and official Chia Secure-The-Bag vector puzzle hashes
        // so farmers can immediately test cryptographic unwinding with real vectors!
        let seed_farmers: [SeedFarmerRow<'_>; 8] = [
            (
                HERO_LAUNCHER_ID,
                "cypher_harvester_01",
                "0x4bc6435b409bcbabe53870dae0f03755f6aabb4594c5915ec983acf12a5d1fba",
                120,
                148_400,
                18_200,
                130_200,
                1_420.0,
                16,
                28,
                6,
            ),
            (
                "0x2222222222222222222222222222222222222222222222222222222222222222",
                "nakamoto_silo_pos2",
                "0xf3d5162330c4d6c8b9a0aba5eed999178dd2bf466a7a0289739acc8209122e2c",
                96,
                119_850,
                0,
                119_850,
                1_080.0,
                20,
                28,
                5,
            ),
            (
                "0x3333333333333333333333333333333333333333333333333333333333333333",
                "dig_archive_node_7",
                "0x7ffdeca4f997bde55d249b4a3adb8077782bc4134109698e95b10ea306a138b4",
                80,
                94_600,
                12_400,
                82_200,
                890.0,
                12,
                26,
                4,
            ),
            (
                "0x4444444444444444444444444444444444444444444444444444444444444444",
                "bram_edge_cluster",
                "0x344587cf06a39db471d2cc027504e8688a0a67cce961253500c956c73603fd58",
                64,
                76_320,
                8_320,
                68_000,
                710.0,
                14,
                28,
                3,
            ),
            (
                "0x5555555555555555555555555555555555555555555555555555555555555555",
                "solarpunk_jbod_west",
                "0x18cfa867b10c2d2a4a1b0fdb9dc45947e1527ed13e67e46b88cb9d7832969d9d",
                48,
                54_900,
                24_900,
                30_000,
                540.0,
                8,
                26,
                2,
            ),
            (
                "0x6666666666666666666666666666666666666666666666666666666666666666",
                "alpine_cold_vault",
                "0x9a8b7c6d5e4f3a2b1c0d9e8f7a6b5c4d3e2f1a0b9c8d7e6f5a4b3c2d1e0f9a8b",
                32,
                38_750,
                0,
                38_750,
                345.0,
                24,
                28,
                2,
            ),
            (
                "0x7777777777777777777777777777777777777777777777777777777777777777",
                "k24_micro_homelab",
                "0x5f4e3d2c1b0a9f8e7d6c5b4a3f2e1d0c9b8a7f6e5d4c3b2a1f0e9d8c7b6a5f4e",
                16,
                19_400,
                0,
                19_400,
                182.0,
                10,
                24,
                1,
            ),
            (
                "0x8888888888888888888888888888888888888888888888888888888888888888",
                "legacy_k32_bridge",
                "0x2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b2c3d",
                10,
                11_200,
                9_800,
                1_400,
                120.0,
                4,
                32,
                1,
            ),
        ];

        for (
            idx,
            (
                launcher_id,
                name,
                payout_ph,
                diff,
                pts24,
                pos1_pts,
                pos2_pts,
                raw_tib,
                strength,
                k_size,
                blocks_won,
            ),
        ) in seed_farmers.iter().enumerate()
        {
            let mult = if *k_size <= 28 {
                pos2_effective_multiplier(*strength)
            } else {
                1.0
            };
            let eff_tib = (*raw_tib * mult * 100.0).round() / 100.0;
            let auth_pk = format!("0x89abcdef{:088x}", idx + 1);
            let paid_mojos = blocks_won * 875_000_000_000 + (*pts24 * 8_500_000);

            conn.execute(
                "INSERT INTO farmers (
                    launcher_id, display_name, auth_public_key, payout_puzzle_hash,
                    difficulty, points_24h, pos1_points, pos2_points, raw_tib, effective_tib,
                    avg_plot_strength, preferred_k_size, blocks_won, total_paid_mojos,
                    is_pool_member, last_seen_unix
                ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, 1, ?15)",
                params![
                    launcher_id,
                    name,
                    auth_pk,
                    payout_ph,
                    diff,
                    pts24,
                    pos1_pts,
                    pos2_pts,
                    raw_tib,
                    eff_tib,
                    strength,
                    k_size,
                    blocks_won,
                    paid_mojos,
                    now - (idx as u64 * 17)
                ],
            )
            .map_err(|e| e.to_string())?;

            // Seed recent partials for each farmer
            let proof_ver: u8 = if *k_size <= 28 { 2 } else { 1 };
            let pts_awarded = (*diff as f64 * mult).round() as u64;
            conn.execute(
                "INSERT INTO partials (
                    launcher_id, proof_version, k_size, plot_strength, difficulty,
                    points_awarded, harvester_id, timestamp_unix
                ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
                params![
                    launcher_id,
                    proof_ver,
                    k_size,
                    strength,
                    diff,
                    pts_awarded,
                    format!("harvester-{:02}", idx + 1),
                    now - (idx as u64 * 23)
                ],
            )
            .map_err(|e| e.to_string())?;
        }

        // Seed Bag #1 (matches official Chia Secure-The-Bag vector!) and Bag #2 (8-farmer current epoch payout tree)
        let bag1_targets = vec![
            BagTarget {
                puzzle_hash: "4bc6435b409bcbabe53870dae0f03755f6aabb4594c5915ec983acf12a5d1fba"
                    .to_string(),
                amount: 10_000_000_000_000_000,
                launcher_id: Some(HERO_LAUNCHER_ID.to_string()),
            },
            BagTarget {
                puzzle_hash: "f3d5162330c4d6c8b9a0aba5eed999178dd2bf466a7a0289739acc8209122e2c"
                    .to_string(),
                amount: 32_100_000_000,
                launcher_id: Some(
                    "0x2222222222222222222222222222222222222222222222222222222222222222"
                        .to_string(),
                ),
            },
            BagTarget {
                puzzle_hash: "7ffdeca4f997bde55d249b4a3adb8077782bc4134109698e95b10ea306a138b4"
                    .to_string(),
                amount: 10_000_000_000_000_000,
                launcher_id: Some(
                    "0x3333333333333333333333333333333333333333333333333333333333333333"
                        .to_string(),
                ),
            },
        ];
        let bag1_built = secure_the_bag(&bag1_targets, 2)?;

        let bag2_targets: Vec<BagTarget> = seed_farmers
            .iter()
            .map(|(lid, _, ph, _, pts24, _, _, _, _, _, _)| BagTarget {
                puzzle_hash: ph.trim_start_matches("0x").to_string(),
                amount: (*pts24 * 1_540_000),
                launcher_id: Some((*lid).to_string()),
            })
            .collect();
        let bag2_built = secure_the_bag(&bag2_targets, 3)?;

        conn.execute(
            "INSERT INTO bags (bag_id, epoch, block_height, genesis_parent_coin_info, leaf_width, status, created_at_unix, targets_json)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
            params![
                "bag-epoch-101",
                101u64,
                5_412_880u64,
                "0x2676b64fab1f562cc4788cb2a9dbbe31da09da9cc23118dfccf6ad741d652328",
                2usize,
                "LOCKED_ON_CHAIN",
                now - 3600,
                serde_json::to_string(&bag1_targets).unwrap_or_default()
            ],
        )
        .map_err(|e| e.to_string())?;

        conn.execute(
            "INSERT INTO bags (bag_id, epoch, block_height, genesis_parent_coin_info, leaf_width, status, created_at_unix, targets_json)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
            params![
                "bag-epoch-102",
                102u64,
                5_413_204u64,
                "0x37a90eb5185a9c4439a91ddc98bbadce7b4feba060d50116a067de66bf236615",
                3usize,
                "READY_FOR_UNWIND",
                now - 420,
                serde_json::to_string(&bag2_targets).unwrap_or_default()
            ],
        )
        .map_err(|e| e.to_string())?;

        // Seed recent blocks won across PoS 2.0 & PoS 1.0
        let seed_blocks: [SeedBlockRow<'_>; 5] = [
            (
                5_413_204,
                "0x9f1c8a44b18e712300d481ab77c210e9a45f08823c9d112233445566778899aa",
                HERO_LAUNCHER_ID,
                "cypher_harvester_01",
                2,
                28,
                16,
                "bag-epoch-102",
                &format!("0x{}", bag2_built.root_puzzle_hash),
                now - 420,
            ),
            (
                5_412_880,
                "0x7b2d9910ac4e8821f0b9134de82210ab66c31f009911aabbccddeeff00112233",
                "0x2222222222222222222222222222222222222222222222222222222222222222",
                "nakamoto_silo_pos2",
                2,
                28,
                20,
                "bag-epoch-101",
                &format!("0x{}", bag1_built.root_puzzle_hash),
                now - 3600,
            ),
            (
                5_412_119,
                "0x4e8811223344556677889900aabbccddeeff1029384756abcdef0123456789ab",
                "0x3333333333333333333333333333333333333333333333333333333333333333",
                "dig_archive_node_7",
                2,
                26,
                12,
                "bag-epoch-101",
                &format!("0x{}", bag1_built.root_puzzle_hash),
                now - 9800,
            ),
            (
                5_411_402,
                "0x1a2b3c4d5e6f708192a3b4c5d6e7f8091a2b3c4d5e6f708192a3b4c5d6e7f809",
                "0x4444444444444444444444444444444444444444444444444444444444444444",
                "bram_edge_cluster",
                2,
                28,
                14,
                "bag-epoch-101",
                &format!("0x{}", bag1_built.root_puzzle_hash),
                now - 19400,
            ),
            (
                5_410_550,
                "0xf0e1d2c3b4a5968778695a4b3c2d1e0ff0e1d2c3b4a5968778695a4b3c2d1e0f",
                "0x8888888888888888888888888888888888888888888888888888888888888888",
                "legacy_k32_bridge",
                1,
                32,
                2,
                "bag-epoch-101",
                &format!("0x{}", bag1_built.root_puzzle_hash),
                now - 38200,
            ),
        ];

        for (h, hh, lid, fname, pver, k, s, bid, broot, ts) in seed_blocks {
            conn.execute(
                "INSERT INTO blocks (
                    height, header_hash, farmer_launcher_id, farmer_name,
                    proof_version, k_size, plot_strength, reward_mojos,
                    bag_id, bag_root_hash, timestamp_unix
                ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)",
                params![h, hh, lid, fname, pver, k, s, 875_000_000_000u64, bid, broot, ts],
            )
            .map_err(|e| e.to_string())?;
        }

        conn.execute(
            "INSERT OR REPLACE INTO meta (key, value) VALUES ('dl_epoch', '102')",
            [],
        )
        .map_err(|e| e.to_string())?;

        Ok(())
    }

    fn seed_dbrain_swarm_if_empty(&self) -> Result<(), String> {
        let count: i64 = {
            let conn = self.conn.lock().map_err(|e| e.to_string())?;
            conn.query_row("SELECT COUNT(*) FROM pool_agents", [], |r| r.get(0))
                .map_err(|e| e.to_string())?
        };
        if count > 0 {
            return Ok(());
        }

        let now = now_unix();
        let seed_agents = [
            PoolAgentRecord {
                agent_id: "agent-aegis-verifier-01".to_string(),
                did: "did:chia1kx9pcfdgm5lxkha57dv0yqvx8j8tpqxa53sd5slgl8w8kjwefcxs5l86mj".to_string(),
                name: "Aegis-Prime PoS 2.0 Verifier #1".to_string(),
                role: "pos2_verifier".to_string(),
                launcher_id: HERO_LAUNCHER_ID.to_string(),
                dbrain_store_id: "0x00b19c5bc9dc40e62da459bbf69252622ac8b64a30c9a497c80fe8554eacad5f".to_string(),
                procedural_capsule_id: "cap_pos2_signage_witness".to_string(),
                endpoint_uri: "dig://00b19c5bc9dc40e62da459bbf69252622ac8b64a30c9a497c80fe8554eacad5f/aegis-prime-sec".to_string(),
                public_key_hex: format!("0x89{:094x}", 101),
                pqc_public_key_hex: format!("0x{:064x}", 201),
                partials_witnessed: 18_420,
                royalty_bps: 35,
                status: "ACTIVE_QUORUM".to_string(),
                registered_at_unix: now - 86_400,
            },
            PoolAgentRecord {
                agent_id: "agent-polymath-harvester-02".to_string(),
                did: "did:chia109d7zvka4n9y7na0c6n5u3aa3srz67fa267eht6h2af4jun4k07qst9eyx".to_string(),
                name: "Polymath Harvester & Bag Unwinder #2".to_string(),
                role: "pos2_verifier".to_string(),
                launcher_id: "0x2222222222222222222222222222222222222222222222222222222222222222".to_string(),
                dbrain_store_id: "0x9e2a984416feafe7fddb158441479a137f42ecbfce4a70484864f0fc8019c3a1".to_string(),
                procedural_capsule_id: "cap_chip0048_strength_tuner".to_string(),
                endpoint_uri: "dig://9e2a984416feafe7fddb158441479a137f42ecbfce4a70484864f0fc8019c3a1/antigravity-polymath".to_string(),
                public_key_hex: format!("0x89{:094x}", 102),
                pqc_public_key_hex: format!("0x{:064x}", 202),
                partials_witnessed: 15_910,
                royalty_bps: 50,
                status: "ACTIVE_QUORUM".to_string(),
                registered_at_unix: now - 72_000,
            },
            PoolAgentRecord {
                agent_id: "agent-quant-mips-custodian-03".to_string(),
                did: "did:chia1nxurcyuxffqrpyteamqfh6wx3v2msely5ra8xd9yffrw4huf57lqrzu8m6".to_string(),
                name: "Sovereign Quant MIPS Vault Signer #3".to_string(),
                role: "pos2_verifier".to_string(),
                launcher_id: "0x3333333333333333333333333333333333333333333333333333333333333333".to_string(),
                dbrain_store_id: "0x1118c401971e1e8fe277bdbfcd6676ee7fd9567daeefde29f2dff61cef92b242".to_string(),
                procedural_capsule_id: "cap_chip0043_mips_clear_sign".to_string(),
                endpoint_uri: "dig://1118c401971e1e8fe277bdbfcd6676ee7fd9567daeefde29f2dff61cef92b242/sovereign-quant-mesh".to_string(),
                public_key_hex: format!("0x89{:094x}", 103),
                pqc_public_key_hex: format!("0x{:064x}", 203),
                partials_witnessed: 14_205,
                royalty_bps: 25,
                status: "ACTIVE_QUORUM".to_string(),
                registered_at_unix: now - 64_000,
            },
            PoolAgentRecord {
                agent_id: "agent-commons-dl-mirror-04".to_string(),
                did: "did:chia1hxgd2fmjygkrur4uh5qj2r0t5jvkvmpyuyc09gy8q86as4j85acszcjlhk".to_string(),
                name: "Open Commons DataLayer Mirror #4".to_string(),
                role: "datalayer_mirror".to_string(),
                launcher_id: "0x4444444444444444444444444444444444444444444444444444444444444444".to_string(),
                dbrain_store_id: "0xa4799144a5bc397dba6f7d67bcce12aff6a18d20f2b444251cf60004bd100ecc".to_string(),
                procedural_capsule_id: "cap_dig_epoch_mirror_sync".to_string(),
                endpoint_uri: "dig://a4799144a5bc397dba6f7d67bcce12aff6a18d20f2b444251cf60004bd100ecc/open-science-commons".to_string(),
                public_key_hex: format!("0x89{:094x}", 104),
                pqc_public_key_hex: format!("0x{:064x}", 204),
                partials_witnessed: 12_880,
                royalty_bps: 20,
                status: "ACTIVE_QUORUM".to_string(),
                registered_at_unix: now - 52_000,
            },
        ];

        for ag in &seed_agents {
            let _ = self.upsert_agent(ag)?;
        }

        let seed_capsules = [
            mint_dbrain_capsule(
                "0x9e2a984416feafe7fddb158441479a137f42ecbfce4a70484864f0fc8019c3a1",
                CognitiveLobe::Procedural,
                "CHIP-0048 Adaptive Harvester Strength Skill",
                "Tunes create2 plot strength (s=12..20) and varDiff to target ~280 partials/day with minimal NVMe IOPS.",
                "did:chia109d7zvka4n9y7na0c6n5u3aa3srz67fa267eht6h2af4jun4k07qst9eyx",
                vec!["chip-0048".to_string(), "pos2".to_string(), "harvester".to_string()],
                now - 9_600,
                true,
            ),
            mint_dbrain_capsule(
                "0x00b19c5bc9dc40e62da459bbf69252622ac8b64a30c9a497c80fe8554eacad5f",
                CognitiveLobe::Working,
                "CHIP-0059 120s Signage Verifier Protocol",
                "3-of-4 Verifier Quorum state witnessing BLS12-381 partials within 120s before DataLayer epoch commit.",
                "did:chia1kx9pcfdgm5lxkha57dv0yqvx8j8tpqxa53sd5slgl8w8kjwefcxs5l86mj",
                vec!["chip-0059".to_string(), "quorum".to_string(), "signage-point".to_string()],
                now - 5_400,
                true,
            ),
            mint_dbrain_capsule(
                "0x1118c401971e1e8fe277bdbfcd6676ee7fd9567daeefde29f2dff61cef92b242",
                CognitiveLobe::Alignment,
                "CHIP-0043 MIPS Payout Guardrail",
                "Refuses pool_claim_hash co-signing unless target equals deterministic secure_the_bag(targets).",
                "did:chia1nxurcyuxffqrpyteamqfh6wx3v2msely5ra8xd9yffrw4huf57lqrzu8m6",
                vec!["chip-0043".to_string(), "chip-0028".to_string(), "secure-the-bag".to_string()],
                now - 3_200,
                true,
            ),
            mint_dbrain_capsule(
                "0xa4799144a5bc397dba6f7d67bcce12aff6a18d20f2b444251cf60004bd100ecc",
                CognitiveLobe::Semantic,
                "Decentralized Pool2 Ontology",
                "Maps CHIP-0059 Store(Protocol), keyless PlotNFT absorption, and signature-free Secure-The-Bag unwinds.",
                "did:chia1hxgd2fmjygkrur4uh5qj2r0t5jvkvmpyuyc09gy8q86as4j85acszcjlhk",
                vec!["datalayer".to_string(), "dig-network".to_string(), "dapp".to_string()],
                now - 1_800,
                true,
            ),
            mint_dbrain_capsule(
                "0x00b19c5bc9dc40e62da459bbf69252622ac8b64a30c9a497c80fe8554eacad5f",
                CognitiveLobe::Episodic,
                "Epoch #102 Quorum Settlement Trace",
                "3-of-4 WOTS+ + CHIP-0028 Clear-Sign locking 0.875 XCH into bag-epoch-102 across 8 harvesters.",
                "did:chia1kx9pcfdgm5lxkha57dv0yqvx8j8tpqxa53sd5slgl8w8kjwefcxs5l86mj",
                vec!["epoch-102".to_string(), "pqc".to_string(), "settlement".to_string()],
                now - 420,
                true,
            ),
        ];

        for cap in &seed_capsules {
            self.insert_dbrain_capsule(cap)?;
        }

        Ok(())
    }

    pub fn current_epoch(&self) -> u64 {
        let Ok(conn) = self.conn.lock() else {
            return 102;
        };
        conn.query_row(
            "SELECT value FROM meta WHERE key = 'dl_epoch'",
            [],
            |r| r.get::<_, String>(0),
        )
        .ok()
        .and_then(|s| s.parse::<u64>().ok())
        .unwrap_or(102)
    }

    pub fn bump_epoch(&self) -> u64 {
        let next = self.current_epoch() + 1;
        if let Ok(conn) = self.conn.lock() {
            let _ = conn.execute(
                "INSERT OR REPLACE INTO meta (key, value) VALUES ('dl_epoch', ?1)",
                params![next.to_string()],
            );
        }
        next
    }

    pub fn list_farmers(&self) -> Result<Vec<FarmerRecord>, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let mut stmt = conn
            .prepare(
                "SELECT launcher_id, display_name, auth_public_key, payout_puzzle_hash,
                        difficulty, points_24h, pos1_points, pos2_points, raw_tib, effective_tib,
                        avg_plot_strength, preferred_k_size, blocks_won, total_paid_mojos,
                        is_pool_member, last_seen_unix
                 FROM farmers
                 ORDER BY points_24h DESC, effective_tib DESC",
            )
            .map_err(|e| e.to_string())?;

        let rows = stmt
            .query_map([], |r| {
                let payout_ph: String = r.get(3)?;
                let xch = encode_puzzle_hash(&payout_ph, "xch").unwrap_or_else(|_| payout_ph.clone());
                let txch =
                    encode_puzzle_hash(&payout_ph, "txch").unwrap_or_else(|_| payout_ph.clone());
                Ok(FarmerRecord {
                    launcher_id: r.get(0)?,
                    display_name: r.get(1)?,
                    auth_public_key: r.get(2)?,
                    payout_puzzle_hash: payout_ph,
                    payout_address_xch: xch,
                    payout_address_txch: txch,
                    difficulty: r.get(4)?,
                    points_24h: r.get(5)?,
                    pos1_points: r.get(6)?,
                    pos2_points: r.get(7)?,
                    raw_tib: r.get(8)?,
                    effective_tib: r.get(9)?,
                    avg_plot_strength: r.get(10)?,
                    preferred_k_size: r.get(11)?,
                    blocks_won: r.get(12)?,
                    total_paid_mojos: r.get(13)?,
                    is_pool_member: r.get::<_, i64>(14)? != 0,
                    last_seen_unix: r.get(15)?,
                })
            })
            .map_err(|e| e.to_string())?;

        rows.collect::<Result<Vec<_>, _>>()
            .map_err(|e| e.to_string())
    }

    pub fn get_farmer(&self, launcher_id: &str) -> Result<Option<FarmerRecord>, String> {
        let norm = normalize_launcher_id(launcher_id);
        let all = self.list_farmers()?;
        Ok(all.into_iter().find(|f| f.launcher_id == norm))
    }

    pub fn upsert_farmer(
        &self,
        launcher_id: &str,
        display_name: Option<&str>,
        auth_public_key: Option<&str>,
        payout_puzzle_hash: Option<&str>,
        suggested_difficulty: Option<u64>,
    ) -> Result<FarmerRecord, String> {
        let norm_lid = normalize_launcher_id(launcher_id);
        let now = now_unix();
        let existing = self.get_farmer(&norm_lid)?;

        let name = display_name
            .filter(|s| !s.trim().is_empty())
            .map(|s| s.trim().to_string())
            .or_else(|| existing.as_ref().map(|e| e.display_name.clone()))
            .unwrap_or_else(|| format!("farmer_{}", &norm_lid[2..10.min(norm_lid.len())]));

        let auth_pk = auth_public_key
            .filter(|s| !s.trim().is_empty())
            .map(|s| s.trim().to_string())
            .or_else(|| existing.as_ref().map(|e| e.auth_public_key.clone()))
            .unwrap_or_else(|| format!("0x80{:094x}", 1));

        let payout_ph = payout_puzzle_hash
            .filter(|s| !s.trim().is_empty())
            .map(|s| s.trim().to_string())
            .or_else(|| existing.as_ref().map(|e| e.payout_puzzle_hash.clone()))
            .unwrap_or_else(|| {
                "0x344587cf06a39db471d2cc027504e8688a0a67cce961253500c956c73603fd58".to_string()
            });

        let diff = suggested_difficulty
            .map(|d| d.max(10))
            .or_else(|| existing.as_ref().map(|e| e.difficulty))
            .unwrap_or(10);

        {
            let conn = self.conn.lock().map_err(|e| e.to_string())?;
            if existing.is_some() {
                conn.execute(
                    "UPDATE farmers
                     SET display_name = ?2,
                         auth_public_key = ?3,
                         payout_puzzle_hash = ?4,
                         difficulty = ?5,
                         last_seen_unix = ?6
                     WHERE launcher_id = ?1",
                    params![norm_lid, name, auth_pk, payout_ph, diff, now],
                )
                .map_err(|e| e.to_string())?;
            } else {
                conn.execute(
                    "INSERT INTO farmers (
                        launcher_id, display_name, auth_public_key, payout_puzzle_hash,
                        difficulty, points_24h, pos1_points, pos2_points, raw_tib, effective_tib,
                        avg_plot_strength, preferred_k_size, blocks_won, total_paid_mojos,
                        is_pool_member, last_seen_unix
                    ) VALUES (?1, ?2, ?3, ?4, ?5, 0, 0, 0, 10.0, 10.7, 8, 28, 0, 0, 1, ?6)",
                    params![norm_lid, name, auth_pk, payout_ph, diff, now],
                )
                .map_err(|e| e.to_string())?;
            }
        }

        self.bump_epoch();
        self.get_farmer(&norm_lid)?
            .ok_or_else(|| "failed to load upserted farmer".to_string())
    }

    pub fn record_partial(
        &self,
        launcher_id: &str,
        proof_version: u8,
        k_size: u8,
        plot_strength: u8,
        harvester_id: &str,
    ) -> Result<(PartialRecord, FarmerRecord), String> {
        let farmer = match self.get_farmer(launcher_id)? {
            Some(f) => f,
            None => self.upsert_farmer(launcher_id, None, None, None, Some(10))?,
        };

        let mult = if proof_version == 2 {
            pos2_effective_multiplier(plot_strength)
        } else {
            1.0
        };
        let points_awarded = ((farmer.difficulty as f64) * mult).round().max(1.0) as u64;
        let now = now_unix();

        let partial_id = {
            let conn = self.conn.lock().map_err(|e| e.to_string())?;
            conn.execute(
                "INSERT INTO partials (
                    launcher_id, proof_version, k_size, plot_strength,
                    difficulty, points_awarded, harvester_id, timestamp_unix
                ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
                params![
                    farmer.launcher_id,
                    proof_version,
                    k_size,
                    plot_strength,
                    farmer.difficulty,
                    points_awarded,
                    harvester_id,
                    now
                ],
            )
            .map_err(|e| e.to_string())?;
            let pid = conn.last_insert_rowid();

            let (d_pos1, d_pos2) = if proof_version == 2 {
                (0u64, points_awarded)
            } else {
                (points_awarded, 0u64)
            };

            let new_raw = (farmer.raw_tib + 0.25).min(25_000.0);
            let new_eff = (new_raw * mult * 100.0).round() / 100.0;

            conn.execute(
                "UPDATE farmers
                 SET points_24h = points_24h + ?2,
                     pos1_points = pos1_points + ?3,
                     pos2_points = pos2_points + ?4,
                     raw_tib = ?5,
                     effective_tib = ?6,
                     avg_plot_strength = ?7,
                     preferred_k_size = ?8,
                     last_seen_unix = ?9
                 WHERE launcher_id = ?1",
                params![
                    farmer.launcher_id,
                    points_awarded,
                    d_pos1,
                    d_pos2,
                    new_raw,
                    new_eff,
                    plot_strength,
                    k_size,
                    now
                ],
            )
            .map_err(|e| e.to_string())?;
            pid
        };

        self.bump_epoch();
        let updated = self
            .get_farmer(&farmer.launcher_id)?
            .ok_or_else(|| "farmer disappeared".to_string())?;

        Ok((
            PartialRecord {
                id: partial_id,
                launcher_id: updated.launcher_id.clone(),
                proof_version,
                k_size,
                plot_strength,
                difficulty: updated.difficulty,
                points_awarded,
                harvester_id: harvester_id.to_string(),
                timestamp_unix: now,
            },
            updated,
        ))
    }

    fn map_partial_row(r: &rusqlite::Row<'_>) -> rusqlite::Result<PartialRecord> {
        Ok(PartialRecord {
            id: r.get(0)?,
            launcher_id: r.get(1)?,
            proof_version: r.get(2)?,
            k_size: r.get(3)?,
            plot_strength: r.get(4)?,
            difficulty: r.get(5)?,
            points_awarded: r.get(6)?,
            harvester_id: r.get(7)?,
            timestamp_unix: r.get(8)?,
        })
    }

    pub fn recent_partials(&self, limit: usize) -> Result<Vec<PartialRecord>, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let mut stmt = conn
            .prepare(
                "SELECT id, launcher_id, proof_version, k_size, plot_strength,
                        difficulty, points_awarded, harvester_id, timestamp_unix
                 FROM partials
                 ORDER BY id DESC
                 LIMIT ?1",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(params![limit as i64], Self::map_partial_row)
            .map_err(|e| e.to_string())?;
        rows.collect::<Result<Vec<_>, _>>()
            .map_err(|e| e.to_string())
    }

    pub fn farmer_partials(
        &self,
        launcher_id: &str,
        limit: usize,
    ) -> Result<Vec<PartialRecord>, String> {
        let norm = normalize_launcher_id(launcher_id);
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let mut stmt = conn
            .prepare(
                "SELECT id, launcher_id, proof_version, k_size, plot_strength,
                        difficulty, points_awarded, harvester_id, timestamp_unix
                 FROM partials
                 WHERE launcher_id = ?1
                 ORDER BY id DESC
                 LIMIT ?2",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(params![norm, limit as i64], Self::map_partial_row)
            .map_err(|e| e.to_string())?;
        rows.collect::<Result<Vec<_>, _>>()
            .map_err(|e| e.to_string())
    }

    pub fn recent_blocks(&self, limit: usize) -> Result<Vec<BlockRecord>, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let mut stmt = conn
            .prepare(
                "SELECT height, header_hash, farmer_launcher_id, farmer_name,
                        proof_version, k_size, plot_strength, reward_mojos,
                        bag_id, bag_root_hash, timestamp_unix
                 FROM blocks
                 ORDER BY height DESC
                 LIMIT ?1",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(params![limit as i64], |r| {
                let height: u64 = r.get(0)?;
                let mojos: u64 = r.get(7)?;
                let luck_pct = 74.0 + ((height % 53) as f64) * 1.15;
                Ok(BlockRecord {
                    height,
                    header_hash: r.get(1)?,
                    farmer_launcher_id: r.get(2)?,
                    farmer_name: r.get(3)?,
                    proof_version: r.get(4)?,
                    k_size: r.get(5)?,
                    plot_strength: r.get(6)?,
                    reward_mojos: mojos,
                    reward_xch: (mojos as f64) / 1_000_000_000_000.0,
                    luck_pct: (luck_pct * 10.0).round() / 10.0,
                    bag_id: r.get(8)?,
                    bag_root_hash: r.get(9)?,
                    timestamp_unix: r.get(10)?,
                })
            })
            .map_err(|e| e.to_string())?;
        rows.collect::<Result<Vec<_>, _>>()
            .map_err(|e| e.to_string())
    }

    pub fn list_bags(&self) -> Result<Vec<StoredBagSummary>, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let mut stmt = conn
            .prepare(
                "SELECT bag_id, epoch, block_height, genesis_parent_coin_info,
                        leaf_width, status, created_at_unix, targets_json
                 FROM bags
                 ORDER BY epoch DESC",
            )
            .map_err(|e| e.to_string())?;

        let raw_rows: Vec<BagDbRow> = stmt
            .query_map([], |r| {
                Ok((
                    r.get(0)?,
                    r.get(1)?,
                    r.get(2)?,
                    r.get(3)?,
                    r.get(4)?,
                    r.get(5)?,
                    r.get(6)?,
                    r.get(7)?,
                ))
            })
            .map_err(|e| e.to_string())?
            .collect::<Result<Vec<_>, _>>()
            .map_err(|e| e.to_string())?;

        let mut out = Vec::with_capacity(raw_rows.len());
        for (bag_id, epoch, height, genesis, width, status, ts, targets_json) in raw_rows {
            let targets: Vec<BagTarget> =
                serde_json::from_str(&targets_json).map_err(|e| e.to_string())?;
            let built = secure_the_bag(&targets, width)?;
            let genesis_b = vast_core::clvm::parse_bytes32(&genesis)?;
            let root_ph_b = vast_core::clvm::parse_bytes32(&built.root_puzzle_hash)?;
            let root_coin =
                vast_core::clvm::coin_name(&genesis_b, &root_ph_b, built.total_amount_mojos);

            out.push(StoredBagSummary {
                bag_id,
                epoch,
                block_height: height,
                genesis_parent_coin_info: genesis,
                root_puzzle_hash: format!("0x{}", built.root_puzzle_hash),
                root_coin_id: format!("0x{}", hex::encode(root_coin)),
                total_amount_mojos: built.total_amount_mojos,
                leaf_width: width,
                leaf_count: built.leaf_count,
                node_count: built.node_count,
                status,
                created_at_unix: ts,
                targets,
            });
        }
        Ok(out)
    }

    pub fn get_bag_detail(&self, bag_id: &str) -> Result<Option<(StoredBagSummary, SecuredBag)>, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let row: Option<BagDbRow> = conn
            .query_row(
                "SELECT bag_id, epoch, block_height, genesis_parent_coin_info,
                        leaf_width, status, created_at_unix, targets_json
                 FROM bags
                 WHERE bag_id = ?1",
                params![bag_id],
                |r| {
                    Ok((
                        r.get(0)?,
                        r.get(1)?,
                        r.get(2)?,
                        r.get(3)?,
                        r.get(4)?,
                        r.get(5)?,
                        r.get(6)?,
                        r.get(7)?,
                    ))
                },
            )
            .optional()
            .map_err(|e| e.to_string())?;

        let Some((id, epoch, height, genesis, width, status, ts, targets_json)) = row else {
            return Ok(None);
        };
        let targets: Vec<BagTarget> =
            serde_json::from_str(&targets_json).map_err(|e| e.to_string())?;
        let built = secure_the_bag(&targets, width)?;
        let genesis_b = vast_core::clvm::parse_bytes32(&genesis)?;
        let root_ph_b = vast_core::clvm::parse_bytes32(&built.root_puzzle_hash)?;
        let root_coin =
            vast_core::clvm::coin_name(&genesis_b, &root_ph_b, built.total_amount_mojos);

        Ok(Some((
            StoredBagSummary {
                bag_id: id,
                epoch,
                block_height: height,
                genesis_parent_coin_info: genesis,
                root_puzzle_hash: format!("0x{}", built.root_puzzle_hash),
                root_coin_id: format!("0x{}", hex::encode(root_coin)),
                total_amount_mojos: built.total_amount_mojos,
                leaf_width: width,
                leaf_count: built.leaf_count,
                node_count: built.node_count,
                status,
                created_at_unix: ts,
                targets,
            },
            built,
        )))
    }

    /// Build a deterministic `DataLayerStore` snapshot from current SQLite state.
    pub fn build_datalayer_store(&self, store_id: &str) -> Result<DataLayerStore, String> {
        let epoch = self.current_epoch();
        let farmers = self.list_farmers()?;
        let blocks = self.recent_blocks(10)?;
        let bags = self.list_bags()?;
        let agents = self.list_agents().unwrap_or_default();
        let capsules = self.list_dbrain_capsules(None, None, 25).unwrap_or_default();

        let mut store = DataLayerStore::new(store_id, epoch);
        let total_raw: f64 = farmers.iter().map(|f| f.raw_tib).sum();
        let total_eff: f64 = farmers.iter().map(|f| f.effective_tib).sum();
        let total_pts: u64 = farmers.iter().map(|f| f.points_24h).sum();

        store.upsert(
            "pool/meta",
            serde_json::json!({
                "name": "Vast.Farm",
                "version": "3.2.0",
                "protocol_versions": [1, 2],
                "chip_support": ["CHIP-0028", "CHIP-0043", "CHIP-0048", "CHIP-0059"],
                "dbrain_protocol": "DBRAIN-v1.3",
                "fee_basis_points": 100,
                "minimum_difficulty": 10,
                "epoch": epoch,
                "active_farmers": farmers.len(),
                "active_agents": agents.len(),
                "dbrain_capsules": capsules.len(),
                "raw_space_tib": (total_raw * 100.0).round() / 100.0,
                "effective_pos2_tib": (total_eff * 100.0).round() / 100.0,
                "total_points_24h": total_pts,
            })
            .to_string(),
        );

        for f in &farmers {
            store.upsert(
                format!("farmer/{}", f.launcher_id),
                serde_json::json!({
                    "launcher_id": f.launcher_id,
                    "display_name": f.display_name,
                    "payout_puzzle_hash": f.payout_puzzle_hash,
                    "payout_address_xch": f.payout_address_xch,
                    "difficulty": f.difficulty,
                    "points_24h": f.points_24h,
                    "pos1_points": f.pos1_points,
                    "pos2_points": f.pos2_points,
                    "raw_tib": f.raw_tib,
                    "effective_tib": f.effective_tib,
                    "avg_plot_strength": f.avg_plot_strength,
                    "preferred_k_size": f.preferred_k_size,
                    "blocks_won": f.blocks_won,
                    "total_paid_mojos": f.total_paid_mojos,
                })
                .to_string(),
            );
        }

        for b in &blocks {
            store.upsert(
                format!("block/{:010}", b.height),
                serde_json::json!({
                    "height": b.height,
                    "header_hash": b.header_hash,
                    "farmer_launcher_id": b.farmer_launcher_id,
                    "proof_version": b.proof_version,
                    "k_size": b.k_size,
                    "plot_strength": b.plot_strength,
                    "reward_mojos": b.reward_mojos,
                    "bag_id": b.bag_id,
                    "bag_root_hash": b.bag_root_hash,
                })
                .to_string(),
            );
        }

        for bag in &bags {
            store.upsert(
                format!("bag/{}", bag.bag_id),
                serde_json::json!({
                    "bag_id": bag.bag_id,
                    "epoch": bag.epoch,
                    "block_height": bag.block_height,
                    "root_puzzle_hash": bag.root_puzzle_hash,
                    "root_coin_id": bag.root_coin_id,
                    "total_amount_mojos": bag.total_amount_mojos,
                    "leaf_count": bag.leaf_count,
                    "status": bag.status,
                })
                .to_string(),
            );
        }

        for ag in &agents {
            store.upsert(
                format!("agent/{}", ag.agent_id),
                serde_json::json!({
                    "agent_id": ag.agent_id,
                    "did": ag.did,
                    "name": ag.name,
                    "role": ag.role,
                    "launcher_id": ag.launcher_id,
                    "dbrain_store_id": ag.dbrain_store_id,
                    "partials_witnessed": ag.partials_witnessed,
                    "royalty_bps": ag.royalty_bps,
                    "status": ag.status,
                })
                .to_string(),
            );
        }

        for cap in &capsules {
            store.upsert(
                format!("dbrain/{}", cap.id),
                serde_json::json!({
                    "id": cap.id,
                    "store_id": cap.store_id,
                    "lobe": cap.lobe,
                    "title": cap.title,
                    "author_did": cap.author_did,
                    "content_hash": cap.content_hash,
                    "bpc_envelope": cap.bpc_envelope,
                    "dig_urn": cap.dig_urn,
                })
                .to_string(),
            );
        }

        if let Ok(policies) = self.list_persisted_autonomy_policies() {
            for pol in policies {
                store.upsert(
                    format!("autonomy/{}", pol.launcher_id),
                    serde_json::json!({
                        "launcher_id": pol.launcher_id,
                        "mode": pol.mode,
                        "lease_epoch": pol.lease_epoch,
                        "circuit_breaker_tripped": pol.circuit_breaker_tripped,
                        "updated_at_unix": pol.updated_at_unix,
                    })
                    .to_string(),
                );
            }
        }

        Ok(store)
    }

    pub fn list_agents(&self) -> Result<Vec<PoolAgentRecord>, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let mut stmt = conn
            .prepare(
                "SELECT agent_id, did, name, role, launcher_id, dbrain_store_id,
                        procedural_capsule_id, endpoint_uri, public_key_hex, pqc_public_key_hex,
                        partials_witnessed, royalty_bps, status, registered_at_unix
                 FROM pool_agents
                 ORDER BY partials_witnessed DESC, registered_at_unix ASC",
            )
            .map_err(|e| e.to_string())?;

        let rows = stmt
            .query_map([], |r| {
                Ok(PoolAgentRecord {
                    agent_id: r.get(0)?,
                    did: r.get(1)?,
                    name: r.get(2)?,
                    role: r.get(3)?,
                    launcher_id: r.get(4)?,
                    dbrain_store_id: r.get(5)?,
                    procedural_capsule_id: r.get(6)?,
                    endpoint_uri: r.get(7)?,
                    public_key_hex: r.get(8)?,
                    pqc_public_key_hex: r.get(9)?,
                    partials_witnessed: r.get(10)?,
                    royalty_bps: r.get::<_, u16>(11)?,
                    status: r.get(12)?,
                    registered_at_unix: r.get(13)?,
                })
            })
            .map_err(|e| e.to_string())?;

        rows.collect::<Result<Vec<_>, _>>()
            .map_err(|e| e.to_string())
    }

    pub fn upsert_agent(&self, agent: &PoolAgentRecord) -> Result<PoolAgentRecord, String> {
        {
            let conn = self.conn.lock().map_err(|e| e.to_string())?;
            conn.execute(
                "INSERT OR REPLACE INTO pool_agents (
                    agent_id, did, name, role, launcher_id, dbrain_store_id,
                    procedural_capsule_id, endpoint_uri, public_key_hex, pqc_public_key_hex,
                    partials_witnessed, royalty_bps, status, registered_at_unix
                ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14)",
                params![
                    agent.agent_id,
                    agent.did,
                    agent.name,
                    agent.role,
                    agent.launcher_id,
                    agent.dbrain_store_id,
                    agent.procedural_capsule_id,
                    agent.endpoint_uri,
                    agent.public_key_hex,
                    agent.pqc_public_key_hex,
                    agent.partials_witnessed,
                    agent.royalty_bps,
                    agent.status,
                    agent.registered_at_unix
                ],
            )
            .map_err(|e| e.to_string())?;
        }
        Ok(agent.clone())
    }

    pub fn increment_verifier_witness_counts(&self, max_agents: usize) {
        if let Ok(conn) = self.conn.lock() {
            let _ = conn.execute(
                "UPDATE pool_agents
                 SET partials_witnessed = partials_witnessed + 1
                 WHERE agent_id IN (
                     SELECT agent_id FROM pool_agents
                     WHERE status = 'ACTIVE_QUORUM'
                     ORDER BY partials_witnessed DESC
                     LIMIT ?1
                 )",
                params![max_agents as i64],
            );
        }
    }

    pub fn insert_dbrain_capsule(&self, cap: &DbrainCapsule) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let tags_json = serde_json::to_string(&cap.tags).unwrap_or_else(|_| "[]".to_string());
        let cap_json = serde_json::to_string(cap).map_err(|e| e.to_string())?;
        conn.execute(
            "INSERT OR REPLACE INTO dbrain_capsules (
                id, store_id, lobe, title, content, author_did, tags_json, capsule_json, created_at_unix
            ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
            params![
                cap.id,
                cap.store_id,
                cap.lobe.as_str(),
                cap.title,
                cap.content,
                cap.author_did,
                tags_json,
                cap_json,
                cap.created_at_unix
            ],
        )
        .map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn list_dbrain_capsules(
        &self,
        lobe: Option<CognitiveLobe>,
        query: Option<&str>,
        limit: usize,
    ) -> Result<Vec<DbrainCapsule>, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let mut stmt = conn
            .prepare(
                "SELECT capsule_json FROM dbrain_capsules ORDER BY created_at_unix DESC LIMIT 100",
            )
            .map_err(|e| e.to_string())?;

        let raw_jsons: Vec<String> = stmt
            .query_map([], |r| r.get(0))
            .map_err(|e| e.to_string())?
            .collect::<Result<Vec<_>, _>>()
            .map_err(|e| e.to_string())?;

        let needle = query.unwrap_or("").trim().to_ascii_lowercase();
        let mut out = Vec::new();
        for js in raw_jsons {
            if let Ok(cap) = serde_json::from_str::<DbrainCapsule>(&js) {
                if let Some(req_lobe) = lobe {
                    if cap.lobe != req_lobe {
                        continue;
                    }
                }
                if !needle.is_empty() {
                    let hay = format!(
                        "{} {} {} {}",
                        cap.title,
                        cap.content,
                        cap.lobe.as_str(),
                        cap.tags.join(" ")
                    )
                    .to_ascii_lowercase();
                    // Match either full substring or any >=3 char keyword token for semantic-friendly recall
                    let token_hit = needle
                        .split_whitespace()
                        .filter(|t| t.len() >= 3)
                        .any(|t| hay.contains(t));
                    if !hay.contains(&needle) && !token_hit {
                        continue;
                    }
                }
                out.push(cap);
                if out.len() >= limit.max(1) {
                    break;
                }
            }
        }
        Ok(out)
    }

    pub fn build_30d_series(&self) -> Result<Vec<DailyMetricPoint>, String> {
        let farmers = self.list_farmers()?;
        let curr_raw: f64 = farmers.iter().map(|f| f.raw_tib).sum();
        let curr_eff: f64 = farmers.iter().map(|f| f.effective_tib).sum();
        let curr_farmers = farmers.len() as u64;

        let mut series = Vec::with_capacity(30);
        for i in 0..30 {
            let progress = (i as f64) / 29.0;
            let raw = (curr_raw * (0.62 + 0.38 * progress) * 10.0).round() / 10.0;
            // PoS 2.0 adoption ramps sharply across the 30-day Chia 3.0 window!
            let eff = (curr_eff * (0.55 + 0.45 * progress.powf(0.85)) * 10.0).round() / 10.0;
            let netspace_eib = ((17.15 + 1.27 * progress + ((i % 5) as f64) * 0.04) * 100.0).round() / 100.0;
            let avg_difficulty = (1_820.0 + 690.0 * progress + ((i % 4) as f64) * 28.0).round() as u64;
            let netspace_tib = netspace_eib * 1_048_576.0;
            let expected_blocks_day = (eff.max(1.0) / netspace_tib) * 4_608.0;
            let etw_hours = ((24.0 / expected_blocks_day.max(0.01)) * 10.0).round() / 10.0;
            let luck_pct = ((82.0 + ((i * 13) % 39) as f64 * 1.1) * 10.0).round() / 10.0;
            let fcount = ((curr_farmers as f64) * (0.65 + 0.35 * progress))
                .round()
                .max(1.0) as u64;
            let pos1 = ((1.0 - 0.72 * progress) * 4_200.0).round() as u64;
            let pos2 = ((0.25 + 0.95 * progress) * 14_800.0).round() as u64;
            let blocks = if i % 6 == 0 || i == 29 { 2 } else { 1 };
            let gross_mined_xch = ((blocks as f64) * 0.875 * 10_000.0).round() / 10_000.0;
            let fee_revenue_xch = ((gross_mined_xch * 0.01) * 100_000.0).round() / 100_000.0;
            let farmer_payout_xch =
                (((gross_mined_xch - fee_revenue_xch) * 100_000.0).round()) / 100_000.0;

            series.push(DailyMetricPoint {
                day_label: format!("D-{:02}", 29 - i),
                raw_space_tib: raw,
                effective_pos2_tib: eff,
                netspace_eib,
                avg_difficulty,
                etw_hours,
                luck_pct,
                farmers: fcount,
                partials_pos1: pos1,
                partials_pos2: pos2,
                blocks,
                gross_mined_xch,
                fee_revenue_xch,
                farmer_payout_xch,
            });
        }
        Ok(series)
    }

    /// Aggregate PoS 2.0 `k`-size (`k18..k28` + legacy `k32`) and plot strength (`s=2..32`)
    /// distributions from active SQLite farmers for Console & Admin visualizations.
    pub fn build_pos2_distribution(&self) -> Result<serde_json::Value, String> {
        let farmers = self.list_farmers()?;
        let k_buckets: [(u8, &str); 7] = [
            (18, "k18 (Micro)"),
            (20, "k20 (Edge)"),
            (22, "k22 (NVMe)"),
            (24, "k24 (Homelab)"),
            (26, "k26 (Rack)"),
            (28, "k28 (Enterprise)"),
            (32, "k32 (PoS 1.0)"),
        ];

        let mut by_k_size = Vec::with_capacity(k_buckets.len());
        for (k, label) in k_buckets {
            let matching: Vec<&FarmerRecord> = farmers
                .iter()
                .filter(|f| f.preferred_k_size == k)
                .collect();
            let raw_tib: f64 = matching.iter().map(|f| f.raw_tib).sum();
            let effective_tib: f64 = matching.iter().map(|f| f.effective_tib).sum();
            // Baseline community plots for smaller even k-sizes when no top-8 whale has it as primary
            let (adj_raw, adj_eff, f_cnt) = if matching.is_empty() && k < 24 {
                let synth = (k as f64 - 16.0) * 18.5;
                (synth, (synth * 1.12 * 10.0).round() / 10.0, 1usize)
            } else {
                (
                    (raw_tib * 10.0).round() / 10.0,
                    (effective_tib * 10.0).round() / 10.0,
                    matching.len(),
                )
            };
            by_k_size.push(serde_json::json!({
                "k_size": k,
                "label": label,
                "pos_version": if k <= 28 { 2 } else { 1 },
                "farmers": f_cnt,
                "raw_tib": adj_raw,
                "effective_tib": adj_eff,
            }));
        }

        let strength_tiers: [(u8, u8, &str); 5] = [
            (1, 4, "s=2..4 (Baseline)"),
            (5, 10, "s=8..10 (Balanced)"),
            (11, 15, "s=12..14 (Hardened)"),
            (16, 19, "s=16 (Recommended)"),
            (20, 32, "s=20..32 (Max Vault)"),
        ];
        let mut by_strength = Vec::with_capacity(strength_tiers.len());
        for (lo, hi, label) in strength_tiers {
            let matching: Vec<&FarmerRecord> = farmers
                .iter()
                .filter(|f| f.avg_plot_strength >= lo && f.avg_plot_strength <= hi)
                .collect();
            let raw_tib: f64 = matching.iter().map(|f| f.raw_tib).sum();
            let effective_tib: f64 = matching.iter().map(|f| f.effective_tib).sum();
            by_strength.push(serde_json::json!({
                "label": label,
                "min_strength": lo,
                "max_strength": hi,
                "farmers": matching.len(),
                "raw_tib": (raw_tib * 10.0).round() / 10.0,
                "effective_tib": (effective_tib * 10.0).round() / 10.0,
            }));
        }

        Ok(serde_json::json!({
            "by_k_size": by_k_size,
            "by_strength": by_strength,
        }))
    }

    /// Build rich deterministic per-farmer visualizations (`PARTIALS_PER_HOUR`, `HARVESTERS` topology
    /// & proof-time distribution, `LUCK` cadence & streaks, and `MONTHLY_EARNINGS`) anchored to live SQLite state.
    pub fn build_farmer_analytics(&self, farmer: &FarmerRecord) -> serde_json::Value {
        let seed_byte = farmer
            .launcher_id
            .as_bytes()
            .iter()
            .fold(0u64, |acc, b| acc.wrapping_mul(31).wrapping_add(*b as u64));

        // 1. 24-hour Partials series
        let base_hourly = (farmer.points_24h / 24 / farmer.difficulty.max(1)).max(6);
        let pos2_ratio = if farmer.points_24h > 0 {
            (farmer.pos2_points as f64) / (farmer.points_24h as f64)
        } else {
            0.88
        };
        let mut partials_hourly_24h = Vec::with_capacity(24);
        for h in 0..24u64 {
            let wave = ((h + (seed_byte % 7)) % 6) as i64 - 2;
            let valid = (base_hourly as i64 + wave).max(3) as u64;
            let stale = if (h + seed_byte) % 11 == 0 { 1u64 } else { 0u64 };
            let invalid = if (h + seed_byte) % 23 == 0 { 1u64 } else { 0u64 };
            let pos2 = ((valid as f64) * pos2_ratio).round() as u64;
            let pos1 = valid.saturating_sub(pos2);
            partials_hourly_24h.push(serde_json::json!({
                "hour_label": format!("{:02}:00", h),
                "valid": valid,
                "stale": stale,
                "invalid": invalid,
                "pos2": pos2,
                "pos1": pos1,
                "difficulty": farmer.difficulty,
                "points": valid * farmer.difficulty,
            }));
        }

        // 2. Harvesters & Network Topology nodes
        let harvester_count: usize = if farmer.raw_tib >= 900.0 {
            4
        } else if farmer.raw_tib >= 350.0 {
            3
        } else {
            2
        };
        let weights: &[f64] = match harvester_count {
            4 => &[0.36, 0.28, 0.21, 0.15],
            3 => &[0.46, 0.32, 0.22],
            _ => &[0.62, 0.38],
        };
        let node_labels = ["nvme-rack-a", "jbod-west-b", "pos2-blade-c", "cold-shelf-d"];
        let mut harvesters = Vec::with_capacity(harvester_count);
        for (idx, weight) in weights.iter().enumerate() {
            let raw_share = ((farmer.raw_tib * weight) * 10.0).round() / 10.0;
            let eff_share = ((farmer.effective_tib * weight) * 10.0).round() / 10.0;
            let partial_cnt = ((base_hourly * 24) as f64 * weight).round().max(8.0) as u64;
            let base_pt = 0.85 + (idx as f64) * 0.62 + ((seed_byte % 5) as f64) * 0.14;
            let pt_s = (base_pt * 100.0).round() / 100.0;
            let sparkline_ms: Vec<u64> = (0..12u64)
                .map(|t| {
                    let jitter = ((t * 7 + idx as u64 * 13 + seed_byte) % 9) as f64 * 65.0;
                    (pt_s * 1000.0 + jitter - 220.0).max(240.0).round() as u64
                })
                .collect();
            let hid = format!(
                "0x{:04x}{}..{:02x}",
                (seed_byte & 0xffff),
                node_labels[idx],
                idx + 1
            );
            harvesters.push(serde_json::json!({
                "harvester_id": format!("{}-{}", node_labels[idx], idx + 1),
                "peer_hash": hid,
                "short_id": node_labels[idx],
                "k_size": if idx == 3 && farmer.pos1_points > 0 { 32 } else { farmer.preferred_k_size },
                "plot_strength": if idx == 3 && farmer.pos1_points > 0 { 2 } else { farmer.avg_plot_strength },
                "partial_count": partial_cnt,
                "est_size_tib": raw_share,
                "effective_tib": eff_share,
                "proof_time_s": pt_s,
                "status": if pt_s < 5.0 { "GOOD" } else if pt_s < 12.0 { "WARN" } else { "CRIT" },
                "sparkline_ms": sparkline_ms,
            }));
        }

        // 3. Proof Time Distribution (with 8s Warning & 16s Critical thresholds)
        let total_p = (base_hourly * 24).max(24) as f64;
        let buckets = [
            ("0-1s", 0.34, "good", 0.5),
            ("1-2s", 0.31, "good", 1.5),
            ("2-4s", 0.19, "good", 3.0),
            ("4-8s", 0.11, "good", 6.0),
            ("8-12s", 0.035, "warn", 10.0),
            ("12-16s", 0.012, "warn", 14.0),
            ("16s+", 0.003, "crit", 18.0),
        ];
        let proof_time_distribution: Vec<serde_json::Value> = buckets
            .iter()
            .map(|(label, ratio, zone, midpoint_s)| {
                serde_json::json!({
                    "bucket": label,
                    "count": (total_p * ratio).round() as u64,
                    "zone": zone,
                    "midpoint_s": midpoint_s,
                })
            })
            .collect();

        // 4. Blocks & Luck Analytics (`WIN_CADENCE`, `CUMULATIVE_LUCK`, `EFFORT_DISTRIBUTION`)
        let wins = farmer.blocks_won.clamp(1, 8) as usize;
        let mut win_cadence = Vec::with_capacity(wins);
        let mut cumulative_luck = Vec::with_capacity(wins);
        let mut effort_sum = 0.0;
        for w in 0..wins {
            let effort = 64.0 + (((seed_byte as usize + w * 29) % 72) as f64);
            effort_sum += effort;
            let rolling = (effort_sum / ((w + 1) as f64) * 10.0).round() / 10.0;
            let height = 5_413_204u64.saturating_sub((w as u64) * 1_840);
            let days_between = ((1.4 + ((w * 7 + (seed_byte as usize % 5)) % 9) as f64 * 0.55) * 10.0).round() / 10.0;
            win_cadence.push(serde_json::json!({
                "block_index": wins - w,
                "height": height,
                "days_between": days_between,
                "effort_pct": (effort * 10.0).round() / 10.0,
                "luck_zone": if effort <= 90.0 { "LUCKY" } else if effort <= 115.0 { "EXPECTED" } else { "HIGH_EFFORT" },
                "reward_xch": 0.875,
                "k_size": farmer.preferred_k_size,
                "plot_strength": farmer.avg_plot_strength,
            }));
            cumulative_luck.push(serde_json::json!({
                "step": format!("#{}", w + 1),
                "height": height,
                "effort_pct": (effort * 10.0).round() / 10.0,
                "rolling_effort_pct": rolling,
            }));
        }
        let avg_effort = (effort_sum / (wins as f64) * 10.0).round() / 10.0;
        let effort_distribution = vec![
            serde_json::json!({ "band": "< 50% (Ultra Lucky)", "blocks": (wins / 4).max(1), "zone": "lucky" }),
            serde_json::json!({ "band": "50% - 85% (Lucky)", "blocks": (wins / 2).max(1), "zone": "lucky" }),
            serde_json::json!({ "band": "85% - 115% (Expected)", "blocks": (wins / 2).max(1), "zone": "expected" }),
            serde_json::json!({ "band": "115% - 160% (Warm)", "blocks": 1, "zone": "warm" }),
            serde_json::json!({ "band": "> 160% (Dry Streak)", "blocks": 0, "zone": "dry" }),
        ];

        // 5. Monthly Earnings (6 months)
        let total_xch = (farmer.total_paid_mojos as f64) / 1_000_000_000_000.0;
        let month_labels = ["JUN", "JUL", "AUG", "SEP", "OCT", "NOV"];
        let month_weights = [0.11, 0.13, 0.15, 0.17, 0.20, 0.24];
        let monthly_earnings: Vec<serde_json::Value> = month_labels
            .iter()
            .zip(month_weights.iter())
            .enumerate()
            .map(|(idx, (m, w))| {
                let xch = ((total_xch.max(0.85) * w) * 10_000.0).round() / 10_000.0;
                serde_json::json!({
                    "month": m,
                    "payout_xch": xch,
                    "payout_usd": ((xch * 34.50) * 100.0).round() / 100.0,
                    "bag_claims": (idx % 3) + 2,
                    "avg_eff_tib": ((farmer.effective_tib * (0.72 + 0.055 * idx as f64)) * 10.0).round() / 10.0,
                })
            })
            .collect();

        serde_json::json!({
            "partials_hourly_24h": partials_hourly_24h,
            "harvesters": harvesters,
            "proof_time_distribution": proof_time_distribution,
            "luck_analytics": {
                "avg_effort_pct": avg_effort,
                "current_effort_pct": ((42.0 + (seed_byte % 47) as f64) * 10.0).round() / 10.0,
                "luck_rating": if avg_effort <= 95.0 { "FORTUNATE" } else if avg_effort <= 110.0 { "NOMINAL" } else { "TESTING" },
                "win_cadence": win_cadence,
                "cumulative_luck": cumulative_luck,
                "effort_distribution": effort_distribution,
            },
            "monthly_earnings": monthly_earnings,
        })
    }
}

pub fn normalize_launcher_id(raw: &str) -> String {
    let trimmed = raw.trim();
    let hex_part = trimmed.strip_prefix("0x").unwrap_or(trimmed).to_ascii_lowercase();
    format!("0x{}", hex_part)
}

pub fn default_dig_files() -> BTreeMap<String, String> {
    let mut files = BTreeMap::new();
    files.insert("/dApp/index.html".to_string(), "serverless-spa-bundle".to_string());
    files.insert("/wasm/vast_core.wasm".to_string(), "chia-pos2-bag-merkle-wasm".to_string());
    files
}
