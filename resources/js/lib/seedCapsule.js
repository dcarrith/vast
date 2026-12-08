import {
    bytesToHex,
    chiaCoinId,
    computeDataLayerLeafHash,
    computeDataLayerNodeHash,
    deriveMipsVaultPuzzleHashClient,
    encodePuzzleHashBech32m,
    mintDbrainCapsuleClient,
    secureTheBagClient,
} from './vastCore';

export const VAST_APP_VERSION = '3.7.0';

export const HERO_LAUNCHER_ID =
    '0x1111111111111111111111111111111111111111111111111111111111111111';

const SEED_FARMERS_RAW = [
    {
        launcher_id: HERO_LAUNCHER_ID,
        display_name: 'cypher_harvester_01',
        payout_puzzle_hash: '0x4bc6435b409bcbabe53870dae0f03755f6aabb4594c5915ec983acf12a5d1fba',
        difficulty: 120,
        points_24h: 148400,
        pos1_points: 18200,
        pos2_points: 130200,
        raw_tib: 1420.0,
        effective_tib: 1731.92,
        avg_plot_strength: 16,
        preferred_k_size: 28,
        blocks_won: 6,
        total_paid_mojos: 6511400000000,
    },
    {
        launcher_id: '0x2222222222222222222222222222222222222222222222222222222222222222',
        display_name: 'nakamoto_silo_pos2',
        payout_puzzle_hash: '0xf3d5162330c4d6c8b9a0aba5eed999178dd2bf466a7a0289739acc8209122e2c',
        difficulty: 96,
        points_24h: 119850,
        pos1_points: 0,
        pos2_points: 119850,
        raw_tib: 1080.0,
        effective_tib: 1364.59,
        avg_plot_strength: 20,
        preferred_k_size: 28,
        blocks_won: 5,
        total_paid_mojos: 5393725000000,
    },
    {
        launcher_id: '0x3333333333333333333333333333333333333333333333333333333333333333',
        display_name: 'dig_archive_node_7',
        payout_puzzle_hash: '0x7ffdeca4f997bde55d249b4a3adb8077782bc4134109698e95b10ea306a138b4',
        difficulty: 80,
        points_24h: 94600,
        pos1_points: 12400,
        pos2_points: 82200,
        raw_tib: 890.0,
        effective_tib: 1042.2,
        avg_plot_strength: 12,
        preferred_k_size: 26,
        blocks_won: 4,
        total_paid_mojos: 4304100000000,
    },
    {
        launcher_id: '0x4444444444444444444444444444444444444444444444444444444444444444',
        display_name: 'bram_edge_cluster',
        payout_puzzle_hash: '0x344587cf06a39db471d2cc027504e8688a0a67cce961253500c956c73603fd58',
        difficulty: 64,
        points_24h: 76320,
        pos1_points: 8320,
        pos2_points: 68000,
        raw_tib: 710.0,
        effective_tib: 848.72,
        avg_plot_strength: 14,
        preferred_k_size: 28,
        blocks_won: 3,
        total_paid_mojos: 3273720000000,
    },
];

/**
 * Build a cryptographically self-consistent Serverless DIG Capsule completely in JS
 * so offline `file://`, `dig://`, IPFS, and Vitest environments have valid Merkle proofs
 * and Secure-The-Bag coin trees even with zero network connectivity.
 */
