/**
 * `coinsetRpc.js` — Opt-In Chia Layer-1 Public RPC (`Coinset` / Custom HTTPS Node)
 * & WalletConnect (`CHIP-0002`) Companion Fee Bridge for the Serverless `/dApp/` Capsule.
 *
 * Architectural & Privacy Guarantees (`chia-for-agents` v3.3.0):
 * 1. Strictly Opt-In Per Session: Defaults to `OFFLINE_CAPSULE` with zero outbound network calls.
 * 2. SSRF & Origin Hardening: Every custom RPC endpoint is validated via
 *    `validateExternalEndpointClient` + `isTrustedSameOriginClient` (`validate-origins`).
 * 3. Chia Full-Node Wire Fidelity:
 *    - Checks `spent_block_index > 0` (never removed `coin_record.spent` boolean).
 *    - Treats `push_tx` `status === "PENDING"` as mempool-staged (not rejected).
 *    - Extracts two-level `structured_error.data.error` / `structuredError.data.error`.
 *    - Serializes `SpendBundle` `coin.amount` with exact unquoted `uint64` digits (`BigInt`)
 *      via `serializeSpendBundleJson` so payouts > `Number.MAX_SAFE_INTEGER` never round.
 */

import {
    CHIA_CONSENSUS_CONSTANTS,
    G2_INFINITY_SIGNATURE,
    bytesToHex,
    hexToBytes,
    buildFrontierUnwindPlanClient,
    isTrustedSameOriginClient,
    serializeSpendBundleJson,
    validateExternalEndpointClient,
} from './vastCore';

export const L1_RPC_MODES = Object.freeze({
    OFFLINE_CAPSULE: {
        id: 'OFFLINE_CAPSULE',
        label: 'Offline Capsule (Default — Zero External RPC)',
        url: null,
        network: 'testnet11',
    },
    COINSET_TESTNET11: {
        id: 'COINSET_TESTNET11',
        label: 'Coinset Public L1 RPC (Testnet11)',
        url: 'https://testnet11.api.coinset.org',
        network: 'testnet11',
    },
    COINSET_MAINNET: {
        id: 'COINSET_MAINNET',
        label: 'Coinset Public L1 RPC (Mainnet)',
        url: 'https://api.coinset.org',
        network: 'mainnet',
    },
    CUSTOM_HTTPS_NODE: {
        id: 'CUSTOM_HTTPS_NODE',
        label: 'Custom HTTPS Chia Full-Node RPC',
        url: null,
        network: 'testnet11',
    },
});

export function classifyConfirmationDepthClient(confirmations = 0) {
    const c = Math.max(0, Math.floor(Number(confirmations || 0)));
    if (c === 0) return 'UNCONFIRMED';
    if (c < CHIA_CONSENSUS_CONSTANTS.STANDARD_CONFIRMATION_BLOCKS) return 'UNBURIED';
    if (c < CHIA_CONSENSUS_CONSTANTS.HIGH_CONFIDENCE_1H_BLOCKS) return 'STANDARD_CONFIDENCE';
    return 'HIGH_CONFIDENCE_1H';
}

export function resolveL1RpcConfig(mode = 'OFFLINE_CAPSULE', customUrl = '') {
    if (!mode || mode === 'OFFLINE_CAPSULE') {
        return {
            enabled: false,
            mode: 'OFFLINE_CAPSULE',
            rpcUrl: null,
            network: 'testnet11',
            error: null,
        };
    }

    if (mode === 'COINSET_TESTNET11' || mode === 'COINSET_MAINNET') {
        const preset = L1_RPC_MODES[mode];
        const okOrigin = isTrustedSameOriginClient(preset.url, preset.url);
        return {
            enabled: okOrigin,
            mode,
            rpcUrl: preset.url,
            network: preset.network,
            error: okOrigin ? null : 'Preset RPC origin check failed.',
        };
    }

    if (mode === 'CUSTOM_HTTPS_NODE') {
        const check = validateExternalEndpointClient(customUrl, {
            allowDig: false,
            allowLocalhostHttp: false,
        });
        if (!check.valid) {
            return {
                enabled: false,
                mode: 'CUSTOM_HTTPS_NODE',
                rpcUrl: null,
                network: 'testnet11',
                error: check.error,
            };
        }
        if (!isTrustedSameOriginClient(check.url, check.normalizedOrigin)) {
            return {
                enabled: false,
                mode: 'CUSTOM_HTTPS_NODE',
                rpcUrl: null,
                network: 'testnet11',
                error: 'Custom RPC endpoint failed strict same-origin verification.',
            };
        }
        const inferredNetwork = String(check.url).toLowerCase().includes('testnet') ? 'testnet11' : 'mainnet';
        return {
            enabled: true,
            mode: 'CUSTOM_HTTPS_NODE',
            rpcUrl: check.url,
            network: inferredNetwork,
            error: null,
        };
    }

    return {
        enabled: false,
        mode: 'OFFLINE_CAPSULE',
        rpcUrl: null,
        network: 'testnet11',
        error: `Unknown L1 RPC mode '${mode}'.`,
    };
}

