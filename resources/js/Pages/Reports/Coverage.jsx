import React, { useState, useCallback } from 'react';
import { useTheme } from '@/Contexts/ThemeContext';
import { CheckCircle, XCircle, ChevronDown, ChevronRight, Clock, Shield, Zap, TrendingUp, Code, Box, Folder, FolderOpen, FileCode } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

const CoverageCell = ({ pct, getCoverageColor, currentTheme }) => {
    if (pct === null || pct === undefined) {
        return (
            <div className="flex flex-col items-center gap-1">
                <span className={`text-[11px] font-mono ${currentTheme.textMuted}`}>n/a</span>
                <div className={`w-full max-w-[80px] h-1 ${currentTheme.bg900_30} rounded-full`} />
            </div>
        );
    }
    const colors = getCoverageColor(pct);
    return (
        <div className="flex flex-col items-center gap-1">
            <span className={`text-[11px] font-mono font-bold ${colors.text}`}>{pct}%</span>
            <div className={`w-full max-w-[80px] h-1 ${currentTheme.bg900_30} rounded-full overflow-hidden`}>
                <div className={`h-full ${colors.bar} rounded-full`} style={{ width: `${pct}%` }} />
            </div>
        </div>
    );
};

const CoverageRow = ({ entry, depth, path, expandedDirs, toggleDir, getCoverageColor, currentTheme }) => {
    const isDir = entry.type === 'directory';
    const isExpanded = expandedDirs[path];
    const paddingLeft = 16 + depth * 20;

    return (
        <>
            <div
                className={`grid grid-cols-4 gap-2 pr-4 py-2.5 border-b ${currentTheme.borderDim} last:border-b-0 ${isDir ? `${currentTheme.tableRowHover} cursor-pointer` : ''} transition-colors`}
                style={{ paddingLeft }}
                onClick={isDir ? () => toggleDir(path) : undefined}
            >
                <span className={`text-[11px] font-mono ${currentTheme.textBright} tracking-wider flex items-center gap-2`}>
                    {isDir ? (
                        <>
                            {isExpanded
                                ? <ChevronDown className={`w-3 h-3 ${currentTheme.textDim} flex-shrink-0`} />
                                : <ChevronRight className={`w-3 h-3 ${currentTheme.textDim} flex-shrink-0`} />
                            }
                            {isExpanded
                                ? <FolderOpen className={`w-3.5 h-3.5 ${currentTheme.text} flex-shrink-0`} />
                                : <Folder className={`w-3.5 h-3.5 ${currentTheme.textDim} flex-shrink-0`} />
                            }
                        </>
                    ) : (
                        <>
                            <span className="w-3 flex-shrink-0" />
                            <FileCode className={`w-3.5 h-3.5 ${currentTheme.textMuted} flex-shrink-0`} />
                        </>
                    )}
                    <span className={isDir ? '' : currentTheme.textDim}>{entry.name}</span>
                </span>
                <CoverageCell pct={entry.lines_pct} getCoverageColor={getCoverageColor} currentTheme={currentTheme} />
                <CoverageCell pct={entry.methods_pct} getCoverageColor={getCoverageColor} currentTheme={currentTheme} />
                <CoverageCell pct={entry.classes_pct} getCoverageColor={getCoverageColor} currentTheme={currentTheme} />
            </div>
            {isDir && isExpanded && entry.children?.map((child, i) => (
                <CoverageRow
                    key={i}
                    entry={child}
                    depth={depth + 1}
                    path={`${path}/${child.name}`}
                    expandedDirs={expandedDirs}
                    toggleDir={toggleDir}
                    getCoverageColor={getCoverageColor}
                    currentTheme={currentTheme}
                />
            ))}
        </>
    );
};