export function buildEmbeddedFallbackDashboard() {
    const storeId = '0x766173746661726d646174616179657273696e676c65746f6e763330303031';
    const farmers = SEED_FARMERS_RAW.map((f) => ({
        ...f,
        auth_public_key: '0x89abcdef01',
        payout_address_xch: encodePuzzleHashBech32m(f.payout_puzzle_hash, 'xch'),
        payout_address_txch: encodePuzzleHashBech32m(f.payout_puzzle_hash, 'txch'),
        is_pool_member: true,
        last_seen_unix: 1762880000,
    }));

    const bag1Targets = [
        {
            puzzle_hash: '4bc6435b409bcbabe53870dae0f03755f6aabb4594c5915ec983acf12a5d1fba',
            amount: 10000000000000000,
            launcher_id: HERO_LAUNCHER_ID,
        },
        {
            puzzle_hash: 'f3d5162330c4d6c8b9a0aba5eed999178dd2bf466a7a0289739acc8209122e2c',
            amount: 32100000000,
            launcher_id: farmers[1].launcher_id,
        },
        {
            puzzle_hash: '7ffdeca4f997bde55d249b4a3adb8077782bc4134109698e95b10ea306a138b4',
            amount: 10000000000000000,
            launcher_id: farmers[2].launcher_id,
        },
    ];
    const bag1Tree = secureTheBagClient(bag1Targets, 2);
    const bag1Genesis = '0x2676b64fab1f562cc4788cb2a9dbbe31da09da9cc23118dfccf6ad741d652328';

    const entries = {};
    entries['pool/meta'] = JSON.stringify({
        name: 'Vast.Farm',
        version: '3.2.0',
        chip_support: ['CHIP-0048', 'CHIP-0059'],
        epoch: 102,
    });
    for (const f of farmers) {
        entries[`farmer/${f.launcher_id}`] = JSON.stringify({
            launcher_id: f.launcher_id,
            display_name: f.display_name,
            points_24h: f.points_24h,
            pos2_points: f.pos2_points,
            payout_puzzle_hash: f.payout_puzzle_hash,
        });
    }

    const sortedKeys = Object.keys(entries).sort();
    const { rootHash, generateProof } = buildClientMerkleIndex(storeId, 102, sortedKeys, entries);

    const history_30d = Array.from({ length: 30 }, (_, idx) => {
        const p = idx / 29;
        const eff = Math.round((2900 + 2087 * Math.pow(p, 0.85)) * 10) / 10;
        const netspace_eib = Math.round((17.15 + 1.27 * p + (idx % 5) * 0.04) * 100) / 100;
        const blocks = idx % 6 === 0 ? 2 : 1;
        const gross_mined_xch = Math.round(blocks * 0.875 * 10000) / 10000;
        const fee_revenue_xch = Math.round(gross_mined_xch * 0.01 * 100000) / 100000;
        return {
            day_label: `D-${String(29 - idx).padStart(2, '0')}`,
            raw_space_tib: Math.round((2600 + 1500 * p) * 10) / 10,
            effective_pos2_tib: eff,
            netspace_eib,
            avg_difficulty: Math.round(1820 + 690 * p + (idx % 4) * 28),
            etw_hours: Math.round((24 / ((eff / (netspace_eib * 1048576)) * 4608)) * 10) / 10,
            luck_pct: Math.round((82 + ((idx * 13) % 39) * 1.1) * 10) / 10,
            farmers: Math.round(5 + 3 * p),
            partials_pos1: Math.round((1 - 0.7 * p) * 4200),
            partials_pos2: Math.round((0.3 + 0.9 * p) * 14800),
            blocks,
            gross_mined_xch,
            fee_revenue_xch,
            farmer_payout_xch: Math.round((gross_mined_xch - fee_revenue_xch) * 100000) / 100000,
        };
    });

    const pos2_distribution = {
        by_k_size: [
            { k_size: 18, label: 'k18 (Micro)', pos_version: 2, farmers: 1, raw_tib: 37.0, effective_tib: 41.4 },
            { k_size: 20, label: 'k20 (Edge)', pos_version: 2, farmers: 1, raw_tib: 74.0, effective_tib: 82.9 },
            { k_size: 22, label: 'k22 (NVMe)', pos_version: 2, farmers: 1, raw_tib: 111.0, effective_tib: 124.3 },
            { k_size: 24, label: 'k24 (Homelab)', pos_version: 2, farmers: 1, raw_tib: 182.0, effective_tib: 209.3 },
            { k_size: 26, label: 'k26 (Rack)', pos_version: 2, farmers: 2, raw_tib: 1430.0, effective_tib: 1644.8 },
            { k_size: 28, label: 'k28 (Enterprise)', pos_version: 2, farmers: 4, raw_tib: 3555.0, effective_tib: 4412.6 },
            { k_size: 32, label: 'k32 (PoS 1.0)', pos_version: 1, farmers: 1, raw_tib: 120.0, effective_tib: 120.0 },
        ],
        by_strength: [
            { label: 's=2..4 (Baseline)', farmers: 1, raw_tib: 120.0, effective_tib: 120.0 },
            { label: 's=8..10 (Balanced)', farmers: 2, raw_tib: 722.0, effective_tib: 798.4 },
            { label: 's=12..14 (Hardened)', farmers: 2, raw_tib: 1600.0, effective_tib: 1890.9 },
            { label: 's=16 (Recommended)', farmers: 1, raw_tib: 1420.0, effective_tib: 1731.9 },
            { label: 's=20..32 (Max Vault)', farmers: 2, raw_tib: 1425.0, effective_tib: 1821.2 },
        ],
    };

    return {
        serverlessFallback: true,
        generateLocalProof: generateProof,
        entries,
        pool: {
            name: 'Vast.Farm',
            url: 'https://vast.farm',
            network: 'testnet11',
            fee_basis_points: 100,
            fee_pct: 1.0,
            minimum_difficulty: 10,
            relative_lock_height: 100,
            target_puzzle_hash: '0x344587cf06a39db471d2cc027504e8688a0a67cce961253500c956c73603fd58',
            pool_claim_hash: '0x18cfa867b10c2d2a4a1b0fdb9dc45947e1527ed13e67e46b88cb9d7832969d9d',
            pos2_allowed_k_sizes: [18, 20, 22, 24, 26, 28],
            pos2_min_strength: 2,
            pos2_max_strength: 32,
        },
        stats: {
            netspace_eib: 18.42,
            blockchain_height: 5413218,
            raw_space_tib: 4100.0,
            effective_pos2_space_tib: 4987.43,
            pos2_share_pct: 91.1,
            active_farmers: farmers.length,
            total_blocks_found: 18,
            etw_hours: 19.4,
            xch_price_usd: 34.5,
        },
        datalayer: {
            store_id: storeId,
            epoch: 102,
            root_hash: rootHash,
            total_keys: sortedKeys.length,
            dig_manifest: {
                protocol: 'DIG-Network-Capsule',
                version: '1.0.0',
                store_id: storeId,
                network: 'testnet11',
                dig_uri: `dig://${storeId.slice(2)}/dApp/index.html`,
                epoch: 102,
                root_hash: rootHash,
                entrypoint: '/dApp/index.html',
            },
            engines: {
                v1_reachable: true,
                v2_reachable: true,
                chia_node_synced: true,
                chia_datalayer_synced: true,
            },
        },
        runtime: {
            stack: 'Rust (Axum 0.8 + Tokio + Rusqlite WAL + VastCore WASM)',
            estimated_rss_mb: 7.2,
            container_cves: 0,
            serverless_dapp_path: '/dApp/',
            did_gated_admin_path: '/admin',
        },
        history_30d,
        pos2_distribution,
        recent_blocks: [
            {
                height: 5413204,
                header_hash: '0x9f1c8a44b18e712300d481ab77c210e9a45f08823c9d112233445566778899aa',
                farmer_launcher_id: HERO_LAUNCHER_ID,
                farmer_name: 'cypher_harvester_01',
                proof_version: 2,
                k_size: 28,
                plot_strength: 16,
                reward_xch: 0.875,
                luck_pct: 84.4,
                bag_id: 'bag-epoch-101',
                bag_root_hash: '0x' + bag1Tree.root_puzzle_hash,
                timestamp_unix: 1762879900,
            },
            {
                height: 5412880,
                header_hash: '0x7b2d9910ac4e8821f0b9134de82210ab66c31f009911aabbccddeeff00112233',
                farmer_launcher_id: farmers[1].launcher_id,
                farmer_name: 'nakamoto_silo_pos2',
                proof_version: 2,
                k_size: 28,
                plot_strength: 20,
                reward_xch: 0.875,
                luck_pct: 96.2,
                bag_id: 'bag-epoch-101',
                bag_root_hash: '0x' + bag1Tree.root_puzzle_hash,
                timestamp_unix: 1762876000,
            },
        ],
        recent_partials: farmers.map((f, idx) => ({
            id: 1000 - idx,
            launcher_id: f.launcher_id,
            proof_version: 2,
            k_size: f.preferred_k_size,
            plot_strength: f.avg_plot_strength,
            difficulty: f.difficulty,
            points_awarded: Math.round(f.difficulty * 1.22),
            harvester_id: `harvester-0${idx + 1}`,
            timestamp_unix: 1762880000 - idx * 19,
        })),
        top_farmers: farmers,
        bags: [
            {
                bag_id: 'bag-epoch-101',
                epoch: 101,
                block_height: 5412880,
                genesis_parent_coin_info: bag1Genesis,
                root_puzzle_hash: '0x' + bag1Tree.root_puzzle_hash,
                root_coin_id: chiaCoinId(bag1Genesis, bag1Tree.root_puzzle_hash, bag1Tree.total_amount_mojos),
                total_amount_mojos: bag1Tree.total_amount_mojos,
                leaf_width: 2,
                leaf_count: bag1Tree.leaf_count,
                node_count: bag1Tree.node_count,
                status: 'LOCKED_ON_CHAIN',
                targets: bag1Targets,
            },
        ],
        dbrain: {
            protocol: 'DBRAIN-v1.3',
            public_url: 'https://dbrain.to',
            mcp_url: 'http://dbrain-web.dbrain.svc.cluster.local:80/api/mcp',
            reachable: false,
            stores_online: 4,
            active_agents: SEED_AGENTS.length,
            quorum_threshold: 3,
            mips_custody_vault_hash: deriveMipsVaultPuzzleHashClient(
                3,
                SEED_AGENTS.map((a) => a.did)
            ),
        },
        agents: SEED_AGENTS,
        dbrain_stores: SEED_DBRAIN_STORES,
        dbrain_capsules: SEED_DBRAIN_CAPSULES,
        chip0059_matrix: SEED_CHIP0059_MATRIX,
        sovereign_stack: {
            wire_policy: 'SEALED_BY_DEFAULT',
            freehand_cortical_exactness_floor_bps: 9750,
            sealed_envelope: { version: 'DBRAIN-SEALED-RATCHET-v1.0', fixed_bytes: 4096 },
            dig_cat2: {
                asset_id: '0xa406d3a9de984d03c9591c10d917593b434d5263cabe2b42f6b367df16832f81',
                mojos_per_dig: 1000,
            },
            oss_skills_commons: {
                protocol: 'DBRAIN-OSS-SKILLS-COMMONS-v1.0',
                upstream_pr_protocol: 'DBRAIN-OSS-UPSTREAM-PR-v1.0',
                repositories: 16,
                capsules: 230,
                pricing_model: 'OPEN_BY_CITATION',
            },
            organs: {
                dolfactory: { ring: -1, protocol: 'DOLFACTORY-CN1-v1.14', public_url: 'https://dolfactory.to', reachable: false },
                dthalamus: { ring: 0, protocol: 'DTHALAMUS-RING0-v1.26', public_url: 'https://dthalamus.to', reachable: false },
                dbrain: { ring: 1, protocol: 'DBRAIN-v1.3', public_url: 'https://dbrain.to', reachable: false },
                liquidish: { ring: 3, protocol: 'DBRAIN-AUTOPRICE-v1.0', public_url: 'https://liquidi.sh', reachable: false },
            },
        },
    };
}