function extractChiaRpcError(data) {
    const structured =
        data?.structured_error?.data?.error ||
        data?.structuredError?.data?.error ||
        data?.structured_error?.error ||
        data?.structuredError?.error;
    if (structured) return String(structured);
    if (data?.error) return String(data.error);
    return 'Chia Full-Node RPC returned success=false';
}

export async function callCoinsetRpc(rpcUrl, method, bodyJsonOrObject = {}, fetchImpl = globalThis.fetch) {
    const endpointCheck = validateExternalEndpointClient(rpcUrl, {
        allowDig: false,
        allowLocalhostHttp: false,
    });
    if (!endpointCheck.valid) {
        throw new Error(`Blocked RPC endpoint: ${endpointCheck.error}`);
    }
    if (typeof fetchImpl !== 'function') {
        throw new Error('Fetch API is unavailable in this environment.');
    }

    const cleanMethod = String(method || '').replace(/^\/+/, '');
    const targetUrl = `${endpointCheck.url}/${cleanMethod}`;
    if (!isTrustedSameOriginClient(targetUrl, endpointCheck.normalizedOrigin)) {
        throw new Error('RPC method path escaped trusted endpoint origin.');
    }

    const rawBody =
        typeof bodyJsonOrObject === 'string'
            ? bodyJsonOrObject
            : JSON.stringify(bodyJsonOrObject ?? {});

    const res = await fetchImpl(targetUrl, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
        },
        body: rawBody,
    });

    const data = await res.json().catch(() => null);
    if (!res.ok) {
        throw new Error(extractChiaRpcError(data) || `HTTP ${res.status} calling ${cleanMethod}`);
    }
    return data || {};
}

export async function fetchLiveChainState(rpcUrl, fetchImpl = globalThis.fetch) {
    const data = await callCoinsetRpc(rpcUrl, 'get_blockchain_state', {}, fetchImpl);
    if (data.success === false) {
        throw new Error(extractChiaRpcError(data));
    }
    const state = data.blockchain_state || data;
    const peak = state.peak || {};
    const height = Number(peak.height ?? state.height ?? 0);
    const challengeHex = String(
        peak.challenge_block_info_hash || state.genesis_challenge || ''
    ).replace(/^0x/i, '').toLowerCase();

    let detectedNetwork = String(rpcUrl || '').toLowerCase().includes('testnet') ? 'testnet11' : 'mainnet';
    if (challengeHex === CHIA_CONSENSUS_CONSTANTS.MAINNET_GENESIS_CHALLENGE) {
        detectedNetwork = 'mainnet';
    } else if (challengeHex === CHIA_CONSENSUS_CONSTANTS.TESTNET11_GENESIS_CHALLENGE) {
        detectedNetwork = 'testnet11';
    }

    return {
        height,
        weight: String(peak.weight ?? '0'),
        difficulty: Number(state.difficulty ?? 0),
        mempoolSize: Number(state.mempool_size ?? 0),
        mempoolCost: Number(state.mempool_cost ?? 0),
        synced: Boolean(state.sync?.synced ?? true),
        network: detectedNetwork,
        rpcUrl,
        queriedAtIso: new Date().toISOString(),
    };
}

/**
 * Inspects a Secure-The-Bag Merkle tree directly against Chia L1 (`Coinset` or custom node),
 * checking `spent_block_index > 0` (never `.spent`), auto-discovering the live on-chain root
 * parent coin if confirmed, pruning already-spent ancestor hops, and checking mempool pending spends.
 */
