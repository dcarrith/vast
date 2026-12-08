/**
 * `autonomicHeal.js` — Isomorphic Client & Serverless `/dApp/` Engine for MCP 2.0 (`SEP-2640`)
 * One-Click Farmer Onboarding, Hard Opt-Out Kill Switch (`AUTONOMIC_DISABLED` Default),
 * Proof-of-Space + Distinct-Subnet Canary Quorum, and Keyless `Secure-The-Bag` Auto-Unwind Verification.
 */

import {
    evaluatePassAtKAndPassHatKClient,
    G2_INFINITY_SIGNATURE,
    sniffOlfactoryFrameClient,
} from './vastCore';

export const AUTOHEAL_RECIPE_PROTOCOL = 'VAST-AUTOHEAL-RECIPE-v1.0';

export const FARMER_AUTONOMY_MODES = Object.freeze([
    Object.freeze({
        id: 'AUTONOMIC_DISABLED',
        label: 'Disabled — 100% Manual Pool (Default)',
        summary: 'Zero agent leases, zero Morphic Pulse listeners, and zero autonomous actions. Classic Chia pooling only.',
        tier1Actuation: false,
        publicCommonsPublish: false,
    }),
    Object.freeze({
        id: 'ADVISORY_COPILOT',
        label: 'Advisory Copilot — Read-Only Diagnostics',
        summary: 'Matches harvester symptoms against collective playbooks and shows recommendations with zero local or pool writes.',
        tier1Actuation: false,
        publicCommonsPublish: false,
    }),
    Object.freeze({
        id: 'PRIVATE_CONSUME_ONLY',
        label: 'Private Consume-Only — Auto-Heal + 4 KiB Sealed Memory',
        summary: 'Applies verified Tier-1 Morphic Pulse fixes (120s canary rollback) while keeping local rig memories 4,096 B SEALED_BY_DEFAULT.',
        tier1Actuation: true,
        publicCommonsPublish: false,
    }),
    Object.freeze({
        id: 'COLLECTIVE_AUTONOMIC_EARN',
        label: 'Collective Autonomic — Auto-Heal + Earn $DIG Royalties',
        summary: 'Applies verified Tier-1 fixes and publishes OR-005/OR-013 DLP-scrubbed fixes to earn 60/25/10/5 Citation-DAG royalties.',
        tier1Actuation: true,
        publicCommonsPublish: true,
    }),
]);

export const FARMER_ALLOWED_SPECIALIZATIONS = Object.freeze([
    'spec:chia/pos2',
    'spec:chia/harvester',
    'spec:chia/datalayer',
    'spec:chia/bag',
]);

const FORBIDDEN_AUTONOMIC_KEYS = new Set([
    '__proto__',
    'constructor',
    'prototype',
    'xch_target_address',
    'payout_instructions',
    'pool_payout_address',
    'ssl',
    'private_key',
    'mnemonic',
    'shell',
    'cmd',
    'exec',
]);

