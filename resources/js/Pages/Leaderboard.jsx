import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, router } from '@inertiajs/react';
import { Trophy, ChevronLeft, ChevronRight, Crown, Award, Medal } from 'lucide-react';
import { useTheme } from '@/Contexts/ThemeContext';
import { usePoolStats } from '@/hooks/usePoolStats';
import { useWsGlow } from '@/hooks/useWsGlow';
import PixelAvatar from '@/Components/PixelAvatar';

function RankBadge({ rank, theme }) {
    if (rank === 1) return <Crown className="w-5 h-5" style={{ color: '#FFD700', filter: 'drop-shadow(0 0 4px rgba(255,215,0,0.6))' }} />;
    if (rank === 2) return <Award className="w-5 h-5" style={{ color: '#C0C0C0', filter: 'drop-shadow(0 0 4px rgba(192,192,192,0.5))' }} />;
    if (rank === 3) return <Medal className="w-5 h-5" style={{ color: '#CD7F32', filter: 'drop-shadow(0 0 4px rgba(205,127,50,0.5))' }} />;
    return <span className={`${theme.textDim} font-mono text-sm`}>{rank}</span>;
}

function rankColor(rank) {
    if (rank === 1) return '#FFD700';
    if (rank === 2) return '#C0C0C0';
    if (rank === 3) return '#CD7F32';
    return undefined;
}

function Pagination({ currentPage, lastPage, theme }) {
    return (
        <div className="flex items-center justify-between">
            <span className={`${theme.textMuted} text-xs font-mono`}>
                PAGE {currentPage} OF {lastPage}
            </span>

            <div className="flex items-center gap-2">
                <button
                    onClick={() => currentPage > 1 && router.get(route('leaderboard', { page: currentPage - 1 }))}
                    disabled={currentPage <= 1}
                    className={`flex items-center gap-1 px-3 py-1.5 border rounded text-xs font-mono transition-colors
                        ${currentPage <= 1
                            ? `${theme.disabledBorder} ${theme.disabledText} cursor-not-allowed`
                            : `${theme.border800} ${theme.text} ${theme.bgHover} ${theme.textHover}`
                        }`}
                >
                    <ChevronLeft size={14} />
                    PREV
                </button>

                {Array.from({ length: lastPage }, (_, i) => i + 1).map(page => (
                    <button
                        key={page}
                        onClick={() => router.get(route('leaderboard', { page }))}
                        className={`px-3 py-1.5 border rounded text-xs font-mono font-bold transition-all
                            ${page === currentPage
                                ? `${theme.activeBorder} ${theme.activeText} ${theme.activeBg} ${theme.activeShadow}`
                                : `${theme.inactiveBorder} ${theme.inactiveText} ${theme.hoverBorder} ${theme.hoverText500}`
                            }`}
                    >
                        {page}
                    </button>
                ))}

                <button
                    onClick={() => currentPage < lastPage && router.get(route('leaderboard', { page: currentPage + 1 }))}
                    disabled={currentPage >= lastPage}
                    className={`flex items-center gap-1 px-3 py-1.5 border rounded text-xs font-mono transition-colors
                        ${currentPage >= lastPage
                            ? `${theme.disabledBorder} ${theme.disabledText} cursor-not-allowed`
                            : `${theme.border800} ${theme.text} ${theme.bgHover} ${theme.textHover}`
                        }`}
                >
                    NEXT
                    <ChevronRight size={14} />
                </button>
            </div>
        </div>
    );
}

