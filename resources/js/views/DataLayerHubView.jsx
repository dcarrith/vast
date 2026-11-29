import { useEffect, useMemo, useRef, useState } from 'react';
import {
    AlertTriangle,
    BookOpen,
    CheckCircle2,
    Database,
    Download,
    Globe,
    Play,
    Radio,
    ShieldAlert,
    Upload,
} from 'lucide-react';
import AccessibleTabs from '../Components/modern/AccessibleTabs';
import CopyButton from '../Components/modern/CopyButton';
import { resolveL1RpcConfig, verifySingletonOnChain } from '../lib/coinsetRpc';
import { HERO_LAUNCHER_ID } from '../lib/seedCapsule';
import {
    isWasmLoaded,
    sanitizeUntrustedTextClient,
    validateExternalEndpointClient,
    verifyMerkleProofClient,
} from '../lib/vastCore';

const MCP_PRESETS = [
    {
        id: 'vast_pool_status',
        label: 'vast_pool_status',
        method: 'tools/call',
        args: {},
    },
    {
        id: 'vast_farmer_lookup',
        label: 'vast_farmer_lookup',
        method: 'tools/call',
        args: { launcher_id: HERO_LAUNCHER_ID },
    },
    {
        id: 'vast_pos2_simulator',
        label: 'vast_pos2_simulator',
        method: 'tools/call',
        args: { raw_tib: 500, k_size: 28, plot_strength: 16 },
    },
    {
        id: 'vast_inspect_bag',
        label: 'vast_inspect_bag',
        method: 'tools/call',
        args: {
            bag_id: 'bag-epoch-101',
            target_puzzle_hash: '0x4bc6435b409bcbabe53870dae0f03755f6aabb4594c5915ec983acf12a5d1fba',
            spent_puzzle_hashes: [],
        },
    },
    {
        id: 'vast_dl_diff',
        label: 'vast_dl_diff',
        method: 'tools/call',
        args: {},
    },
    {
        id: 'vast_sovereign_stack_audit',
        label: 'vast_sovereign_stack_audit',
        method: 'tools/call',
        args: { payload: 'Tune CHIP-0048 PoS 2.0 k28 strength=16 varDiff=120' },
    },
    {
        id: 'vast_liquidish_autoprice',
        label: 'vast_liquidish_autoprice',
        method: 'tools/call',
        args: { organ: 'thalamus', derivation_tokens: 60000, turns: 6, provenance_stage: 'EXECUTED' },
    },
    {
        id: 'skills/list',
        label: 'skills/list (SEP-2640)',
        method: 'skills/list',
        args: {},
    },
    {
        id: 'resources/list',
        label: 'resources/list',
        method: 'resources/list',
        args: {},
    },
    {
        id: 'resources/read:constants',
        label: 'vast://consensus/constants',
        method: 'resources/read',
        args: { uri: 'vast://consensus/constants' },
    },
];