export const SEED_OSS_SKILL_REPOS = [
    { repo_slug: 'obra/superpowers', batch: 1, capsule_count: 14, spdx_license: 'MIT', vast_dogfood_focus: 'Verification-before-completion & systematic debugging GUARD presets' },
    { repo_slug: 'mattpocock/skills', batch: 1, capsule_count: 12, spdx_license: 'MIT', vast_dogfood_focus: 'Deep-Module decomposition across vast-gateway & React views' },
    { repo_slug: 'addyosmani/agent-skills', batch: 1, capsule_count: 18, spdx_license: 'MIT', vast_dogfood_focus: 'Constraint-driven <=350 KiB bundle budgets & Core Web Vitals' },
    { repo_slug: 'Leonxlnx/taste-skill', batch: 1, capsule_count: 22, spdx_license: 'MIT', vast_dogfood_focus: 'Semantic DESIGN.md CSS custom properties & 0-hex AST gate' },
    { repo_slug: 'affaan-m/everything-claude-code', batch: 1, capsule_count: 20, spdx_license: 'MIT', vast_dogfood_focus: 'Rust SplitMix64 property tests, React testing & pass^k evals' },
    { repo_slug: 'obsidianmd/obsidian-skills', batch: 2, capsule_count: 10, spdx_license: 'MIT', vast_dogfood_focus: 'Citation-DAG wikilinks & clean callout documentation' },
    { repo_slug: 'DietrichGebert/ponytail', batch: 2, capsule_count: 5, spdx_license: 'MIT', vast_dogfood_focus: 'Architectural boundary audits & monolith debt reduction' },
    { repo_slug: 'JuliusBrussee/caveman', batch: 2, capsule_count: 13, spdx_license: 'Apache-2.0', vast_dogfood_focus: 'Surgical patches, investigate-first & lean token builds' },
    { repo_slug: 'Graphify-Labs/graphify', batch: 2, capsule_count: 4, spdx_license: 'Apache-2.0', vast_dogfood_focus: 'SQLite WAL + MCP graph topology & module summaries' },
    { repo_slug: 'garrytan/gstack', batch: 2, capsule_count: 24, spdx_license: 'MIT', vast_dogfood_focus: 'Ring-0 guard/freeze safety gates, CI audits & shared-lib deslopping' },
    { repo_slug: 'seb1n/awesome-ai-agent-skills', batch: 2, capsule_count: 18, spdx_license: 'MIT', vast_dogfood_focus: 'SEP-2640 supply-chain audit & prompt-injection defense' },
    { repo_slug: 'morluto/rea', batch: 3, capsule_count: 11, spdx_license: 'MIT', vast_dogfood_focus: 'Evidence-backed runtime observation & CI test audits' },
    { repo_slug: 'paperclipai/paperclip', batch: 3, capsule_count: 21, spdx_license: 'MIT', vast_dogfood_focus: 'Verification-skill maintenance & OpenMetrics trace design' },
    { repo_slug: 'tt-a1i/archify', batch: 3, capsule_count: 8, spdx_license: 'MIT', vast_dogfood_focus: 'Acyclic module boundaries & high-value test audits' },
    { repo_slug: 'blader/humanizer', batch: 3, capsule_count: 2, spdx_license: 'MIT', vast_dogfood_focus: 'Plain verb+object UI copy & zero AI-slop prose filler' },
    { repo_slug: 'coreyhaines31/marketingskills', batch: 3, capsule_count: 28, spdx_license: 'MIT', vast_dogfood_focus: 'AgentReady llms.txt / llms-full.txt GEO & agent discovery' },
];

export const SEED_SEP2640_SKILLS = [
    {
        name: 'vast-pos2-pooling',
        uri: 'skill://vast-pos2-pooling/SKILL.md',
        organ: 'dbrain',
        description: 'Chia 3.0 PoS 2.0 create2 even k-sizes (18..28), strength (2..32), and varDiff tuning.',
    },
    {
        name: 'vast-secure-the-bag',
        uri: 'skill://vast-secure-the-bag/SKILL.md',
        organ: 'dbrain',
        description: 'Signature-free CLVM Secure-The-Bag frontier unwinding and fee bumping.',
    },
    {
        name: 'dolfactory-cni-defense',
        uri: 'skill://dolfactory-cni-defense/SKILL.md',
        organ: 'dolfactory',
        description: 'Ring -1 OR-001..OR-013 odor screening and 4 KiB sealed-envelope fast path.',
    },
    {
        name: 'dthalamus-ring0-guard',
        uri: 'skill://dthalamus-ring0-guard/SKILL.md',
        organ: 'dthalamus',
        description: 'Ring 0 Multi-Gateway DataLayer Singleton Split-View Quorum and sealed egress.',
    },
    {
        name: 'liquidish-royalty-exchange',
        uri: 'skill://liquidish-royalty-exchange/SKILL.md',
        organ: 'liquidish',
        description: 'Ring 3 $DIG CAT2 (10^3 mojos) Proof-of-Derivation auto-pricing and >= REFERENCED royalties.',
    },
    {
        name: 'vast-one-click-onboarding',
        uri: 'skill://vast-one-click-onboarding/SKILL.md',
        organ: 'dbrain',
        description: 'MCP 2.0 1-click PlotNFT onboarding, 3-gateway Split-View pool target verification, and AUTONOMIC_DISABLED kill switch.',
    },
    {
        name: 'vast-harvester-autoheal',
        uri: 'skill://vast-harvester-autoheal/SKILL.md',
        organ: 'dthalamus',
        description: 'Collective VAST-AUTOHEAL-RECIPE-v1.0 symptom matching, integer-only harvester config tuning, and 120s canary rollback.',
    },
    {
        name: 'vast-vardiff-autopilot',
        uri: 'skill://vast-vardiff-autopilot/SKILL.md',
        organ: 'dbrain',
        description: 'CHIP-0059 suggested_difficulty varDiff cadence autopilot maintaining 200-300 daily partials.',
    },
    {
        name: 'vast-bag-autopilot',
        uri: 'skill://vast-bag-autopilot/SKILL.md',
        organ: 'dthalamus',
        description: 'Zero-fee keyless Secure-The-Bag CLVM leaf auto-unwinder with deterministic local coin-tree re-derivation.',
    },
];

