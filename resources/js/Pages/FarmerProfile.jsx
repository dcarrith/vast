import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, usePage, router } from '@inertiajs/react';
import { useTheme } from '@/Contexts/ThemeContext';
import { useFarmerChannel } from '@/hooks/useFarmerChannel';
import { useWsGlow } from '@/hooks/useWsGlow';
import { useState, useCallback } from 'react';
import PixelAvatar from '@/Components/PixelAvatar';
import {
    Activity, Zap, HardDrive, Box, ArrowLeft, Clock,
    TrendingUp, ChevronRight, CheckCircle, XCircle, Trophy, Network,
    Target, Flame, BarChart3, Terminal, LogOut, Settings, Wallet
} from 'lucide-react';
import {
    AreaChart, Area, BarChart, Bar, LineChart, Line, XAxis, YAxis,
    CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine
} from 'recharts';

const tabs = [
    { id: 'overview', label: 'OVERVIEW', icon: Activity, description: 'Farm statistics' },
    { id: 'partials', label: 'PARTIALS', icon: Zap, description: 'Proof submissions' },
    { id: 'harvesters', label: 'HARVESTERS', icon: HardDrive, description: 'Connected machines' },
    { id: 'blocks', label: 'BLOCKS', icon: Box, description: 'Blocks found & luck' },
    { id: 'payouts', label: 'PAYOUTS', icon: Wallet, description: 'Earnings & payouts' },
];

/* ─── STAT CARD ─── */
function StatCard({ label, value, sub, icon: Icon, glowClass = '' }) {
    const { currentTheme } = useTheme();
    return (
        <div className={`border ${currentTheme.border900} rounded bg-black p-4 ${currentTheme.hoverBorder} transition-colors`}>
            <div className="flex items-center gap-2 mb-2">
                {Icon && <Icon size={14} className={currentTheme.textDim} />}
                <span className={`text-[10px] ${currentTheme.textDim} font-mono tracking-widest`}>{label}</span>
            </div>
            <div className={`${currentTheme.textBright} font-bold text-lg font-mono ${glowClass}`}>{value}</div>
            {sub && <div className={`${currentTheme.textMuted} text-[10px] font-mono mt-1`}>{sub}</div>}
        </div>
    );
}

/* ─── CHART TOOLTIP ─── */
function MatrixTooltip({ active, payload, label }) {
    const { currentTheme } = useTheme();
    if (!active || !payload?.length) return null;
    return (
        <div className={`bg-black border ${currentTheme.border800} px-3 py-2 rounded text-xs font-mono`}>
            <div className={`${currentTheme.text} mb-1`}>{label}</div>
            {payload.map((p, i) => (
                <div key={i} className={currentTheme.textBright}>{p.name}: <span className="font-bold">{p.value}</span></div>
            ))}
        </div>
    );
}