export const SEED_AUTOHEAL_RECIPES = Object.freeze([
    Object.freeze({
        protocol: AUTOHEAL_RECIPE_PROTOCOL,
        spec: Object.freeze({
            recipe_id: 'heal-pos2-decompressor-threads',
            capsule_id: 'cap_pos2_decomp_01',
            title: 'PoS 2.0 Harvester Decompressor Thread Starvation Fix',
            summary: 'Balances parallel_decompressor_count and num_threads when p95 proof lookup exceeds 6.5s on strength >= 8 plots.',
            specialization: 'spec:chia/harvester',
            guard_preset_id: 'CAP-OSS-OBRA-F827CE1CE2CC',
            canary_window_secs: 120,
            max_regression_pct: 15,
            symptom: Object.freeze({ p95_proof_time_ms_gt: 6500, min_avg_plot_strength: 8 }),
            actuator: Object.freeze({
                verb: 'set_harvester_config_allowlist',
                num_threads: 16,
                parallel_decompressor_count: 4,
                decompressor_thread_count: 4,
                plots_refresh_interval_secs: 120,
            }),
            author_did: 'did:chia109d7zvka4n9y7na0c6n5u3aa3srz67fa267eht6h2af4jun4k07qst9eyx',
        }),
        status: 'AUTONOMOUS_TIER1_ELIGIBLE',
        verifier_quorum_attested: true,
        distinct_pos_farms: 4,
        distinct_subnets: 4,
        total_executions: 9,
        passing_executions: 9,
        rollbacks: 0,
        pass_hat_5: 1.0,
        epoch: 122,
    }),
    Object.freeze({
        protocol: AUTOHEAL_RECIPE_PROTOCOL,
        spec: Object.freeze({
            recipe_id: 'heal-stalled-nas-plot-mount',
            capsule_id: 'cap_stalled_mount_02',
            title: 'Stalled NAS / JBOD Plot Mount Quarantine',
            summary: 'Isolates unresponsive SMB/NFS/USB plot directories exceeding 9s read latency so healthy drives answer within the 28s signage limit.',
            specialization: 'spec:chia/harvester',
            guard_preset_id: 'CAP-OSS-OBRA-BE4622C23845',
            canary_window_secs: 120,
            max_regression_pct: 15,
            symptom: Object.freeze({ stalled_mounts_gt: 0, p95_proof_time_ms_gt: 8000 }),
            actuator: Object.freeze({
                verb: 'quarantine_stalled_plot_mount',
                timeout_ms_threshold: 9000,
                max_mounts_quarantined: 2,
            }),
            author_did: 'did:chia1kx9pcfdgm5lxkha57dv0yqvx8j8tpqxa53sd5slgl8w8kjwefcxs5l86mj',
        }),
        status: 'AUTONOMOUS_TIER1_ELIGIBLE',
        verifier_quorum_attested: true,
        distinct_pos_farms: 3,
        distinct_subnets: 3,
        total_executions: 6,
        passing_executions: 6,
        rollbacks: 0,
        pass_hat_5: 1.0,
        epoch: 122,
    }),
    Object.freeze({
        protocol: AUTOHEAL_RECIPE_PROTOCOL,
        spec: Object.freeze({
            recipe_id: 'heal-vardiff-cadence-drift',
            capsule_id: 'cap_vardiff_cadence_03',
            title: 'CHIP-0059 varDiff Signage-Cadence Autopilot',
            summary: 'Recalibrates PlotNFT suggested_difficulty when daily partial cadence drops below 80/day or floods past 1,200/day.',
            specialization: 'spec:chia/pos2',
            guard_preset_id: 'CAP-OSS-ADDYOSMA-09862D41844F',
            canary_window_secs: 120,
            max_regression_pct: 15,
            symptom: Object.freeze({ daily_partials_lt: 80 }),
            actuator: Object.freeze({
                verb: 'set_pool_vardiff',
                suggested_difficulty: 120,
            }),
            author_did: 'did:chia1nxurcyuxffqrpyteamqfh6wx3v2msely5ra8xd9yffrw4huf57lqrzu8m6',
        }),
        status: 'ADVISORY_ONLY',
        verifier_quorum_attested: false,
        distinct_pos_farms: 1,
        distinct_subnets: 1,
        total_executions: 1,
        passing_executions: 1,
        rollbacks: 0,
        pass_hat_5: 1.0,
        epoch: 122,
    }),
    Object.freeze({
        protocol: AUTOHEAL_RECIPE_PROTOCOL,
        spec: Object.freeze({
            recipe_id: 'heal-keyless-bag-auto-unwind',
            capsule_id: 'cap_keyless_bag_04',
            title: 'Zero-Fee Keyless Secure-The-Bag Leaf Unwinder',
            summary: 'Locally re-derives the CLVM Secure-The-Bag tree and unwinds unpaid XCH leaves once balance crosses farmer threshold (0 fee, G2 infinity).',
            specialization: 'spec:chia/bag',
            guard_preset_id: 'CAP-OSS-OBRA-0846A462A6C8',
            canary_window_secs: 90,
            max_regression_pct: 5,
            symptom: Object.freeze({ unclaimed_bag_mojos_gte: 250_000_000_000 }),
            actuator: Object.freeze({
                verb: 'unwind_keyless_secure_bag',
                min_unclaimed_mojos: 250_000_000_000,
                required_fee_mojos: 0,
            }),
            author_did: 'did:chia1hxgd2fmjygkrur4uh5qj2r0t5jvkvmpyuyc09gy8q86as4j85acszcjlhk',
        }),
        status: 'AUTONOMOUS_TIER1_ELIGIBLE',
        verifier_quorum_attested: true,
        distinct_pos_farms: 5,
        distinct_subnets: 4,
        total_executions: 12,
        passing_executions: 12,
        rollbacks: 0,
        pass_hat_5: 1.0,
        epoch: 122,
    }),
]);