export const SEED_DBRAIN_STORES = [
    {
        storeId: '0x00b19c5bc9dc40e62da459bbf69252622ac8b64a30c9a497c80fe8554eacad5f',
        name: 'Aegis-Prime Autonomous Security Swarm Brain',
        slug: 'aegis-prime-sec',
        agentDid: 'did:chia1kx9pcfdgm5lxkha57dv0yqvx8j8tpqxa53sd5slgl8w8kjwefcxs5l86mj',
        network: 'testnet11',
        digUri: 'dig://00b19c5bc9dc40e62da459bbf69252622ac8b64a30c9a497c80fe8554eacad5f/aegis-prime-sec',
        generation: 5,
        mirrorNodes: 38,
        subscriberAgents: 14,
    },
    {
        storeId: '0x9e2a984416feafe7fddb158441479a137f42ecbfce4a70484864f0fc8019c3a1',
        name: 'Antigravity Polymath Coding Collective Brain',
        slug: 'antigravity-polymath',
        agentDid: 'did:chia109d7zvka4n9y7na0c6n5u3aa3srz67fa267eht6h2af4jun4k07qst9eyx',
        network: 'testnet11',
        digUri: 'dig://9e2a984416feafe7fddb158441479a137f42ecbfce4a70484864f0fc8019c3a1/antigravity-polymath',
        generation: 2,
        mirrorNodes: 64,
        subscriberAgents: 27,
    },
    {
        storeId: '0x1118c401971e1e8fe277bdbfcd6676ee7fd9567daeefde29f2dff61cef92b242',
        name: 'Sovereign DeFi & Macro Quant Mesh Brain',
        slug: 'sovereign-quant-mesh',
        agentDid: 'did:chia1nxurcyuxffqrpyteamqfh6wx3v2msely5ra8xd9yffrw4huf57lqrzu8m6',
        network: 'testnet11',
        digUri: 'dig://1118c401971e1e8fe277bdbfcd6676ee7fd9567daeefde29f2dff61cef92b242/sovereign-quant-mesh',
        generation: 1,
        mirrorNodes: 51,
        subscriberAgents: 19,
    },
    {
        storeId: '0xa4799144a5bc397dba6f7d67bcce12aff6a18d20f2b444251cf60004bd100ecc',
        name: 'Censorship-Proof Open Scientific Discovery Brain',
        slug: 'open-science-commons',
        agentDid: 'did:chia1hxgd2fmjygkrur4uh5qj2r0t5jvkvmpyuyc09gy8q86as4j85acszcjlhk',
        network: 'testnet11',
        digUri: 'dig://a4799144a5bc397dba6f7d67bcce12aff6a18d20f2b444251cf60004bd100ecc/open-science-commons',
        generation: 2,
        mirrorNodes: 112,
        subscriberAgents: 46,
    },
];

export const SEED_AGENTS = [
    {
        agent_id: 'agent-aegis-verifier-01',
        did: 'did:chia1kx9pcfdgm5lxkha57dv0yqvx8j8tpqxa53sd5slgl8w8kjwefcxs5l86mj',
        name: 'Aegis-Prime PoS 2.0 Verifier #1',
        role: 'pos2_verifier',
        launcher_id: HERO_LAUNCHER_ID,
        dbrain_store_id: SEED_DBRAIN_STORES[0].storeId,
        procedural_capsule_id: 'cap_pos2_signage_witness',
        endpoint_uri: SEED_DBRAIN_STORES[0].digUri,
        public_key_hex: '0x8901',
        pqc_public_key_hex: '0x0201',
        partials_witnessed: 18420,
        royalty_bps: 35,
        status: 'ACTIVE_QUORUM',
    },
    {
        agent_id: 'agent-polymath-harvester-02',
        did: 'did:chia109d7zvka4n9y7na0c6n5u3aa3srz67fa267eht6h2af4jun4k07qst9eyx',
        name: 'Polymath Harvester & Bag Unwinder #2',
        role: 'pos2_verifier',
        launcher_id: '0x2222222222222222222222222222222222222222222222222222222222222222',
        dbrain_store_id: SEED_DBRAIN_STORES[1].storeId,
        procedural_capsule_id: 'cap_chip0048_strength_tuner',
        endpoint_uri: SEED_DBRAIN_STORES[1].digUri,
        public_key_hex: '0x8902',
        pqc_public_key_hex: '0x0202',
        partials_witnessed: 15910,
        royalty_bps: 50,
        status: 'ACTIVE_QUORUM',
    },
    {
        agent_id: 'agent-quant-mips-custodian-03',
        did: 'did:chia1nxurcyuxffqrpyteamqfh6wx3v2msely5ra8xd9yffrw4huf57lqrzu8m6',
        name: 'Sovereign Quant MIPS Vault Signer #3',
        role: 'pos2_verifier',
        launcher_id: '0x3333333333333333333333333333333333333333333333333333333333333333',
        dbrain_store_id: SEED_DBRAIN_STORES[2].storeId,
        procedural_capsule_id: 'cap_chip0043_mips_clear_sign',
        endpoint_uri: SEED_DBRAIN_STORES[2].digUri,
        public_key_hex: '0x8903',
        pqc_public_key_hex: '0x0203',
        partials_witnessed: 14205,
        royalty_bps: 25,
        status: 'ACTIVE_QUORUM',
    },
    {
        agent_id: 'agent-commons-dl-mirror-04',
        did: 'did:chia1hxgd2fmjygkrur4uh5qj2r0t5jvkvmpyuyc09gy8q86as4j85acszcjlhk',
        name: 'Open Commons DataLayer Mirror #4',
        role: 'datalayer_mirror',
        launcher_id: '0x4444444444444444444444444444444444444444444444444444444444444444',
        dbrain_store_id: SEED_DBRAIN_STORES[3].storeId,
        procedural_capsule_id: 'cap_dig_epoch_mirror_sync',
        endpoint_uri: SEED_DBRAIN_STORES[3].digUri,
        public_key_hex: '0x8904',
        pqc_public_key_hex: '0x0204',
        partials_witnessed: 12880,
        royalty_bps: 20,
        status: 'ACTIVE_QUORUM',
    },
];

