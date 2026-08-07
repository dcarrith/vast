import React, { useState, useCallback } from 'react';
import { useTheme } from '@/Contexts/ThemeContext';
import { ChevronDown, ChevronRight, FileCode, AlertTriangle, CheckCircle, Clock, Search, Layers, Bug } from 'lucide-react';

export default function Analysis({ analysisData }) {
    const { currentTheme } = useTheme();
    const c = currentTheme.colors;
    const [expandedFiles, setExpandedFiles] = useState({});

    const toggleFile = useCallback((file) => {
        setExpandedFiles(prev => ({ ...prev, [file]: !prev[file] }));
    }, []);

    // Parse analysis data
    const data = analysisData || {};
    const totals = data.totals || { errors: 0, file_errors: 0 };
    const files = data.files || {};
    const metadata = data.metadata || {};

    // Group errors by file
    const fileEntries = Object.entries(files)
        .filter(([, f]) => (f.messages || []).length > 0)
        .map(([path, f]) => ({
            path: path.replace(/^.*\/vast\//, ''),
            fullPath: path,
            errors: f.messages || [],
            count: (f.messages || []).length,
        }))
        .sort((a, b) => b.count - a.count);

    const totalFileErrors = totals.file_errors || 0;
    const filesWithErrors = fileEntries.length;
    const level = metadata.level || 6;
    const analysisTime = metadata.analysisTime || '—';
    const filesScanned = metadata.filesScanned || Object.keys(files).length || '—';

    const statCards = [
        { label: 'TOTAL_ERRORS', value: totalFileErrors, icon: Bug, color: totalFileErrors > 0 ? 'text-red-400' : currentTheme.textBright },
        { label: 'ANALYSIS_LEVEL', value: level, icon: Layers, color: currentTheme.textBright },
        { label: 'FILES_SCANNED', value: filesScanned, icon: Search, color: currentTheme.textBright },
        { label: 'FILES_WITH_ERRORS', value: filesWithErrors, icon: AlertTriangle, color: filesWithErrors > 0 ? 'text-yellow-400' : currentTheme.textBright },
    ];

    const hasData = analysisData && analysisData.totals !== undefined;

    return (
        <>
            {/* Section Header */}
            <div className="flex items-center justify-between mb-6">
                <div className="flex flex-col">
                    <div className="flex items-center gap-2">
                        <div className={`w-2 h-2 rounded-full ${totalFileErrors > 0 ? 'bg-yellow-500' : currentTheme.dotBg} animate-pulse`} />
                        <h1 className={`text-sm font-bold tracking-[0.2em] uppercase ${currentTheme.text}`}>
                            STATIC_ANALYSIS // LARASTAN
                        </h1>
                    </div>
                    <span className={`text-[10px] tracking-wider mt-1 ${currentTheme.textDim}`}>
                        PHPSTAN_LEVEL_{level} // {totalFileErrors === 0 ? 'CLEAN' : `${totalFileErrors}_ERRORS_FOUND`}
                    </span>
                </div>
                <div className={`flex items-center gap-2 px-3 py-1.5 border ${totalFileErrors > 0 ? 'border-yellow-800/30' : `${currentTheme.border800}/30`} bg-black/40`}>
                    <span className={`w-2 h-2 rounded-full ${totalFileErrors > 0 ? 'bg-yellow-500' : currentTheme.dotBg} animate-pulse`} />
                    <span className={`text-[10px] font-bold ${totalFileErrors > 0 ? 'text-yellow-400' : currentTheme.text} tracking-wider`}>
                        {hasData ? 'ANALYSIS_COMPLETE' : 'NO_ANALYSIS_DATA'}
                    </span>
                </div>
            </div>

            {/* Stat Cards */}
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

            {/* Errors by File */}
            {fileEntries.length > 0 ? (
                <div className="mb-8">
                    <div className="flex items-center gap-2 mb-4">
                        <div className={`w-1.5 h-1.5 rounded-full bg-yellow-500 animate-pulse`} />
                        <h2 className={`text-xs font-bold tracking-[0.2em] uppercase ${currentTheme.text}`}>
                            // ERRORS_BY_FILE
                        </h2>
                        <span className={`text-[10px] ${currentTheme.textDim} ml-auto`}>
                            [{filesWithErrors}_FILES]
                        </span>
                    </div>

                    <div className={`border ${currentTheme.border800}/30 bg-black/50`}>
                        {/* Header */}
                        <div className={`grid grid-cols-12 gap-2 px-4 py-2 border-b ${currentTheme.tableRowBorder} bg-black/60`}>
                            <span className={`col-span-8 text-[10px] font-bold ${currentTheme.textDim} tracking-wider`}>FILE</span>
                            <span className={`col-span-2 text-[10px] font-bold ${currentTheme.textDim} tracking-wider text-center`}>LINE</span>
                            <span className={`col-span-2 text-[10px] font-bold ${currentTheme.textDim} tracking-wider text-right`}>ERRORS</span>
                        </div>

                        {fileEntries.map((entry) => {
                            const isExpanded = expandedFiles[entry.path];
                            return (
                                <div key={entry.path}>
                                    {/* File row */}
                                    <button
                                        onClick={() => toggleFile(entry.path)}
                                        className={`w-full grid grid-cols-12 gap-2 px-4 py-2.5 border-b ${currentTheme.borderDim} ${currentTheme.tableRowHover} transition-colors cursor-pointer`}
                                    >
                                        <span className={`col-span-8 text-[11px] font-mono ${currentTheme.textBright} tracking-wider flex items-center gap-2 text-left`}>
                                            {isExpanded
                                                ? <ChevronDown className={`w-3 h-3 ${currentTheme.textDim} flex-shrink-0`} />
                                                : <ChevronRight className={`w-3 h-3 ${currentTheme.textDim} flex-shrink-0`} />
                                            }
                                            <FileCode className={`w-3.5 h-3.5 text-yellow-500 flex-shrink-0`} />
                                            <span className="truncate">{entry.path}</span>
                                        </span>
                                        <span className={`col-span-2 text-[11px] font-mono ${currentTheme.textDim} text-center`}>—</span>
                                        <span className={`col-span-2 text-[11px] font-mono font-bold text-yellow-400 text-right`}>
                                            {entry.count}
                                        </span>
                                    </button>

                                    {/* Expanded errors */}
                                    {isExpanded && entry.errors.map((err, i) => (
                                        <div
                                            key={i}
                                            className={`grid grid-cols-12 gap-2 px-4 py-2 pl-12 border-b ${currentTheme.borderDim} bg-black/30 last:border-b-0`}
                                        >
                                            <span className={`col-span-8 text-[10px] font-mono text-red-400 flex items-start gap-2`}>
                                                <Bug className="w-3 h-3 text-red-500 flex-shrink-0 mt-0.5" />
                                                <span>{err.message}</span>
                                            </span>
                                            <span className={`col-span-2 text-[10px] font-mono ${currentTheme.textDim} text-center`}>
                                                {err.line || '?'}
                                            </span>
                                            <span className={`col-span-2 text-[10px] font-mono ${currentTheme.textMuted} text-right`}>
                                                L{err.line || '?'}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            );
                        })}
                    </div>
                </div>
            ) : hasData ? (
                <div className={`mb-8 border ${currentTheme.border800}/30 bg-black/30 p-6 text-center`}>
                    <CheckCircle className={`w-8 h-8 ${currentTheme.text} mx-auto mb-3`} />
                    <p className={`${currentTheme.text} text-sm font-bold tracking-wider`}>✅ ZERO_ERRORS_DETECTED</p>
                    <p className={`${currentTheme.textMuted} text-[10px] mt-2 tracking-wider`}>
                        ALL_FILES_PASS_STATIC_ANALYSIS_AT_LEVEL_{level}
                    </p>
                </div>
            ) : (
                <div className={`mb-8 border ${currentTheme.borderDim} bg-black/30 p-6 text-center`}>
                    <Search className={`w-8 h-8 ${currentTheme.textMuted} mx-auto mb-3`} />
                    <p className={`${currentTheme.textDim} text-sm font-bold tracking-wider`}>NO_ANALYSIS_DATA</p>
                    <p className={`${currentTheme.textMuted} text-[10px] mt-2 tracking-wider`}>
                        RUN_ANALYZE.SH_TO_GENERATE_REPORT
                    </p>
                </div>
            )}

            {/* Analysis Info Footer */}
            {hasData && (
                <div className={`border ${currentTheme.borderDim} bg-black/30 p-4`}>
                    <div className="flex items-center gap-2">
                        <div className={`w-1.5 h-1.5 rounded-full ${currentTheme.textDim}`} />
                        <span className={`text-[10px] tracking-wider ${currentTheme.textDim}`}>
                            // ENGINE: LARASTAN/PHPSTAN // LEVEL: {level} // RUN: ./analyze.sh
                        </span>
                    </div>
                </div>
            )}
        </>
    );
}
