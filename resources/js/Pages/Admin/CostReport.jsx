import { useState } from 'react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link } from '@inertiajs/react';
import {
    PieChart, Pie, Cell, BarChart, Bar,
    XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';
import {
    Terminal, DollarSign, Server, HardDrive, Network, Shield,
    Monitor, Globe, Mail, TrendingDown, Cpu, ArrowUpDown,
    Key, Lock, HeartPulse, Search, Database, ChevronRight,
    Zap, AlertTriangle, CheckCircle, Info, Activity, Layers
} from 'lucide-react';
import { useTheme } from '@/Contexts/ThemeContext';

const iconMap = {
    'cloud': Cpu, 'server': Server, 'hard-drive': HardDrive,
    'network': Network, 'arrow-up-down': ArrowUpDown,
    'key': Key, 'lock': Lock, 'monitor': Monitor, 'database': Database,
    'globe': Globe, 'heart-pulse': HeartPulse, 'search': Search,
    'mail': Mail,
};

const riskColors = {
    low: { bg: 'bg-green-500/10', text: 'text-green-400', border: 'border-green-500/30' },
    medium: { bg: 'bg-yellow-500/10', text: 'text-yellow-400', border: 'border-yellow-500/30' },
    high: { bg: 'bg-red-500/10', text: 'text-red-400', border: 'border-red-500/30' },
};

export default function CostReport({ architectures = [] }) {
    const { currentTheme } = useTheme();
    const c = currentTheme.colors;
    const [selectedIndex, setSelectedIndex] = useState(0);

    const costData = architectures[selectedIndex] || {};
    const services = costData?.services ?? [];
    const categories = costData?.categories ?? [];
    const optimizations = costData?.optimizations ?? [];
    const scalingScenarios = costData?.scaling_scenarios ?? [];
    const config = costData?.configuration ?? {};
    const totalMonthly = costData?.total_monthly_estimate ?? 0;
    const totalAnnual = costData?.total_annual_estimate ?? 0;
    const generatedAt = costData?.generated_at;

    // Compute top cost driver
    const topDriver = services.length > 0
        ? services.reduce((a, b) => a.monthly_cost > b.monthly_cost ? a : b)
        : null;

    const maxSavings = optimizations.length > 0
        ? optimizations.reduce((a, b) => a.potential_savings_monthly > b.potential_savings_monthly ? a : b)
        : null;

    const CustomTooltip = ({ active, payload }) => {
        if (active && payload && payload.length) {
            const d = payload[0].payload;
            return (
                <div className={`bg-black border ${currentTheme.border800} p-3 font-mono text-xs`}>
                    <p className={`${currentTheme.text} font-bold mb-1`}>{d.name}</p>
                    <p className={currentTheme.textDim}>${d.monthly_cost?.toFixed(2)}/mo ({d.percentage?.toFixed(1)}%)</p>
                </div>
            );
        }
        return null;
    };

    const CategoryTooltip = ({ active, payload }) => {
        if (active && payload && payload.length) {
            return (
                <div className={`bg-black border ${currentTheme.border800} p-3 font-mono text-xs`}>
                    <p className={`${currentTheme.text} font-bold mb-1`}>{payload[0].payload.name}</p>
                    <p className={currentTheme.textDim}>${payload[0].value.toFixed(2)}/mo</p>
                </div>
            );
        }
        return null;
    };

    return (
        <AuthenticatedLayout header={null}>
            <Head title="Cost Report" />

            <div className={`min-h-screen ${currentTheme.bg} font-mono ${currentTheme.selection}`}>

                {/* Admin Navbar */}
                <nav className={`border-b ${currentTheme.border800} bg-black/90 backdrop-blur sticky top-0 z-50`}>
                    <div className="max-w-7xl mx-auto px-6 h-16 flex justify-between items-center">
                        <div className="flex items-center gap-4">
                            <Terminal className={`w-6 h-6 ${currentTheme.text}`} />
                            <span className={`text-lg font-bold ${currentTheme.text} tracking-wider`}>
                                VAST<span className="opacity-50">ADMIN</span>
                                <span className={`text-xs ml-2 ${currentTheme.textMuted} uppercase`}>[ cost_analysis ]</span>
                            </span>
                        </div>
                        <div className="flex items-center gap-4 text-xs font-mono">
                            <Link href={route('admin.dashboard')} className={`${currentTheme.textDim} ${currentTheme.hoverText500} transition-colors`}>DASHBOARD</Link>
                            <Link href={route('admin.settings')} className={`${currentTheme.textDim} ${currentTheme.hoverText500} transition-colors`}>SETTINGS</Link>
                            <Link href={route('admin.wallet')} className={`${currentTheme.textDim} ${currentTheme.hoverText500} transition-colors`}>WALLET</Link>
                            <Link href={route('admin.payouts')} className={`${currentTheme.textDim} ${currentTheme.hoverText500} transition-colors`}>PAYOUTS</Link>
                            <Link href={route('admin.cost-report')} className={`${currentTheme.text} border-b ${currentTheme.border500} pb-0.5`}>COSTS</Link>
                            <Link href={route('admin.queue')} className={`${currentTheme.textDim} ${currentTheme.hoverText500} transition-colors flex items-center gap-1`}>
                                QUEUE <Activity size={10} />
                            </Link>
                            <Link href={route('dashboard')} className={`${currentTheme.textMuted} ${currentTheme.hoverText500} transition-colors`}>← POOL</Link>
                        </div>
                    </div>
                </nav>

                <main className="max-w-7xl mx-auto px-6 py-8">

                    {/* Architecture Selector & Status Banner */}
                    <div className="mb-8 flex flex-col gap-4">
                        <div className="flex flex-wrap gap-2">
                            {architectures.map((arch, idx) => (
                                <button
                                    key={idx}
                                    onClick={() => setSelectedIndex(idx)}
                                    className={`px-4 py-2 border font-mono text-xs tracking-wider flex items-center gap-2 transition-all duration-200 ${selectedIndex === idx
                                        ? `${currentTheme.borderBright} ${currentTheme.textBright} bg-black/60`
                                        : `${currentTheme.border800} ${currentTheme.textDim} hover:${currentTheme.borderDim} hover:${currentTheme.text}`
                                        }`}
                                >
                                    <Layers size={14} />
                                    {arch.name?.toUpperCase() ?? `ARCHITECTURE ${idx + 1}`}
                                </button>
                            ))}
                        </div>

                        <div className={`border ${currentTheme.border800} ${currentTheme.bg900_10} p-4 flex justify-between items-center`}>
                            <div className="flex gap-4 items-center">
                                <div className={`w-3 h-3 ${currentTheme.dotBg} rounded-full animate-pulse ${currentTheme.dotShadow}`} />
                                <span className={`${currentTheme.text} font-bold tracking-widest text-sm uppercase`}>
                                    {costData?.name ?? 'AWS INFRASTRUCTURE'} — COST ANALYSIS
                                </span>
                            </div>
                            <div className={`flex gap-4 text-xs ${currentTheme.textDim} font-mono`}>
                                <span>REGION: {costData?.region?.toUpperCase() ?? '—'}</span>
                                <span>ENV: {costData?.environment?.toUpperCase() ?? '—'}</span>
                                {generatedAt && <span>UPDATED: {new Date(generatedAt).toLocaleDateString()}</span>}
                            </div>
                        </div>
                    </div>

                    {/* Summary Stat Cards */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
                        <div className={`border ${currentTheme.border800} bg-black p-5`}>
                            <div className={`flex items-center gap-2 mb-3`}>
                                <DollarSign className={`w-4 h-4 ${currentTheme.text}`} />
                                <span className={`text-[10px] ${currentTheme.textDim} uppercase tracking-[0.2em]`}>MONTHLY ESTIMATE</span>
                            </div>
                            <div className={`text-2xl font-bold ${currentTheme.text}`}>
                                ${totalMonthly.toFixed(2)}
                            </div>
                            <div className={`text-xs ${currentTheme.textMuted} mt-1`}>
                                ${totalAnnual.toFixed(0)}/yr
                            </div>
                        </div>

                        <div className={`border ${currentTheme.border800} bg-black p-5`}>
                            <div className={`flex items-center gap-2 mb-3`}>
                                <Server className={`w-4 h-4 ${currentTheme.text}`} />
                                <span className={`text-[10px] ${currentTheme.textDim} uppercase tracking-[0.2em]`}>LARGEST DRIVER</span>
                            </div>
                            <div className={`text-2xl font-bold ${currentTheme.text}`}>
                                {topDriver?.percentage?.toFixed(0) ?? 0}%
                            </div>
                            <div className={`text-xs ${currentTheme.textMuted} mt-1`}>
                                {topDriver?.name ?? '—'}
                            </div>
                        </div>

                        <div className={`border ${currentTheme.border800} bg-black p-5`}>
                            <div className={`flex items-center gap-2 mb-3`}>
                                <Cpu className={`w-4 h-4 ${currentTheme.text}`} />
                                <span className={`text-[10px] ${currentTheme.textDim} uppercase tracking-[0.2em]`}>NODE FLEET</span>
                            </div>
                            <div className={`text-2xl font-bold ${currentTheme.text}`}>
                                {config.node_desired ?? 0}
                                <span className={`text-sm ${currentTheme.textDim} ml-1`}>nodes</span>
                            </div>
                            <div className={`text-xs ${currentTheme.textMuted} mt-1`}>
                                {config.instance_type ?? '—'} · {config.capacity_type ?? '—'}
                            </div>
                        </div>

                        <div className={`border ${currentTheme.border800} bg-black p-5`}>
                            <div className={`flex items-center gap-2 mb-3`}>
                                <TrendingDown className={`w-4 h-4 text-green-400`} />
                                <span className={`text-[10px] ${currentTheme.textDim} uppercase tracking-[0.2em]`}>MAX SAVINGS</span>
                            </div>
                            <div className="text-2xl font-bold text-green-400">
                                ${maxSavings?.potential_savings_monthly?.toFixed(0) ?? 0}
                                <span className="text-sm text-green-400/60 ml-1">/mo</span>
                            </div>
                            <div className={`text-xs ${currentTheme.textMuted} mt-1`}>
                                {maxSavings?.title ?? '—'}
                            </div>
                        </div>
                    </div>



                    {/* Charts Grid */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">

                        {/* Cost Distribution Donut */}
                        <div className={`border ${currentTheme.border800} bg-black p-6`}>
                            <h3 className={`text-xs ${currentTheme.text} tracking-[0.2em] uppercase font-bold mb-4 flex items-center gap-2`}>
                                <DollarSign size={14} /> COST BY CATEGORY
                            </h3>
                            <div className="h-64 flex items-center">
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie
                                            data={categories.filter(c => c.monthly_cost > 0)}
                                            cx="50%"
                                            cy="50%"
                                            innerRadius={55}
                                            outerRadius={90}
                                            paddingAngle={2}
                                            dataKey="monthly_cost"
                                            stroke="transparent"
                                        >
                                            {categories.filter(c => c.monthly_cost > 0).map((entry, i) => (
                                                <Cell key={i} fill={entry.color} />
                                            ))}
                                        </Pie>
                                        <Tooltip content={<CategoryTooltip />} />
                                        <Legend
                                            verticalAlign="middle"
                                            align="right"
                                            layout="vertical"
                                            formatter={(value) => (
                                                <span className={`text-xs font-mono ${currentTheme.textDim}`}>{value}</span>
                                            )}
                                        />
                                    </PieChart>
                                </ResponsiveContainer>
                            </div>
                        </div>

                        {/* Scaling Scenarios Bar Chart */}
                        <div className={`border ${currentTheme.border800} bg-black p-6`}>
                            <h3 className={`text-xs ${currentTheme.text} tracking-[0.2em] uppercase font-bold mb-4 flex items-center gap-2`}>
                                <ArrowUpDown size={14} /> COST SCALING SCENARIOS
                            </h3>
                            <div className="h-64">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={scalingScenarios} layout="vertical" margin={{ left: 20 }}>
                                        <CartesianGrid stroke={c.primaryDim} strokeDasharray="3 3" horizontal={false} />
                                        <XAxis
                                            type="number"
                                            tick={{ fill: c.primaryDim, fontSize: 10, fontFamily: 'monospace' }}
                                            tickFormatter={(v) => `$${v}`}
                                        />
                                        <YAxis
                                            type="category"
                                            dataKey="label"
                                            tick={{ fill: c.primaryDim, fontSize: 10, fontFamily: 'monospace' }}
                                            width={130}
                                        />
                                        <Tooltip
                                            content={({ active, payload }) => {
                                                if (active && payload?.length) {
                                                    const d = payload[0].payload;
                                                    return (
                                                        <div className={`bg-black border ${currentTheme.border800} p-3 font-mono text-xs`}>
                                                            <p className={`${currentTheme.text} font-bold`}>{d.label}</p>
                                                            <p className={currentTheme.textDim}>${d.monthly_cost.toFixed(2)}/mo · {d.nodes} nodes</p>
                                                        </div>
                                                    );
                                                }
                                                return null;
                                            }}
                                        />
                                        <Bar dataKey="monthly_cost" radius={[0, 4, 4, 0]}>
                                            {scalingScenarios.map((entry, i) => (
                                                <Cell
                                                    key={i}
                                                    fill={entry.nodes === (config.node_desired ?? 5) ? c.primary : `${c.primary}66`}
                                                />
                                            ))}
                                        </Bar>
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                    </div>

                    {/* Service Breakdown Table */}
                    <div className={`border ${currentTheme.border800} bg-black p-6 mb-8`}>
                        <h3 className={`text-xs ${currentTheme.text} tracking-[0.2em] uppercase font-bold mb-4 flex items-center gap-2`}>
                            <Server size={14} /> SERVICE COST BREAKDOWN
                        </h3>
                        <div className="overflow-x-auto">
                            <table className="w-full text-xs font-mono">
                                <thead>
                                    <tr className={`border-b ${currentTheme.border900} ${currentTheme.textDim} uppercase tracking-wider`}>
                                        <th className="text-left py-2.5 px-3">SERVICE</th>
                                        <th className="text-left py-2.5 px-3">CATEGORY</th>
                                        <th className="text-right py-2.5 px-3">UNIT PRICE</th>
                                        <th className="text-left py-2.5 px-3">QUANTITY</th>
                                        <th className="text-right py-2.5 px-3">MONTHLY</th>
                                        <th className="text-right py-2.5 px-3">SHARE</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {services.map((svc, i) => {
                                        const Icon = iconMap[svc.icon] || Server;
                                        return (
                                            <tr key={i} className={`border-b ${currentTheme.borderDim} ${currentTheme.tableRowHover} transition-colors`}>
                                                <td className={`py-2.5 px-3 ${currentTheme.text} flex items-center gap-2`}>
                                                    <Icon size={12} className={currentTheme.textDim} />
                                                    {svc.name}
                                                </td>
                                                <td className={`py-2.5 px-3 ${currentTheme.textDim}`}>{svc.category}</td>
                                                <td className={`py-2.5 px-3 text-right ${currentTheme.text600}`}>
                                                    ${svc.unit_price < 0.01 ? svc.unit_price.toFixed(4) : svc.unit_price.toFixed(3)}
                                                    <span className={`ml-1 ${currentTheme.textMuted}`}>{svc.unit}</span>
                                                </td>
                                                <td className={`py-2.5 px-3 ${currentTheme.textDim}`}>{svc.quantity_label}</td>
                                                <td className={`py-2.5 px-3 text-right ${currentTheme.textBright} font-bold`}>
                                                    ${svc.monthly_cost.toFixed(2)}
                                                </td>
                                                <td className={`py-2.5 px-3 text-right`}>
                                                    <div className="flex items-center justify-end gap-2">
                                                        <div className="w-16 h-1.5 bg-gray-800 overflow-hidden">
                                                            <div
                                                                className="h-full transition-all"
                                                                style={{
                                                                    width: `${Math.min(svc.percentage, 100)}%`,
                                                                    backgroundColor: c.primary,
                                                                }}
                                                            />
                                                        </div>
                                                        <span className={currentTheme.textDim}>{svc.percentage.toFixed(1)}%</span>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                                <tfoot>
                                    <tr className={`border-t-2 ${currentTheme.border800}`}>
                                        <td colSpan={4} className={`py-3 px-3 ${currentTheme.text} font-bold uppercase tracking-wider`}>
                                            TOTAL MONTHLY ESTIMATE
                                        </td>
                                        <td className={`py-3 px-3 text-right text-lg font-bold ${currentTheme.text}`}>
                                            ${totalMonthly.toFixed(2)}
                                        </td>
                                        <td className={`py-3 px-3 text-right ${currentTheme.textDim}`}>100%</td>
                                    </tr>
                                </tfoot>
                            </table>
                        </div>
                    </div>

                    {/* Optimization Recommendations */}
                    <div className={`border ${currentTheme.border800} bg-black p-6 mb-8`}>
                        <h3 className={`text-xs ${currentTheme.text} tracking-[0.2em] uppercase font-bold mb-4 flex items-center gap-2`}>
                            <TrendingDown size={14} /> COST OPTIMIZATION OPPORTUNITIES
                        </h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {optimizations.map((opt, i) => {
                                const risk = riskColors[opt.risk] || riskColors.medium;
                                return (
                                    <div key={i} className={`border ${currentTheme.border900} ${currentTheme.bg900_10} p-4 flex flex-col gap-3`}>
                                        <div className="flex items-start justify-between gap-2">
                                            <span className={`text-xs font-bold ${currentTheme.text} leading-tight`}>{opt.title}</span>
                                            <span className={`shrink-0 px-2 py-0.5 text-[9px] uppercase tracking-wider ${risk.bg} ${risk.text} border ${risk.border}`}>
                                                {opt.risk} RISK
                                            </span>
                                        </div>
                                        <p className={`text-[11px] leading-relaxed ${currentTheme.textDim}`}>{opt.description}</p>
                                        <div className="mt-auto flex items-baseline justify-between">
                                            <span className="text-green-400 font-bold text-sm">
                                                -${opt.potential_savings_monthly.toFixed(0)}/mo
                                            </span>
                                            <span className={`text-[10px] ${currentTheme.textMuted}`}>
                                                {opt.potential_savings_pct}% savings · {opt.effort} effort
                                            </span>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Architecture Diagram */}
                    {(costData?.name?.includes('Nomad') || costData?.name?.includes('EKS')) && (
                        <div className={`border ${currentTheme.border800} bg-black p-6 mb-8 overflow-hidden`}>
                            <h3 className={`text-xs ${currentTheme.text} tracking-[0.2em] uppercase font-bold mb-4 flex items-center gap-2`}>
                                <Layers size={14} /> {costData?.name?.includes('Nomad') ? 'NOMAD' : 'EKS'} ARCHITECTURE DIAGRAM
                            </h3>
                            <div className="flex justify-center p-4 bg-gray-900/40 rounded border border-gray-800">
                                <img
                                    src={costData?.name?.includes('Nomad') ? "/reports/nomad-architecture.svg" : "/reports/eks-architecture.svg"}
                                    alt="Architecture Diagram"
                                    className="max-w-full opacity-90 hover:opacity-100 transition-opacity"
                                />
                            </div>
                        </div>
                    )}

                    {/* Configuration Summary */}
                    <div className={`border ${currentTheme.border800} bg-black p-6 mb-8`}>
                        <h3 className={`text-xs ${currentTheme.text} tracking-[0.2em] uppercase font-bold mb-4 flex items-center gap-2`}>
                            <Info size={14} /> PRODUCTION CONFIGURATION
                        </h3>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-y-4 gap-x-8">
                            {[
                                ['Cluster', costData?.cluster_name ?? '—'],
                                ['K8s Version', costData?.kubernetes_version ?? '—'],
                                ['Region', costData?.region ?? '—'],
                                ['Instance Type', config.instance_type ?? '—'],
                                ['vCPU/Node', config.vcpu_per_node ?? '—'],
                                ['Memory/Node', `${config.memory_per_node_gib ?? '—'} GiB`],
                                ['Nodes (min/desired/max)', `${config.node_min ?? '—'}/${config.node_desired ?? '—'}/${config.node_max ?? '—'}`],
                                ['Capacity', config.capacity_type ?? '—'],
                                ['Disk Size', `${config.disk_size_gb ?? '—'} GB`],
                                ['Disk Type', config.disk_type ?? '—'],
                                ['AZs', config.availability_zones ?? '—'],
                                ['VPC CIDR', config.vpc_cidr ?? '—'],
                                ['Domain', config.domain ?? '—'],
                                ['Pricing Source', costData?.pricing_source ?? '—'],
                            ].map(([label, value], i) => (
                                <div key={i} className={`flex justify-between text-xs font-mono ${currentTheme.textDim}`}>
                                    <span className="uppercase tracking-wider">{label}</span>
                                    <span className={currentTheme.text}>{value}</span>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Footer Notes */}
                    <div className={`text-center text-[10px] ${currentTheme.textMuted} font-mono pb-8 space-y-1`}>
                        <p>Prices are based on AWS On-Demand pricing for {costData?.region ?? 'us-east-1'} as of {generatedAt ? new Date(generatedAt).toLocaleDateString() : 'latest query'}.</p>
                        <p>Data transfer costs between services, ELB/ALB, and ECR are not included. Actual costs may vary based on usage patterns.</p>
                    </div>

                </main>
            </div>
        </AuthenticatedLayout>
    );
}
