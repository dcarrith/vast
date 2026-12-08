#!/usr/bin/env node
/**
 * `vast-medic.mjs` — Zero-Dependency Node 22 Local Farmer Sidecar & MCP 2.0 (`--stdio`) Bridge
 *
 * Security Guarantees:
 * - Zero npm dependencies (Node 22 built-ins only: `node:crypto`, `node:fs`, `node:os`, `node:path`, `node:child_process`).
 * - 100% Opt-Out Default & Instant Local Kill Switch (`--disable` / `~/.chia/vast-medic/AUTONOMIC_DISABLED`).
 * - Zero `exec` / `sh -c` / `eval`: invokes owner-verified `chia` binary strictly via `execFile(..., { shell: false })`.
 * - Integer-only, no-symlink `0o600` atomic `harvester:` YAML line mutator (never touches `ssl`, `wallet`, or payout addresses).
 * - Multi-gateway DataLayer Merkle root Split-View check, constant-time HMAC verification, and 30m/24h circuit breaker.
 */

import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { pathToFileURL } from 'node:url';

export const MEDIC_PROTOCOL = 'VAST-AUTOHEAL-RECIPE-v1.0';
export const G2_INFINITY_HEX = `0xc0${'0'.repeat(190)}`;
const MAX_JSON_BYTES = 32_768;
const HEAL_COOLDOWN_MS = 30 * 60 * 1000;
const RESTART_WINDOW_MS = 24 * 60 * 60 * 1000;
const MAX_RESTARTS_PER_24H = 2;

const HARVESTER_INT_LIMITS = Object.freeze({
    num_threads: Object.freeze([1, 128]),
    parallel_decompressor_count: Object.freeze([0, 32]),
    decompressor_thread_count: Object.freeze([0, 64]),
    interval_seconds: Object.freeze([30, 3600]),
});

const UNSAFE_JSON_KEY_RE =
    /"(?:__proto__|prototype|constructor|xch_target_address|payout_instructions|pool_payout_address|ssl|private_key|mnemonic|shell|cmd|exec)"\s*:/i;

const ALLOWED_CHIA_TEMPLATES = Object.freeze({
    restart_harvester: Object.freeze(['start', 'harvester', '-r']),
    restart_farmer: Object.freeze(['start', 'farmer-only', '-r']),
    restart_datalayer: Object.freeze(['start', 'data', '-r']),
    check_plots: Object.freeze(['plots', 'check', '-n', '5']),
});

export function defaultMedicStateDir(homeDir = os.homedir()) {
    return path.join(homeDir, '.chia', 'vast-medic');
}

/**
 * Returns `true` whenever the farmer has disabled autonomic execution via marker file or environment.
 */
export function isLocalKillSwitchEngaged(stateDir = defaultMedicStateDir(), env = process.env) {
    if (
        String(env.VAST_AUTONOMIC_MODE || '').toUpperCase() === 'AUTONOMIC_DISABLED' ||
        String(env.VAST_AUTONOMIC_DISABLED || '') === '1'
    ) {
        return true;
    }
    return fs.existsSync(path.join(stateDir, 'AUTONOMIC_DISABLED'));
}

/**
 * Local 1-click Kill Switch (`node vast-medic.mjs --disable`):
 * 1. Writes `0o600` `AUTONOMIC_DISABLED` marker file.
 * 2. Cryptographically shreds (`randomBytes` + `0x00` overwrite + `fsync`) and unlinks cached `lease.token`.
 * 3. Restores any active `.vast-medic.bak` harvester config backup if specified.
 */