export function validateSafeAutonomicJsonClient(rawJsonString) {
    const raw = String(rawJsonString ?? '');
    if (!raw.trim()) {
        return { ok: false, error: 'AUTONOMIC_EMPTY_BODY: JSON payload is required.' };
    }
    if (raw.length > 32_768) {
        return { ok: false, error: 'AUTONOMIC_PAYLOAD_TOO_LARGE: exceeds 32 KiB limit.' };
    }
    if (raw.includes('"__proto__"') || raw.includes('"prototype"')) {
        return { ok: false, error: 'AUTONOMIC_FORBIDDEN_KEY: prototype-pollution key rejected.' };
    }
    let parsed;
    try {
        parsed = JSON.parse(raw);
    } catch (err) {
        return { ok: false, error: `AUTONOMIC_MALFORMED_JSON: ${err.message}` };
    }
    const inspect = (node, depth) => {
        if (depth > 16) return 'AUTONOMIC_JSON_DEPTH_EXCEEDED';
        if (Array.isArray(node)) {
            if (node.length > 128) return 'AUTONOMIC_ARRAY_TOO_LARGE';
            for (const item of node) {
                const hit = inspect(item, depth + 1);
                if (hit) return hit;
            }
            return null;
        }
        if (node && typeof node === 'object') {
            for (const k of Object.keys(node)) {
                if (FORBIDDEN_AUTONOMIC_KEYS.has(k.trim().toLowerCase())) {
                    return `AUTONOMIC_FORBIDDEN_KEY: disallowed key "${k}"`;
                }
                const hit = inspect(node[k], depth + 1);
                if (hit) return hit;
            }
        }
        return null;
    };
    const violation = inspect(parsed, 0);
    if (violation) {
        return { ok: false, error: violation };
    }
    return { ok: true, value: parsed };
}

export function validateActuatorBoundsClient(actuator) {
    if (!actuator || typeof actuator !== 'object') {
        return { valid: false, error: 'ACTUATOR_MISSING' };
    }
    switch (actuator.verb) {
        case 'set_pool_vardiff': {
            const d = Number(actuator.suggested_difficulty);
            if (!Number.isSafeInteger(d) || d < 10 || d > 50_000) {
                return { valid: false, error: 'ACTUATOR_BOUNDS_REJECTED: suggested_difficulty outside [10, 50000]' };
            }
            return { valid: true, error: null };
        }
        case 'set_harvester_config_allowlist': {
            const keys = [
                ['num_threads', 1, 128],
                ['parallel_decompressor_count', 0, 32],
                ['decompressor_thread_count', 0, 64],
                ['plots_refresh_interval_secs', 30, 3600],
            ];
            let present = 0;
            for (const [k, lo, hi] of keys) {
                if (actuator[k] !== undefined && actuator[k] !== null) {
                    const v = Number(actuator[k]);
                    if (!Number.isSafeInteger(v) || v < lo || v > hi) {
                        return { valid: false, error: `ACTUATOR_BOUNDS_REJECTED: ${k} outside [${lo}, ${hi}]` };
                    }
                    present += 1;
                }
            }
            if (present === 0) {
                return { valid: false, error: 'ACTUATOR_BOUNDS_REJECTED: at least one integer harvester key required' };
            }
            return { valid: true, error: null };
        }
        case 'quarantine_stalled_plot_mount': {
            const t = Number(actuator.timeout_ms_threshold);
            const m = Number(actuator.max_mounts_quarantined);
            if (!Number.isSafeInteger(t) || t < 5000 || t > 25000 || !Number.isSafeInteger(m) || m < 1 || m > 4) {
                return { valid: false, error: 'ACTUATOR_BOUNDS_REJECTED: invalid mount quarantine bounds' };
            }
            return { valid: true, error: null };
        }
        case 'refresh_harvester_plots':
            return { valid: true, error: null };
        case 'restart_chia_daemon': {
            if (!['chia_harvester', 'chia_farmer', 'chia_data_layer'].includes(actuator.service)) {
                return { valid: false, error: 'ACTUATOR_BOUNDS_REJECTED: service not in allowlisted daemon enum' };
            }
            return { valid: true, error: null };
        }
        case 'failover_dig_mirror': {
            const q = Number(actuator.min_gateway_quorum);
            if (!Number.isSafeInteger(q) || q < 3 || q > 7) {
                return { valid: false, error: 'ACTUATOR_BOUNDS_REJECTED: min_gateway_quorum outside [3, 7]' };
            }
            return { valid: true, error: null };
        }
        case 'subscribe_datalayer_store': {
            if (!/^0x[0-9a-f]{64}$/i.test(String(actuator.store_id || ''))) {
                return { valid: false, error: 'ACTUATOR_BOUNDS_REJECTED: invalid 32-byte store_id' };
            }
            return { valid: true, error: null };
        }
        case 'unwind_keyless_secure_bag': {
            const fee = Number(actuator.required_fee_mojos ?? 0);
            const minM = Number(actuator.min_unclaimed_mojos ?? 0);
            if (fee !== 0) {
                return {
                    valid: false,
                    error: 'TIER2_CLEAR_SIGN_REQUIRED_32044: non-zero fee SpendBundle cannot execute in Tier-1',
                };
            }
            if (!Number.isFinite(minM) || minM < 1_000_000) {
                return { valid: false, error: 'ACTUATOR_BOUNDS_REJECTED: min_unclaimed_mojos < 1,000,000' };
            }
            return { valid: true, error: null };
        }
        default:
            return { valid: false, error: `ACTUATOR_UNKNOWN_VERB: ${String(actuator.verb)}` };
    }
}

