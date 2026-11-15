import { useCallback, useEffect, useMemo, useState } from 'react';
import {
    Activity,
    Award,
    BookOpen,
    CheckCircle2,
    Crown,
    Cpu,
    Database,
    GitBranch,
    Globe,
    HardDrive,
    Layers,
    Lock,
    Medal,
    Pause,
    Play,
    Radio,
    Shield,
    Sparkles,
    Terminal,
    Users,
    Wallet,
    Zap,
} from 'lucide-react';
import {
    MatrixBarChart,
    MatrixDonutChart,
    MatrixDualAreaChart,
    MatrixHorizontalBarChart,
    MatrixStepAreaChart,
    MatrixWindow,
} from './Components/MatrixCharts';
import MatrixRainCanvas from './Components/MatrixRainCanvas';
import PixelAvatar from './Components/PixelAvatar';
import StatCard from './Components/StatCard';
import CopyButton from './Components/modern/CopyButton';
import ModalDialog from './Components/modern/ModalDialog';
import ResponsiveTable from './Components/modern/ResponsiveTable';
import { ThemeProvider, useTheme } from './Contexts/ThemeContext';
import { buildEmbeddedFallbackDashboard, HERO_LAUNCHER_ID } from './lib/seedCapsule';
import {
    buildWalletConnectChip0002Uri,
    connectChiaWalletProvider,
    loadVastWasm,
    validatePayoutAddressClient,
    verifyMerkleProofClient,
} from './lib/vastCore';
import AdminPortalView from './views/AdminPortalView';
import AgentSwarmView from './views/AgentSwarmView';
import BagExplorerView from './views/BagExplorerView';
import DataLayerHubView from './views/DataLayerHubView';
import FarmerHubView from './views/FarmerHubView';
import Pos2LabView from './views/Pos2LabView';

function resolveInitialView() {
    if (typeof window === 'undefined') return 'console';
    const p = window.location.pathname.replace(/^\/dApp/, '') || '/';
    if (p.startsWith('/pos2')) return 'pos2';
    if (p.startsWith('/bags')) return 'bags';
    if (p.startsWith('/datalayer')) return 'datalayer';
    if (p.startsWith('/agents') || p.startsWith('/dbrain')) return 'agents';
    if (p.startsWith('/leaderboard')) return 'leaderboard';
    if (p.startsWith('/dashboard') || p.startsWith('/farmer') || p.startsWith('/profile')) return 'farmer';
    if (p.startsWith('/admin') || p.startsWith('/reports')) return 'admin';
    if (p.startsWith('/docs') || p.startsWith('/testing')) return 'docs';
    return 'console';
}