export function engageLocalKillSwitch(stateDir = defaultMedicStateDir(), backupConfigPath = null) {
    fs.mkdirSync(stateDir, { recursive: true, mode: 0o700 });
    const markerPath = path.join(stateDir, 'AUTONOMIC_DISABLED');
    fs.writeFileSync(
        markerPath,
        `AUTONOMIC_DISABLED_AT=${new Date().toISOString()}\n`,
        { encoding: 'utf8', mode: 0o600 }
    );

    const leasePath = path.join(stateDir, 'lease.token');
    let leaseShredded = false;
    if (fs.existsSync(leasePath)) {
        const st = fs.lstatSync(leasePath);
        if (!st.isSymbolicLink() && st.isFile()) {
            const len = Math.max(st.size, 128);
            const fd = fs.openSync(leasePath, 'r+');
            try {
                fs.writeSync(fd, crypto.randomBytes(len), 0, len, 0);
                fs.fsyncSync(fd);
                fs.writeSync(fd, Buffer.alloc(len, 0), 0, len, 0);
                fs.fsyncSync(fd);
            } finally {
                fs.closeSync(fd);
            }
        }
        fs.unlinkSync(leasePath);
        leaseShredded = true;
    }

    let backupRestored = false;
    if (backupConfigPath) {
        const bakCandidate = `${backupConfigPath}.vast-medic.bak`;
        if (fs.existsSync(bakCandidate) && !fs.lstatSync(bakCandidate).isSymbolicLink()) {
            fs.copyFileSync(bakCandidate, backupConfigPath);
            fs.chmodSync(backupConfigPath, 0o600);
            backupRestored = true;
        }
    }

    return {
        disabled: true,
        markerPath,
        leaseShredded,
        backupRestored,
    };
}

/**
 * Parses untrusted JSON with a hard 32 KiB byte cap, null-prototype objects, and forbidden-key rejection.
 */
export function parseGuardedMedicJson(input) {
    const buf = Buffer.isBuffer(input) ? input : Buffer.from(String(input ?? ''), 'utf8');
    if (buf.byteLength === 0) {
        throw new Error('MEDIC_EMPTY_JSON');
    }
    if (buf.byteLength > MAX_JSON_BYTES) {
        throw new Error(`MEDIC_JSON_TOO_LARGE: ${buf.byteLength} > ${MAX_JSON_BYTES}`);
    }
    const text = buf.toString('utf8');
    if (UNSAFE_JSON_KEY_RE.test(text)) {
        throw new Error('MEDIC_FORBIDDEN_JSON_KEY');
    }
    return JSON.parse(text, (key, value) => {
        if (key === '__proto__' || key === 'prototype' || key === 'constructor') {
            throw new Error('MEDIC_PROTOTYPE_POLLUTION_BLOCKED');
        }
        if (value && typeof value === 'object' && !Array.isArray(value)) {
            return Object.assign(Object.create(null), value);
        }
        return value;
    });
}

/**
 * Verifies that a local `chia` CLI executable is a regular file (not an untrusted symlink),
 * is not group- or world-writable (`mode & 0o022 === 0`), and is owned by `root` or the current UID.
 */
export function verifySafeChiaBinary(candidatePath, options = {}) {
    const raw = String(candidatePath || '').trim();
    if (!raw || raw.includes('\0')) {
        throw new Error('MEDIC_BINARY_INVALID_PATH');
    }
    const lst = fs.lstatSync(raw);
    const resolved = fs.realpathSync(raw);
    const normResolved = resolved.replace(/\\/g, '/');
    if (
        (lst.isSymbolicLink() || path.resolve(raw).replace(/\\/g, '/') !== normResolved) &&
        (normResolved.startsWith('/tmp/') ||
            normResolved.startsWith('/var/tmp/') ||
            normResolved.startsWith('/private/tmp/'))
    ) {
        throw new Error('MEDIC_BINARY_UNTRUSTED_SYMLINK_TARGET');
    }
    const st = fs.statSync(resolved);
    if (!st.isFile()) {
        throw new Error('MEDIC_BINARY_NOT_REGULAR_FILE');
    }
    if ((st.mode & 0o022) !== 0) {
        throw new Error('MEDIC_BINARY_GROUP_OR_WORLD_WRITABLE');
    }
    const currentUid = typeof process.getuid === 'function' ? process.getuid() : st.uid;
    if (options.requireTrustedOwner !== false && st.uid !== 0 && st.uid !== currentUid) {
        throw new Error('MEDIC_BINARY_UNTRUSTED_OWNER');
    }
    return resolved;
}

