import { useMemo, useRef, useState } from 'react';
import {
    AlertTriangle,
    CheckCircle2,
    GitBranch,
    Globe,
    Radio,
    Send,
    Shield,
    Unlock,
    Wallet,
} from 'lucide-react';
import CopyButton from '../Components/modern/CopyButton';
import ModalDialog from '../Components/modern/ModalDialog';
import ResponsiveTable from '../Components/modern/ResponsiveTable';
import {
    L1_RPC_MODES,
    attachWalletConnectFeeCompanion,
    estimateBundleFeeMojos,
    fetchLiveChainState,
    inspectBagChainState,
    pushSpendBundleLive,
    resolveL1RpcConfig,
} from '../lib/coinsetRpc';
import {
    CHIA_CONSENSUS_CONSTANTS,
    buildFrontierUnwindPlanClient,
    formatMojosToXch,
    secureTheBagClient,
    serializeSpendBundleJson,
    validateExternalEndpointClient,
} from '../lib/vastCore';

function formatExactMojosDisplay(mojosValue) {
    const clean = String(mojosValue ?? '0').trim();
    return clean.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export default function BagExplorerView({
    bags = [],
    l1RpcSession,
    onChangeL1RpcSession,
    announceFieldError,
    currentTheme = { borderMuted: 'border-green-500/25' },
}) {
    const [selectedBagId, setSelectedBagId] = useState(bags[0]?.bag_id || 'bag-epoch-101');
    const [activeUnwind, setActiveUnwind] = useState(null);
    const [unwindError, setUnwindError] = useState('');

    // Session-scoped opt-in L1 RPC state (defaults strictly to air-gapped `OFFLINE_CAPSULE`)
    const [internalSession, setInternalSession] = useState({
        mode: 'OFFLINE_CAPSULE',
        customUrl: '',
        privacyAccepted: false,
        chainState: null,
    });
    const session = l1RpcSession || internalSession;
    const updateSession = (updater) => {
        if (onChangeL1RpcSession) {
            onChangeL1RpcSession((prev) => (typeof updater === 'function' ? updater(prev) : updater));
        } else {
            setInternalSession((prev) => (typeof updater === 'function' ? updater(prev) : updater));
        }
    };

    const [pendingOptInMode, setPendingOptInMode] = useState(null);
    const [customUrlDraft, setCustomUrlDraft] = useState(session.customUrl || '');
    const [customUrlTouched, setCustomUrlTouched] = useState(false);

    const [l1Inspection, setL1Inspection] = useState(null);
    const [l1Loading, setL1Loading] = useState(false);

    // Optional WalletConnect (`CHIP-0002`) companion fee & live `push_tx` broadcast state
    const [attachFeeEnabled, setAttachFeeEnabled] = useState(false);
    const [feeMojosInput, setFeeMojosInput] = useState('0');
    const [broadcastConfirmedCheck, setBroadcastConfirmedCheck] = useState(false);
    const [broadcastLoading, setBroadcastLoading] = useState(false);
    const [broadcastResult, setBroadcastResult] = useState(null);

    const announcedCustomErrRef = useRef('');

    const customEndpointCheck = useMemo(() => {
        if (session.mode !== 'CUSTOM_HTTPS_NODE') return { valid: true, error: null };
        return validateExternalEndpointClient(customUrlDraft, {
            allowDig: false,
            allowLocalhostHttp: false,
        });
    }, [session.mode, customUrlDraft]);

    const customUrlInvalidVisible =
        session.mode === 'CUSTOM_HTTPS_NODE' && customUrlTouched && !customEndpointCheck.valid;

    const rpcConfig = useMemo(
        () => resolveL1RpcConfig(session.mode, session.customUrl || customUrlDraft),
        [session.mode, session.customUrl, customUrlDraft]
    );

    const currentBagSummary = useMemo(
        () => bags.find((b) => b.bag_id === selectedBagId) || bags[0] || null,
        [bags, selectedBagId]
    );

    const clientVerifiedTree = useMemo(() => {
        if (!currentBagSummary?.targets?.length) return null;
        try {
            return secureTheBagClient(currentBagSummary.targets, currentBagSummary.leaf_width || 2);
        } catch {
            return null;
        }
    }, [currentBagSummary]);

    const rootMatchesServer = useMemo(() => {
        if (!clientVerifiedTree || !currentBagSummary) return false;
        const cleanServer = String(currentBagSummary.root_puzzle_hash || '').replace(/^0x/i, '').toLowerCase();
        return cleanServer === clientVerifiedTree.root_puzzle_hash.toLowerCase();
    }, [clientVerifiedTree, currentBagSummary]);

    const handleSelectRpcMode = (nextMode) => {
        setUnwindError('');
        if (nextMode === 'OFFLINE_CAPSULE') {
            setL1Inspection(null);
            updateSession((prev) => ({ ...prev, mode: 'OFFLINE_CAPSULE', chainState: null }));
            return;
        }
        if (!session.privacyAccepted) {
            setPendingOptInMode(nextMode);
            return;
        }
        updateSession((prev) => ({ ...prev, mode: nextMode }));
    };

    const applyPrivacyDecision = (action) => {
        const chosenMode = pendingOptInMode;
        if (!chosenMode) return;
        setPendingOptInMode(null);
        if (action === 'confirm') {
            updateSession((prev) => ({
                ...prev,
                mode: chosenMode,
                privacyAccepted: true,
            }));
        }
    };

    const handleCustomUrlBlur = () => {
        setCustomUrlTouched(true);
        const check = validateExternalEndpointClient(customUrlDraft);
        if (!check.valid && check.error && announcedCustomErrRef.current !== check.error) {
            announcedCustomErrRef.current = check.error;
            announceFieldError?.(`Custom L1 RPC URL error: ${check.error}`);
        } else if (check.valid) {
            announcedCustomErrRef.current = '';
            updateSession((prev) => ({ ...prev, customUrl: check.url }));
        }
    };

    const runLiveBagInspection = async (leafPuzzleHash) => {
        if (!rpcConfig.enabled || !rpcConfig.rpcUrl || !clientVerifiedTree || !currentBagSummary) {
            return null;
        }
        setL1Loading(true);
        setUnwindError('');
        try {
            const chainState = await fetchLiveChainState(rpcConfig.rpcUrl);
            updateSession((prev) => ({ ...prev, chainState }));
            const inspection = await inspectBagChainState({
                rpcUrl: rpcConfig.rpcUrl,
                bag: clientVerifiedTree,
                summary: currentBagSummary,
                targetPuzzleHash: leafPuzzleHash,
                peakHeight: chainState.height,
            });
            setL1Inspection(inspection);
            return inspection;
        } catch (err) {
            setUnwindError(`Live L1 RPC query failed: ${err.message || 'Unreachable endpoint'}`);
            return null;
        } finally {
            setL1Loading(false);
        }
    };

    const handleUnwindLeaf = async (leafPuzzleHash) => {
        setUnwindError('');
        setBroadcastResult(null);
        setBroadcastConfirmedCheck(false);
        setAttachFeeEnabled(false);
        setFeeMojosInput('0');
        try {
            if (!clientVerifiedTree || !currentBagSummary) return;

            if (rpcConfig.enabled && rpcConfig.rpcUrl) {
                const inspection = await runLiveBagInspection(leafPuzzleHash);
                if (inspection?.unwindPlan) {
                    setActiveUnwind(inspection.unwindPlan);
                    return;
                }
            }

            const plan = buildFrontierUnwindPlanClient(
                clientVerifiedTree,
                currentBagSummary.genesis_parent_coin_info,
                leafPuzzleHash,
                []
            );
            setL1Inspection(null);
            setActiveUnwind(plan);
        } catch (err) {
            setUnwindError(err.message || 'Failed to build unwind SpendBundle');
        }
    };

    const handleEstimateFee = async () => {
        if (!rpcConfig.enabled || !rpcConfig.rpcUrl || !activeUnwind) return;
        try {
            const est = await estimateBundleFeeMojos({
                rpcUrl: rpcConfig.rpcUrl,
                clvmCost: activeUnwind.estimated_clvm_cost || 2_500_000,
                targetTimeSecs: 60,
            });
            setFeeMojosInput(est.feeMojos);
        } catch (err) {
            setBroadcastResult({
                accepted: false,
                status: 'FEE_ESTIMATE_ERROR',
                error: err.message || 'Failed to estimate congestion fee',
            });
        }
    };

    const handleBroadcastLive = async () => {
        if (!rpcConfig.enabled || !rpcConfig.rpcUrl || !activeUnwind || !broadcastConfirmedCheck) return;
        setBroadcastLoading(true);
        setBroadcastResult(null);
        try {
            let bundleToPush = activeUnwind.spend_bundle;
            if (attachFeeEnabled && BigInt(String(feeMojosInput || '0')) > 0n) {
                const attached = await attachWalletConnectFeeCompanion({
                    unwindPlan: activeUnwind,
                    feeMojos: feeMojosInput,
                });
                bundleToPush = attached.spendBundle;
            }
            const res = await pushSpendBundleLive({
                rpcUrl: rpcConfig.rpcUrl,
                spendBundle: bundleToPush,
            });
            setBroadcastResult(res);
        } catch (err) {
            setBroadcastResult({
                accepted: false,
                status: 'REJECTED',
                error: err.message || 'Live push_tx failed',
            });
        } finally {
            setBroadcastLoading(false);
        }
    };

    const leafColumns = [
        {
            key: 'farmer',
            header: 'Farmer Launcher',
            render: (leaf) => (
                <span className="text-gray-300">
                    {leaf.launcher_id ? `${leaf.launcher_id.slice(0, 12)}…${leaf.launcher_id.slice(-6)}` : 'pool_leaf'}
                </span>
            ),
        },
        {
            key: 'puzzle_hash',
            header: 'Leaf Puzzle Hash (CREATE_COIN 51)',
            render: (leaf) => (
                <span className="text-cyan-300">
                    0x{leaf.puzzle_hash.slice(0, 14)}…{leaf.puzzle_hash.slice(-8)}
                </span>
            ),
        },
        {
            key: 'parent',
            header: 'Parent Bag Node',
            render: (leaf) => {
                const p = clientVerifiedTree?.parent_map?.[leaf.puzzle_hash] || '';
                return <span className="text-gray-400">{p ? `0x${p.slice(0, 12)}…` : 'root'}</span>;
            },
        },
        {
            key: 'amount',
            header: 'Amount (XCH / Mojos)',
            render: (leaf) => {
                const exactMojos = leaf.amount_mojos_str ?? String(leaf.amount);
                return (
                    <div>
                        <span className="font-bold text-green-400">
                            {formatMojosToXch(exactMojos, 6)} XCH
                        </span>
                        <span className="ml-2 text-[10px] text-gray-400">
                            ({formatExactMojosDisplay(exactMojos)} mojos)
                        </span>
                    </div>
                );
            },
        },
        {
            key: 'action',
            header: 'Self-Custody Unwind',
            render: (leaf) => (
                <button
                    type="button"
                    onClick={() => handleUnwindLeaf(leaf.puzzle_hash)}
                    disabled={l1Loading}
                    className="inline-flex items-center gap-1.5 rounded-sm border border-green-500/40 bg-green-500/15 px-3 py-1.5 font-mono text-[11px] font-bold uppercase text-green-300 hover:bg-green-500/30"
                >
                    <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{rpcConfig.enabled ? 'Verify L1 & Unwind' : 'Unwind SpendBundle'}</span>
                </button>
            ),
        },
    ];

    const rawBundleJson = useMemo(
        () => (activeUnwind ? serializeSpendBundleJson(activeUnwind.spend_bundle, true) : ''),
        [activeUnwind]
    );

    const pushTxCli = useMemo(
        () =>
            activeUnwind
                ? `chia rpc full_node push_tx '${serializeSpendBundleJson({ spend_bundle: activeUnwind.spend_bundle }, false)}'`
                : '',
        [activeUnwind]
    );

    return (
        <div className="space-y-6">
            <div className={`border ${currentTheme.borderMuted} bg-black/60 p-6 rounded-sm space-y-5`}>
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-4">
                    <div>
                        <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-green-400">
                            <GitBranch className="w-4 h-4" aria-hidden="true" />
                            <span>CLVM_SECURE_THE_BAG // ZERO_TRUST_PAYOUT_UNWINDER</span>
                        </div>
                        <h2 className="mt-1 text-2xl font-black text-white">
                            Permissionless CLVM Coin-Tree Payout Explorer
                        </h2>
                        <p className="mt-1 max-w-3xl font-mono text-xs text-gray-400">
                            Every Vast.Farm payout epoch commits to an immutable n-ary CLVM `(1 . conditions)` Merkle coin-tree on Chia.
                            Generate a signature-free (`G2_INFINITY`) `SpendBundle` offline, or opt in to live Chia L1 RPC (`Coinset`) to prune already-spent ancestor hops and broadcast directly.
                        </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                        {bags.map((b) => (
                            <button
                                key={b.bag_id}
                                type="button"
                                onClick={() => {
                                    setSelectedBagId(b.bag_id);
                                    setL1Inspection(null);
                                }}
                                className={`rounded-sm border px-3 py-1.5 font-mono text-xs uppercase ${
                                    b.bag_id === currentBagSummary?.bag_id
                                        ? 'border-green-400 bg-green-500/20 text-green-300 font-bold'
                                        : 'border-white/15 bg-black/40 text-gray-400 hover:border-white/40'
                                }`}
                            >
                                {b.bag_id} (#{b.block_height})
                            </button>
                        ))}
                    </div>
                </div>

                {/* Opt-In Per-Session Chia Layer-1 RPC Mode Bar */}
                <div className="rounded-sm border border-cyan-500/30 bg-cyan-500/[0.04] p-4 font-mono text-xs space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                            <Radio className="w-4 h-4 text-cyan-300" aria-hidden="true" />
                            <span className="font-bold uppercase text-cyan-300">
                                Chia Layer-1 RPC Mode (Opt-In Per Session):
                            </span>
                            <span className="rounded border border-white/15 bg-black/60 px-2 py-0.5 text-[10px] text-gray-300">
                                {rpcConfig.enabled ? `LIVE: ${rpcConfig.rpcUrl}` : 'AIR-GAPPED DEFAULT'}
                            </span>
                        </div>

                        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Chia Layer-1 RPC mode">
                            {Object.values(L1_RPC_MODES).map((m) => (
                                <button
                                    key={m.id}
                                    type="button"
                                    aria-pressed={session.mode === m.id}
                                    onClick={() => handleSelectRpcMode(m.id)}
                                    className={`rounded-sm border px-2.5 py-1 text-[11px] ${
                                        session.mode === m.id
                                            ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200 font-bold'
                                            : 'border-white/15 bg-black/60 text-gray-400 hover:border-white/40'
                                    }`}
                                >
                                    {m.id === 'OFFLINE_CAPSULE'
                                        ? 'Offline Capsule'
                                        : m.id === 'COINSET_TESTNET11'
                                          ? 'Coinset Testnet11'
                                          : m.id === 'COINSET_MAINNET'
                                            ? 'Coinset Mainnet'
                                            : 'Custom HTTPS Node'}
                                </button>
                            ))}
                        </div>
                    </div>

                    {session.mode === 'CUSTOM_HTTPS_NODE' && (
                        <div>
                            <label htmlFor="bag-custom-rpc-url" className="block text-[11px] uppercase text-gray-300">
                                Custom HTTPS Chia Full-Node RPC Endpoint
                            </label>
                            <span id="bag-custom-rpc-hint" className="vast-field-hint">
                                Format: https://your-chia-node.example.com (public HTTPS only; private/loopback IPs blocked)
                            </span>
                            <div className="flex flex-wrap gap-2">
                                <input
                                    id="bag-custom-rpc-url"
                                    type="url"
                                    value={customUrlDraft}
                                    onChange={(e) => setCustomUrlDraft(e.target.value)}
                                    onBlur={handleCustomUrlBlur}
                                    aria-invalid={customUrlInvalidVisible ? 'true' : 'false'}
                                    aria-describedby={
                                        customUrlInvalidVisible
                                            ? 'bag-custom-rpc-hint bag-custom-rpc-error'
                                            : 'bag-custom-rpc-hint'
                                    }
                                    data-error="bag-custom-rpc-error"
                                    placeholder="https://testnet11.api.coinset.org"
                                    className={`flex-1 rounded-sm border border-white/20 bg-black px-3 py-2 text-xs text-white ${
                                        customUrlInvalidVisible ? 'user-invalid-fallback' : ''
                                    }`}
                                />
                                <button
                                    type="button"
                                    onClick={handleCustomUrlBlur}
                                    className="rounded-sm border border-cyan-500/40 bg-cyan-500/15 px-3.5 py-2 text-[11px] font-bold uppercase text-cyan-200 hover:bg-cyan-500/30"
                                >
                                    Apply Node
                                </button>
                            </div>
                            {customUrlInvalidVisible && (
                                <p id="bag-custom-rpc-error" className="vast-field-error" style={{ display: 'block' }}>
                                    <span role="img" aria-label="Error">❌</span> {customEndpointCheck.error}
                                </p>
                            )}
                        </div>
                    )}

                    {session.chainState && (
                        <div className="flex flex-wrap items-center gap-4 text-[11px] text-cyan-200 border-t border-cyan-500/20 pt-2">
                            <span>
                                L1 Peak: <strong>#{session.chainState.height.toLocaleString()}</strong> ({session.chainState.network})
                            </span>
                            <span>Mempool Items: {session.chainState.mempoolSize}</span>
                            <span>Synced: {session.chainState.synced ? 'YES' : 'SYNCING'}</span>
                        </div>
                    )}
                </div>

                {currentBagSummary && clientVerifiedTree && (
                    <div className="space-y-5">
                        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
                            <div className="rounded-sm border border-white/10 bg-white/[0.02] p-4">
                                <div className="font-mono text-[10px] uppercase text-gray-400">CLVM Root Puzzle Hash</div>
                                <div className="mt-1 truncate font-mono text-xs font-bold text-green-300">
                                    0x{clientVerifiedTree.root_puzzle_hash}
                                </div>
                                <div className="mt-2">
                                    <CopyButton
                                        text={`0x${clientVerifiedTree.root_puzzle_hash}`}
                                        label="Copy Root Hash"
                                        ariaLabel="Copy Secure-The-Bag root puzzle hash"
                                    />
                                </div>
                            </div>

                            <div className="rounded-sm border border-white/10 bg-white/[0.02] p-4">
                                <div className="font-mono text-[10px] uppercase text-gray-400">On-Chain Root Coin ID</div>
                                <div className="mt-1 truncate font-mono text-xs font-bold text-cyan-300">
                                    {currentBagSummary.root_coin_id}
                                </div>
                                <div className="mt-2 font-mono text-[11px] text-gray-500">
                                    Width: {currentBagSummary.leaf_width}-ary · {clientVerifiedTree.node_count} internal nodes
                                </div>
                            </div>

                            <div className="rounded-sm border border-white/10 bg-white/[0.02] p-4">
                                <div className="font-mono text-[10px] uppercase text-gray-400">Total Locked Value</div>
                                <div className="mt-1 font-mono text-lg font-black text-white">
                                    {formatMojosToXch(
                                        clientVerifiedTree.total_amount_mojos_str ?? clientVerifiedTree.total_amount_mojos,
                                        4
                                    )}{' '}
                                    XCH
                                </div>
                                <div className="font-mono text-[11px] text-gray-500">
                                    {clientVerifiedTree.leaf_count} aggregated farmer leaves
                                </div>
                            </div>

                            <div className="rounded-sm border border-green-500/30 bg-green-500/10 p-4">
                                <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-green-300">
                                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>Client CLVM Verification</span>
                                </div>
                                <div className="mt-1 font-mono text-sm font-black text-green-400">
                                    {rootMatchesServer ? 'SHA256_TREEHASH_VERIFIED' : 'RECOMPUTED_LOCAL'}
                                </div>
                                <div className="mt-1 font-mono text-[11px] text-green-200/80">
                                    100% Exact BigInt Mojo Conservation
                                </div>
                            </div>
                        </div>

                        {unwindError && (
                            <div className="rounded border border-red-500/40 bg-red-500/10 p-3 font-mono text-xs text-red-300">
                                {unwindError}
                            </div>
                        )}

                        <ResponsiveTable
                            caption={`Secure-The-Bag ${currentBagSummary.bag_id} leaf payout commitments`}
                            columns={leafColumns}
                            rows={clientVerifiedTree.aggregated_leaves}
                            getRowKey={(r) => r.puzzle_hash}
                        />
                    </div>
                )}
            </div>

            {/* Opt-In Privacy Notice Confirmation Dialog (`modern-web-guidance` `dialog`) */}
            <ModalDialog
                open={Boolean(pendingOptInMode)}
                onClose={(action) => applyPrivacyDecision(action || 'cancel')}
                title="Enable Live Chia Layer-1 RPC Queries?"
                subtitle="Session-Only Privacy & IP Metadata Notice"
            >
                <div className="space-y-4 font-mono text-xs">
                    <div className="rounded border border-amber-500/35 bg-amber-500/10 p-3.5 text-amber-200 space-y-2">
                        <div className="inline-flex items-center gap-2 font-bold uppercase">
                            <Shield className="w-4 h-4" aria-hidden="true" />
                            <span>Air-Gapped Capsule Privacy Boundary</span>
                        </div>
                        <p className="text-gray-200 leading-relaxed">
                            By default, the `/dApp/` capsule makes zero external network requests. Enabling{' '}
                            <strong className="text-cyan-300">{pendingOptInMode}</strong> allows your browser to query
                            Chia coin records, confirmation depths, and `push_tx` directly over HTTPS, which shares your
                            IP address and queried puzzle hashes with that RPC host for this browser tab session only.
                        </p>
                    </div>

                    <form
                        method="dialog"
                        onSubmit={(e) => {
                            const submitterVal = e.nativeEvent?.submitter?.value || 'cancel';
                            applyPrivacyDecision(submitterVal);
                        }}
                        className="flex flex-wrap justify-end gap-3 pt-2"
                    >
                        <button
                            type="submit"
                            value="cancel"
                            autoFocus
                            onClick={() => applyPrivacyDecision('cancel')}
                            className="rounded-sm border border-white/25 bg-white/10 px-4 py-2 font-bold uppercase text-gray-200 hover:border-white/60"
                        >
                            Keep Air-Gapped (Cancel)
                        </button>
                        <button
                            type="submit"
                            value="confirm"
                            onClick={() => applyPrivacyDecision('confirm')}
                            className="inline-flex items-center gap-1.5 rounded-sm bg-cyan-400 px-4 py-2 font-bold uppercase text-black hover:bg-cyan-300"
                        >
                            <Globe className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Enable Live L1 RPC</span>
                        </button>
                    </form>
                </div>
            </ModalDialog>

            {/* SpendBundle Unwind & Human-Confirmed Live `push_tx` Modal */}
            <ModalDialog
                open={Boolean(activeUnwind)}
                onClose={() => setActiveUnwind(null)}
                title="Permissionless Self-Unwind Chia SpendBundle"
                subtitle={
                    activeUnwind
                        ? `${activeUnwind.hops} Active CoinSpends (${activeUnwind.pruned_spent_hops || 0} Pruned) · Est. Cost: ${(activeUnwind.estimated_clvm_cost || 0).toLocaleString()} / ${CHIA_CONSENSUS_CONSTANTS.MAX_TX_BLOCK_COST_CLVM.toLocaleString()}`
                        : ''
                }
            >
                {activeUnwind && (
                    <div className="space-y-4 font-mono text-xs">
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div className="rounded border border-white/10 bg-white/[0.03] p-3">
                                <div className="text-[10px] uppercase text-gray-400">Target Farmer Leaf Coin ID</div>
                                <div className="mt-1 break-all text-green-300">{activeUnwind.final_leaf_coin_id}</div>
                            </div>
                            <div className="rounded border border-white/10 bg-white/[0.03] p-3">
                                <div className="text-[10px] uppercase text-gray-400">Unwound Payout Amount</div>
                                <div className="mt-1 text-base font-bold text-white">
                                    {formatMojosToXch(
                                        activeUnwind.target_amount_mojos_str ?? activeUnwind.target_amount_mojos,
                                        6
                                    )}{' '}
                                    XCH
                                    <span className="ml-2 text-[11px] text-gray-400">
                                        (
                                        {formatExactMojosDisplay(
                                            activeUnwind.target_amount_mojos_str ?? activeUnwind.target_amount_mojos
                                        )}{' '}
                                        mojos)
                                    </span>
                                </div>
                            </div>
                        </div>

                        {l1Inspection && (
                            <div className="rounded border border-cyan-500/35 bg-cyan-500/10 p-3 space-y-1.5 text-[11px]">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="font-bold uppercase text-cyan-300">
                                        Live Chia L1 Frontier Inspection
                                    </span>
                                    <span className="rounded border border-cyan-400/50 bg-black/60 px-2 py-0.5 font-bold text-cyan-200">
                                        {l1Inspection.confirmationTier} ({l1Inspection.confirmations} blocks)
                                    </span>
                                </div>
                                <div className="text-gray-200">
                                    Pruned Spent Ancestors: <strong>{activeUnwind.pruned_spent_hops || 0}</strong> ·
                                    Remaining Unspent Hops: <strong>{activeUnwind.hops}</strong> ·
                                    Leaf On-Chain:{' '}
                                    <strong>
                                        {l1Inspection.leafAlreadySpentOnChain
                                            ? 'CLAIMED & SPENT'
                                            : l1Inspection.leafExistsOnChain || activeUnwind.leaf_already_created
                                              ? 'ALREADY UNWOUND ON L1'
                                              : 'READY TO UNWIND'}
                                    </strong>
                                </div>
                                {l1Inspection.mempoolPendingCoinIds?.length > 0 && (
                                    <div className="text-amber-300">
                                        Mempool Notice: {l1Inspection.mempoolPendingCoinIds.length} frontier spend(s) already pending in mempool.
                                    </div>
                                )}
                            </div>
                        )}

                        {rpcConfig.enabled && !activeUnwind.leaf_already_created && (
                            <div className="rounded border border-green-500/35 bg-green-500/[0.07] p-3.5 space-y-3">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="font-bold uppercase text-green-300">
                                        Human-Confirmed Live L1 Broadcast (`push_tx`)
                                    </span>
                                    <span className="text-[10px] text-gray-400">
                                        Anchor ID: {String(activeUnwind.announcement_anchor_id || '').slice(0, 18)}…
                                    </span>
                                </div>

                                <div className="flex flex-wrap items-center gap-3">
                                    <label className="inline-flex items-center gap-2 text-gray-200">
                                        <input
                                            type="checkbox"
                                            checked={attachFeeEnabled}
                                            onChange={(e) => setAttachFeeEnabled(e.target.checked)}
                                        />
                                        <span>Attach WalletConnect (`CHIP-0002`) companion congestion fee</span>
                                    </label>
                                    {attachFeeEnabled && (
                                        <div className="flex items-center gap-2">
                                            <input
                                                type="text"
                                                inputMode="numeric"
                                                aria-label="Companion fee in mojos"
                                                value={feeMojosInput}
                                                onChange={(e) => setFeeMojosInput(e.target.value.replace(/[^\d]/g, ''))}
                                                className="w-28 rounded border border-white/25 bg-black px-2 py-1 text-xs text-white"
                                            />
                                            <button
                                                type="button"
                                                onClick={handleEstimateFee}
                                                className="inline-flex items-center gap-1 rounded border border-cyan-400/50 bg-cyan-500/15 px-2.5 py-1 text-[10px] font-bold uppercase text-cyan-200"
                                            >
                                                <Wallet className="w-3 h-3" aria-hidden="true" />
                                                <span>Estimate Fee</span>
                                            </button>
                                        </div>
                                    )}
                                </div>

                                <label className="flex items-start gap-2 text-[11px] text-gray-200">
                                    <input
                                        type="checkbox"
                                        checked={broadcastConfirmedCheck}
                                        onChange={(e) => setBroadcastConfirmedCheck(e.target.checked)}
                                        className="mt-0.5"
                                    />
                                    <span>
                                        I have verified target puzzle hash <code>{activeUnwind.target_puzzle_hash}</code>,
                                        exact amount{' '}
                                        <strong>
                                            {formatExactMojosDisplay(
                                                activeUnwind.target_amount_mojos_str ?? activeUnwind.target_amount_mojos
                                            )}{' '}
                                            mojos
                                        </strong>
                                        , and endpoint <code>{rpcConfig.rpcUrl}</code>.
                                    </span>
                                </label>

                                <div className="flex flex-wrap items-center gap-3">
                                    <button
                                        type="button"
                                        disabled={!broadcastConfirmedCheck || broadcastLoading}
                                        onClick={handleBroadcastLive}
                                        className="inline-flex items-center gap-1.5 rounded-sm bg-green-500 px-4 py-2 font-bold uppercase text-black hover:bg-green-400 disabled:opacity-50"
                                    >
                                        <Send className="w-3.5 h-3.5" aria-hidden="true" />
                                        <span>
                                            {broadcastLoading ? 'Broadcasting to L1…' : 'Broadcast SpendBundle to L1'}
                                        </span>
                                    </button>
                                </div>

                                {broadcastResult && (
                                    <div
                                        role="status"
                                        className={`rounded border p-2.5 text-[11px] ${
                                            broadcastResult.accepted
                                                ? 'border-green-400/50 bg-green-500/15 text-green-200'
                                                : 'border-red-500/50 bg-red-500/15 text-red-200'
                                        }`}
                                    >
                                        {broadcastResult.accepted ? (
                                            <span>
                                                push_tx {broadcastResult.status}
                                                {broadcastResult.pending
                                                    ? ' — Staged in mempool queue awaiting inclusion.'
                                                    : ' — Included in Chia mempool!'}
                                            </span>
                                        ) : (
                                            <span className="inline-flex items-center gap-1.5">
                                                <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                                                <span>push_tx {broadcastResult.status}: {broadcastResult.error}</span>
                                            </span>
                                        )}
                                    </div>
                                )}
                            </div>
                        )}

                        <div>
                            <div className="mb-1.5 flex items-center justify-between">
                                <span className="uppercase text-cyan-300">Broadcast Directly to Any Chia Full Node:</span>
                                <CopyButton
                                    targetId="bag-pushtx-cli"
                                    text={pushTxCli}
                                    label="Copy push_tx CLI"
                                    ariaLabel="Copy chia rpc full_node push_tx command"
                                />
                            </div>
                            <pre
                                id="bag-pushtx-cli"
                                className="max-h-28 overflow-auto rounded border border-white/10 bg-black p-3 text-[11px] text-cyan-200"
                            >
                                {pushTxCli}
                            </pre>
                        </div>

                        <div>
                            <div className="mb-1.5 flex items-center justify-between">
                                <span className="uppercase text-green-400">Raw Chia SpendBundle JSON (Exact uint64 Mojos):</span>
                                <CopyButton
                                    targetId="bag-spendbundle-json"
                                    text={rawBundleJson}
                                    label="Copy SpendBundle JSON"
                                    ariaLabel="Copy raw Chia SpendBundle JSON"
                                />
                            </div>
                            <pre
                                id="bag-spendbundle-json"
                                className="max-h-64 overflow-auto rounded border border-white/10 bg-black p-3 text-[11px] text-green-200"
                            >
                                {rawBundleJson}
                            </pre>
                        </div>
                    </div>
                )}
            </ModalDialog>
        </div>
    );
}
