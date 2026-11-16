import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    Activity,
    AlertTriangle,
    Brain,
    CheckCircle2,
    Cpu,
    HardDrive,
    Lock,
    Network,
    Search,
    ShieldCheck,
    Sparkles,
    Terminal,
    Users,
    Wrench,
} from 'lucide-react';
import { MatrixWindow } from '../Components/MatrixCharts';
import PixelAvatar from '../Components/PixelAvatar';
import AccessibleTabs from '../Components/modern/AccessibleTabs';
import CopyButton from '../Components/modern/CopyButton';
import ModalDialog from '../Components/modern/ModalDialog';
import ResponsiveTable from '../Components/modern/ResponsiveTable';
import {
    buildFallbackFarmerAnalytics,
    HERO_LAUNCHER_ID,
    SEED_AGENTS,
    SEED_CHIP0059_MATRIX,
    SEED_DBRAIN_CAPSULES,
    SEED_DBRAIN_STORES,
} from '../lib/seedCapsule';
import {
    attestQuorumClient,
    computeCitationRoyaltyClient,
    DBRAIN_COGNITIVE_LOBES,
    mintDbrainCapsuleClient,
    verifyQuorumAttestationClient,
} from '../lib/vastCore';

const DID_PATTERN = /^did:chia1[a-z0-9]{10,}$/;