export default function Leaderboard({ auth, farmers }) {
    const { currentTheme } = useTheme();
    const { data: initialData, current_page, last_page, links } = farmers;

    // Live leaderboard updates (only apply on page 1)
    const { leaderboard: liveRankings } = usePoolStats({ rankings: initialData });
    const data = (current_page === 1 && liveRankings?.length > 0) ? liveRankings : initialData;

    // Glow the entry count when rankings update via WebSocket
    const glowEntries = useWsGlow(data?.length, { color: 'cyan' });

    return (
        <AuthenticatedLayout header={null}>
            <Head title="Leaderboard" />

            <div className={`min-h-screen ${currentTheme.bg} ${currentTheme.font} ${currentTheme.selection}`}>
                <main className="max-w-7xl mx-auto px-6 py-8">

                    {/* Title Area */}
                    <div className="mb-8">
                        <div className="flex items-center gap-3 mb-2">
                            <div className={`w-3 h-3 ${currentTheme.dotBg} rounded-full animate-pulse ${currentTheme.dotShadow}`}></div>
                            <h1 className={`${currentTheme.text} font-bold text-xl tracking-widest font-mono`}>
                                &gt;&gt; LEADERBOARD
                            </h1>
                        </div>
                        <p className={`${currentTheme.textMuted} text-xs font-mono tracking-wider ml-6`}>
                            TOP 100 FARMERS BY ESTIMATED FARM SIZE // PAGE {current_page} OF {last_page}
                        </p>
                    </div>

                    {/* Top Pagination */}
                    {last_page > 1 && (
                        <div className="mb-4">
                            <Pagination currentPage={current_page} lastPage={last_page} theme={currentTheme} />
                        </div>
                    )}

                    {/* Leaderboard Table */}
                    <div className={`${currentTheme.border800} border bg-black rounded overflow-hidden`}>
                        <div className={`${currentTheme.bg900_20} p-2 border-b ${currentTheme.border800} px-4 flex items-center justify-between`}>
                            <div className="flex items-center gap-2">
                                <Trophy size={16} className={currentTheme.text} />
                                <h3 className={`${currentTheme.text} font-bold text-sm font-mono`}>&gt;&gt; FARMER_RANKINGS</h3>
                            </div>
                            <span className={`${currentTheme.textMuted} text-xs font-mono ${glowEntries}`}>
                                {data.length} ENTRIES
                            </span>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead className={`${currentTheme.tableHeaderBg} text-xs ${currentTheme.tableHeaderText} font-mono`}>
                                    <tr>
                                        <th className={`p-3 border-b ${currentTheme.tableBorder} w-16 text-center`}>RANK</th>
                                        <th className={`p-3 border-b ${currentTheme.tableBorder} w-16`}></th>
                                        <th className={`p-3 border-b ${currentTheme.tableBorder}`}>FARMER_ID</th>
                                        <th className={`p-3 border-b ${currentTheme.tableBorder} text-right`}>POINTS</th>
                                        <th className={`p-3 border-b ${currentTheme.tableBorder} text-right`}>EST_SIZE</th>
                                    </tr>
                                </thead>
                                <tbody className={`text-xs font-mono ${currentTheme.text}`}>
                                    {data.length > 0 ? data.map((farmer) => (
                                        <tr
                                            key={farmer.launcher_id}
                                            className={`${currentTheme.tableRowHover} transition-colors border-b ${currentTheme.tableRowBorder} last:border-0 group`}
                                        >
                                            {/* Rank */}
                                            <td className="p-3 text-center">
                                                <div className="flex items-center justify-center">
                                                    <RankBadge rank={farmer.rank} theme={currentTheme} />
                                                </div>
                                            </td>

                                            {/* Avatar */}
                                            <td className="p-3">
                                                {farmer.has_custom_picture ? (
                                                    <img
                                                        src={farmer.profile_picture_url}
                                                        alt=""
                                                        className={`w-10 h-10 rounded-full border ${currentTheme.border800} object-cover`}
                                                    />
                                                ) : (
                                                    <div className={`w-10 h-10 rounded-full overflow-hidden border ${currentTheme.border800}`}>
                                                        <PixelAvatar farmerId={farmer.launcher_id} size={40} />
                                                    </div>
                                                )}
                                            </td>

                                            {/* Farmer ID */}
                                            <td className="p-3">
                                                <Link
                                                    href={route('farmer.profile', farmer.launcher_id)}
                                                    className={`font-bold group-${currentTheme.textHover} transition-colors hover:underline underline-offset-2 ${currentTheme.textBright}`}
                                                    style={rankColor(farmer.rank) ? { color: rankColor(farmer.rank) } : undefined}
                                                    title={farmer.launcher_id}
                                                >
                                                    <span className="md:hidden">{farmer.launcher_id.substring(0, 12)}...</span>
                                                    <span className="hidden md:inline lg:hidden">{farmer.launcher_id.substring(0, 36)}...</span>
                                                    <span className="hidden lg:inline">{farmer.launcher_id}</span>
                                                </Link>
                                            </td>

                                            {/* Points */}
                                            <td className="p-3 text-right">
                                                <span className={`font-bold ${currentTheme.textBright}`}>
                                                    {Number(farmer.points).toLocaleString()}
                                                </span>
                                            </td>

                                            {/* Est Size */}
                                            <td className="p-3 text-right">
                                                <span className={currentTheme.textSubtle}>
                                                    {farmer.est_size_tib} TiB
                                                </span>
                                            </td>
                                        </tr>
                                    )) : (
                                        <tr>
                                            <td colSpan="5" className={`p-8 text-center ${currentTheme.textMuted} italic font-mono`}>
                                                NO_FARMERS_FOUND // AWAITING_DATA_FEED
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* Bottom Pagination */}
                    {last_page > 1 && (
                        <div className="mt-6">
                            <Pagination currentPage={current_page} lastPage={last_page} theme={currentTheme} />
                        </div>
                    )}

                </main>
            </div>
        </AuthenticatedLayout>
    );
}
