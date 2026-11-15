import { useMemo, useRef, useState } from 'react';
import {
    AlertTriangle,
    CheckCircle2,
    Cpu,
    GitBranch,
    HardDrive,
    ShieldAlert,
    Sparkles,
    Zap,
} from 'lucide-react';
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
import ResponsiveTable from '../Components/modern/ResponsiveTable';
import { buildFallbackFarmerAnalytics } from '../lib/seedCapsule';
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
    onNavigateBags,
    activeNetwork = 'testnet11',
    announceFieldError,
    motionPaused = false,
    currentTheme,
}) {
    const [activeTab, setActiveTab] = useState('overview');
    const [payoutTouched, setPayoutTouched] = useState(false);
    const announcedPayoutErrRef = useRef('');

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
                        subtitle="Live proof-of-space partial pipeline from edge harvesters through your PlotNFT Farmer Node into Vast.Farm CHIP-0059 consensus"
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
                        subtitle="Hourly valid Chia 3.0 PoS 2.0 (green) and legacy PoS 1.0 (cyan) partial proofs accepted"
                        rightBadge={`DIFF=${farmer.difficulty}`}
                    >
                        <MatrixBarChart
                            title="24-hour partials per hour stacked by PoS 2.0 and PoS 1.0"
                            data={analytics.partials_hourly_24h}
                            xKey="hour_label"
                            barKey="pos2"
                            barLabel="PoS 2.0 Partials (CHIP-0048)"
                            barColor="#22c55e"
                            secondaryBarKey="pos1"
                            secondaryBarLabel="PoS 1.0 Legacy Partials"
                            secondaryBarColor="#06b6d4"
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
                        subtitle="Harvester disk lookup latency histogram against Chia 8s Warning and 16s Critical signage-point thresholds"
                        rightBadge="TARGET < 5.0S"
                    >
                        <MatrixBarChart
                            title="Harvester proof lookup time distribution with 8s warning and 16s critical thresholds"
                            data={analytics.proof_time_distribution}
                            xKey="bucket"
                            barKey="count"
                            barLabel="Partials in Latency Bucket"
                            zoneColorMap={{
                                good: '#22c55e',
                                warn: '#f59e0b',
                                crit: '#ef4444',
                            }}
                            verticalThresholds={[
                                { afterBucketIndex: 4, label: '8s WARN', color: '#f59e0b' },
                                { afterBucketIndex: 6, label: '16s CRIT', color: '#ef4444' },
                            ]}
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
                                    barColor="#22c55e"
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
                                    primaryColor="#22c55e"
                                    secondaryKey="effort_pct"
                                    secondaryLabel="Single Block Effort %"
                                    secondaryColor="#06b6d4"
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
                                primaryColor="#22c55e"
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
                        subtitle="Settled XCH rewards unlocked across Chia Secure-The-Bag coin-trees"
                        rightBadge="0% CUSTODY RISK"
                    >
                        <MatrixBarChart
                            title="6-month farmer XCH earnings history"
                            data={analytics.monthly_earnings || []}
                            xKey="month"
                            barKey="payout_xch"
                            barLabel="Settled Payout (XCH)"
                            barColor="#22c55e"
                            unit=" XCH"
                        />
                    </MatrixWindow>

                    <MatrixWindow
                        path="root@vast-farm:~/farmer/bag_leaves.clvm"
                        title="SECURE_THE_BAG_COIN_TREE_ALLOCATIONS"
                        subtitle="Signature-free CLVM payout leaves verifiable & unwindable from /dApp/"
                    >
                        <ResponsiveTable
                            caption="Farmer Secure-The-Bag payout allocations"
                            columns={bagColumns}
                            rows={bagAllocations}
                            getRowKey={(b) => `${b.bag_id}-${b.epoch}`}
                            emptyMessage="No pending bag leaves for this puzzle hash; switch to cypher_harvester_01 or nakamoto_silo_pos2 to inspect live vector leaves."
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
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-green-500/20 pb-4">
                    <div className="flex items-center gap-3.5">
                        <PixelAvatar farmerId={farmer.launcher_id} size={52} />
                        <div>
                            <div className="flex flex-wrap items-center gap-2">
                                <h2 className="text-xl sm:text-2xl font-black text-white">{farmer.display_name}</h2>
                                <span className="rounded border border-green-500/40 bg-green-500/10 px-2 py-0.5 font-mono text-[10px] text-green-300">
                                    {walletBadge}
                                </span>
                                {farmerProofVerified && (
                                    <span className="inline-flex items-center gap-1 rounded border border-cyan-500/40 bg-cyan-500/10 px-2 py-0.5 font-mono text-[10px] text-cyan-300">
                                        <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                                        <span>MERKLE_VERIFIED</span>
                                    </span>
                                )}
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
                        {allFarmers.length > 1 && (
                            <div className="font-mono text-xs">
                                <label htmlFor="farmer-switcher-select" className="sr-only">
                                    Inspect Farmer Profile
                                </label>
                                <select
                                    id="farmer-switcher-select"
                                    value={farmer.launcher_id}
                                    onChange={(e) => onSelectFarmer(e.target.value)}
                                    className="rounded-xs border border-green-500/40 bg-black px-2.5 py-2 text-xs text-green-300"
                                >
                                    {allFarmers.map((f) => (
                                        <option key={f.launcher_id} value={f.launcher_id}>
                                            {f.display_name} ({f.effective_tib} TiB)
                                        </option>
                                    ))}
                                </select>
                            </div>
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
                    accentColor={currentTheme?.chartColor || '#22c55e'}
                />

                {/* Always-Reachable Chia 3.0 Pooling v2 Farmer Settings (`PR #21479` `signature: null` back-compat) */}
                <form
                    onSubmit={handleFormSubmit}
                    noValidate
                    className="grid grid-cols-1 gap-4 md:grid-cols-12 items-start border-t border-green-500/20 pt-5 font-mono text-xs"
                >
                    <div className="md:col-span-7">
                        <label htmlFor="farmer-payout-addr" className="block text-[11px] uppercase text-gray-300">
                            Payout Address (`{expectedHrp}1` Bech32m for `{activeNetwork}` or `0x` Puzzle Hash)
                        </label>
                        <span id="farmer-payout-hint" className="vast-field-hint">
                            Format: {expectedHrp}1… Bech32m coin address ({activeNetwork}) or 0x-prefixed 64-hex puzzle hash. Single-address leaf target (HD wallets scan derived indices separately).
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
        </div>
    );
}