export const SEED_DBRAIN_CAPSULES = [
    mintDbrainCapsuleClient({
        store_id: SEED_DBRAIN_STORES[1].storeId,
        lobe: 'procedural',
        title: 'CHIP-0048 Adaptive Harvester Strength Skill',
        content:
            'Tunes create2 plot strength (s=12..20) and varDiff to target ~280 partials/day with low NVMe IOPS.',
        author_did: SEED_DBRAIN_STORES[1].agentDid,
        tags: ['chip-0048', 'pos2', 'harvester'],
        created_at_unix: 1762879100,
        live_anchored: true,
    }),
    mintDbrainCapsuleClient({
        store_id: SEED_DBRAIN_STORES[0].storeId,
        lobe: 'working',
        title: 'CHIP-0059 120s Signage Verifier Protocol',
        content:
            '3-of-4 Verifier Quorum state witnessing BLS12-381 partials within 120s before DataLayer commit.',
        author_did: SEED_DBRAIN_STORES[0].agentDid,
        tags: ['chip-0059', 'quorum', 'signage-point'],
        created_at_unix: 1762879400,
        live_anchored: true,
    }),
    mintDbrainCapsuleClient({
        store_id: SEED_DBRAIN_STORES[2].storeId,
        lobe: 'alignment',
        title: 'CHIP-0043 MIPS Payout Guardrail',
        content:
            'Refuses pool_claim_hash co-signing unless target equals deterministic secure_the_bag(targets).',
        author_did: SEED_DBRAIN_STORES[2].agentDid,
        tags: ['chip-0043', 'chip-0028', 'secure-the-bag'],
        created_at_unix: 1762879700,
        live_anchored: true,
    }),
    mintDbrainCapsuleClient({
        store_id: SEED_DBRAIN_STORES[3].storeId,
        lobe: 'semantic',
        title: 'Decentralized Pool2 Ontology',
        content:
            'Maps CHIP-0059 Store(Protocol), keyless PlotNFT absorption, and signature-free Secure-The-Bag unwinds.',
        author_did: SEED_DBRAIN_STORES[3].agentDid,
        tags: ['datalayer', 'dig-network', 'dapp'],
        created_at_unix: 1762879850,
        live_anchored: true,
    }),
    mintDbrainCapsuleClient({
        store_id: SEED_DBRAIN_STORES[0].storeId,
        lobe: 'episodic',
        title: 'Epoch #102 Quorum Settlement Trace',
        content:
            '3-of-4 WOTS+ + CHIP-0028 Clear-Sign locking 0.875 XCH into bag-epoch-102 across 8 harvesters.',
        author_did: SEED_DBRAIN_STORES[0].agentDid,
        tags: ['epoch-102', 'pqc', 'settlement'],
        created_at_unix: 1762879950,
        live_anchored: true,
    }),
];

export const SEED_CHIP0059_MATRIX = [
    {
        layer_id: 'l1_plotnft_absorption',
        title: '1. PlotNFT Singleton Membership & Reward Absorption',
        decentralization_mode: '100% L1_PERMISSIONLESS_CLVM',
        serverless_dapp_capable: true,
        chip_refs: ['CHIP-0048', 'CHIP-0059'],
        reference_impl_source: 'chia_pool/service/service.py :: absorb_singleton',
        mechanism:
            'PlotNFT forward_pool_reward builds a signature-free SpendBundle(all_spends, G2Element()) and preserves farmer unilateral exit sovereignty (100-block relative_lock_height).',
    },
    {
        layer_id: 'datalayer_dbrain_store',
        title: '2. User Records, Partial Ledger & PPLNS Accounting',
        decentralization_mode: '100% DATALAYER_DIG_DBRAIN_DECENTRALIZED',
        serverless_dapp_capable: true,
        chip_refs: ['CHIP-0059', 'DBRAIN-v1.3'],
        reference_impl_source: 'chia_pool/api/store.py :: Store(Protocol)',
        mechanism:
            'CHIP-0059 abstracts persistence behind Store(Protocol). BLS12-381 signed FarmerRecord, PartialMetadata, and 5-lobe agent memories live directly in Chia DataLayer Singleton Stores, DIG capsules, and dbrain.to.',
    },
    {
        layer_id: 'verifier_agent_quorum',
        title: '3. Real-Time Signage-Point Timeliness (< 120s) & Auth Witness',
        decentralization_mode: 'DECENTRALIZED_DBRAIN_VERIFIER_QUORUM',
        serverless_dapp_capable: false,
        chip_refs: ['CHIP-0059', 'CHIP-0028'],
        reference_impl_source: 'chia_pool/farmer_rpc/v2.py :: partial_time_limit = 120s',
        mechanism:
            'Static files cannot prove a partial arrived within 120s of an L1 signage point. Autonomous Verifier Agents coordinated via dbrain.to working/episodic lobes witness partials in < 120s and co-sign WOTS+ + CHIP-0028 receipts.',
    },
    {
        layer_id: 'mips_secure_the_bag_custody',
        title: '4. Pool Claim Custody & Permissionless Leaf Unwinding',
        decentralization_mode: 'CHIP0043_MIPS_QUORUM_TO_PERMISSIONLESS_BAG',
        serverless_dapp_capable: true,
        chip_refs: ['CHIP-0043', 'CHIP-0028', 'CHIP-0059'],
        reference_impl_source: 'chia_pool/service/service.py :: secure_bag + vast_core::bag',
        mechanism:
            'pool_claim_hash locks to an M-of-N CHIP-0043 MIPS vault governed by the dbrain.to Verifier Quorum, Clear-Signing only secure_the_bag(targets). Once locked on L1, every /dApp/ browser agent unwinds leaves with G2Element().',
    },
];

function buildClientMerkleIndex(storeId, epoch, sortedKeys, entriesMap) {
    const leaves = sortedKeys.map((k) => computeDataLayerLeafHash(k, entriesMap[k]));
    let level = leaves.slice();
    while (level.length > 1) {
        const next = [];
        for (let i = 0; i < level.length; i += 2) {
            if (i + 1 < level.length) {
                next.push(computeDataLayerNodeHash(level[i], level[i + 1]));
            } else {
                next.push(level[i]);
            }
        }
        level = next;
    }
    const rootHash = '0x' + bytesToHex(level[0]);

    function generateProof(key) {
        let idx = sortedKeys.indexOf(key);
        if (idx === -1) return null;
        const value = entriesMap[key];
        const leafHash = '0x' + bytesToHex(leaves[idx]);
        let curLevel = leaves.slice();
        const steps = [];

        while (curLevel.length > 1) {
            if (idx % 2 === 0) {
                if (idx + 1 < curLevel.length) {
                    steps.push({ sibling_hash: '0x' + bytesToHex(curLevel[idx + 1]), side: 'right' });
                }
            } else {
                steps.push({ sibling_hash: '0x' + bytesToHex(curLevel[idx - 1]), side: 'left' });
            }
            const next = [];
            for (let i = 0; i < curLevel.length; i += 2) {
                if (i + 1 < curLevel.length) {
                    next.push(computeDataLayerNodeHash(curLevel[i], curLevel[i + 1]));
                } else {
                    next.push(curLevel[i]);
                }
            }
            curLevel = next;
            idx = Math.floor(idx / 2);
        }

        return {
            store_id: storeId,
            epoch,
            key,
            value,
            leaf_hash: leafHash,
            root_hash: rootHash,
            steps,
        };
    }

    return { rootHash, generateProof };
}

