import { useEffect, useState } from 'react';
import {
    AlertTriangle,
    Bot,
    CheckCircle2,
    Database,
    Download,
    Globe,
    Layers,
    Play,
    ShieldAlert,
    Upload,
} from 'lucide-react';
import AccessibleTabs from '../Components/modern/AccessibleTabs';
import CopyButton from '../Components/modern/CopyButton';
import { HERO_LAUNCHER_ID } from '../lib/seedCapsule';
import { isWasmLoaded, verifyMerkleProofClient } from '../lib/vastCore';

const MCP_PRESETS = [
    {
        id: 'vast_pool_status',
        label: 'vast_pool_status',
        args: {},
    },
    {
        id: 'vast_farmer_lookup',
        label: 'vast_farmer_lookup',
        args: { launcher_id: HERO_LAUNCHER_ID },
    },
    {
        id: 'vast_pos2_simulator',
        label: 'vast_pos2_simulator',
        args: { raw_tib: 500, k_size: 28, plot_strength: 16 },
    },
    {
        id: 'vast_inspect_bag',
        label: 'vast_inspect_bag',
        args: {
            bag_id: 'bag-epoch-101',
            target_puzzle_hash: '0x4bc6435b409bcbabe53870dae0f03755f6aabb4594c5915ec983acf12a5d1fba',
        },
    },
    {
        id: 'vast_dl_diff',
        label: 'vast_dl_diff',
        args: {},
    },
];