export default function Coverage({ reportData, coverageStats, coverageHistory }) {
    const { currentTheme } = useTheme();
    const c = currentTheme.colors;
    const { summary, suites } = reportData;
    const [expandedSuites, setExpandedSuites] = useState({});
    const [expandedDirs, setExpandedDirs] = useState({});

    const toggleDir = useCallback((path) => {
        setExpandedDirs(prev => ({ ...prev, [path]: !prev[path] }));
    }, []);

    const unitSuites = suites.filter(s => s.group === 'unit');
    const featureSuites = suites.filter(s => s.group === 'feature');

    const toggleSuite = (name) => {
        setExpandedSuites(prev => ({ ...prev, [name]: !prev[name] }));
    };

    const statCards = [
        { label: 'TOTAL_TESTS', value: summary.tests, icon: Shield, color: currentTheme.textBright },
        { label: 'ASSERTIONS', value: summary.assertions, icon: Zap, color: currentTheme.textBright },
        { label: 'FAILURES', value: summary.failures, icon: XCircle, color: summary.failures > 0 ? 'text-red-400' : currentTheme.textBright },
        { label: 'DURATION', value: `${summary.time}s`, icon: Clock, color: currentTheme.textBright },
    ];

    const overall = coverageStats?.overall || {};
    const coverageCards = [
        { label: 'LINE_COVERAGE', value: `${overall.lines_pct || 0}%`, icon: Code, pct: overall.lines_pct || 0 },
        { label: 'METHOD_COVERAGE', value: `${overall.methods_pct || 0}%`, icon: Zap, pct: overall.methods_pct || 0 },
        { label: 'CLASS_COVERAGE', value: `${overall.classes_pct || 0}%`, icon: Box, pct: overall.classes_pct || 0 },
    ];

    const getCoverageColor = (pct) => {
        if (pct >= 90) return { text: currentTheme.textBright, bar: currentTheme.progressBar, glow: c.glow };
        if (pct >= 50) return { text: 'text-yellow-400', bar: 'bg-yellow-500', glow: 'rgba(234,179,8,0.3)' };
        return { text: 'text-red-400', bar: 'bg-red-500', glow: 'rgba(239,68,68,0.3)' };
    };

    const formatTestName = (name) => {
        return name
            .replace(/([A-Z])/g, ' $1')
            .replace(/_/g, ' ')
            .trim()
            .toUpperCase()
            .replace(/\s+/g, '_');
    };

    const CustomTooltip = ({ active, payload, label }) => {
        if (!active || !payload?.length) return null;
        return (
            <div className={`bg-black/90 border ${currentTheme.borderMuted} px-3 py-2 font-mono`}>
                <p className={`text-[10px] ${currentTheme.textDim} mb-1 tracking-wider`}>{label}</p>
                {payload.map((p, i) => (
                    <p key={i} className="text-[11px]" style={{ color: p.color }}>
                        {p.name}: {p.value}%
                    </p>
                ))}
            </div>
        );
    };

    const SuiteTable = ({ title, suiteList }) => (
        <div className="flex-1 min-w-0">
            <div className={`flex items-center gap-2 mb-4 pb-2 border-b ${currentTheme.tableRowBorder}`}>
                <div className={`w-1.5 h-1.5 rounded-full ${currentTheme.dotBg} animate-pulse`} />
                <h2 className={`text-xs font-bold tracking-[0.2em] uppercase ${currentTheme.text} font-mono`}>
                    // {title}
                </h2>
                <span className={`text-[10px] ${currentTheme.textDim} ml-auto font-mono`}>
                    [{suiteList.reduce((a, s) => a + s.tests, 0)}_TESTS]
                </span>
            </div>

            <div className="space-y-1">
                {suiteList.map((suite) => (
                    <div key={suite.name} className={`border ${currentTheme.borderDim} bg-black/40`}>
                        {/* Suite Header */}
                        <button
                            onClick={() => toggleSuite(suite.name)}
                            className={`w-full flex items-center gap-2 px-3 py-2 ${currentTheme.bgHover} transition-colors`}
                        >
                            {expandedSuites[suite.name] ? (
                                <ChevronDown className={`w-3 h-3 ${currentTheme.textDim} flex-shrink-0`} />
                            ) : (
                                <ChevronRight className={`w-3 h-3 ${currentTheme.textDim} flex-shrink-0`} />
                            )}
                            {suite.failures === 0 ? (
                                <CheckCircle className={`w-3.5 h-3.5 ${currentTheme.text} flex-shrink-0`} />
                            ) : (
                                <XCircle className="w-3.5 h-3.5 text-red-500 flex-shrink-0" />
                            )}
                            <span className={`text-[11px] font-mono ${currentTheme.textBright} tracking-wider truncate`}>
                                {suite.name.replace(/Tests\\(Unit|Feature)\\/, '').replace(/Test$/, '')}
                            </span>
                            <div className="flex items-center gap-3 ml-auto flex-shrink-0">
                                <span className={`text-[10px] font-mono ${currentTheme.textDim}`}>
                                    {suite.tests}
                                </span>
                                <span className={`text-[10px] font-mono ${currentTheme.textMuted}`}>
                                    {suite.time}s
                                </span>
                            </div>
                        </button>

                        {/* Expanded Test Cases */}
                        {expandedSuites[suite.name] && suite.testCases && (
                            <div className={`border-t ${currentTheme.borderDim} bg-black/30`}>
                                {suite.testCases.map((tc, i) => (
                                    <div key={i} className={`flex items-center gap-2 px-3 py-1.5 pl-8 border-b ${currentTheme.borderDim} last:border-b-0`}>
                                        {tc.passed ? (
                                            <span className={`${currentTheme.textDim} text-[10px] font-mono`}>✓</span>
                                        ) : (
                                            <span className="text-red-500 text-[10px] font-mono">✗</span>
                                        )}
                                        <span className={`text-[10px] font-mono ${currentTheme.textDim} truncate flex-1`}>
                                            {formatTestName(tc.name)}
                                        </span>
                                        <span className={`text-[10px] font-mono ${currentTheme.textFaint}`}>
                                            {tc.time}s
                                        </span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                ))}
            </div>
        </div>
    );

    return (
        <>
            {/* Page Header */}
            <div className="flex items-center justify-between mb-6">
                <div className="flex flex-col">
                    <div className="flex items-center gap-2">
                        <div className={`w-2 h-2 rounded-full ${currentTheme.dotBg} animate-pulse`} />
                        <h1 className={`text-sm font-bold tracking-[0.2em] uppercase ${currentTheme.text}`}>
                            SYSTEM_DIAGNOSTICS // CODE_COVERAGE
                        </h1>
                    </div>
                    <span className={`text-[10px] tracking-wider mt-1 ${currentTheme.textDim}`}>
                        UNIT_TEST_SUITE_v1.0 // {summary.tests}_TESTS_EXECUTED
                    </span>
                </div>
                <div className={`flex items-center gap-2 px-3 py-1.5 border ${currentTheme.border800}/30 bg-black/40`}>
                    <span className={`w-2 h-2 rounded-full ${currentTheme.dotBg} animate-pulse`} />
                    <span className={`text-[10px] font-bold ${currentTheme.text} tracking-wider`}>
                        {summary.failures === 0 ? 'ALL_TESTS_PASSED' : `${summary.failures}_FAILURES`}
                    </span>
                </div>
            </div>

            {/* Summary Stat Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-8">
                {statCards.map((card) => (
                    <div key={card.label} className={`border ${currentTheme.border800}/30 bg-black/50 p-4 group ${currentTheme.hoverBorder}/50 transition-colors`}>
                        <div className="flex items-center gap-2 mb-2">
                            <card.icon className={`w-3.5 h-3.5 ${currentTheme.textDim}`} />
                            <h3 className={`text-[10px] font-bold tracking-wider ${currentTheme.textDim}`}>
                                {card.label}
                            </h3>
                        </div>
                        <p className={`text-2xl font-bold ${card.color}`} style={{ textShadow: `0 0 10px ${c.glow}` }}>
                            {card.value}
                        </p>
                    </div>
                ))}
            </div>

            {/* Coverage Percentage Cards */}
            {(overall.lines_pct > 0 || overall.methods_pct > 0) && (
                <>
                    <div className="flex items-center gap-2 mb-4">
                        <div className={`w-1.5 h-1.5 rounded-full ${currentTheme.dotBg} animate-pulse`} />
                        <h2 className={`text-xs font-bold tracking-[0.2em] uppercase ${currentTheme.text}`}>
                                // COVERAGE_METRICS
                        </h2>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-8">
                        {coverageCards.map((card) => {
                            const colors = getCoverageColor(card.pct);
                            return (
                                <div key={card.label} className={`border ${currentTheme.border800}/30 bg-black/50 p-4 ${currentTheme.hoverBorder}/50 transition-colors`}>
                                    <div className="flex items-center gap-2 mb-2">
                                        <card.icon className={`w-3.5 h-3.5 ${currentTheme.textDim}`} />
                                        <h3 className={`text-[10px] font-bold tracking-wider ${currentTheme.textDim}`}>
                                            {card.label}
                                        </h3>
                                    </div>
                                    <p className={`text-3xl font-bold ${colors.text} mb-3`} style={{ textShadow: `0 0 10px ${colors.glow}` }}>
                                        {card.value}
                                    </p>
                                    {/* Progress bar */}
                                    <div className={`w-full h-1.5 ${currentTheme.bg900_30} rounded-full overflow-hidden`}>
                                        <div
                                            className={`h-full ${colors.bar} rounded-full transition-all duration-1000`}
                                            style={{ width: `${card.pct}%` }}
                                        />
                                    </div>
                                    <div className="flex justify-between mt-1">
                                        <span className={`text-[9px] ${currentTheme.textMuted} font-mono`}>0%</span>
                                        <span className={`text-[9px] ${currentTheme.textMuted} font-mono`}>100%</span>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </>
            )}

            {/* Coverage Over Time Chart */}
            {coverageHistory && coverageHistory.length > 0 && (
                <div className="mb-8">
                    <div className="flex items-center gap-2 mb-4">
                        <div className={`w-1.5 h-1.5 rounded-full ${currentTheme.dotBg} animate-pulse`} />
                        <h2 className={`text-xs font-bold tracking-[0.2em] uppercase ${currentTheme.text}`}>
                                // COVERAGE_TREND
                        </h2>
                        <TrendingUp className={`w-3.5 h-3.5 ${currentTheme.textDim} ml-1`} />
                        <span className={`text-[10px] ${currentTheme.textDim} ml-auto`}>
                            [{coverageHistory.length}_DATA_POINTS]
                        </span>
                    </div>
                    <div className={`border ${currentTheme.border800}/30 bg-black/50 p-4`}>
                        <ResponsiveContainer width="100%" height={240}>
                            <AreaChart data={coverageHistory}>
                                <defs>
                                    <linearGradient id="linesGrad" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor={c.primary} stopOpacity={0.3} />
                                        <stop offset="95%" stopColor={c.primary} stopOpacity={0} />
                                    </linearGradient>
                                    <linearGradient id="methodsGrad" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor={c.primaryDim} stopOpacity={0.2} />
                                        <stop offset="95%" stopColor={c.primaryDim} stopOpacity={0} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid stroke={c.glow} strokeDasharray="3 3" />
                                <XAxis
                                    dataKey="date"
                                    tick={{ fill: c.glow, fontSize: 10, fontFamily: 'monospace' }}
                                    axisLine={{ stroke: c.glow }}
                                    tickLine={{ stroke: c.glow }}
                                />
                                <YAxis
                                    domain={[0, 100]}
                                    tick={{ fill: c.glow, fontSize: 10, fontFamily: 'monospace' }}
                                    axisLine={{ stroke: c.glow }}
                                    tickLine={{ stroke: c.glow }}
                                    tickFormatter={(v) => `${v}%`}
                                />
                                <Tooltip content={<CustomTooltip />} />
                                <Area
                                    type="monotone"
                                    dataKey="lines_pct"
                                    name="Lines"
                                    stroke={c.primary}
                                    fill="url(#linesGrad)"
                                    strokeWidth={2}
                                />
                                <Area
                                    type="monotone"
                                    dataKey="methods_pct"
                                    name="Methods"
                                    stroke={c.primaryDim}
                                    fill="url(#methodsGrad)"
                                    strokeWidth={1.5}
                                    strokeDasharray="4 2"
                                />
                            </AreaChart>
                        </ResponsiveContainer>
                        <div className="flex items-center justify-center gap-6 mt-2">
                            <div className="flex items-center gap-2">
                                <div className={`w-4 h-0.5 ${currentTheme.progressBar}`} />
                                <span className={`text-[10px] ${currentTheme.textDim} font-mono`}>LINES</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <div style={{ borderTop: `1.5px dashed ${c.primaryDim}`, width: 16, height: 0 }} />
                                <span className={`text-[10px] ${currentTheme.textDim} font-mono`}>METHODS</span>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Per-Directory Coverage Breakdown */}
            {coverageStats?.directories?.length > 0 && (
                <div className="mb-8">
                    <div className="flex items-center gap-2 mb-4">
                        <div className={`w-1.5 h-1.5 rounded-full ${currentTheme.dotBg} animate-pulse`} />
                        <h2 className={`text-xs font-bold tracking-[0.2em] uppercase ${currentTheme.text}`}>
                                // DIRECTORY_BREAKDOWN
                        </h2>
                        <span className={`text-[10px] ${currentTheme.textDim} ml-auto`}>
                            [{coverageStats.directories.length}_MODULES]
                        </span>
                    </div>
                    <div className={`border ${currentTheme.border800}/30 bg-black/50`}>
                        {/* Header */}
                        <div className={`grid grid-cols-4 gap-2 px-4 py-2 border-b ${currentTheme.tableRowBorder} bg-black/60`}>
                            <span className={`text-[10px] font-bold ${currentTheme.textDim} tracking-wider`}>MODULE</span>
                            <span className={`text-[10px] font-bold ${currentTheme.textDim} tracking-wider text-center`}>LINES</span>
                            <span className={`text-[10px] font-bold ${currentTheme.textDim} tracking-wider text-center`}>METHODS</span>
                            <span className={`text-[10px] font-bold ${currentTheme.textDim} tracking-wider text-center`}>CLASSES</span>
                        </div>
                        {coverageStats.directories.map((entry, i) => (
                            <CoverageRow
                                key={i}
                                entry={entry}
                                depth={0}
                                path={entry.name}
                                expandedDirs={expandedDirs}
                                toggleDir={toggleDir}
                                getCoverageColor={getCoverageColor}
                                currentTheme={currentTheme}
                            />
                        ))}
                    </div>
                </div>
            )}

            {/* Test Suite Tables */}
            <div className="flex flex-col lg:flex-row gap-6">
                <SuiteTable title="UNIT_TESTS" suiteList={unitSuites} />
                <SuiteTable title="FEATURE_TESTS" suiteList={featureSuites} />
            </div>

            {/* Coverage Link */}
            {reportData.markdownAvailable && (
                <div className={`mt-8 border ${currentTheme.borderDim} bg-black/30 p-4`}>
                    <div className="flex items-center gap-2">
                        <div className={`w-1.5 h-1.5 rounded-full ${currentTheme.textDim}`} />
                        <span className={`text-[10px] tracking-wider ${currentTheme.textDim}`}>
                                // DETAILED_HTML_COVERAGE_AVAILABLE_AT /coverage/index.html
                        </span>
                    </div>
                </div>
            )}
        </>
    );
}