/* ─── FULL-WIDTH OVERVIEW NETWORK MAP (Stitch Topology Widget Design) ─── */
function OverviewNetworkMap({ harvesters, farmer, stats }) {
    const { currentTheme } = useTheme();
    const c = currentTheme.colors;

    if (!harvesters || harvesters.length === 0) {
        return (
            <div className={`border ${currentTheme.border900} rounded bg-black p-8 text-center`}>
                <Network size={32} className={`${currentTheme.textDim} mx-auto mb-2`} />
                <p className={`${currentTheme.textMuted} text-xs font-mono`}>NO_HARVESTERS_DETECTED // AWAITING_CONNECTION</p>
            </div>
        );
    }

    const getHealthColor = (h) => {
        if (h.hours_since_last >= 48) return { stroke: '#6b7280', fill: '#374151', label: 'STALE' };
        if (h.proof_time_s > 16) return { stroke: '#ef4444', fill: '#991b1b', label: 'CRITICAL' };
        if (h.proof_time_s >= 8) return { stroke: '#f59e0b', fill: '#92400e', label: 'WARNING' };
        return { stroke: '#22c55e', fill: '#166534', label: 'HEALTHY' };
    };

    const getPulseDur = (h) => {
        const r = h.partial_count;
        if (r > 50) return 1.5; if (r > 20) return 2.5; if (r > 5) return 3.5; return 5;
    };

    // Generate fake sparkline data (last 6 proof times) from the proof_time_s
    const getSparkline = (h) => {
        const base = h.proof_time_s || 5;
        const seed = parseInt(h.harvester_id?.slice(-4) || '0', 16) || 1;
        return Array.from({ length: 6 }, (_, j) => {
            const jitter = ((seed * (j + 1) * 7) % 11) - 5;
            return Math.max(0.5, Math.min(25, base + jitter * 0.6));
        });
    };

    const count = harvesters.length;
    const totalProofs = harvesters.reduce((s, h) => s + h.partial_count, 0);
    const avgPT = count > 0
        ? (harvesters.reduce((s, h) => s + h.avg_proof_time, 0) / count).toFixed(1)
        : '—';

    // Layout constants — full-width "data pipeline" design
    const W = 1200, H = Math.max(500, count * 66 + 100);  // grows with harvesters
    const badgeW = 220, badgeH = 56;
    const badgeX = 24;                                     // left column
    const badgeStartY = 36;
    const badgeGap = 10;                                   // PT now inside badge
    const diamondCx = W * 0.50, diamondCy = H * 0.50;     // center diamond
    const diamondSize = 110;                                // half-diagonal of diamond
    const poolX = W * 0.82, poolY = diamondCy;             // pool on right

    // Stack harvesters vertically
    const harvesterPositions = harvesters.map((_, i) => ({
        x: badgeX + badgeW,
        y: badgeStartY + i * (badgeH + badgeGap) + badgeH / 2,
    }));

    // Diamond vertex points
    const diamondPoints = `${diamondCx},${diamondCy - diamondSize} ${diamondCx + diamondSize},${diamondCy} ${diamondCx},${diamondCy + diamondSize} ${diamondCx - diamondSize},${diamondCy}`;
    const diamondLeft = { x: diamondCx - diamondSize, y: diamondCy };
    const diamondRight = { x: diamondCx + diamondSize, y: diamondCy };

    return (
        <div>
            <h3 className={`flex items-center gap-2 ${currentTheme.text} font-bold text-sm mb-3 border-b ${currentTheme.border900} pb-2 font-mono`}>
                <Network size={14} /> &gt;&gt; NETWORK_TOPOLOGY
            </h3>
            <div className={`border ${currentTheme.border900} rounded bg-black overflow-hidden`} style={{ position: 'relative' }}>
                {/* Subtle grid overlay */}
                <div style={{
                    position: 'absolute', inset: 0, opacity: 0.04,
                    backgroundImage: `linear-gradient(${c.primary} 1px, transparent 1px), linear-gradient(90deg, ${c.primary} 1px, transparent 1px)`,
                    backgroundSize: '40px 40px', pointerEvents: 'none', zIndex: 0,
                }} />

                <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ position: 'relative', zIndex: 1 }}>
                    <defs>
                        <filter id="ovGlow2" x="-50%" y="-50%" width="200%" height="200%">
                            <feGaussianBlur stdDeviation="3" result="blur" />
                            <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
                        </filter>
                        <filter id="ovDiamondGlow" x="-40%" y="-40%" width="180%" height="180%">
                            <feGaussianBlur stdDeviation="8" result="blur" />
                            <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
                        </filter>
                    </defs>

                    {/* ═══ BEZIER CURVES: harvester → farmer diamond ═══ */}
                    {harvesters.map((h, i) => {
                        const hp = harvesterPositions[i];
                        const dx = diamondLeft.x, dy = diamondLeft.y;
                        // Smooth bezier curve with control points for gentle S-curve
                        const midX = (hp.x + dx) / 2;
                        const cpOffset = 40 + (i % 3) * 20;  // slight variation per link
                        const pathD = `M${hp.x},${hp.y} C${midX + cpOffset},${hp.y} ${midX - cpOffset},${dy} ${dx},${dy}`;
                        const pathId = `ov2-link-${i}`;
                        const dur = getPulseDur(h);
                        const hc = getHealthColor(h);
                        const stale = h.hours_since_last >= 48;
                        return (
                            <g key={`link-${i}`}>
                                <path d={pathD} fill="none"
                                    stroke={hc.stroke} strokeOpacity={stale ? 0.08 : 0.25} strokeWidth={1.8} />
                                <path id={pathId} d={pathD} fill="none" stroke="none" />
                                {!stale && (
                                    <circle r="3.5" fill={hc.stroke} filter="url(#ovGlow2)">
                                        <animateMotion dur={`${dur}s`} repeatCount="indefinite" begin={`${i * 0.3}s`}>
                                            <mpath href={`#${pathId}`} />
                                        </animateMotion>
                                    </circle>
                                )}
                                {!stale && (
                                    <circle r="2" fill={hc.stroke} opacity={0.3}>
                                        <animateMotion dur={`${dur}s`} repeatCount="indefinite" begin={`${i * 0.3 + dur * 0.2}s`}>
                                            <mpath href={`#${pathId}`} />
                                        </animateMotion>
                                    </circle>
                                )}
                            </g>
                        );
                    })}

                    {/* ═══ BEZIER CURVE: farmer diamond → pool ═══ */}
                    {(() => {
                        const fx = diamondRight.x, fy = diamondRight.y;
                        const px = poolX - 90, py = poolY;
                        const poolPathD = `M${fx},${fy} C${fx + 80},${fy} ${px - 80},${py} ${px},${py}`;
                        return (
                            <g>
                                <path d={poolPathD} fill="none"
                                    stroke={c.primary} strokeOpacity={0.3} strokeWidth={2.5} strokeDasharray="8 5" />
                                <path id="ov2-pool-link" d={poolPathD} fill="none" stroke="none" />
                                <circle r="4.5" fill={c.primary} filter="url(#ovGlow2)">
                                    <animateMotion dur="2s" repeatCount="indefinite"><mpath href="#ov2-pool-link" /></animateMotion>
                                </circle>
                                <circle r="2.5" fill={c.primary} opacity={0.3}>
                                    <animateMotion dur="2s" repeatCount="indefinite" begin="0.5s"><mpath href="#ov2-pool-link" /></animateMotion>
                                </circle>
                            </g>
                        );
                    })()}

                    {/* ═══ FARMER DIAMOND NODE (rotated square — solid border) ═══ */}
                    <polygon points={diamondPoints} fill="black"
                        stroke={c.primary} strokeWidth={3}
                        filter="url(#ovDiamondGlow)" />
                    {/* Inner diamond */}
                    <polygon points={`${diamondCx},${diamondCy - diamondSize + 18} ${diamondCx + diamondSize - 18},${diamondCy} ${diamondCx},${diamondCy + diamondSize - 18} ${diamondCx - diamondSize + 18},${diamondCy}`}
                        fill="none" stroke={c.primary} strokeWidth={0.7} strokeOpacity={0.25} />
                    <text x={diamondCx} y={diamondCy - 38} textAnchor="middle" fill={c.primary}
                        fontSize="10" fontFamily="monospace" fontWeight="bold" letterSpacing="2" opacity={0.7}>
                        FARMER_NODE
                    </text>
                    <text x={diamondCx} y={diamondCy - 12} textAnchor="middle" fill="white"
                        fontSize="16" fontFamily="monospace" fontWeight="bold">
                        {farmer.name?.substring(0, 14) || 'UNKNOWN'}
                    </text>
                    <text x={diamondCx} y={diamondCy + 14} textAnchor="middle" fill={c.primary}
                        fontSize="14" fontFamily="monospace" fontWeight="bold">
                        {stats?.est_size_tib || '—'} TiB
                    </text>
                    <text x={diamondCx} y={diamondCy + 36} textAnchor="middle" fill={c.primary}
                        fontSize="9" fontFamily="monospace" opacity={0.5}>
                        {count} NODE{count !== 1 ? 'S' : ''} ACTIVE
                    </text>

                    {/* ═══ POOL SERVER NODE (larger) ═══ */}
                    <rect x={poolX - 90} y={poolY - 60} width={180} height={120} rx={6}
                        fill="black" stroke={c.primary} strokeWidth={2} />
                    {/* Terminal dots */}
                    <circle cx={poolX - 72} cy={poolY - 46} r={3} fill="#ef4444" />
                    <circle cx={poolX - 61} cy={poolY - 46} r={3} fill="#f59e0b" />
                    <circle cx={poolX - 50} cy={poolY - 46} r={3} fill="#22c55e" />
                    <text x={poolX + 72} y={poolY - 42} textAnchor="end" fill={c.primary}
                        fontSize="8" fontFamily="monospace" fontWeight="bold" letterSpacing="0.5" opacity={0.5}>
                        TERM_01
                    </text>
                    {/* Divider line */}
                    <line x1={poolX - 82} y1={poolY - 34} x2={poolX + 82} y2={poolY - 34}
                        stroke={c.primary} strokeOpacity={0.2} strokeWidth={0.7} />
                    <text x={poolX - 74} y={poolY - 18} fill={c.primary}
                        fontSize="8" fontFamily="monospace" opacity={0.6}>
                        &gt; DESTINATION:
                    </text>
                    <text x={poolX} y={poolY + 8} textAnchor="middle" fill="white"
                        fontSize="18" fontFamily="monospace" fontWeight="bold">
                        VAST_POOL
                    </text>
                    {/* Status indicator */}
                    <text x={poolX - 74} y={poolY + 32} fill={c.primary}
                        fontSize="8" fontFamily="monospace" opacity={0.5}>
                        STATUS:
                    </text>
                    <text x={poolX + 16} y={poolY + 32} textAnchor="start" fill={c.primary}
                        fontSize="8" fontFamily="monospace" fontWeight="bold" letterSpacing="0.5">
                        ONLINE
                    </text>
                    <circle cx={poolX + 72} cy={poolY + 29} r={4} fill={c.primary}>
                        <animate attributeName="opacity" values="1;0.2;1" dur="2s" repeatCount="indefinite" />
                    </circle>
                    {/* Inner scanline effect */}
                    <rect x={poolX - 82} y={poolY + 44} width={164} height={1.5} fill={c.primary} opacity={0.08}>
                        <animate attributeName="y" values={`${poolY - 30};${poolY + 50};${poolY - 30}`} dur="5s" repeatCount="indefinite" />
                    </rect>

                    {/* ═══ HARVESTER BADGES (vertical stack with sparklines) ═══ */}
                    {harvesters.map((h, i) => {
                        const nx = badgeX, ny = badgeStartY + i * (badgeH + badgeGap);
                        const hc = getHealthColor(h);
                        const stale = h.hours_since_last >= 48;
                        const spark = getSparkline(h);
                        const sparkMax = Math.max(...spark, 1);
                        const sparkW = 50, sparkH = 20;
                        const sparkX = nx + badgeW - sparkW - 10;
                        const sparkY = ny + 6;

                        return (
                            <g key={h.harvester_id}>
                                {/* Badge background */}
                                <rect x={nx} y={ny} width={badgeW} height={badgeH} rx={4}
                                    fill="black" stroke={hc.stroke} strokeWidth={1.2} strokeOpacity={stale ? 0.2 : 0.6} />
                                {/* Health dot */}
                                <circle cx={nx + 12} cy={ny + 15} r={4.5} fill={hc.stroke}>
                                    {!stale && <animate attributeName="opacity" values="1;0.3;1" dur={`${1.8 + i * 0.15}s`} repeatCount="indefinite" />}
                                </circle>
                                {/* Hex ID */}
                                <text x={nx + 22} y={ny + 19} fill={stale ? '#6b7280' : 'white'}
                                    fontSize="11" fontFamily="monospace" fontWeight="bold">
                                    {h.short_id}
                                </text>
                                {/* Farm size — large and prominent */}
                                <text x={nx + 12} y={ny + 42} fill="white"
                                    fontSize="12" fontFamily="monospace" fontWeight="bold" opacity={stale ? 0.4 : 0.9}>
                                    {h.est_size_tib} TiB
                                </text>
                                {/* Mini sparkline */}
                                <polyline fill="none" stroke={hc.stroke} strokeWidth={1} strokeOpacity={stale ? 0.15 : 0.6}
                                    points={spark.map((v, j) =>
                                        `${sparkX + (j / (spark.length - 1)) * sparkW},${sparkY + sparkH - (v / sparkMax) * sparkH}`
                                    ).join(' ')} />
                                {/* Sparkline fill */}
                                <polygon fill={hc.stroke} fillOpacity={stale ? 0.03 : 0.08}
                                    points={[
                                        `${sparkX},${sparkY + sparkH}`,
                                        ...spark.map((v, j) =>
                                            `${sparkX + (j / (spark.length - 1)) * sparkW},${sparkY + sparkH - (v / sparkMax) * sparkH}`
                                        ),
                                        `${sparkX + sparkW},${sparkY + sparkH}`,
                                    ].join(' ')} />
                                {/* Latest value dot */}
                                <circle cx={sparkX + sparkW} cy={sparkY + sparkH - (spark[spark.length - 1] / sparkMax) * sparkH}
                                    r={2.2} fill={hc.stroke} opacity={stale ? 0.2 : 0.9} />
                                {/* Proof time — inside badge, bottom right */}
                                <text x={nx + badgeW - 8} y={ny + badgeH - 8} fill={hc.stroke}
                                    fontSize="9" fontFamily="monospace" fontWeight="bold" textAnchor="end" opacity={0.8}>
                                    PT: {h.proof_time_s}s
                                </text>
                            </g>
                        );
                    })}
                </svg>
            </div>

            {/* Stats bar */}
            <div className={`mt-2 border ${currentTheme.border900} rounded bg-black px-4 py-2 flex flex-wrap items-center justify-between gap-3`}>
                <div className="flex items-center gap-5">
                    <span className={`text-[11px] font-mono ${currentTheme.textDim}`}>
                        PROOFS_24H: <span className={`${currentTheme.textBright} font-bold`}>{totalProofs.toLocaleString()}</span>
                    </span>
                    <span className={`text-[11px] font-mono ${currentTheme.textDim}`}>
                        AVG_PT: <span className={`${currentTheme.textBright} font-bold`}>{avgPT}s</span>
                    </span>
                    <span className={`text-[11px] font-mono ${currentTheme.textDim}`}>
                        NODES: <span className={`${currentTheme.textBright} font-bold`}>{count}</span>
                    </span>
                </div>
                <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2">
                        <span className="flex items-center gap-1 text-[10px] font-mono"><span className="inline-block w-2 h-2 rounded-full" style={{ backgroundColor: '#22c55e' }} /><span style={{ color: '#22c55e' }}>GOOD</span></span>
                        <span className="flex items-center gap-1 text-[10px] font-mono"><span className="inline-block w-2 h-2 rounded-full" style={{ backgroundColor: '#f59e0b' }} /><span style={{ color: '#f59e0b' }}>WARN</span></span>
                        <span className="flex items-center gap-1 text-[10px] font-mono"><span className="inline-block w-2 h-2 rounded-full" style={{ backgroundColor: '#ef4444' }} /><span style={{ color: '#ef4444' }}>CRIT</span></span>
                        <span className="flex items-center gap-1 text-[10px] font-mono"><span className="inline-block w-2 h-2 rounded-full" style={{ backgroundColor: '#6b7280' }} /><span style={{ color: '#6b7280' }}>STALE</span></span>
                    </div>
                    <span className={`text-[11px] font-mono`}>
                        <span className="font-bold" style={{
                            color: (() => {
                                if (harvesters.some(h => h.hours_since_last >= 48)) return '#6b7280';
                                if (harvesters.some(h => h.proof_time_s > 16)) return '#ef4444';
                                if (harvesters.some(h => h.proof_time_s >= 8)) return '#f59e0b';
                                return '#22c55e';
                            })()
                        }}>{(() => {
                            if (harvesters.some(h => h.hours_since_last >= 48)) return 'DEGRADED';
                            if (harvesters.some(h => h.proof_time_s > 16)) return 'CRITICAL';
                            if (harvesters.some(h => h.proof_time_s >= 8)) return 'WARNING';
                            return 'OPTIMAL';
                        })()}</span>
                    </span>
                </div>
            </div>
        </div>
    );
}