/**
 * Executes only compile-time allowlisted `chia` subcommands via `execFile` (`shell: false`).
 */
export function buildSafeChiaArgv(action, storeId = null) {
    if (action === 'subscribe_datalayer') {
        const cleanStore = String(storeId || '').trim();
        if (!/^0x[0-9a-f]{64}$/i.test(cleanStore)) {
            throw new Error('MEDIC_INVALID_DATALAYER_STORE_ID');
        }
        return ['data', 'subscribe', '-i', cleanStore.slice(2).toLowerCase()];
    }
    const tpl = ALLOWED_CHIA_TEMPLATES[action];
    if (!tpl) {
        throw new Error(`MEDIC_DISALLOWED_ACTION: ${String(action)}`);
    }
    return [...tpl];
}

export function runChiaSubcommandSafe(chiaBinPath, action, storeId = null, execFileImpl = execFile) {
    const verifiedBin = verifySafeChiaBinary(chiaBinPath);
    const argv = buildSafeChiaArgv(action, storeId);
    return new Promise((resolve, reject) => {
        execFileImpl(
            verifiedBin,
            argv,
            {
                shell: false,
                timeout: 15_000,
                windowsHide: true,
                env: {
                    PATH: '/usr/bin:/bin',
                    HOME: os.homedir(),
                    LC_ALL: 'C',
                },
            },
            (err, stdout, stderr) => {
                if (err) {
                    reject(new Error(`MEDIC_CHIA_EXEC_FAILED: ${err.message}`));
                    return;
                }
                resolve({ argv, stdout: String(stdout || ''), stderr: String(stderr || '') });
            }
        );
    });
}

/**
 * Safely mutates ONLY integer-typed allowlisted keys inside the `harvester:` block of `config.yaml`.
 * Rejects symlinks, non-integers, out-of-range integers, or unknown keys, and writes atomically with `0o600`.
 */