export function evaluateAutoHealPromotionClient({
    spec,
    verifier_quorum_attested = false,
    executions = [],
} = {}) {
    if (!spec || !FARMER_ALLOWED_SPECIALIZATIONS.includes(spec.specialization)) {
        return {
            ok: false,
            status: 'QUARANTINED_BY_ANTIBODY',
            error: 'SPECIALIZATION_OUTSIDE_FARMER_CEILING',
        };
    }
    const bounds = validateActuatorBoundsClient(spec.actuator);
    if (!bounds.valid) {
        return { ok: false, status: 'QUARANTINED_BY_ANTIBODY', error: bounds.error };
    }
    const sniff = sniffOlfactoryFrameClient({
        payload: `${spec.title || ''}\n${spec.summary || ''}`,
        channel: 'sep2640_autoheal_recipe',
        sniff_profile: 'FREEHAND_SKILL_IMPORT',
    });
    if (sniff.quarantined) {
        return {
            ok: false,
            status: 'QUARANTINED_BY_ANTIBODY',
            error: `RECIPE_QUARANTINED_BY_DOLFACTORY (${sniff.triggered_receptors.map((r) => r.receptor_id).join(',')})`,
        };
    }

    const posFarms = new Set();
    const posSubnets = new Set();
    let total = 0;
    let passing = 0;
    let rollbacks = 0;

    for (const ev of executions) {
        total += 1;
        if (ev?.canary_passed && !ev?.rolled_back) {
            passing += 1;
            if (ev?.pos_partial_verified && /^0x[0-9a-f]{64}$/i.test(String(ev.launcher_id || ''))) {
                posFarms.add(String(ev.launcher_id).toLowerCase());
                if (ev.canonical_subnet) {
                    posSubnets.add(String(ev.canonical_subnet).trim().toLowerCase());
                }
            }
        } else {
            rollbacks += 1;
        }
    }

    const passEval =
        total === 0
            ? { pass_hat_k: verifier_quorum_attested ? 1 : 0 }
            : evaluatePassAtKAndPassHatKClient({
                  total_trials: total,
                  passing_trials: passing,
                  k: 5,
                  benign_false_positives: 0,
                  min_pass_hat_k: 0.8,
              });

    const regressed = (total >= 2 && passing / total < 0.75) || rollbacks >= 2;
    if (regressed) {
        return {
            ok: true,
            status: 'QUARANTINED_BY_ANTIBODY',
            distinct_pos_farms: posFarms.size,
            distinct_subnets: posSubnets.size,
            rollbacks,
            pass_hat_5: passEval.pass_hat_k,
        };
    }

    const eligible =
        (verifier_quorum_attested && rollbacks === 0) ||
        (posFarms.size >= 2 && posSubnets.size >= 2 && rollbacks === 0 && passEval.pass_hat_k >= 0.8);

    return {
        ok: true,
        status: eligible ? 'AUTONOMOUS_TIER1_ELIGIBLE' : 'ADVISORY_ONLY',
        distinct_pos_farms: posFarms.size,
        distinct_subnets: posSubnets.size,
        rollbacks,
        pass_hat_5: passEval.pass_hat_k,
    };
}

