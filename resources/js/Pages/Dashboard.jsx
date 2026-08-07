import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link } from '@inertiajs/react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Activity, Users, Database, Layers, Globe, Zap, Shield, Settings, LogOut, Cpu, HardDrive, Terminal, History, Box } from 'lucide-react';
import { useTheme } from '@/Contexts/ThemeContext';
import StatCard from '@/Components/StatCard';
import { useState } from 'react';

export default function Dashboard({ auth, farmer, stats, chartData, recentPayouts, harvesters, blocks }) {
    const { currentTheme } = useTheme();
    const c = currentTheme.colors;

    return (
        <AuthenticatedLayout header={null}>
            <Head title="Dashboard" />

            <div className={`min-h-screen ${currentTheme.bg} ${currentTheme.font} ${currentTheme.selection}`}>

                {/* Matrix Navbar */}
                <nav className={`border-b ${currentTheme.border800} bg-black/90 backdrop-blur sticky top-0 z-50`}>
                    <div className="max-w-7xl mx-auto px-6 h-16 flex justify-between items-center">
                        <div className="flex items-center gap-4">
                            <Terminal className={`w-6 h-6 ${currentTheme.text}`} />
                            <span className={`text-lg font-bold ${currentTheme.text} tracking-wider`}>
                                VAST<span className="opacity-50">.FARM</span>
                                <span className={`text-xs ml-2 ${currentTheme.textMuted} uppercase`}>[ session_id: {farmer.launcher_id.substring(0, 8)} ]</span>
                            </span>
                        </div>

                        <div className="flex items-center gap-6">
                            <div className={`hidden md:flex text-xs ${currentTheme.textMuted} gap-4 font-mono`}>
                                <span>UPTIME: 99.99%</span>
                                <span>LATENCY: 12ms</span>
                            </div>
                            <div className="flex items-center gap-3">
                                <span className={`${currentTheme.textDim} text-sm hidden sm:inline`}>{farmer.name || 'Unknown Farmer'}</span>
                                <Link href={route('logout')} method="post" as="button" className={`${currentTheme.textDim} ${currentTheme.hoverText500} transition-colors`}>
                                    <LogOut size={18} />
                                </Link>
                            </div>
                        </div>
                    </div>
                </nav>

                <main className="max-w-7xl mx-auto px-6 py-8">

                    {/* System Status Banner */}
                    <div className={`mb-8 border ${currentTheme.border800} ${currentTheme.bg900_10} p-4 rounded flex justify-between items-center`}>
                        <div className="flex gap-4 items-center">
                            <div className={`w-3 h-3 ${currentTheme.dotBg} rounded-full animate-pulse ${currentTheme.dotShadow}`}></div>
                            <span className={`${currentTheme.text} font-bold tracking-widest`}>SYSTEM STATUS: OPTIMAL</span>
                        </div>
                        <div className={`${currentTheme.textMuted} text-xs font-mono`}>
                            LAST_SYNC: {new Date().toLocaleTimeString()}
                        </div>
                    </div>

                    {/* Main Stats Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                        <StatCard label="POINTS" value={stats.current_points} icon={Activity} theme={currentTheme} />
                        <StatCard label="DIFFICULTY" value={stats.difficulty} icon={Settings} theme={currentTheme} />
                        <StatCard label="EST. SIZE" value={stats.est_size} icon={Database} theme={currentTheme} />
                        <StatCard label="TOTAL PAID" value={stats.total_paid} icon={Zap} theme={currentTheme} />
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

                        {/* Main Chart Column */}
                        <div className="lg:col-span-2 space-y-8">
                            {/* Points Chart */}
                            <div className={`border ${currentTheme.border800} bg-black rounded overflow-hidden`}>
                                <div className={`${currentTheme.bg900_20} p-2 border-b ${currentTheme.border800} flex justify-between items-center px-4`}>
                                    <h3 className={`${currentTheme.text} font-bold text-sm`}>&gt;&gt; PERFORMANCE_METRICS</h3>
                                    <div className="flex gap-1">
                                        <div className={`w-2 h-2 rounded-full ${currentTheme.bg900_30}`}></div>
                                        <div className={`w-2 h-2 rounded-full ${currentTheme.bg900_30}`}></div>
                                    </div>
                                </div>
                                <div className="h-[300px] p-4 relative">
                                    {/* Grid Pattern */}
                                    <div className="absolute inset-0 opacity-10 pointer-events-none" style={{ backgroundImage: `linear-gradient(0deg, transparent 24%, ${c.glow} 25%, ${c.glow} 26%, transparent 27%, transparent 74%, ${c.glow} 75%, ${c.glow} 76%, transparent 77%, transparent), linear-gradient(90deg, transparent 24%, ${c.glow} 25%, ${c.glow} 26%, transparent 27%, transparent 74%, ${c.glow} 75%, ${c.glow} 76%, transparent 77%, transparent)`, backgroundSize: '50px 50px' }}></div>

                                    <ResponsiveContainer width="100%" height="100%">
                                        <AreaChart data={chartData}>
                                            <defs>
                                                <linearGradient id="colorPoints" x1="0" y1="0" x2="0" y2="1">
                                                    <stop offset="5%" stopColor={c.primary} stopOpacity={0.4} />
                                                    <stop offset="95%" stopColor={c.primary} stopOpacity={0} />
                                                </linearGradient>
                                            </defs>
                                            <CartesianGrid strokeDasharray="3 3" stroke={c.glow} vertical={false} />
                                            <XAxis dataKey="time" stroke={c.primaryDim} tick={{ fill: c.primaryDim, fontSize: 10, fontFamily: 'monospace' }} tickLine={false} axisLine={false} />
                                            <YAxis stroke={c.primaryDim} tick={{ fill: c.primaryDim, fontSize: 10, fontFamily: 'monospace' }} tickLine={false} axisLine={false} />
                                            <Tooltip
                                                contentStyle={{ backgroundColor: '#000', borderColor: c.primaryDim, borderRadius: '0px' }}
                                                itemStyle={{ color: c.primary, fontFamily: 'monospace' }}
                                                cursor={{ stroke: c.primary, strokeWidth: 1 }}
                                            />
                                            <Area type="step" dataKey="points" stroke={c.primary} strokeWidth={2} fillOpacity={1} fill="url(#colorPoints)" />
                                        </AreaChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>

                            {/* Recent Payouts */}
                            <div className={`border ${currentTheme.border800} bg-black rounded overflow-hidden`}>
                                <div className={`${currentTheme.bg900_20} p-2 border-b ${currentTheme.border800} px-4 flex items-center gap-2`}>
                                    <History size={16} className={currentTheme.text} />
                                    <h3 className={`${currentTheme.text} font-bold text-sm`}>&gt;&gt; RECENT_TRANSACTIONS</h3>
                                </div>
                                <div className="p-0">
                                    <table className="w-full text-left border-collapse">
                                        <thead className={`${currentTheme.tableHeaderBg} text-xs ${currentTheme.tableHeaderText} font-mono`}>
                                            <tr>
                                                <th className={`p-3 border-b ${currentTheme.tableBorder}`}>ID</th>
                                                <th className={`p-3 border-b ${currentTheme.tableBorder}`}>DATE</th>
                                                <th className={`p-3 border-b ${currentTheme.tableBorder}`}>AMOUNT (XCH)</th>
                                                <th className={`p-3 border-b ${currentTheme.tableBorder}`}>TX_HASH</th>
                                            </tr>
                                        </thead>
                                        <tbody className={`text-xs font-mono ${currentTheme.text}`}>
                                            {recentPayouts.length > 0 ? recentPayouts.map((payout) => (
                                                <tr key={payout.id} className={`${currentTheme.tableRowHover} transition-colors border-b ${currentTheme.tableRowBorder} last:border-0 relative group`}>
                                                    <td className="p-3">#{payout.id}</td>
                                                    <td className={`p-3 ${currentTheme.textDim}`}>{payout.date}</td>
                                                    <td className="p-3 font-bold">{payout.amount}</td>
                                                    <td className={`p-3 ${currentTheme.textDim} truncate max-w-[100px] cursor-help`} title={payout.tx}>
                                                        {payout.tx.substring(0, 10)}...
                                                    </td>
                                                </tr>
                                            )) : (
                                                <tr>
                                                    <td colSpan="4" className={`p-4 text-center ${currentTheme.textMuted} italic`}>NO_DATA_FOUND</td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>

                        {/* Side Column */}
                        <div className="space-y-8">
                            {/* Harvester Health */}
                            <div className={`border ${currentTheme.border800} bg-black rounded overflow-hidden`}>
                                <div className={`${currentTheme.bg900_20} p-2 border-b ${currentTheme.border800} px-4 flex items-center gap-2`}>
                                    <HardDrive size={16} className={currentTheme.text} />
                                    <h3 className={`${currentTheme.text} font-bold text-sm`}>&gt;&gt; ACTIVE_NODES</h3>
                                </div>
                                <div className="p-4 space-y-4">
                                    {harvesters.map((h, i) => (
                                        <div key={i} className={`flex items-center justify-between border-b ${currentTheme.borderMuted} pb-2 last:border-0 last:pb-0`}>
                                            <div className="flex items-center gap-3">
                                                <div className={`w-2 h-2 rounded-full ${h.status === 'online' ? `${currentTheme.dotBg} animate-pulse` : 'bg-red-500'}`}></div>
                                                <div>
                                                    <div className={`${currentTheme.text} text-xs font-bold`}>{h.id}</div>
                                                    <div className={`${currentTheme.textMuted} text-[10px]`}>{h.host}</div>
                                                </div>
                                            </div>
                                            <div className="text-right">
                                                <div className={`${currentTheme.textBright} text-xs`}>{h.size}</div>
                                                <div className={`${currentTheme.textDim} text-[10px]`}>{h.plots} PLOTS</div>
                                            </div>
                                        </div>
                                    ))}
                                    {harvesters.length === 0 && (
                                        <div className={`${currentTheme.textMuted} text-xs italic text-center`}>NO_NODES_DETECTED</div>
                                    )}
                                </div>
                            </div>

                            {/* Recent Blocks */}
                            <div className={`border ${currentTheme.border800} bg-black rounded overflow-hidden`}>
                                <div className={`${currentTheme.bg900_20} p-2 border-b ${currentTheme.border800} px-4 flex items-center gap-2`}>
                                    <Box size={16} className={currentTheme.text} />
                                    <h3 className={`${currentTheme.text} font-bold text-sm`}>&gt;&gt; BLOCK_DISCOVERY_LOG</h3>
                                </div>
                                <div className="p-0">
                                    <table className="w-full text-left border-collapse">
                                        <thead className={`${currentTheme.tableHeaderBg} text-xs ${currentTheme.tableHeaderText} font-mono`}>
                                            <tr>
                                                <th className={`p-3 border-b ${currentTheme.tableBorder}`}>HT/TIME</th>
                                                <th className={`p-3 border-b ${currentTheme.tableBorder} text-right`}>REWARD</th>
                                            </tr>
                                        </thead>
                                        <tbody className={`text-xs font-mono ${currentTheme.text}`}>
                                            {blocks.length > 0 ? blocks.map((block, i) => (
                                                <tr key={i} className={`${currentTheme.tableRowHover} transition-colors border-b ${currentTheme.tableRowBorder} last:border-0`}>
                                                    <td className="p-3">
                                                        <div className={`font-bold ${currentTheme.textBright}`}>{block.height}</div>
                                                        <div className={`text-[10px] ${currentTheme.textMuted}`}>{block.time}</div>
                                                    </td>
                                                    <td className="p-3 text-right">
                                                        <div className="text-yellow-500">{block.reward}</div>
                                                        <div className={`text-[10px] ${block.finder === 'You' ? `${currentTheme.textSubtle} font-bold` : currentTheme.textMuted}`}>
                                                            {block.finder === 'You' ? '>> YOU' : 'POOL'}
                                                        </div>
                                                    </td>
                                                </tr>
                                            )) : (
                                                <tr>
                                                    <td colSpan="2" className={`p-4 text-center ${currentTheme.textMuted} italic`}>LOG_EMPTY</td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    </div>
                </main>
            </div>
        </AuthenticatedLayout>
    );
}
