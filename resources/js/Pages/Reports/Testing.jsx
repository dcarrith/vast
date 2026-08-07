import React from 'react';
import { Head, router } from '@inertiajs/react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { useTheme } from '@/Contexts/ThemeContext';
import Coverage from './Coverage';
import Security from './Security';
import Analysis from './Analysis';
import Frontend from './Frontend';
import Vulnerabilities from './Vulnerabilities';
import Pentest from './Pentest';
import { Shield, ShieldAlert, Search, Code, Radar, Target } from 'lucide-react';

const TABS = [
    { key: 'coverage', label: 'BACKEND', icon: Shield },
    { key: 'frontend', label: 'FRONTEND', icon: Code },
    { key: 'analysis', label: 'ANALYSIS', icon: Search },
    { key: 'security', label: 'SECURITY', icon: ShieldAlert },
    { key: 'vulnerabilities', label: 'VULNS', icon: Radar },
    { key: 'pentest', label: 'PENTEST', icon: Target },
];

export default function Testing({ reportData, coverageStats, coverageHistory, scanData, analysisData, frontendData, vulnScanData, pentestData, activeTab: serverTab }) {
    const { currentTheme } = useTheme();
    const c = currentTheme.colors;

    const activeTab = serverTab || 'coverage';

    const switchTab = (key) => {
        router.visit(`/testing/${key}`, {
            preserveState: true,
            preserveScroll: true,
            only: ['reportData', 'coverageStats', 'coverageHistory', 'scanData', 'analysisData', 'frontendData', 'vulnScanData', 'pentestData', 'activeTab'],
        });
    };

    return (
        <AuthenticatedLayout>
            <Head title="Testing" />

            <div className="py-6 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto font-mono">
                {/* Tab Bar */}
                <div className={`flex items-center gap-0 mb-6 border-b ${currentTheme.borderDim}`}>
                    {TABS.map((tab) => {
                        const isActive = activeTab === tab.key;
                        const TabIcon = tab.icon;
                        return (
                            <button
                                key={tab.key}
                                onClick={() => switchTab(tab.key)}
                                className={`
                                    flex items-center gap-2 px-5 py-3
                                    text-[11px] font-bold tracking-[0.2em] uppercase
                                    transition-all duration-200 border-b-2
                                    ${isActive
                                        ? `${currentTheme.textBright} border-current`
                                        : `${currentTheme.textMuted} border-transparent hover:${currentTheme.textDim}`
                                    }
                                `}
                                style={isActive ? { textShadow: `0 0 10px ${c.glow}` } : {}}
                            >
                                <TabIcon className={`w-3.5 h-3.5 ${isActive ? currentTheme.text : currentTheme.textMuted}`} />
                                {tab.label}
                            </button>
                        );
                    })}

                    {/* Status indicator */}
                    <div className="ml-auto flex items-center gap-2 px-3 py-1.5">
                        <span className={`w-1.5 h-1.5 rounded-full ${currentTheme.dotBg} animate-pulse`} />
                        <span className={`text-[9px] ${currentTheme.textDim} tracking-wider`}>
                            SYSTEM_DIAGNOSTICS
                        </span>
                    </div>
                </div>

                {/* Tab Content */}
                {activeTab === 'coverage' && (
                    <Coverage
                        reportData={reportData}
                        coverageStats={coverageStats}
                        coverageHistory={coverageHistory}
                    />
                )}
                {activeTab === 'security' && (
                    <Security scanData={scanData} />
                )}
                {activeTab === 'analysis' && (
                    <Analysis analysisData={analysisData} />
                )}
                {activeTab === 'frontend' && (
                    <Frontend frontendData={frontendData} />
                )}
                {activeTab === 'vulnerabilities' && (
                    <Vulnerabilities vulnScanData={vulnScanData} />
                )}
                {activeTab === 'pentest' && (
                    <Pentest pentestData={pentestData} />
                )}
            </div>
        </AuthenticatedLayout>
    );
}