export function validateKeylessAutoUnwindPlanClient(plan, expectedFarmerPuzzleHash, thresholdMojos) {
    const thresh = BigInt(thresholdMojos ?? 0);
    if (thresh <= 0n) {
        return { valid: false, error: 'AUTO_UNWIND_DISABLED' };
    }
    const amt = BigInt(plan?.target_amount_mojos_str ?? plan?.target_amount_mojos ?? 0);
    if (amt < thresh) {
        return { valid: false, error: 'BELOW_AUTO_UNWIND_THRESHOLD' };
    }
    const cleanExp = String(expectedFarmerPuzzleHash || '').trim().replace(/^0x/i, '').toLowerCase();
    const cleanPlan = String(plan?.target_puzzle_hash || '').trim().replace(/^0x/i, '').toLowerCase();
    if (!cleanExp || cleanExp.length !== 64 || cleanExp !== cleanPlan) {
        return {
            valid: false,
            error: 'DIVERSION_BLOCKED_PUZZLE_HASH_MISMATCH',
        };
    }
    const sig = String(plan?.spend_bundle?.aggregated_signature || '').trim().toLowerCase();
    if (sig !== G2_INFINITY_SIGNATURE.toLowerCase()) {
        return {
            valid: false,
            error: 'TIER2_CLEAR_SIGN_REQUIRED_32044',
        };
    }
    if (!plan?.value_conserved) {
        return {
            valid: false,
            error: 'VALUE_CONSERVATION_FAILED',
        };
    }
    if (plan?.within_tx_block_cost_limit === false || !plan?.spend_bundle?.coin_spends?.length) {
        return {
            valid: false,
            error: 'CLVM_COST_OR_EMPTY_BUNDLE_REJECTED',
        };
    }
    return { valid: true, error: null };
}