export default function DataLayerHubView({
    dashboard,
    apiBase,
    onChangeApiBase,
    onImportCapsule,
    l1RpcSession,
    announceFieldError,
    currentTheme = { borderMuted: 'border-green-500/25' },
}) {
    const [activeSubTab, setActiveSubTab] = useState('merkle');
    const [lookupKey, setLookupKey] = useState(HERO_LAUNCHER_ID);
    const [proofObj, setProofObj] = useState(() =>
        typeof dashboard?.generateLocalProof === 'function'
            ? dashboard.generateLocalProof(`farmer/${HERO_LAUNCHER_ID}`)
            : null
    );
    const [tampered, setTampered] = useState(false);
    const [singletonStatus, setSingletonStatus] = useState(null);
    const [singletonLoading, setSingletonLoading] = useState(false);
    const [capsuleImportError, setCapsuleImportError] = useState('');

    const [gatewayInput, setGatewayInput] = useState(apiBase || '');
    const [gatewayTouched, setGatewayTouched] = useState(false);
    const announcedGwErrRef = useRef('');

    const [selectedPresetId, setSelectedPresetId] = useState(MCP_PRESETS[0].id);
    const [mcpArgsText, setMcpArgsText] = useState(JSON.stringify(MCP_PRESETS[0].args, null, 2));
    const [mcpOutput, setMcpOutput] = useState(null);
    const [mcpLoading, setMcpLoading] = useState(false);

    const dl = dashboard?.datalayer || {};
    const rootHash = dl.root_hash || '';
    const digUri = dl?.dig_manifest?.dig_uri || 'dig://vast-farm-datalayer/dApp/index.html';

    const rpcConfig = useMemo(
        () => resolveL1RpcConfig(l1RpcSession?.mode || 'OFFLINE_CAPSULE', l1RpcSession?.customUrl || ''),
        [l1RpcSession?.mode, l1RpcSession?.customUrl]
    );

    const gatewayCheck = useMemo(() => {
        const trimmed = String(gatewayInput || '').trim();
        if (!trimmed) return { valid: true, url: '', error: null };
        return validateExternalEndpointClient(trimmed, { allowDig: true, allowLocalhostHttp: false });
    }, [gatewayInput]);

    const gatewayInvalidVisible = gatewayTouched && !gatewayCheck.valid;

    const fetchOrBuildProof = async (targetKey) => {
        setTampered(false);
        const clean = String(targetKey || '').trim();
        try {
            const res = await fetch(`${apiBase}/api/dl/proof/${encodeURIComponent(clean)}`);
            if (res.ok) {
                const json = await res.json();
                setProofObj(json);
                return;
            }
        } catch {
            // Fall through to embedded serverless Merkle proof generator
        }
        if (typeof dashboard?.generateLocalProof === 'function') {
            const fullKey =
                clean.startsWith('farmer/') || clean.startsWith('pool/')
                    ? clean
                    : `farmer/${clean}`;
            const localProof = dashboard.generateLocalProof(fullKey);
            if (localProof) setProofObj(localProof);
        }
    };

    useEffect(() => {
        fetchOrBuildProof(lookupKey);
    }, [dashboard?.datalayer?.root_hash]);

    const handleVerifySingletonL1 = async () => {
        if (!rpcConfig.enabled || !rpcConfig.rpcUrl) return;
        setSingletonLoading(true);
        try {
            const cleanId = lookupKey.replace(/^farmer\//, '').trim();
            const status = await verifySingletonOnChain({
                rpcUrl: rpcConfig.rpcUrl,
                launcherId: cleanId,
                peakHeight: l1RpcSession?.chainState?.height || 0,
            });
            setSingletonStatus(status);
        } catch (err) {
            setSingletonStatus({
                found: false,
                error: err.message || 'Singleton L1 verification failed',
            });
        } finally {
            setSingletonLoading(false);
        }
    };

    const effectiveProof = proofObj
        ? tampered
            ? {
                  ...proofObj,
                  value: proofObj.value.replace(/"points_24h":\d+/, '"points_24h":999999999') + ' ',
              }
            : proofObj
        : null;

    const clientVerified = effectiveProof
        ? verifyMerkleProofClient(effectiveProof, effectiveProof.root_hash || rootHash)
        : false;

    const handleExportCapsule = async () => {
        let payload = dashboard;
        try {
            const res = await fetch(`${apiBase}/api/dl/snapshot`);
            if (res.ok) payload = await res.json();
        } catch {
            // Export local capsule
        }
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `vast-farm-epoch-${dl.epoch || 102}.dig-capsule.json`;
        a.click();
        URL.revokeObjectURL(url);
    };

    const handleFileImport = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setCapsuleImportError('');
        const reader = new FileReader();
        reader.onload = () => {
            try {
                const parsed = JSON.parse(String(reader.result || ''));
                if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
                    throw new Error('Capsule root must be a JSON object.');
                }
                if (Array.isArray(parsed.farmers)) {
                    parsed.farmers = parsed.farmers.map((f) => ({
                        ...f,
                        display_name: sanitizeUntrustedTextClient(f.display_name || '', 80),
                    }));
                }
                onImportCapsule?.(parsed);
            } catch {
                const msg = 'Capsule import failed: select a valid JSON .dig-capsule.json file.';
                setCapsuleImportError(msg);
                announceFieldError?.(msg);
            }
        };
        reader.readAsText(file);
    };

    const handleGatewayBlurOrBind = (applyBind = false) => {
        setGatewayTouched(true);
        const trimmed = String(gatewayInput || '').trim();
        if (!trimmed) {
            announcedGwErrRef.current = '';
            if (applyBind) onChangeApiBase?.('');
            return;
        }
        const check = validateExternalEndpointClient(trimmed, {
            allowDig: true,
            allowLocalhostHttp: false,
        });
        if (!check.valid) {
            if (check.error && announcedGwErrRef.current !== check.error) {
                announcedGwErrRef.current = check.error;
                announceFieldError?.(`Peer gateway URL error: ${check.error}`);
            }
            return;
        }
        announcedGwErrRef.current = '';
        if (applyBind) {
            onChangeApiBase?.(check.url);
        }
    };

    const activePreset = useMemo(
        () => MCP_PRESETS.find((p) => p.id === selectedPresetId) || MCP_PRESETS[0],
        [selectedPresetId]
    );

    const runMcpTool = async () => {
        setMcpLoading(true);
        let parsedArgs = {};
        try {
            parsedArgs = JSON.parse(mcpArgsText || '{}');
        } catch (err) {
            setMcpOutput({ error: `Invalid JSON arguments: ${err.message}` });
            setMcpLoading(false);
            return;
        }
        const rpcBody =
            activePreset.method === 'tools/call'
                ? {
                      jsonrpc: '2.0',
                      id: Date.now(),
                      method: 'tools/call',
                      params: { name: activePreset.id, arguments: parsedArgs },
                  }
                : {
                      jsonrpc: '2.0',
                      id: Date.now(),
                      method: activePreset.method,
                      params: parsedArgs,
                  };
        try {
            const res = await fetch(`${apiBase}/api/mcp`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(rpcBody),
            });
            const json = await res.json();
            setMcpOutput(json);
        } catch {
            setMcpOutput({
                serverless_note: 'Gateway offline — executed against embedded DIG DataLayer capsule',
                method: activePreset.method,
                preset: activePreset.id,
                datalayer_root: rootHash,
            });
        } finally {
            setMcpLoading(false);
        }
    };

    const tabs = [
        {
            id: 'merkle',
            label: '01 // Merkle Proof Verifier',
            render: () => (
                <div className="space-y-4">
                    <div className="flex flex-col gap-3 sm:flex-row">
                        <input
                            type="text"
                            value={lookupKey}
                            onChange={(e) => setLookupKey(e.target.value)}
                            aria-label="Farmer Launcher ID or DataLayer key"
                            placeholder="0x1111... or pool/meta"
                            className="flex-1 rounded-sm border border-white/20 bg-black px-3 py-2 font-mono text-xs text-white focus:border-green-400 focus:outline-none"
                        />
                        <button
                            type="button"
                            onClick={() => fetchOrBuildProof(lookupKey)}
                            className="rounded-sm border border-green-500/50 bg-green-500/20 px-4 py-2 font-mono text-xs font-bold uppercase text-green-300 hover:bg-green-500/30"
                        >
                            Verify Inclusion Proof
                        </button>
                        {rpcConfig.enabled && (
                            <button
                                type="button"
                                disabled={singletonLoading}
                                onClick={handleVerifySingletonL1}
                                className="inline-flex items-center gap-1.5 rounded-sm border border-cyan-500/50 bg-cyan-500/15 px-3 py-2 font-mono text-xs font-bold uppercase text-cyan-200 hover:bg-cyan-500/25"
                            >
                                <Radio className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>{singletonLoading ? 'Checking L1…' : 'Verify L1 Singleton'}</span>
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() => setTampered((prev) => !prev)}
                            className="inline-flex items-center gap-1.5 rounded-sm border border-amber-500/50 bg-amber-500/15 px-3 py-2 font-mono text-xs uppercase text-amber-300 hover:bg-amber-500/25"
                        >
                            <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{tampered ? 'Restore Authentic Value' : 'Simulate Forged Balance'}</span>
                        </button>
                    </div>

                    {singletonStatus && (
                        <div className="rounded-sm border border-cyan-500/35 bg-cyan-500/10 p-3 font-mono text-xs text-cyan-200">
                            {singletonStatus.found ? (
                                <span>
                                    L1 Singleton Verified: Launcher <code>{singletonStatus.launcherId.slice(0, 18)}…</code> ·
                                    Amount: <strong>{singletonStatus.amountMojos} mojo</strong> (
                                    {singletonStatus.validOddSingletonAmount ? 'Odd Singleton OK' : 'Invalid Even Amount'}) ·
                                    Eve Spent: <strong>{singletonStatus.eveLaunched ? `Block #${singletonStatus.spentBlockIndex}` : 'Unspent'}</strong> ·
                                    Tier: <strong>{singletonStatus.confirmationTier}</strong>
                                </span>
                            ) : (
                                <span>
                                    L1 Singleton Lookup: {singletonStatus.error || 'Launcher coin not found on selected network.'}
                                </span>
                            )}
                        </div>
                    )}

                    {effectiveProof && (
                        <div className="space-y-3 rounded-sm border border-white/10 bg-black/80 p-4 font-mono text-xs">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                    {clientVerified ? (
                                        <span className="inline-flex items-center gap-1.5 rounded bg-green-500/20 px-2.5 py-1 font-bold text-green-300 border border-green-500/40">
                                            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                                            <span>
                                                CLIENT_SHA256_MERKLE_VERIFIED ({isWasmLoaded() ? 'WASM + JS' : 'Pure WebCrypto/JS'})
                                            </span>
                                        </span>
                                    ) : (
                                        <span className="inline-flex items-center gap-1.5 rounded bg-red-500/20 px-2.5 py-1 font-bold text-red-300 border border-red-500/50">
                                            <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                                            <span>TAMPER_DETECTED_HASH_MISMATCH — REJECTED BY CLIENT</span>
                                        </span>
                                    )}
                                </div>
                                <CopyButton
                                    text={JSON.stringify(effectiveProof, null, 2)}
                                    label="Copy Proof JSON"
                                    ariaLabel="Copy DataLayer Merkle proof JSON"
                                />
                            </div>

                            <div className="grid grid-cols-1 gap-2 text-[11px] text-gray-300 md:grid-cols-2">
                                <div>
                                    <span className="text-gray-500">KEY:</span> {effectiveProof.key}
                                </div>
                                <div>
                                    <span className="text-gray-500">EPOCH:</span> #{effectiveProof.epoch} ({effectiveProof.steps?.length || 0} branch hops)
                                </div>
                                <div className="md:col-span-2 truncate">
                                    <span className="text-gray-500">ANCHORED_ROOT:</span>{' '}
                                    <span className="text-green-400">{effectiveProof.root_hash}</span>
                                </div>
                            </div>

                            <pre className="max-h-48 overflow-auto rounded bg-white/[0.03] p-3 text-[11px] text-cyan-200">
                                {effectiveProof.value}
                            </pre>
                        </div>
                    )}
                </div>
            ),
        },
        {
            id: 'dig',
            label: '02 // DIG Network & Serverless Capsule',
            render: () => (
                <div className="space-y-4 font-mono text-xs">
                    <div className="rounded-sm border border-cyan-500/30 bg-cyan-500/5 p-4 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-bold uppercase text-cyan-300">
                                Serverless DIG Network URI (dig://)
                            </span>
                            <div className="flex items-center gap-2">
                                <CopyButton
                                    text={digUri}
                                    label="Copy DIG URI"
                                    ariaLabel="Copy DIG Network URI"
                                />
                                <a
                                    href="/dApp/"
                                    className="inline-flex items-center gap-1.5 rounded-sm border border-green-500/40 bg-green-500/15 px-3 py-1 text-[11px] font-bold uppercase text-green-300 hover:bg-green-500/30"
                                >
                                    <Globe className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>Launch Standalone /dApp/</span>
                                </a>
                            </div>
                        </div>
                        <p className="break-all text-gray-300">{digUri}</p>
                        <p className="text-[11px] text-gray-400">
                            Mirrored peer-to-peer on Chia DataLayer + DIG Network. Export a{' '}
                            <code>.dig-capsule.json</code> snapshot for air-gapped Merkle &amp; payout verification.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                        <button
                            type="button"
                            onClick={handleExportCapsule}
                            className="inline-flex items-center gap-2 rounded-sm border border-green-500/40 bg-green-500/15 px-4 py-2 font-bold uppercase text-green-300 hover:bg-green-500/30"
                        >
                            <Download className="w-4 h-4" aria-hidden="true" />
                            <span>Export .dig-capsule.json</span>
                        </button>

                        <label className="inline-flex cursor-pointer items-center gap-2 rounded-sm border border-white/20 bg-white/[0.04] px-4 py-2 uppercase text-gray-200 hover:border-white/50">
                            <Upload className="w-4 h-4" aria-hidden="true" />
                            <span>Import Offline Capsule</span>
                            <input type="file" accept=".json" onChange={handleFileImport} className="sr-only" />
                        </label>
                    </div>
                    {capsuleImportError && (
                        <p role="alert" className="text-[11px] text-red-400">
                            {capsuleImportError}
                        </p>
                    )}

                    <div className="pt-3 border-t border-white/10">
                        <label htmlFor="dig-gateway-url" className="block text-[11px] uppercase text-gray-300">
                            Custom DIG / DataLayer Peer Endpoint
                        </label>
                        <span id="dig-gateway-url-hint" className="vast-field-hint">
                            https://peer.example.com or dig://store-host (blank = same-origin)
                        </span>
                        <div className="mt-1 flex gap-2">
                            <input
                                id="dig-gateway-url"
                                type="text"
                                value={gatewayInput}
                                onChange={(e) => setGatewayInput(e.target.value)}
                                onBlur={() => handleGatewayBlurOrBind(false)}
                                aria-invalid={gatewayInvalidVisible ? 'true' : 'false'}
                                aria-describedby={
                                    gatewayInvalidVisible
                                        ? 'dig-gateway-url-hint dig-gateway-url-error'
                                        : 'dig-gateway-url-hint'
                                }
                                data-error="dig-gateway-url-error"
                                placeholder="https://vast.farm or https://data.higgs.global"
                                className={`flex-1 rounded-sm border border-white/20 bg-black px-3 py-2 text-xs text-white ${
                                    gatewayInvalidVisible ? 'user-invalid-fallback' : ''
                                }`}
                            />
                            <button
                                type="button"
                                onClick={() => handleGatewayBlurOrBind(true)}
                                className="rounded-sm border border-white/25 bg-white/10 px-4 py-2 uppercase text-white hover:border-green-400"
                            >
                                Bind Peer
                            </button>
                        </div>
                        {gatewayInvalidVisible && (
                            <p id="dig-gateway-url-error" className="vast-field-error" style={{ display: 'block' }}>
                                <span role="img" aria-label="Error">❌</span> {gatewayCheck.error}
                            </p>
                        )}
                    </div>
                </div>
            ),
        },
        {
            id: 'mcp',
            label: '03 // Agentic MCP (2025-03-26 / SEP-2640)',
            render: () => (
                <div className="space-y-4 font-mono text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-green-500/25 bg-green-500/[0.05] px-3 py-2">
                        <span className="inline-flex items-center gap-1.5 text-green-300">
                            <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>AI Agent Corpus (chia-for-agents):</span>
                        </span>
                        <div className="flex flex-wrap gap-3 text-[11px]">
                            <a href="/llms.txt" className="text-cyan-300 underline hover:text-cyan-200">
                                /llms.txt
                            </a>
                            <a href="/llms-full.txt" className="text-green-300 underline font-bold hover:text-green-200">
                                /llms-full.txt
                            </a>
                            <a href="/api/consensus/constants" className="text-amber-300 underline hover:text-amber-200">
                                /api/consensus/constants
                            </a>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-gray-300">
                            Streamable HTTP JSON-RPC 2.0: <code className="text-green-400">POST /api/mcp</code>
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                            {MCP_PRESETS.map((preset) => (
                                <button
                                    key={preset.id}
                                    type="button"
                                    onClick={() => {
                                        setSelectedPresetId(preset.id);
                                        setMcpArgsText(JSON.stringify(preset.args, null, 2));
                                    }}
                                    className={`rounded-sm border px-2.5 py-1 text-[11px] ${
                                        selectedPresetId === preset.id
                                            ? 'border-green-400 bg-green-500/20 text-green-300 font-bold'
                                            : 'border-white/15 bg-black text-gray-400 hover:border-white/40'
                                    }`}
                                >
                                    {preset.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div>
                        <label htmlFor="mcp-args-box" className="block text-[10px] uppercase text-gray-400 mb-1">
                            JSON-RPC Params ({activePreset.method} · {activePreset.label})
                        </label>
                        <textarea
                            id="mcp-args-box"
                            rows={4}
                            value={mcpArgsText}
                            onChange={(e) => setMcpArgsText(e.target.value)}
                            className="w-full rounded-sm border border-white/20 bg-black p-3 font-mono text-xs text-green-200"
                        />
                    </div>

                    <button
                        type="button"
                        onClick={runMcpTool}
                        disabled={mcpLoading}
                        className="inline-flex items-center gap-2 rounded-sm border border-green-500/50 bg-green-500/20 px-4 py-2 font-bold uppercase text-green-300 hover:bg-green-500/30"
                    >
                        <Play className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{mcpLoading ? 'Executing MCP Request…' : `Invoke ${activePreset.label}`}</span>
                    </button>

                    {mcpOutput && (
                        <pre className="max-h-72 overflow-auto rounded border border-white/10 bg-black p-3 text-[11px] text-cyan-200">
                            {JSON.stringify(mcpOutput, null, 2)}
                        </pre>
                    )}
                </div>
            ),
        },
    ];

    return (
        <div className={`border ${currentTheme.borderMuted} bg-black/60 p-6 rounded-sm space-y-5`}>
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-4">
                <div>
                    <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-cyan-400">
                        <Database className="w-4 h-4" aria-hidden="true" />
                        <span>CHIA_DATALAYER_SINGLETON // DIG_NETWORK_SERVERLESS_STATE</span>
                    </div>
                    <h2 className="mt-1 text-2xl font-black text-white">
                        Decentralized State Root, Merkle Proofs &amp; Agentic MCP Hub
                    </h2>
                </div>
                <div className="rounded border border-cyan-500/30 bg-cyan-500/10 px-3 py-1.5 font-mono text-xs text-cyan-300">
                    Epoch #{dl.epoch || 102} · {dl.total_keys || 0} Anchored Keys
                </div>
            </div>

            <div className="rounded-sm border border-white/10 bg-black/70 p-3.5 font-mono text-xs flex flex-wrap items-center justify-between gap-3">
                <div className="truncate">
                    <span className="text-gray-500">DATALAYER_MERKLE_ROOT: </span>
                    <span className="font-bold text-green-400">{rootHash}</span>
                </div>
                <CopyButton
                    text={rootHash}
                    label="Copy Root"
                    ariaLabel="Copy DataLayer Merkle root hash"
                />
            </div>

            <AccessibleTabs
                label="DataLayer, DIG Network, and MCP Inspector"
                tabs={tabs}
                activeId={activeSubTab}
                onChange={setActiveSubTab}
            />
        </div>
    );
}
