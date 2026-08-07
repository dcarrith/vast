import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, router } from '@inertiajs/react';
import {
    AreaChart, Area, BarChart, Bar, LineChart, Line,
    PieChart, Pie, Cell,
    XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';
import {
    Terminal, Wallet, TrendingUp, Users, Package, Download,
    ChevronLeft, ChevronRight, Activity,
} from 'lucide-react';
import { useTheme } from '@/Contexts/ThemeContext';
import StatCard from '@/Components/StatCard';

const STATUS_COLORS = {
    confirmed: '#22c55e',
    submitted: '#eab308',
    pending: '#6b7280',
    failed: '#ef4444',
};

export default function Payouts({ auth, stats, dailyVolume, statusBreakdown, dailyFees, topFarmers, batches, statusFilter }) {
    const { currentTheme } = useTheme();
    const c = currentTheme.colors;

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

    const PieTooltip = ({ active, payload }) => {
        if (active && payload && payload.length) {
            return (
                <div className={`bg-black border ${currentTheme.border800} p-3 font-mono text-xs`}>
                    <p className={`${currentTheme.text} mb-1`}>{payload[0].name}</p>
                    <p style={{ color: payload[0].payload.fill || c.primary }}>
                        Count: {payload[0].value}
                    </p>
                </div>
            );
        }
        return null;
    };

    const statusFilters = [
        { value: '', label: 'ALL' },
        { value: 'confirmed', label: 'CONFIRMED' },
        { value: 'submitted', label: 'SUBMITTED' },
        { value: 'pending', label: 'PENDING' },
        { value: 'failed', label: 'FAILED' },
    ];

    const applyFilter = (status) => {
        router.get(route('admin.payouts'), status ? { status } : {}, {
            preserveState: true,
            preserveScroll: true,
        });
    };

    return (
        <AuthenticatedLayout header={null}>
            <Head title="Admin — Payouts" />

            <div className={`min-h-screen ${currentTheme.bg} font-mono ${currentTheme.selection}`}>

                {/* Admin Navbar */}
                <nav className={`border-b ${currentTheme.border800} bg-black/90 backdrop-blur sticky top-0 z-50`}>
                    <div className="max-w-7xl mx-auto px-6 h-16 flex justify-between items-center">
                        <div className="flex items-center gap-4">
                            <Terminal className={`w-6 h-6 ${currentTheme.text}`} />
                            <span className={`text-lg font-bold ${currentTheme.text} tracking-wider`}>
                                VAST<span className="opacity-50">ADMIN</span>
                                <span className={`text-xs ml-2 ${currentTheme.textMuted} uppercase`}>[ payouts ]</span>
                            </span>
                        </div>
                        <div className="flex items-center gap-4 text-xs font-mono">
                            <Link href={route('admin.dashboard')} className={`${currentTheme.textDim} ${currentTheme.hoverText500} transition-colors`}>DASHBOARD</Link>
                            <Link href={route('admin.settings')} className={`${currentTheme.textDim} ${currentTheme.hoverText500} transition-colors`}>SETTINGS</Link>
                            <Link href={route('admin.wallet')} className={`${currentTheme.textDim} ${currentTheme.hoverText500} transition-colors`}>WALLET</Link>
                            <Link href={route('admin.payouts')} className={`${currentTheme.text} border-b ${currentTheme.border500} pb-0.5`}>PAYOUTS</Link>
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
                            <span className={`${currentTheme.text} font-bold tracking-widest text-sm`}>PAYOUT MANAGEMENT — SECURE THE BAG</span>
                        </div>
                        <a
                            href={route('admin.payouts.export', statusFilter ? { status: statusFilter } : {})}
                            className={`flex items-center gap-2 px-3 py-1.5 border ${currentTheme.border800} ${currentTheme.textDim} ${currentTheme.hoverText500} hover:border-current transition-colors text-xs`}
                        >
                            <Download size={12} /> EXPORT CSV
                        </a>
                    </div>

                    {/* Summary Stats Grid */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
                        <StatCard
                            label="TOTAL DISTRIBUTED"
                            value={`${stats.total_distributed_xch} XCH`}
                            icon={Wallet}
                        />
                        <StatCard
                            label="POOL FEES EARNED"
                            value={`${stats.total_fees_xch} XCH`}
                            icon={TrendingUp}
                        />
                        <StatCard
                            label="TOTAL BATCHES"
                            value={stats.total_batches}
                            icon={Package}
                        />
                        <StatCard
                            label="UNIQUE FARMERS PAID"
                            value={stats.unique_farmers}
                            icon={Users}
                        />
                    </div>

                    {/* Charts Grid — Row 1 */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">

                        {/* Payout Volume (90d) */}
                        <div className={`border ${currentTheme.border800} bg-black p-6`}>
                            <h3 className={`text-xs ${currentTheme.text} tracking-[0.2em] uppercase font-bold mb-4 flex items-center gap-2`}>
                                <Wallet size={14} /> PAYOUT VOLUME (90D)
                            </h3>
                            <div className="h-48">
                                <ResponsiveContainer width="100%" height="100%">
                                    <AreaChart data={dailyVolume ?? []}>
                                        <defs>
                                            <linearGradient id="volumeGrad" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="5%" stopColor={c.primary} stopOpacity={0.3} />
                                                <stop offset="95%" stopColor={c.primary} stopOpacity={0} />
                                            </linearGradient>
                                        </defs>
                                        <CartesianGrid stroke={c.primaryDim} strokeDasharray="3 3" />
                                        <XAxis dataKey="date" tick={{ fill: c.primaryDim, fontSize: 10 }} />
                                        <YAxis tick={{ fill: c.primaryDim, fontSize: 10 }} />
                                        <Tooltip content={<CustomTooltip />} />
                                        <Area type="monotone" dataKey="total_xch" name="Distributed (XCH)" stroke={c.primary} fill="url(#volumeGrad)" />
                                    </AreaChart>
                                </ResponsiveContainer>
                            </div>
                        </div>

                        {/* Batch Status Breakdown */}
                        <div className={`border ${currentTheme.border800} bg-black p-6`}>
                            <h3 className={`text-xs ${currentTheme.text} tracking-[0.2em] uppercase font-bold mb-4 flex items-center gap-2`}>
                                <Package size={14} /> BATCH STATUS BREAKDOWN
                            </h3>
                            <div className="h-48 flex items-center justify-center">
                                {(statusBreakdown && statusBreakdown.length > 0) ? (
                                    <ResponsiveContainer width="100%" height="100%">
                                        <PieChart>
                                            <Pie
                                                data={statusBreakdown}
                                                cx="50%"
                                                cy="50%"
                                                innerRadius={40}
                                                outerRadius={70}
                                                dataKey="count"
                                                nameKey="status"
                                                stroke="none"
                                                label={({ status, count }) => `${status}: ${count}`}
                                            >
                                                {statusBreakdown.map((entry, index) => (
                                                    <Cell
                                                        key={`cell-${index}`}
                                                        fill={STATUS_COLORS[entry.status] || '#6b7280'}
                                                    />
                                                ))}
                                            </Pie>
                                            <Tooltip content={<PieTooltip />} />
                                        </PieChart>
                                    </ResponsiveContainer>
                                ) : (
                                    <span className={`${currentTheme.textMuted} text-xs`}>No batch data available</span>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Charts Grid — Row 2 */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">

                        {/* Fee Revenue Trend */}
                        <div className={`border ${currentTheme.border800} bg-black p-6`}>
                            <h3 className={`text-xs ${currentTheme.text} tracking-[0.2em] uppercase font-bold mb-4 flex items-center gap-2`}>
                                <TrendingUp size={14} /> FEE REVENUE TREND (90D)
                            </h3>
                            <div className="h-48">
                                <ResponsiveContainer width="100%" height="100%">
                                    <LineChart data={dailyFees ?? []}>
                                        <CartesianGrid stroke={c.primaryDim} strokeDasharray="3 3" />
                                        <XAxis dataKey="date" tick={{ fill: c.primaryDim, fontSize: 10 }} />
                                        <YAxis tick={{ fill: c.primaryDim, fontSize: 10 }} />
                                        <Tooltip content={<CustomTooltip />} />
                                        <Line type="monotone" dataKey="fee_xch" name="Fee (XCH)" stroke={currentTheme.chartColor} dot={false} strokeWidth={2} />
                                    </LineChart>
                                </ResponsiveContainer>
                            </div>
                        </div>

                        {/* Top Farmers by Payout */}
                        <div className={`border ${currentTheme.border800} bg-black p-6`}>
                            <h3 className={`text-xs ${currentTheme.text} tracking-[0.2em] uppercase font-bold mb-4 flex items-center gap-2`}>
                                <Users size={14} /> TOP FARMERS BY PAYOUT
                            </h3>
                            <div className="h-48">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={topFarmers ?? []} layout="vertical">
                                        <CartesianGrid stroke={c.primaryDim} strokeDasharray="3 3" />
                                        <XAxis type="number" tick={{ fill: c.primaryDim, fontSize: 10 }} />
                                        <YAxis type="category" dataKey="label" tick={{ fill: c.primaryDim, fontSize: 9 }} width={70} />
                                        <Tooltip content={<CustomTooltip />} />
                                        <Bar dataKey="total_xch" name="Total (XCH)" fill={c.primary} radius={[0, 2, 2, 0]} />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                    </div>

                    {/* Batch Table */}
                    <div className={`border ${currentTheme.border800} bg-black p-6`}>
                        <div className="flex items-center justify-between mb-4">
                            <h3 className={`text-xs ${currentTheme.text} tracking-[0.2em] uppercase font-bold flex items-center gap-2`}>
                                <Package size={14} /> PAYOUT BATCHES
                            </h3>
                            <div className="flex gap-1">
                                {statusFilters.map((f) => (
                                    <button
                                        key={f.value}
                                        onClick={() => applyFilter(f.value)}
                                        className={`px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider transition-colors border ${(statusFilter || '') === f.value
                                            ? `${currentTheme.text} border-current ${currentTheme.bg900_30}`
                                            : `${currentTheme.textMuted} ${currentTheme.border900} hover:border-current ${currentTheme.hoverText500}`
                                            }`}
                                    >
                                        {f.label}
                                    </button>
                                ))}
                            </div>
                        </div>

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
                                        <th className="text-right py-2 px-2">HEIGHT</th>
                                        <th className="text-right py-2 px-2">DATE</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {(batches?.data ?? []).map((batch) => (
                                        <tr
                                            key={batch.id}
                                            className={`border-b ${currentTheme.borderDim} ${currentTheme.tableRowHover} transition-colors cursor-pointer`}
                                            onClick={() => router.visit(route('admin.payouts.batch', batch.id))}
                                        >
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
                                                {batch.transaction_id ? batch.transaction_id.substring(0, 16) + '…' : '—'}
                                            </td>
                                            <td className={`py-2 px-2 text-right ${currentTheme.textDim}`}>
                                                {batch.confirmed_at_height ?? '—'}
                                            </td>
                                            <td className={`py-2 px-2 text-right ${currentTheme.textDim}`}>
                                                {batch.created_at ? new Date(batch.created_at).toLocaleDateString() : '—'}
                                            </td>
                                        </tr>
                                    ))}
                                    {(!batches?.data || batches.data.length === 0) && (
                                        <tr>
                                            <td colSpan={8} className={`py-8 text-center ${currentTheme.textMuted}`}>
                                                No payout batches found{statusFilter ? ` with status "${statusFilter}"` : ''}.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {/* Pagination */}
                        {batches?.last_page > 1 && (
                            <div className={`flex justify-between items-center mt-4 pt-4 border-t ${currentTheme.border900}`}>
                                <span className={`text-xs ${currentTheme.textMuted} font-mono`}>
                                    Page {batches.current_page} of {batches.last_page} ({batches.total} total)
                                </span>
                                <div className="flex gap-2">
                                    {batches.prev_page_url && (
                                        <Link
                                            href={batches.prev_page_url}
                                            className={`flex items-center gap-1 px-3 py-1 border ${currentTheme.border800} ${currentTheme.textDim} ${currentTheme.hoverText500} text-xs font-mono`}
                                        >
                                            <ChevronLeft size={12} /> PREV
                                        </Link>
                                    )}
                                    {batches.next_page_url && (
                                        <Link
                                            href={batches.next_page_url}
                                            className={`flex items-center gap-1 px-3 py-1 border ${currentTheme.border800} ${currentTheme.textDim} ${currentTheme.hoverText500} text-xs font-mono`}
                                        >
                                            NEXT <ChevronRight size={12} />
                                        </Link>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>

                </main>
            </div>
        </AuthenticatedLayout>
    );
}