export async function inspectBagChainState({
    rpcUrl,
    bag,
    summary = null,
    targetPuzzleHash,
    peakHeight = 0,
    fetchImpl = globalThis.fetch,
}) {
    const targetNorm = bytesToHex(hexToBytes(targetPuzzleHash)).toLowerCase();
    const rootNorm = bytesToHex(hexToBytes(bag.root_puzzle_hash)).toLowerCase();

    const ancestors = [];
    let cursor = targetNorm;
    while (bag.parent_map[cursor]) {
        const p = bag.parent_map[cursor].toLowerCase();
        ancestors.push(p);
        if (p === rootNorm) break;
        cursor = p;
    }
    ancestors.reverse();

    const queryPuzzleHashes = [...ancestors, targetNorm].map((h) => `0x${h}`);
    const recordsRes = await callCoinsetRpc(
        rpcUrl,
        'get_coin_records_by_puzzle_hashes',
        {
            puzzle_hashes: queryPuzzleHashes,
            include_spent_coins: true,
        },
        fetchImpl
    );
    if (recordsRes.success === false) {
        throw new Error(extractChiaRpcError(recordsRes));
    }

    const coinRecords = Array.isArray(recordsRes.coin_records) ? recordsRes.coin_records : [];
    const byPh = new Map();
    for (const rec of coinRecords) {
        const ph = bytesToHex(hexToBytes(rec?.coin?.puzzle_hash || '')).toLowerCase();
        if (!ph) continue;
        if (!byPh.has(ph)) byPh.set(ph, []);
        byPh.get(ph).push(rec);
    }

    const rootRecords = byPh.get(rootNorm) || [];
    const rootRecord = rootRecords[0] || null;
    const effectiveGenesisParent =
        rootRecord?.coin?.parent_coin_info ||
        summary?.genesis_parent_coin_info ||
        '0xcccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc';

    const rootConfirmedHeight = Number(rootRecord?.confirmed_block_index || 0);
    const effectivePeak = Math.max(Number(peakHeight || 0), rootConfirmedHeight);
    const confirmations =
        rootRecord && rootConfirmedHeight > 0
            ? Math.max(1, effectivePeak - rootConfirmedHeight + 1)
            : 0;
    const confirmationTier = classifyConfirmationDepthClient(confirmations);

    const spentPuzzleHashes = [];
    for (const ancPh of ancestors) {
        const recs = byPh.get(ancPh) || [];
        // Chia Full-Node wire rule: `spent_block_index > 0` indicates spent (`rec.spent` was removed)
        if (recs.some((r) => Number(r?.spent_block_index || 0) > 0)) {
            spentPuzzleHashes.push(`0x${ancPh}`);
        }
    }

    const leafRecords = byPh.get(targetNorm) || [];
    const leafExistsOnChain = leafRecords.length > 0;
    const leafAlreadySpentOnChain = leafRecords.some((r) => Number(r?.spent_block_index || 0) > 0);

    const unwindPlan = buildFrontierUnwindPlanClient(
        bag,
        effectiveGenesisParent,
        targetNorm,
        spentPuzzleHashes
    );

    const mempoolPendingCoinIds = [];
    try {
        const mempoolRes = await callCoinsetRpc(rpcUrl, 'get_all_mempool_items', {}, fetchImpl);
        const items = Object.values(mempoolRes?.mempool_items || {});
        const frontierIds = new Set(
            (unwindPlan.spend_bundle?.coin_spends || []).map((cs) =>
                bytesToHex(hexToBytes(cs.coin.puzzle_hash)).toLowerCase()
            )
        );
        for (const item of items) {
            const spends = item?.spend_bundle?.coin_spends || [];
            for (const cs of spends) {
                const ph = bytesToHex(hexToBytes(cs?.coin?.puzzle_hash || '')).toLowerCase();
                if (frontierIds.has(ph)) {
                    mempoolPendingCoinIds.push(`0x${ph}`);
                }
            }
        }
    } catch {
        // Public RPC nodes may rate-limit or disable `get_all_mempool_items`; degrade cleanly.
    }

    return {
        rootFoundOnChain: Boolean(rootRecord),
        rootConfirmedHeight,
        confirmations,
        confirmationTier,
        spentPuzzleHashes,
        leafExistsOnChain,
        leafAlreadySpentOnChain,
        mempoolPendingCoinIds,
        unwindPlan,
    };
}

/**
 * Verifies a Chia Plot-NFT or DataLayer Singleton launcher (`1`-mojo odd-amount coin) on L1.
 */
export async function verifySingletonOnChain({
    rpcUrl,
    launcherId,
    peakHeight = 0,
    fetchImpl = globalThis.fetch,
}) {
    const cleanLauncher = '0x' + bytesToHex(hexToBytes(launcherId));
    const recRes = await callCoinsetRpc(
        rpcUrl,
        'get_coin_record_by_name',
        { name: cleanLauncher },
        fetchImpl
    );
    if (recRes.success === false) {
        throw new Error(extractChiaRpcError(recRes));
    }

    const record = recRes.coin_record || null;
    if (!record) {
        return {
            found: false,
            launcherId: cleanLauncher,
            validOddSingletonAmount: false,
            eveLaunched: false,
            confirmedHeight: 0,
            confirmations: 0,
            confirmationTier: 'UNCONFIRMED',
        };
    }

    const amountNum = Number(record?.coin?.amount ?? 0);
    const spentBlockIndex = Number(record?.spent_block_index ?? 0);
    const confirmedHeight = Number(record?.confirmed_block_index ?? 0);
    const effectivePeak = Math.max(Number(peakHeight || 0), confirmedHeight);
    const confirmations = confirmedHeight > 0 ? Math.max(1, effectivePeak - confirmedHeight + 1) : 0;

    return {
        found: true,
        launcherId: cleanLauncher,
        amountMojos: amountNum,
        validOddSingletonAmount: amountNum % 2 === 1,
        eveLaunched: spentBlockIndex > 0,
        spentBlockIndex,
        confirmedHeight,
        confirmations,
        confirmationTier: classifyConfirmationDepthClient(confirmations),
    };
}