/* ─── TAB: OVERVIEW ─── */
function OverviewTab({ farmer, stats, harvesters }) {
    // Glow when WebSocket pushes updated stats
    const glowSize = useWsGlow(stats.est_size_tib, { color: 'cyan' });
    const glowPoints = useWsGlow(farmer.points, { color: 'green' });
    const glowDiff = useWsGlow(farmer.difficulty, { color: 'amber' });
    const glowPartials = useWsGlow(stats.partials_24h, { color: 'magenta' });
    const glowBlocks = useWsGlow(stats.total_blocks, { color: 'cyan' });
    const glowEffortA = useWsGlow(stats.avg_effort, { color: 'green' });
    const glowEffortC = useWsGlow(stats.current_effort, { color: 'amber' });

    return (
        <div>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 mb-6">
                <StatCard icon={TrendingUp} label="EST_SIZE" value={`${stats.est_size_tib} TiB`} sub="estimated farm size" glowClass={glowSize} />
                <StatCard icon={Activity} label="POINTS" value={Number(farmer.points).toLocaleString()} sub="current period" glowClass={glowPoints} />
                <StatCard icon={Zap} label="DIFFICULTY" value={Number(farmer.difficulty).toLocaleString()} sub="target difficulty" glowClass={glowDiff} />
                <StatCard
                    icon={Zap}
                    label="PARTIALS_24H"
                    value={stats.partials_24h.toLocaleString()}
                    sub={stats.pos2_share_pct != null && stats.partials_24h > 0
                        ? `${stats.pos2_share_pct}% PoS2 • of ${stats.total_partials.toLocaleString()} total`
                        : `of ${stats.total_partials.toLocaleString()} total`}
                    glowClass={glowPartials}
                />
                <StatCard icon={Box} label="BLOCKS_WON" value={stats.total_blocks} sub={`ETW: ${stats.etw_days} days`} glowClass={glowBlocks} />
                <StatCard icon={Trophy} label="AVG_EFFORT" value={`${stats.avg_effort}%`} sub={stats.avg_effort <= 100 ? 'lucky 🍀' : 'above average'} glowClass={glowEffortA} />
                <StatCard icon={Clock} label="CURRENT_EFFORT" value={`${stats.current_effort}%`} sub="since last block" glowClass={glowEffortC} />
                <StatCard icon={Clock} label="MEMBER_SINCE" value={stats.member_since} sub="joined pool" />
            </div>
            <OverviewNetworkMap harvesters={harvesters} farmer={farmer} stats={stats} />
        </div>
    );
}

