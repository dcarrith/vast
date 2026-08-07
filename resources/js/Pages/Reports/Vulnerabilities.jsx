import React, { useState } from 'react';
import { useTheme } from '@/Contexts/ThemeContext';
import { Radar, ShieldAlert, AlertTriangle, AlertCircle, Info, HelpCircle, ChevronDown, ChevronRight, Globe, Server, ExternalLink } from 'lucide-react';

const severityConfig = {
    critical: { icon: ShieldAlert, color: 'text-red-500', border: 'border-red-500/30', bg: 'bg-red-500/10', emoji: '🔴', label: 'CRITICAL' },
    high: { icon: AlertTriangle, color: 'text-orange-500', border: 'border-orange-500/30', bg: 'bg-orange-500/10', emoji: '🟠', label: 'HIGH' },
    medium: { icon: AlertCircle, color: 'text-yellow-500', border: 'border-yellow-500/30', bg: 'bg-yellow-500/10', emoji: '🟡', label: 'MEDIUM' },
    low: { icon: Info, color: 'text-blue-400', border: 'border-blue-400/30', bg: 'bg-blue-400/10', emoji: '🔵', label: 'LOW' },
    info: { icon: HelpCircle, color: 'text-cyan-400', border: 'border-cyan-400/30', bg: 'bg-cyan-400/10', emoji: 'ℹ️', label: 'INFO' },
    unknown: { icon: HelpCircle, color: 'text-gray-400', border: 'border-gray-500/30', bg: 'bg-gray-500/10', emoji: '⚪', label: 'UNKNOWN' },
};

