import { useMemo, useRef, useState } from 'react';
import {
    AlertTriangle,
    Brain,
    CheckCircle2,
    Cpu,
    GitBranch,
    HardDrive,
    Search,
    ShieldAlert,
    Sparkles,
    Star,
    Users,
    Wallet,
    Zap,
} from 'lucide-react';
import AutonomicOnboardingModal from '../Components/AutonomicOnboardingModal';
import PixelAvatar from '../Components/PixelAvatar';
import {
    FarmerTopologyMap,
    MatrixBarChart,
    MatrixDualAreaChart,
    MatrixHorizontalBarChart,
    MatrixWindow,
} from '../Components/MatrixCharts';
import AccessibleTabs from '../Components/modern/AccessibleTabs';
import CopyButton from '../Components/modern/CopyButton';
import ModalDialog from '../Components/modern/ModalDialog';
import ResponsiveTable from '../Components/modern/ResponsiveTable';
import {
    PROOF_LATENCY_THRESHOLD_TOKENS,
    PROOF_LATENCY_ZONE_TOKENS,
    VAST_UI_TOKENS,
} from '../lib/designTokens';
import { buildFallbackFarmerAnalytics, HERO_LAUNCHER_ID } from '../lib/seedCapsule';
import {
    expectedHrpForNetworkClient,
    formatMojosToXch,
    validatePayoutAddressClient,
} from '../lib/vastCore';

/**
 * Restored 5-Tab Farmer Hub (`FarmerProfile.jsx` heritage + Chia 3.0 PoS 2.0):
 * 1. `01 // OVERVIEW` (Animated Bezier Harvester -> Diamond -> Pool `NETWORK_TOPOLOGY` + KPIs)
 * 2. `02 // PARTIALS (24H)` (`PARTIALS_PER_HOUR` PoS2/PoS1 bar chart + live partial log)
 * 3. `03 // HARVESTERS` (`PROOF_TIME_DISTRIBUTION` w/ 8s WARN & 16s CRIT thresholds + node table)
 * 4. `04 // BLOCKS & LUCK` (`WIN_CADENCE` + `CUMULATIVE_LUCK` + `STREAK_TRACKER`)
 * 5. `05 // PAYOUTS & SETTINGS` (`MONTHLY_EARNINGS` + `Secure-The-Bag` allocations + `PUT /v2/farmer`)
 */
