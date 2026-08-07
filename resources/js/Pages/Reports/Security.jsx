import React from 'react';
import { useTheme } from '@/Contexts/ThemeContext';
import { ShieldAlert, AlertTriangle, AlertCircle, Info, HelpCircle } from 'lucide-react';

const severityConfig = {
    CRITICAL: { icon: ShieldAlert, color: 'text-red-500', border: 'border-red-500/30', bg: 'bg-red-500/5', emoji: '🔴' },
    HIGH: { icon: AlertTriangle, color: 'text-orange-500', border: 'border-orange-500/30', bg: 'bg-orange-500/5', emoji: '🟠' },
    MEDIUM: { icon: AlertCircle, color: 'text-yellow-500', border: 'border-yellow-500/30', bg: 'bg-yellow-500/5', emoji: '🟡' },
    LOW: { icon: Info, color: 'text-blue-400', border: 'border-blue-400/30', bg: 'bg-blue-400/5', emoji: '🔵' },
    UNKNOWN: { icon: HelpCircle, color: 'text-gray-400', border: 'border-gray-500/30', bg: 'bg-gray-500/5', emoji: '⚪' },
};

export default function Security({ scanData }) {
    const { currentTheme } = useTheme();
    const { summary, targets, vulnerabilities, metadata, total } = scanData;

    const severityCards = [
        { label: 'CRITICAL', count: summary.CRITICAL ?? 0 },
        { label: 'HIGH', count: summary.HIGH ?? 0 },
        { label: 'MEDIUM', count: summary.MEDIUM ?? 0 },
        { label: 'LOW', count: summary.LOW ?? 0 },
    ];

    const hasScanData = targets.length > 0 || vulnerabilities.length > 0;

    return (
        <>
            {/* Page Header */}
            <div className="flex items-center justify-between mb-6">
                <div className="flex flex-col">
                    <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                        <h1 className="text-sm font-bold tracking-[0.2em] uppercase text-red-400">
                            SYSTEM_SECURITY // VULNERABILITY_SCAN
                        </h1>
                    </div>
                    {metadata.image && (
                        <span className="text-[10px] tracking-wider mt-1 text-red-700">
                            IMAGE: {metadata.image} // OS: {metadata.os}
                        </span>
                    )}
                </div>
                <div className={`flex items-center gap-2 px-3 py-1.5 border ${currentTheme.border800}/30 bg-black/40`}>
                    <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                    <span className="text-[10px] font-bold text-red-400 tracking-wider">
                        {hasScanData ? 'SCAN_COMPLETE' : 'NO_SCAN_DATA'}
                    </span>
                </div>
            </div>

            {/* Severity Summary Cards */}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-6">
                {/* Severity Cards with theme-consistent outer styling */}
                {severityCards.map((card) => {
                    const config = severityConfig[card.label];
                    return (
                        <div key={card.label} className={`border ${currentTheme.border800}/30 bg-black/50 p-4 transition-colors ${currentTheme.hoverBorder}/50`}>
                            <div className="flex items-center gap-2 mb-2">
                                <config.icon className={`w-3.5 h-3.5 ${config.color}`} />
                                <h3 className={`text-[10px] font-bold tracking-wider ${config.color}`}>
                                    {card.label}
                                </h3>
                            </div>
                            <p className={`text-2xl font-bold ${card.count > 0 ? config.color : 'text-white'}`}>
                                {card.count}
                            </p>
                        </div>
                    );
                })}
                {/* Total Card — uses theme color */}
                <div className={`border ${currentTheme.border800}/30 bg-black/50 p-4 ${currentTheme.hoverBorder}/50 transition-colors`}>
                    <div className="flex items-center gap-2 mb-2">
                        <ShieldAlert className={`w-3.5 h-3.5 ${currentTheme.textBright}`} />
                        <h3 className={`text-[10px] font-bold tracking-wider ${currentTheme.textBright}`}>TOTAL</h3>
                    </div>
                    <p className="text-2xl font-bold text-white">{total ?? 0}</p>
                </div>
            </div>

            {/* Scan Targets */}
            {targets.length > 0 && (
                <div className="mb-8">
                    <div className={`flex items-center gap-2 mb-4 pb-2 border-b ${currentTheme.tableRowBorder}`}>
                        <div className="w-1.5 h-1.5 rounded-full bg-red-600" />
                        <h2 className="text-xs font-bold tracking-[0.2em] uppercase text-red-400">
                                // SCAN_TARGETS
                        </h2>
                    </div>
                    <div className={`border ${currentTheme.border800}/30 bg-black/50 overflow-hidden`}>
                        <table className="w-full text-[11px]">
                            <thead>
                                <tr className={`bg-black/60 border-b ${currentTheme.tableRowBorder}`}>
                                    <th className={`text-left px-4 py-2 ${currentTheme.textDim} text-[10px] tracking-wider font-bold`}>TARGET</th>
                                    <th className={`text-left px-4 py-2 ${currentTheme.textDim} text-[10px] tracking-wider font-bold`}>TYPE</th>
                                    <th className={`text-right px-4 py-2 ${currentTheme.textDim} text-[10px] tracking-wider font-bold`}>VULNS</th>
                                </tr>
                            </thead>
                            <tbody>
                                {targets.map((t, i) => (
                                    <tr key={i} className={`border-b ${currentTheme.borderDim} last:border-b-0 ${currentTheme.tableRowHover} transition-colors`}>
                                        <td className={`px-4 py-2 ${currentTheme.textBright}`}>{t.target}</td>
                                        <td className={`px-4 py-2 ${currentTheme.textDim}`}>{t.type}</td>
                                        <td className={`px-4 py-2 text-right font-bold ${t.vulnerabilities > 0 ? 'text-yellow-400' : currentTheme.textDim}`}>
                                            {t.vulnerabilities}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* Vulnerabilities Table */}
            {vulnerabilities.length > 0 ? (
                <div className="mb-8">
                    <div className={`flex items-center gap-2 mb-4 pb-2 border-b ${currentTheme.tableRowBorder}`}>
                        <div className="w-1.5 h-1.5 rounded-full bg-yellow-500" />
                        <h2 className="text-xs font-bold tracking-[0.2em] uppercase text-red-400">
                                // VULNERABILITIES
                        </h2>
                        <span className={`text-[10px] ${currentTheme.textDim} ml-auto font-mono`}>[{vulnerabilities.length}_FOUND]</span>
                    </div>
                    <div className={`border ${currentTheme.border800}/30 bg-black/50 overflow-x-auto`}>
                        <table className="w-full text-[11px]">
                            <thead>
                                <tr className={`bg-black/60 border-b ${currentTheme.tableRowBorder}`}>
                                    <th className={`text-left px-4 py-2 ${currentTheme.textDim} text-[10px] tracking-wider font-bold`}>CVE</th>
                                    <th className={`text-left px-4 py-2 ${currentTheme.textDim} text-[10px] tracking-wider font-bold`}>PACKAGE</th>
                                    <th className={`text-left px-4 py-2 ${currentTheme.textDim} text-[10px] tracking-wider font-bold`}>INSTALLED</th>
                                    <th className={`text-left px-4 py-2 ${currentTheme.textDim} text-[10px] tracking-wider font-bold`}>FIXED</th>
                                    <th className={`text-left px-4 py-2 ${currentTheme.textDim} text-[10px] tracking-wider font-bold`}>SEVERITY</th>
                                    <th className={`text-left px-4 py-2 ${currentTheme.textDim} text-[10px] tracking-wider font-bold`}>DESCRIPTION</th>
                                </tr>
                            </thead>
                            <tbody>
                                {vulnerabilities.map((v, i) => {
                                    const config = severityConfig[v.severity] || severityConfig.UNKNOWN;
                                    return (
                                        <tr key={i} className={`border-b ${currentTheme.borderDim} last:border-b-0 ${currentTheme.tableRowHover} transition-colors`}>
                                            <td className={`px-4 py-2 ${currentTheme.textBright} font-bold`}>{v.id}</td>
                                            <td className={`px-4 py-2 ${currentTheme.text}`}>{v.package}</td>
                                            <td className={`px-4 py-2 ${currentTheme.textDim}`}>{v.installed}</td>
                                            <td className="px-4 py-2 text-yellow-400">{v.fixed}</td>
                                            <td className={`px-4 py-2 ${config.color} font-bold`}>
                                                {config.emoji} {v.severity}
                                            </td>
                                            <td className={`px-4 py-2 ${currentTheme.textDim} max-w-xs truncate`}>{v.title}</td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>
            ) : hasScanData ? (
                <div className={`mb-8 border ${currentTheme.border800}/30 bg-black/30 p-6 text-center`}>
                    <p className={`${currentTheme.text} text-sm font-bold tracking-wider`}>✅ NO_VULNERABILITIES_DETECTED</p>
                    <p className={`${currentTheme.textMuted} text-[10px] mt-2 tracking-wider`}>ALL_DEPENDENCIES_CLEAR</p>
                </div>
            ) : null}

            {/* Terminal Scan Log */}
            {hasScanData && (
                <div className={`border ${currentTheme.border800}/30 bg-black/50 overflow-hidden`}>
                    <div className={`bg-black/60 px-4 py-2 border-b ${currentTheme.tableRowBorder} flex justify-between items-center`}>
                        <span className={`text-xs font-bold ${currentTheme.text} tracking-wider`}>TERMINAL_SCAN_LOG</span>
                        <span className={`text-[10px] ${currentTheme.textDim}`}>TIMESTAMP: {new Date().toISOString()}</span>
                    </div>
                    <div className="p-4 space-y-1 text-[11px] font-mono bg-black/50 max-h-48 overflow-y-auto">
                        <div className={currentTheme.textDim}>[INFO] Initializing vulnerability database...</div>
                        <div className={currentTheme.textDim}>[INFO] Pulling metadata for '{metadata.image || 'vast-farm:latest'}'</div>
                        <div className={currentTheme.textDim}>[INFO] OS detected: {metadata.os || 'Alpine 3.23.3'}</div>
                        <div className={currentTheme.textDim}>[DEBUG] Scanning {targets.length} target(s)...</div>
                        {targets.map((t, i) => (
                            <div key={i} className={t.vulnerabilities > 0 ? 'text-yellow-500' : currentTheme.textDim}>
                                [{t.vulnerabilities > 0 ? 'WARN' : 'PASS'}] {t.target} ({t.type}): {t.vulnerabilities} vulnerabilities
                            </div>
                        ))}
                        {vulnerabilities.map((v, i) => (
                            <div key={i} className="text-yellow-400">
                                [VULN] {v.id} in {v.package} {v.installed} → fix: {v.fixed} ({v.severity})
                            </div>
                        ))}
                        <div className={currentTheme.text}>[INFO] Scan complete. {(summary.CRITICAL ?? 0) + (summary.HIGH ?? 0)} critical/high threats found.</div>
                        <div className={currentTheme.textMuted}>--- SCAN_FINISHED ---</div>
                    </div>
                </div>
            )}
        </>
    );
}
