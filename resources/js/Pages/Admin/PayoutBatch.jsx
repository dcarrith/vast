import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link } from '@inertiajs/react';
import {
    PieChart, Pie, Cell,
    XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar,
} from 'recharts';
import {
    Terminal, ArrowLeft, Package, Wallet, Users, TrendingUp,
    Copy, ExternalLink, AlertTriangle, CheckCircle, Clock, XCircle, Activity,
} from 'lucide-react';
import { useTheme } from '@/Contexts/ThemeContext';
import StatCard from '@/Components/StatCard';
import { useState, useMemo } from 'react';

const PIE_COLORS = [
    '#22c55e', '#3b82f6', '#a855f7', '#f59e0b', '#ef4444',
    '#06b6d4', '#ec4899', '#84cc16', '#f97316', '#6366f1', '#6b7280',
];

const STATUS_ICONS = {
    confirmed: CheckCircle,
    submitted: Clock,
    pending: Clock,
    failed: XCircle,
};

export default function PayoutBatch({ auth, batch, payouts, distribution }) {
    const { currentTheme } = useTheme();
    const c = currentTheme.colors;

    const [copied, setCopied] = useState(false);
    const [sortField, setSortField] = useState('amount_xch');
    const [sortDir, setSortDir] = useState('desc');
    const [page, setPage] = useState(1);
    const PER_PAGE = 20;

    const StatusIcon = STATUS_ICONS[batch.status] || Clock;

    const copyTxId = () => {
        if (batch.transaction_id) {
            navigator.clipboard.writeText(batch.transaction_id);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        }
    };

    const sorted = useMemo(() => {
        const items = [...(payouts || [])];
        items.sort((a, b) => {
            const aVal = a[sortField];
            const bVal = b[sortField];
            if (typeof aVal === 'number' && typeof bVal === 'number') {
                return sortDir === 'asc' ? aVal - bVal : bVal - aVal;
            }
            return sortDir === 'asc'
                ? String(aVal).localeCompare(String(bVal))
                : String(bVal).localeCompare(String(aVal));
        });
        return items;
    }, [payouts, sortField, sortDir]);

    const totalPages = Math.ceil(sorted.length / PER_PAGE);
    const paged = sorted.slice((page - 1) * PER_PAGE, page * PER_PAGE);

    const toggleSort = (field) => {
        if (sortField === field) {
            setSortDir(d => d === 'asc' ? 'desc' : 'asc');
        } else {
            setSortField(field);
            setSortDir('desc');
        }
        setPage(1);
    };

    const SortHeader = ({ field, children, align = 'left' }) => (
        <th
            className={`py-2 px-2 cursor-pointer select-none text-${align}`}
            onClick={() => toggleSort(field)}
        >
            {children} {sortField === field ? (sortDir === 'asc' ? '▲' : '▼') : ''}
        </th>
    );

    const avgPerFarmer = batch.farmer_count > 0
        ? (batch.total_xch / batch.farmer_count).toFixed(6)
        : '0';

    const CustomTooltip = ({ active, payload }) => {
        if (active && payload && payload.length) {
            return (
                <div className={`bg-black border ${currentTheme.border800} p-3 font-mono text-xs`}>
                    <p className={`${currentTheme.text} mb-1`}>{payload[0].name || payload[0].payload?.label}</p>
                    <p style={{ color: payload[0].color || c.primary }}>
                        {payload[0].value} XCH
                    </p>
                </div>
            );
        }
        return null;
    };

    return (
        <AuthenticatedLayout header={null}>
            <Head title={`Admin — Batch #${batch.id}`} />

            <div className={`min-h-screen ${currentTheme.bg} font-mono ${currentTheme.selection}`}>

                {/* Admin Navbar */}
                <nav className={`border-b ${currentTheme.border800} bg-black/90 backdrop-blur sticky top-0 z-50`}>
                    <div className="max-w-7xl mx-auto px-6 h-16 flex justify-between items-center">
                        <div className="flex items-center gap-4">
                            <Terminal className={`w-6 h-6 ${currentTheme.text}`} />
                            <span className={`text-lg font-bold ${currentTheme.text} tracking-wider`}>
                                VAST<span className="opacity-50">ADMIN</span>
                                <span className={`text-xs ml-2 ${currentTheme.textMuted} uppercase`}>[ batch #{batch.id} ]</span>
                            </span>
                        </div>
                        <div className="flex items-center gap-4 text-xs font-mono">
                            <Link href={route('admin.dashboard')} className={`${currentTheme.textDim} ${currentTheme.hoverText500} transition-colors`}>DASHBOARD</Link>
                            <Link href={route('admin.settings')} className={`${currentTheme.textDim} ${currentTheme.hoverText500} transition-colors`}>SETTINGS</Link>
                            <Link href={route('admin.wallet')} className={`${currentTheme.textDim} ${currentTheme.hoverText500} transition-colors`}>WALLET</Link>
                            <Link href={route('admin.payouts')} className={`${currentTheme.text} border-b ${currentTheme.border500} pb-0.5`}>PAYOUTS</Link>
                            <Link href={route('admin.cost-report')} className={`${currentTheme.textDim} ${currentTheme.hoverText500} transition-colors`}>COSTS</Link>
                            <a href="/horizon" target="_blank" className={`${currentTheme.textDim} ${currentTheme.hoverText500} transition-colors flex items-center gap-1`}>
                                HORIZON <Activity size={10} />
                            </a>
                            <Link href={route('dashboard')} className={`${currentTheme.textMuted} ${currentTheme.hoverText500} transition-colors`}>← POOL</Link>
                        </div>
                    </div>
                </nav>

                <main className="max-w-7xl mx-auto px-6 py-8">

                    {/* Breadcrumb */}
                    <div className={`mb-6 flex items-center gap-2 text-xs ${currentTheme.textMuted} font-mono`}>
                        <Link href={route('admin.payouts')} className={`${currentTheme.hoverText500} transition-colors flex items-center gap-1`}>
                            <ArrowLeft size={12} /> PAYOUTS
                        </Link>
                        <span className={currentTheme.textDim}>→</span>
                        <span className={currentTheme.text}>BATCH #{batch.id}</span>
                    </div>

                    {/* Batch Header Panel */}
                    <div className={`mb-8 border ${currentTheme.border800} bg-black p-6`}>
                        <div className="flex flex-col md:flex-row justify-between gap-4">
                            <div className="flex items-start gap-4">
                                <StatusIcon
                                    size={28}
                                    className={
                                        batch.status === 'confirmed' ? currentTheme.text :
                                            batch.status === 'submitted' ? 'text-yellow-500' :
                                                batch.status === 'failed' ? 'text-red-500' :
                                                    currentTheme.textDim
                                    }
                                />
                                <div>
                                    <h2 className={`text-sm font-bold ${currentTheme.text} tracking-wider mb-1`}>
                                        BATCH #{batch.id}
                                    </h2>
                                    <span className={`px-2 py-0.5 text-[10px] uppercase tracking-wider rounded-sm ${batch.status === 'confirmed' ? `${currentTheme.bg900_30} ${currentTheme.textBright} border ${currentTheme.border800}` :
                                        batch.status === 'submitted' ? 'bg-yellow-900/30 text-yellow-500 border border-yellow-800' :
                                            batch.status === 'failed' ? 'bg-red-900/30 text-red-500 border border-red-800' :
                                                `${currentTheme.bg900_20} ${currentTheme.textDim} border ${currentTheme.border900}`
                                        }`}>
                                        {batch.status}
                                    </span>
                                </div>
                            </div>

                            <div className={`text-xs ${currentTheme.textDim} font-mono space-y-1`}>
                                <div className="flex items-center gap-2">
                                    <span className={currentTheme.textMuted}>TX:</span>
                                    {batch.transaction_id ? (
                                        <>
                                            <span className={currentTheme.text}>{batch.transaction_id.substring(0, 24)}…</span>
                                            <button onClick={copyTxId} className={`${currentTheme.hoverText500} transition-colors`} title="Copy">
                                                <Copy size={12} />
                                            </button>
                                            {copied && <span className={currentTheme.text}>copied!</span>}
                                        </>
                                    ) : (
                                        <span>—</span>
                                    )}
                                </div>
                                {batch.confirmed_at_height && (
                                    <div>
                                        <span className={currentTheme.textMuted}>HEIGHT:</span>{' '}
                                        <span className={currentTheme.text}>{batch.confirmed_at_height.toLocaleString()}</span>
                                    </div>
                                )}
                                <div>
                                    <span className={currentTheme.textMuted}>CREATED:</span>{' '}
                                    <span className={currentTheme.text}>{batch.created_at ? new Date(batch.created_at).toLocaleString() : '—'}</span>
                                </div>
                                {batch.error_message && (
                                    <div className="flex items-center gap-1 text-red-500">
                                        <AlertTriangle size={12} />
                                        <span>{batch.error_message}</span>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Summary Cards */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
                        <StatCard label="TOTAL DISTRIBUTED" value={`${batch.total_xch} XCH`} icon={Wallet} />
                        <StatCard label="POOL FEE" value={`${batch.pool_fee_xch} XCH`} icon={TrendingUp} />
                        <StatCard label="FARMER COUNT" value={batch.farmer_count} icon={Users} />
                        <StatCard label="AVG PER FARMER" value={`${avgPerFarmer} XCH`} icon={TrendingUp} />
                    </div>

                    {/* Distribution Chart + Table */}
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">

                        {/* Pie Chart */}
                        <div className={`border ${currentTheme.border800} bg-black p-6`}>
                            <h3 className={`text-xs ${currentTheme.text} tracking-[0.2em] uppercase font-bold mb-4 flex items-center gap-2`}>
                                <Package size={14} /> DISTRIBUTION
                            </h3>
                            <div className="h-64 flex items-center justify-center">
                                {distribution && distribution.length > 0 ? (
                                    <ResponsiveContainer width="100%" height="100%">
                                        <PieChart>
                                            <Pie
                                                data={distribution}
                                                cx="50%"
                                                cy="50%"
                                                outerRadius={90}
                                                innerRadius={50}
                                                dataKey="amount_xch"
                                                nameKey="label"
                                                stroke="none"
                                            >
                                                {distribution.map((entry, index) => (
                                                    <Cell key={`dist-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                                                ))}
                                            </Pie>
                                            <Tooltip content={<CustomTooltip />} />
                                        </PieChart>
                                    </ResponsiveContainer>
                                ) : (
                                    <span className={`${currentTheme.textMuted} text-xs`}>No payout data</span>
                                )}
                            </div>
                            {/* Legend */}
                            <div className="mt-3 space-y-1">
                                {(distribution ?? []).map((entry, idx) => (
                                    <div key={idx} className="flex items-center justify-between text-[10px] font-mono">
                                        <div className="flex items-center gap-2">
                                            <div className="w-2.5 h-2.5 rounded-sm" style={{ background: PIE_COLORS[idx % PIE_COLORS.length] }} />
                                            <span className={currentTheme.textDim}>{entry.label}</span>
                                        </div>
                                        <span className={currentTheme.text}>{entry.amount_xch} XCH</span>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Farmer Payouts Table */}
                        <div className={`border ${currentTheme.border800} bg-black p-6 lg:col-span-2`}>
                            <h3 className={`text-xs ${currentTheme.text} tracking-[0.2em] uppercase font-bold mb-4 flex items-center gap-2`}>
                                <Users size={14} /> FARMER PAYOUTS — SECURE THE BAG
                            </h3>
                            <div className="overflow-x-auto">
                                <table className="w-full text-xs font-mono">
                                    <thead>
                                        <tr className={`border-b ${currentTheme.border900} ${currentTheme.textDim} uppercase tracking-wider`}>
                                            <SortHeader field="label">FARMER</SortHeader>
                                            <th className="text-left py-2 px-2">PUZZLE HASH</th>
                                            <SortHeader field="amount_xch" align="right">AMOUNT (XCH)</SortHeader>
                                            <th className="text-right py-2 px-2">MOJOS</th>
                                            <th className="text-center py-2 px-2">STATUS</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {paged.map((payout) => (
                                            <tr key={payout.id} className={`border-b ${currentTheme.borderDim} ${currentTheme.tableRowHover} transition-colors`}>
                                                <td className={`py-2 px-2 ${currentTheme.text}`}>
                                                    {payout.label}
                                                </td>
                                                <td className={`py-2 px-2 ${currentTheme.textMuted} max-w-[160px] truncate`} title={payout.payout_instructions}>
                                                    {payout.payout_instructions ? payout.payout_instructions.substring(0, 16) + '…' : '—'}
                                                </td>
                                                <td className={`py-2 px-2 text-right ${currentTheme.textBright}`}>{payout.amount_xch}</td>
                                                <td className={`py-2 px-2 text-right ${currentTheme.textDim}`}>{payout.amount_mojos?.toLocaleString()}</td>
                                                <td className="py-2 px-2 text-center">
                                                    <span className={`px-2 py-0.5 text-[10px] uppercase tracking-wider rounded-sm ${payout.status === 'confirmed' ? `${currentTheme.bg900_30} ${currentTheme.textBright} border ${currentTheme.border800}` :
                                                        payout.status === 'submitted' ? 'bg-yellow-900/30 text-yellow-500 border border-yellow-800' :
                                                            payout.status === 'failed' ? 'bg-red-900/30 text-red-500 border border-red-800' :
                                                                `${currentTheme.bg900_20} ${currentTheme.textDim} border ${currentTheme.border900}`
                                                        }`}>
                                                        {payout.status ?? 'pending'}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))}
                                        {paged.length === 0 && (
                                            <tr>
                                                <td colSpan={5} className={`py-8 text-center ${currentTheme.textMuted}`}>
                                                    No farmer payouts in this batch.
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>

                            {/* Client-side Pagination */}
                            {totalPages > 1 && (
                                <div className={`flex justify-between items-center mt-4 pt-4 border-t ${currentTheme.border900}`}>
                                    <span className={`text-xs ${currentTheme.textMuted}`}>
                                        Page {page} of {totalPages} ({sorted.length} payouts)
                                    </span>
                                    <div className="flex gap-2">
                                        {page > 1 && (
                                            <button
                                                onClick={() => setPage(p => p - 1)}
                                                className={`px-3 py-1 border ${currentTheme.border800} ${currentTheme.textDim} ${currentTheme.hoverText500} text-xs font-mono`}
                                            >
                                                ← PREV
                                            </button>
                                        )}
                                        {page < totalPages && (
                                            <button
                                                onClick={() => setPage(p => p + 1)}
                                                className={`px-3 py-1 border ${currentTheme.border800} ${currentTheme.textDim} ${currentTheme.hoverText500} text-xs font-mono`}
                                            >
                                                NEXT →
                                            </button>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                </main>
            </div>
        </AuthenticatedLayout>
    );
}