export default function FarmerHubView({
    farmer,
    allFarmers = [],
    farmerDetail,
    farmerProofVerified = false,
    walletBadge = 'PlotNFT Launcher',
    payoutInput,
    onChangePayoutInput,
    difficultyInput,
    onChangeDifficultyInput,
    onSaveSettings,
    onSubmitTestPartial,
    partialSimStatus,
    onSelectFarmer,
    onOpenWalletModal,
    onNavigateBags,
    onNavigateAgents,
    apiBase = '',
    activeNetwork = 'testnet11',
    announceFieldError,
    motionPaused = false,
    currentTheme,
}) {
    const [activeTab, setActiveTab] = useState('overview');
    const [payoutTouched, setPayoutTouched] = useState(false);
    const announcedPayoutErrRef = useRef('');

    // Farm Lookup, Pinned "My Farms" & Directory Modal State
    const [pinnedIds, setPinnedIds] = useState(() => {
        if (typeof window !== 'undefined') {
            try {
                const raw = window.localStorage?.getItem('vast_pinned_farms');
                if (raw) {
                    const parsed = JSON.parse(raw);
                    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
                }
            } catch {
                // fallback default
            }
        }
        return [HERO_LAUNCHER_ID];
    });
    const [lookupQuery, setLookupQuery] = useState('');
    const [lookupStatus, setLookupStatus] = useState('');
    const [directoryOpen, setDirectoryOpen] = useState(false);
    const [directoryFilter, setDirectoryFilter] = useState('all');
    const [directorySearch, setDirectorySearch] = useState('');
    const [autonomicModalOpen, setAutonomicModalOpen] = useState(false);
    const [autonomicMode, setAutonomicMode] = useState('AUTONOMIC_DISABLED');

    const togglePinFarm = (launcherId) => {
        if (!launcherId) return;
        setPinnedIds((prev) => {
            const exists = prev.includes(launcherId);
            const next = exists ? prev.filter((id) => id !== launcherId) : [launcherId, ...prev];
            try {
                window.localStorage?.setItem('vast_pinned_farms', JSON.stringify(next));
            } catch {
                // ignore storage quota errors
            }
            return next;
        });
    };

    const matchesFarmQuery = (f, q) => {
        if (!q) return true;
        const needle = q.toLowerCase();
        return (
            String(f.display_name || '').toLowerCase().includes(needle) ||
            String(f.launcher_id || '').toLowerCase().includes(needle) ||
            String(f.payout_address_xch || '').toLowerCase().includes(needle) ||
            String(f.payout_address_txch || '').toLowerCase().includes(needle) ||
            String(f.payout_puzzle_hash || '').toLowerCase().includes(needle)
        );
    };

    const inlineSearchMatches = useMemo(() => {
        const q = lookupQuery.trim();
        if (!q) return [];
        return allFarmers.filter((f) => matchesFarmQuery(f, q)).slice(0, 5);
    }, [allFarmers, lookupQuery]);

    const directoryFilteredFarms = useMemo(() => {
        const q = directorySearch.trim();
        return allFarmers.filter((f) => {
            if (directoryFilter === 'pinned' && !pinnedIds.includes(f.launcher_id)) return false;
            if (directoryFilter === 'pos2' && Number(f.pos1_points || 0) > 0) return false;
            return matchesFarmQuery(f, q);
        });
    }, [allFarmers, directoryFilter, directorySearch, pinnedIds]);

    const pinnedFarms = useMemo(() => {
        const out = [];
        for (const id of pinnedIds) {
            const found = allFarmers.find((f) => f.launcher_id === id);
            if (found) {
                out.push(found);
            } else if (farmer?.launcher_id === id) {
                out.push(farmer);
            }
        }
        return out;
    }, [allFarmers, pinnedIds, farmer]);

    const handleLookupSubmit = (e) => {
        e.preventDefault();
        const trimmed = lookupQuery.trim();
        if (!trimmed) {
            setDirectoryOpen(true);
            return;
        }
        // 1. Exact or fuzzy match in known farms
        const hit = allFarmers.find((f) => matchesFarmQuery(f, trimmed));
        if (hit) {
            onSelectFarmer?.(hit.launcher_id);
            setLookupQuery('');
            setLookupStatus(`Switched active farm to ${hit.display_name} (${hit.effective_tib} TiB).`);
            return;
        }
        // 2. Direct 0x... PlotNFT Launcher ID lookup (even if not in top leaderboard!)
        const hexClean = trimmed.startsWith('0x') ? trimmed.toLowerCase() : `0x${trimmed.toLowerCase()}`;
        if (/^0x[0-9a-f]{16,64}$/.test(hexClean)) {
            onSelectFarmer?.(hexClean);
            setLookupQuery('');
            setLookupStatus(`Loaded PlotNFT Launcher ID ${hexClean.slice(0, 18)}…`);
            return;
        }
        setLookupStatus(
            `No farm matched "${trimmed}". Try a farm handle, 0x… PlotNFT Launcher ID, or browse the directory.`
        );
    };

    const expectedHrp = expectedHrpForNetworkClient(activeNetwork);
    const payoutValidation = useMemo(
        () => validatePayoutAddressClient(payoutInput, activeNetwork),
        [payoutInput, activeNetwork]
    );
    const payoutInvalidVisible = payoutTouched && !payoutValidation.valid;

    const handlePayoutBlur = () => {
        setPayoutTouched(true);
        if (!payoutValidation.valid && payoutValidation.error) {
            if (announcedPayoutErrRef.current !== payoutValidation.error) {
                announcedPayoutErrRef.current = payoutValidation.error;
                announceFieldError?.(`Payout address error: ${payoutValidation.error}`);
            }
        } else {
            announcedPayoutErrRef.current = '';
        }
    };

    const handleFormSubmit = (e) => {
        setPayoutTouched(true);
        if (!payoutValidation.valid) {
            e.preventDefault();
            if (payoutValidation.error && announcedPayoutErrRef.current !== payoutValidation.error) {
                announcedPayoutErrRef.current = payoutValidation.error;
                announceFieldError?.(`Payout address error: ${payoutValidation.error}`);
            }
            return;
        }
        announcedPayoutErrRef.current = '';
        onSaveSettings?.(e);
    };

    const analytics = useMemo(() => {
        if (farmerDetail?.analytics) return farmerDetail.analytics;
        return buildFallbackFarmerAnalytics(farmer);
    }, [farmerDetail, farmer]);

    if (!farmer) return null;

    const partialsRows = farmerDetail?.partials?.length
        ? farmerDetail.partials
        : [
              {
                  id: 1,
                  harvester_id: 'nvme-rack-a-1',
                  proof_version: 2,
                  k_size: farmer.preferred_k_size,
                  plot_strength: farmer.avg_plot_strength,
                  difficulty: farmer.difficulty,
                  points_awarded: Math.round(farmer.difficulty * 1.22),
                  timestamp_unix: Math.floor(Date.now() / 1000) - 42,
              },
          ];

    const bagAllocations = farmerDetail?.bag_allocations || [];

    const partialColumns = [
        {
            key: 'id',
            header: 'Partial ID',
            render: (p) => <span className="text-green-400 font-bold">#{p.id}</span>,
        },
        {
            key: 'harvester',
            header: 'Harvester Node',
            render: (p) => <span className="text-white">{p.harvester_id}</span>,
        },
        {
            key: 'format',
            header: 'PoS Format',
            render: (p) =>
                p.proof_version === 2 ? (
                    <span className="rounded border border-green-500/40 bg-green-500/15 px-2 py-0.5 text-[10px] font-bold text-green-300">
                        PoS 2.0 · k{p.k_size} · s={p.plot_strength}
                    </span>
                ) : (
                    <span className="rounded border border-white/20 bg-white/5 px-2 py-0.5 text-[10px] text-gray-300">
                        PoS 1.0 · k{p.k_size}
                    </span>
                ),
        },
        {
            key: 'diff',
            header: 'varDiff',
            render: (p) => <span className="text-amber-300">{p.difficulty}</span>,
        },
        {
            key: 'pts',
            header: 'Points Awarded',
            render: (p) => <span className="font-bold text-cyan-300">+{p.points_awarded}</span>,
        },
    ];

    const harvesterColumns = [
        {
            key: 'id',
            header: 'Harvester ID',
            render: (h) => (
                <div>
                    <div className="font-bold text-white">{h.harvester_id}</div>
                    <div className="text-[10px] text-gray-400">{h.peer_hash}</div>
                </div>
            ),
        },
        {
            key: 'profile',
            header: 'Plot Profile',
            render: (h) => (
                <span className="rounded border border-green-500/35 bg-green-500/10 px-2 py-0.5 text-[10px] text-green-300">
                    k{h.k_size} · s={h.plot_strength}
                </span>
            ),
        },
        {
            key: 'space',
            header: 'Effective / Raw TiB',
            render: (h) => (
                <span>
                    <strong className="text-white">{h.effective_tib} TiB</strong>{' '}
                    <span className="text-gray-400">({h.est_size_tib} raw)</span>
                </span>
            ),
        },
        {
            key: 'partials',
            header: '24h Partials',
            render: (h) => <span className="text-cyan-300 font-bold">{h.partial_count}</span>,
        },
        {
            key: 'pt',
            header: 'Avg Proof Time',
            render: (h) => (
                <span className="inline-flex items-center gap-1.5 font-bold">
                    {h.status === 'GOOD' ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-green-400" aria-hidden="true" />
                    ) : h.status === 'WARN' ? (
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                    ) : (
                        <ShieldAlert className="w-3.5 h-3.5 text-red-400" aria-hidden="true" />
                    )}
                    <span className={h.status === 'GOOD' ? 'text-green-300' : 'text-amber-300'}>
                        {h.proof_time_s}s [{h.status}]
                    </span>
                </span>
            ),
        },
    ];

    const bagColumns = [
        {
            key: 'bag',
            header: 'Epoch Bag',
            render: (b) => <span className="font-bold text-green-300">{b.bag_id}</span>,
        },
        {
            key: 'height',
            header: 'Block Height',
            render: (b) => <span className="text-white">#{Number(b.block_height || 0).toLocaleString()}</span>,
        },
        {
            key: 'status',
            header: 'On-Chain State',
            render: (b) => (
                <span className="rounded border border-cyan-500/40 bg-cyan-500/10 px-2 py-0.5 text-[10px] text-cyan-300">
                    {b.status}
                </span>
            ),
        },
        {
            key: 'amount',
            header: 'Leaf Allocation',
            render: (b) => <span className="font-bold text-amber-300">{Number(b.amount_xch || 0).toFixed(4)} XCH</span>,
        },
        {
            key: 'action',
            header: 'Self-Custody Unwind',
            render: () => (
                <button
                    type="button"
                    onClick={onNavigateBags}
                    className="inline-flex items-center gap-1 text-green-300 underline decoration-dotted hover:text-green-200"
                >
                    <GitBranch className="w-3 h-3" aria-hidden="true" />
                    <span>Unwind Leaf →</span>
                </button>
            ),
        },
    ];

    const tabs = [
        {
            id: 'overview',
            label: '01 // OVERVIEW & TOPOLOGY',
            render: () => (
                <div className="space-y-6">
                    <MatrixWindow
                        path="root@vast-farm:~/farmer/network_topology.svg"
                        title="HARVESTER_TO_POOL_SIGNAL_TOPOLOGY"
                        subtitle="Edge harvesters → PlotNFT Farmer Node → Vast.Farm CHIP-0059 intake"
                        rightBadge={`${(analytics.harvesters || []).length} HARVESTERS ONLINE`}
                    >
                        <FarmerTopologyMap
                            farmer={farmer}
                            harvesters={analytics.harvesters}
                            motionPaused={motionPaused}
                        />
                    </MatrixWindow>
                </div>
            ),
        },
        {
            id: 'partials',
            label: '02 // PARTIALS (24H)',
            render: () => (
                <div className="space-y-6">
                    <MatrixWindow
                        path="root@vast-farm:~/farmer/partials_24h.log"
                        title="PARTIALS_PER_HOUR_24H"
                        subtitle="24h valid PoS 2.0 (green) & PoS 1.0 (cyan) partials"
                        rightBadge={`DIFF=${farmer.difficulty}`}
                    >
                        <MatrixBarChart
                            title="24-hour partials per hour stacked by PoS 2.0 and PoS 1.0"
                            data={analytics.partials_hourly_24h}
                            xKey="hour_label"
                            barKey="pos2"
                            barLabel="PoS 2.0 Partials (CHIP-0048)"
                            barColor={VAST_UI_TOKENS.accent}
                            secondaryBarKey="pos1"
                            secondaryBarLabel="PoS 1.0 Legacy Partials"
                            secondaryBarColor={VAST_UI_TOKENS.cyan}
                        />
                    </MatrixWindow>

                    <MatrixWindow
                        path="root@vast-farm:~/farmer/recent_partials.db"
                        title="RECENT_ACCEPTED_PARTIALS"
                        rightBadge="SQLITE_WAL + DATALAYER"
                    >
                        <ResponsiveTable
                            caption="Recent accepted partials for selected farmer"
                            columns={partialColumns}
                            rows={partialsRows}
                            getRowKey={(p) => p.id}
                        />
                    </MatrixWindow>
                </div>
            ),
        },
        {
            id: 'harvesters',
            label: '03 // HARVESTERS & LATENCY',
            render: () => (
                <div className="space-y-6">
                    <MatrixWindow
                        path="root@vast-farm:~/farmer/proof_time_dist.log"
                        title="PROOF_TIME_DISTRIBUTION"
                        subtitle="Lookup latency vs 8s WARN & 16s CRIT signage limits"
                        rightBadge="TARGET < 5.0S"
                    >
                        <MatrixBarChart
                            title="Harvester proof lookup time distribution with 8s warning and 16s critical thresholds"
                            data={analytics.proof_time_distribution}
                            xKey="bucket"
                            barKey="count"
                            barLabel="Partials in Latency Bucket"
                            zoneColorMap={PROOF_LATENCY_ZONE_TOKENS}
                            verticalThresholds={PROOF_LATENCY_THRESHOLD_TOKENS}
                        />
                    </MatrixWindow>

                    <MatrixWindow
                        path="root@vast-farm:~/farmer/harvester_fleet.json"
                        title="CONNECTED_HARVESTER_FLEET"
                        rightBadge="CHIP-0048 TELEMETRY"
                    >
                        <ResponsiveTable
                            caption="Connected harvesters and proof response latency"
                            columns={harvesterColumns}
                            rows={analytics.harvesters || []}
                            getRowKey={(h) => h.harvester_id}
                        />
                    </MatrixWindow>
                </div>
            ),
        },
        {
            id: 'luck',
            label: '04 // BLOCKS & LUCK',
            render: () => {
                const luck = analytics.luck_analytics || {};
                return (
                    <div className="space-y-6">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 font-mono">
                            <div className="matrix-window p-4">
                                <div className="text-[10px] uppercase text-gray-400">Average Win Effort</div>
                                <div className="mt-1 text-2xl font-black text-green-400">
                                    {luck.avg_effort_pct || 92.8}%
                                </div>
                                <div className="text-[11px] text-gray-400">&lt; 100% = Luckier than expected</div>
                            </div>
                            <div className="matrix-window p-4">
                                <div className="text-[10px] uppercase text-gray-400">Current Round Effort</div>
                                <div className="mt-1 text-2xl font-black text-cyan-300">
                                    {luck.current_effort_pct || 61.4}%
                                </div>
                                <div className="text-[11px] text-gray-400">Active signage-point accumulation</div>
                            </div>
                            <div className="matrix-window p-4">
                                <div className="text-[10px] uppercase text-gray-400">Pool Luck Rating</div>
                                <div className="mt-1 text-2xl font-black text-amber-300">
                                    {luck.luck_rating || 'FORTUNATE'}
                                </div>
                                <div className="text-[11px] text-gray-400">{farmer.blocks_won} blocks farmed</div>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                            <MatrixWindow
                                path="root@vast-farm:~/farmer/win_cadence.log"
                                title="WIN_CADENCE_DAYS_BETWEEN_BLOCKS"
                                subtitle="Elapsed days between consecutive PlotNFT block wins"
                            >
                                <MatrixBarChart
                                    title="Days between consecutive farmer block wins"
                                    data={luck.win_cadence || []}
                                    xKey="height"
                                    barKey="days_between"
                                    barLabel="Days Between Wins"
                                    barColor={VAST_UI_TOKENS.accent}
                                    unit="d"
                                />
                            </MatrixWindow>

                            <MatrixWindow
                                path="root@vast-farm:~/farmer/cumulative_luck.log"
                                title="CUMULATIVE_EFFORT_VS_100_BASELINE"
                                subtitle="Block effort % vs rolling average (100% dashed amber baseline)"
                            >
                                <MatrixDualAreaChart
                                    title="Cumulative block effort percentage against 100% expected baseline"
                                    data={luck.cumulative_luck || []}
                                    xKey="step"
                                    primaryKey="rolling_effort_pct"
                                    primaryLabel="Rolling Effort %"
                                    primaryColor={VAST_UI_TOKENS.accent}
                                    secondaryKey="effort_pct"
                                    secondaryLabel="Single Block Effort %"
                                    secondaryColor={VAST_UI_TOKENS.cyan}
                                    unit="%"
                                    baselineValue={100}
                                    baselineLabel="100% Expected"
                                    height={195}
                                />
                            </MatrixWindow>
                        </div>

                        <MatrixWindow
                            path="root@vast-farm:~/farmer/streak_tracker.log"
                            title="STREAK_TRACKER_EFFORT_DISTRIBUTION"
                            subtitle="Distribution of farmed blocks across luck & effort bands"
                        >
                            <MatrixHorizontalBarChart
                                items={luck.effort_distribution || []}
                                labelKey="band"
                                primaryKey="blocks"
                                primaryLabel="Blocks in Effort Band"
                                primaryColor={VAST_UI_TOKENS.accent}
                                unit=" blocks"
                            />
                        </MatrixWindow>
                    </div>
                );
            },
        },
        {
            id: 'payouts',
            label: '05 // PAYOUTS & SETTINGS',
            render: () => (
                <div className="space-y-6">
                    <MatrixWindow
                        path="root@vast-farm:~/farmer/monthly_earnings.log"
                        title="MONTHLY_XCH_EARNINGS_6M"
                        subtitle="Settled XCH across Secure-The-Bag coin-trees"
                        rightBadge="0% CUSTODY RISK"
                    >
                        <MatrixBarChart
                            title="6-month farmer XCH earnings history"
                            data={analytics.monthly_earnings || []}
                            xKey="month"
                            barKey="payout_xch"
                            barLabel="Settled Payout (XCH)"
                            barColor={VAST_UI_TOKENS.accent}
                            unit=" XCH"
                        />
                    </MatrixWindow>

                    <MatrixWindow
                        path="root@vast-farm:~/farmer/bag_leaves.clvm"
                        title="SECURE_THE_BAG_COIN_TREE_ALLOCATIONS"
                        subtitle="Keyless CLVM payout leaves unwindable from /dApp/"
                    >
                        <ResponsiveTable
                            caption="Farmer Secure-The-Bag payout allocations"
                            columns={bagColumns}
                            rows={bagAllocations}
                            getRowKey={(b) => `${b.bag_id}-${b.epoch}`}
                            emptyMessage="No pending bag leaves for this puzzle hash."
                        />
                    </MatrixWindow>
                </div>
            ),
        },
    ];

    return (
        <div className="space-y-6">
            {/* Farmer Identity & Live Partial Header */}
            <MatrixWindow
                path={`root@vast-farm:~/farmers/${farmer.display_name}`}
                rightBadge={farmerProofVerified ? 'DATALAYER_MERKLE_VERIFIED' : 'PLOTNFT_ACTIVE'}
            >
                {/* Improved Farm Switcher, Pinned "My Farms" Strip & Instant <search> Bar */}
                <div className="rounded border border-green-500/25 bg-black/75 p-3.5 space-y-3 font-mono text-xs">
                    <div className="flex flex-wrap items-end justify-between gap-3">
                        <search className="flex-1 min-w-[16rem]">
                            <form
                                action="/farmer"
                                method="GET"
                                aria-labelledby="farmer-lookup-label"
                                onSubmit={handleLookupSubmit}
                                className="space-y-1"
                            >
                                <label
                                    id="farmer-lookup-label"
                                    htmlFor="farmer-lookup-input"
                                    className="block text-[11px] font-bold uppercase text-green-300"
                                >
                                    Find or Switch Farm (Name, 0x… Launcher ID, or {expectedHrp}1… Address)
                                </label>
                                <div className="flex flex-wrap gap-2">
                                    <input
                                        id="farmer-lookup-input"
                                        name="launcher_id"
                                        type="search"
                                        value={lookupQuery}
                                        onChange={(e) => {
                                            setLookupQuery(e.target.value);
                                            if (lookupStatus) setLookupStatus('');
                                        }}
                                        autoCorrect="off"
                                        autoCapitalize="none"
                                        spellCheck={false}
                                        enterKeyHint="search"
                                        placeholder="e.g. cypher_harvester_01 or 0x2222…"
                                        className="flex-1 min-w-[13rem] rounded-xs border border-green-500/40 bg-black px-3 py-1.5 text-xs text-white"
                                    />
                                    <button
                                        type="submit"
                                        className="inline-flex items-center gap-1.5 rounded-xs bg-green-500 px-3.5 py-1.5 font-bold uppercase text-black hover:bg-green-400"
                                    >
                                        <Search className="w-3.5 h-3.5" aria-hidden="true" />
                                        <span>Load Farm</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setDirectoryOpen(true)}
                                        className="inline-flex items-center gap-1.5 rounded-xs border border-cyan-500/45 bg-cyan-500/15 px-3 py-1.5 font-bold uppercase text-cyan-200 hover:bg-cyan-500/25"
                                    >
                                        <Users className="w-3.5 h-3.5" aria-hidden="true" />
                                        <span>Browse Farms ({allFarmers.length})</span>
                                    </button>
                                    {onOpenWalletModal && (
                                        <button
                                            type="button"
                                            onClick={onOpenWalletModal}
                                            className="inline-flex items-center gap-1.5 rounded-xs border border-white/25 bg-white/5 px-3 py-1.5 font-bold uppercase text-gray-200 hover:bg-white/10"
                                        >
                                            <Wallet className="w-3.5 h-3.5 text-green-400" aria-hidden="true" />
                                            <span>WalletConnect</span>
                                        </button>
                                    )}
                                </div>
                            </form>
                        </search>
                    </div>

                    {/* Instant Live-Filtered Match Suggestions While Typing */}
                    {inlineSearchMatches.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-white/10">
                            <span className="text-[10px] uppercase text-cyan-300 font-bold">Instant Matches:</span>
                            {inlineSearchMatches.map((m) => (
                                <button
                                    key={m.launcher_id}
                                    type="button"
                                    onClick={() => {
                                        onSelectFarmer?.(m.launcher_id);
                                        setLookupQuery('');
                                        setLookupStatus(`Switched active farm to ${m.display_name}.`);
                                    }}
                                    className="inline-flex items-center gap-2 rounded border border-cyan-500/40 bg-cyan-950/30 px-2.5 py-1 text-xs text-white hover:border-cyan-300"
                                >
                                    <PixelAvatar farmerId={m.launcher_id} size={18} />
                                    <span className="font-bold text-cyan-200">{m.display_name}</span>
                                    <span className="text-[10px] text-gray-400">{m.effective_tib} TiB</span>
                                </button>
                            ))}
                        </div>
                    )}

                    {lookupStatus && (
                        <p role="status" className="text-[11px] text-amber-300">
                            {lookupStatus}
                        </p>
                    )}

                    {/* Pinned "My Farms" 1-Click Switcher Pills */}
                    {pinnedFarms.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-green-500/15">
                            <span className="text-[10px] uppercase text-gray-400 font-bold">
                                ★ Pinned Farms:
                            </span>
                            {pinnedFarms.map((pf) => {
                                const isCurrent = pf.launcher_id === farmer.launcher_id;
                                return (
                                    <button
                                        key={pf.launcher_id}
                                        type="button"
                                        aria-pressed={isCurrent}
                                        onClick={() => onSelectFarmer?.(pf.launcher_id)}
                                        className={`inline-flex items-center gap-1.5 rounded-xs border px-2.5 py-1 text-[11px] transition-colors ${
                                            isCurrent
                                                ? 'border-green-400 bg-green-500/20 text-green-200 font-bold'
                                                : 'border-white/15 bg-black/60 text-gray-300 hover:border-green-500/40 hover:text-white'
                                        }`}
                                    >
                                        <PixelAvatar farmerId={pf.launcher_id} size={16} />
                                        <span>{pf.display_name}</span>
                                        <span className="text-[10px] text-cyan-300">{pf.effective_tib} TiB</span>
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </div>

                {/* Active Farm Identity & Primary Actions */}
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-green-500/20 pb-4">
                    <div className="flex items-center gap-3.5">
                        <PixelAvatar farmerId={farmer.launcher_id} size={52} />
                        <div>
                            <div className="flex flex-wrap items-center gap-2">
                                <h2 className="text-xl sm:text-2xl font-black text-white">{farmer.display_name}</h2>
                                <span className="rounded border border-green-500/40 bg-green-500/10 px-2 py-0.5 font-mono text-[10px] text-green-300">
                                    {farmer.unregistered_preview ? 'New / Unindexed PlotNFT' : walletBadge}
                                </span>
                                {farmerProofVerified && (
                                    <span className="inline-flex items-center gap-1 rounded border border-cyan-500/40 bg-cyan-500/10 px-2 py-0.5 font-mono text-[10px] text-cyan-300">
                                        <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                                        <span>MERKLE_VERIFIED</span>
                                    </span>
                                )}
                                <button
                                    type="button"
                                    aria-pressed={pinnedIds.includes(farmer.launcher_id)}
                                    onClick={() => togglePinFarm(farmer.launcher_id)}
                                    className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[10px] uppercase ${
                                        pinnedIds.includes(farmer.launcher_id)
                                            ? 'border-amber-400/50 bg-amber-500/15 text-amber-200 font-bold'
                                            : 'border-white/20 bg-white/5 text-gray-300 hover:text-white'
                                    }`}
                                >
                                    <Star className="w-3 h-3" aria-hidden="true" />
                                    <span>{pinnedIds.includes(farmer.launcher_id) ? 'Pinned' : 'Pin Farm'}</span>
                                </button>
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-xs text-gray-400">
                                <span className="truncate max-w-xs sm:max-w-md">{farmer.launcher_id}</span>
                                <CopyButton
                                    text={farmer.launcher_id}
                                    label="Copy ID"
                                    ariaLabel="Copy farmer launcher ID"
                                />
                            </div>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            onClick={() => setAutonomicModalOpen(true)}
                            className={`inline-flex items-center gap-1.5 rounded-xs border px-3.5 py-2 font-mono text-xs font-bold ${
                                autonomicMode === 'AUTONOMIC_DISABLED'
                                    ? 'border-white/25 bg-white/5 text-gray-200 hover:bg-white/10'
                                    : 'border-green-400/70 bg-green-500/20 text-green-200 hover:bg-green-500/30'
                            }`}
                        >
                            <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>
                                {autonomicMode === 'AUTONOMIC_DISABLED'
                                    ? 'Autonomic MCP 2.0 (Off)'
                                    : `Autonomic MCP 2.0 (${autonomicMode})`}
                            </span>
                        </button>

                        {onNavigateAgents && (
                            <button
                                type="button"
                                onClick={onNavigateAgents}
                                className="inline-flex items-center gap-1.5 rounded-xs border border-cyan-400/60 bg-cyan-500/15 px-3.5 py-2 font-mono text-xs font-bold uppercase text-cyan-200 hover:bg-cyan-500/25"
                            >
                                <Brain className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Diagnose Farm with AI Agent →</span>
                            </button>
                        )}

                        <button
                            type="button"
                            onClick={onSubmitTestPartial}
                            className="inline-flex items-center gap-1.5 rounded-xs border border-green-400 bg-green-500/20 px-4 py-2 font-mono text-xs font-bold uppercase text-green-300 hover:bg-green-500/30"
                        >
                            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Submit Live PoS 2.0 Partial (k28 · s16)</span>
                        </button>
                    </div>
                </div>

                {farmer.unregistered_preview && (
                    <div className="rounded border border-amber-500/40 bg-amber-950/30 p-3 font-mono text-xs text-amber-200">
                        No partials recorded this epoch yet. Point your farmer at <code>https://vast.farm</code> or
                        click <strong>Submit Live PoS 2.0 Partial</strong> above.
                    </div>
                )}

                {partialSimStatus && (
                    <div
                        role="status"
                        className="rounded border border-green-500/40 bg-green-500/10 p-3 font-mono text-xs text-green-300"
                    >
                        {partialSimStatus}
                    </div>
                )}

                {/* 4 Core Farmer KPI Cards */}
                <div className="grid grid-cols-2 gap-4 md:grid-cols-4 font-mono">
                    <div className="rounded border border-green-500/25 bg-black/60 p-4">
                        <div className="flex items-center justify-between text-[10px] uppercase text-gray-400">
                            <span>24h Total Points</span>
                            <Zap className="w-3.5 h-3.5 text-green-400" aria-hidden="true" />
                        </div>
                        <div className="mt-1 text-xl font-black text-green-400">
                            {farmer.points_24h.toLocaleString()}
                        </div>
                        <div className="text-[11px] text-gray-400">
                            PoS2: {farmer.pos2_points.toLocaleString()} · PoS1: {farmer.pos1_points.toLocaleString()}
                        </div>
                    </div>
                    <div className="rounded border border-green-500/25 bg-black/60 p-4">
                        <div className="flex items-center justify-between text-[10px] uppercase text-gray-400">
                            <span>Effective Farm Size</span>
                            <HardDrive className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
                        </div>
                        <div className="mt-1 text-xl font-black text-white">{farmer.effective_tib} TiB</div>
                        <div className="text-[11px] text-cyan-300">
                            k{farmer.preferred_k_size} · Strength s={farmer.avg_plot_strength}
                        </div>
                    </div>
                    <div className="rounded border border-green-500/25 bg-black/60 p-4">
                        <div className="flex items-center justify-between text-[10px] uppercase text-gray-400">
                            <span>Current Difficulty</span>
                            <Cpu className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                        </div>
                        <div className="mt-1 text-xl font-black text-amber-300">{farmer.difficulty}</div>
                        <div className="text-[11px] text-gray-400">Auto-tuned CHIP-0059 varDiff</div>
                    </div>
                    <div className="rounded border border-green-500/25 bg-black/60 p-4">
                        <div className="text-[10px] uppercase text-gray-400">Total Settled</div>
                        <div className="mt-1 text-xl font-black text-green-300">
                            {formatMojosToXch(farmer.total_paid_mojos_str ?? farmer.total_paid_mojos, 4)} XCH
                        </div>
                        <div className="text-[11px] text-gray-400">{farmer.blocks_won} blocks won</div>
                    </div>
                </div>

                {/* 5-Tab Farmer Visualizations */}
                <AccessibleTabs
                    label="Farmer Hub Telemetry Sections"
                    tabs={tabs}
                    activeId={activeTab}
                    onChange={setActiveTab}
                    accentColor={currentTheme?.chartColor || VAST_UI_TOKENS.accent}
                />

                {/* Always-Reachable Chia 3.0 Pooling v2 Farmer Settings (`PR #21479` `signature: null` back-compat) */}
                <form
                    onSubmit={handleFormSubmit}
                    noValidate
                    className="grid grid-cols-1 gap-4 md:grid-cols-12 items-start border-t border-green-500/20 pt-5 font-mono text-xs"
                >
                    <div className="md:col-span-7">
                        <label htmlFor="farmer-payout-addr" className="block text-[11px] uppercase text-gray-300">
                            Payout Address ({expectedHrp}1 Bech32m on {activeNetwork} or 0x Puzzle Hash)
                        </label>
                        <span id="farmer-payout-hint" className="vast-field-hint">
                            {expectedHrp}1… coin address ({activeNetwork}) or 64-hex puzzle hash.
                        </span>
                        <input
                            id="farmer-payout-addr"
                            type="text"
                            value={payoutInput}
                            onChange={(e) => onChangePayoutInput?.(e.target.value)}
                            onBlur={handlePayoutBlur}
                            aria-invalid={payoutInvalidVisible ? 'true' : 'false'}
                            aria-describedby={
                                payoutInvalidVisible
                                    ? 'farmer-payout-hint farmer-payout-error'
                                    : 'farmer-payout-hint'
                            }
                            data-error="farmer-payout-error"
                            className={`mt-1 w-full rounded-xs border border-green-500/35 bg-black px-3 py-2 text-xs text-white ${
                                payoutInvalidVisible ? 'user-invalid-fallback' : ''
                            }`}
                        />
                        {payoutInvalidVisible && (
                            <p id="farmer-payout-error" className="vast-field-error" style={{ display: 'block' }}>
                                <span role="img" aria-label="Error">❌</span> {payoutValidation.error}
                            </p>
                        )}
                    </div>
                    <div className="md:col-span-3">
                        <label htmlFor="farmer-diff-input" className="block text-[11px] uppercase text-gray-300">
                            Suggested Difficulty (&gt;= 10)
                        </label>
                        <span id="farmer-diff-hint" className="vast-field-hint">
                            Auto-tuned varDiff floor (&gt;= 10)
                        </span>
                        <input
                            id="farmer-diff-input"
                            type="number"
                            min="10"
                            aria-describedby="farmer-diff-hint"
                            value={difficultyInput}
                            onChange={(e) => onChangeDifficultyInput?.(e.target.value)}
                            className="mt-1 w-full rounded-xs border border-green-500/35 bg-black px-3 py-2 text-xs text-white"
                        />
                    </div>
                    <div className="md:col-span-2 md:pt-8">
                        <button
                            type="submit"
                            className="w-full rounded-xs bg-green-500 px-4 py-2 font-bold uppercase text-black hover:bg-green-400"
                        >
                            Save v2
                        </button>
                    </div>
                </form>
            </MatrixWindow>

            {/* Accessible Farm Directory & Multi-PlotNFT Picker Modal */}
            <ModalDialog
                open={directoryOpen}
                onClose={() => setDirectoryOpen(false)}
                title="Browse, Search & Bookmark Pool Farms"
                subtitle="Filter by handle, 0x… Launcher ID, or payout address — or pin farms to your toolbar."
            >
                <div className="space-y-4 font-mono text-xs">
                    <div className="space-y-2">
                        <label htmlFor="farm-dir-search" className="block text-[11px] font-bold uppercase text-green-300">
                            Filter Active Farms ({directoryFilteredFarms.length} of {allFarmers.length})
                        </label>
                        <input
                            id="farm-dir-search"
                            type="search"
                            value={directorySearch}
                            onChange={(e) => setDirectorySearch(e.target.value)}
                            autoCorrect="off"
                            autoCapitalize="none"
                            spellCheck={false}
                            placeholder="Type farm name, 0x launcher ID, or payout address…"
                            className="w-full rounded border border-green-500/40 bg-black px-3 py-2 text-xs text-white"
                        />

                        <div className="flex flex-wrap gap-1.5 pt-1" role="group" aria-label="Farm directory category filter">
                            {[
                                { id: 'all', label: `All Farms (${allFarmers.length})` },
                                { id: 'pinned', label: `★ Pinned (${pinnedIds.length})` },
                                { id: 'pos2', label: '100% Chia 3.0 PoS 2.0' },
                            ].map((flt) => (
                                <button
                                    key={flt.id}
                                    type="button"
                                    aria-pressed={directoryFilter === flt.id}
                                    onClick={() => setDirectoryFilter(flt.id)}
                                    className={`rounded px-2.5 py-1 text-[11px] uppercase ${
                                        directoryFilter === flt.id
                                            ? 'bg-green-500/25 border border-green-400 text-green-200 font-bold'
                                            : 'bg-white/5 border border-white/15 text-gray-300 hover:text-white'
                                    }`}
                                >
                                    {flt.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="space-y-2 max-h-[22rem] overflow-y-auto pr-1">
                        {directoryFilteredFarms.map((item) => {
                            const selected = item.launcher_id === farmer.launcher_id;
                            const pinned = pinnedIds.includes(item.launcher_id);
                            return (
                                <div
                                    key={item.launcher_id}
                                    className={`flex flex-wrap items-center justify-between gap-3 rounded border p-3 transition-colors ${
                                        selected
                                            ? 'border-green-400 bg-green-950/35'
                                            : 'border-white/15 bg-black/75 hover:border-green-500/45'
                                    }`}
                                >
                                    <div className="flex items-center gap-3 min-w-0">
                                        <PixelAvatar farmerId={item.launcher_id} size={36} />
                                        <div className="min-w-0 space-y-0.5">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="font-bold text-white">{item.display_name}</span>
                                                <span className="rounded border border-green-500/35 bg-green-500/10 px-1.5 py-0.5 text-[10px] text-green-300">
                                                    k{item.preferred_k_size || 28} · s={item.avg_plot_strength || 16}
                                                </span>
                                                {selected && (
                                                    <span className="rounded bg-green-500 px-1.5 py-0.5 text-[10px] font-black text-black">
                                                        ACTIVE
                                                    </span>
                                                )}
                                            </div>
                                            <div className="text-[11px] text-gray-400 truncate max-w-[19rem]">
                                                {item.launcher_id}
                                            </div>
                                            <div className="text-[11px] text-cyan-300">
                                                <strong>{item.effective_tib} TiB</strong> effective ·{' '}
                                                {Number(item.points_24h || 0).toLocaleString()} pts (24h)
                                            </div>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-2">
                                        <button
                                            type="button"
                                            aria-pressed={pinned}
                                            aria-label={`${pinned ? 'Unpin' : 'Pin'} ${item.display_name}`}
                                            onClick={() => togglePinFarm(item.launcher_id)}
                                            className={`rounded border px-2.5 py-1.5 text-[11px] ${
                                                pinned
                                                    ? 'border-amber-400/50 bg-amber-500/15 text-amber-200 font-bold'
                                                    : 'border-white/20 bg-white/5 text-gray-300 hover:text-white'
                                            }`}
                                        >
                                            {pinned ? '★ Pinned' : '☆ Pin'}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                onSelectFarmer?.(item.launcher_id);
                                                setDirectoryOpen(false);
                                            }}
                                            className="rounded-xs bg-green-500 px-3 py-1.5 text-[11px] font-bold uppercase text-black hover:bg-green-400"
                                        >
                                            {selected ? 'Selected' : 'Inspect Farm'}
                                        </button>
                                    </div>
                                </div>
                            );
                        })}

                        {directoryFilteredFarms.length === 0 && (
                            <div className="rounded border border-white/15 bg-black/60 p-4 text-center text-gray-400">
                                No farms matched your filter. Paste any <code>0x…</code> Launcher ID in the lookup box
                                on Farmer Hub to inspect a brand-new PlotNFT directly.
                            </div>
                        )}
                    </div>
                </div>
            </ModalDialog>

            <AutonomicOnboardingModal
                open={autonomicModalOpen}
                onClose={() => setAutonomicModalOpen(false)}
                farmer={farmer}
                apiBase={apiBase}
                activeNetwork={activeNetwork}
                onPolicyUpdated={(pol) => setAutonomicMode(pol?.mode || 'AUTONOMIC_DISABLED')}
            />
        </div>
    );
}
