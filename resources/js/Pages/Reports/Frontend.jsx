import React, { useState, useCallback, useMemo } from 'react';
import { useTheme } from '@/Contexts/ThemeContext';
import { CheckCircle, XCircle, ChevronDown, ChevronRight, Clock, Code, Zap, Box, GitBranch, FileCode, TestTubes, Layers, AlertTriangle } from 'lucide-react';

export default function Frontend({ frontendData }) {
    const { currentTheme } = useTheme();
    const c = currentTheme.colors;
    const { summary, suites, coverage } = frontendData;
    const [expandedSuites, setExpandedSuites] = useState({});
    const [showUncovered, setShowUncovered] = useState(false);

    const toggleSuite = useCallback((key) => {
        setExpandedSuites(prev => ({ ...prev, [key]: !prev[key] }));
    }, []);

    const passRate = summary.tests > 0
        ? ((summary.tests - summary.failures - summary.errors) / summary.tests * 100).toFixed(1)
        : '0.0';

    const getCoverageColor = (pct) => {
        if (pct >= 90) return { text: currentTheme.textBright, bar: currentTheme.progressBar, glow: c.glow };
        if (pct >= 50) return { text: 'text-yellow-400', bar: 'bg-yellow-500', glow: 'rgba(234,179,8,0.3)' };
        return { text: 'text-red-400', bar: 'bg-red-500', glow: 'rgba(239,68,68,0.3)' };
    };

    const getCoverageBarStyle = (pct) => {
        if (pct >= 90) return c.primary;
        if (pct >= 50) return '#eab308';
        return '#ef4444';
    };

    const formatTestName = (name) => {
        const parts = name.split(' > ');
        const testName = parts.length > 1 ? parts.slice(1).join(' > ') : name;
        return testName
            .replace(/([A-Z])/g, ' $1')
            .replace(/_/g, ' ')
            .trim()
            .toUpperCase()
            .replace(/\s+/g, '_');
    };

    // Build suite-to-coverage mapping
    // Test files: resources/js/test/Components/Checkbox.test.jsx → matches coverage file Checkbox.jsx
    const { enrichedSuites, uncoveredFiles } = useMemo(() => {
        const coverageFiles = coverage.files || [];
        const matchedCoverageFiles = new Set();

        const enriched = suites.map(suite => {
            // Extract component name from test file (e.g., "Checkbox" from suite.name "Checkbox")
            const componentName = suite.name; // Already basename without .test.jsx

            // Find matching coverage files
            const matched = coverageFiles.filter(cf => {
                const cfBase = cf.name.replace(/\.(jsx|js|tsx|ts)$/, '');
                return cfBase === componentName;
            });

            matched.forEach(m => matchedCoverageFiles.add(m.file));

            // Compute aggregate coverage for matched files
            let avgCoverage = null;
            if (matched.length > 0) {
                const avg = (key) => matched.reduce((sum, f) => sum + f[key], 0) / matched.length;
                avgCoverage = {
                    lines: Math.round(avg('lines') * 10) / 10,
                    statements: Math.round(avg('statements') * 10) / 10,
                    functions: Math.round(avg('functions') * 10) / 10,
                    branches: Math.round(avg('branches') * 10) / 10,
                };
            }

            return {
                ...suite,
                coverageFiles: matched,
                avgCoverage,
            };
        });

        // Files with no matching test suite
        const uncovered = coverageFiles.filter(cf => !matchedCoverageFiles.has(cf.file));

        return { enrichedSuites: enriched, uncoveredFiles: uncovered };
    }, [suites, coverage.files]);

    const statCards = [
        { label: 'TOTAL_TESTS', value: summary.tests, icon: TestTubes, color: currentTheme.textBright },
        { label: 'PASS_RATE', value: `${passRate}%`, icon: CheckCircle, color: parseFloat(passRate) >= 100 ? currentTheme.textBright : 'text-yellow-400' },
        { label: 'SUITES', value: suites.length, icon: Layers, color: currentTheme.textBright },
        { label: 'DURATION', value: `${summary.time}s`, icon: Clock, color: currentTheme.textBright },
    ];

    const covTotal = coverage.total || { lines: 0, statements: 0, functions: 0, branches: 0 };
    const coverageCards = [
        { label: 'LINE_COVERAGE', value: `${covTotal.lines}%`, icon: Code, pct: covTotal.lines },
        { label: 'STATEMENT_COVERAGE', value: `${covTotal.statements}%`, icon: Zap, pct: covTotal.statements },
        { label: 'FUNCTION_COVERAGE', value: `${covTotal.functions}%`, icon: Box, pct: covTotal.functions },
        { label: 'BRANCH_COVERAGE', value: `${covTotal.branches}%`, icon: GitBranch, pct: covTotal.branches },
    ];

    const CoverageBar = ({ pct, label }) => {
        const barColor = getCoverageBarStyle(pct);
        const colors = getCoverageColor(pct);
        return (
            <div className="flex items-center gap-2">
                {label && (
                    <span className={`text-[9px] font-mono ${currentTheme.textMuted} w-10 uppercase`}>{label}</span>
                )}
                <div className={`flex-1 h-1.5 ${currentTheme.bg900_30} rounded-full overflow-hidden`}>
                    <div
                        className="h-full rounded-full transition-all duration-700"
                        style={{ width: `${pct}%`, backgroundColor: barColor }}
                    />
                </div>
                <span className={`text-[10px] font-mono ${colors.text} w-10 text-right`}>
                    {pct}%
                </span>
            </div>
        );
    };

    const CoverageMiniBars = ({ cov }) => (
        <div className="flex items-center gap-3 ml-auto flex-shrink-0">
            {['lines', 'statements', 'functions', 'branches'].map(metric => {
                const pct = cov[metric];
                const barColor = getCoverageBarStyle(pct);
                const colors = getCoverageColor(pct);
                return (
                    <div key={metric} className="flex items-center gap-1 w-16">
                        <div className={`flex-1 h-1 ${currentTheme.bg900_30} rounded-full overflow-hidden`}>
                            <div
                                className="h-full rounded-full transition-all duration-700"
                                style={{ width: `${pct}%`, backgroundColor: barColor }}
                            />
                        </div>
                        <span className={`text-[9px] font-mono ${colors.text}`}>
                            {pct}%
                        </span>
                    </div>
                );
            })}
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
                            FRONTEND_DIAGNOSTICS // VITEST
                        </h1>
                    </div>
                    <span className={`text-[10px] tracking-wider mt-1 ${currentTheme.textDim}`}>
                        REACT_COMPONENT_SUITE_v1.0 // {summary.tests}_TESTS_EXECUTED
                    </span>
                </div>
                <div className={`flex items-center gap-2 px-3 py-1.5 border ${currentTheme.border800}/30 bg-black/40`}>
                    <span className={`w-2 h-2 rounded-full ${currentTheme.dotBg} animate-pulse`} />
                    <span className={`text-[10px] font-bold ${currentTheme.text} tracking-wider`}>
                        {summary.failures === 0 && summary.errors === 0 ? 'ALL_TESTS_PASSED' : `${summary.failures + summary.errors}_FAILURES`}
                    </span>
                </div>
            </div>

            {/* Test Summary Stat Cards */}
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
            {coverage.total && (
                <>
                    <div className="flex items-center gap-2 mb-4">
                        <div className={`w-1.5 h-1.5 rounded-full ${currentTheme.dotBg} animate-pulse`} />
                        <h2 className={`text-xs font-bold tracking-[0.2em] uppercase ${currentTheme.text}`}>
                                // V8_COVERAGE_METRICS
                        </h2>
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-8">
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

            {/* Combined Test Suites + Coverage */}
            <div className="mb-8">
                <div className={`flex items-center gap-2 mb-4 pb-2 border-b ${currentTheme.tableRowBorder}`}>
                    <div className={`w-1.5 h-1.5 rounded-full ${currentTheme.dotBg} animate-pulse`} />
                    <h2 className={`text-xs font-bold tracking-[0.2em] uppercase ${currentTheme.text} font-mono`}>
                        // TEST_SUITES + COVERAGE
                    </h2>
                    {/* Column legend */}
                    <div className={`hidden md:flex items-center gap-3 ml-auto text-[8px] font-mono ${currentTheme.textMuted} tracking-wider`}>
                        <span className="w-16 text-center">LINES</span>
                        <span className="w-16 text-center">STMTS</span>
                        <span className="w-16 text-center">FUNCS</span>
                        <span className="w-16 text-center">BRANCH</span>
                    </div>
                </div>

                <div className="space-y-1">
                    {enrichedSuites.map((suite) => {
                        const isExpanded = expandedSuites[suite.file];
                        const hasCoverage = suite.avgCoverage !== null;
                        const passingAll = suite.failures === 0 && suite.errors === 0;

                        return (
                            <div key={suite.file} className={`border ${currentTheme.borderDim} bg-black/40`}>
                                {/* Suite Header with inline coverage bars */}
                                <button
                                    onClick={() => toggleSuite(suite.file)}
                                    className={`w-full flex items-center gap-2 px-3 py-2.5 ${currentTheme.bgHover} transition-colors`}
                                >
                                    {isExpanded ? (
                                        <ChevronDown className={`w-3 h-3 ${currentTheme.textDim} flex-shrink-0`} />
                                    ) : (
                                        <ChevronRight className={`w-3 h-3 ${currentTheme.textDim} flex-shrink-0`} />
                                    )}
                                    {passingAll ? (
                                        <CheckCircle className={`w-3.5 h-3.5 ${currentTheme.text} flex-shrink-0`} />
                                    ) : (
                                        <XCircle className="w-3.5 h-3.5 text-red-500 flex-shrink-0" />
                                    )}
                                    <FileCode className={`w-3.5 h-3.5 ${currentTheme.textDim} flex-shrink-0`} />
                                    <span className={`text-[11px] font-mono ${currentTheme.textBright} tracking-wider truncate`}>
                                        {suite.name}
                                    </span>
                                    <span className={`text-[10px] font-mono ${currentTheme.textDim} flex-shrink-0`}>
                                        {suite.tests}
                                    </span>
                                    <span className={`text-[10px] font-mono ${currentTheme.textMuted} flex-shrink-0`}>
                                        {suite.time}s
                                    </span>

                                    {/* Inline coverage mini-bars (desktop) */}
                                    {hasCoverage && (
                                        <div className="hidden md:flex items-center gap-3 ml-auto flex-shrink-0">
                                            {['lines', 'statements', 'functions', 'branches'].map(metric => {
                                                const pct = suite.avgCoverage[metric];
                                                const barColor = getCoverageBarStyle(pct);
                                                const colors = getCoverageColor(pct);
                                                return (
                                                    <div key={metric} className="flex items-center gap-1 w-16">
                                                        <div className={`flex-1 h-1 ${currentTheme.bg900_30} rounded-full overflow-hidden`}>
                                                            <div
                                                                className="h-full rounded-full transition-all duration-700"
                                                                style={{ width: `${pct}%`, backgroundColor: barColor }}
                                                            />
                                                        </div>
                                                        <span className={`text-[9px] font-mono ${colors.text}`}>
                                                            {pct}%
                                                        </span>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                    {!hasCoverage && (
                                        <span className={`hidden md:block text-[9px] font-mono ${currentTheme.textMuted} ml-auto italic`}>
                                            no direct coverage match
                                        </span>
                                    )}
                                </button>

                                {/* Expanded Content: Test Cases + Coverage Details */}
                                {isExpanded && (
                                    <div className={`border-t ${currentTheme.borderDim}`}>
                                        {/* Test Cases */}
                                        <div className="bg-black/30">
                                            <div className={`px-3 py-1.5 pl-8 border-b ${currentTheme.borderDim}`}>
                                                <span className={`text-[9px] font-bold tracking-wider ${currentTheme.textDim} uppercase`}>
                                                    TEST_CASES
                                                </span>
                                            </div>
                                            {suite.testCases && suite.testCases.map((tc, i) => (
                                                <div key={i} className={`flex items-center gap-2 px-3 py-1.5 pl-10 border-b ${currentTheme.borderDim} last:border-b-0`}>
                                                    {tc.skipped ? (
                                                        <span className="text-yellow-500 text-[10px] font-mono">○</span>
                                                    ) : tc.passed ? (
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

                                        {/* Coverage for matched files */}
                                        {suite.coverageFiles.length > 0 && (
                                            <div className={`bg-black/20 border-t ${currentTheme.borderDim}`}>
                                                <div className={`px-3 py-1.5 pl-8 border-b ${currentTheme.borderDim}`}>
                                                    <span className={`text-[9px] font-bold tracking-wider ${currentTheme.textDim} uppercase`}>
                                                        FILE_COVERAGE
                                                    </span>
                                                </div>
                                                {suite.coverageFiles.map(cf => (
                                                    <div key={cf.file} className={`px-3 py-2 pl-10 border-b ${currentTheme.borderDim} last:border-b-0`}>
                                                        <div className="flex items-center gap-2 mb-2">
                                                            <FileCode className={`w-3 h-3 ${currentTheme.textDim} flex-shrink-0`} />
                                                            <span className={`text-[10px] font-mono ${currentTheme.textBright} truncate`} title={cf.file}>
                                                                {cf.name}
                                                            </span>
                                                            <span className={`text-[9px] font-mono ${currentTheme.textMuted} hidden md:inline`}>
                                                                {cf.file}
                                                            </span>
                                                        </div>
                                                        <div className="grid grid-cols-1 md:grid-cols-4 gap-2 pl-5">
                                                            <CoverageBar pct={cf.lines} label="lines" />
                                                            <CoverageBar pct={cf.statements} label="stmts" />
                                                            <CoverageBar pct={cf.functions} label="funcs" />
                                                            <CoverageBar pct={cf.branches} label="branch" />
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* Uncovered Files Section */}
            {uncoveredFiles.length > 0 && (
                <div className="mb-8">
                    <button
                        onClick={() => setShowUncovered(!showUncovered)}
                        className={`flex items-center gap-2 mb-4 pb-2 border-b ${currentTheme.tableRowBorder} w-full`}
                    >
                        {showUncovered ? (
                            <ChevronDown className={`w-3 h-3 ${currentTheme.textDim} flex-shrink-0`} />
                        ) : (
                            <ChevronRight className={`w-3 h-3 ${currentTheme.textDim} flex-shrink-0`} />
                        )}
                        <AlertTriangle className={`w-3.5 h-3.5 text-yellow-500 flex-shrink-0`} />
                        <h2 className={`text-xs font-bold tracking-[0.2em] uppercase ${currentTheme.text} font-mono`}>
                            // FILES_WITHOUT_TEST_SUITES
                        </h2>
                        <span className={`text-[10px] ${currentTheme.textDim} ml-auto font-mono`}>
                            [{uncoveredFiles.length}_FILES]
                        </span>
                    </button>

                    {showUncovered && (
                        <div className={`border ${currentTheme.border800}/30 bg-black/50`}>
                            {/* Header */}
                            <div className={`grid grid-cols-5 gap-2 px-4 py-2 border-b ${currentTheme.tableRowBorder} bg-black/60`}>
                                <span className={`text-[10px] font-bold ${currentTheme.textDim} tracking-wider`}>FILE</span>
                                <span className={`text-[10px] font-bold ${currentTheme.textDim} tracking-wider`}>LINES</span>
                                <span className={`text-[10px] font-bold ${currentTheme.textDim} tracking-wider`}>STATEMENTS</span>
                                <span className={`text-[10px] font-bold ${currentTheme.textDim} tracking-wider`}>FUNCTIONS</span>
                                <span className={`text-[10px] font-bold ${currentTheme.textDim} tracking-wider`}>BRANCHES</span>
                            </div>
                            {/* Rows */}
                            {uncoveredFiles.map((file) => (
                                <div
                                    key={file.file}
                                    className={`grid grid-cols-5 gap-2 px-4 py-2 border-b ${currentTheme.borderDim} last:border-b-0 ${currentTheme.bgHover} transition-colors group`}
                                >
                                    <div className="flex items-center gap-2 min-w-0">
                                        <FileCode className={`w-3 h-3 ${currentTheme.textDim} flex-shrink-0`} />
                                        <span className={`text-[10px] font-mono ${currentTheme.textBright} truncate`} title={file.file}>
                                            {file.name}
                                        </span>
                                    </div>
                                    {['lines', 'statements', 'functions', 'branches'].map((metric) => {
                                        const pct = file[metric];
                                        const barColor = getCoverageBarStyle(pct);
                                        return (
                                            <div key={metric} className="flex items-center gap-2">
                                                <div className={`flex-1 h-1.5 ${currentTheme.bg900_30} rounded-full overflow-hidden`}>
                                                    <div
                                                        className="h-full rounded-full transition-all duration-700"
                                                        style={{ width: `${pct}%`, backgroundColor: barColor }}
                                                    />
                                                </div>
                                                <span className={`text-[10px] font-mono ${getCoverageColor(pct).text} w-10 text-right`}>
                                                    {pct}%
                                                </span>
                                            </div>
                                        );
                                    })}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* Footer Link */}
            <div className={`border ${currentTheme.borderDim} bg-black/30 p-4`}>
                <div className="flex items-center gap-2">
                    <div className={`w-1.5 h-1.5 rounded-full ${currentTheme.textDim}`} />
                    <span className={`text-[10px] tracking-wider ${currentTheme.textDim}`}>
                            // DETAILED_HTML_COVERAGE_AVAILABLE_AT /frontend-coverage/index.html
                    </span>
                </div>
            </div>
        </>
    );
}