/* ─── TAB: PARTIALS ─── */
function PartialsTab({ partials24h, partialsChart }) {
    const { currentTheme } = useTheme();
    const c = currentTheme.colors;
    const [currentPage, setCurrentPage] = useState(1);
    const perPage = 25;

    const totalItems = partials24h.length;
    const lastPage = Math.max(1, Math.ceil(totalItems / perPage));
    const paginatedPartials = partials24h.slice((currentPage - 1) * perPage, currentPage * perPage);

    const statusConfig = {
        ok: { color: '#22c55e', label: 'OK', bg: 'rgba(34,197,94,0.12)' },
        duplicate: { color: '#eab308', label: 'DUP', bg: 'rgba(234,179,8,0.12)' },
        invalid: { color: '#ef4444', label: 'INVALID', bg: 'rgba(239,68,68,0.12)' },
        stale: { color: '#6b7280', label: 'STALE', bg: 'rgba(107,114,128,0.12)' },
        reverted: { color: '#f97316', label: 'REVERTED', bg: 'rgba(249,115,22,0.12)' },
    };

    const getTimeTakenColor = (t) => {
        if (t == null) return currentTheme.textDim;
        if (t < 8) return '#22c55e';
        if (t <= 16) return '#f59e0b';
        return '#ef4444';
    };

    // Generate page numbers to show (max 7 centered around current)
    const getPageNumbers = () => {
        if (lastPage <= 7) return Array.from({ length: lastPage }, (_, i) => i + 1);
        const pages = [];
        let start = Math.max(1, currentPage - 3);
        let end = Math.min(lastPage, start + 6);
        if (end - start < 6) start = Math.max(1, end - 6);
        for (let i = start; i <= end; i++) pages.push(i);
        return pages;
    };

    return (
        <div>
            <h3 className={`flex items-center gap-2 ${currentTheme.text} font-bold text-sm mb-3 border-b ${currentTheme.border900} pb-2 font-mono`}>
                <Zap size={14} /> &gt;&gt; PARTIALS_PER_HOUR
            </h3>
            <div className={`border ${currentTheme.border900} rounded bg-black p-4 mb-6`}>
                <ResponsiveContainer width="100%" height={200}>
                    <AreaChart data={partialsChart}>
                        <CartesianGrid strokeDasharray="3 3" stroke={c.primaryDim} />
                        <XAxis dataKey="hour" stroke={c.primaryDim} tick={{ fontSize: 10, fill: c.primaryDim }} />
                        <YAxis stroke={c.primaryDim} tick={{ fontSize: 10, fill: c.primaryDim }} allowDecimals={false} />
                        <Tooltip content={<MatrixTooltip />} />
                        <Area type="monotone" dataKey="count" name="Partials" stroke={c.primary} fill={c.primary} fillOpacity={0.15} strokeWidth={2} />
                    </AreaChart>
                </ResponsiveContainer>
            </div>

            <h3 className={`flex items-center gap-2 ${currentTheme.text} font-bold text-sm mb-3 border-b ${currentTheme.border900} pb-2 font-mono`}>
                <Clock size={14} /> &gt;&gt; RECENT_PARTIALS ({totalItems})
            </h3>

            <div className={`border ${currentTheme.border900} rounded overflow-hidden`}>
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead className={`${currentTheme.tableHeaderBg} text-xs ${currentTheme.tableHeaderText} font-mono sticky top-0`}>
                            <tr>
                                <th className={`p-2 border-b ${currentTheme.tableBorder}`}>TIME</th>
                                <th className={`p-2 border-b ${currentTheme.tableBorder} text-center`}>STATUS</th>
                                <th className={`p-2 border-b ${currentTheme.tableBorder} text-center`}>POS_FORMAT</th>
                                <th className={`p-2 border-b ${currentTheme.tableBorder} text-right`}>POINTS</th>
                                <th className={`p-2 border-b ${currentTheme.tableBorder} text-right`}>DIFFICULTY</th>
                                <th className={`p-2 border-b ${currentTheme.tableBorder}`}>PLOT_KEY</th>
                                <th className={`p-2 border-b ${currentTheme.tableBorder}`}>SIGNAGE_PT</th>
                                <th className={`p-2 border-b ${currentTheme.tableBorder} text-right`}>TIME_TAKEN</th>
                                <th className={`p-2 border-b ${currentTheme.tableBorder}`}>HARVESTER</th>
                            </tr>
                        </thead>
                        <tbody className={`text-xs font-mono ${currentTheme.text}`}>
                            {paginatedPartials.length > 0 ? paginatedPartials.map((p) => {
                                const st = statusConfig[p.status] || statusConfig.ok;
                                const isPos2 = (p.pos_version ?? 0) >= 1 || p.plot_format === 'PoS2';
                                const plotSize = p.plot_size || (isPos2 ? 28 : 32);
                                const plotStrength = p.plot_strength || 2;
                                const posTooltip = isPos2
                                    ? `CHIP-0048 PoS2 • k=${plotSize} • strength=${plotStrength} • group=${p.meta_group ?? 0} • index=${p.plot_index ?? 0} • pool=v${p.protocol_version || 2}`
                                    : `Legacy PoS1 • k=${plotSize} • pool=v${p.protocol_version || 1}`;
                                return (
                                    <tr key={p.id} className={`border-b ${currentTheme.tableRowBorder} ${currentTheme.tableRowHover} transition-colors`}>
                                        <td className={`p-2 ${currentTheme.textBright} whitespace-nowrap`} title={p.datetime}>{p.time_ago}</td>
                                        <td className="p-2 text-center">
                                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold"
                                                style={{ backgroundColor: st.bg, color: st.color, border: `1px solid ${st.color}30` }}>
                                                <span className="inline-block w-1.5 h-1.5 rounded-full" style={{ backgroundColor: st.color }} />
                                                {st.label}
                                            </span>
                                        </td>
                                        <td className="p-2 text-center whitespace-nowrap" title={posTooltip}>
                                            {isPos2 ? (
                                                <span
                                                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold"
                                                    style={{ backgroundColor: 'rgba(6,182,212,0.14)', color: '#22d3ee', border: '1px solid rgba(34,211,238,0.35)' }}
                                                >
                                                    PoS2 k{plotSize}/s{plotStrength}
                                                </span>
                                            ) : (
                                                <span
                                                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono ${currentTheme.textMuted}`}
                                                    style={{ border: `1px solid ${currentTheme.colors.border}` }}
                                                >
                                                    PoS1 k{plotSize}
                                                </span>
                                            )}
                                        </td>
                                        <td className={`p-2 text-right font-bold ${currentTheme.textBright}`}>{Number(p.points).toLocaleString()}</td>
                                        <td className={`p-2 text-right font-bold ${currentTheme.text300}`}>{p.difficulty}</td>
                                        <td className={`p-2 ${currentTheme.textDim}`} title={p.plot_public_key || '—'}>
                                            {p.plot_public_key ? p.plot_public_key.substring(0, 12) + '...' : '—'}
                                        </td>
                                        <td className={`p-2 ${currentTheme.textDim}`} title={p.signage_point || '—'}>
                                            {p.signage_point ? p.signage_point.substring(0, 12) + '...' : '—'}
                                        </td>
                                        <td className="p-2 text-right font-bold whitespace-nowrap" style={{ color: getTimeTakenColor(p.time_taken) }}>
                                            {p.time_taken != null ? `${Number(p.time_taken).toFixed(3)}s` : '—'}
                                        </td>
                                        <td className={`p-2 ${currentTheme.textDim}`}>{p.harvester_id ? p.harvester_id.substring(0, 16) + '...' : '—'}</td>
                                    </tr>
                                );
                            }) : (
                                <tr><td colSpan="9" className={`p-6 text-center ${currentTheme.textMuted} italic`}>NO_PARTIALS_IN_24H // AWAITING_DATA</td></tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* ── Pagination ── */}
            {lastPage > 1 && (
                <div className="mt-4 flex items-center justify-between">
                    <span className={`${currentTheme.textMuted} text-xs font-mono`}>
                        PAGE {currentPage} OF {lastPage} // {totalItems} RECORDS
                    </span>
                    <div className="flex items-center gap-2">
                        <button
                            onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                            disabled={currentPage <= 1}
                            className={`flex items-center gap-1 px-3 py-1.5 border rounded text-xs font-mono transition-colors
                                ${currentPage <= 1
                                    ? `${currentTheme.disabledBorder} ${currentTheme.disabledText} cursor-not-allowed`
                                    : `${currentTheme.border800} ${currentTheme.text} ${currentTheme.bgHover} ${currentTheme.textHover}`
                                }`}
                        >
                            PREV
                        </button>

                        {getPageNumbers().map(page => (
                            <button
                                key={page}
                                onClick={() => setCurrentPage(page)}
                                className={`px-3 py-1.5 border rounded text-xs font-mono font-bold transition-all
                                    ${page === currentPage
                                        ? `${currentTheme.activeBorder} ${currentTheme.activeText} ${currentTheme.activeBg} ${currentTheme.activeShadow}`
                                        : `${currentTheme.inactiveBorder} ${currentTheme.inactiveText} ${currentTheme.hoverBorder} ${currentTheme.hoverText500}`
                                    }`}
                            >
                                {page}
                            </button>
                        ))}

                        <button
                            onClick={() => setCurrentPage(p => Math.min(lastPage, p + 1))}
                            disabled={currentPage >= lastPage}
                            className={`flex items-center gap-1 px-3 py-1.5 border rounded text-xs font-mono transition-colors
                                ${currentPage >= lastPage
                                    ? `${currentTheme.disabledBorder} ${currentTheme.disabledText} cursor-not-allowed`
                                    : `${currentTheme.border800} ${currentTheme.text} ${currentTheme.bgHover} ${currentTheme.textHover}`
                                }`}
                        >
                            NEXT
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}

/* ─── INLINE SPARKLINE ─── */
function Sparkline({ data, color, width = 100, height = 24 }) {
    if (!data || data.length < 2) return null;
    const max = Math.max(...data);
    const min = Math.min(...data);
    const range = max - min || 1;
    const points = data.map((v, i) => {
        const x = (i / (data.length - 1)) * width;
        const y = height - ((v - min) / range) * (height - 4) - 2;
        return `${x},${y}`;
    }).join(' ');
    return (
        <svg width={width} height={height} className="inline-block">
            <polyline points={points} fill="none" stroke={color} strokeWidth={1.5} strokeLinejoin="round" />
        </svg>
    );
}

/* ─── TAB: HARVESTERS (Fleet Dashboard) ─── */
function HarvestersTab({ harvesters, harvesterChart, stats }) {
    const { currentTheme } = useTheme();

    const count = harvesters.length;
    const totalProofs = harvesters.reduce((s, h) => s + h.partial_count, 0);
    const avgProofTime = count > 0
        ? (harvesters.reduce((s, h) => s + h.proof_time_s, 0) / count).toFixed(1)
        : '0';
    const totalSize = harvesters.reduce((s, h) => s + h.est_size_tib, 0).toFixed(2);

    const getHealthColor = (h) => {
        if (h.hours_since_last >= 48) return { color: '#6b7280', label: 'STALE', bg: 'bg-gray-600' };
        if (h.proof_time_s > 16) return { color: '#ef4444', label: 'CRITICAL', bg: 'bg-red-600' };
        if (h.proof_time_s >= 8) return { color: '#f59e0b', label: 'WARNING', bg: 'bg-amber-600' };
        return { color: '#22c55e', label: 'HEALTHY', bg: 'bg-green-600' };
    };

    return (
        <div>
            {/* ── Summary Stat Cards ── */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
                <StatCard icon={HardDrive} label="HARVESTERS_ONLINE" value={count} sub={`${count} machine${count !== 1 ? 's' : ''} active`} />
                <StatCard icon={Zap} label="TOTAL_PROOFS_24H" value={totalProofs.toLocaleString()} sub="partial proofs submitted" />
                <StatCard icon={Clock} label="AVG_PROOF_TIME" value={`${avgProofTime}s`} sub={parseFloat(avgProofTime) < 8 ? '✓ within threshold' : '⚠ above 8s'} />
                <StatCard icon={Activity} label="TOTAL_FARM_SIZE" value={`${totalSize} TiB`} sub="estimated across fleet" />
            </div>

            {/* ── Proof Time Distribution Chart ── */}
            {harvesterChart.length > 0 && (
                <div className={`border ${currentTheme.border900} rounded bg-black p-4 mb-6`}>
                    <h3 className={`flex items-center gap-2 ${currentTheme.text} font-bold text-xs mb-4 font-mono tracking-wider`}>
                        <BarChart3 size={12} /> PROOF_TIME_DISTRIBUTION
                    </h3>
                    <ResponsiveContainer width="100%" height={200}>
                        <BarChart data={harvesterChart}>
                            <CartesianGrid strokeDasharray="3 3" stroke={currentTheme.colors.border} opacity={0.3} />
                            <XAxis dataKey="time" tick={{ fill: currentTheme.colors.primaryDim, fontSize: 9, fontFamily: 'monospace' }} interval="preserveStartEnd" />
                            <YAxis tick={{ fill: currentTheme.colors.primaryDim, fontSize: 9, fontFamily: 'monospace' }} tickFormatter={(v) => `${v}s`} />
                            <Tooltip
                                contentStyle={{ backgroundColor: '#0d0d0d', border: `1px solid ${currentTheme.colors.border}`, fontFamily: 'monospace', fontSize: 11 }}
                                formatter={(v) => [`${v}s`, 'Proof Time']}
                                labelFormatter={(l) => `Time: ${l}`}
                            />
                            <ReferenceLine y={8} stroke="#f59e0b" strokeDasharray="4 4" label={{ value: '8s', fill: '#f59e0b', fontSize: 9, fontFamily: 'monospace', position: 'right' }} />
                            <ReferenceLine y={16} stroke="#ef4444" strokeDasharray="4 4" label={{ value: '16s', fill: '#ef4444', fontSize: 9, fontFamily: 'monospace', position: 'right' }} />
                            <Bar dataKey="proof_time" fill={currentTheme.colors.primary} radius={[2, 2, 0, 0]} opacity={0.8} />
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            )}

            {/* ── Harvester Cards Grid ── */}
            <h3 className={`flex items-center gap-2 ${currentTheme.text} font-bold text-xs mb-3 font-mono tracking-wider border-b ${currentTheme.border900} pb-2`}>
                <HardDrive size={12} /> HARVESTER_FLEET ({count})
            </h3>
            {count === 0 ? (
                <div className={`flex items-center justify-center h-32 ${currentTheme.textMuted} text-xs font-mono italic border ${currentTheme.border900} rounded`}>
                    NO_HARVESTERS_DETECTED // AWAITING_CONNECTIONS
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                    {harvesters.map((h, i) => {
                        const health = getHealthColor(h);
                        return (
                            <div key={h.harvester_id} className={`border ${currentTheme.border900} rounded bg-black p-4 ${currentTheme.hoverBorder} transition-colors`}>
                                {/* Card Header */}
                                <div className="flex items-center justify-between mb-3">
                                    <div className="flex items-center gap-2">
                                        <div className="relative">
                                            <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: health.color }} />
                                            {h.hours_since_last < 48 && (
                                                <div className="absolute inset-0 w-2.5 h-2.5 rounded-full animate-ping opacity-30" style={{ backgroundColor: health.color }} />
                                            )}
                                        </div>
                                        <span className={`text-xs font-mono font-bold ${currentTheme.textBright}`}>NODE_{String(i).padStart(2, '0')}</span>
                                        {h.plot_format && (
                                            <span
                                                className="text-[9px] font-mono px-1.5 py-0.5 rounded"
                                                style={h.plot_format === 'PoS2' || h.plot_format === 'HYBRID'
                                                    ? { backgroundColor: 'rgba(6,182,212,0.14)', color: '#22d3ee', border: '1px solid rgba(34,211,238,0.35)' }
                                                    : { border: `1px solid ${currentTheme.colors.border}`, color: currentTheme.colors.primaryDim }}
                                            >
                                                {h.plot_format === 'PoS2' ? `PoS2 k28${h.avg_strength ? `/s${h.avg_strength}` : ''}` : h.plot_format === 'HYBRID' ? `HYBRID (${h.pos2_ratio ?? 0}% PoS2)` : 'PoS1 k32'}
                                            </span>
                                        )}
                                    </div>
                                    <span className="text-[9px] font-mono font-bold px-2 py-0.5 rounded" style={{ backgroundColor: health.color + '20', color: health.color, border: `1px solid ${health.color}40` }}>
                                        {health.label}
                                    </span>
                                </div>

                                {/* Harvester ID */}
                                <div className={`text-[10px] font-mono ${currentTheme.textDim} mb-3 truncate`} title={h.harvester_id}>
                                    {h.harvester_id}
                                </div>

                                {/* Stats Grid */}
                                <div className="grid grid-cols-3 gap-2 mb-3">
                                    <div className={`border ${currentTheme.border900} rounded p-2 text-center`}>
                                        <div className={`text-[9px] font-mono ${currentTheme.textMuted}`}>SIZE</div>
                                        <div className={`text-sm font-bold font-mono ${currentTheme.textBright}`}>{h.est_size_tib}</div>
                                        <div className={`text-[8px] font-mono ${currentTheme.textMuted}`}>TiB</div>
                                    </div>
                                    <div className={`border ${currentTheme.border900} rounded p-2 text-center`}>
                                        <div className={`text-[9px] font-mono ${currentTheme.textMuted}`}>PROOFS</div>
                                        <div className={`text-sm font-bold font-mono ${currentTheme.textBright}`}>{h.partial_count.toLocaleString()}</div>
                                        <div className={`text-[8px] font-mono ${currentTheme.textMuted}`}>24h</div>
                                    </div>
                                    <div className={`border ${currentTheme.border900} rounded p-2 text-center`}>
                                        <div className={`text-[9px] font-mono ${currentTheme.textMuted}`}>PROOF_T</div>
                                        <div className="text-sm font-bold font-mono" style={{ color: health.color }}>{h.proof_time_s}s</div>
                                        <div className={`text-[8px] font-mono ${currentTheme.textMuted}`}>avg</div>
                                    </div>
                                </div>

                                {/* Sparkline + Last Seen */}
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <span className={`text-[9px] font-mono ${currentTheme.textMuted}`}>PROOF_TREND:</span>
                                        <Sparkline data={h.proof_time_sparkline} color={health.color} width={80} height={20} />
                                    </div>
                                    <span className={`text-[9px] font-mono ${currentTheme.textDim}`}>LAST: {h.last_seen}</span>
                                </div>

                                {/* Difficulty Bar */}
                                <div className="mt-3">
                                    <div className="flex items-center justify-between mb-1">
                                        <span className={`text-[9px] font-mono ${currentTheme.textMuted}`}>DIFFICULTY</span>
                                        <span className={`text-[9px] font-mono ${currentTheme.textDim}`}>{h.avg_difficulty}</span>
                                    </div>
                                    <div className="w-full h-1.5 bg-black rounded-full overflow-hidden" style={{ border: `1px solid ${currentTheme.colors.border}` }}>
                                        <div
                                            className="h-full rounded-full transition-all"
                                            style={{ width: `${Math.min(100, h.avg_difficulty / 10)}%`, backgroundColor: currentTheme.colors.primary, opacity: 0.7 }}
                                        />
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* ── Health Legend Footer ── */}
            <div className={`border ${currentTheme.border900} rounded bg-black px-4 py-2 flex flex-wrap items-center justify-between gap-2`}>
                <div className="flex items-center gap-4">
                    <span className="flex items-center gap-1.5 text-[9px] font-mono"><span className="inline-block w-2 h-2 rounded-full" style={{ backgroundColor: '#22c55e' }} /><span style={{ color: '#22c55e' }}>HEALTHY &lt;8s</span></span>
                    <span className="flex items-center gap-1.5 text-[9px] font-mono"><span className="inline-block w-2 h-2 rounded-full" style={{ backgroundColor: '#f59e0b' }} /><span style={{ color: '#f59e0b' }}>WARNING 8-16s</span></span>
                    <span className="flex items-center gap-1.5 text-[9px] font-mono"><span className="inline-block w-2 h-2 rounded-full" style={{ backgroundColor: '#ef4444' }} /><span style={{ color: '#ef4444' }}>CRITICAL &gt;16s</span></span>
                    <span className="flex items-center gap-1.5 text-[9px] font-mono"><span className="inline-block w-2 h-2 rounded-full" style={{ backgroundColor: '#6b7280' }} /><span style={{ color: '#6b7280' }}>STALE &gt;48h</span></span>
                </div>
                <span className={`text-[10px] font-mono ${currentTheme.text}`}>
                    FLEET_HEALTH: <span className="font-bold" style={{
                        color: (() => {
                            if (harvesters.some(h => h.hours_since_last >= 48)) return '#6b7280';
                            if (harvesters.some(h => h.proof_time_s > 16)) return '#ef4444';
                            if (harvesters.some(h => h.proof_time_s >= 8)) return '#f59e0b';
                            return '#22c55e';
                        })()
                    }}>{(() => {
                        if (harvesters.some(h => h.hours_since_last >= 48)) return 'DEGRADED';
                        if (harvesters.some(h => h.proof_time_s > 16)) return 'CRITICAL';
                        if (harvesters.some(h => h.proof_time_s >= 8)) return 'WARNING';
                        return 'OPTIMAL';
                    })()}</span>
                </span>
            </div>
        </div>
    );
}

/* ─── TAB: BLOCKS (Fortune Tracker) ─── */
function BlocksTab({ blocks, stats, luckAnalytics }) {
    const { currentTheme } = useTheme();
    const { cumulative_luck = [], streaks = {}, effort_distribution = [], win_cadence = [] } = luckAnalytics || {};

    const getVerdict = (effort) => {
        if (effort <= 50) return { emoji: '🍀', label: 'BLESSED' };
        if (effort <= 100) return { emoji: '⚖️', label: 'FAIR' };
        if (effort <= 200) return { emoji: '😤', label: 'GRIND' };
        return { emoji: '💀', label: 'CURSED' };
    };

    return (
        <div>
            {/* ── Stat Cards ── */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
                <StatCard icon={Clock} label="EST_TIME_TO_WIN" value={`${stats.etw_days}d`} sub="expected per block" />
                <StatCard
                    icon={Target}
                    label="ACTUAL_AVG_WIN"
                    value={`${stats.avg_win_time_days}d`}
                    sub={stats.avg_win_time_days > 0 && stats.etw_days > 0
                        ? (stats.avg_win_time_days < stats.etw_days ? '↓ faster than ETW' : '↑ slower than ETW')
                        : 'no data yet'}
                />
                <StatCard
                    icon={Trophy}
                    label="LUCK_SCORE"
                    value={`${stats.luck_score}%`}
                    sub={stats.luck_score >= 120 ? '🍀 very lucky' : stats.luck_score >= 100 ? '⚖️ on track' : stats.luck_score >= 70 ? '😤 below avg' : '💀 unlucky'}
                />
                <StatCard icon={Box} label="BLOCKS_WON" value={stats.total_blocks} sub={blocks.length > 0 ? `last: ${blocks[0]?.time_ago}` : 'none yet'} />
            </div>

            {/* ── 3-Column Analytics ── */}
            {blocks.length > 0 && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
                    {/* Left: Win Cadence */}
                    <div className={`border ${currentTheme.border900} rounded bg-black p-4`}>
                        <h3 className={`flex items-center gap-2 ${currentTheme.text} font-bold text-xs mb-4 font-mono tracking-wider`}>
                            <Zap size={12} /> WIN_CADENCE
                        </h3>
                        <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                            {win_cadence.map((w, i) => (
                                <div key={i} className="flex items-center gap-2">
                                    <span className={`text-[10px] font-mono w-6 text-right ${currentTheme.textMuted}`}>#{w.block_num}</span>
                                    <div className="flex-1 flex items-center gap-1">
                                        <div className="relative flex-1 h-3 bg-black rounded-sm overflow-hidden" style={{ border: `1px solid ${currentTheme.colors.border}` }}>
                                            <div
                                                className="absolute inset-y-0 left-0 rounded-sm transition-all"
                                                style={{
                                                    width: `${Math.min(100, (w.effort / 2))}%`,
                                                    backgroundColor: w.lucky ? currentTheme.colors.primary : '#ef4444',
                                                    opacity: 0.7,
                                                }}
                                            />
                                            {/* ETW marker at 50% (= 100% effort) */}
                                            <div className="absolute top-0 bottom-0 w-px" style={{ left: '50%', backgroundColor: currentTheme.colors.primary, opacity: 0.4 }} />
                                        </div>
                                    </div>
                                    <span className={`text-[9px] font-mono w-10 text-right ${w.lucky ? 'text-green-400' : 'text-red-400'}`}>{w.effort}%</span>
                                </div>
                            ))}
                        </div>
                        <div className={`flex items-center justify-between mt-3 pt-2 border-t ${currentTheme.border900}`}>
                            <span className={`text-[9px] font-mono ${currentTheme.textMuted}`}>← EXPECTED</span>
                            <span className={`text-[9px] font-mono ${currentTheme.textMuted}`}>OVER →</span>
                        </div>
                    </div>

                    {/* Center: Cumulative Luck Graph */}
                    <div className={`border ${currentTheme.border900} rounded bg-black p-4`}>
                        <h3 className={`flex items-center gap-2 ${currentTheme.text} font-bold text-xs mb-4 font-mono tracking-wider`}>
                            <TrendingUp size={12} /> CUMULATIVE_LUCK
                        </h3>
                        {cumulative_luck.length > 0 ? (
                            <ResponsiveContainer width="100%" height={220}>
                                <AreaChart data={cumulative_luck}>
                                    <defs>
                                        <linearGradient id="luckGradientPos" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="0%" stopColor="#22c55e" stopOpacity={0.3} />
                                            <stop offset="100%" stopColor="#22c55e" stopOpacity={0} />
                                        </linearGradient>
                                        <linearGradient id="luckGradientNeg" x1="0" y1="1" x2="0" y2="0">
                                            <stop offset="0%" stopColor="#ef4444" stopOpacity={0.3} />
                                            <stop offset="100%" stopColor="#ef4444" stopOpacity={0} />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" stroke={currentTheme.colors.border} opacity={0.3} />
                                    <XAxis dataKey="block_num" tick={{ fill: currentTheme.colors.primaryDim, fontSize: 10, fontFamily: 'monospace' }} />
                                    <YAxis tick={{ fill: currentTheme.colors.primaryDim, fontSize: 10, fontFamily: 'monospace' }} tickFormatter={(v) => `${v}%`} />
                                    <Tooltip
                                        contentStyle={{ backgroundColor: '#0d0d0d', border: `1px solid ${currentTheme.colors.border}`, fontFamily: 'monospace', fontSize: 11 }}
                                        labelFormatter={(v) => `Block #${v}`}
                                        formatter={(v) => [`${v}%`, 'Deviation']}
                                    />
                                    {/* Zero line */}
                                    <Area
                                        type="monotone"
                                        dataKey="deviation"
                                        stroke={currentTheme.colors.primary}
                                        strokeWidth={2}
                                        fill="url(#luckGradientPos)"
                                        baseLine={0}
                                    />
                                </AreaChart>
                            </ResponsiveContainer>
                        ) : (
                            <div className={`flex items-center justify-center h-48 ${currentTheme.textMuted} text-xs font-mono`}>INSUFFICIENT_DATA</div>
                        )}
                        <div className={`text-center text-[9px] font-mono ${currentTheme.textMuted} mt-1`}>
                            ABOVE 0% = LUCKY // BELOW 0% = UNLUCKY
                        </div>
                    </div>

                    {/* Right: Streak Tracker */}
                    <div className={`border ${currentTheme.border900} rounded bg-black p-4`}>
                        <h3 className={`flex items-center gap-2 ${currentTheme.text} font-bold text-xs mb-4 font-mono tracking-wider`}>
                            <Flame size={12} /> STREAK_TRACKER
                        </h3>
                        <div className="space-y-4">
                            {/* Current Streak */}
                            <div className={`border ${currentTheme.border900} rounded p-3`}>
                                <div className={`text-[10px] font-mono ${currentTheme.textMuted} mb-1`}>CURRENT_STREAK</div>
                                <div className="flex items-center gap-2">
                                    <span className={`text-2xl font-bold font-mono ${streaks.current?.type === 'lucky' ? 'text-green-400' : streaks.current?.type === 'unlucky' ? 'text-red-400' : currentTheme.textDim}`}>
                                        {streaks.current?.count || 0}
                                    </span>
                                    <span className={`text-xs font-mono ${currentTheme.textDim}`}>
                                        {streaks.current?.type === 'lucky' ? '🍀 lucky' : streaks.current?.type === 'unlucky' ? '💀 unlucky' : '—'}
                                    </span>
                                </div>
                            </div>
                            {/* Records */}
                            <div className="grid grid-cols-2 gap-2">
                                <div className={`border ${currentTheme.border900} rounded p-2 text-center`}>
                                    <div className={`text-[9px] font-mono ${currentTheme.textMuted}`}>BEST_LUCKY</div>
                                    <div className="text-lg font-bold font-mono text-green-400">{streaks.best_lucky || 0}</div>
                                </div>
                                <div className={`border ${currentTheme.border900} rounded p-2 text-center`}>
                                    <div className={`text-[9px] font-mono ${currentTheme.textMuted}`}>WORST_UNLUCKY</div>
                                    <div className="text-lg font-bold font-mono text-red-400">{streaks.worst_unlucky || 0}</div>
                                </div>
                            </div>
                            {/* Effort Distribution */}
                            <div>
                                <div className={`text-[10px] font-mono ${currentTheme.textMuted} mb-2`}>EFFORT_DISTRIBUTION</div>
                                {effort_distribution.map((bucket, i) => {
                                    const maxCount = Math.max(...effort_distribution.map(b => b.count), 1);
                                    const colors = ['#22c55e', '#eab308', '#f97316', '#ef4444'];
                                    return (
                                        <div key={i} className="flex items-center gap-2 mb-1">
                                            <span className={`text-[9px] font-mono w-14 text-right ${currentTheme.textDim}`}>{bucket.label}</span>
                                            <div className="flex-1 h-3 bg-black rounded-sm overflow-hidden" style={{ border: `1px solid ${currentTheme.colors.border}` }}>
                                                <div
                                                    className="h-full rounded-sm transition-all"
                                                    style={{ width: `${(bucket.count / maxCount) * 100}%`, backgroundColor: colors[i], opacity: 0.7 }}
                                                />
                                            </div>
                                            <span className={`text-[9px] font-mono w-6 ${currentTheme.textDim}`}>{bucket.count}</span>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ── Blocks History Table ── */}
            <h3 className={`flex items-center gap-2 ${currentTheme.text} font-bold text-sm mb-3 border-b ${currentTheme.border900} pb-2 font-mono`}>
                <Box size={14} /> &gt;&gt; BLOCKS_FOUND ({blocks.length})
            </h3>
            <div className={`border ${currentTheme.border900} rounded overflow-hidden`}>
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead className={`${currentTheme.tableHeaderBg} text-xs ${currentTheme.tableHeaderText} font-mono`}>
                            <tr>
                                <th className={`p-2 border-b ${currentTheme.tableBorder}`}>HEIGHT</th>
                                <th className={`p-2 border-b ${currentTheme.tableBorder}`}>TIME</th>
                                <th className={`p-2 border-b ${currentTheme.tableBorder} text-right`}>REWARD</th>
                                <th className={`p-2 border-b ${currentTheme.tableBorder} text-right`}>EFFORT</th>
                                <th className={`p-2 border-b ${currentTheme.tableBorder} text-center`}>VERDICT</th>
                                <th className={`p-2 border-b ${currentTheme.tableBorder} text-center`}>STATUS</th>
                            </tr>
                        </thead>
                        <tbody className={`text-xs font-mono ${currentTheme.text}`}>
                            {blocks.length > 0 ? blocks.map((b) => {
                                const verdict = getVerdict(b.effort);
                                return (
                                    <tr key={b.height} className={`border-b ${currentTheme.tableRowBorder} ${currentTheme.tableRowHover} transition-colors`}>
                                        <td className={`p-2 ${currentTheme.textBright} font-bold`}>{b.height.toLocaleString()}</td>
                                        <td className={`p-2 ${currentTheme.textDim}`} title={b.datetime}>{b.time_ago}</td>
                                        <td className={`p-2 text-right ${currentTheme.text300}`}>{b.amount} XCH</td>
                                        <td className={`p-2 text-right font-bold ${b.luck_class}`}>{b.effort}%</td>
                                        <td className="p-2 text-center" title={verdict.label}>
                                            <span className="text-sm">{verdict.emoji}</span>
                                            <span className={`ml-1 text-[9px] ${currentTheme.textMuted}`}>{verdict.label}</span>
                                        </td>
                                        <td className="p-2 text-center">
                                            {b.confirmed ? <CheckCircle size={14} className={`${currentTheme.text} inline`} /> : <XCircle size={14} className="text-yellow-600 inline" />}
                                        </td>
                                    </tr>
                                );
                            }) : (
                                <tr><td colSpan="6" className={`p-6 text-center ${currentTheme.textMuted} italic`}>NO_BLOCKS_FOUND // KEEP_FARMING</td></tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}

/* ─── TAB: PAYOUTS ─── */
function PayoutsTab({ payoutsData, payoutStats, payoutsChart }) {
    const { currentTheme } = useTheme();
    const c = currentTheme.colors;
    const [currentPage, setCurrentPage] = useState(1);
    const perPage = 25;

    const totalItems = payoutsData.length;
    const lastPage = Math.max(1, Math.ceil(totalItems / perPage));
    const paginatedPayouts = payoutsData.slice((currentPage - 1) * perPage, currentPage * perPage);

    const statusConfig = {
        confirmed: { color: '#22c55e', label: 'CONFIRMED', bg: 'rgba(34,197,94,0.12)' },
        submitted: { color: '#f59e0b', label: 'SUBMITTED', bg: 'rgba(245,158,11,0.12)' },
        pending: { color: '#3b82f6', label: 'PENDING', bg: 'rgba(59,130,246,0.12)' },
        failed: { color: '#ef4444', label: 'FAILED', bg: 'rgba(239,68,68,0.12)' },
    };

    const getPageNumbers = () => {
        if (lastPage <= 7) return Array.from({ length: lastPage }, (_, i) => i + 1);
        const pages = [];
        let start = Math.max(1, currentPage - 3);
        let end = Math.min(lastPage, start + 6);
        if (end - start < 6) start = Math.max(1, end - 6);
        for (let i = start; i <= end; i++) pages.push(i);
        return pages;
    };

    return (
        <div>
            {/* ── Stat Cards ── */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
                <StatCard icon={Wallet} label="TOTAL_EARNED" value={`${payoutStats.total_earned} XCH`} sub="confirmed payouts" />
                <StatCard icon={Activity} label="TOTAL_PAYOUTS" value={payoutStats.total_payouts} sub="all-time transactions" />
                <StatCard icon={Clock} label="PENDING" value={`${payoutStats.pending_amount} XCH`} sub="awaiting confirmation" />
                <StatCard icon={Clock} label="LAST_PAYOUT" value={payoutStats.last_payout} sub="most recent" />
            </div>

            {/* ── Monthly Earnings Chart ── */}
            {payoutsChart.length > 0 && (
                <>
                    <h3 className={`flex items-center gap-2 ${currentTheme.text} font-bold text-sm mb-3 border-b ${currentTheme.border900} pb-2 font-mono`}>
                        <BarChart3 size={14} /> &gt;&gt; MONTHLY_EARNINGS
                    </h3>
                    <div className={`border ${currentTheme.border900} rounded bg-black p-4 mb-6`}>
                        <ResponsiveContainer width="100%" height={200}>
                            <BarChart data={payoutsChart}>
                                <CartesianGrid strokeDasharray="3 3" stroke={c.primaryDim} />
                                <XAxis dataKey="label" stroke={c.primaryDim} tick={{ fontSize: 10, fill: c.primaryDim, fontFamily: 'monospace' }} />
                                <YAxis stroke={c.primaryDim} tick={{ fontSize: 10, fill: c.primaryDim, fontFamily: 'monospace' }} tickFormatter={(v) => `${v}`} />
                                <Tooltip
                                    contentStyle={{ backgroundColor: '#0d0d0d', border: `1px solid ${c.border}`, fontFamily: 'monospace', fontSize: 11 }}
                                    formatter={(v) => [`${v} XCH`, 'Earned']}
                                    labelFormatter={(l) => l}
                                />
                                <Bar dataKey="total_xch" name="XCH Earned" fill={c.primary} radius={[2, 2, 0, 0]} opacity={0.8} />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </>
            )}

            {/* ── Payouts Table ── */}
            <h3 className={`flex items-center gap-2 ${currentTheme.text} font-bold text-sm mb-3 border-b ${currentTheme.border900} pb-2 font-mono`}>
                <Wallet size={14} /> &gt;&gt; PAYOUT_HISTORY ({totalItems})
            </h3>

            <div className={`border ${currentTheme.border900} rounded overflow-hidden`}>
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead className={`${currentTheme.tableHeaderBg} text-xs ${currentTheme.tableHeaderText} font-mono sticky top-0`}>
                            <tr>
                                <th className={`p-2 border-b ${currentTheme.tableBorder}`}>DATE</th>
                                <th className={`p-2 border-b ${currentTheme.tableBorder} text-right`}>AMOUNT_XCH</th>
                                <th className={`p-2 border-b ${currentTheme.tableBorder} text-center`}>STATUS</th>
                                <th className={`p-2 border-b ${currentTheme.tableBorder}`}>TX_ID</th>
                                <th className={`p-2 border-b ${currentTheme.tableBorder} text-right`}>BLOCK_HEIGHT</th>
                                <th className={`p-2 border-b ${currentTheme.tableBorder} text-right`}>BATCH</th>
                            </tr>
                        </thead>
                        <tbody className={`text-xs font-mono ${currentTheme.text}`}>
                            {paginatedPayouts.length > 0 ? paginatedPayouts.map((p) => {
                                const st = statusConfig[p.status] || statusConfig.pending;
                                return (
                                    <tr key={p.id} className={`border-b ${currentTheme.tableRowBorder} ${currentTheme.tableRowHover} transition-colors`}>
                                        <td className={`p-2 ${currentTheme.textBright} whitespace-nowrap`} title={p.created_at}>{p.time_ago}</td>
                                        <td className={`p-2 text-right font-bold ${currentTheme.textBright}`}>{p.amount_xch}</td>
                                        <td className="p-2 text-center">
                                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold"
                                                style={{ backgroundColor: st.bg, color: st.color, border: `1px solid ${st.color}30` }}>
                                                <span className="inline-block w-1.5 h-1.5 rounded-full" style={{ backgroundColor: st.color }} />
                                                {st.label}
                                            </span>
                                        </td>
                                        <td className={`p-2 ${currentTheme.textDim}`} title={p.transaction_id || '—'}>
                                            {p.transaction_id ? p.transaction_id.substring(0, 16) + '...' : '—'}
                                        </td>
                                        <td className={`p-2 text-right ${currentTheme.text300}`}>{p.confirmed_at_height?.toLocaleString() || '—'}</td>
                                        <td className={`p-2 text-right ${currentTheme.textDim}`}>
                                            {p.batch_id ? (
                                                <span title={`Batch #${p.batch_id} — ${p.batch_farmer_count} farmers — ${p.batch_total_xch} XCH total`}>
                                                    #{p.batch_id}
                                                </span>
                                            ) : '—'}
                                        </td>
                                    </tr>
                                );
                            }) : (
                                <tr><td colSpan="6" className={`p-6 text-center ${currentTheme.textMuted} italic`}>NO_PAYOUTS_FOUND // KEEP_FARMING</td></tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* ── Pagination ── */}
            {lastPage > 1 && (
                <div className="mt-4 flex items-center justify-between">
                    <span className={`${currentTheme.textMuted} text-xs font-mono`}>
                        PAGE {currentPage} OF {lastPage} // {totalItems} RECORDS
                    </span>
                    <div className="flex items-center gap-2">
                        <button
                            onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                            disabled={currentPage <= 1}
                            className={`flex items-center gap-1 px-3 py-1.5 border rounded text-xs font-mono transition-colors
                                ${currentPage <= 1
                                    ? `${currentTheme.disabledBorder} ${currentTheme.disabledText} cursor-not-allowed`
                                    : `${currentTheme.border800} ${currentTheme.text} ${currentTheme.bgHover} ${currentTheme.textHover}`
                                }`}
                        >
                            PREV
                        </button>

                        {getPageNumbers().map(page => (
                            <button
                                key={page}
                                onClick={() => setCurrentPage(page)}
                                className={`px-3 py-1.5 border rounded text-xs font-mono font-bold transition-all
                                    ${page === currentPage
                                        ? `${currentTheme.activeBorder} ${currentTheme.activeText} ${currentTheme.activeBg} ${currentTheme.activeShadow}`
                                        : `${currentTheme.inactiveBorder} ${currentTheme.inactiveText} ${currentTheme.hoverBorder} ${currentTheme.hoverText500}`
                                    }`}
                            >
                                {page}
                            </button>
                        ))}

                        <button
                            onClick={() => setCurrentPage(p => Math.min(lastPage, p + 1))}
                            disabled={currentPage >= lastPage}
                            className={`flex items-center gap-1 px-3 py-1.5 border rounded text-xs font-mono transition-colors
                                ${currentPage >= lastPage
                                    ? `${currentTheme.disabledBorder} ${currentTheme.disabledText} cursor-not-allowed`
                                    : `${currentTheme.border800} ${currentTheme.text} ${currentTheme.bgHover} ${currentTheme.textHover}`
                                }`}
                        >
                            NEXT
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}

/* ─── MAIN ─── */
export default function FarmerProfile({ farmer, partials24h, partialsChart, harvesters, harvesterChart, blocks, stats: initialStats, luckAnalytics, payoutsData = [], payoutStats = {}, payoutsChart = [], activeTab = 'overview' }) {
    const { currentTheme } = useTheme();
    const { auth } = usePage().props;
    const isSelf = auth?.user?.launcher_id === farmer.launcher_id;

    // Navigate to tab URL — uses Inertia for SPA-like transitions
    const handleTabChange = useCallback((tabId) => {
        const basePath = isSelf ? '/dashboard' : `/farmer/${farmer.launcher_id}`;
        router.visit(`${basePath}/${tabId}`, {
            preserveState: true,
            preserveScroll: true,
        });
    }, [isSelf, farmer.launcher_id]);

    // Live WebSocket updates for this farmer's channel
    const { farmerStats, latestPartial, partialCount } = useFarmerChannel(
        isSelf ? farmer.launcher_id : null,
        { stats: initialStats }
    );
    const stats = farmerStats || initialStats;

    const tabContent = {
        overview: <OverviewTab farmer={farmer} stats={stats} harvesters={harvesters} />,
        partials: <PartialsTab partials24h={partials24h} partialsChart={partialsChart} />,
        harvesters: <HarvestersTab harvesters={harvesters} harvesterChart={harvesterChart} stats={stats} farmer={farmer} />,
        blocks: <BlocksTab blocks={blocks} stats={stats} luckAnalytics={luckAnalytics} />,
        payouts: <PayoutsTab payoutsData={payoutsData} payoutStats={payoutStats} payoutsChart={payoutsChart} />,
    };
    return (
        <AuthenticatedLayout header={null}>
            <Head title={isSelf ? 'Dashboard' : `${farmer.name} — Profile`} />
            <div className={`min-h-screen ${currentTheme.bg} ${currentTheme.font}`}>
                <nav className={`border-b ${currentTheme.border800} bg-black/90 backdrop-blur sticky top-0 z-40`}>
                    <div className="max-w-7xl mx-auto px-6 h-12 flex justify-between items-center">
                        <div className="flex items-center gap-3">
                            {isSelf ? (
                                <>
                                    <Terminal className={`w-5 h-5 ${currentTheme.text}`} />
                                    <span className={`text-sm font-bold ${currentTheme.text} tracking-wider`}>
                                        VAST<span className="opacity-50">.FARM</span>
                                        <span className={`text-xs ml-2 ${currentTheme.textMuted} uppercase`}>[ session_id: {farmer.launcher_id.substring(0, 8)} ]</span>
                                    </span>
                                </>
                            ) : (
                                <>
                                    {auth?.user && (<Link href={route('leaderboard')} className={`${currentTheme.textDim} ${currentTheme.textHover} transition-colors`}><ArrowLeft size={16} /></Link>)}
                                    <Activity className={`w-4 h-4 ${currentTheme.text}`} />
                                    <span className={`text-sm font-bold ${currentTheme.text} tracking-wider`}>FARMER<span className="opacity-50">_PROFILE</span></span>
                                </>
                            )}
                        </div>
                        <div className="flex items-center gap-4">
                            <span className={`${currentTheme.textMuted} text-[10px] font-mono hidden md:block`}>MODULE: {activeTab.toUpperCase()} // STATUS: LOADED</span>
                            {isSelf && (
                                <div className="flex items-center gap-3">
                                    <Link href={route('leaderboard')} className={`${currentTheme.textDim} ${currentTheme.hoverText500} transition-colors text-xs font-mono tracking-wider hidden sm:inline`}>LEADERBOARD</Link>
                                    <Link href={route('profile.edit')} className={`${currentTheme.textDim} ${currentTheme.hoverText500} transition-colors`}><Settings size={16} /></Link>
                                    <Link href={route('logout')} method="post" as="button" className={`${currentTheme.textDim} ${currentTheme.hoverText500} transition-colors`}><LogOut size={16} /></Link>
                                </div>
                            )}
                        </div>
                    </div>
                </nav>
                <main className="max-w-7xl mx-auto px-6 py-8">
                    <div className="flex items-center gap-4 mb-8">
                        {farmer.has_custom_picture ? (
                            <img src={farmer.profile_picture_url} alt="" className={`w-16 h-16 rounded-full border-2 ${currentTheme.border800} object-cover`} />
                        ) : (
                            <div className={`w-16 h-16 rounded-full overflow-hidden border-2 ${currentTheme.border800}`}><PixelAvatar farmerId={farmer.launcher_id} size={64} /></div>
                        )}
                        <div>
                            <div className="flex items-center gap-2 flex-wrap">
                                <h1 className={`${currentTheme.text} font-bold text-xl tracking-widest font-mono`}>&gt;&gt; {farmer.name}</h1>
                                <span
                                    className="text-[10px] font-mono font-bold px-2 py-0.5 rounded"
                                    style={{ backgroundColor: 'rgba(6,182,212,0.14)', color: '#22d3ee', border: '1px solid rgba(34,211,238,0.35)' }}
                                >
                                    POOL_V{farmer.protocol_version || stats?.protocol_version || 1} // POS2_READY
                                </span>
                            </div>
                            <p className={`${currentTheme.textMuted} text-[10px] font-mono tracking-wider mt-1`}>
                                <span className="md:hidden">{farmer.launcher_id.substring(0, 20)}...</span>
                                <span className="hidden md:inline lg:hidden">{farmer.launcher_id.substring(0, 40)}...</span>
                                <span className="hidden lg:inline">{farmer.launcher_id}</span>
                            </p>
                        </div>
                    </div>
                    <div className="flex flex-wrap gap-2 mb-8">
                        {tabs.map(tab => (
                            <button key={tab.id} onClick={() => handleTabChange(tab.id)}
                                className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold tracking-wider transition-all border ${activeTab === tab.id
                                    ? `${currentTheme.activeBg} ${currentTheme.activeBorder} ${currentTheme.activeText} ${currentTheme.activeShadow}`
                                    : `bg-black ${currentTheme.border900} ${currentTheme.textDim} ${currentTheme.hoverBorder} ${currentTheme.hoverText500}`}`}>
                                <tab.icon size={14} />
                                <span className="hidden sm:inline">{tab.label}</span>
                                <span className="sm:hidden">{tab.label.split('_')[0]}</span>
                            </button>
                        ))}
                    </div>
                    <div className={`border ${currentTheme.border800} bg-black rounded overflow-hidden`}>
                        <div className={`${currentTheme.bg900_20} p-2 border-b ${currentTheme.border800} px-4 flex justify-between items-center`}>
                            <h2 className={`${currentTheme.text} font-bold text-sm flex items-center gap-2`}>&gt;&gt; {tabs.find(t => t.id === activeTab)?.label}</h2>
                            <span className={`${currentTheme.textMuted} text-[10px] font-mono`}>{tabs.find(t => t.id === activeTab)?.description}</span>
                        </div>
                        <div className="p-6">{tabContent[activeTab]}</div>
                    </div>
                </main>
            </div>
        </AuthenticatedLayout>
    );
}