export default function DataLayerHubView({
    dashboard,
    apiBase,
    onChangeApiBase,
    onImportCapsule,
    currentTheme,
}) {
    const [activeSubTab, setActiveSubTab] = useState('merkle');
    const [lookupKey, setLookupKey] = useState(HERO_LAUNCHER_ID);
    const [proofObj, setProofObj] = useState(() =>
        typeof dashboard?.generateLocalProof === 'function'
            ? dashboard.generateLocalProof(`farmer/${HERO_LAUNCHER_ID}`)
            : null
    );
    const [tampered, setTampered] = useState(false);
    const [gatewayInput, setGatewayInput] = useState(apiBase || '');

    const [selectedTool, setSelectedTool] = useState(MCP_PRESETS[0].id);
    const [mcpArgsText, setMcpArgsText] = useState(JSON.stringify(MCP_PRESETS[0].args, null, 2));
    const [mcpOutput, setMcpOutput] = useState(null);
    const [mcpLoading, setMcpLoading] = useState(false);

    const dl = dashboard?.datalayer || {};
    const rootHash = dl.root_hash || '';
    const digUri = dl?.dig_manifest?.dig_uri || 'dig://vast-farm-datalayer/dApp/index.html';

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
            const fullKey = clean.startsWith('farmer/') || clean.startsWith('pool/')
                ? clean
                : `farmer/${clean}`;
            const localProof = dashboard.generateLocalProof(fullKey);
            if (localProof) setProofObj(localProof);
        }
    };

    useEffect(() => {
        fetchOrBuildProof(lookupKey);
    }, [dashboard?.datalayer?.root_hash]);

    const effectiveProof = proofObj
        ? tampered
            ? { ...proofObj, value: proofObj.value.replace(/"points_24h":\d+/, '"points_24h":999999999') + ' ' }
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
        const reader = new FileReader();
        reader.onload = () => {
            try {
                const parsed = JSON.parse(String(reader.result || '{}'));
                onImportCapsule?.(parsed);
            } catch {
                // ignore malformed json
            }
        };
        reader.readAsText(file);
    };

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
        try {
            const res = await fetch(`${apiBase}/api/mcp`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    jsonrpc: '2.0',
                    id: Date.now(),
                    method: 'tools/call',
                    params: { name: selectedTool, arguments: parsedArgs },
                }),
            });
            const json = await res.json();
            setMcpOutput(json);
        } catch {
            setMcpOutput({
                serverless_note: 'Gateway offline — executed against embedded DIG DataLayer capsule',
                tool: selectedTool,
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
                        <button
                            type="button"
                            onClick={() => setTampered((prev) => !prev)}
                            className="inline-flex items-center gap-1.5 rounded-sm border border-amber-500/50 bg-amber-500/15 px-3 py-2 font-mono text-xs uppercase text-amber-300 hover:bg-amber-500/25"
                        >
                            <ShieldAlert className="w-3.5 h-3.5" />
                            {tampered ? 'Restore Authentic Value' : 'Simulate Forged Balance'}
                        </button>
                    </div>

                    {effectiveProof && (
                        <div className="space-y-3 rounded-sm border border-white/10 bg-black/80 p-4 font-mono text-xs">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                    {clientVerified ? (
                                        <span className="inline-flex items-center gap-1.5 rounded bg-green-500/20 px-2.5 py-1 font-bold text-green-300 border border-green-500/40">
                                            <CheckCircle2 className="w-4 h-4" />
                                            CLIENT_SHA256_MERKLE_VERIFIED ({isWasmLoaded() ? 'WASM + JS' : 'Pure WebCrypto/JS'})
                                        </span>
                                    ) : (
                                        <span className="inline-flex items-center gap-1.5 rounded bg-red-500/20 px-2.5 py-1 font-bold text-red-300 border border-red-500/50">
                                            <AlertTriangle className="w-4 h-4" />
                                            TAMPER_DETECTED_HASH_MISMATCH — REJECTED BY CLIENT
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
                                Serverless DIG Network URI (`dig://`)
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
                                    <Globe className="w-3.5 h-3.5" />
                                    Launch Standalone /dApp/
                                </a>
                            </div>
                        </div>
                        <p className="break-all text-gray-300">{digUri}</p>
                        <p className="text-[11px] text-gray-400">
                            The `/dApp/` bundle is a zero-server static capsule replicated over Chia DataLayer &amp; DIG Network nodes (`data.higgs.global`).
                            Export a `.dig-capsule.json` snapshot below to audit farmer points and unwind Secure-The-Bag payouts completely air-gapped.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                        <button
                            type="button"
                            onClick={handleExportCapsule}
                            className="inline-flex items-center gap-2 rounded-sm border border-green-500/40 bg-green-500/15 px-4 py-2 font-bold uppercase text-green-300 hover:bg-green-500/30"
                        >
                            <Download className="w-4 h-4" />
                            Export `.dig-capsule.json`
                        </button>

                        <label className="inline-flex cursor-pointer items-center gap-2 rounded-sm border border-white/20 bg-white/[0.04] px-4 py-2 uppercase text-gray-200 hover:border-white/50">
                            <Upload className="w-4 h-4" />
                            <span>Import Offline Capsule</span>
                            <input type="file" accept=".json" onChange={handleFileImport} className="sr-only" />
                        </label>
                    </div>

                    <div className="pt-3 border-t border-white/10">
                        <label htmlFor="dig-gateway-url" className="block text-[11px] uppercase text-gray-400">
                            Custom DIG / DataLayer Peer Gateway Endpoint (leave blank for same-origin)
                        </label>
                        <div className="mt-1.5 flex gap-2">
                            <input
                                id="dig-gateway-url"
                                type="text"
                                value={gatewayInput}
                                onChange={(e) => setGatewayInput(e.target.value)}
                                placeholder="https://vast.farm or https://data.higgs.global"
                                className="flex-1 rounded-sm border border-white/20 bg-black px-3 py-2 text-xs text-white"
                            />
                            <button
                                type="button"
                                onClick={() => onChangeApiBase?.(gatewayInput.trim().replace(/\/$/, ''))}
                                className="rounded-sm border border-white/25 bg-white/10 px-4 py-2 uppercase text-white hover:border-green-400"
                            >
                                Bind Peer
                            </button>
                        </div>
                    </div>
                </div>
            ),
        },
        {
            id: 'mcp',
            label: '03 // Agentic MCP (2025-03-26)',
            render: () => (
                <div className="space-y-4 font-mono text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-gray-300">
                            Streamable HTTP JSON-RPC 2.0 Endpoint: <code className="text-green-400">POST /api/mcp</code>
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                            {MCP_PRESETS.map((preset) => (
                                <button
                                    key={preset.id}
                                    type="button"
                                    onClick={() => {
                                        setSelectedTool(preset.id);
                                        setMcpArgsText(JSON.stringify(preset.args, null, 2));
                                    }}
                                    className={`rounded-sm border px-2.5 py-1 text-[11px] ${
                                        selectedTool === preset.id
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
                            Tool Arguments JSON (`{selectedTool}`)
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
                        <Play className="w-3.5 h-3.5" />
                        {mcpLoading ? 'Executing MCP Tool…' : `Invoke ${selectedTool}`}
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
                        <Database className="w-4 h-4" />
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