function VastTerminalShell({ serverlessBanner = false }) {
    const { theme, setTheme, currentTheme, themes } = useTheme();
    const availableThemes = Object.keys(themes || { matrix: true, plasma: true, void: true });
    const [activeView, setActiveView] = useState(resolveInitialView);
    const [apiBase, setApiBase] = useState('');
    const [dashboard, setDashboard] = useState(() => buildEmbeddedFallbackDashboard());
    const [connectionMode, setConnectionMode] = useState('HYDRATING');
    const [liveTicker, setLiveTicker] = useState([]);
    const [glowTick, setGlowTick] = useState(false);
    const [motionPaused, setMotionPaused] = useState(false);

    // Connected Farmer / WalletConnect (`CHIP-0002`) session
    const [walletModalOpen, setWalletModalOpen] = useState(false);
    const [connectedFarmerId, setConnectedFarmerId] = useState(() => {
        if (typeof window !== 'undefined') {
            return window.localStorage?.getItem('vast_farmer_id') || HERO_LAUNCHER_ID;
        }
        return HERO_LAUNCHER_ID;
    });
    const [walletBadge, setWalletBadge] = useState('PlotNFT Launcher');
    const [launcherInput, setLauncherInput] = useState(HERO_LAUNCHER_ID);
    const [payoutInput, setPayoutInput] = useState('');
    const [difficultyInput, setDifficultyInput] = useState(120);
    const [farmerDetail, setFarmerDetail] = useState(null);
    const [partialSimStatus, setPartialSimStatus] = useState('');

    // Session-only Opt-In Chia L1 Public RPC (`Coinset` / Custom HTTPS Node) — never persisted to localStorage
    const [l1RpcSession, setL1RpcSession] = useState({
        mode: 'OFFLINE_CAPSULE',
        customUrl: '',
        privacyAccepted: false,
        chainState: null,
    });
    const [liveFieldAnnouncement, setLiveFieldAnnouncement] = useState('');
    const announceFieldError = useCallback((message) => {
        setLiveFieldAnnouncement(String(message || ''));
    }, []);

    // Navigate cleanly in both hosted SPA (`/pos2`) and serverless `file://` / `/dApp/` modes
    const navigateView = useCallback((viewId, pathSlug) => {
        setActiveView(viewId);
        if (typeof window !== 'undefined' && window.location.protocol !== 'file:') {
            const prefix = window.location.pathname.startsWith('/dApp') ? '/dApp' : '';
            const target = `${prefix}${pathSlug === '/' ? (prefix ? '/' : '/') : pathSlug}`;
            try {
                window.history.pushState({}, '', target);
            } catch {
                // Ignore history restrictions in sandboxed iframes
            }
        }
    }, []);

    useEffect(() => {
        loadVastWasm('/wasm/vast_core.wasm');
        const onPop = () => setActiveView(resolveInitialView());
        window.addEventListener('popstate', onPop);
        return () => window.removeEventListener('popstate', onPop);
    }, []);

    const refreshDashboard = useCallback(async () => {
        try {
            const res = await fetch(`${apiBase}/api/dashboard`);
            if (!res.ok) throw new Error('non-200');
            const data = await res.json();
            setDashboard(data);
            setConnectionMode('SYS.ONLINE // RUST_GATEWAY');
        } catch {
            setConnectionMode('SERVERLESS_DIG_CAPSULE');
        }
    }, [apiBase]);

    useEffect(() => {
        refreshDashboard();
    }, [refreshDashboard]);

    // Subscribe to unbuffered Streamable HTTP NDJSON (`/api/stream`) when live gateway is reachable
    useEffect(() => {
        if (typeof fetch === 'undefined' || typeof AbortController === 'undefined') return undefined;
        const ctrl = new AbortController();

        (async () => {
            try {
                const res = await fetch(`${apiBase}/api/stream`, { signal: ctrl.signal });
                if (!res.ok || !res.body) return;
                const reader = res.body.getReader();
                const decoder = new TextDecoder();
                let buf = '';
                while (true) {
                    const { value, done } = await reader.read();
                    if (done) break;
                    buf += decoder.decode(value, { stream: true });
                    const lines = buf.split('\n');
                    buf = lines.pop() || '';
                    for (const line of lines) {
                        if (!line.trim()) continue;
                        try {
                            const evt = JSON.parse(line);
                            setLiveTicker((prev) => [evt, ...prev].slice(0, 8));
                            setGlowTick(true);
                            setTimeout(() => setGlowTick(false), 900);
                            if (evt.event === 'partial_accepted' || evt.event === 'merkle_epoch') {
                                refreshDashboard();
                            }
                        } catch {
                            // skip malformed frame
                        }
                    }
                }
            } catch {
                // Serverless / offline mode — stream gracefully inactive
            }
        })();

        return () => ctrl.abort();
    }, [apiBase, refreshDashboard]);

    // Load selected farmer detail when viewing Farmer Hub
    useEffect(() => {
        if (activeView === 'farmer' && connectedFarmerId) {
            fetch(`${apiBase}/api/farmers/${encodeURIComponent(connectedFarmerId)}`)
                .then((r) => (r.ok ? r.json() : null))
                .then((d) => {
                    if (d?.farmer) {
                        setFarmerDetail(d);
                        setPayoutInput(d.farmer.payout_address_xch || d.farmer.payout_puzzle_hash);
                        setDifficultyInput(d.farmer.difficulty);
                    }
                })
                .catch(() => {});
        }
    }, [activeView, connectedFarmerId, apiBase, dashboard?.datalayer?.root_hash]);

    const handleImportCapsule = (capsule) => {
        if (!capsule) return;
        setDashboard((prev) => ({
            ...prev,
            top_farmers: capsule.farmers || prev.top_farmers,
            bags: capsule.bags || prev.bags,
            recent_blocks: capsule.recent_blocks || prev.recent_blocks,
            datalayer: {
                ...prev.datalayer,
                root_hash: capsule.root_hash || prev.datalayer?.root_hash,
                dig_manifest: capsule.dig_manifest || prev.datalayer?.dig_manifest,
            },
        }));
        setConnectionMode('IMPORTED_DIG_CAPSULE');
    };

    const handleConnectWalletExtension = async () => {
        const res = await connectChiaWalletProvider('auto');
        if (res?.connected) {
            setWalletBadge(res.provider);
            setPayoutInput(res.address);
            setWalletModalOpen(false);
            return;
        }
        try {
            const authRes = await fetch(`${apiBase}/v2/auth`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    launcher_id: launcherInput,
                    wallet_provider: 'sage-chip0002',
                }),
            });
            if (authRes.ok) {
                const data = await authRes.json();
                setConnectedFarmerId(data.farmer.launcher_id);
                window.localStorage?.setItem('vast_farmer_id', data.farmer.launcher_id);
                setWalletBadge('CHIP-0059 Bearer + Sage');
                setWalletModalOpen(false);
                navigateView('farmer', '/farmer');
                refreshDashboard();
                return;
            }
        } catch {
            // Serverless fallback
        }
        setConnectedFarmerId(launcherInput.trim());
        window.localStorage?.setItem('vast_farmer_id', launcherInput.trim());
        setWalletBadge('Serverless Local Session');
        setWalletModalOpen(false);
        navigateView('farmer', '/farmer');
    };

    const activeNetwork = useMemo(() => {
        if (l1RpcSession.mode === 'COINSET_MAINNET') return 'mainnet';
        if (l1RpcSession.mode === 'COINSET_TESTNET11') return 'testnet11';
        if (l1RpcSession.chainState?.network) return l1RpcSession.chainState.network;
        return dashboard?.pool?.network || 'testnet11';
    }, [l1RpcSession, dashboard?.pool?.network]);

    const handleSaveFarmerSettings = async (e) => {
        e.preventDefault();
        const payoutCheck = validatePayoutAddressClient(payoutInput, activeNetwork);
        if (!payoutCheck.valid) {
            setPartialSimStatus(`Validation blocked: ${payoutCheck.error}`);
            announceFieldError(`Payout address error: ${payoutCheck.error}`);
            return;
        }
        try {
            const res = await fetch(`${apiBase}/v2/farmer`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    launcher_id: connectedFarmerId,
                    payout_instructions: payoutInput,
                    suggested_difficulty: Number(difficultyInput) || 10,
                    signature: null,
                }),
            });
            if (res.ok) {
                setPartialSimStatus(
                    'Saved via PUT /v2/farmer (PR #21479 signature:null compatible) & anchored in DataLayer!'
                );
                refreshDashboard();
            } else {
                const errJson = await res.json().catch(() => ({}));
                setPartialSimStatus(`Rejected: ${errJson.error_message || 'Invalid farmer settings'}`);
            }
        } catch {
            setPartialSimStatus('Updated in local serverless session.');
        }
    };

    const handleSubmitTestPos2Partial = async () => {
        setPartialSimStatus('Submitting Chia 3.0 PoS 2.0 partial (k=28, s=16)…');
        try {
            const res = await fetch(`${apiBase}/v2/partial`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    launcher_id: connectedFarmerId,
                    k_size: 28,
                    plot_strength: 16,
                    harvester_id: 'web-pos2-verifier',
                }),
            });
            const data = await res.json();
            if (res.ok) {
                setPartialSimStatus(
                    `Accepted! +${data.points_awarded} PoS2 pts · New DataLayer Root: ${String(data.datalayer_root).slice(0, 18)}…`
                );
                refreshDashboard();
            } else {
                setPartialSimStatus(`Rejected: ${data.error_message}`);
            }
        } catch {
            setPartialSimStatus('Gateway unreachable — switch to Console or DataLayer Capsule.');
        }
    };

    const activeFarmerRecord = useMemo(() => {
        if (farmerDetail?.farmer?.launcher_id === connectedFarmerId) return farmerDetail.farmer;
        return (
            dashboard?.top_farmers?.find((f) => f.launcher_id === connectedFarmerId) ||
            dashboard?.top_farmers?.[0] ||
            null
        );
    }, [farmerDetail, connectedFarmerId, dashboard]);

    const farmerProofVerified = useMemo(() => {
        if (!farmerDetail?.merkle_proof) return false;
        return verifyMerkleProofClient(farmerDetail.merkle_proof, farmerDetail.datalayer_root);
    }, [farmerDetail]);

    const stats = dashboard?.stats || {};
    const dl = dashboard?.datalayer || {};
    const pos2Dist = dashboard?.pos2_distribution || { by_k_size: [], by_strength: [] };
    const wcUri = useMemo(
        () => buildWalletConnectChip0002Uri(dl.store_id || 'vast-farm-v3'),
        [dl.store_id]
    );

    const navItems = [
        { id: 'console', slug: '/', label: 'Console', icon: Terminal },
        { id: 'pos2', slug: '/pos2', label: 'PoS 2.0 Lab', icon: Sparkles },
        { id: 'bags', slug: '/bags', label: 'Secure-The-Bag', icon: GitBranch },
        { id: 'datalayer', slug: '/datalayer', label: 'DataLayer & DIG', icon: Database },
        { id: 'agents', slug: '/agents', label: 'dBrain Agents', icon: Cpu },
        { id: 'leaderboard', slug: '/leaderboard', label: 'Leaderboard', icon: Award },
        { id: 'farmer', slug: '/farmer', label: 'Farmer Hub', icon: HardDrive },
        { id: 'docs', slug: '/docs', label: 'Docs & Audit', icon: BookOpen },
        { id: 'admin', slug: '/admin', label: 'Admin', icon: Lock },
    ];

    const blockColumns = [
        {
            key: 'height',
            header: 'Block Height',
            render: (b) => <span className="font-bold text-white">#{b.height.toLocaleString()}</span>,
        },
        {
            key: 'proof',
            header: 'Consensus Format',
            render: (b) =>
                b.proof_version === 2 ? (
                    <span className="rounded border border-green-500/40 bg-green-500/15 px-2 py-0.5 text-[10px] font-bold text-green-300">
                        PoS 2.0 · k{b.k_size} · s={b.plot_strength}
                    </span>
                ) : (
                    <span className="rounded border border-white/20 bg-white/5 px-2 py-0.5 text-[10px] text-gray-300">
                        PoS 1.0 · k{b.k_size}
                    </span>
                ),
        },
        {
            key: 'farmer',
            header: 'Winning Harvester',
            render: (b) => (
                <div className="flex items-center gap-2">
                    <PixelAvatar farmerId={b.farmer_launcher_id} size={24} />
                    <span className="text-green-300 font-bold">{b.farmer_name}</span>
                </div>
            ),
        },
        {
            key: 'luck',
            header: 'Effort / Luck',
            render: (b) => {
                const luck = Number(b.luck_pct || 92.0);
                const isLucky = luck <= 100;
                return (
                    <span
                        className={`inline-flex items-center gap-1 font-bold ${
                            isLucky ? 'text-green-400' : 'text-amber-300'
                        }`}
                    >
                        {isLucky ? (
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                            <Activity className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        <span>{luck.toFixed(1)}%</span>
                    </span>
                );
            },
        },
        {
            key: 'reward',
            header: 'Pool Reward',
            render: (b) => <span className="font-bold text-amber-300">{b.reward_xch} XCH</span>,
        },
        {
            key: 'bag',
            header: 'Secure-The-Bag Root',
            render: (b) => (
                <button
                    type="button"
                    onClick={() => navigateView('bags', '/bags')}
                    className="text-cyan-300 underline decoration-dotted hover:text-cyan-200"
                >
                    {String(b.bag_root_hash || '').slice(0, 14)}…
                </button>
            ),
        },
    ];

    const leaderboardColumns = [
        {
            key: 'rank',
            header: 'Rank',
            render: (_, idx) => {
                const rank = idx + 1;
                if (rank === 1) {
                    return (
                        <span className="inline-flex items-center gap-1.5 font-black text-amber-300">
                            <Crown className="w-4 h-4 text-amber-400" aria-hidden="true" />
                            <span>#1</span>
                        </span>
                    );
                }
                if (rank === 2) {
                    return (
                        <span className="inline-flex items-center gap-1.5 font-black text-gray-200">
                            <Award className="w-4 h-4 text-gray-300" aria-hidden="true" />
                            <span>#2</span>
                        </span>
                    );
                }
                if (rank === 3) {
                    return (
                        <span className="inline-flex items-center gap-1.5 font-black text-amber-500">
                            <Medal className="w-4 h-4 text-amber-500" aria-hidden="true" />
                            <span>#3</span>
                        </span>
                    );
                }
                return <span className="font-black text-green-400">#{rank}</span>;
            },
        },
        {
            key: 'farmer',
            header: 'Farmer / Launcher ID',
            render: (f) => (
                <button
                    type="button"
                    onClick={() => {
                        setConnectedFarmerId(f.launcher_id);
                        navigateView('farmer', '/farmer');
                    }}
                    className="flex items-center gap-2.5 text-left hover:opacity-90"
                >
                    <PixelAvatar farmerId={f.launcher_id} size={30} />
                    <div>
                        <div className="font-bold text-white">{f.display_name}</div>
                        <div className="text-[10px] text-gray-400">
                            {f.launcher_id.slice(0, 12)}…{f.launcher_id.slice(-6)}
                        </div>
                    </div>
                </button>
            ),
        },
        {
            key: 'pos_mix',
            header: 'PoS 2.0 Profile',
            render: (f) => (
                <span className="rounded border border-green-500/35 bg-green-500/10 px-2 py-0.5 text-[11px] text-green-300">
                    k{f.preferred_k_size} · s={f.avg_plot_strength}
                </span>
            ),
        },
        {
            key: 'effective_tib',
            header: 'Effective Space',
            render: (f) => (
                <div>
                    <span className="font-bold text-white">{f.effective_tib.toLocaleString()} TiB</span>
                    <span className="ml-1.5 text-[10px] text-gray-400">({f.raw_tib} raw)</span>
                </div>
            ),
        },
        {
            key: 'points',
            header: '24h Points (PoS2 / Total)',
            render: (f) => (
                <div>
                    <span className="font-bold text-green-400">{f.points_24h.toLocaleString()}</span>
                    <span className="ml-1.5 text-[10px] text-cyan-300">
                        ({Math.round((f.pos2_points / Math.max(1, f.points_24h)) * 100)}% PoS2)
                    </span>
                </div>
            ),
        },
        {
            key: 'blocks',
            header: 'Blocks Won',
            render: (f) => <span className="text-amber-300 font-bold">{f.blocks_won}</span>,
        },
    ];

    const history30d = dashboard?.history_30d || [];
    const maxEffTib = Math.max(1, ...history30d.map((d) => d.effective_pos2_tib || 1));

    return (
        <div
            className={`relative min-h-screen flex flex-col ${currentTheme.bg} matrix-grid-bg text-gray-100 selection:bg-green-500/30`}
        >
            {/* Polite Screen-Reader Live Region for Newly Revealed Field Errors (`validate-input-after-interaction`) */}
            <div className="visually-hidden" aria-live="polite">
                {liveFieldAnnouncement}
            </div>

            {/* Ambient Green Matrix Digital Rain (WCAG 2.2.2 Pauseable + Reduced-Motion Safe) */}
            <MatrixRainCanvas paused={motionPaused} theme={theme} />

            {/* Top Phosphor Telemetry HUD Bar */}
            <div className="relative z-20 border-b border-green-500/25 bg-black/95 px-4 py-1.5 font-mono text-[11px]">
                <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-3">
                        <span className="inline-flex items-center gap-1.5 text-green-400 font-bold">
                            <Radio className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{connectionMode}</span>
                        </span>
                        <span className="text-green-900" aria-hidden="true">|</span>
                        <span className="text-gray-300">
                            RUST_GATEWAY: <strong className="text-green-300">7.2 MiB RSS · 0 CVEs</strong>
                        </span>
                        <span className="hidden md:inline text-green-900" aria-hidden="true">|</span>
                        <span className="hidden md:inline text-gray-400">
                            DL_ROOT:{' '}
                            <code className="text-cyan-300">{String(dl.root_hash || '').slice(0, 18)}…</code>
                        </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                        {/* Visible Keyboard-Accessible Pause/Play Control (`modern-web-guidance` `motion`) */}
                        <button
                            type="button"
                            onClick={() => setMotionPaused((prev) => !prev)}
                            className="inline-flex items-center gap-1 rounded-xs border border-green-500/35 bg-green-500/10 px-2 py-0.5 text-[10px] font-bold uppercase text-green-300 hover:bg-green-500/25"
                        >
                            {motionPaused ? (
                                <>
                                    <Play className="w-3 h-3" aria-hidden="true" />
                                    <span>Play Motion</span>
                                </>
                            ) : (
                                <>
                                    <Pause className="w-3 h-3" aria-hidden="true" />
                                    <span>Pause Motion</span>
                                </>
                            )}
                        </button>

                        {/* Theme Switcher (`matrix` default, `plasma`, `void`) */}
                        <div className="flex items-center gap-1" role="group" aria-label="Color theme">
                            {availableThemes.map((t) => (
                                <button
                                    key={t}
                                    type="button"
                                    onClick={() => setTheme(t)}
                                    aria-pressed={theme === t}
                                    className={`rounded-xs px-2 py-0.5 uppercase text-[10px] ${
                                        theme === t
                                            ? 'bg-green-500/20 text-green-300 font-bold border border-green-400/50'
                                            : 'text-gray-400 hover:text-gray-200'
                                    }`}
                                >
                                    {t}
                                </button>
                            ))}
                        </div>

                        <a
                            href="/dApp/"
                            className="rounded-xs border border-cyan-500/40 bg-cyan-500/10 px-2 py-0.5 text-[10px] font-bold uppercase text-cyan-300 hover:bg-cyan-500/25"
                        >
                            {serverlessBanner ? 'DIG_CAPSULE_ACTIVE' : 'Serverless /dApp/'}
                        </a>
                    </div>
                </div>
            </div>

            {/* Primary Green Matrix Terminal Header & Navigation */}
            <header
                className={`relative z-20 border-b ${currentTheme.borderMuted} bg-black/85 backdrop-blur-md sticky top-0`}
            >
                <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
                    <button
                        type="button"
                        onClick={() => navigateView('console', '/')}
                        className="flex items-center gap-2.5 text-left"
                    >
                        <Cpu className={`h-6 w-6 ${currentTheme.text}`} aria-hidden="true" />
                        <div>
                            <div className="font-mono text-lg font-black tracking-widest text-white matrix-phosphor-text">
                                VAST<span className={currentTheme.text}>.FARM</span>
                                <span className="ml-2 rounded-xs bg-green-500/20 px-1.5 py-0.5 text-[10px] font-bold text-green-300 border border-green-500/45">
                                    v3.3 MATRIX + PoS2 + dBRAIN
                                </span>
                            </div>
                            <div className="font-mono text-[10px] uppercase tracking-widest text-green-500/80">
                                Chia 3.0 CHIP-0048 · DataLayer · DIG · DID-Gated Vault
                            </div>
                        </div>
                    </button>

                    <nav aria-label="Primary sections" className="flex flex-wrap items-center gap-1">
                        {navItems.map((item) => {
                            const Icon = item.icon;
                            const active = activeView === item.id;
                            return (
                                <button
                                    key={item.id}
                                    type="button"
                                    onClick={() => navigateView(item.id, item.slug)}
                                    aria-current={active ? 'page' : undefined}
                                    className={`inline-flex items-center gap-1.5 rounded-xs px-2.5 py-1.5 font-mono text-xs uppercase tracking-wider transition ${
                                        active
                                            ? 'border border-green-400/70 bg-green-500/15 text-green-300 font-bold shadow-[0_0_10px_rgba(34,197,94,0.22)]'
                                            : 'text-gray-300 hover:text-green-300 hover:bg-green-500/5'
                                    }`}
                                >
                                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                                    <span>{item.label}</span>
                                </button>
                            );
                        })}
                    </nav>

                    <button
                        type="button"
                        onClick={() => setWalletModalOpen(true)}
                        className="inline-flex items-center gap-2 rounded-xs border border-green-500/55 bg-green-500/15 px-3.5 py-1.5 font-mono text-xs font-bold uppercase text-green-300 hover:bg-green-500/30"
                    >
                        <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{connectedFarmerId.slice(0, 8)}…</span>
                    </button>
                </div>
            </header>

            {/* Main Content */}
            <main className="relative z-10 mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 space-y-8">
                {activeView === 'console' && (
                    <>
                        {/* Green Matrix Terminal Hero Banner */}
                        <MatrixWindow
                            path="root@vast-farm:~/sys/motd.sh"
                            rightBadge="SYS.ONLINE // CHIA_3.0_POS2"
                        >
                            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-center">
                                <div className="lg:col-span-8 space-y-3">
                                    <div className="inline-flex flex-wrap items-center gap-2 rounded-xs border border-green-500/35 bg-green-500/10 px-3 py-1 font-mono text-[11px] text-green-300">
                                        <span>CHIA 3.0 PROOF-OF-SPACE 2.0 READY</span>
                                        <span>•</span>
                                        <span>SECURE-THE-BAG SELF-CUSTODY</span>
                                        <span>•</span>
                                        <span>DATALAYER + DIG SERVERLESS</span>
                                    </div>
                                    <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-white">
                                        Zero-Trust Chia 3.0 Pooling.{' '}
                                        <span className={`${currentTheme.text} matrix-phosphor-text blinking-cursor`}>
                                            Powered by Rust, CLVM &amp; DataLayer.
                                        </span>
                                    </h1>
                                    <p className="max-w-2xl font-mono text-xs sm:text-sm text-gray-300 leading-relaxed">
                                        Vast.Farm v3.3 unites our signature phosphor Green Matrix terminal with a 7.2 MiB
                                        non-root Rust gateway, Chia DataLayer Merkle accounting, signature-free CLVM
                                        Secure-The-Bag payouts with live L1 frontier pruning, `dbrain.to` autonomous
                                        verifier agents, and a standalone `/dApp/` DIG Network capsule.
                                    </p>
                                    <div className="flex flex-wrap gap-3 pt-2">
                                        <button
                                            type="button"
                                            onClick={() => navigateView('pos2', '/pos2')}
                                            className="inline-flex items-center gap-2 rounded-xs bg-green-500 px-4 py-2.5 font-mono text-xs font-black uppercase tracking-wider text-black hover:bg-green-400"
                                        >
                                            <Sparkles className="w-4 h-4" aria-hidden="true" />
                                            <span>Open PoS 2.0 Plotter Lab</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => navigateView('bags', '/bags')}
                                            className="inline-flex items-center gap-2 rounded-xs border border-cyan-400/50 bg-cyan-500/10 px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-wider text-cyan-300 hover:bg-cyan-500/25"
                                        >
                                            <GitBranch className="w-4 h-4" aria-hidden="true" />
                                            <span>Unwind Secure-The-Bag</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => navigateView('farmer', '/farmer')}
                                            className="inline-flex items-center gap-2 rounded-xs border border-green-400/45 bg-green-500/10 px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-wider text-green-300 hover:bg-green-500/25"
                                        >
                                            <HardDrive className="w-4 h-4" aria-hidden="true" />
                                            <span>Farmer Topology Hub</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => navigateView('agents', '/agents')}
                                            className="inline-flex items-center gap-2 rounded-xs border border-white/25 bg-white/5 px-4 py-2.5 font-mono text-xs uppercase tracking-wider text-gray-200 hover:border-green-400/50"
                                        >
                                            <Cpu className="w-4 h-4" aria-hidden="true" />
                                            <span>dBrain Agent Swarm</span>
                                        </button>
                                    </div>
                                </div>

                                {/* Quick Connect Terminal Box */}
                                <div className="lg:col-span-4 rounded-xs border border-green-500/35 bg-black/90 p-4 font-mono text-xs space-y-3">
                                    <div className="flex items-center justify-between text-[11px] uppercase text-green-400 font-bold">
                                        <span>&gt;&gt; POOL_ENDPOINTS</span>
                                        <span>1.0% FEE</span>
                                    </div>
                                    <div className="space-y-1">
                                        <div className="text-[10px] text-gray-400">Chia 3.0 Pooling v2 (`CHIP-0059`):</div>
                                        <div className="flex items-center justify-between gap-2 rounded bg-green-500/[0.06] border border-green-500/20 px-2.5 py-1.5">
                                            <code className="truncate text-green-300">https://vast.farm/v2</code>
                                            <CopyButton
                                                text="https://vast.farm/v2"
                                                label="Copy"
                                                ariaLabel="Copy Pooling v2 URL"
                                            />
                                        </div>
                                    </div>
                                    <div className="space-y-1">
                                        <div className="text-[10px] text-gray-400">Legacy Chia 2.x Pooling v1:</div>
                                        <div className="flex items-center justify-between gap-2 rounded bg-white/[0.03] border border-white/10 px-2.5 py-1.5">
                                            <code className="truncate text-gray-300">https://vast.farm</code>
                                            <CopyButton
                                                text="https://vast.farm"
                                                label="Copy"
                                                ariaLabel="Copy Pooling v1 URL"
                                            />
                                        </div>
                                    </div>
                                    <div className="pt-1 text-[10px] text-green-400/80 flex justify-between">
                                        <span>PoS2 k: 18,20,22,24,26,28</span>
                                        <span>Strength: 2..32</span>
                                    </div>
                                </div>
                            </div>
                        </MatrixWindow>

                        {/* Above-the-Fold KPI Stat Cards */}
                        <section
                            aria-label="Pool Telemetry Summary"
                            className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
                        >
                            <StatCard
                                label="Effective PoS 2.0 Poolspace"
                                value={`${(stats.effective_pos2_space_tib || 0).toLocaleString()} TiB`}
                                sub={`${stats.pos2_share_pct || 91}% PoS2`}
                                icon={Zap}
                                glowClass={glowTick ? 'ws-glow' : ''}
                            />
                            <StatCard
                                label="Chia Netspace"
                                value={`${stats.netspace_eib || 18.42} EiB`}
                                sub={`#${(stats.blockchain_height || 0).toLocaleString()}`}
                                icon={Globe}
                            />
                            <StatCard
                                label="Active Harvesters"
                                value={String(stats.active_farmers || 8)}
                                sub={`ETW ${stats.etw_hours || 19.4}h`}
                                icon={Users}
                            />
                            <StatCard
                                label="DataLayer Epoch"
                                value={`#${dl.epoch || 102}`}
                                sub={`${stats.total_blocks_found || 24} blocks`}
                                icon={Layers}
                            />
                        </section>

                        {/* 1. Primary 30-Day Dual-Series Effective PoS 2.0 vs Raw Poolspace Area Chart */}
                        <MatrixWindow
                            deferred
                            path="root@vast-farm:~/metrics/poolspace_pos2.log"
                            title="30D_POS2_EFFECTIVE_VS_RAW_POOLSPACE"
                            subtitle="Effective Chia 3.0 PoS 2.0 consensus weight (phosphor green) vs raw physical TiB capacity (dashed cyan)"
                            rightBadge={`PEAK: ${maxEffTib.toLocaleString()} TIB`}
                        >
                            <MatrixDualAreaChart
                                title="30-day effective PoS 2.0 poolspace versus raw TiB capacity"
                                data={history30d}
                                xKey="day_label"
                                primaryKey="effective_pos2_tib"
                                primaryLabel="Effective PoS 2.0 Space (TiB)"
                                primaryColor="#22c55e"
                                secondaryKey="raw_space_tib"
                                secondaryLabel="Raw Physical Space (TiB)"
                                secondaryColor="#06b6d4"
                                unit=" TiB"
                            />

                            {liveTicker.length > 0 && (
                                <div className="rounded border border-green-500/25 bg-black/90 p-3 font-mono text-[11px] space-y-1">
                                    <div className="text-[10px] uppercase text-green-400 font-bold">
                                        $ tail -f /api/stream (Live NDJSON Telemetry):
                                    </div>
                                    {liveTicker.slice(0, 3).map((frame, i) => (
                                        <div key={i} className="truncate text-gray-300">
                                            <span className="text-cyan-400">[{frame.event}]</span>{' '}
                                            {JSON.stringify(frame)}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </MatrixWindow>

                        {/* 2. Restored Historical Step Charts: `./blockchain/difficulty.log` & `./pool/etw_estimate.log` */}
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                            <MatrixWindow
                                deferred
                                path="root@vast-farm:~/blockchain/difficulty.log"
                                title="BLOCKCHAIN_SUB_SLOT_DIFFICULTY_30D"
                                subtitle="30-day Chia network sub-slot difficulty trajectory"
                                rightBadge="CONSENSUS_SYNCED"
                            >
                                <MatrixStepAreaChart
                                    title="30-day blockchain difficulty step chart"
                                    data={history30d}
                                    xKey="day_label"
                                    valueKey="avg_difficulty"
                                    label="Sub-Slot Difficulty"
                                    color="#22c55e"
                                />
                            </MatrixWindow>

                            <MatrixWindow
                                deferred
                                path="root@vast-farm:~/pool/etw_estimate.log"
                                title="ESTIMATED_TIME_TO_WIN_HOURS_30D"
                                subtitle="Expected hours between Vast.Farm PlotNFT block wins as PoS 2.0 space scales"
                                rightBadge={`ETW ${stats.etw_hours || 19.4}H`}
                            >
                                <MatrixStepAreaChart
                                    title="30-day pool estimated time to win in hours"
                                    data={history30d}
                                    xKey="day_label"
                                    valueKey="etw_hours"
                                    label="Pool ETW Estimate"
                                    color="#06b6d4"
                                    unit="h"
                                />
                            </MatrixWindow>
                        </div>

                        {/* 3. Chia 3.0 PoS 2.0 `k`-Size & Plot Strength Fleet Visualizations */}
                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                            <MatrixWindow
                                deferred
                                path="root@vast-farm:~/consensus/pos2_ksize.log"
                                title="POS2_EVEN_KSIZE_FLEET_DISTRIBUTION"
                                subtitle="Effective vs raw TiB across Chia 3.0 even k-sizes (k18..k28) and legacy k32"
                                className="lg:col-span-7"
                            >
                                <MatrixBarChart
                                    title="Pool capacity across Chia 3.0 PoS 2.0 k-sizes"
                                    data={pos2Dist.by_k_size || []}
                                    xKey="label"
                                    barKey="effective_tib"
                                    barLabel="Effective PoS 2.0 TiB"
                                    barColor="#22c55e"
                                    unit=" TiB"
                                />
                            </MatrixWindow>

                            <MatrixWindow
                                deferred
                                path="root@vast-farm:~/consensus/pos2_strength.log"
                                title="PLOT_STRENGTH_COMPRESSION_TIERS"
                                subtitle="CHIP-0048 strength parameter share across active harvesters"
                                className="lg:col-span-5"
                            >
                                <MatrixDonutChart
                                    title="Effective TiB share by CHIP-0048 plot strength tier"
                                    centerTop={`${stats.pos2_share_pct || 91}%`}
                                    centerBottom="PoS 2.0 Share"
                                    segments={pos2Dist.by_strength || []}
                                    labelKey="label"
                                    valueKey="effective_tib"
                                    unit=" TiB"
                                />
                            </MatrixWindow>
                        </div>

                        {/* 4. `$ tail -n 20 blocks.log` Recent Blocks & Bag Commitments */}
                        <MatrixWindow
                            deferred
                            path="root@vast-farm:~/blocks/$ tail -n 20 blocks.log"
                            title="RECENT_POOL_BLOCKS_LUCK_AND_BAG_COMMITMENTS"
                            rightBadge={
                                <button
                                    type="button"
                                    onClick={() => navigateView('bags', '/bags')}
                                    className="text-cyan-300 hover:underline"
                                >
                                    INSPECT_ALL_BAGS →
                                </button>
                            }
                        >
                            <ResponsiveTable
                                caption="Recent blocks won by Vast.Farm harvesters"
                                columns={blockColumns}
                                rows={dashboard?.recent_blocks || []}
                                getRowKey={(b) => b.height}
                            />
                        </MatrixWindow>
                    </>
                )}

                {activeView === 'pos2' && (
                    <Pos2LabView
                        poolInfo={dashboard?.pool}
                        stats={dashboard?.stats}
                        currentTheme={currentTheme}
                    />
                )}

                {activeView === 'bags' && (
                    <BagExplorerView
                        bags={dashboard?.bags || []}
                        l1RpcSession={l1RpcSession}
                        onChangeL1RpcSession={setL1RpcSession}
                        announceFieldError={announceFieldError}
                        currentTheme={currentTheme}
                    />
                )}

                {activeView === 'datalayer' && (
                    <DataLayerHubView
                        dashboard={dashboard}
                        apiBase={apiBase}
                        onChangeApiBase={setApiBase}
                        onImportCapsule={handleImportCapsule}
                        l1RpcSession={l1RpcSession}
                        announceFieldError={announceFieldError}
                        currentTheme={currentTheme}
                    />
                )}

                {activeView === 'agents' && (
                    <AgentSwarmView
                        dashboard={dashboard}
                        apiBase={apiBase}
                        currentTheme={currentTheme}
                        onRefreshDashboard={refreshDashboard}
                    />
                )}

                {activeView === 'leaderboard' && (
                    <div className="space-y-6">
                        <MatrixWindow
                            path="root@vast-farm:~/leaderboard/top_harvesters.db"
                            rightBadge={`EPOCH #${dl.epoch || 102}`}
                        >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                    <h2 className="text-2xl font-black text-white">Harvester Leaderboard</h2>
                                    <p className="font-mono text-xs text-gray-300">
                                        Cryptographically anchored in DataLayer Root{' '}
                                        <code className="text-green-400">
                                            {String(dl.root_hash || '').slice(0, 22)}…
                                        </code>
                                    </p>
                                </div>
                            </div>

                            <MatrixHorizontalBarChart
                                items={dashboard?.top_farmers || []}
                                labelKey="display_name"
                                primaryKey="effective_tib"
                                primaryLabel="Effective PoS 2.0 Space (TiB)"
                                primaryColor="#22c55e"
                                secondaryKey="raw_tib"
                                secondaryLabel="Raw Physical Space (TiB)"
                                secondaryColor="#06b6d4"
                                unit=" TiB"
                            />

                            <ResponsiveTable
                                caption="Vast.Farm Harvester Leaderboard ranked by 24-hour points"
                                columns={leaderboardColumns}
                                rows={dashboard?.top_farmers || []}
                                getRowKey={(f) => f.launcher_id}
                            />
                        </MatrixWindow>
                    </div>
                )}

                {activeView === 'farmer' && activeFarmerRecord && (
                    <FarmerHubView
                        farmer={activeFarmerRecord}
                        allFarmers={dashboard?.top_farmers || []}
                        farmerDetail={farmerDetail}
                        farmerProofVerified={farmerProofVerified}
                        walletBadge={walletBadge}
                        payoutInput={payoutInput}
                        onChangePayoutInput={setPayoutInput}
                        difficultyInput={difficultyInput}
                        onChangeDifficultyInput={setDifficultyInput}
                        onSaveSettings={handleSaveFarmerSettings}
                        onSubmitTestPartial={handleSubmitTestPos2Partial}
                        partialSimStatus={partialSimStatus}
                        onSelectFarmer={(lid) => {
                            setConnectedFarmerId(lid);
                            window.localStorage?.setItem('vast_farmer_id', lid);
                        }}
                        onNavigateBags={() => navigateView('bags', '/bags')}
                        activeNetwork={activeNetwork}
                        announceFieldError={announceFieldError}
                        motionPaused={motionPaused}
                        currentTheme={currentTheme}
                    />
                )}

                {activeView === 'docs' && (
                    <MatrixWindow
                        path="root@vast-farm:~/docs/architecture_v3_3.md"
                        title="ARCHITECTURE_AND_PROTOCOL_SPECIFICATION"
                        rightBadge="CHIA 3.0 + DATALAYER + DIG"
                    >
                        <div className="space-y-6 font-mono text-xs">
                            <h2 className="text-2xl font-sans font-black text-white">
                                Vast.Farm v3.3 — Rust + Chia 3.0 PoS 2.0 + Serverless DIG + Live L1 Capsule
                            </h2>

                            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                                <div className="rounded border border-green-500/25 bg-black/70 p-4 space-y-2">
                                    <div className="font-bold text-green-400">1. Ultra-Light Rust Gateway</div>
                                    <p className="text-gray-300 leading-relaxed">
                                        Replaced 6 heavy PHP/Nginx/MariaDB/Redis/Reverb/Worker pods (~1.5 GB RAM) with a
                                        compiled non-root Rust `axum` + `rusqlite` WAL + `vast-core` binary (~7.2 MiB RSS,
                                        `alpine:3.21`, 0 Trivy CVEs).
                                    </p>
                                </div>
                                <div className="rounded border border-green-500/25 bg-black/70 p-4 space-y-2">
                                    <div className="font-bold text-cyan-400">2. Chia 3.0 CHIP-0048 &amp; CHIP-0059</div>
                                    <p className="text-gray-300 leading-relaxed">
                                        Full dual-stack support for Pooling v1 and Chia 3.0 Pooling v2 (`/v2/*`), `chia plots
                                        create2` even k-sizes (`18..28`), `plot_strength` (`2..32`), and `PR #21479` `PUT
                                        /farmer` `signature: null` compatibility.
                                    </p>
                                </div>
                                <div className="rounded border border-green-500/25 bg-black/70 p-4 space-y-2">
                                    <div className="font-bold text-amber-300">3. DataLayer + DIG + Secure-The-Bag</div>
                                    <p className="text-gray-300 leading-relaxed">
                                        Every farmer balance is Merkle-committed in Chia DataLayer and every payout batch is
                                        locked in a signature-free CLVM coin-tree unwindable directly from `/dApp/` on DIG
                                        Network.
                                    </p>
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-4 rounded border border-green-500/35 bg-green-500/10 p-4">
                                <div className="space-y-1">
                                    <div className="inline-flex items-center gap-2 font-bold text-green-300">
                                        <Lock className="w-4 h-4" aria-hidden="true" />
                                        <span>SECURITY SCANS, MONETARY LEDGERS &amp; PAYOUT AUDITS ARE DID-GATED</span>
                                    </div>
                                    <p className="text-gray-300">
                                        Public `/reports/*` access is disabled (`HTTP 403 Forbidden`). Authenticate with the
                                        Founder Chia DID inside `/admin` to inspect Trivy CVE scans, treasury ledgers, and
                                        CI/CD reports.
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => navigateView('admin', '/admin')}
                                    className="rounded-xs bg-green-500 px-4 py-2 font-bold uppercase text-black hover:bg-green-400"
                                >
                                    Open DID-Gated /admin →
                                </button>
                            </div>
                        </div>
                    </MatrixWindow>
                )}

                {activeView === 'admin' && (
                    <AdminPortalView
                        apiBase={apiBase}
                        dashboard={dashboard}
                        currentTheme={currentTheme}
                    />
                )}
            </main>

            {/* Footer */}
            <footer
                className={`relative z-10 border-t ${currentTheme.borderMuted} bg-black/90 py-6 px-4 font-mono text-[11px] text-gray-400`}
            >
                <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-2">
                        <Shield className="w-4 h-4 text-green-400" aria-hidden="true" />
                        <span>
                            VAST.FARM v3.3 // GREEN MATRIX + RUST + CHIA 3.0 PoS2 + DATALAYER + DIG SERVERLESS
                        </span>
                    </div>
                    <div className="flex flex-wrap gap-4">
                        <a href="/pool_info" className="hover:text-green-400">[POOL_INFO_V1]</a>
                        <a href="/v2/pool_info" className="hover:text-green-400">[POOL_INFO_V2]</a>
                        <a href="/dig.json" className="hover:text-cyan-400">[DIG_MANIFEST]</a>
                        <a href="/api/mcp" className="hover:text-amber-300">[MCP_2025_03_26]</a>
                        <a href="/llms-full.txt" className="hover:text-cyan-300">[LLMS_FULL_TXT]</a>
                        <a href="/dApp/" className="hover:text-green-300">[SERVERLESS_DAPP]</a>
                    </div>
                </div>
            </footer>

            {/* WalletConnect / Sage / Goby (`CHIP-0002`) Native Modal Dialog */}
            <ModalDialog
                open={walletModalOpen}
                onClose={() => setWalletModalOpen(false)}
                title="Connect Chia Wallet (CHIP-0002 / CHIP-0059) or Plot NFT"
                subtitle="Bind via Sage Wallet, Goby Extension, WalletConnect v2 URI, or Plot NFT Launcher ID"
            >
                <div className="space-y-4 font-mono text-xs">
                    <div>
                        <label htmlFor="wc-launcher-input" className="block text-[11px] uppercase text-gray-300">
                            Plot NFT Launcher ID (`0x...`)
                        </label>
                        <input
                            id="wc-launcher-input"
                            type="text"
                            value={launcherInput}
                            onChange={(e) => setLauncherInput(e.target.value)}
                            className="mt-1.5 w-full rounded border border-green-500/35 bg-black px-3 py-2 text-xs text-white"
                        />
                    </div>

                    <div className="flex flex-wrap gap-3">
                        <button
                            type="button"
                            onClick={handleConnectWalletExtension}
                            className="rounded-xs bg-green-500 px-4 py-2 font-bold uppercase text-black hover:bg-green-400"
                        >
                            Authenticate Sage / Goby / CHIP-0059
                        </button>
                    </div>

                    <div className="border-t border-white/10 pt-3 space-y-2">
                        <div className="flex items-center justify-between">
                            <span className="text-[11px] uppercase text-cyan-300">
                                Chia WalletConnect (`CHIP-0002`) Pairing URI:
                            </span>
                            <CopyButton
                                text={wcUri}
                                label="Copy WC URI"
                                ariaLabel="Copy Chia WalletConnect CHIP-0002 pairing URI"
                            />
                        </div>
                        <pre className="overflow-x-auto rounded bg-black p-2.5 text-[10px] text-gray-400 border border-white/10">
                            {wcUri}
                        </pre>
                    </div>
                </div>
            </ModalDialog>
        </div>
    );
}

export default function V3App({ serverlessBanner = false }) {
    return (
        <ThemeProvider>
            <VastTerminalShell serverlessBanner={serverlessBanner} />
        </ThemeProvider>
    );
}
