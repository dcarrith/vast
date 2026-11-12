import { Head, Link } from '@inertiajs/react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ComposedChart, Legend } from 'recharts';
import { Activity, Users, Database, Layers, Globe, Zap, Shield, ChevronRight, Box } from 'lucide-react';
import { useTheme } from '@/Contexts/ThemeContext';
import { usePoolStats } from '@/hooks/usePoolStats';
import { useWsGlow } from '@/hooks/useWsGlow';
import StatCard from '@/Components/StatCard';
import Footer from '@/Components/Footer';
import PixelAvatar from '@/Components/PixelAvatar';

export default function Welcome({ auth, laravelVersion, phpVersion, globalStats, chartData, recentBlocks: initialBlocks }) {
    const { currentTheme } = useTheme();
    const c = currentTheme.colors;

    // Live WebSocket updates merged with initial props
    const { poolStats, recentBlocks } = usePoolStats({ globalStats, recentBlocks: initialBlocks });
    const liveStats = poolStats || globalStats;

    // WebSocket glow debug — each stat gets a different color
    const glowNetspace = useWsGlow(liveStats?.network_space, { color: 'cyan' });
    const glowPoolSpace = useWsGlow(liveStats?.pool_space, { color: 'green' });
    const glowFarmers = useWsGlow(liveStats?.farmers_online, { color: 'amber' });
    const glowLastBlock = useWsGlow(liveStats?.time_since_block, { color: 'magenta' });

    const netspaceIdx = liveStats?.network_space || '32.5 EiB';
    const netspaceUnit = '';
    const peakHeight = '1,234,567';
    const difficulty = '4,000';

    const Icon = currentTheme.icon;

    const CustomTooltip = ({ active, payload, label }) => {
        if (active && payload && payload.length) {
            return (
                <div className={`bg-black/90 border ${currentTheme.border500} p-2 font-mono text-xs`} style={{ boxShadow: `0 0 10px ${c.glow}` }}>
                    <p className={`${currentTheme.text} font-bold mb-1`}>{label}</p>
                    {payload.map((entry, index) => (
                        <p key={index} style={{ color: entry.color }}>
                            {entry.name}: {entry.value} {entry.unit}
                        </p>
                    ))}
                </div>
            );
        }
        return null;
    };

    return (
        <div className={`min-h-screen ${currentTheme.bg} ${currentTheme.font} ${currentTheme.selection}`}>
            <Head title="Vast.Farm" />

            {/* Navbar */}
            <nav className={`p-6 flex justify-between items-center border-b ${currentTheme.accent} border-opacity-30 bg-black/50 backdrop-blur-md sticky top-0 z-50`}>
                <div className="flex items-center gap-3">
                    <Icon className={`w-6 h-6 ${currentTheme.text} animate-pulse`} />
                    <span className={`text-xl font-bold tracking-widest ${currentTheme.text}`}>
                        VAST<span className="opacity-50">.FARM</span>
                        <span className={`text-xs ml-2 opacity-50 border ${currentTheme.border800} px-1 rounded`}>SYS.ONLINE</span>
                    </span>
                </div>

                <div className="flex gap-4 items-center">
                    <div className={`hidden md:flex text-xs ${currentTheme.textMuted} gap-4 font-mono`}>
                        <span>CPU: 12%</span>
                        <span>MEM: 44%</span>
                        <span>NET: ACTIVE</span>
                    </div>
                    {auth.user ? (
                        <Link href={route('dashboard')} className={`px-4 py-2 ${currentTheme.cardBg} ${currentTheme.text} text-sm uppercase tracking-wider ${currentTheme.bgHover} transition-colors`}>
                            Dashboard
                        </Link>
                    ) : (
                        <Link href="/dev/login" className={`px-4 py-2 ${currentTheme.textDim} ${currentTheme.textHover} text-sm uppercase tracking-wider`}>
                            [ Dev_Login ]
                        </Link>
                    )}
                </div>
            </nav>

            {/* Hero Section */}
            <main className="max-w-7xl mx-auto px-6 py-12">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-12 items-start mb-16">

                    {/* Text Content */}
                    <div className="col-span-1 space-y-8 mt-12">
                        <div>
                            <div className={`inline-block px-2 py-1 mb-4 text-xs font-bold border ${currentTheme.border800} ${currentTheme.textMuted} ${currentTheme.bg900_10} rounded`}>
                                SYSTEM_READY_V2.0 // CHIA_3.0_POS2
                            </div>
                            <h1 className={`text-5xl md:text-7xl font-black ${currentTheme.text} leading-none tracking-tighter mb-4`}>
                                VAST <br />
                                <span className="opacity-50">.FARM</span>
                            </h1>
                            <p className={`text-xl ${currentTheme.textDim} max-w-lg font-mono leading-relaxed`}>
                                &gt; Initializing connection...<br />
                                &gt; High-performance Chia farming protocol loaded.<br />
                                &gt; Chia 3.0 PoS2 (CHIP-0048) &amp; Pooling v2 active.<br />
                                &gt; Join the network now.
                            </p>
                        </div>

                        <div className="flex gap-4">
                            <Link
                                href={route('docs', { tab: 'setup' })}
                                className={`px-8 py-4 text-lg font-bold ${currentTheme.bg} ${currentTheme.text} border ${currentTheme.accent} ${currentTheme.bgHover} transition-all uppercase tracking-widest inline-block text-center whitespace-nowrap`}
                            >
                                <span className="hidden md:inline">COMMAND: </span>JOIN
                            </Link>
                            <Link
                                href={route('docs')}
                                className={`px-8 py-4 text-lg font-bold border border-transparent ${currentTheme.textDim} ${currentTheme.textHover} uppercase tracking-widest inline-block text-center`}
                            >
                                DOCS
                            </Link>
                        </div>
                    </div>

                    {/* Terminal Viz */}
                    <div className={`col-span-2 relative h-[500px] rounded-lg border-2 ${currentTheme.accent} bg-black overflow-hidden flex flex-col`}>
                        <div className={`${currentTheme.bg900_20} border-b ${currentTheme.border800} p-2 flex justify-between items-center`}>
                            <div className="flex gap-2">
                                <div className="w-3 h-3 rounded-full bg-red-500/50"></div>
                                <div className="w-3 h-3 rounded-full bg-yellow-500/50"></div>
                                <div className={`w-3 h-3 rounded-full ${currentTheme.dotBg} opacity-50`}></div>
                            </div>
                            <div className={`text-xs ${currentTheme.textDim} font-mono`}>root@vast-farm:~/metrics/netspace</div>
                        </div>

                        <div className="p-4 flex-1 relative bg-black opacity-90">
                            <div className={`absolute top-4 right-4 text-xs ${currentTheme.text} animate-pulse`}>
                                ● LIVE DATA STREAM
                            </div>
                            <ResponsiveContainer width="100%" height="100%">
                                <ComposedChart data={chartData}>
                                    <defs>
                                        <linearGradient id="colorNetspace" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor={c.primary} stopOpacity={0.2} />
                                            <stop offset="95%" stopColor={c.primary} stopOpacity={0} />
                                        </linearGradient>
                                        <linearGradient id="colorPool" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor={c.primary} stopOpacity={0.4} />
                                            <stop offset="95%" stopColor={c.primary} stopOpacity={0} />
                                        </linearGradient>
                                        <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
                                            <path d="M 20 0 L 0 0 0 20" fill="none" stroke={`${c.primary}1A`} strokeWidth="1" />
                                        </pattern>
                                    </defs>
                                    <rect width="100%" height="100%" fill="url(#grid)" />
                                    <CartesianGrid strokeDasharray="3 3" stroke={`${c.primary}1A`} vertical={false} />
                                    <XAxis dataKey="date" stroke={c.primaryDim} tick={{ fill: c.primaryDim, fontSize: 10, fontFamily: 'monospace' }} tickLine={false} axisLine={false} />
                                    <YAxis yAxisId="left" stroke={c.primary} tick={{ fill: c.primary, fontSize: 10, fontFamily: 'monospace' }} tickLine={false} axisLine={false} unit=" EiB" />
                                    <YAxis yAxisId="right" orientation="right" stroke={c.primary} tick={{ fill: c.primary, fontSize: 10, fontFamily: 'monospace' }} tickLine={false} axisLine={false} unit=" PiB" />
                                    <Tooltip content={<CustomTooltip />} />
                                    <Legend wrapperStyle={{ fontFamily: 'monospace', paddingTop: '10px' }} />
                                    <Area yAxisId="left" type="monotone" dataKey="netspace" name="Network (EiB)" stroke={c.primary} fill="url(#colorNetspace)" strokeWidth={2} />
                                    <Area yAxisId="right" type="step" dataKey="poolspace" name="Pool (PiB)" stroke={c.primary} fill="url(#colorPool)" strokeWidth={2} />
                                </ComposedChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                </div>

                {/* Global Stats Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 w-full max-w-7xl mb-12 relative z-10">
                    <StatCard label="Network Space" value={liveStats?.network_space} icon={Globe} theme={currentTheme} glowClass={glowNetspace} />
                    <StatCard label="Pool Space" value={liveStats?.pool_space} icon={Database} theme={currentTheme} glowClass={glowPoolSpace} />
                    <StatCard label="Farmers Online" value={liveStats?.farmers_online} icon={Users} theme={currentTheme} glowClass={glowFarmers} />
                    <StatCard label="Last Block" value={liveStats?.time_since_block} icon={Layers} theme={currentTheme} glowClass={glowLastBlock} />
                </div>

                {/* Blockchain Analytics & Block History */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-24">
                    <div className="space-y-8">
                        {/* Difficulty Chart */}
                        <div className={`rounded-lg border ${currentTheme.border800} ${currentTheme.cardBg} p-1`}>
                            <div className={`${currentTheme.bg900_10} p-2 border-b ${currentTheme.border800} mb-2 flex justify-between items-center`}>
                                <h3 className={`text-sm font-bold ${currentTheme.text} font-mono pl-2`}>./blockchain/difficulty.log</h3>
                            </div>
                            <div className="h-[200px] w-full p-2">
                                <ResponsiveContainer width="100%" height="100%">
                                    <AreaChart data={chartData}>
                                        <CartesianGrid strokeDasharray="3 3" stroke={`${c.primary}1A`} vertical={false} />
                                        <XAxis dataKey="date" hide />
                                        <YAxis stroke={c.primaryDim} tick={{ fill: c.primaryDim, fontSize: 10, fontFamily: 'monospace' }} tickLine={false} axisLine={false} />
                                        <Tooltip content={<CustomTooltip />} />
                                        <Area type="monotone" dataKey="difficulty" name="Difficulty" stroke="#f59e0b" fill="#f59e0b" fillOpacity={0.1} strokeWidth={2} />
                                    </AreaChart>
                                </ResponsiveContainer>
                            </div>
                        </div>

                        {/* ETW Chart */}
                        <div className={`rounded-lg border ${currentTheme.border800} ${currentTheme.cardBg} p-1`}>
                            <div className={`${currentTheme.bg900_10} p-2 border-b ${currentTheme.border800} mb-2 flex justify-between items-center`}>
                                <h3 className={`text-sm font-bold ${currentTheme.text} font-mono pl-2`}>./pool/etw_estimate.log</h3>
                            </div>
                            <div className="h-[200px] w-full p-2">
                                <ResponsiveContainer width="100%" height="100%">
                                    <AreaChart data={chartData}>
                                        <CartesianGrid strokeDasharray="3 3" stroke={`${c.primary}1A`} vertical={false} />
                                        <XAxis dataKey="date" hide />
                                        <YAxis stroke={c.primaryDim} tick={{ fill: c.primaryDim, fontSize: 10, fontFamily: 'monospace' }} tickLine={false} axisLine={false} unit="d" />
                                        <Tooltip content={<CustomTooltip />} />
                                        <Area type="step" dataKey="etw" name="Est. Time to Win" stroke="#ec4899" fill="#ec4899" fillOpacity={0.1} strokeWidth={2} />
                                    </AreaChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                    </div>

                    {/* Recent Blocks List */}
                    <div className={`rounded-lg border ${currentTheme.border800} ${currentTheme.cardBg} flex flex-col`}>
                        <div className={`${currentTheme.bg900_10} p-4 border-b ${currentTheme.border800} flex justify-between items-center`}>
                            <h3 className={`text-lg font-bold ${currentTheme.text} font-mono`}>$ tail -n 20 blocks.log</h3>
                            <div className={`text-xs ${currentTheme.text600} animate-pulse font-mono`}>SYNCED</div>
                        </div>
                        <div className="p-4 overflow-x-auto flex-1 h-[450px]">
                            <table className="w-full text-left font-mono text-sm">
                                <thead>
                                    <tr className={`border-b ${currentTheme.borderMuted} ${currentTheme.text600}`}>
                                        <th className="pb-2 pl-2">HEIGHT</th>
                                        <th className="pb-2">TIMESTAMP</th>
                                        <th className="pb-2">FARMER</th>
                                        <th className="pb-2">LUCK</th>
                                        <th className="pb-2 pr-2 text-right">REWARD</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {recentBlocks.map((block, i) => (
                                        <tr key={i} className={`group ${currentTheme.tableRowHover} transition-colors border-b ${currentTheme.borderMuted} last:border-0 text-xs md:text-sm`}>
                                            <td className={`py-2 pl-2 ${currentTheme.textBright} font-bold`}>{block.height}</td>
                                            <td className={`py-2 ${currentTheme.textMuted} whitespace-nowrap`}>
                                                <span className="md:hidden">{new Date(block.timestamp).toLocaleDateString()}</span>
                                                <span className="hidden md:inline">{new Date(block.timestamp).toLocaleString()}</span>
                                            </td>
                                            <td className="py-2 text-white/70 max-w-[100px] md:max-w-[200px] lg:max-w-none flex items-center gap-2" title={block.farmer}>
                                                {block.farmer !== 'Unknown' && (
                                                    <div className={`w-6 h-6 rounded-full overflow-hidden border ${currentTheme.border800} shrink-0`}>
                                                        <PixelAvatar farmerId={block.farmer} size={24} />
                                                    </div>
                                                )}
                                                <span className="truncate">{block.farmer !== 'Unknown' ? `${block.farmer.slice(0, 10)}...${block.farmer.slice(-8)}` : 'Unknown'}</span>
                                            </td>
                                            <td className={`py-2 font-bold ${block.luck_class}`}>{block.luck}%</td>
                                            <td className={`py-2 pr-2 text-right ${currentTheme.text300}`}>{block.reward}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>

                </div>

                {/* Features */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                    {[
                        { title: 'DAILY_PAYOUTS', icon: Zap, desc: 'Payouts occur every 24h, regardless of size of payout. This is to keep the fees incurred by the pool to a minimum with the use of \'secure the bag\' payout mechanisms.' },
                        { title: 'REAL_TIME_STATS', icon: Activity, desc: 'Monitoring farm performance metrics.' },
                        { title: 'SECURE_INFRA', icon: Layers, desc: 'Enterprise-grade security protocols engaged.' },
                    ].map((feature, i) => (
                        <div key={i} className={`p-6 border ${currentTheme.border900} bg-black ${currentTheme.hoverBorder} transition-colors group cursor-copy`}>
                            <feature.icon className={`w-8 h-8 ${currentTheme.text} mb-4`} />
                            <h3 className={`text-lg font-bold ${currentTheme.text} mb-2 font-mono`}>{`>> ${feature.title}`}</h3>
                            <p className={`${currentTheme.textDim} text-sm font-mono`}>{feature.desc}</p>
                        </div>
                    ))}
                </div>

            </main>

            <Footer />
        </div>
    );
}