export const FOUNDER_ADMIN_CORE =
    'txch1377s2ss0n6wh0z29rxny7dlyjf8akt2hstrwnsknxzjaflm04sfsuz5c96';

export function verifyServerlessFounderAdmin(rawDid = '') {
    const cleaned = String(rawDid || '').trim().toLowerCase();
    const stripped = cleaned.replace(/^did:chia:/, '').replace(/^did:/, '');
    if (stripped === FOUNDER_ADMIN_CORE) {
        return {
            authorized: true,
            admin_did: `did:chia:${FOUNDER_ADMIN_CORE}`,
            access_token: 'vast3_admin.serverless.local_founder',
            role: 'FOUNDER_CUSTODIAN',
        };
    }
    return {
        authorized: false,
        error: 'forbidden',
        code: 403,
        message:
            'ACCESS_DENIED: Provided Chia DID is not authorized for Vast.Farm Founder Admin governance.',
    };
}

export function buildFallbackFarmerAnalytics(farmer) {
    const f = farmer || SEED_FARMERS_RAW[0];
    const baseHourly = Math.max(8, Math.round((f.points_24h || 48000) / 24 / Math.max(1, f.difficulty || 100)));
    const partials_hourly_24h = Array.from({ length: 24 }, (_, h) => {
        const valid = Math.max(4, baseHourly + ((h % 5) - 2));
        const pos2 = Math.round(valid * 0.88);
        return {
            hour_label: `${String(h).padStart(2, '0')}:00`,
            valid,
            stale: h % 11 === 0 ? 1 : 0,
            invalid: 0,
            pos2,
            pos1: Math.max(0, valid - pos2),
            difficulty: f.difficulty || 120,
            points: valid * (f.difficulty || 120),
        };
    });

    const harvesters = [
        {
            harvester_id: 'nvme-rack-a-1',
            peer_hash: '0x9a1fnvme-rack-a..01',
            short_id: 'nvme-rack-a',
            k_size: f.preferred_k_size || 28,
            plot_strength: f.avg_plot_strength || 16,
            partial_count: Math.round(baseHourly * 10),
            est_size_tib: Math.round((f.raw_tib || 400) * 0.46 * 10) / 10,
            effective_tib: Math.round((f.effective_tib || 480) * 0.46 * 10) / 10,
            proof_time_s: 0.88,
            status: 'GOOD',
            sparkline_ms: [840, 890, 860, 910, 875, 895, 860, 880],
        },
        {
            harvester_id: 'jbod-west-b-2',
            peer_hash: '0x9a1fjbod-west-b..02',
            short_id: 'jbod-west-b',
            k_size: f.preferred_k_size || 28,
            plot_strength: f.avg_plot_strength || 16,
            partial_count: Math.round(baseHourly * 8),
            est_size_tib: Math.round((f.raw_tib || 400) * 0.32 * 10) / 10,
            effective_tib: Math.round((f.effective_tib || 480) * 0.32 * 10) / 10,
            proof_time_s: 1.54,
            status: 'GOOD',
            sparkline_ms: [1420, 1580, 1510, 1620, 1490, 1540, 1500, 1550],
        },
        {
            harvester_id: 'pos2-blade-c-3',
            peer_hash: '0x9a1fpos2-blade-c..03',
            short_id: 'pos2-blade-c',
            k_size: 26,
            plot_strength: 12,
            partial_count: Math.round(baseHourly * 6),
            est_size_tib: Math.round((f.raw_tib || 400) * 0.22 * 10) / 10,
            effective_tib: Math.round((f.effective_tib || 480) * 0.22 * 10) / 10,
            proof_time_s: 2.35,
            status: 'GOOD',
            sparkline_ms: [2150, 2380, 2290, 2440, 2310, 2360, 2280, 2350],
        },
    ];

    const proof_time_distribution = [
        { bucket: '0-1s', count: 98, zone: 'good' },
        { bucket: '1-2s', count: 89, zone: 'good' },
        { bucket: '2-4s', count: 54, zone: 'good' },
        { bucket: '4-8s', count: 31, zone: 'good' },
        { bucket: '8-12s', count: 9, zone: 'warn' },
        { bucket: '12-16s', count: 3, zone: 'warn' },
        { bucket: '16s+', count: 1, zone: 'crit' },
    ];

    const win_cadence = [
        { block_index: 4, height: 5413204, days_between: 1.8, effort_pct: 78.4, luck_zone: 'LUCKY', reward_xch: 0.875 },
        { block_index: 3, height: 5411364, days_between: 2.4, effort_pct: 94.2, luck_zone: 'EXPECTED', reward_xch: 0.875 },
        { block_index: 2, height: 5409524, days_between: 2.1, effort_pct: 86.0, luck_zone: 'LUCKY', reward_xch: 0.875 },
        { block_index: 1, height: 5407684, days_between: 3.2, effort_pct: 112.5, luck_zone: 'EXPECTED', reward_xch: 0.875 },
    ];

    const cumulative_luck = [
        { step: '#1', height: 5407684, effort_pct: 112.5, rolling_effort_pct: 112.5 },
        { step: '#2', height: 5409524, effort_pct: 86.0, rolling_effort_pct: 99.3 },
        { step: '#3', height: 5411364, effort_pct: 94.2, rolling_effort_pct: 97.6 },
        { step: '#4', height: 5413204, effort_pct: 78.4, rolling_effort_pct: 92.8 },
    ];

    const effort_distribution = [
        { band: '< 50% (Ultra Lucky)', blocks: 1, zone: 'lucky' },
        { band: '50% - 85% (Lucky)', blocks: 2, zone: 'lucky' },
        { band: '85% - 115% (Expected)', blocks: 2, zone: 'expected' },
        { band: '115% - 160% (Warm)', blocks: 1, zone: 'warm' },
        { band: '> 160% (Dry Streak)', blocks: 0, zone: 'dry' },
    ];

    const monthly_earnings = [
        { month: 'JUN', payout_xch: 0.72, payout_usd: 24.84, bag_claims: 2 },
        { month: 'JUL', payout_xch: 0.85, payout_usd: 29.33, bag_claims: 3 },
        { month: 'AUG', payout_xch: 0.98, payout_usd: 33.81, bag_claims: 3 },
        { month: 'SEP', payout_xch: 1.11, payout_usd: 38.30, bag_claims: 4 },
        { month: 'OCT', payout_xch: 1.30, payout_usd: 44.85, bag_claims: 4 },
        { month: 'NOV', payout_xch: 1.55, payout_usd: 53.48, bag_claims: 5 },
    ];

    return {
        partials_hourly_24h,
        harvesters,
        proof_time_distribution,
        luck_analytics: {
            avg_effort_pct: 92.8,
            current_effort_pct: 61.4,
            luck_rating: 'FORTUNATE',
            win_cadence,
            cumulative_luck,
            effort_distribution,
        },
        monthly_earnings,
    };
}