export async function estimateBundleFeeMojos({
    rpcUrl,
    clvmCost,
    targetTimeSecs = 60,
    fetchImpl = globalThis.fetch,
}) {
    const cost = Math.max(1, Math.floor(Number(clvmCost || 0)));
    const data = await callCoinsetRpc(
        rpcUrl,
        'get_fee_estimate',
        { cost, target_times: [Math.max(1, Math.floor(Number(targetTimeSecs || 60)))] },
        fetchImpl
    );
    if (data.success === false) {
        throw new Error(extractChiaRpcError(data));
    }
    const estimates = Array.isArray(data.estimates) ? data.estimates : [0];
    const estimatedMojos = BigInt(Math.max(0, Math.ceil(Number(estimates[0] || 0))));
    return {
        feeMojos: estimatedMojos.toString(),
        feeRateLastBlock: Number(data.fee_rate_last_block || 0),
        mempoolCost: Number(data.current_fee_rate || 0),
    };
}

/**
 * Attaches an optional WalletConnect / Sage / Goby (`CHIP-0002`) companion fee spend
 * bound via `ASSERT_COIN_ANNOUNCEMENT` (`0x3d`) to `unwindPlan.announcement_anchor_id`.
 * The resulting SpendBundle `coin_spends` is a strict superset of the permissionless bag unwind.
 */
export async function attachWalletConnectFeeCompanion({
    unwindPlan,
    feeMojos = '100000',
    walletProvider = null,
}) {
    const feeBig = BigInt(String(feeMojos || '0'));
    if (feeBig <= 0n) {
        return {
            attached: false,
            feeMojos: '0',
            spendBundle: unwindPlan.spend_bundle,
        };
    }

    const provider =
        walletProvider ||
        (typeof window !== 'undefined' ? window.chia || window.goby || null : null);

    if (!provider || typeof provider.request !== 'function') {
        throw new Error(
            'No CHIP-0002 Chia wallet provider (Sage / Goby) detected to sign companion fee spend.'
        );
    }

    const companionRes = await provider.request({
        method: 'chia_signSpendBundle',
        params: {
            fee_mojos: feeBig.toString(),
            assert_coin_announcement_id: unwindPlan.announcement_anchor_id,
            condition_opcode: 61, // 0x3d ASSERT_COIN_ANNOUNCEMENT
            spend_bundle: unwindPlan.spend_bundle,
        },
    });

    const extraSpends =
        companionRes?.companion_coin_spends ||
        companionRes?.spend_bundle?.coin_spends ||
        [];
    const baseKeys = new Set(
        (unwindPlan.spend_bundle?.coin_spends || []).map(
            (cs) => `${cs.coin.parent_coin_info}:${cs.coin.puzzle_hash}`
        )
    );
    const mergedSpends = [...(unwindPlan.spend_bundle?.coin_spends || [])];
    for (const cs of extraSpends) {
        const key = `${cs?.coin?.parent_coin_info}:${cs?.coin?.puzzle_hash}`;
        if (!baseKeys.has(key)) {
            mergedSpends.push(cs);
            baseKeys.add(key);
        }
    }

    return {
        attached: true,
        feeMojos: feeBig.toString(),
        announcementAnchorId: unwindPlan.announcement_anchor_id,
        spendBundle: {
            coin_spends: mergedSpends,
            aggregated_signature:
                companionRes?.aggregated_signature ||
                companionRes?.spend_bundle?.aggregated_signature ||
                G2_INFINITY_SIGNATURE,
        },
    };
}

/**
 * Broadcasts a `SpendBundle` to Chia L1 `push_tx` using exact unquoted `uint64` mojo literals,
 * treating both `SUCCESS` and `PENDING` as mempool-accepted (`chia-for-agents` Mistake #8)
 * and surfacing `structured_error.data.error` on rejection (`chia-for-agents` Mistake #14).
 */
export async function pushSpendBundleLive({
    rpcUrl,
    spendBundle,
    fetchImpl = globalThis.fetch,
}) {
    const rawBody = serializeSpendBundleJson({ spend_bundle: spendBundle }, false);
    const data = await callCoinsetRpc(rpcUrl, 'push_tx', rawBody, fetchImpl);
    const status = String(data?.status || '').toUpperCase();

    if (data?.success === true && (status === 'SUCCESS' || status === 'PENDING')) {
        return {
            accepted: true,
            status,
            pending: status === 'PENDING',
            error: null,
        };
    }

    return {
        accepted: false,
        status: status || 'REJECTED',
        pending: false,
        error: extractChiaRpcError(data),
    };
}

