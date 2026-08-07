import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link } from '@inertiajs/react';
import {
    AreaChart, Area, BarChart, Bar, LineChart, Line,
    XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';
import {
    Activity, Users, Database, Shield, Wallet, TrendingUp,
    Zap, Clock, Server, Terminal, Settings, AlertTriangle,
} from 'lucide-react';
import { useTheme } from '@/Contexts/ThemeContext';
import { useAdminMetrics } from '@/hooks/useAdminMetrics';
import { useWsGlow } from '@/hooks/useWsGlow';
import StatCard from '@/Components/StatCard';

export default function Dashboard({ auth, metrics: initialMetrics, recentBatches, settings }) {
    const { currentTheme } = useTheme();
    const c = currentTheme.colors;

    // Live admin metrics from WebSocket
    const { metrics } = useAdminMetrics(initialMetrics);

    // Stat card glows
    const glowRevenue = useWsGlow(metrics.pool_revenue?.total_fee_xch, { color: 'green' });
    const glowFarmers = useWsGlow(metrics.farmer_growth?.active, { color: 'cyan' });
    const glowPayouts = useWsGlow(metrics.payout_history?.total_distributed_xch, { color: 'amber' });
    const glowPartials = useWsGlow(metrics.partial_throughput?.last_24h, { color: 'magenta' });

    // System health glows
    const glowPeak = useWsGlow(metrics.system_health?.peak_height, { color: 'cyan' });
    const glowLastBatch = useWsGlow(metrics.system_health?.last_batch_at, { color: 'green' });
    const glowLastPartial = useWsGlow(metrics.system_health?.last_partial_at, { color: 'magenta' });

    // Wallet glows
    const glowBalance = useWsGlow(metrics.wallet_status?.balance_xch, { color: 'green' });
    const glowSpendable = useWsGlow(metrics.wallet_status?.spendable_xch, { color: 'cyan' });
    const glowPending = useWsGlow(metrics.wallet_status?.pending_xch, { color: 'amber' });

    const CustomTooltip = ({ active, payload, label }) => {
        if (active && payload && payload.length) {
            return (
                <div className={`bg-black border ${currentTheme.border800} p-3 font-mono text-xs`}>
                    <p className={`${currentTheme.text} mb-1`}>{label}</p>
                    {payload.map((entry, index) => (
                        <p key={index} style={{ color: entry.color || c.primary }}>
                            {entry.name}: {entry.value}
                        </p>
                    ))}
                </div>
            );
        }
        return null;
    };

    const StatusLed = ({ online, label }) => (
        <div className="flex items-center gap-2">
            <div className={`w-2.5 h-2.5 rounded-full ${online ? `${currentTheme.dotBg} ${currentTheme.shadowGlow}` : 'bg-red-500 shadow-[0_0_8px_#ef4444]'}`} />
            <span className={`text-xs ${currentTheme.text600} font-mono uppercase tracking-wider`}>{label}</span>
            <span className={`text-xs font-mono ${online ? currentTheme.text : 'text-red-500'}`}>
                {online ? 'ONLINE' : 'OFFLINE'}
            </span>
        </div>
    );

    return (
        <AuthenticatedLayout header={null}>
            <Head title="Admin Dashboard" />

            <div className={`min-h-screen ${currentTheme.bg} font-mono ${currentTheme.selection}`}>

                {/* Admin Navbar */}
                <nav className={`border-b ${currentTheme.border800} bg-black/90 backdrop-blur sticky top-0 z-50`}>
                    <div className="max-w-7xl mx-auto px-6 h-16 flex justify-between items-center">
                        <div className="flex items-center gap-4">
                            <Terminal className={`w-6 h-6 ${currentTheme.text}`} />
                            <span className={`text-lg font-bold ${currentTheme.text} tracking-wider`}>
                                VAST<span className="opacity-50">ADMIN</span>
                                <span className={`text-xs ml-2 ${currentTheme.textMuted} uppercase`}>[ control_panel ]</span>
                            </span>
                        </div>
                        <div className="flex items-center gap-4 text-xs font-mono">
                            <Link href={route('admin.dashboard')} className={`${currentTheme.text} border-b ${currentTheme.border500} pb-0.5`}>DASHBOARD</Link>
                            <Link href={route('admin.settings')} className={`${currentTheme.textDim} ${currentTheme.hoverText500} transition-colors`}>SETTINGS</Link>
                            <Link href={route('admin.wallet')} className={`${currentTheme.textDim} ${currentTheme.hoverText500} transition-colors`}>WALLET</Link>
                            <Link href={route('admin.payouts')} className={`${currentTheme.textDim} ${currentTheme.hoverText500} transition-colors`}>PAYOUTS</Link>
                            <Link href={route('admin.cost-report')} className={`${currentTheme.textDim} ${currentTheme.hoverText500} transition-colors`}>COSTS</Link>
                            <Link href={route('admin.queue')} className={`${currentTheme.textDim} ${currentTheme.hoverText500} transition-colors flex items-center gap-1`}>
                                QUEUE <Activity size={10} />
                            </Link>
                            <Link href={route('dashboard')} className={`${currentTheme.textMuted} ${currentTheme.hoverText500} transition-colors`}>← POOL</Link>
                        </div>
                    </div>
                </nav>

                <main className="max-w-7xl mx-auto px-6 py-8">

                    {/* System Status Banner */}
                    <div className={`mb-8 border ${currentTheme.border800} ${currentTheme.bg900_10} p-4 flex justify-between items-center`}>
                        <div className="flex gap-4 items-center">
                            <div className={`w-3 h-3 ${currentTheme.dotBg} rounded-full animate-pulse ${currentTheme.dotShadow}`} />
                            <span className={`${currentTheme.text} font-bold tracking-widest text-sm`}>ADMIN PANEL — SYSTEM METRICS</span>
                        </div>
                        <div className={`flex gap-4 text-xs ${currentTheme.textDim} font-mono`}>
                            <span>FEE: {(settings.pool_fee * 100).toFixed(1)}%</span>
                            <span>PAYOUT: {settings.payout_time} {settings.payout_timezone}</span>
                            <span>WALLET: {settings.wallet_type?.toUpperCase()}</span>
                        </div>
                    </div>

                    {/* Summary Stats Grid */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
                        <StatCard
                            label="TOTAL REVENUE"
                            value={`${metrics.pool_revenue?.total_fee_xch ?? 0} XCH`}
                            icon={TrendingUp}
                            glowClass={glowRevenue}
                        />
                        <StatCard
                            label="ACTIVE FARMERS"
                            value={metrics.farmer_growth?.active ?? 0}
                            sub={`/ ${metrics.farmer_growth?.total ?? 0} total`}
                            icon={Users}
                            glowClass={glowFarmers}
                        />
                        <StatCard
                            label="TOTAL PAYOUTS"
                            value={`${metrics.payout_history?.total_distributed_xch ?? 0} XCH`}
                            sub={`${metrics.payout_history?.total_payouts ?? 0} txns`}
                            icon={Wallet}
                            glowClass={glowPayouts}
                        />
                        <StatCard
                            label="PARTIALS (24H)"
                            value={metrics.partial_throughput?.last_24h ?? 0}
                            sub={`${metrics.partial_throughput?.last_hour ?? 0}/hr`}
                            icon={Zap}
                            glowClass={glowPartials}
                        />
                    </div>

                    {/* Charts Grid — 2x3 */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">

                        {/* Panel 1: Pool Revenue */}
                        <div className={`border ${currentTheme.border800} bg-black p-6`}>
                            <h3 className={`text-xs ${currentTheme.text} tracking-[0.2em] uppercase font-bold mb-4 flex items-center gap-2`}>
                                <TrendingUp size={14} /> POOL REVENUE (30D)
                            </h3>
                            <div className="h-48">
                                <ResponsiveContainer width="100%" height="100%">
                                    <AreaChart data={metrics.pool_revenue?.daily ?? []}>
                                        <defs>
                                            <linearGradient id="revenueGrad" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="5%" stopColor={c.primary} stopOpacity={0.3} />
                                                <stop offset="95%" stopColor={c.primary} stopOpacity={0} />
                                            </linearGradient>
                                        </defs>
                                        <CartesianGrid stroke={c.primaryDim} strokeDasharray="3 3" />
                                        <XAxis dataKey="date" tick={{ fill: c.primaryDim, fontSize: 10 }} />
                                        <YAxis tick={{ fill: c.primaryDim, fontSize: 10 }} />
                                        <Tooltip content={<CustomTooltip />} />
                                        <Area type="monotone" dataKey="fee_xch" name="Fee (XCH)" stroke={c.primary} fill="url(#revenueGrad)" />
                                        <Area type="monotone" dataKey="distributed_xch" name="Distributed (XCH)" stroke={currentTheme.chartColor} fillOpacity={0} />
                                    </AreaChart>
                                </ResponsiveContainer>
                            </div>
                        </div>

                        {/* Panel 2: Farmer Growth */}
                        <div className={`border ${currentTheme.border800} bg-black p-6`}>
                            <h3 className={`text-xs ${currentTheme.text} tracking-[0.2em] uppercase font-bold mb-4 flex items-center gap-2`}>
                                <Users size={14} /> FARMER GROWTH (30D)
                            </h3>
                            <div className="h-48">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={metrics.farmer_growth?.daily ?? []}>
                                        <CartesianGrid stroke={c.primaryDim} strokeDasharray="3 3" />
                                        <XAxis dataKey="date" tick={{ fill: c.primaryDim, fontSize: 10 }} />
                                        <YAxis tick={{ fill: c.primaryDim, fontSize: 10 }} />
                                        <Tooltip content={<CustomTooltip />} />
                                        <Bar dataKey="count" name="New Farmers" fill={c.primary} radius={[2, 2, 0, 0]} />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </div>

                        {/* Panel 3: Payout History */}
                        <div className={`border ${currentTheme.border800} bg-black p-6`}>
                            <h3 className={`text-xs ${currentTheme.text} tracking-[0.2em] uppercase font-bold mb-4 flex items-center gap-2`}>
                                <Wallet size={14} /> PAYOUT HISTORY (30D)
                            </h3>
                            <div className="h-48">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={metrics.payout_history?.daily ?? []}>
                                        <CartesianGrid stroke={c.primaryDim} strokeDasharray="3 3" />
                                        <XAxis dataKey="date" tick={{ fill: c.primaryDim, fontSize: 10 }} />
                                        <YAxis tick={{ fill: c.primaryDim, fontSize: 10 }} />
                                        <Tooltip content={<CustomTooltip />} />
                                        <Bar dataKey="total_xch" name="Distributed (XCH)" fill={currentTheme.chartColor} radius={[2, 2, 0, 0]} />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </div>

                        {/* Panel 4: Partial Throughput */}
                        <div className={`border ${currentTheme.border800} bg-black p-6`}>
                            <h3 className={`text-xs ${currentTheme.text} tracking-[0.2em] uppercase font-bold mb-4 flex items-center gap-2`}>
                                <Zap size={14} /> PARTIAL THROUGHPUT (24H)
                            </h3>
                            <div className="h-48">
                                <ResponsiveContainer width="100%" height="100%">
                                    <LineChart data={metrics.partial_throughput?.hourly ?? []}>
                                        <CartesianGrid stroke={c.primaryDim} strokeDasharray="3 3" />
                                        <XAxis dataKey="hour" tick={{ fill: c.primaryDim, fontSize: 10 }} />
                                        <YAxis tick={{ fill: c.primaryDim, fontSize: 10 }} />
                                        <Tooltip content={<CustomTooltip />} />
                                        <Line type="monotone" dataKey="count" name="Partials" stroke={c.primary} dot={false} strokeWidth={2} />
                                        <Line type="monotone" dataKey="avg_difficulty" name="Avg Difficulty" stroke="#eab308" dot={false} strokeWidth={1} />
                                    </LineChart>
                                </ResponsiveContainer>
                            </div>
                        </div>

                        {/* Panel 5: System Health */}
                        <div className={`border ${currentTheme.border800} bg-black p-6`}>
                            <h3 className={`text-xs ${currentTheme.text} tracking-[0.2em] uppercase font-bold mb-4 flex items-center gap-2`}>
                                <Server size={14} /> SYSTEM HEALTH
                            </h3>
                            <div className="grid grid-cols-2 gap-4">
                                <StatusLed online={metrics.system_health?.node_online} label="Full Node" />
                                <StatusLed online={metrics.system_health?.wallet_connected} label="Wallet RPC" />
                                <div className="col-span-2 flex flex-col gap-2 mt-2">
                                    <div className={`flex justify-between text-xs font-mono ${currentTheme.textDim}`}>
                                        <span>PEAK HEIGHT</span>
                                        <span className={`${currentTheme.text} ${glowPeak}`}>{metrics.system_health?.peak_height?.toLocaleString() ?? '—'}</span>
                                    </div>
                                    <div className={`flex justify-between text-xs font-mono ${currentTheme.textDim}`}>
                                        <span>WALLET TYPE</span>
                                        <span className={currentTheme.text}>{metrics.system_health?.wallet_type?.toUpperCase() ?? '—'}</span>
                                    </div>
                                    <div className={`flex justify-between text-xs font-mono ${currentTheme.textDim}`}>
                                        <span>DB SIZE</span>
                                        <span className={currentTheme.text}>{metrics.system_health?.db_size_mb ? `${metrics.system_health.db_size_mb} MB` : '—'}</span>
                                    </div>
                                    <div className={`flex justify-between text-xs font-mono ${currentTheme.textDim}`}>
                                        <span>LAST BATCH</span>
                                        <span className={`${currentTheme.text} ${glowLastBatch}`}>
                                            {metrics.system_health?.last_batch_at
                                                ? new Date(metrics.system_health.last_batch_at).toLocaleString()
                                                : '—'}
                                        </span>
                                    </div>
                                    <div className={`flex justify-between text-xs font-mono ${currentTheme.textDim}`}>
                                        <span>LAST PARTIAL</span>
                                        <span className={`${currentTheme.text} ${glowLastPartial}`}>
                                            {metrics.system_health?.last_partial_at
                                                ? new Date(metrics.system_health.last_partial_at).toLocaleString()
                                                : '—'}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Panel 6: Wallet Status */}
                        <div className={`border ${currentTheme.border800} bg-black p-6`}>
                            <h3 className={`text-xs ${currentTheme.text} tracking-[0.2em] uppercase font-bold mb-4 flex items-center gap-2`}>
                                <Wallet size={14} /> WALLET STATUS
                            </h3>
                            <div className="flex flex-col gap-3">
                                <div className="flex justify-between items-baseline">
                                    <span className={`text-xs ${currentTheme.textDim} uppercase tracking-wider`}>BALANCE</span>
                                    <span className={`text-2xl font-bold ${currentTheme.text} ${glowBalance}`}>
                                        {metrics.wallet_status?.balance_xch ?? '—'} <span className={`text-sm ${currentTheme.textDim}`}>XCH</span>
                                    </span>
                                </div>
                                <div className={`flex justify-between text-xs font-mono ${currentTheme.textDim}`}>
                                    <span>SPENDABLE</span>
                                    <span className={`${currentTheme.text} ${glowSpendable}`}>{metrics.wallet_status?.spendable_xch ?? '—'} XCH</span>
                                </div>
                                <div className={`flex justify-between text-xs font-mono ${currentTheme.textDim}`}>
                                    <span>PENDING</span>
                                    <span className={`text-yellow-500 ${glowPending}`}>{metrics.wallet_status?.pending_xch ?? '—'} XCH</span>
                                </div>
                                <div className={`border-t ${currentTheme.border900} pt-2 mt-1 flex justify-between text-xs font-mono ${currentTheme.textDim}`}>
                                    <span>PENDING BATCHES</span>
                                    <span className={metrics.wallet_status?.pending_batches > 0 ? 'text-yellow-500' : currentTheme.text}>
                                        {metrics.wallet_status?.pending_batches ?? 0}
                                    </span>
                                </div>
                                <div className={`flex justify-between text-xs font-mono ${currentTheme.textDim}`}>
                                    <span>FAILED BATCHES</span>
                                    <span className={metrics.wallet_status?.failed_batches > 0 ? 'text-red-500' : currentTheme.text}>
                                        {metrics.wallet_status?.failed_batches ?? 0}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Recent Payout Batches Table */}
                    <div className={`border ${currentTheme.border800} bg-black p-6`}>
                        <h3 className={`text-xs ${currentTheme.text} tracking-[0.2em] uppercase font-bold mb-4 flex items-center gap-2`}>
                            <Clock size={14} /> RECENT PAYOUT BATCHES
                        </h3>
                        <div className="overflow-x-auto">
                            <table className="w-full text-xs font-mono">
                                <thead>
                                    <tr className={`border-b ${currentTheme.border900} ${currentTheme.textDim} uppercase tracking-wider`}>
                                        <th className="text-left py-2 px-2">ID</th>
                                        <th className="text-right py-2 px-2">AMOUNT</th>
                                        <th className="text-right py-2 px-2">FEE</th>
                                        <th className="text-right py-2 px-2">FARMERS</th>
                                        <th className="text-center py-2 px-2">STATUS</th>
                                        <th className="text-left py-2 px-2">TX</th>
                                        <th className="text-right py-2 px-2">DATE</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {(recentBatches ?? []).map((batch) => (
                                        <tr key={batch.id} className={`border-b ${currentTheme.borderDim} ${currentTheme.tableRowHover} transition-colors`}>
                                            <td className={`py-2 px-2 ${currentTheme.text}`}>#{batch.id}</td>
                                            <td className={`py-2 px-2 text-right ${currentTheme.textBright}`}>{batch.total_xch} XCH</td>
                                            <td className={`py-2 px-2 text-right ${currentTheme.textDim}`}>{batch.pool_fee_xch} XCH</td>
                                            <td className={`py-2 px-2 text-right ${currentTheme.text600}`}>{batch.farmer_count}</td>
                                            <td className="py-2 px-2 text-center">
                                                <span className={`px-2 py-0.5 text-[10px] uppercase tracking-wider rounded-sm ${batch.status === 'confirmed' ? `${currentTheme.bg900_30} ${currentTheme.textBright} border ${currentTheme.border800}` :
                                                    batch.status === 'submitted' ? 'bg-yellow-900/30 text-yellow-500 border border-yellow-800' :
                                                        batch.status === 'failed' ? 'bg-red-900/30 text-red-500 border border-red-800' :
                                                            `${currentTheme.bg900_20} ${currentTheme.textDim} border ${currentTheme.border900}`
                                                    }`}>
                                                    {batch.status}
                                                </span>
                                            </td>
                                            <td className={`py-2 px-2 ${currentTheme.textMuted} max-w-[120px] truncate`}>
                                                {batch.transaction_id ? batch.transaction_id.substring(0, 16) + '...' : '—'}
                                            </td>
                                            <td className={`py-2 px-2 text-right ${currentTheme.textDim}`}>
                                                {batch.created_at ? new Date(batch.created_at).toLocaleDateString() : '—'}
                                            </td>
                                        </tr>
                                    ))}
                                    {(!recentBatches || recentBatches.length === 0) && (
                                        <tr>
                                            <td colSpan={7} className={`py-8 text-center ${currentTheme.textMuted}`}>
                                                No payout batches yet. Run <code className={currentTheme.text600}>pool:create-payouts</code> to create one.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </main>
            </div>
        </AuthenticatedLayout>
    );
}