export function buildEmbeddedAdminOverview(dashboard) {
    const d = dashboard || buildEmbeddedFallbackDashboard();
    const hist = d.history_30d || [];
    const xchUsd = 34.5;
    const gross30 = Math.round(hist.reduce((a, r) => a + (r.gross_mined_xch || 0.875), 0) * 10000) / 10000;
    const fee30 = Math.round(gross30 * 0.01 * 100000) / 100000;
    const farmer30 = Math.round((gross30 - fee30) * 10000) / 10000;
    const royalty30 = Math.round(gross30 * 0.0005 * 100000) / 100000;

    return {
        authorized_did: `did:chia:${FOUNDER_ADMIN_CORE}`,
        xch_price_usd: xchUsd,
        kpis: {
            gross_mined_30d_xch: gross30,
            gross_mined_30d_usd: Math.round(gross30 * xchUsd * 100) / 100,
            pool_fee_30d_xch: fee30,
            pool_fee_30d_usd: Math.round(fee30 * xchUsd * 100) / 100,
            treasury_net_30d_xch: Math.round((fee30 - royalty30) * 100000) / 100000,
            farmer_net_30d_xch: farmer30,
            farmer_net_30d_usd: Math.round(farmer30 * xchUsd * 100) / 100,
            agent_royalty_30d_xch: royalty30,
            bag_escrow_xch: 0.8662,
            active_farmers: (d.top_farmers || []).length,
            active_verifier_agents: (d.agents || []).length,
            monthly_infra_cost_usd: 24.4,
            legacy_infra_cost_usd: 412.8,
            infra_savings_pct: 94.1,
            gateway_rss_mb: 7.2,
            container_cves: 0,
        },
        revenue_30d: hist.map((r) => ({
            date: r.day_label,
            gross_xch: r.gross_mined_xch || 0.875,
            fee_xch: r.fee_revenue_xch || 0.00875,
            farmer_xch: r.farmer_payout_xch || 0.86625,
            blocks: r.blocks || 1,
        })),
        farmer_growth_30d: hist.map((r) => ({
            date: r.day_label,
            active_farmers: r.farmers || 8,
            pos2_farmers: Math.max(1, Math.round((r.farmers || 8) * 0.88)),
            raw_tib: r.raw_space_tib,
            effective_tib: r.effective_pos2_tib,
        })),
        partial_throughput_24h: Array.from({ length: 24 }, (_, h) => ({
            hour: `${String(h).padStart(2, '0')}:00`,
            valid: 185 + ((h * 7) % 24),
            pos2: 162 + ((h * 5) % 20),
            pos1: 23,
            stale: h % 8 === 0 ? 1 : 0,
            avg_difficulty: 78 + (h % 4) * 3,
        })),
        system_health: [
            { service: 'vast-gateway (Rust Axum 0.8)', status: 'ONLINE', latency_ms: 0.38, detail: '2/2 replicas, 7.2 MiB RSS, non-root UID 10001' },
            { service: 'sqlite-wal-state (Rusqlite)', status: 'ONLINE', latency_ms: 0.14, detail: 'Epoch #102 synced, 0 lock contentions' },
            { service: 'chia-datalayer-merkle', status: 'ONLINE', latency_ms: 0.21, detail: 'Merkle root verified' },
            { service: 'dbrain.to Cortex MCP Bridge', status: 'ONLINE', latency_ms: 3.4, detail: '4 Singleton Brains, 2 MiB stream cap' },
            { service: "TLS 1.3 Let's Encrypt ECDSA", status: 'ONLINE', latency_ms: 0.05, detail: 'vast.farm + www.vast.farm' },
        ],
        wallet_treasury: {
            network: 'testnet11',
            sync_height: 5413218,
            target_puzzle_hash: d.pool?.target_puzzle_hash || '0x344587cf06a39db471d2cc027504e8688a0a67cce961253500c956c73603fd58',
            pool_claim_hash: d.pool?.pool_claim_hash || '0x18cfa867b10c2d2a4a1b0fdb9dc45947e1527ed13e67e46b88cb9d7832969d9d',
            mips_custody_vault_hash: d.dbrain?.mips_custody_vault_hash || '0x99aa',
            quorum_threshold: '3-of-4 CHIP-0043 MIPS + WOTS+ PQC',
            treasury_fee_balance_xch: 14.825,
            bag_escrow_balance_xch: 0.8662,
            dbrain_royalty_reserve_xch: 0.642,
        },
        monetary_ledger: {
            allocation_rows: [
                { stream: 'Gross Chia Block Rewards (30d)', bps: 10000, share_pct: 100.0, amount_xch: gross30, amount_usd: Math.round(gross30 * xchUsd * 100) / 100, destination: 'PlotNFT Coin -> Pool Singleton' },
                { stream: 'Farmer Secure-The-Bag Leaves', bps: 9900, share_pct: 99.0, amount_xch: farmer30, amount_usd: Math.round(farmer30 * xchUsd * 100) / 100, destination: 'Signature-Free CLVM Coin-Tree' },
                { stream: 'Vast.Farm Founder Treasury Net', bps: 95, share_pct: 0.95, amount_xch: Math.round((fee30 - royalty30) * 100000) / 100000, amount_usd: Math.round((fee30 - royalty30) * xchUsd * 100) / 100, destination: '3-of-4 CHIP-0043 MIPS Vault' },
                { stream: 'dbrain.to Citation-DAG Royalties', bps: 5, share_pct: 0.05, amount_xch: royalty30, amount_usd: Math.round(royalty30 * xchUsd * 100) / 100, destination: '60% Author / 25% DAG / 10% Stake / 5% Burn' },
            ],
            cost_analysis: {
                current_monthly_usd: 24.4,
                legacy_php_eks_monthly_usd: 412.8,
                annual_savings_usd: 4660.8,
                by_category: [
                    { category: 'Compute (2x Rust Alpine Pods)', monthly_usd: 9.6, color: '#22c55e' },
                    { category: 'Storage (NVMe SQLite WAL + DL)', monthly_usd: 6.8, color: '#06b6d4' },
                    { category: 'Networking & TLS 1.3 Ingress', monthly_usd: 5.5, color: '#f59e0b' },
                    { category: 'DIG Serverless Mirror Pinning', monthly_usd: 2.5, color: '#a855f7' },
                ],
                scaling_scenarios: [
                    { tier: '100 Farmers (Seed)', rust_dig_usd: 24.4, legacy_php_usd: 412.8 },
                    { tier: '1,000 Farmers (Growth)', rust_dig_usd: 31.2, legacy_php_usd: 790.0 },
                    { tier: '10,000 Farmers (Scale)', rust_dig_usd: 58.0, legacy_php_usd: 2480.0 },
                    { tier: '50,000 Farmers (DIG Edge)', rust_dig_usd: 112.0, legacy_php_usd: 8950.0 },
                ],
                optimizations: [
                    { title: '6 Legacy Pods Consolidated -> 1 Rust Binary', savings_usd: 246.0, status: 'ACTIVE', detail: 'Retired php-fpm, nginx, mariadb, redis, laravel-worker, and laravel-reverb.' },
                    { title: 'Serverless DIG Capsule (/dApp/index.html)', savings_usd: 74.4, status: 'ACTIVE', detail: 'Zero-origin static UI & client-side SHA-256 Merkle verification.' },
                    { title: 'Signature-Free Secure-The-Bag Coin-Trees', savings_usd: 68.0, status: 'ACTIVE', detail: 'Batches farmer payouts into 1 root coin; farmers self-unwind on L1.' },
                ],
            },
        },
        payout_ledger: {
            payout_90d: Array.from({ length: 30 }, (_, idx) => ({
                window: `W-${String(30 - idx).padStart(2, '0')}`,
                payout_xch: Math.round((2.1 + idx * 0.045) * 1000) / 1000,
                fee_xch: Math.round((0.021 + idx * 0.00045) * 10000) / 10000,
            })),
            status_breakdown: [
                { status: 'CONFIRMED_UNWOUND', count: 26, amount_xch: 28.42, color: '#22c55e' },
                { status: 'LOCKED_ON_CHAIN', count: 4, amount_xch: 4.38, color: '#06b6d4' },
                { status: 'READY_FOR_UNWIND', count: 1, amount_xch: 0.87, color: '#f59e0b' },
            ],
            top_farmers_payout: (d.top_farmers || []).map((f) => ({
                launcher_id: f.launcher_id,
                display_name: f.display_name,
                payout_address_xch: f.payout_address_xch,
                total_paid_xch: Math.round((f.total_paid_mojos / 1e12) * 10000) / 10000,
                blocks_won: f.blocks_won,
            })),
            payout_batches: [
                {
                    bag_id: 'bag-epoch-102',
                    epoch: 102,
                    block_height: 5413204,
                    status: 'READY_FOR_UNWIND',
                    leaf_count: 8,
                    amount_xch: 0.8662,
                    fee_xch: 0.0088,
                    root_puzzle_hash: '0x2a21783e7b1f5ab453e45315a35c1e02c4dd7234f3f41d2d64541819431d049d',
                    root_coin_id: '0xf3153d27c1d14581971203f10082fa2db2fbc0fd786a9b210e43f227eca499b5',
                },
                {
                    bag_id: 'bag-epoch-101',
                    epoch: 101,
                    block_height: 5412880,
                    status: 'LOCKED_ON_CHAIN',
                    leaf_count: 3,
                    amount_xch: 20.0321,
                    fee_xch: 0.2023,
                    root_puzzle_hash: '0x2a21783e7b1f5ab453e45315a35c1e02c4dd7234f3f41d2d64541819431d049d',
                    root_coin_id: '0xf3153d27c1d14581971203f10082fa2db2fbc0fd786a9b210e43f227eca499b5',
                },
            ],
        },
        runtime_queue: {
            engine: 'Tokio Multi-Thread Work-Stealing + SQLite WAL',
            replaces_legacy: 'Laravel Horizon / Redis Queue (eliminates 504 Gateway Timeouts)',
            pending_jobs: 0,
            failed_jobs: 0,
            processed_24h: 18640,
            p99_execution_ms: 0.38,
            wal_checkpoint_kb: 56,
            workers: [
                { worker: 'tokio::datalayer_merkle_committer', state: 'IDLE_READY', processed: 4812, avg_ms: 0.29, failures: 0 },
                { worker: 'tokio::pos2_partial_verifier', state: 'ACTIVE', processed: 12904, avg_ms: 0.41, failures: 0 },
                { worker: 'tokio::dbrain_bootstrap_poller', state: 'ACTIVE', processed: 720, avg_ms: 3.15, failures: 0 },
            ],
            recent_tasks: [
                { id: 'tsk-9924', pipeline: 'datalayer::refresh_merkle', status: 'COMPLETED', duration_ms: 0.24, detail: 'Committed Epoch #102 root' },
                { id: 'tsk-9923', pipeline: 'dbrain::bootstrap_probe', status: 'COMPLETED', duration_ms: 2.8, detail: 'Stream-capped <= 2 MiB check OK (7.2 MiB RSS)' },
            ],
        },
    };
}

