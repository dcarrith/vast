import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head } from '@inertiajs/react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Activity, Database, DollarSign, Cpu, Zap, History } from 'lucide-react';
import { useTheme } from '@/Contexts/ThemeContext';

export default function Dashboard({ auth, farmer, stats, chartData, recentPayouts }) {
    const { theme, currentTheme } = useTheme();

    return (
        <AuthenticatedLayout
            header={null}
        >
            <Head title="Dashboard" />

            <div className={`min-h-screen ${currentTheme.bg} text-white relative overflow-hidden transition-colors duration-500`}>
                {/* Background decorative grid */}
                <div
                    className="absolute inset-0 opacity-[0.03] pointer-events-none"
                    style={{
                        backgroundImage: `radial-gradient(${currentTheme.colors.primary} 0.5px, transparent 0.5px)`,
                        backgroundSize: '24px 24px'
                    }}
                ></div>

                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 relative z-10">

                    {/* Header */}
                    <div className="mb-12 flex flex-col gap-1">
                        <h2 className="text-5xl font-black tracking-tighter uppercase italic leading-none">
                            Welcome Back, <span className={`${currentTheme.text} underline decoration-2 underline-offset-8`}>{auth.user.name}</span>
                        </h2>
                        <div className="flex items-center gap-4 mt-4">
                            <div className="flex items-center gap-2">
                                <span className={`w-2 h-2 rounded-full ${theme === 'neon' ? 'bg-[#39ff14]' : theme === 'forest' ? 'bg-emerald-500' : 'bg-green-500'} animate-pulse`}></span>
                                <p className={`text-xs font-medium ${currentTheme.text} uppercase tracking-[0.2em]`}>Live Connection: Stable</p>
                            </div>
                            <p className="text-xs font-medium text-white/40 uppercase tracking-[0.2em]">Pool Latency: 42ms</p>
                        </div>
                    </div>

                    {/* Stats Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
                        {[
                            { label: 'Current Points', value: stats.current_points, sub: '+12.4%', subColor: currentTheme.textDim, icon: Activity },
                            { label: 'Difficulty', value: stats.difficulty, sub: 'FIXED', subColor: 'text-white/20', icon: Cpu },
                            { label: 'Total Paid', value: stats.total_paid, sub: '-5.2%', subColor: 'text-red-500/60', icon: DollarSign },
                            { label: 'Est. Size', value: stats.est_size, sub: '+0.8%', subColor: currentTheme.textDim, icon: Database },
                        ].map((stat, i) => (
                            <div key={i} className={`p-6 flex flex-col gap-1 transition-all rounded-sm border ${currentTheme.accent} border-opacity-20 bg-black/40 backdrop-blur-md hover:border-opacity-100 group`}>
                                <div className="flex justify-between items-start">
                                    <span className="text-[10px] text-white/50 uppercase tracking-[0.2em] font-bold">{stat.label}</span>
                                    <stat.icon className={`w-4 h-4 ${currentTheme.text} opacity-50 group-hover:opacity-100 transition-opacity`} />
                                </div>
                                <div className="flex items-baseline gap-2 mt-2">
                                    <p className={`text-3xl font-black ${currentTheme.text}`}>{stat.value}</p>
                                    <span className={`text-xs font-mono tracking-tighter ${stat.subColor}`}>{stat.sub}</span>
                                </div>
                                {/* Progress Bar decoration */}
                                <div className="w-full h-1 bg-white/5 mt-4 overflow-hidden rounded-full">
                                    <div className={`h-full ${theme === 'neon' ? 'bg-[#39ff14]' : theme === 'forest' ? 'bg-emerald-500' : 'bg-green-500'} w-2/3 shadow-[0_0_10px_currentColor]`}></div>
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* Main Chart Section */}
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-12">
                        <div className={`lg:col-span-2 p-8 rounded-sm border ${currentTheme.accent} border-opacity-20 bg-black/40 backdrop-blur-md flex flex-col min-h-[400px]`}>
                            <div className="flex justify-between items-center mb-8">
                                <div className="flex flex-col">
                                    <h3 className="text-xl font-black text-white uppercase tracking-tighter">Points Performance (24h)</h3>
                                    <p className="text-xs text-white/40 uppercase tracking-[0.15em]">Historical farming data</p>
                                </div>
                                <div className="flex gap-2">
                                    {['1D', '1W', '1M'].map(range => (
                                        <button key={range} className={`px-3 py-1 text-[10px] font-black uppercase rounded-sm transition-colors border ${currentTheme.accent} border-opacity-40 hover:bg-white/5 ${currentTheme.text}`}>
                                            {range}
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <div className="flex-1 w-full h-[300px]">
                                <ResponsiveContainer width="100%" height="100%">
                                    <AreaChart data={chartData}>
                                        <defs>
                                            <linearGradient id="colorHash" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="5%" stopColor={currentTheme.colors.primary} stopOpacity={0.4} />
                                                <stop offset="95%" stopColor={currentTheme.colors.primary} stopOpacity={0} />
                                            </linearGradient>
                                        </defs>
                                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                                        <XAxis dataKey="time" stroke="rgba(255,255,255,0.2)" fontSize={10} tickLine={false} axisLine={false} />
                                        <YAxis stroke="rgba(255,255,255,0.2)" fontSize={10} tickLine={false} axisLine={false} />
                                        <Tooltip
                                            contentStyle={{ backgroundColor: '#000', border: `1px solid ${currentTheme.colors.primary}`, borderRadius: '4px' }}
                                            itemStyle={{ color: currentTheme.colors.primary }}
                                            cursor={{ stroke: currentTheme.colors.primary, strokeWidth: 1, strokeDasharray: '4 4' }}
                                        />
                                        <Area
                                            type="monotone"
                                            dataKey="points"
                                            stroke={currentTheme.colors.primary}
                                            strokeWidth={3}
                                            fillOpacity={1}
                                            fill="url(#colorHash)"
                                        />
                                    </AreaChart>
                                </ResponsiveContainer>
                            </div>
                        </div>

                        {/* Side Panel / Recent Payouts */}
                        <div className={`p-0 rounded-sm border ${currentTheme.accent} border-opacity-20 bg-black/40 backdrop-blur-md overflow-hidden flex flex-col`}>
                            <div className="p-6 border-b border-white/5 bg-white/5 flex items-center gap-3">
                                <History className={`w-5 h-5 ${currentTheme.text}`} />
                                <h3 className="text-lg font-black text-white uppercase tracking-tighter">Recent Payouts</h3>
                            </div>
                            <div className="overflow-y-auto flex-1 p-0">
                                <table className="w-full text-left">
                                    <tbody className="divide-y divide-white/5">
                                        {recentPayouts.map((payout, i) => (
                                            <tr key={i} className="hover:bg-white/5 transition-colors group">
                                                <td className="px-6 py-4">
                                                    <div className={`text-sm font-black ${currentTheme.text}`}>{payout.amount}</div>
                                                    <div className="text-[10px] text-white/30 font-mono mt-1">{payout.date}</div>
                                                </td>
                                                <td className="px-6 py-4 text-right">
                                                    <div className="font-mono text-[10px] text-white/50 group-hover:text-white transition-colors cursor-pointer">
                                                        {payout.tx.substring(0, 6)}...{payout.tx.substring(payout.tx.length - 4)}
                                                    </div>
                                                    <div className={`inline-block px-1.5 py-0.5 mt-1 text-[8px] font-black uppercase rounded-sm bg-white/5 ${currentTheme.text} border ${currentTheme.accent} border-opacity-30`}>
                                                        Success
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                            <div className="p-4 border-t border-white/5 bg-black/40 text-center">
                                <button className={`text-[10px] font-black uppercase tracking-widest ${currentTheme.text} hover:text-white transition-colors`}>
                                    View All History
                                </button>
                            </div>
                        </div>
                    </div>

                </div>
            </div>
        </AuthenticatedLayout>
    );
}