export default function AgentSwarmView({
    dashboard,
    apiBase = '',
    activeFarmer = null,
    farmerDetail = null,
    farmerProofVerified = false,
    allFarmers = [],
    onSelectFarmer,
    onNavigateFarmer,
    onNavigateBags,
    currentTheme = { borderMuted: 'border-green-500/25' },
    onRefreshDashboard,
}) {
    const [dbrainReachable, setDbrainReachable] = useState(Boolean(dashboard?.dbrain?.reachable));
    const [stores, setStores] = useState(() => dashboard?.dbrain_stores || SEED_DBRAIN_STORES);
    const [agents, setAgents] = useState(() => dashboard?.agents || SEED_AGENTS);
    const [matrix, setMatrix] = useState(() => dashboard?.chip0059_matrix || SEED_CHIP0059_MATRIX);
    const [capsules, setCapsules] = useState(() => dashboard?.dbrain_capsules || SEED_DBRAIN_CAPSULES);
    const [remoteCapsules, setRemoteCapsules] = useState([]);

    // Quorum Attestation Simulator state
    const [selectedBagId, setSelectedBagId] = useState('bag-epoch-101');
    const [spAgeSecs, setSpAgeSecs] = useState(14);
    const [quorumThreshold, setQuorumThreshold] = useState(3);
    const [attestBundle, setAttestBundle] = useState(null);
    const [attestError, setAttestError] = useState('');
    const [attestModalOpen, setAttestModalOpen] = useState(false);

    // Recall <search> state
    const [recallQuery, setRecallQuery] = useState('pos2 chip-0059');
    const [recallLobeFilter, setRecallLobeFilter] = useState('all');
    const [recallStatus, setRecallStatus] = useState('');

    // Anchor DBRAIN-v1.3 Capsule form state + deferred validation (`validate-input-after-interaction`)
    const [capLobe, setCapLobe] = useState('procedural');
    const [capStoreId, setCapStoreId] = useState(SEED_DBRAIN_STORES[1].storeId);
    const [capAuthorDid, setCapAuthorDid] = useState(SEED_DBRAIN_STORES[1].agentDid);
    const [capTitle, setCapTitle] = useState('');
    const [capContent, setCapContent] = useState('');
    const [capTouched, setCapTouched] = useState({});
    const [capErrors, setCapErrors] = useState({});
    const [isAnchoring, setIsAnchoring] = useState(false);
    const [anchorAnnouncement, setAnchorAnnouncement] = useState('');

    const didInputRef = useRef(null);
    const titleInputRef = useRef(null);
    const contentInputRef = useRef(null);

    // Register Autonomous Agent form state + deferred validation
    const [regDid, setRegDid] = useState('');
    const [regName, setRegName] = useState('');
    const [regRole, setRegRole] = useState('pos2_verifier');
    const [regLauncherId, setRegLauncherId] = useState(HERO_LAUNCHER_ID);
    const [regRoyaltyBps, setRegRoyaltyBps] = useState(35);
    const [regTouched, setRegTouched] = useState({});
    const [regErrors, setRegErrors] = useState({});
    const [isRegistering, setIsRegistering] = useState(false);
    const [regAnnouncement, setRegAnnouncement] = useState('');

    const regDidRef = useRef(null);
    const regNameRef = useRef(null);

    // Citation-DAG Royalty Calculator state
    const [royaltyRewardXch, setRoyaltyRewardXch] = useState(0.875);
    const [royaltyBps, setRoyaltyBps] = useState(50);
    const [invocations, setInvocations] = useState(128);
    const [activeSubTab, setActiveSubTab] = useState('cortex');
    const [auditRunCount, setAuditRunCount] = useState(1);

    const targetFarmer = useMemo(() => {
        if (activeFarmer) return activeFarmer;
        const list = allFarmers.length ? allFarmers : dashboard?.top_farmers || [];
        return list[0] || null;
    }, [activeFarmer, allFarmers, dashboard?.top_farmers]);

    const farmDiagnostics = useMemo(() => {
        if (!targetFarmer) return null;
        const analytics =
            farmerDetail?.farmer?.launcher_id === targetFarmer.launcher_id && farmerDetail?.analytics
                ? farmerDetail.analytics
                : buildFallbackFarmerAnalytics(targetFarmer);

        const harvesters = analytics?.harvesters || [];
        const slowest = harvesters.reduce(
            (acc, h) => (!acc || Number(h.proof_time_s || 0) > Number(acc.proof_time_s || 0) ? h : acc),
            null
        );
        const dist = analytics?.proof_time_distribution || [];
        const warnCount = dist
            .filter((b) => b.zone === 'warn')
            .reduce((s, b) => s + Number(b.count || 0), 0);
        const critCount = dist
            .filter((b) => b.zone === 'crit')
            .reduce((s, b) => s + Number(b.count || 0), 0);

        const effTib = Number(targetFarmer.effective_tib || 0);
        const rawTib = Number(targetFarmer.raw_tib || 0);
        const curDiff = Number(targetFarmer.difficulty || 10);
        const recommendedDiff = Math.max(10, Math.round(effTib / 14 / 5) * 5 || 10);
        const diffDeltaPct = curDiff > 0 ? Math.abs(curDiff - recommendedDiff) / curDiff : 0;

        const pos1Pts = Number(targetFarmer.pos1_points || 0);
        const pos2Pts = Number(targetFarmer.pos2_points || 0);
        const totalPts = Math.max(1, pos1Pts + pos2Pts);
        const legacyShare = pos1Pts / totalPts;
        const estLegacyRawTib = Math.round(rawTib * legacyShare * 10) / 10;
        const estGainTib = Math.round(estLegacyRawTib * 0.22 * 10) / 10;

        const bagList =
            farmerDetail?.farmer?.launcher_id === targetFarmer.launcher_id &&
            Array.isArray(farmerDetail?.bag_allocations)
                ? farmerDetail.bag_allocations
                : (dashboard?.bags || []).slice(0, 2);

        return {
            slowest,
            warnCount,
            critCount,
            curDiff,
            recommendedDiff,
            diffNeedsTune: diffDeltaPct > 0.25 && effTib > 0,
            pos1Pts,
            estLegacyRawTib,
            estGainTib,
            create2Cli: `chia plots create2 -k ${targetFarmer.preferred_k_size || 28} -s ${Math.max(
                16,
                targetFarmer.avg_plot_strength || 16
            )} -n 4 -t /mnt/nvme0/tmp -d /mnt/jbod0/plots -c <YOUR_PLOTNFT_CONTRACT_ADDRESS>`,
            bagCount: bagList.length,
        };
    }, [targetFarmer, farmerDetail, dashboard?.bags, auditRunCount]);

    const mcpClientConfigJson = useMemo(() => {
        const origin =
            typeof window !== 'undefined' && window.location?.origin?.startsWith('http')
                ? window.location.origin
                : 'https://vast.farm';
        return JSON.stringify(
            {
                mcpServers: {
                    'vast-farm': {
                        type: 'streamable-http',
                        url: `${origin}/api/mcp`,
                    },
                    'dbrain-cortex': {
                        type: 'streamable-http',
                        url: 'https://dbrain.to/api/mcp',
                    },
                },
            },
            null,
            2
        );
    }, []);

    const farmerAgentPrompt = useMemo(
        () =>
            `Audit my Vast.Farm PlotNFT (${
                targetFarmer?.launcher_id || HERO_LAUNCHER_ID
            }): call vast_farmer_lookup and vast_verify_merkle_proof, check for >8s harvester proof-time bottlenecks or varDiff mismatches, recall matching Chia 3.0 PoS 2.0 playbooks via vast_dbrain_recall, and inspect any claimable Secure-The-Bag payouts via vast_inspect_bag.`,
        [targetFarmer?.launcher_id]
    );

    const hydrateStatusAndRecall = useCallback(async () => {
        try {
            const [stRes, recRes] = await Promise.all([
                fetch(`${apiBase}/api/dbrain/status`),
                fetch(`${apiBase}/api/dbrain/recall?query=${encodeURIComponent('pos2')}&limit=8`),
            ]);
            if (stRes.ok) {
                const st = await stRes.json();
                setDbrainReachable(Boolean(st.dbrain_reachable));
                if (Array.isArray(st.stores) && st.stores.length > 0) setStores(st.stores);
                if (Array.isArray(st.agents) && st.agents.length > 0) setAgents(st.agents);
                if (Array.isArray(st.chip0059_decentralization_matrix)) {
                    setMatrix(st.chip0059_decentralization_matrix);
                }
            }
            if (recRes.ok) {
                const rec = await recRes.json();
                if (Array.isArray(rec.pool_capsules) && rec.pool_capsules.length > 0) {
                    setCapsules(rec.pool_capsules);
                }
                if (Array.isArray(rec.remote_dbrain_capsules)) {
                    setRemoteCapsules(rec.remote_dbrain_capsules);
                }
            }
        } catch {
            // Serverless /dApp/ offline mode uses deterministic DBRAIN-v1.3 capsule seeds
        }
    }, [apiBase]);

    useEffect(() => {
        hydrateStatusAndRecall();
    }, [hydrateStatusAndRecall]);

    const bags = dashboard?.bags || [];
    const dlRoot = dashboard?.datalayer?.root_hash || SEED_DBRAIN_STORES[1].storeId;

    const handleQuorumAttest = async () => {
        setAttestError('');
        try {
            const res = await fetch(`${apiBase}/api/agents/quorum-attest`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    bag_id: selectedBagId,
                    signage_point_age_secs: Number(spAgeSecs),
                    quorum_threshold: Number(quorumThreshold),
                }),
            });
            const data = await res.json();
            if (!res.ok || data.valid === false) {
                throw new Error(data.error || 'Quorum attestation rejected');
            }
            setAttestBundle({
                ...data,
                client_verified: verifyQuorumAttestationClient(data),
            });
            setAttestModalOpen(true);
            return;
        } catch (err) {
            // If network failed (offline serverless /dApp/), run deterministic client quorum verifier!
            if (String(err.message || '').includes('exceeds CHIP-0059') || String(err.message || '').includes('Insufficient')) {
                setAttestError(err.message);
                return;
            }
            try {
                const bag = bags.find((b) => b.bag_id === selectedBagId) || bags[0];
                const bundle = attestQuorumClient({
                    epoch: bag?.epoch || 101,
                    signage_point_age_secs: Number(spAgeSecs),
                    datalayer_root_hash: dlRoot,
                    targets: bag?.targets || [],
                    leaf_width: bag?.leaf_width || 2,
                    expected_bag_root_hash: bag?.root_puzzle_hash || null,
                    quorum_threshold: Number(quorumThreshold),
                    verifier_agents: agents,
                });
                setAttestBundle({
                    ...bundle,
                    client_verified: verifyQuorumAttestationClient(bundle),
                });
                setAttestModalOpen(true);
            } catch (clientErr) {
                setAttestError(clientErr.message);
            }
        }
    };

    const handleRecallSubmit = async (e) => {
        e.preventDefault();
        const params = new URLSearchParams();
        if (recallQuery.trim()) params.set('query', recallQuery.trim());
        if (recallLobeFilter !== 'all') params.set('lobe', recallLobeFilter);
        params.set('limit', '10');

        try {
            const res = await fetch(`${apiBase}/api/dbrain/recall?${params.toString()}`);
            if (!res.ok) throw new Error('offline');
            const data = await res.json();
            setCapsules(data.pool_capsules || []);
            setRemoteCapsules(data.remote_dbrain_capsules || []);
            setRecallStatus(
                `Recalled ${(data.pool_capsules || []).length} pool capsules + ${(data.remote_dbrain_capsules || []).length} live dbrain.to capsules.`
            );
        } catch {
            const q = recallQuery.trim().toLowerCase();
            const filtered = SEED_DBRAIN_CAPSULES.filter((c) => {
                if (recallLobeFilter !== 'all' && c.lobe !== recallLobeFilter) return false;
                if (!q) return true;
                const hay = `${c.title} ${c.content} ${c.lobe} ${(c.tags || []).join(' ')}`.toLowerCase();
                return hay.includes(q) || q.split(/\s+/).some((tok) => tok.length >= 3 && hay.includes(tok));
            });
            setCapsules(filtered);
            setRecallStatus(`Recalled ${filtered.length} embedded DBRAIN-v1.3 capsules (serverless mode).`);
        }
    };

    // --- Deferred Validation Helpers (`validate-input-after-interaction`) ---
    const validateCapsuleField = (field, value) => {
        const trimmed = String(value || '').trim();
        if (field === 'did') {
            return DID_PATTERN.test(trimmed)
                ? ''
                : 'Enter a Chia DID starting with did:chia1 (lowercase alphanumeric, at least 19 chars).';
        }
        if (field === 'title') {
            return trimmed.length >= 3
                ? ''
                : 'Enter a capsule title of at least 3 characters.';
        }
        if (field === 'content') {
            return trimmed.length >= 8
                ? ''
                : 'Enter procedural or cognitive memory content of at least 8 characters.';
        }
        return '';
    };

    const handleCapBlur = (field, value) => {
        if (!capTouched[field]) return;
        const msg = validateCapsuleField(field, value);
        setCapErrors((prev) => ({ ...prev, [field]: msg }));
    };

    const handleCapChange = (field, value, setter) => {
        setter(value);
        setCapTouched((prev) => ({ ...prev, [field]: true }));
        if (capErrors[field] && !validateCapsuleField(field, value)) {
            setCapErrors((prev) => ({ ...prev, [field]: '' }));
        }
    };

    const handleAnchorSubmit = async (e) => {
        e.preventDefault();
        const didErr = validateCapsuleField('did', capAuthorDid);
        const titleErr = validateCapsuleField('title', capTitle);
        const contentErr = validateCapsuleField('content', capContent);
        const nextErrors = { did: didErr, title: titleErr, content: contentErr };
        setCapTouched({ did: true, title: true, content: true });
        setCapErrors(nextErrors);

        if (didErr) {
            didInputRef.current?.focus();
            return;
        }
        if (titleErr) {
            titleInputRef.current?.focus();
            return;
        }
        if (contentErr) {
            contentInputRef.current?.focus();
            return;
        }

        setIsAnchoring(true);
        setAnchorAnnouncement('');
        try {
            const res = await fetch(`${apiBase}/api/dbrain/remember`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    title: capTitle.trim(),
                    content: capContent.trim(),
                    lobe: capLobe,
                    store_id: capStoreId,
                    author_did: capAuthorDid.trim(),
                    tags: ['vast-farm', 'pos2', capLobe],
                }),
            });
            if (!res.ok) throw new Error('offline');
            const data = await res.json();
            setCapsules((prev) => [data.capsule, ...prev]);
            setCapTitle('');
            setCapContent('');
            setCapTouched({});
            setCapErrors({});
            setAnchorAnnouncement(
                `Anchored ${data.capsule.id} [${data.capsule.lobe}] into Chia DataLayer${
                    data.live_dbrain_anchored ? ' + live dbrain.to store!' : '!'
                }`
            );
            onRefreshDashboard?.();
        } catch {
            const minted = mintDbrainCapsuleClient({
                store_id: capStoreId,
                lobe: capLobe,
                title: capTitle.trim(),
                content: capContent.trim(),
                author_did: capAuthorDid.trim(),
                tags: ['serverless-dapp', capLobe],
                live_anchored: false,
            });
            setCapsules((prev) => [minted, ...prev]);
            setCapTitle('');
            setCapContent('');
            setCapTouched({});
            setCapErrors({});
            setAnchorAnnouncement(`Minted offline DBRAIN-v1.3 capsule ${minted.id} in serverless /dApp/ capsule.`);
        } finally {
            setIsAnchoring(false);
        }
    };

    const validateAgentField = (field, value) => {
        const trimmed = String(value || '').trim();
        if (field === 'did') {
            return DID_PATTERN.test(trimmed)
                ? ''
                : 'Enter a valid agent DID starting with did:chia1 (at least 19 characters).';
        }
        if (field === 'name') {
            return trimmed.length >= 3 ? '' : 'Enter an agent display name of at least 3 characters.';
        }
        return '';
    };

    const handleRegisterSubmit = async (e) => {
        e.preventDefault();
        const didErr = validateAgentField('did', regDid);
        const nameErr = validateAgentField('name', regName);
        setRegTouched({ did: true, name: true });
        setRegErrors({ did: didErr, name: nameErr });

        if (didErr) {
            regDidRef.current?.focus();
            return;
        }
        if (nameErr) {
            regNameRef.current?.focus();
            return;
        }

        setIsRegistering(true);
        setRegAnnouncement('');
        try {
            const res = await fetch(`${apiBase}/api/agents/register`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    did: regDid.trim(),
                    name: regName.trim(),
                    role: regRole,
                    launcher_id: regLauncherId.trim(),
                    dbrain_store_id: capStoreId,
                    royalty_bps: Number(regRoyaltyBps),
                }),
            });
            if (!res.ok) throw new Error('offline');
            const data = await res.json();
            setAgents((prev) => [data.agent, ...prev.filter((a) => a.agent_id !== data.agent.agent_id)]);
            setRegDid('');
            setRegName('');
            setRegTouched({});
            setRegErrors({});
            setRegAnnouncement(`Registered ${data.agent.name} (${data.agent.agent_id}) in Vast DataLayer Merkle tree.`);
            onRefreshDashboard?.();
        } catch {
            const fallbackAgent = {
                agent_id: `agent-${regDid.trim().slice(-8)}`,
                did: regDid.trim(),
                name: regName.trim(),
                role: regRole,
                launcher_id: regLauncherId.trim() || HERO_LAUNCHER_ID,
                dbrain_store_id: capStoreId,
                procedural_capsule_id: 'cap_chip0048_strength_tuner',
                endpoint_uri: `dig://${capStoreId.slice(2)}/agent`,
                partials_witnessed: 1,
                royalty_bps: Number(regRoyaltyBps),
                status: 'ACTIVE_QUORUM',
            };
            setAgents((prev) => [fallbackAgent, ...prev]);
            setRegDid('');
            setRegName('');
            setRegTouched({});
            setRegErrors({});
            setRegAnnouncement(`Registered ${fallbackAgent.name} in local serverless /dApp/ quorum.`);
        } finally {
            setIsRegistering(false);
        }
    };

    const royaltySplit = useMemo(
        () =>
            computeCitationRoyaltyClient({
                gross_pool_reward_mojos: Math.round(Number(royaltyRewardXch) * 1_000_000_000_000),
                agent_royalty_bps: Number(royaltyBps),
                invocation_count: Number(invocations),
            }),
        [royaltyRewardXch, royaltyBps, invocations]
    );

    const agentColumns = [
        {
            key: 'name',
            header: 'Autonomous Agent',
            isRowHeader: true,
            render: (a) => (
                <div>
                    <div className="font-bold text-white">{a.name}</div>
                    <div className="text-[10px] text-cyan-300 font-mono truncate max-w-[16rem]">{a.did}</div>
                </div>
            ),
        },
        {
            key: 'role',
            header: 'Swarm Role',
            render: (a) => (
                <span className="rounded border border-green-500/40 bg-green-500/10 px-2 py-0.5 text-[10px] uppercase text-green-300">
                    {a.role}
                </span>
            ),
        },
        {
            key: 'store',
            header: 'dBrain Store',
            render: (a) => (
                <code className="text-xs text-gray-300">{String(a.dbrain_store_id || '').slice(0, 14)}…</code>
            ),
        },
        {
            key: 'witnessed',
            header: 'Partials Witnessed',
            render: (a) => (
                <span className="text-green-300 font-bold">{(a.partials_witnessed || 0).toLocaleString()}</span>
            ),
        },
        {
            key: 'royalty',
            header: 'Skill Royalty',
            render: (a) => <span className="text-amber-300">{((a.royalty_bps || 0) / 100).toFixed(2)}%</span>,
        },
        {
            key: 'status',
            header: 'Quorum Status',
            render: (a) => (
                <span className="inline-flex items-center gap-1 text-[11px] text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {a.status}
                </span>
            ),
        },
    ];

    const describeAttr = (hintId, errorId, hasError) =>
        hasError ? `${hintId} ${errorId}` : hintId;

    return (
        <div className="space-y-8 font-mono">
            {/* Header & Live dbrain.to Connectivity Banner */}
            <section className={`rounded-sm border ${currentTheme.borderMuted} bg-black/75 p-6 space-y-5`}>
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-2 max-w-3xl">
                        <div className="inline-flex flex-wrap items-center gap-2 rounded border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 text-[11px] text-cyan-300">
                            <Brain className="h-3.5 w-3.5" />
                            <span>DBRAIN-v1.3 DECENTRALIZED CORTEX</span>
                            <span>•</span>
                            <span>CHIP-0059 + CHIP-0043 + CHIP-0028</span>
                        </div>
                        <h1 className="text-2xl sm:text-3xl font-black text-white">
                            Decentralized Agentic Pooling &amp; `dbrain.to` Cortex Swarm
                        </h1>
                        <p className="text-xs sm:text-sm text-gray-300 leading-relaxed">
                            Agents on Vast.Farm serve <strong>two complementary missions</strong> powered by{' '}
                            <strong className="text-cyan-300">`dbrain.to`</strong> (our shared decentralized 5-lobe memory
                            on Chia DataLayer + DIG Network): <strong>(1) Farmer Copilot Agents</strong> that debug your
                            harvester latency, tune `varDiff`, plan PoS 2.0 `create2` upgrades, and audit Merkle/Bag
                            payouts; and <strong>(2) Autonomous Pool Verifier Agents</strong> that witness `&lt;= 120s`
                            partials and Clear-Sign `CHIP-0043` payout trees so no single human pool admin is trusted.
                        </p>
                    </div>

                    <div className="rounded border border-white/15 bg-black/80 p-3.5 text-xs space-y-1.5 min-w-[16rem]">
                        <div className="flex items-center justify-between">
                            <span className="text-gray-400">dbrain.to Bridge:</span>
                            <span className={dbrainReachable ? 'text-green-400 font-bold' : 'text-amber-300 font-bold'}>
                                {dbrainReachable ? 'LIVE_K8S_MCP_CONNECTED' : 'EMBEDDED_DBRAIN_V1.3'}
                            </span>
                        </div>
                        <div className="flex items-center justify-between">
                            <span className="text-gray-400">Singleton Brains:</span>
                            <span className="text-cyan-300 font-bold">{stores.length} DataLayer Stores</span>
                        </div>
                        <div className="flex items-center justify-between">
                            <span className="text-gray-400">Verifier Quorum:</span>
                            <span className="text-green-300 font-bold">3-of-{agents.length} CHIP-0043 MIPS</span>
                        </div>
                    </div>
                </div>

                {/* Plain-English 3-Role Guide: Farmer Copilot vs dbrain.to Shared Brain vs Autonomous Pool */}
                <div className="grid grid-cols-1 gap-3 md:grid-cols-3 text-xs">
                    <div className="rounded border border-green-500/35 bg-green-950/20 p-4 space-y-1.5">
                        <div className="flex items-center gap-2 font-bold text-green-300">
                            <Wrench className="w-4 h-4" aria-hidden="true" />
                            <span>1. For Farmers: Debug &amp; Tune Your Rig</span>
                        </div>
                        <p className="text-gray-300 leading-relaxed">
                            Use the <strong>Farmer AI Diagnostic Copilot</strong> below — or connect Claude Desktop,
                            Cursor, or Antigravity to <code>/api/mcp</code> — to spot `&gt;8s` slow drives, tune
                            `varDiff`, optimize PoS 2.0 `create2` strength, and verify zero point-skimming.
                        </p>
                    </div>

                    <div className="rounded border border-cyan-500/35 bg-cyan-950/20 p-4 space-y-1.5">
                        <div className="flex items-center gap-2 font-bold text-cyan-300">
                            <Brain className="w-4 h-4" aria-hidden="true" />
                            <span>2. Why `dbrain.to` Matters: Shared Brain</span>
                        </div>
                        <p className="text-gray-300 leading-relaxed">
                            Instead of every farmer&apos;s AI starting with amnesia, <strong>`dbrain.to`</strong> stores
                            PQC-signed troubleshooting runbooks &amp; `CHIP-0048` skills in Chia DataLayer (`dig://`) so
                            every agent recalls proven fixes — and skill authors earn Citation-DAG royalties.
                        </p>
                    </div>

                    <div className="rounded border border-amber-500/35 bg-amber-950/20 p-4 space-y-1.5">
                        <div className="flex items-center gap-2 font-bold text-amber-300">
                            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                            <span>3. For the Pool: Autonomous Quorum</span>
                        </div>
                        <p className="text-gray-300 leading-relaxed">
                            Chia 3.0 `Secure-The-Bag` locks XCH without keys, while independent{' '}
                            <strong>`dbrain.to` Verifier Agents</strong> decentralize the pool operator itself by
                            witnessing `&lt;=120s` partials and co-signing `3-of-4` epoch bag roots.
                        </p>
                    </div>
                </div>

                {/* 4-Layer CHIP-0059 Decentralization Matrix */}
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {matrix.map((layer) => (
                        <div
                            key={layer.layer_id}
                            className="rounded border border-white/15 bg-white/[0.03] p-4 space-y-2"
                        >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <h2 className="text-xs sm:text-sm font-bold text-white">{layer.title}</h2>
                                <span
                                    className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                                        layer.serverless_dapp_capable
                                            ? 'bg-green-500/15 text-green-300 border border-green-500/40'
                                            : 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/40'
                                    }`}
                                >
                                    {layer.decentralization_mode}
                                </span>
                            </div>
                            <p className="text-[11px] text-gray-300 leading-relaxed">{layer.mechanism}</p>
                            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[10px] text-gray-400">
                                <code>{layer.reference_impl_source}</code>
                                <span>{(layer.chip_refs || []).join(' · ')}</span>
                            </div>
                        </div>
                    ))}
                </div>

                {/* Interactive M-of-N CHIP-0043 MIPS + CHIP-0028 Clear-Sign Quorum Simulator */}
                <div className="rounded border border-green-500/35 bg-green-950/20 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-bold uppercase text-green-300">
                            <ShieldCheck className="h-4 w-4" />
                            <span>Interactive CHIP-0059 Verifier Quorum + CHIP-0043 MIPS Vault Simulator</span>
                        </div>
                        <span className="text-[11px] text-gray-400">
                            Anti-Grinding Window: <code>partial_time_limit = 120s</code>
                        </span>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-4 items-end">
                        <div>
                            <label htmlFor="quorum-bag-select" className="block text-[11px] text-gray-300 mb-1">
                                Target Payout Bag
                            </label>
                            <select
                                id="quorum-bag-select"
                                name="bag_id"
                                value={selectedBagId}
                                onChange={(e) => setSelectedBagId(e.target.value)}
                                className="w-full rounded border border-white/20 bg-black px-3 py-2 text-xs text-white"
                            >
                                {(bags.length ? bags : [{ bag_id: 'bag-epoch-101', epoch: 101 }]).map((b) => (
                                    <option key={b.bag_id} value={b.bag_id}>
                                        {b.bag_id} (Epoch #{b.epoch})
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label htmlFor="quorum-sp-age" className="block text-[11px] text-gray-300 mb-1">
                                Signage-Point Age: <strong className="text-white">{spAgeSecs}s</strong>
                            </label>
                            <input
                                id="quorum-sp-age"
                                name="signage_point_age_secs"
                                type="range"
                                min={2}
                                max={150}
                                value={spAgeSecs}
                                onChange={(e) => setSpAgeSecs(Number(e.target.value))}
                                className="w-full accent-green-500"
                            />
                        </div>

                        <div>
                            <label htmlFor="quorum-m-threshold" className="block text-[11px] text-gray-300 mb-1">
                                MIPS Threshold (M-of-{agents.length}): <strong className="text-white">{quorumThreshold}</strong>
                            </label>
                            <input
                                id="quorum-m-threshold"
                                name="quorum_threshold"
                                type="range"
                                min={1}
                                max={Math.max(1, agents.length)}
                                value={quorumThreshold}
                                onChange={(e) => setQuorumThreshold(Number(e.target.value))}
                                className="w-full accent-cyan-400"
                            />
                        </div>

                        <button
                            type="button"
                            onClick={handleQuorumAttest}
                            className="inline-flex items-center justify-center gap-2 rounded-sm bg-green-500 px-4 py-2.5 text-xs font-black uppercase text-black hover:bg-green-400"
                        >
                            <Lock className="h-3.5 w-3.5" />
                            <span>Attest Clear-Sign Bag</span>
                        </button>
                    </div>

                    {attestError && (
                        <div
                            role="alert"
                            className="flex items-center gap-2 rounded border border-red-500/50 bg-red-950/40 px-3 py-2 text-xs text-red-200"
                        >
                            <AlertTriangle className="h-4 w-4 shrink-0 text-red-400" />
                            <span>{attestError}</span>
                        </div>
                    )}
                </div>
            </section>

            {/* Interactive Farmer AI Diagnostic Copilot & External MCP Connector */}
            {targetFarmer && farmDiagnostics && (
                <MatrixWindow
                    path={`root@vast-farm:~/agents/farm_doctor --launcher ${targetFarmer.launcher_id.slice(0, 14)}`}
                    title="FARMER_AI_DIAGNOSTIC_COPILOT_AND_MCP_BRIDGE"
                    subtitle="Live 4-point harvester latency, varDiff, Chia 3.0 PoS 2.0 & Merkle payout debugger powered by Vast.Farm telemetry + dbrain.to procedural playbooks"
                    rightBadge="READ-ONLY · ZERO WALLET KEYS NEEDED"
                >
                    <div className="space-y-4 text-xs">
                        {/* Farm Selector Strip + Re-Run Button */}
                        <div className="flex flex-wrap items-center justify-between gap-3 rounded border border-green-500/25 bg-black/80 p-3">
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="text-[10px] font-bold uppercase text-gray-400">Auditing Farm:</span>
                                {(allFarmers.length ? allFarmers : dashboard?.top_farmers || [])
                                    .slice(0, 5)
                                    .map((f) => {
                                        const isSel = f.launcher_id === targetFarmer.launcher_id;
                                        return (
                                            <button
                                                key={f.launcher_id}
                                                type="button"
                                                aria-pressed={isSel}
                                                onClick={() => onSelectFarmer?.(f.launcher_id)}
                                                className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 text-[11px] ${
                                                    isSel
                                                        ? 'border-green-400 bg-green-500/20 text-green-200 font-bold'
                                                        : 'border-white/15 bg-black text-gray-300 hover:border-green-500/40'
                                                }`}
                                            >
                                                <PixelAvatar farmerId={f.launcher_id} size={16} />
                                                <span>{f.display_name}</span>
                                            </button>
                                        );
                                    })}
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => setAuditRunCount((c) => c + 1)}
                                    className="inline-flex items-center gap-1.5 rounded-xs bg-green-500 px-3 py-1.5 font-bold uppercase text-black hover:bg-green-400"
                                >
                                    <Activity className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>Re-Run Farm Audit</span>
                                </button>
                                {onNavigateFarmer && (
                                    <button
                                        type="button"
                                        onClick={onNavigateFarmer}
                                        className="inline-flex items-center gap-1 rounded-xs border border-cyan-500/45 bg-cyan-500/10 px-3 py-1.5 font-bold uppercase text-cyan-200 hover:bg-cyan-500/20"
                                    >
                                        <HardDrive className="w-3.5 h-3.5" aria-hidden="true" />
                                        <span>Open Farmer Hub →</span>
                                    </button>
                                )}
                            </div>
                        </div>

                        {/* 4 Actionable Diagnostic Findings */}
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            {/* Finding 1: Harvester Latency */}
                            <div className="rounded border border-white/15 bg-black/80 p-4 space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="font-bold text-white">
                                        1. Harvester Proof-Time &amp; I/O Latency
                                    </span>
                                    <span
                                        className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                                            farmDiagnostics.critCount > 0
                                                ? 'bg-red-500/20 text-red-300 border border-red-500/40'
                                                : 'bg-green-500/15 text-green-300 border border-green-500/40'
                                        }`}
                                    >
                                        {farmDiagnostics.critCount > 0 ? 'TUNE_STORAGE_IO' : 'HEALTHY (<5s AVG)'}
                                    </span>
                                </div>
                                <p className="text-gray-300 leading-relaxed">
                                    Slowest node:{' '}
                                    <code className="text-cyan-300">
                                        {farmDiagnostics.slowest?.harvester_id || 'nvme-rack-a-1'} (
                                        {farmDiagnostics.slowest?.proof_time_s || 0.99}s avg)
                                    </code>
                                    . 24h tail spikes: <strong>{farmDiagnostics.warnCount}</strong> in 8–16s WARN band,{' '}
                                    <strong>{farmDiagnostics.critCount}</strong> in &gt;16s CRIT band (Chia signage limit
                                    is 28s).
                                </p>
                                <div className="rounded bg-white/[0.04] p-2.5 text-[11px] text-cyan-200">
                                    <strong>dbrain.to Playbook:</strong> Enable <code>parallel_read: true</code> in{' '}
                                    <code>config.yaml</code>, disable USB/SAS spin-down (`hdparm -S 0`), and keep plot
                                    directory scans at `&gt;= 120s` to prevent lookup stalls.
                                </div>
                            </div>

                            {/* Finding 2: varDiff Sub-Slot Tuning */}
                            <div className="rounded border border-white/15 bg-black/80 p-4 space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="font-bold text-white">2. `varDiff` Partial Cadence Check</span>
                                    <span
                                        className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                                            farmDiagnostics.diffNeedsTune
                                                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                                                : 'bg-green-500/15 text-green-300 border border-green-500/40'
                                        }`}
                                    >
                                        {farmDiagnostics.diffNeedsTune ? 'ADJUST_SUGGESTED' : 'OPTIMAL_VARDIFF'}
                                    </span>
                                </div>
                                <p className="text-gray-300 leading-relaxed">
                                    Current difficulty is <strong className="text-amber-300">{farmDiagnostics.curDiff}</strong>{' '}
                                    for <strong>{targetFarmer.effective_tib} TiB</strong> effective space. Ideal target
                                    for smooth 24h point variance (~14 partials/hr) is{' '}
                                    <strong className="text-green-300">{farmDiagnostics.recommendedDiff}</strong>.
                                </p>
                                <div className="rounded bg-white/[0.04] p-2.5 text-[11px] text-gray-300">
                                    <strong>Action:</strong>{' '}
                                    {farmDiagnostics.diffNeedsTune
                                        ? `Set Suggested Difficulty to ${farmDiagnostics.recommendedDiff} in Farmer Hub (PUT /v2/farmer) to balance CPU load and reward smoothness.`
                                        : 'No change needed — your partial cadence is right inside the CHIP-0059 sweet spot.'}
                                </div>
                            </div>

                            {/* Finding 3: Chia 3.0 PoS 2.0 Migration Gain */}
                            <div className="rounded border border-white/15 bg-black/80 p-4 space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="font-bold text-white">
                                        3. Chia 3.0 PoS 2.0 (`CHIP-0048`) Upgrade Advisor
                                    </span>
                                    <span className="rounded bg-cyan-500/15 border border-cyan-500/40 px-2 py-0.5 text-[10px] font-bold text-cyan-300">
                                        {farmDiagnostics.pos1Pts > 0
                                            ? `+${farmDiagnostics.estGainTib} TIB GAIN AVAILABLE`
                                            : '100% POS 2.0 NATIVE'}
                                    </span>
                                </div>
                                <p className="text-gray-300 leading-relaxed">
                                    {farmDiagnostics.pos1Pts > 0 ? (
                                        <>
                                            Detected <strong>{farmDiagnostics.pos1Pts.toLocaleString()} pts</strong> from
                                            legacy `k32` PoS 1.0 plots (~{farmDiagnostics.estLegacyRawTib} TiB raw).
                                            Re-plotting those drives to PoS 2.0 `k28 s=16` unlocks{' '}
                                            <strong className="text-green-300">+{farmDiagnostics.estGainTib} TiB</strong>{' '}
                                            extra effective pool weight on the exact same disks!
                                        </>
                                    ) : (
                                        <>
                                            100% of your 24h partials use Chia 3.0 Proof-of-Space 2.0 (
                                            <code>k{targetFarmer.preferred_k_size} · s={targetFarmer.avg_plot_strength}</code>
                                            ) — maximum compression-resistance bonus active!
                                        </>
                                    )}
                                </p>
                                <div className="flex flex-wrap items-center justify-between gap-2 rounded bg-black p-2 border border-white/10">
                                    <code className="text-[10px] text-green-300 truncate max-w-[18rem]">
                                        {farmDiagnostics.create2Cli}
                                    </code>
                                    <CopyButton
                                        text={farmDiagnostics.create2Cli}
                                        label="Copy create2"
                                        ariaLabel="Copy recommended chia plots create2 command"
                                    />
                                </div>
                            </div>

                            {/* Finding 4: Zero-Trust Merkle & Payout Bag Audit */}
                            <div className="rounded border border-white/15 bg-black/80 p-4 space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="font-bold text-white">
                                        4. DataLayer Merkle &amp; `Secure-The-Bag` Audit
                                    </span>
                                    <span className="rounded bg-green-500/15 border border-green-500/40 px-2 py-0.5 text-[10px] font-bold text-green-300">
                                        {farmerProofVerified ? 'SHA256_ROOT_VERIFIED' : 'CAPSULE_READY'}
                                    </span>
                                </div>
                                <p className="text-gray-300 leading-relaxed">
                                    Your `farmer/{targetFarmer.launcher_id.slice(0, 10)}…` balance hashes cleanly into
                                    DataLayer Root <code>{String(dlRoot).slice(0, 16)}…</code> with{' '}
                                    <strong className="text-amber-300">{farmDiagnostics.bagCount}</strong> epoch{' '}
                                    <code>Secure-The-Bag</code> coin-tree allocations available for self-custody unwind.
                                </p>
                                {onNavigateBags && (
                                    <button
                                        type="button"
                                        onClick={onNavigateBags}
                                        className="text-[11px] font-bold text-cyan-300 underline decoration-dotted hover:text-cyan-200"
                                    >
                                        Inspect &amp; Unwind Claimable Bags →
                                    </button>
                                )}
                            </div>
                        </div>

                        {/* Connect External AI Agent (Claude Desktop / Cursor / Antigravity MCP) */}
                        <section className="vast-accordion" aria-label="External AI Agent MCP Setup">
                            <details>
                                <summary>
                                    Connect Your Own AI Agent (Claude Desktop, Cursor, Antigravity or Cron Bot) via MCP
                                </summary>
                                <div className="px-4 pb-4 pt-2 space-y-3 text-gray-300">
                                    <p className="leading-relaxed">
                                        Add Vast.Farm&apos;s read-only Model Context Protocol (`2025-03-26`) server and{' '}
                                        <code>dbrain.to</code> to your AI client&apos;s <code>mcp.json</code>. Your agent
                                        can monitor your farm 24/7, diagnose proof-time spikes, verify Merkle proofs, and
                                        recall community tuning playbooks — <strong>using zero private keys</strong>:
                                    </p>
                                    <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                                        <figure className="space-y-1.5">
                                            <div className="flex items-center justify-between">
                                                <figcaption id="mcp-cfg-cap" className="text-[11px] font-bold text-green-300">
                                                    1. Paste into `mcp.json` (Claude / Cursor / Antigravity)
                                                </figcaption>
                                                <CopyButton
                                                    text={mcpClientConfigJson}
                                                    label="Copy mcp.json"
                                                    ariaLabel="Copy MCP client configuration JSON"
                                                />
                                            </div>
                                            <pre
                                                role="region"
                                                aria-labelledby="mcp-cfg-cap"
                                                tabIndex={0}
                                                className="vast-code-block"
                                            >
                                                <code>{mcpClientConfigJson}</code>
                                            </pre>
                                        </figure>

                                        <figure className="space-y-1.5">
                                            <div className="flex items-center justify-between">
                                                <figcaption id="mcp-prompt-cap" className="text-[11px] font-bold text-cyan-300">
                                                    2. Ask Your Agent This Farm-Debugging Prompt
                                                </figcaption>
                                                <CopyButton
                                                    text={farmerAgentPrompt}
                                                    label="Copy Prompt"
                                                    ariaLabel="Copy farmer debugging prompt"
                                                />
                                            </div>
                                            <pre
                                                role="region"
                                                aria-labelledby="mcp-prompt-cap"
                                                tabIndex={0}
                                                className="vast-code-block whitespace-pre-wrap"
                                            >
                                                <code>{farmerAgentPrompt}</code>
                                            </pre>
                                        </figure>
                                    </div>
                                </div>
                            </details>
                        </section>
                    </div>
                </MatrixWindow>
            )}

            {/* Accessible Tabs: 5-Lobe Cortex, Agent Swarm Registry, Citation-DAG Royalties */}
            <section className={`rounded-sm border ${currentTheme.borderMuted} bg-black/70 p-6`}>
                <AccessibleTabs
                    label="dbrain.to Decentralized Agentic Pooling Sections"
                    activeId={activeSubTab}
                    onChange={setActiveSubTab}
                    tabs={[
                        {
                            id: 'cortex',
                            label: '01 // 5-Lobe dBrain Cortex & Recall',
                            render: () => (
                                <div className="space-y-6">
                                    {/* Live Singleton Stores */}
                                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                                        {stores.map((st) => (
                                            <div
                                                key={st.storeId}
                                                className="rounded border border-white/15 bg-black/60 p-3.5 space-y-1.5 text-xs"
                                            >
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="font-bold text-white">{st.name}</span>
                                                    <span className="text-[10px] text-cyan-300">Gen #{st.generation}</span>
                                                </div>
                                                <div className="text-[11px] text-gray-400 truncate">
                                                    Store: <code className="text-gray-200">{st.storeId}</code>
                                                </div>
                                                <div className="flex items-center justify-between gap-2 pt-1">
                                                    <span className="text-[10px] text-green-300">
                                                        {st.mirrorNodes || 38} DIG Mirrors · {st.subscriberAgents || 14} Agents
                                                    </span>
                                                    <CopyButton
                                                        text={st.digUri || st.storeId}
                                                        label="Copy DIG URI"
                                                        ariaLabel={`Copy DIG URI for ${st.name}`}
                                                    />
                                                </div>
                                            </div>
                                        ))}
                                    </div>

                                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                                        {/* Left: <search> Recall + Capsule Stream */}
                                        <div className="lg:col-span-7 space-y-4">
                                            <h3 id="dbrain-recall-heading" className="text-sm font-bold uppercase text-cyan-300">
                                                Search &amp; Recall `DBRAIN-v1.3` Pooling Capsules
                                            </h3>

                                            <search>
                                                <form
                                                    action="/api/dbrain/recall"
                                                    method="GET"
                                                    aria-labelledby="dbrain-recall-heading"
                                                    onSubmit={handleRecallSubmit}
                                                    className="rounded border border-white/15 bg-white/[0.02] p-4 space-y-3"
                                                >
                                                    <div>
                                                        <label
                                                            htmlFor="dbrain-recall-query"
                                                            className="block text-xs font-bold text-gray-200 mb-1"
                                                        >
                                                            Semantic / Keyword Recall Query
                                                        </label>
                                                        <div className="flex flex-wrap gap-2">
                                                            <input
                                                                id="dbrain-recall-query"
                                                                name="query"
                                                                type="search"
                                                                value={recallQuery}
                                                                onChange={(e) => setRecallQuery(e.target.value)}
                                                                autoCorrect="off"
                                                                autoCapitalize="none"
                                                                spellCheck={false}
                                                                enterKeyHint="search"
                                                                className="flex-1 min-w-[14rem] rounded border border-white/25 bg-black px-3 py-2 text-xs text-white"
                                                            />
                                                            <button
                                                                type="submit"
                                                                className="inline-flex items-center gap-1.5 rounded bg-cyan-500 px-4 py-2 text-xs font-black uppercase text-black hover:bg-cyan-400"
                                                            >
                                                                <Search className="h-3.5 w-3.5" />
                                                                <span>Recall Capsules</span>
                                                            </button>
                                                        </div>
                                                    </div>

                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                        {['all', ...DBRAIN_COGNITIVE_LOBES.map((l) => l.id)].map((lobeId) => (
                                                            <button
                                                                key={lobeId}
                                                                type="button"
                                                                onClick={() => setRecallLobeFilter(lobeId)}
                                                                aria-pressed={recallLobeFilter === lobeId}
                                                                className={`rounded px-2.5 py-1 text-[10px] uppercase ${
                                                                    recallLobeFilter === lobeId
                                                                        ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/50 font-bold'
                                                                        : 'bg-white/5 text-gray-400 hover:text-white'
                                                                }`}
                                                            >
                                                                {lobeId}
                                                            </button>
                                                        ))}
                                                    </div>
                                                </form>
                                            </search>

                                            {recallStatus && (
                                                <p role="status" className="text-[11px] text-green-300">
                                                    {recallStatus}
                                                </p>
                                            )}

                                            <div className="space-y-3">
                                                {capsules.map((cap) => (
                                                    <article
                                                        key={cap.id}
                                                        className="rounded border border-white/15 bg-black/80 p-4 space-y-2"
                                                    >
                                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                                            <span className="rounded bg-green-500/15 border border-green-500/40 px-2 py-0.5 text-[10px] font-bold uppercase text-green-300">
                                                                {cap.lobe}
                                                            </span>
                                                            <code className="text-[10px] text-gray-400">
                                                                {cap.bpc_envelope || cap.id}
                                                            </code>
                                                        </div>
                                                        <h4 className="text-sm font-bold text-white">{cap.title}</h4>
                                                        <p className="text-xs text-gray-300 leading-relaxed">{cap.content}</p>
                                                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[10px] text-gray-400">
                                                            <span className="truncate max-w-[20rem]">
                                                                Clear-Sign: <code>{cap.clear_signature?.domain || 'CHIP-0028'}</code>
                                                            </span>
                                                            <span className="text-cyan-300">{cap.dig_urn || cap.id}</span>
                                                        </div>
                                                    </article>
                                                ))}

                                                {remoteCapsules.slice(0, 3).map((rc, idx) => (
                                                    <article
                                                        key={rc.id || `remote-${idx}`}
                                                        className="rounded border border-cyan-500/30 bg-cyan-950/15 p-4 space-y-1.5"
                                                    >
                                                        <div className="flex items-center justify-between text-[10px] text-cyan-300">
                                                            <span>LIVE_DBRAIN_CAPSULE · {rc.lobe || 'semantic'}</span>
                                                            <code>{rc.id}</code>
                                                        </div>
                                                        <h4 className="text-xs font-bold text-white">{rc.title}</h4>
                                                        <p className="text-[11px] text-gray-300">{rc.content || rc.summary}</p>
                                                    </article>
                                                ))}
                                            </div>
                                        </div>

                                        {/* Right: POST Anchor DBRAIN-v1.3 Capsule Form */}
                                        <div className="lg:col-span-5">
                                            <div className="rounded border border-green-500/30 bg-black/80 p-5 space-y-4">
                                                <h3 id="dbrain-anchor-heading" className="text-sm font-bold uppercase text-green-300">
                                                    Mint &amp; Anchor `DBRAIN-v1.3` Capsule
                                                </h3>

                                                <form
                                                    action="/api/dbrain/remember"
                                                    method="POST"
                                                    aria-labelledby="dbrain-anchor-heading"
                                                    noValidate
                                                    onSubmit={handleAnchorSubmit}
                                                    className="space-y-4"
                                                >
                                                    {/* 5 Mutually Exclusive Options -> Visible Radio Buttons inside <fieldset> + <legend> */}
                                                    <fieldset className="rounded border border-white/15 p-3 space-y-2">
                                                        <legend className="px-1 text-xs font-bold text-gray-200">
                                                            Cognitive Lobe (5-Lobe Cortex) *
                                                        </legend>
                                                        <div className="space-y-1.5">
                                                            {DBRAIN_COGNITIVE_LOBES.map((lobe) => {
                                                                const radioId = `lobe-radio-${lobe.id}`;
                                                                return (
                                                                    <div key={lobe.id} className="flex items-center gap-2">
                                                                        <input
                                                                            type="radio"
                                                                            id={radioId}
                                                                            name="lobe"
                                                                            value={lobe.id}
                                                                            checked={capLobe === lobe.id}
                                                                            onChange={(e) => setCapLobe(e.target.value)}
                                                                            className="accent-green-500"
                                                                        />
                                                                        <label htmlFor={radioId} className="text-xs text-gray-200 cursor-pointer">
                                                                            <strong>{lobe.label}</strong>{' '}
                                                                            <span className="text-gray-400">— {lobe.hint}</span>
                                                                        </label>
                                                                    </div>
                                                                );
                                                            })}
                                                        </div>
                                                    </fieldset>

                                                    <div>
                                                        <label htmlFor="capsule-store-id" className="block text-xs font-bold text-gray-200 mb-1">
                                                            Target `dbrain.to` Singleton Store
                                                        </label>
                                                        <select
                                                            id="capsule-store-id"
                                                            name="store_id"
                                                            value={capStoreId}
                                                            onChange={(e) => setCapStoreId(e.target.value)}
                                                            className="w-full rounded border border-white/25 bg-black px-3 py-2 text-xs text-white"
                                                        >
                                                            {stores.map((s) => (
                                                                <option key={s.storeId} value={s.storeId}>
                                                                    {s.slug || s.name} ({s.storeId.slice(0, 12)}…)
                                                                </option>
                                                            ))}
                                                        </select>
                                                    </div>

                                                    <div>
                                                        <label htmlFor="capsule-author-did" className="block text-xs font-bold text-gray-200">
                                                            Author Agent DID <span aria-hidden="true">*</span>
                                                        </label>
                                                        <span id="capsule-did-hint" className="vast-field-hint">
                                                            Format: did:chia1... (identifier auto-correction disabled)
                                                        </span>
                                                        <input
                                                            ref={didInputRef}
                                                            id="capsule-author-did"
                                                            name="author_did"
                                                            type="text"
                                                            required
                                                            value={capAuthorDid}
                                                            onChange={(e) => handleCapChange('did', e.target.value, setCapAuthorDid)}
                                                            onBlur={(e) => handleCapBlur('did', e.target.value)}
                                                            autoCorrect="off"
                                                            autoCapitalize="none"
                                                            spellCheck={false}
                                                            aria-invalid={capErrors.did ? 'true' : 'false'}
                                                            aria-describedby={describeAttr(
                                                                'capsule-did-hint',
                                                                'capsule-did-error',
                                                                Boolean(capErrors.did)
                                                            )}
                                                            className={`w-full rounded border border-white/25 bg-black px-3 py-2 text-xs text-white ${
                                                                capErrors.did ? 'user-invalid-fallback' : ''
                                                            }`}
                                                        />
                                                        <div id="capsule-did-error" className="vast-field-error">
                                                            <span role="img" aria-label="Error">⚠</span> {capErrors.did}
                                                        </div>
                                                    </div>

                                                    <div>
                                                        <label htmlFor="capsule-title" className="block text-xs font-bold text-gray-200">
                                                            Capsule Title <span aria-hidden="true">*</span>
                                                        </label>
                                                        <span id="capsule-title-hint" className="vast-field-hint">
                                                            Minimum 3 characters describing the pooling skill or epoch memory.
                                                        </span>
                                                        <input
                                                            ref={titleInputRef}
                                                            id="capsule-title"
                                                            name="title"
                                                            type="text"
                                                            required
                                                            minLength={3}
                                                            value={capTitle}
                                                            onChange={(e) => handleCapChange('title', e.target.value, setCapTitle)}
                                                            onBlur={(e) => handleCapBlur('title', e.target.value)}
                                                            aria-invalid={capErrors.title ? 'true' : 'false'}
                                                            aria-describedby={describeAttr(
                                                                'capsule-title-hint',
                                                                'capsule-title-error',
                                                                Boolean(capErrors.title)
                                                            )}
                                                            className={`w-full rounded border border-white/25 bg-black px-3 py-2 text-xs text-white ${
                                                                capErrors.title ? 'user-invalid-fallback' : ''
                                                            }`}
                                                        />
                                                        <div id="capsule-title-error" className="vast-field-error">
                                                            <span role="img" aria-label="Error">⚠</span> {capErrors.title}
                                                        </div>
                                                    </div>

                                                    <div>
                                                        <label htmlFor="capsule-content" className="block text-xs font-bold text-gray-200">
                                                            Capsule Memory Payload <span aria-hidden="true">*</span>
                                                        </label>
                                                        <span id="capsule-content-hint" className="vast-field-hint">
                                                            Minimum 8 characters; signed with CHIP-0028 Clear-Sign + WOTS+ PQC.
                                                        </span>
                                                        <textarea
                                                            ref={contentInputRef}
                                                            id="capsule-content"
                                                            name="content"
                                                            rows={3}
                                                            required
                                                            minLength={8}
                                                            value={capContent}
                                                            onChange={(e) => handleCapChange('content', e.target.value, setCapContent)}
                                                            onBlur={(e) => handleCapBlur('content', e.target.value)}
                                                            aria-invalid={capErrors.content ? 'true' : 'false'}
                                                            aria-describedby={describeAttr(
                                                                'capsule-content-hint',
                                                                'capsule-content-error',
                                                                Boolean(capErrors.content)
                                                            )}
                                                            className={`w-full rounded border border-white/25 bg-black px-3 py-2 text-xs text-white ${
                                                                capErrors.content ? 'user-invalid-fallback' : ''
                                                            }`}
                                                        />
                                                        <div id="capsule-content-error" className="vast-field-error">
                                                            <span role="img" aria-label="Error">⚠</span> {capErrors.content}
                                                        </div>
                                                    </div>

                                                    <button
                                                        type="submit"
                                                        disabled={isAnchoring}
                                                        className="w-full rounded-sm bg-green-500 px-4 py-2.5 text-xs font-black uppercase text-black hover:bg-green-400 disabled:opacity-60"
                                                    >
                                                        {isAnchoring ? 'Anchoring Capsule…' : 'Anchor DBRAIN-v1.3 Capsule'}
                                                    </button>

                                                    {anchorAnnouncement && (
                                                        <p role="status" className="text-xs text-green-300">
                                                            {anchorAnnouncement}
                                                        </p>
                                                    )}
                                                </form>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ),
                        },
                        {
                            id: 'registry',
                            label: '02 // Autonomous Agent Swarm & Registration',
                            render: () => (
                                <div className="space-y-6">
                                    <ResponsiveTable
                                        caption="Decentralized dBrain Pooling Agents"
                                        columns={agentColumns}
                                        rows={agents}
                                        getRowKey={(r) => r.agent_id}
                                    />

                                    <div className="rounded border border-white/15 bg-black/80 p-5 max-w-2xl space-y-4">
                                        <h3 id="register-agent-heading" className="text-sm font-bold uppercase text-green-300">
                                            Register Autonomous dApp / Verifier Agent (`did:chia1...`)
                                        </h3>
                                        <form
                                            action="/api/agents/register"
                                            method="POST"
                                            aria-labelledby="register-agent-heading"
                                            noValidate
                                            onSubmit={handleRegisterSubmit}
                                            className="space-y-4"
                                        >
                                            <div>
                                                <label htmlFor="reg-agent-did" className="block text-xs font-bold text-gray-200">
                                                    Chia Decentralized Identifier (DID) <span aria-hidden="true">*</span>
                                                </label>
                                                <span id="reg-did-hint" className="vast-field-hint">
                                                    Format: did:chia1... (anchored to PlotNFT / DataLayer singleton)
                                                </span>
                                                <input
                                                    ref={regDidRef}
                                                    id="reg-agent-did"
                                                    name="did"
                                                    type="text"
                                                    required
                                                    value={regDid}
                                                    onChange={(e) => {
                                                        const v = e.target.value;
                                                        setRegDid(v);
                                                        setRegTouched((p) => ({ ...p, did: true }));
                                                        if (regErrors.did && !validateAgentField('did', v)) {
                                                            setRegErrors((p) => ({ ...p, did: '' }));
                                                        }
                                                    }}
                                                    onBlur={(e) => {
                                                        if (regTouched.did) {
                                                            setRegErrors((p) => ({
                                                                ...p,
                                                                did: validateAgentField('did', e.target.value),
                                                            }));
                                                        }
                                                    }}
                                                    autoCorrect="off"
                                                    autoCapitalize="none"
                                                    spellCheck={false}
                                                    aria-invalid={regErrors.did ? 'true' : 'false'}
                                                    aria-describedby={describeAttr(
                                                        'reg-did-hint',
                                                        'reg-did-error',
                                                        Boolean(regErrors.did)
                                                    )}
                                                    className={`w-full rounded border border-white/25 bg-black px-3 py-2 text-xs text-white ${
                                                        regErrors.did ? 'user-invalid-fallback' : ''
                                                    }`}
                                                />
                                                <div id="reg-did-error" className="vast-field-error">
                                                    <span role="img" aria-label="Error">⚠</span> {regErrors.did}
                                                </div>
                                            </div>

                                            <div>
                                                <label htmlFor="reg-agent-name" className="block text-xs font-bold text-gray-200">
                                                    Agent Handle / Name <span aria-hidden="true">*</span>
                                                </label>
                                                <span id="reg-name-hint" className="vast-field-hint">
                                                    Minimum 3 characters (e.g., Serverless DIG Verifier #5).
                                                </span>
                                                <input
                                                    ref={regNameRef}
                                                    id="reg-agent-name"
                                                    name="name"
                                                    type="text"
                                                    required
                                                    minLength={3}
                                                    value={regName}
                                                    onChange={(e) => {
                                                        const v = e.target.value;
                                                        setRegName(v);
                                                        setRegTouched((p) => ({ ...p, name: true }));
                                                        if (regErrors.name && !validateAgentField('name', v)) {
                                                            setRegErrors((p) => ({ ...p, name: '' }));
                                                        }
                                                    }}
                                                    onBlur={(e) => {
                                                        if (regTouched.name) {
                                                            setRegErrors((p) => ({
                                                                ...p,
                                                                name: validateAgentField('name', e.target.value),
                                                            }));
                                                        }
                                                    }}
                                                    aria-invalid={regErrors.name ? 'true' : 'false'}
                                                    aria-describedby={describeAttr(
                                                        'reg-name-hint',
                                                        'reg-name-error',
                                                        Boolean(regErrors.name)
                                                    )}
                                                    className={`w-full rounded border border-white/25 bg-black px-3 py-2 text-xs text-white ${
                                                        regErrors.name ? 'user-invalid-fallback' : ''
                                                    }`}
                                                />
                                                <div id="reg-name-error" className="vast-field-error">
                                                    <span role="img" aria-label="Error">⚠</span> {regErrors.name}
                                                </div>
                                            </div>

                                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                                <div>
                                                    <label htmlFor="reg-agent-launcher" className="block text-xs font-bold text-gray-200 mb-1">
                                                        PlotNFT Launcher ID
                                                    </label>
                                                    <input
                                                        id="reg-agent-launcher"
                                                        name="launcher_id"
                                                        type="text"
                                                        value={regLauncherId}
                                                        onChange={(e) => setRegLauncherId(e.target.value)}
                                                        autoCorrect="off"
                                                        autoCapitalize="none"
                                                        spellCheck={false}
                                                        className="w-full rounded border border-white/25 bg-black px-3 py-2 text-xs text-white"
                                                    />
                                                </div>

                                                <div>
                                                    <label htmlFor="reg-agent-royalty" className="block text-xs font-bold text-gray-200 mb-1">
                                                        Procedural Skill Royalty: {(regRoyaltyBps / 100).toFixed(2)}%
                                                    </label>
                                                    <input
                                                        id="reg-agent-royalty"
                                                        name="royalty_bps"
                                                        type="range"
                                                        min={0}
                                                        max={250}
                                                        step={5}
                                                        value={regRoyaltyBps}
                                                        onChange={(e) => setRegRoyaltyBps(Number(e.target.value))}
                                                        className="w-full accent-green-500"
                                                    />
                                                </div>
                                            </div>

                                            <fieldset className="rounded border border-white/15 p-3 space-y-1.5">
                                                <legend className="px-1 text-xs font-bold text-gray-200">
                                                    Autonomous Agent Role
                                                </legend>
                                                {[
                                                    { id: 'pos2_verifier', label: 'PoS 2.0 Verifier Quorum Signer (< 120s)' },
                                                    { id: 'harvester_optimizer', label: 'dApp Harvester Optimizer (CHIP-0048)' },
                                                    { id: 'bag_unwinder', label: 'Permissionless Secure-The-Bag Unwinder' },
                                                    { id: 'datalayer_mirror', label: 'DataLayer + DIG Archive Mirror' },
                                                ].map((r) => (
                                                    <div key={r.id} className="flex items-center gap-2">
                                                        <input
                                                            type="radio"
                                                            id={`role-${r.id}`}
                                                            name="role"
                                                            value={r.id}
                                                            checked={regRole === r.id}
                                                            onChange={(e) => setRegRole(e.target.value)}
                                                            className="accent-cyan-400"
                                                        />
                                                        <label htmlFor={`role-${r.id}`} className="text-xs text-gray-200 cursor-pointer">
                                                            {r.label}
                                                        </label>
                                                    </div>
                                                ))}
                                            </fieldset>

                                            <button
                                                type="submit"
                                                disabled={isRegistering}
                                                className="rounded-sm bg-green-500 px-5 py-2.5 text-xs font-black uppercase text-black hover:bg-green-400 disabled:opacity-60"
                                            >
                                                {isRegistering ? 'Registering Agent…' : 'Register Autonomous Agent'}
                                            </button>

                                            {regAnnouncement && (
                                                <p role="status" className="text-xs text-green-300">
                                                    {regAnnouncement}
                                                </p>
                                            )}
                                        </form>
                                    </div>
                                </div>
                            ),
                        },
                        {
                            id: 'royalties',
                            label: '03 // Citation-DAG Procedural Skill Royalties',
                            render: () => (
                                <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                                    <div className="rounded border border-white/15 bg-black/80 p-5 space-y-4">
                                        <h3 className="text-sm font-bold uppercase text-amber-300">
                                            60 / 25 / 10 / 5 Recursive Citation-DAG Royalty Simulator
                                        </h3>
                                        <p className="text-xs text-gray-300 leading-relaxed">
                                            When autonomous harvesters invoke procedural skills anchored on `dbrain.to`
                                            (such as `CHIP-0048` adaptive strength tuning), optional skill royalties split
                                            deterministically across the Citation-DAG with zero mojo rounding loss.
                                        </p>

                                        <div className="space-y-3">
                                            <div>
                                                <label htmlFor="roy-xch" className="block text-xs text-gray-200 mb-1">
                                                    Epoch Block Reward: <strong>{royaltyRewardXch} XCH</strong>
                                                </label>
                                                <input
                                                    id="roy-xch"
                                                    type="range"
                                                    min={0.25}
                                                    max={4.0}
                                                    step={0.125}
                                                    value={royaltyRewardXch}
                                                    onChange={(e) => setRoyaltyRewardXch(Number(e.target.value))}
                                                    className="w-full accent-amber-400"
                                                />
                                            </div>

                                            <div>
                                                <label htmlFor="roy-bps" className="block text-xs text-gray-200 mb-1">
                                                    Procedural Skill Royalty: <strong>{(royaltyBps / 100).toFixed(2)}%</strong> ({royaltyBps} bps)
                                                </label>
                                                <input
                                                    id="roy-bps"
                                                    type="range"
                                                    min={5}
                                                    max={200}
                                                    step={5}
                                                    value={royaltyBps}
                                                    onChange={(e) => setRoyaltyBps(Number(e.target.value))}
                                                    className="w-full accent-green-500"
                                                />
                                            </div>

                                            <div>
                                                <label htmlFor="roy-inv" className="block text-xs text-gray-200 mb-1">
                                                    Epoch Skill Invocations: <strong>{invocations}</strong>
                                                </label>
                                                <input
                                                    id="roy-inv"
                                                    type="range"
                                                    min={1}
                                                    max={1000}
                                                    value={invocations}
                                                    onChange={(e) => setInvocations(Number(e.target.value))}
                                                    className="w-full accent-cyan-400"
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    <div className="rounded border border-green-500/35 bg-black/80 p-5 space-y-3 text-xs">
                                        <div className="flex items-center justify-between">
                                            <span className="font-bold uppercase text-green-300">Mojo Conservation Proof</span>
                                            <span className="rounded bg-green-500/20 px-2 py-0.5 text-[10px] font-bold text-green-300">
                                                {royaltySplit.value_conserved ? 'VALUE_CONSERVED_100%' : 'MISMATCH'}
                                            </span>
                                        </div>
                                        <div className="space-y-2 border-t border-white/10 pt-3">
                                            <div className="flex justify-between">
                                                <span className="text-gray-400">Net Farmer Secure-The-Bag Mojos:</span>
                                                <strong className="text-white">
                                                    {royaltySplit.net_farmer_bag_mojos.toLocaleString()} mojos
                                                </strong>
                                            </div>
                                            <div className="flex justify-between">
                                                <span className="text-gray-400">60% Primary Skill Author (`dbrain.to`):</span>
                                                <span className="text-green-300">
                                                    {royaltySplit.primary_author_60pct_mojos.toLocaleString()} mojos
                                                </span>
                                            </div>
                                            <div className="flex justify-between">
                                                <span className="text-gray-400">25% Upstream Cited Capsules:</span>
                                                <span className="text-cyan-300">
                                                    {royaltySplit.upstream_citations_25pct_mojos.toLocaleString()} mojos
                                                </span>
                                            </div>
                                            <div className="flex justify-between">
                                                <span className="text-gray-400">10% Verifier Agent Quorum Sanctuary:</span>
                                                <span className="text-amber-300">
                                                    {royaltySplit.verifier_quorum_10pct_mojos.toLocaleString()} mojos
                                                </span>
                                            </div>
                                            <div className="flex justify-between">
                                                <span className="text-gray-400">5% DIG Network Archive Mirrors:</span>
                                                <span className="text-purple-300">
                                                    {royaltySplit.dig_archive_mirrors_5pct_mojos.toLocaleString()} mojos
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ),
                        },
                    ]}
                />
            </section>

            {/* Native <dialog> Modal for Clear-Sign Quorum Attestation Bundle */}
            <ModalDialog
                open={attestModalOpen}
                onClose={() => setAttestModalOpen(false)}
                title="CHIP-0059 + CHIP-0043 Clear-Sign Quorum Attestation"
            >
                {attestBundle && (
                    <div className="space-y-4 font-mono text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-green-500/40 bg-green-500/10 p-3">
                            <span className="font-bold text-green-300">
                                {attestBundle.client_verified
                                    ? 'QUORUM_CLEAR_SIGN_CLIENT_VERIFIED'
                                    : 'QUORUM_BUNDLE_GENERATED'}
                            </span>
                            <span className="text-[11px] text-cyan-300">
                                {attestBundle.witness_count} Witnesses · SP Age {attestBundle.signage_point_age_secs}s (&lt;= 120s)
                            </span>
                        </div>

                        <div className="rounded bg-white/[0.04] p-3 text-[11px] text-gray-200 break-all">
                            {attestBundle.clear_sign_summary}
                        </div>

                        <div className="grid grid-cols-1 gap-2 text-[11px]">
                            <div>
                                <span className="text-gray-400">CHIP-0043 MIPS Custody Vault Hash: </span>
                                <code className="text-cyan-300 break-all">{attestBundle.mips_custody_vault_hash}</code>
                            </div>
                            <div>
                                <span className="text-gray-400">Deterministic Secure-The-Bag Root: </span>
                                <code className="text-green-300 break-all">{attestBundle.bag_root_puzzle_hash}</code>
                            </div>
                            <div>
                                <span className="text-gray-400">Leaf Unwind Mode After L1 Root Lock: </span>
                                <code className="text-amber-300">{attestBundle.leaf_unwind_signature_mode}</code>
                            </div>
                        </div>

                        <div className="space-y-2">
                            <div className="text-[11px] font-bold uppercase text-gray-300">
                                Co-Signing `dbrain.to` Verifier Agent Witnesses (`CHIP-0028` + `WOTS+` PQC)
                            </div>
                            {(attestBundle.witnesses || []).map((w) => (
                                <div key={w.agent_id} className="rounded border border-white/15 bg-black/70 p-2.5 text-[10px] space-y-1">
                                    <div className="flex justify-between text-white font-bold">
                                        <span>{w.agent_id}</span>
                                        <span className="text-cyan-300">{w.signer_did.slice(0, 26)}…</span>
                                    </div>
                                    <div className="text-gray-400 truncate">CHIP-0028: {w.chip0028_digest_hex}</div>
                                    <div className="text-green-300 truncate">PQC Hybrid: {w.pqc_witness_hex}</div>
                                </div>
                            ))}
                        </div>

                        <div className="flex justify-end">
                            <CopyButton
                                text={JSON.stringify(attestBundle, null, 2)}
                                label="Copy Attestation JSON"
                                ariaLabel="Copy Quorum Attestation Bundle JSON"
                            />
                        </div>
                    </div>
                )}
            </ModalDialog>
        </div>
    );
}