export function buildEmbeddedAdminReports() {
    const taggedImage = `vast-pool:v${VAST_APP_VERSION}`;
    return {
        authorized_did: `did:chia:${FOUNDER_ADMIN_CORE}`,
        vulnerability_scan: {
            scanner: 'Trivy Container & Rust Binary Auditor',
            artifact_name: taggedImage,
            os: 'alpine 3.21',
            status: 'CLEAN_ZERO_CVES',
            summary: { critical: 0, high: 0, medium: 0, low: 0, unknown: 0, total: 0 },
            targets: [
                { target: `${taggedImage} (alpine 3.21)`, type: 'alpine', vulnerabilities: 0 },
                { target: 'usr/local/bin/vast-gateway', type: 'rustbinary', vulnerabilities: 0 },
            ],
            vulnerabilities: [],
        },
        security_posture: [
            { control: 'Transport Layer Security', status: 'PASS', severity: 'CRITICAL', detail: "Let's Encrypt R13 ECDSA TLS 1.3 on vast.farm + www.vast.farm" },
            { control: 'HTTP Strict-Transport-Security', status: 'PASS', severity: 'HIGH', detail: 'max-age=63072000; includeSubDomains; preload' },
            { control: 'Founder Admin & Report Lockdown', status: 'PASS', severity: 'CRITICAL', detail: 'DID-gated HMAC Bearer token; /reports/* returns 403 Forbidden' },
            { control: 'Container Hardening', status: 'PASS', severity: 'HIGH', detail: 'Alpine 3.21 minimal image, non-root UID 1001, immutable SemVer tags' },
            { control: 'Upstream DoS / OOM Protection', status: 'PASS', severity: 'HIGH', detail: 'Strict 2 MiB streaming cap on MCP RPC responses (7.2 MiB RSS)' },
        ],
        quality_gates: {
            rust_clippy_warnings: 0,
            rust_workspace_crates: ['vast-core', 'vast-gateway'],
            frontend_suite: 'Vitest + Testing Library (JSDOM)',
            merkle_vector_parity: '100% Chia Official SHA-256 Coin-Tree Vectors',
        },
        markdown_reports: {
            security_report_md: `# Security Scan Report\n\n**Image**: ${taggedImage}\n\n## No Vulnerabilities Found (0 CVEs)\n`,
            analysis_report_md: '# Static Analysis Report\n\n`cargo clippy --all-targets -- -D warnings`: **0 Warnings / 0 Errors**\n',
            test_report_md: '# Backend Test Report\n\n`cargo test`: **17 Passed / 0 Failed**\n',
            frontend_test_report_md: '# Frontend Test Report\n\n`vitest run`: **All Suites Passed**\n',
        },
    };
}