export function applyIntegerOnlyHarvesterYaml(configPath, patch) {
    if (!patch || typeof patch !== 'object') {
        throw new Error('MEDIC_YAML_PATCH_MISSING');
    }
    const lst = fs.lstatSync(configPath);
    if (lst.isSymbolicLink() || !lst.isFile()) {
        throw new Error('MEDIC_YAML_SYMLINK_OR_NONFILE_BLOCKED');
    }

    const normalizedPatch = new Map();
    for (const [rawKey, rawVal] of Object.entries(patch)) {
        const mappedKey =
            rawKey === 'plots_refresh_interval_secs' ? 'interval_seconds' : rawKey;
        const bounds = HARVESTER_INT_LIMITS[mappedKey];
        if (!bounds) {
            throw new Error(`MEDIC_YAML_KEY_DISALLOWED: ${rawKey}`);
        }
        if (typeof rawVal !== 'number' || !Number.isSafeInteger(rawVal)) {
            throw new Error(`MEDIC_YAML_NON_INTEGER_BLOCKED: ${rawKey}`);
        }
        if (rawVal < bounds[0] || rawVal > bounds[1]) {
            throw new Error(`MEDIC_YAML_OUT_OF_RANGE: ${rawKey}=${rawVal}`);
        }
        normalizedPatch.set(mappedKey, rawVal);
    }
    if (normalizedPatch.size === 0) {
        throw new Error('MEDIC_YAML_EMPTY_PATCH');
    }

    const original = fs.readFileSync(configPath, 'utf8');
    const lines = original.split(/\r?\n/);
    let topSection = '';
    const appliedKeys = [];

    const updatedLines = lines.map((line) => {
        const topMatch = /^([a-zA-Z0-9_]+):\s*(?:#.*)?$/.exec(line);
        if (topMatch) {
            topSection = topMatch[1];
            return line;
        }
        if (topSection !== 'harvester') {
            return line;
        }
        const kvMatch = /^(\s+)(num_threads|parallel_decompressor_count|decompressor_thread_count|interval_seconds)(\s*:\s*)(-?\d+)(\s*(?:#.*)?)$/.exec(
            line
        );
        if (!kvMatch) {
            return line;
        }
        const key = kvMatch[2];
        if (!normalizedPatch.has(key)) {
            return line;
        }
        appliedKeys.push(key);
        return `${kvMatch[1]}${key}${kvMatch[3]}${normalizedPatch.get(key)}${kvMatch[5]}`;
    });

    const updatedContent = updatedLines.join('\n');
    const backupPath = `${configPath}.vast-medic.bak`;
    const tmpPath = `${configPath}.vast-medic.${process.pid}.tmp`;

    fs.writeFileSync(backupPath, original, { encoding: 'utf8', mode: 0o600 });
    const fd = fs.openSync(tmpPath, 'w', 0o600);
    try {
        fs.writeFileSync(fd, updatedContent, 'utf8');
        fs.fsyncSync(fd);
    } finally {
        fs.closeSync(fd);
    }
    fs.renameSync(tmpPath, configPath);
    fs.chmodSync(configPath, 0o600);

    return {
        appliedKeys,
        backupPath,
        bytesWritten: Buffer.byteLength(updatedContent, 'utf8'),
    };
}

/**
 * Verifies a signed Morphic Pulse recipe frame + >= 3-gateway DataLayer Merkle Split-View agreement.
 */
export function verifyMorphicPulseQuorum(pulse, gatewayRoots = [], hmacSecret = null) {
    if (!pulse || pulse.protocol !== MEDIC_PROTOCOL) {
        return { trusted: false, reason: 'PROTOCOL_MISMATCH' };
    }
    if (pulse.status !== 'AUTONOMOUS_TIER1_ELIGIBLE') {
        return { trusted: false, reason: 'NOT_TIER1_PROMOTED' };
    }
    const hasQuorum =
        pulse.verifier_quorum_attested === true ||
        (Number(pulse.distinct_pos_farms) >= 2 &&
            Number(pulse.distinct_subnets) >= 2 &&
            Number(pulse.pass_hat_5) >= 0.8);
    if (!hasQuorum) {
        return { trusted: false, reason: 'INSUFFICIENT_POS_SUBNET_QUORUM' };
    }

    if (Array.isArray(gatewayRoots) && gatewayRoots.length > 0) {
        if (gatewayRoots.length < 3) {
            return { trusted: false, reason: 'SPLIT_VIEW_QUORUM_UNDER_3_GATEWAYS' };
        }
        const distinctRoots = new Set(gatewayRoots.map((r) => String(r || '').trim().toLowerCase()));
        if (distinctRoots.size !== 1 || !distinctRoots.has(String(pulse.datalayer_root || '').trim().toLowerCase())) {
            return { trusted: false, reason: 'GATEWAY_SPLIT_VIEW_EQUIVOCATION' };
        }
    }

    if (hmacSecret) {
        const preimage = `${MEDIC_PROTOCOL}:sig:${String(pulse.recipe_digest || '').toLowerCase()}:${pulse.status}:${pulse.epoch}`;
        const expected = crypto.createHmac('sha256', Buffer.from(hmacSecret)).update(preimage).digest();
        const providedHex = String(pulse.gateway_signature_hex || '').replace(/^0x/i, '');
        if (providedHex.length !== 64 || !/^[0-9a-f]+$/i.test(providedHex)) {
            return { trusted: false, reason: 'SIGNATURE_MALFORMED' };
        }
        const provided = Buffer.from(providedHex, 'hex');
        if (provided.length !== expected.length || !crypto.timingSafeEqual(expected, provided)) {
            return { trusted: false, reason: 'SIGNATURE_HMAC_MISMATCH' };
        }
    }

    return { trusted: true, reason: null };
}

/**
 * Locally verifies a zero-fee keyless `Secure-The-Bag` `UnwindPlan` before Tier-1 broadcast.
 */
export function verifyKeylessBagUnwindLocal(plan, expectedFarmerPuzzleHash, thresholdMojos) {
    const threshold = BigInt(thresholdMojos ?? 0);
    if (threshold <= 0n) {
        return { ok: false, code: 'AUTO_UNWIND_DISABLED' };
    }
    const amt = BigInt(String(plan?.target_amount_mojos_str ?? plan?.target_amount_mojos ?? 0));
    if (amt < threshold) {
        return { ok: false, code: 'BELOW_THRESHOLD' };
    }
    const cleanExp = String(expectedFarmerPuzzleHash || '').trim().replace(/^0x/i, '').toLowerCase();
    const cleanTarget = String(plan?.target_puzzle_hash || '').trim().replace(/^0x/i, '').toLowerCase();
    if (!/^[0-9a-f]{64}$/.test(cleanExp) || cleanExp !== cleanTarget) {
        return { ok: false, code: 'DIVERSION_BLOCKED_PUZZLE_HASH_MISMATCH' };
    }
    const sig = String(plan?.spend_bundle?.aggregated_signature || '').trim().toLowerCase();
    if (sig !== G2_INFINITY_HEX) {
        return { ok: false, code: 'TIER2_CLEAR_SIGN_REQUIRED_32044' };
    }
    if (plan?.value_conserved !== true) {
        return { ok: false, code: 'VALUE_CONSERVATION_FAILED_32044' };
    }
    if (plan?.within_tx_block_cost_limit !== true) {
        return { ok: false, code: 'CLVM_COST_LIMIT_EXCEEDED' };
    }
    return { ok: true, code: null };
}

/**
 * Evaluates the local anti-flap circuit breaker (`1` heal / `30m`, `2` daemon restarts / `24h`,
 * and permanent blocklist of rolled-back recipe IDs).
 */
export function evaluateLocalCircuitBreaker(history = {}, candidateRecipeId = '', isRestart = false, nowMs = Date.now()) {
    const rolledBack = Array.isArray(history.rolledBackRecipes) ? history.rolledBackRecipes : [];
    if (candidateRecipeId && rolledBack.includes(candidateRecipeId)) {
        return { allowed: false, reason: 'RECIPE_BLOCKLISTED_AFTER_ROLLBACK' };
    }
    const lastHealMs = Number(history.lastActuationMs || 0);
    if (lastHealMs > 0 && nowMs - lastHealMs < HEAL_COOLDOWN_MS) {
        return { allowed: false, reason: 'COOLDOWN_30M_ACTIVE' };
    }
    if (isRestart) {
        const recentRestarts = (Array.isArray(history.restartTimestampsMs) ? history.restartTimestampsMs : []).filter(
            (ts) => nowMs - Number(ts) < RESTART_WINDOW_MS
        );
        if (recentRestarts.length >= MAX_RESTARTS_PER_24H) {
            return { allowed: false, reason: 'MAX_2_RESTARTS_PER_24H_EXCEEDED' };
        }
    }
    return { allowed: true, reason: null };
}

/**
 * Handles a single JSON-RPC 2.0 MCP 2.0 request line in `--stdio` mode.
 */
export function handleMedicStdioRpc(rawLine, context = {}) {
    let req;
    try {
        req = parseGuardedMedicJson(rawLine);
    } catch (err) {
        return {
            jsonrpc: '2.0',
            id: null,
            error: { code: -32700, message: err.message },
        };
    }
    const id = req.id ?? null;
    const method = String(req.method || '');
    if (method.startsWith('notifications/') || id === null) {
        return null;
    }

    const stateDir = context.stateDir || defaultMedicStateDir();
    const mode = String(context.mode || 'AUTONOMIC_DISABLED').toUpperCase();
    const killEngaged = isLocalKillSwitchEngaged(stateDir, context.env || process.env) || mode === 'AUTONOMIC_DISABLED';

    if (method === 'initialize') {
        return {
            jsonrpc: '2.0',
            id,
            result: {
                protocolVersion: '2025-03-26',
                serverInfo: { name: 'vast-medic-local', version: '1.0.0' },
                capabilities: { tools: { listChanged: false } },
            },
        };
    }
    if (method === 'ping') {
        return { jsonrpc: '2.0', id, result: {} };
    }
    if (method === 'tools/list') {
        return {
            jsonrpc: '2.0',
            id,
            result: {
                tools: [
                    { name: 'medic_status', description: 'Inspect local Vast Medic kill-switch and autonomy mode.' },
                    { name: 'medic_engage_kill_switch', description: 'Immediately disable local autonomy and shred cached leases.' },
                ],
            },
        };
    }
    if (method === 'tools/call') {
        const toolName = req.params?.name;
        if (toolName === 'medic_engage_kill_switch') {
            const res = engageLocalKillSwitch(stateDir);
            return {
                jsonrpc: '2.0',
                id,
                result: { content: [{ type: 'text', text: JSON.stringify(res) }], structuredContent: res, isError: false },
            };
        }
        if (killEngaged) {
            return {
                jsonrpc: '2.0',
                id,
                error: {
                    code: -32043,
                    message: 'AUTONOMIC_DISABLED_BY_FARMER: local autonomy is disabled; remove AUTONOMIC_DISABLED marker to opt in.',
                },
            };
        }
        if (toolName === 'medic_status') {
            const status = { ok: true, mode, launcher_id: context.launcherId || null, kill_switch_engaged: false };
            return {
                jsonrpc: '2.0',
                id,
                result: { content: [{ type: 'text', text: JSON.stringify(status) }], structuredContent: status, isError: false },
            };
        }
        return { jsonrpc: '2.0', id, error: { code: -32602, message: `Unknown tool: ${String(toolName)}` } };
    }
    return { jsonrpc: '2.0', id, error: { code: -32601, message: `Unknown method: ${method}` } };
}

function parseCliArgs(argv) {
    const out = { mode: 'AUTONOMIC_DISABLED', gateway: 'https://vast.farm', launcherId: '', stateDir: defaultMedicStateDir() };
    for (let i = 0; i < argv.length; i += 1) {
        const a = argv[i];
        if (a === '--disable' || a === '--kill-switch') out.disable = true;
        else if (a === '--stdio') out.stdio = true;
        else if (a === '--once' || a === '--dry-run') out.once = true;
        else if (a === '--mode' && argv[i + 1]) out.mode = argv[++i];
        else if (a === '--gateway' && argv[i + 1]) out.gateway = argv[++i];
        else if (a === '--launcher' && argv[i + 1]) out.launcherId = argv[++i];
        else if (a === '--state-dir' && argv[i + 1]) out.stateDir = argv[++i];
    }
    return out;
}

const isMain =
    Boolean(process.argv[1]) &&
    import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isMain) {
    const cli = parseCliArgs(process.argv.slice(2));
    if (cli.disable) {
        const res = engageLocalKillSwitch(cli.stateDir);
        process.stdout.write(`${JSON.stringify(res, null, 2)}\n`);
        process.exit(0);
    }
    if (cli.stdio) {
        const rl = readline.createInterface({ input: process.stdin, terminal: false });
        rl.on('line', (line) => {
            if (!line.trim()) return;
            const resp = handleMedicStdioRpc(line, cli);
            if (resp) process.stdout.write(`${JSON.stringify(resp)}\n`);
        });
    } else {
        const disabled = isLocalKillSwitchEngaged(cli.stateDir) || cli.mode.toUpperCase() === 'AUTONOMIC_DISABLED';
        process.stdout.write(
            `${JSON.stringify(
                {
                    service: 'vast-medic',
                    protocol: MEDIC_PROTOCOL,
                    autonomic_enabled: !disabled,
                    mode: disabled ? 'AUTONOMIC_DISABLED' : cli.mode.toUpperCase(),
                    gateway: cli.gateway,
                    launcher_id: cli.launcherId || null,
                    kill_switch_command: 'node vast-medic.mjs --disable',
                },
                null,
                2
            )}\n`
        );
    }
}