function SeverityBadge({ severity }) {
    const config = severityConfig[severity] || severityConfig.unknown;
    return (
        <span className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold tracking-wider ${config.color} ${config.bg} border ${config.border} rounded-sm`}>
            {config.emoji} {config.label}
        </span>
    );
}

function FindingRow({ finding, currentTheme }) {
    const [expanded, setExpanded] = useState(false);
    const config = severityConfig[finding.severity] || severityConfig.unknown;

    return (
        <>
            <tr
                className={`border-b ${currentTheme.borderDim} last:border-b-0 ${currentTheme.tableRowHover} transition-colors cursor-pointer`}
                onClick={() => setExpanded(!expanded)}
            >
                <td className="px-3 py-2 w-6">
                    {expanded
                        ? <ChevronDown className={`w-3 h-3 ${currentTheme.textDim}`} />
                        : <ChevronRight className={`w-3 h-3 ${currentTheme.textDim}`} />
                    }
                </td>
                <td className={`px-3 py-2 ${currentTheme.textBright} font-bold`}>
                    {finding.template_id}
                </td>
                <td className={`px-3 py-2 ${currentTheme.text}`}>
                    {finding.name}
                </td>
                <td className="px-3 py-2">
                    <SeverityBadge severity={finding.severity} />
                </td>
                <td className={`px-3 py-2 ${currentTheme.textDim} max-w-xs truncate`}>
                    {finding.matched_at}
                </td>
            </tr>
            {expanded && (
                <tr className={`border-b ${currentTheme.borderDim} bg-black/30`}>
                    <td colSpan={5} className="px-6 py-3">
                        <div className="space-y-2 text-[11px]">
                            {finding.description && (
                                <div>
                                    <span className={`${currentTheme.textDim} text-[10px] tracking-wider font-bold`}>DESCRIPTION: </span>
                                    <span className={currentTheme.text}>{finding.description}</span>
                                </div>
                            )}
                            {finding.matched_at && (
                                <div>
                                    <span className={`${currentTheme.textDim} text-[10px] tracking-wider font-bold`}>MATCHED_AT: </span>
                                    <span className={`${currentTheme.textBright} font-mono`}>{finding.matched_at}</span>
                                </div>
                            )}
                            {finding.matcher_name && (
                                <div>
                                    <span className={`${currentTheme.textDim} text-[10px] tracking-wider font-bold`}>MATCHER: </span>
                                    <span className={`${config.color}`}>{finding.matcher_name}</span>
                                </div>
                            )}
                            {finding.tags && finding.tags.length > 0 && (
                                <div className="flex items-center gap-1 flex-wrap">
                                    <span className={`${currentTheme.textDim} text-[10px] tracking-wider font-bold mr-1`}>TAGS:</span>
                                    {finding.tags.map((tag, i) => (
                                        <span key={i} className={`px-1.5 py-0.5 text-[9px] border ${currentTheme.borderDim} ${currentTheme.textDim} tracking-wider`}>
                                            {tag}
                                        </span>
                                    ))}
                                </div>
                            )}
                            {finding.curl_command && (
                                <div>
                                    <span className={`${currentTheme.textDim} text-[10px] tracking-wider font-bold`}>CURL: </span>
                                    <code className={`text-[10px] ${currentTheme.textMuted} break-all`}>{finding.curl_command}</code>
                                </div>
                            )}
                            {finding.extracted && finding.extracted.length > 0 && (
                                <div>
                                    <span className={`${currentTheme.textDim} text-[10px] tracking-wider font-bold`}>EXTRACTED: </span>
                                    {finding.extracted.map((e, i) => (
                                        <code key={i} className={`block text-[10px] ${currentTheme.text} ml-4`}>{e}</code>
                                    ))}
                                </div>
                            )}
                        </div>
                    </td>
                </tr>
            )}
        </>
    );
}

export default function Vulnerabilities({ vulnScanData }) {
    const { currentTheme } = useTheme();
    const c = currentTheme.colors;
    const { metadata = {}, summary = {}, total = 0, targets = [], findings = [] } = vulnScanData || {};

    const severityCards = [
        { key: 'critical', count: summary.critical ?? 0 },
        { key: 'high', count: summary.high ?? 0 },
        { key: 'medium', count: summary.medium ?? 0 },
        { key: 'low', count: summary.low ?? 0 },
        { key: 'info', count: summary.info ?? 0 },
    ];

    const hasData = total > 0 || targets.length > 0 || !!metadata.scanner;
    const targetsScanned = metadata.targets_scanned ?? targets.length ?? 0;

    return (
        <>
            {/* Page Header */}
            <div className="flex items-center justify-between mb-6">
                <div className="flex flex-col">
                    <div className="flex items-center gap-2">
                        <Radar className={`w-4 h-4 ${currentTheme.text} animate-pulse`} />
                        <h1 className={`text-sm font-bold tracking-[0.2em] uppercase ${currentTheme.text}`}>
                            NETWORK_SCAN // VULNERABILITY_ASSESSMENT
                        </h1>
                    </div>
                    {metadata.scanner && (
                        <span className={`text-[10px] tracking-wider mt-1 ${currentTheme.textMuted}`}>
                            SCANNER: {metadata.scanner} {metadata.version ? `v${metadata.version}` : ''}
                            {metadata.timestamp ? ` // ${metadata.timestamp}` : ''}
                        </span>
                    )}
                </div>
                <div className={`flex items-center gap-2 px-3 py-1.5 border ${currentTheme.border800}/30 bg-black/40`}>
                    <span className={`w-2 h-2 rounded-full ${hasData ? 'bg-green-500' : 'bg-gray-500'} ${hasData ? 'animate-pulse' : ''}`} />
                    <span className={`text-[10px] font-bold ${hasData ? currentTheme.text : currentTheme.textDim} tracking-wider`}>
                        {hasData ? `SCAN_COMPLETE // ${targetsScanned}_TARGETS` : 'NO_SCAN_DATA'}
                    </span>
                </div>
            </div>

            {/* No Data State */}
            {!hasData && (
                <div className={`border ${currentTheme.border800}/30 bg-black/30 p-8 text-center`}>
                    <Radar className={`w-12 h-12 ${currentTheme.textMuted} mx-auto mb-4 opacity-30`} />
                    <p className={`${currentTheme.textDim} text-sm font-bold tracking-wider mb-2`}>
                        NO_SCAN_DATA_AVAILABLE
                    </p>
                    <p className={`${currentTheme.textMuted} text-[10px] tracking-wider`}>
                        Run the vulnerability scanner to populate this report
                    </p>
                    <p className={`${currentTheme.textMuted} text-[10px] tracking-wider mt-1 font-mono`}>
                        $ ./.agent/skills/vast-deployer/scripts/vuln-scan.sh
                    </p>
                </div>
            )}

            {/* Severity Summary Cards */}
            {hasData && (
                <>
                    <div className="grid grid-cols-2 md:grid-cols-6 gap-3 mb-6">
                        {severityCards.map((card) => {
                            const config = severityConfig[card.key];
                            const SevIcon = config.icon;
                            return (
                                <div key={card.key} className={`border ${currentTheme.border800}/30 bg-black/50 p-4 transition-colors ${currentTheme.hoverBorder}/50`}>
                                    <div className="flex items-center gap-2 mb-2">
                                        <SevIcon className={`w-3.5 h-3.5 ${config.color}`} />
                                        <h3 className={`text-[10px] font-bold tracking-wider ${config.color}`}>
                                            {config.label}
                                        </h3>
                                    </div>
                                    <p className={`text-2xl font-bold ${card.count > 0 ? config.color : 'text-white'}`}>
                                        {card.count}
                                    </p>
                                </div>
                            );
                        })}
                        {/* Total Card */}
                        <div className={`border ${currentTheme.border800}/30 bg-black/50 p-4 ${currentTheme.hoverBorder}/50 transition-colors`}>
                            <div className="flex items-center gap-2 mb-2">
                                <Radar className={`w-3.5 h-3.5 ${currentTheme.textBright}`} />
                                <h3 className={`text-[10px] font-bold tracking-wider ${currentTheme.textBright}`}>TOTAL</h3>
                            </div>
                            <p className="text-2xl font-bold text-white">{total}</p>
                        </div>
                    </div>

                    {/* Target Services — show findings-grouped targets OR scanned target list */}
                    <div className="mb-8">
                        <div className={`flex items-center gap-2 mb-4 pb-2 border-b ${currentTheme.tableRowBorder}`}>
                            <Globe className={`w-3.5 h-3.5 ${currentTheme.text}`} />
                            <h2 className={`text-xs font-bold tracking-[0.2em] uppercase ${currentTheme.text}`}>
                                // SCANNED_SERVICES
                            </h2>
                            <span className={`text-[10px] ${currentTheme.textDim} ml-auto font-mono`}>
                                [{targetsScanned}_TARGETS]
                            </span>
                        </div>
                        <div className={`border ${currentTheme.border800}/30 bg-black/50 overflow-hidden`}>
                            <table className="w-full text-[11px]">
                                <thead>
                                    <tr className={`bg-black/60 border-b ${currentTheme.tableRowBorder}`}>
                                        <th className={`text-left px-4 py-2 ${currentTheme.textDim} text-[10px] tracking-wider font-bold`}>HOST</th>
                                        <th className={`text-right px-3 py-2 ${currentTheme.textDim} text-[10px] tracking-wider font-bold`}>TOTAL</th>
                                        <th className={`text-right px-3 py-2 text-red-500/70 text-[10px] tracking-wider font-bold`}>CRIT</th>
                                        <th className={`text-right px-3 py-2 text-orange-500/70 text-[10px] tracking-wider font-bold`}>HIGH</th>
                                        <th className={`text-right px-3 py-2 text-yellow-500/70 text-[10px] tracking-wider font-bold`}>MED</th>
                                        <th className={`text-right px-3 py-2 text-blue-400/70 text-[10px] tracking-wider font-bold`}>LOW</th>
                                        <th className={`text-right px-3 py-2 text-cyan-400/70 text-[10px] tracking-wider font-bold`}>INFO</th>
                                        <th className={`text-center px-3 py-2 ${currentTheme.textDim} text-[10px] tracking-wider font-bold`}>STATUS</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {targets.length > 0 ? targets.map((t, i) => {
                                        const hasCritical = (t.critical || 0) > 0;
                                        const hasHigh = (t.high || 0) > 0;
                                        const statusColor = hasCritical ? 'text-red-500' : hasHigh ? 'text-orange-500' : t.total > 0 ? 'text-yellow-500' : 'text-green-500';
                                        const statusText = hasCritical ? 'CRITICAL' : hasHigh ? 'AT_RISK' : t.total > 0 ? 'FINDINGS' : 'CLEAR';
                                        return (
                                            <tr key={i} className={`border-b ${currentTheme.borderDim} last:border-b-0 ${currentTheme.tableRowHover} transition-colors`}>
                                                <td className={`px-4 py-2 ${currentTheme.textBright} font-mono`}>
                                                    <div className="flex items-center gap-2">
                                                        <Server className={`w-3 h-3 ${currentTheme.textDim}`} />
                                                        {t.host}
                                                    </div>
                                                </td>
                                                <td className={`px-3 py-2 text-right font-bold ${t.total > 0 ? 'text-white' : currentTheme.textDim}`}>{t.total}</td>
                                                <td className={`px-3 py-2 text-right ${(t.critical || 0) > 0 ? 'text-red-500 font-bold' : currentTheme.textMuted}`}>{t.critical || 0}</td>
                                                <td className={`px-3 py-2 text-right ${(t.high || 0) > 0 ? 'text-orange-500 font-bold' : currentTheme.textMuted}`}>{t.high || 0}</td>
                                                <td className={`px-3 py-2 text-right ${(t.medium || 0) > 0 ? 'text-yellow-500 font-bold' : currentTheme.textMuted}`}>{t.medium || 0}</td>
                                                <td className={`px-3 py-2 text-right ${(t.low || 0) > 0 ? 'text-blue-400 font-bold' : currentTheme.textMuted}`}>{t.low || 0}</td>
                                                <td className={`px-3 py-2 text-right ${(t.info || 0) > 0 ? 'text-cyan-400 font-bold' : currentTheme.textMuted}`}>{t.info || 0}</td>
                                                <td className={`px-3 py-2 text-center`}>
                                                    <span className={`text-[9px] font-bold tracking-wider ${statusColor}`}>
                                                        {statusText}
                                                    </span>
                                                </td>
                                            </tr>
                                        );
                                    }) : (
                                        <tr className={`border-b ${currentTheme.borderDim}`}>
                                            <td colSpan={8} className={`px-4 py-3 text-center`}>
                                                <span className={`text-[10px] ${currentTheme.textDim} tracking-wider`}>
                                                    {targetsScanned > 0
                                                        ? `${targetsScanned} target(s) scanned — all services returned CLEAR`
                                                        : 'No targets configured'
                                                    }
                                                </span>
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* Findings Table */}
                    {findings.length > 0 ? (
                        <div className="mb-8">
                            <div className={`flex items-center gap-2 mb-4 pb-2 border-b ${currentTheme.tableRowBorder}`}>
                                <ShieldAlert className={`w-3.5 h-3.5 text-yellow-500`} />
                                <h2 className={`text-xs font-bold tracking-[0.2em] uppercase ${currentTheme.text}`}>
                                    // VULNERABILITY_FINDINGS
                                </h2>
                                <span className={`text-[10px] ${currentTheme.textDim} ml-auto font-mono`}>
                                    [{findings.length}_DETECTED]
                                </span>
                            </div>
                            <div className={`border ${currentTheme.border800}/30 bg-black/50 overflow-x-auto`}>
                                <table className="w-full text-[11px]">
                                    <thead>
                                        <tr className={`bg-black/60 border-b ${currentTheme.tableRowBorder}`}>
                                            <th className="w-6" />
                                            <th className={`text-left px-3 py-2 ${currentTheme.textDim} text-[10px] tracking-wider font-bold`}>TEMPLATE</th>
                                            <th className={`text-left px-3 py-2 ${currentTheme.textDim} text-[10px] tracking-wider font-bold`}>NAME</th>
                                            <th className={`text-left px-3 py-2 ${currentTheme.textDim} text-[10px] tracking-wider font-bold`}>SEVERITY</th>
                                            <th className={`text-left px-3 py-2 ${currentTheme.textDim} text-[10px] tracking-wider font-bold`}>TARGET</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {findings.map((f, i) => (
                                            <FindingRow key={i} finding={f} currentTheme={currentTheme} />
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    ) : (
                        <div className={`mb-8 border ${currentTheme.border800}/30 bg-black/30 p-6 text-center`}>
                            <p className={`${currentTheme.text} text-sm font-bold tracking-wider`}>✅ NO_VULNERABILITIES_DETECTED</p>
                            <p className={`${currentTheme.textMuted} text-[10px] mt-2 tracking-wider`}>ALL_SERVICES_SECURE</p>
                        </div>
                    )}

                    {/* Scan Metadata Footer */}
                    <div className={`border ${currentTheme.border800}/30 bg-black/50 overflow-hidden`}>
                        <div className={`bg-black/60 px-4 py-2 border-b ${currentTheme.tableRowBorder} flex justify-between items-center`}>
                            <span className={`text-xs font-bold ${currentTheme.text} tracking-wider`}>SCAN_METADATA</span>
                            <span className={`text-[10px] ${currentTheme.textDim}`}>
                                {vulnScanData?.generated_at || 'N/A'}
                            </span>
                        </div>
                        <div className="p-4 space-y-1 text-[11px] font-mono bg-black/50">
                            <div className={currentTheme.textDim}>
                                [INFO] Scanner: {metadata.scanner || 'nuclei'} {metadata.version ? `(${metadata.version})` : ''}
                            </div>
                            <div className={currentTheme.textDim}>
                                [INFO] Targets scanned: {targetsScanned}
                            </div>
                            <div className={currentTheme.textDim}>
                                [INFO] Total findings: {total}
                            </div>
                            {targets.map((t, i) => (
                                <div key={i} className={t.total > 0 ? 'text-yellow-500' : currentTheme.textDim}>
                                    [{t.total > 0 ? 'WARN' : 'PASS'}] {t.host}: {t.total} finding(s)
                                </div>
                            ))}
                            <div className={currentTheme.text}>
                                [DONE] Network vulnerability assessment complete.
                                {' '}{(summary.critical ?? 0) + (summary.high ?? 0)} critical/high findings.
                            </div>
                            <div className={currentTheme.textMuted}>--- SCAN_FINISHED ---</div>
                        </div>
                    </div>
                </>
            )}
        </>
    );
}