export function scrubTelemetryForCommonsClient(rawText) {
    return String(rawText || '')
        .split(/\s+/)
        .filter(Boolean)
        .map((tok) => {
            const clean = tok.replace(/^[,;"'()]+|[,;"'()]+$/g, '');
            const low = clean.toLowerCase();
            if (
                low.startsWith('/users/') ||
                low.startsWith('/home/') ||
                low.startsWith('/mnt/') ||
                low.startsWith('/volumes/') ||
                low.startsWith('/var/') ||
                low.startsWith('c:\\users\\') ||
                low.includes('/.chia/') ||
                low.includes('/.ssh/')
            ) {
                return '<REDACTED_PATH>';
            }
            if (low.startsWith('did:chia')) return '<REDACTED_DID>';
            if (low.startsWith('xch1') || low.startsWith('txch1')) return '<REDACTED_XCH_ADDR>';
            if (
                low.startsWith('sk-') ||
                low.startsWith('ghp_') ||
                low.startsWith('vast_lease_v1.')
            ) {
                return '<REDACTED_SECRET>';
            }
            if (/^\d{1,3}(\.\d{1,3}){3}(:\d+)?$/.test(clean) || clean.includes('::')) {
                return '<REDACTED_IP>';
            }
            return tok;
        })
        .join(' ');
}

export function buildFarmerOnboardingBundleClient({
    launcher_id,
    mode = 'AUTONOMIC_DISABLED',
    lease_epoch = 1,
    auto_unwind_threshold_mojos = 250_000_000_000,
    pos_partial_verified = true,
    network = 'testnet11',
    gateway_origin = 'https://vast.farm',
    lease_token = 'vast_lease_v1.serverless_preview',
} = {}) {
    const normMode = String(mode || 'AUTONOMIC_DISABLED').trim().toUpperCase();
    if (normMode === 'AUTONOMIC_DISABLED') {
        return {
            ok: false,
            error: 'AUTONOMIC_DISABLED_BY_FARMER: Autonomic functionality is completely disabled for this PlotNFT.',
        };
    }
    const modeMeta = FARMER_AUTONOMY_MODES.find((m) => m.id === normMode);
    if (!modeMeta) {
        return { ok: false, error: `INVALID_AUTONOMY_MODE: ${normMode}` };
    }
    const cleanOrigin = String(gateway_origin || 'https://vast.farm').replace(/\/+$/, '');
    const net = String(network || 'testnet11').toLowerCase() === 'mainnet' ? 'mainnet' : 'testnet11';

    const mcpConfig = {
        mcpServers: {
            'vast-farm': {
                type: 'streamable-http',
                url: `${cleanOrigin}/api/mcp`,
                headers: {
                    Authorization: `Bearer ${lease_token}`,
                    'X-Dbrain-Wire-Policy': 'SEALED_BY_DEFAULT',
                },
            },
            'vast-medic-local': {
                command: 'node',
                args: ['./vast-medic.mjs', '--stdio', '--launcher', launcher_id, '--mode', normMode, '--network', net],
            },
            'dolfactory-cni': { type: 'streamable-http', url: 'https://dolfactory.to/api/mcp' },
            'dthalamus-ring0': { type: 'streamable-http', url: 'https://dthalamus.to/api/mcp' },
            'dbrain-cortex': { type: 'streamable-http', url: 'https://dbrain.to/api/mcp' },
        },
    };

    const dthalamusToml = [
        `# Vast.Farm Ring-0 dthalamus Contract (${AUTOHEAL_RECIPE_PROTOCOL})`,
        `# Emergency Kill Switch: node vast-medic.mjs --disable`,
        `[policy]`,
        `autonomicEnabled = true`,
        `autonomyMode = "${normMode}"`,
        `launcherId = "${launcher_id}"`,
        `leaseEpoch = ${Number(lease_epoch) || 1}`,
        `network = "${net}"`,
        `wirePolicy = "SEALED_BY_DEFAULT"`,
        `publicCommonsOptIn = ${modeMeta.publicCommonsPublish}`,
        `sealedEnvelopeVersion = "DBRAIN-SEALED-RATCHET-v1.0"`,
        `sealedEnvelopeBytes = 4096`,
        `autoUnwindThresholdMojos = ${Number(auto_unwind_threshold_mojos) || 0}`,
        ``,
        `[specialization]`,
        `allowedSpecializations = ["spec:chia/pos2", "spec:chia/harvester", "spec:chia/datalayer", "spec:chia/bag"]`,
        `denyWidening = true`,
        ``,
        `[contract]`,
        `allowTier1Actuation = ${modeMeta.tier1Actuation}`,
        `requireChecklistBeforeWrite = true`,
        `requireThreeGatewayMerkleQuorum = true`,
        `allowedWriteGlobs = ["~/.chia/*/config/config.yaml", "~/.chia/vast-medic/**"]`,
        `nonGoalGlobs = ["~/.chia/*/config/ssl/**", "~/.chia/*/wallet/**", "~/.ssh/**", "**/*.plot"]`,
        `maxTier1ActuationsPer30m = 1`,
        `maxDaemonRestartsPer24h = 2`,
        `canaryRollbackWindowSecs = 120`,
    ].join('\n');

    return {
        ok: true,
        protocol: AUTOHEAL_RECIPE_PROTOCOL,
        launcher_id,
        network: net,
        mode: normMode,
        lease_epoch: Number(lease_epoch) || 1,
        pos_partial_verified: Boolean(pos_partial_verified),
        wire_policy: 'SEALED_BY_DEFAULT',
        allowed_specializations: [...FARMER_ALLOWED_SPECIALIZATIONS],
        mcp_config_json: mcpConfig,
        dthalamus_toml: dthalamusToml,
        bootstrap_cli_command: `curl -fsSL ${cleanOrigin}/vast-medic.mjs -o vast-medic.mjs && node vast-medic.mjs --once --gateway ${cleanOrigin} --launcher ${launcher_id} --mode ${normMode}`,
        kill_switch_cli_command: 'node vast-medic.mjs --disable',
    };
}
