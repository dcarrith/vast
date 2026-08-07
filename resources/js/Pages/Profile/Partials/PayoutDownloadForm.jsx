import { usePage } from '@inertiajs/react';
import { useTheme } from '@/Contexts/ThemeContext';

export default function PayoutDownloadForm({ className = '' }) {
    const { payoutMonths } = usePage().props;
    const { currentTheme } = useTheme();

    return (
        <section className={className}>
            <header className={`border-b ${currentTheme.border800} pb-4 mb-6`}>
                <div className="flex items-center justify-between mb-2">
                    <span className={`text-xs ${currentTheme.textMuted} tracking-tighter`}>TAX_MODULE: v1.0.0</span>
                    <div className="flex gap-1">
                        <div className={`w-2 h-2 ${currentTheme.dotBg} animate-pulse`}></div>
                        <span className={`text-[10px] ${currentTheme.text}`}>ONLINE</span>
                    </div>
                </div>
                <h2 className={`text-xl font-bold tracking-[0.2em] ${currentTheme.text} uppercase terminal-glow`}>
                    &gt; PAYOUT_RECORDS
                </h2>
                <div className="flex items-start gap-2 mt-4">
                    <span className={`${currentTheme.bg500} text-black px-1 text-xs font-bold mt-0.5`}>INFO</span>
                    <p className={`text-sm leading-relaxed ${currentTheme.textBright} opacity-90 uppercase tracking-tight`}>
                        Download monthly payout records in CSV format for tax reporting.
                    </p>
                </div>
            </header>

            {payoutMonths && payoutMonths.length > 0 ? (
                <div className="space-y-0">
                    {/* Table Header */}
                    <div className={`grid grid-cols-4 gap-2 text-[10px] ${currentTheme.textDim} uppercase tracking-widest border-b ${currentTheme.border900} pb-2 mb-1 font-mono`}>
                        <span>MONTH</span>
                        <span className="text-center">COUNT</span>
                        <span className="text-right">TOTAL_XCH</span>
                        <span className="text-right">ACTION</span>
                    </div>

                    {/* Table Rows */}
                    {payoutMonths.map((pm, idx) => (
                        <div
                            key={`${pm.year}-${pm.month}`}
                            className={`grid grid-cols-4 gap-2 items-center py-2 text-sm font-mono transition-colors ${currentTheme.bgHover500} ${idx < payoutMonths.length - 1 ? `border-b ${currentTheme.borderDim}` : ''
                                }`}
                        >
                            <span className={`${currentTheme.textBright} text-xs uppercase`}>{pm.label}</span>
                            <span className={`text-center ${currentTheme.text600} text-xs`}>{pm.count}</span>
                            <span className={`text-right ${currentTheme.textBright} text-xs`}>{pm.total_xch}</span>
                            <span className="text-right">
                                <a
                                    href={route('profile.payouts.csv', { year: pm.year, month: pm.month })}
                                    className={`inline-block border ${currentTheme.textDim} ${currentTheme.text} ${currentTheme.bgHover500} ${currentTheme.hoverBorder} px-2 py-1 text-[10px] uppercase tracking-wider transition-all font-bold`}
                                >
                                    [CSV↓]
                                </a>
                            </span>
                        </div>
                    ))}
                </div>
            ) : (
                <div className={`text-center py-8 border ${currentTheme.borderDim}`}>
                    <div className={`${currentTheme.textDim} font-mono text-sm uppercase`}>
                        &gt; NO_PAYOUT_RECORDS_FOUND
                    </div>
                    <p className={`text-[10px] ${currentTheme.textMuted} mt-2 uppercase tracking-tight`}>
                        Payout data will appear here after your first pool payout.
                    </p>
                </div>
            )}

            {/* Technical footer */}
            <div className={`pt-4 opacity-20 text-[10px] space-y-1 font-mono ${currentTheme.text} border-t ${currentTheme.borderDim} mt-6`}>
                <p>&gt; CSV_EXPORT_ENGINE: READY</p>
                <p>&gt; FORMAT: DATE, XCH, MOJOS, TX_ID, STATUS</p>
            </div>
        </section>
    );
}
