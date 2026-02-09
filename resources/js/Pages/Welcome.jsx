import { Link, Head } from '@inertiajs/react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Layers, Zap, Trees, Box, Activity, Cpu } from 'lucide-react';
import { useTheme } from '@/Contexts/ThemeContext';

export default function Landing({ auth, blockchainState }) {
    const { theme, setTheme, currentTheme } = useTheme();

    // Calculate display values
    const netspaceIdx = blockchainState?.space ? (blockchainState.space / 1024 / 1024 / 1024 / 1024 / 1024).toFixed(3) : '32.5 ';
    const netspaceUnit = 'PiB';
    const peakHeight = blockchainState?.peak?.height ? blockchainState.peak.height.toLocaleString() : 'N/A';
    const difficulty = blockchainState?.difficulty ? blockchainState.difficulty : 1;

    // Mock Data for Charts
    const data = [
        { name: '00:00', hashrate: 4000 },
        { name: '04:00', hashrate: 3000 },
        { name: '08:00', hashrate: 2000 },
        { name: '12:00', hashrate: 2780 },
        { name: '16:00', hashrate: 1890 },
        { name: '20:00', hashrate: 2390 },
        { name: '23:59', hashrate: 3490 },
    ];

    const Icon = currentTheme.icon;

    return (
        <div className={`min-h-screen transition-colors duration-500 ${currentTheme.bg} selection:bg-red-500 selection:text-white`}>
            <Head title="Vast Pool" />

            {/* Navbar */}
            <nav className={`p-6 flex justify-between items-center border-b ${currentTheme.accent} border-opacity-30`}>
                <div className="flex items-center gap-3">
                    <Icon className={`w-8 h-8 ${currentTheme.text}`} />
                    <span className={`text-2xl font-bold tracking-widest ${currentTheme.text}`}>VAST<span className="opacity-50">POOL</span></span>
                </div>

                <div className="flex gap-4">
                    {['neon', 'forest', 'matrix'].map(t => (
                        <button
                            key={t}
                            onClick={() => setTheme(t)}
                            className={`px-3 py-1 rounded border uppercase text-xs font-bold transition-all
                                ${theme === t ? `${currentTheme.text} border-current shadow-[0_0_10px_currentColor]` : 'text-gray-500 border-gray-700 hover:text-white'}
                            `}
                        >
                            {t}
                        </button>
                    ))}
                </div>

                <div className="flex gap-4">
                    {auth.user ? (
                        <Link href={route('dashboard')} className={`px-4 py-2 ${currentTheme.cardBg} ${currentTheme.text} border ${currentTheme.accent} rounded hover:bg-opacity-80`}>
                            Dashboard
                        </Link>
                    ) : (
                        <>
                            <Link href={route('login')} className={`px-4 py-2 ${currentTheme.textDim} hover:${currentTheme.text}`}>Log in</Link>
                            <Link href={route('register')} className={`px-4 py-2 ${currentTheme.cardBg} ${currentTheme.text} border ${currentTheme.accent} rounded hover:shadow-lg transition-all`}>
                                Join Pool
                            </Link>
                        </>
                    )}
                </div>
            </nav>

            {/* Hero Section */}
            <main className="max-w-7xl mx-auto px-6 py-12">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">

                    {/* Text Content */}
                    <div className="space-y-8">
                        <h1 className={`text-6xl font-black ${currentTheme.text} leading-tight`}>
                            {currentTheme.title} <br />
                            <span className="text-white opacity-90">FARMING POOL</span>
                        </h1>
                        <p className={`text-xl ${currentTheme.textDim} max-w-lg`}>
                            Join the most advanced, high-performance Chia farming pool. Real-time analytics, 3D visualization, and instant payouts.
                        </p>

                        <div className="grid grid-cols-2 gap-6">
                            <div className={`p-4 rounded border ${currentTheme.accent} border-opacity-30 ${currentTheme.cardBg}`}>
                                <div className={`text-sm ${currentTheme.textDim}`}>NETSPACE</div>
                                <div className={`text-2xl font-mono font-bold ${currentTheme.text}`}>{netspaceIdx} {netspaceUnit}</div>
                            </div>
                            <div className={`p-4 rounded border ${currentTheme.accent} border-opacity-30 ${currentTheme.cardBg}`}>
                                <div className={`text-sm ${currentTheme.textDim}`}>HEIGHT</div>
                                <div className={`text-2xl font-mono font-bold ${currentTheme.text}`}>{peakHeight}</div>
                            </div>
                            <div className={`p-4 rounded border ${currentTheme.accent} border-opacity-30 ${currentTheme.cardBg}`}>
                                <div className={`text-sm ${currentTheme.textDim}`}>DIFFICULTY</div>
                                <div className={`text-2xl font-mono font-bold ${currentTheme.text}`}>{difficulty}</div>
                            </div>
                            <div className={`p-4 rounded border ${currentTheme.accent} border-opacity-30 ${currentTheme.cardBg}`}>
                                <div className={`text-sm ${currentTheme.textDim}`}>POOL FEE</div>
                                <div className={`text-2xl font-mono font-bold ${currentTheme.text}`}>1%</div>
                            </div>
                        </div>

                        <button className="px-8 py-4 text-xl font-bold bg-white text-black rounded hover:scale-105 transition-transform shadow-[0_0_20px_rgba(255,255,255,0.3)]">
                            START FARMING
                        </button>
                    </div>

                    {/* 3D/Chart Viz */}
                    <div className={`relative h-[500px] rounded-xl border ${currentTheme.accent} bg-black/50 backdrop-blur-sm overflow-hidden p-6`}>
                        <div className="absolute top-4 right-4 flex gap-2">
                            <div className="w-3 h-3 rounded-full bg-red-500 animate-pulse"></div>
                            <div className={`text-xs ${currentTheme.text}`}>LIVE FEED</div>
                        </div>

                        {/* Chart */}
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={data}>
                                <defs>
                                    <linearGradient id="colorHash" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor={currentTheme.chartColor} stopOpacity={0.8} />
                                        <stop offset="95%" stopColor={currentTheme.chartColor} stopOpacity={0} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" stroke="#333" vertical={false} />
                                <XAxis dataKey="name" stroke="#666" />
                                <YAxis stroke="#666" />
                                <Tooltip
                                    contentStyle={{ backgroundColor: '#000', border: `1px solid ${currentTheme.chartColor}` }}
                                    itemStyle={{ color: currentTheme.chartColor }}
                                />
                                <Area
                                    type="monotone"
                                    dataKey="hashrate"
                                    stroke={currentTheme.chartColor}
                                    fillOpacity={1}
                                    fill="url(#colorHash)"
                                />
                            </AreaChart>
                        </ResponsiveContainer>

                        {/* Floating 3D Elements (Simulated with CSS) */}
                        <div className="absolute bottom-10 left-10 pointer-events-none">
                            <div className={`w-16 h-16 border-2 ${currentTheme.accent} opacity-50 animate-bounce flex items-center justify-center`}>
                                <Box className={currentTheme.text} />
                            </div>
                        </div>
                    </div>

                </div>

                {/* Features */}
                <div className="mt-24 grid grid-cols-1 md:grid-cols-3 gap-8">
                    {[
                        { title: 'INSTANT PAYOUTS', icon: Zap, desc: 'Get paid immediately when you hit the threshold.' },
                        { title: 'REAL-TIME STATS', icon: Activity, desc: 'Watch your farm performance with zero latency.' },
                        { title: 'SECURE INFRASTRUCTURE', icon: Layers, desc: 'Enterprise-grade security protecting your rewards.' },
                    ].map((feature, i) => (
                        <div key={i} className={`p-6 border ${currentTheme.accent} border-opacity-20 rounded hover:border-opacity-100 transition-colors group`}>
                            <feature.icon className={`w-12 h-12 ${currentTheme.text} mb-4 group-hover:scale-110 transition-transform`} />
                            <h3 className={`text-xl font-bold ${currentTheme.text} mb-2`}>{feature.title}</h3>
                            <p className={`${currentTheme.textDim}`}>{feature.desc}</p>
                        </div>
                    ))}
                </div>
            </main>
        </div>
    );
}
