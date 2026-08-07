import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, router } from '@inertiajs/react';
import { Terminal, RefreshCw, Trash2, Activity, Clock, AlertTriangle, Layers, Play, CheckCircle, Info, X } from 'lucide-react';
import { useTheme } from '@/Contexts/ThemeContext';
import { useState } from 'react';

const MetricCard = ({ title, value, icon: Icon, theme, valueColor = '' }) => (
    <div className={`border ${theme.border800} bg-black p-6 flex flex-col justify-between h-32`}>
        <div className="flex justify-between items-start">
            <span className={`text-[10px] ${theme.text600} uppercase tracking-[0.2em] font-bold`}>{title}</span>
            <Icon size={16} className={theme.textMuted} />
        </div>
        <div className={`text-3xl font-bold tracking-tight ${valueColor || theme.text}`}>{value}</div>
    </div>
);

const Modal = ({ isOpen, onClose, title, children, theme }) => {
    if (!isOpen) return null;
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md transition-opacity">
            <div className={`relative border ${theme.border800} bg-[#0D0D0D] w-full max-w-4xl max-h-[90vh] flex flex-col shadow-[0_0_15px_rgba(22,163,74,0.15)] rounded-sm overflow-hidden`}>

                {/* Modal Header with glowing accent line */}
                <div className={`absolute top-0 left-0 right-0 h-[2px] ${theme.bg500} opacity-50`}></div>

                <div className={`flex justify-between items-center p-4 border-b ${theme.border800} bg-black/40`}>
                    <div className="flex items-center gap-2">
                        <Terminal size={14} className={theme.textMuted} />
                        <h3 className={`font-mono text-xs font-bold tracking-[0.2em] uppercase ${theme.textBright}`}>{title}</h3>
                    </div>
                    <button
                        onClick={onClose}
                        className={`p-1 rounded ${theme.textMuted} hover:${theme.text} hover:bg-white/5 transition-all`}
                    >
                        <X size={16} />
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto p-0">
                    {children}
                </div>
            </div>
        </div>
    );
};

export default function Queue({ auth, metrics, pending_jobs_list, completed_jobs, failed_jobs, throughput }) {
    const { currentTheme } = useTheme();
    const [activeTab, setActiveTab] = useState('pending');
    const [selectedJob, setSelectedJob] = useState(null);

    const handleRetry = (id) => {
        router.post(route('admin.queue.retry', id), {}, { preserveScroll: true });
    };

    const handleForget = (id) => {
        if (confirm('Are you sure you want to permanently delete this failed job?')) {
            router.delete(route('admin.queue.forget', id), { preserveScroll: true });
        }
    };

    const handleDeletePending = (uuid) => {
        if (confirm('Are you sure you want to delete this pending job?')) {
            router.delete(route('admin.queue.delete-pending', uuid), { preserveScroll: true });
        }
    };

    const handleProcessQueue = () => {
        router.post(route('admin.queue.process'), {}, { preserveScroll: true });
    };

    return (
        <AuthenticatedLayout header={null}>
            <Head title="Admin - Queue Dashboard" />

            <div className={`min-h-[calc(100vh-4rem)] ${currentTheme.bg} font-mono ${currentTheme.selection}`}>

                <nav className={`border-b ${currentTheme.border800} bg-black/90 backdrop-blur sticky top-0 z-50`}>
                    <div className="max-w-7xl mx-auto px-6 h-16 flex justify-between items-center">
                        <div className="flex items-center gap-4">
                            <Terminal className={`w-6 h-6 ${currentTheme.text}`} />
                            <span className={`text-lg font-bold ${currentTheme.text} tracking-wider`}>
                                VAST<span className="opacity-50">ADMIN</span>
                                <span className={`text-xs ml-2 ${currentTheme.textMuted} uppercase`}>[ queue ]</span>
                            </span>
                        </div>
                        <div className="flex items-center gap-4 text-xs font-mono">
                            <Link href={route('admin.dashboard')} className={`${currentTheme.textDim} ${currentTheme.hoverText500} transition-colors`}>DASHBOARD</Link>
                            <Link href={route('admin.settings')} className={`${currentTheme.textDim} ${currentTheme.hoverText500} transition-colors`}>SETTINGS</Link>
                            <Link href={route('admin.wallet')} className={`${currentTheme.textDim} ${currentTheme.hoverText500} transition-colors`}>WALLET</Link>
                            <Link href={route('admin.payouts')} className={`${currentTheme.textDim} ${currentTheme.hoverText500} transition-colors`}>PAYOUTS</Link>
                            <Link href={route('admin.cost-report')} className={`${currentTheme.textDim} ${currentTheme.hoverText500} transition-colors`}>COSTS</Link>
                            <Link href={route('admin.queue')} className={`${currentTheme.text} border-b ${currentTheme.border500} pb-0.5 flex items-center gap-1`}>
                                QUEUE <Activity size={10} />
                            </Link>
                            <Link href={route('dashboard')} className={`${currentTheme.textDim} ${currentTheme.hoverText500} transition-colors`}>← POOL</Link>
                        </div>
                    </div>
                </nav>

                <main className="max-w-7xl mx-auto px-6 py-8">

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                        <MetricCard title="Pending Jobs" value={metrics.pending_jobs} icon={Layers} theme={currentTheme} />
                        <MetricCard title="Avg Processing Time" value={`${metrics.avg_processing_time_ms}ms`} icon={Clock} theme={currentTheme} />
                        <MetricCard title="Failed Jobs" value={metrics.failed_jobs} icon={AlertTriangle} theme={currentTheme} valueColor={metrics.failed_jobs > 0 ? 'text-red-500' : currentTheme.text} />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                        <MetricCard title="Jobs / Second" value={throughput.jobs_per_second} icon={Activity} theme={currentTheme} />
                        <MetricCard title="Jobs / Minute" value={throughput.jobs_per_minute} icon={Activity} theme={currentTheme} />
                        <MetricCard title="Processed (24h)" value={throughput.jobs_24h} icon={Activity} theme={currentTheme} />
                    </div>

                    {/* Tabs */}
                    <div className="flex items-center gap-6 mb-4 border-b border-white/10 pb-2">
                        <button onClick={() => setActiveTab('pending')} className={`text-xs uppercase tracking-widest font-bold transition-colors ${activeTab === 'pending' ? currentTheme.text : currentTheme.textMuted}`}>
                            Pending ({pending_jobs_list?.length || 0})
                        </button>
                        <button onClick={() => setActiveTab('completed')} className={`text-xs uppercase tracking-widest font-bold transition-colors ${activeTab === 'completed' ? currentTheme.text : currentTheme.textMuted}`}>
                            Completed ({completed_jobs?.total || 0})
                        </button>
                        <button onClick={() => setActiveTab('failed')} className={`text-xs uppercase tracking-widest font-bold transition-colors ${(activeTab === 'failed' && failed_jobs.length > 0) ? 'text-red-500' : activeTab === 'failed' ? currentTheme.text : currentTheme.textMuted}`}>
                            Failed ({failed_jobs.length})
                        </button>

                        <div className="ml-auto">
                            {activeTab === 'pending' && (
                                <button
                                    onClick={handleProcessQueue}
                                    className={`text-xs uppercase tracking-widest font-bold px-4 py-2 border ${currentTheme.border800} ${currentTheme.hoverBg900_30} transition-colors flex items-center gap-2`}
                                >
                                    <Play size={14} /> Process 1 Job
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Jobs Tables */}
                    <div className={`border ${currentTheme.border800} bg-black overflow-hidden`}>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className={`text-[10px] uppercase tracking-wider ${currentTheme.text600} bg-black border-b ${currentTheme.border800}`}>
                                    {activeTab === 'pending' && (
                                        <tr>
                                            <th className="px-6 py-4 font-bold">UUID / Class</th>
                                            <th className="px-6 py-4 font-bold">Pushed At</th>
                                            <th className="px-6 py-4 font-bold">Options</th>
                                            <th className="px-6 py-4 font-bold text-right">Actions</th>
                                        </tr>
                                    )}
                                    {activeTab === 'completed' && (
                                        <tr>
                                            <th className="px-6 py-4 font-bold">ID / UUID</th>
                                            <th className="px-6 py-4 font-bold">Job Name</th>
                                            <th className="px-6 py-4 font-bold">Processing Time</th>
                                            <th className="px-6 py-4 font-bold">Handled At</th>
                                            <th className="px-6 py-4 font-bold text-right">Actions</th>
                                        </tr>
                                    )}
                                    {activeTab === 'failed' && (
                                        <tr>
                                            <th className="px-6 py-4 font-bold">ID</th>
                                            <th className="px-6 py-4 font-bold">Queue / Job</th>
                                            <th className="px-6 py-4 font-bold">Exception Message</th>
                                            <th className="px-6 py-4 font-bold">Failed At</th>
                                            <th className="px-6 py-4 font-bold text-right">Actions</th>
                                        </tr>
                                    )}
                                </thead>
                                <tbody>
                                    {/* Pending Jobs Body */}
                                    {activeTab === 'pending' && (
                                        pending_jobs_list?.length === 0 ? (
                                            <tr><td colSpan="4" className={`px-6 py-8 text-center ${currentTheme.textMuted}`}>NO PENDING JOBS</td></tr>
                                        ) : (
                                            pending_jobs_list?.map((job, idx) => (
                                                <tr key={job.uuid || idx} className={`border-b ${currentTheme.border800} ${currentTheme.hoverBg900_30}`}>
                                                    <td className="px-6 py-4">
                                                        <div className={`font-mono ${currentTheme.textMuted}`}>{job.uuid || 'N/A'}</div>
                                                        <div className={currentTheme.text}>{job.displayName}</div>
                                                    </td>
                                                    <td className={`px-6 py-4 font-mono ${currentTheme.textMuted}`}>{job.pushedAt ? new Date(job.pushedAt).toLocaleString() : 'N/A'}</td>
                                                    <td className={`px-6 py-4 font-mono ${currentTheme.textDim}`}>
                                                        {`Tries: ${job.maxTries || '-'} | Timeout: ${job.timeout || '-'}`}
                                                    </td>
                                                    <td className="px-6 py-4 text-right">
                                                        <div className="flex justify-end gap-3">
                                                            <button title="View Details" onClick={() => setSelectedJob({ type: 'pending', data: job })} className={`${currentTheme.textDim} hover:${currentTheme.text} transition-colors`}>
                                                                <Info size={14} />
                                                            </button>
                                                            {job.uuid && (
                                                                <button title="Delete pending job" onClick={() => handleDeletePending(job.uuid)} className="text-red-900 hover:text-red-500 transition-colors">
                                                                    <Trash2 size={14} />
                                                                </button>
                                                            )}
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))
                                        )
                                    )}

                                    {/* Completed Jobs Body */}
                                    {activeTab === 'completed' && (
                                        completed_jobs?.data?.length === 0 ? (
                                            <tr><td colSpan="5" className={`px-6 py-8 text-center ${currentTheme.textMuted}`}>NO COMPLETED JOBS</td></tr>
                                        ) : (
                                            completed_jobs?.data?.map((job) => (
                                                <tr key={job.id} className={`border-b ${currentTheme.border800} ${currentTheme.hoverBg900_30}`}>
                                                    <td className={`px-6 py-4 font-mono ${currentTheme.textDim}`}>#{job.id} <br /><span className="text-[10px] opacity-50">{job.uuid}</span></td>
                                                    <td className={`px-6 py-4 ${currentTheme.text}`}>{job.job_name}</td>
                                                    <td className={`px-6 py-4 font-mono ${currentTheme.textDim}`}>{job.processing_time_ms ? `${job.processing_time_ms}ms` : 'N/A'}</td>
                                                    <td className={`px-6 py-4 font-mono ${currentTheme.textMuted}`}>{new Date(job.handled_at).toLocaleString()}</td>
                                                    <td className="px-6 py-4 text-right">
                                                        <button title="View Details" onClick={() => setSelectedJob({ type: 'completed', data: job })} className={`${currentTheme.textDim} hover:${currentTheme.text} transition-colors`}>
                                                            <Info size={14} />
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))
                                        )
                                    )}

                                    {/* Failed Jobs Body */}
                                    {activeTab === 'failed' && (
                                        failed_jobs?.length === 0 ? (
                                            <tr><td colSpan="5" className={`px-6 py-8 text-center ${currentTheme.textMuted}`}>NO FAILED JOBS</td></tr>
                                        ) : (
                                            failed_jobs?.map((job) => (
                                                <tr key={job.id} className={`border-b ${currentTheme.border800} ${currentTheme.hoverBg900_30}`}>
                                                    <td className={`px-6 py-4 font-mono ${currentTheme.textMuted}`}>#{job.id}</td>
                                                    <td className="px-6 py-4">
                                                        <div className={currentTheme.textDim}>{job.queue}</div>
                                                        <div className="text-[10px] opacity-70 mt-1 max-w-xs truncate" title={job.payload}>{job.payload.substring(0, 100)}...</div>
                                                    </td>
                                                    <td className={`px-6 py-4 ${currentTheme.text500} max-w-md truncate`} title={job.exception.split('\n')[0]}>
                                                        {job.exception.split('\n')[0]}
                                                    </td>
                                                    <td className={`px-6 py-4 font-mono ${currentTheme.textMuted}`}>{new Date(job.failed_at).toLocaleString()}</td>
                                                    <td className="px-6 py-4 text-right">
                                                        <div className="flex justify-end gap-3">
                                                            <button title="View Details" onClick={() => setSelectedJob({ type: 'failed', data: job })} className={`${currentTheme.textDim} hover:${currentTheme.text} transition-colors`}>
                                                                <Info size={14} />
                                                            </button>
                                                            <button onClick={() => handleRetry(job.id)} className={`${currentTheme.textDim} hover:${currentTheme.text} transition-colors`} title="Retry Job">
                                                                <RefreshCw size={14} />
                                                            </button>
                                                            <button onClick={() => handleForget(job.id)} className={`text-red-900 hover:text-red-500 transition-colors`} title="Delete Job">
                                                                <Trash2 size={14} />
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))
                                        )
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* Pagination for Completed Jobs */}
                    {activeTab === 'completed' && completed_jobs?.links?.length > 3 && (
                        <div className="mt-4 flex gap-1 justify-center">
                            {completed_jobs.links.map((link, idx) => (
                                <Link
                                    key={idx}
                                    href={link.url || '#'}
                                    className={`px-3 py-1 text-xs border ${currentTheme.border800} ${link.active ? currentTheme.text : currentTheme.textMuted} ${link.active ? currentTheme.bg900_30 : 'hover:bg-white/5'}`}
                                    dangerouslySetInnerHTML={{ __html: link.label }}
                                />
                            ))}
                        </div>
                    )}
                </main>
            </div>

            {/* Job Details Modal */}
            <Modal isOpen={!!selectedJob} onClose={() => setSelectedJob(null)} title="Job Details" theme={currentTheme}>
                {selectedJob && (
                    <div className={`font-mono text-xs ${currentTheme.textDim}`}>
                        {/* Terminal Header Bar */}
                        <div className={`px-6 py-3 border-b ${currentTheme.border800} bg-black flex items-center justify-between`}>
                            <span className={`tracking-[0.2em] uppercase font-bold text-[10px] ${selectedJob.type === 'failed' ? 'text-red-500' : currentTheme.text}`}>
                                {selectedJob.type === 'pending' ? 'STATUS: PENDING_JOB' : selectedJob.type === 'completed' ? 'STATUS: COMPLETED_JOB' : 'STATUS: FAILED_JOB'}
                            </span>
                            <span className={`text-[10px] ${currentTheme.textMuted}`}>
                                ID: {selectedJob.data.id || 'N/A'}
                            </span>
                        </div>

                        {/* Metadata Grid */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-px bg-black/50 border-b border-white/5">
                            {selectedJob.data.uuid && (
                                <div className="p-4 bg-[#0D0D0D]">
                                    <div className={`text-[10px] uppercase tracking-widest ${currentTheme.textMuted} mb-1`}>UUID</div>
                                    <div className={`${currentTheme.text} font-bold break-all`}>{selectedJob.data.uuid}</div>
                                </div>
                            )}

                            {(selectedJob.data.job_name || selectedJob.data.displayName) && (
                                <div className="p-4 bg-[#0D0D0D]">
                                    <div className={`text-[10px] uppercase tracking-widest ${currentTheme.textMuted} mb-1`}>Module / Class</div>
                                    <div className={`${currentTheme.textBright}`}>{selectedJob.data.job_name || selectedJob.data.displayName}</div>
                                </div>
                            )}

                            {selectedJob.data.queue && (
                                <div className="p-4 bg-[#0D0D0D]">
                                    <div className={`text-[10px] uppercase tracking-widest ${currentTheme.textMuted} mb-1`}>Queue Route</div>
                                    <div className={`${currentTheme.text}`}>{selectedJob.data.queue}</div>
                                </div>
                            )}

                            {selectedJob.data.processing_time_ms && (
                                <div className="p-4 bg-[#0D0D0D]">
                                    <div className={`text-[10px] uppercase tracking-widest ${currentTheme.textMuted} mb-1`}>Execution Time</div>
                                    <div className={`${currentTheme.text}`}>{selectedJob.data.processing_time_ms}ms</div>
                                </div>
                            )}

                            {selectedJob.data.handled_at && (
                                <div className="p-4 bg-[#0D0D0D]">
                                    <div className={`text-[10px] uppercase tracking-widest ${currentTheme.textMuted} mb-1`}>Handled Timestamp</div>
                                    <div className={`${currentTheme.text}`}>{new Date(selectedJob.data.handled_at).toLocaleString()}</div>
                                </div>
                            )}

                            {selectedJob.data.failed_at && (
                                <div className="p-4 bg-[#0D0D0D] border-t border-red-900/30">
                                    <div className={`text-[10px] uppercase tracking-widest text-red-500/70 mb-1`}>Failed Timestamp</div>
                                    <div className={`text-red-400 font-bold`}>{new Date(selectedJob.data.failed_at).toLocaleString()}</div>
                                </div>
                            )}
                        </div>

                        {/* Payload / Raw Data */}
                        <div className="p-6 space-y-6">
                            {(selectedJob.data.payload || selectedJob.data.raw) && (
                                <div>
                                    <div className="flex items-center gap-2 mb-2">
                                        <Layers size={12} className={currentTheme.textMuted} />
                                        <span className={`text-[10px] uppercase tracking-widest font-bold ${currentTheme.textMuted}`}>Payload_Data</span>
                                    </div>
                                    <div className={`relative rounded-sm border ${currentTheme.border800} bg-black overflow-hidden`}>
                                        <div className={`absolute top-0 bottom-0 left-0 w-1 ${currentTheme.bg900_30}`}></div>
                                        <pre className={`p-4 pl-6 overflow-x-auto whitespace-pre-wrap text-[11px] leading-relaxed ${currentTheme.textDim}`}>
                                            {typeof selectedJob.data.payload === 'object'
                                                ? JSON.stringify(selectedJob.data.payload, null, 2)
                                                : (selectedJob.data.payload || selectedJob.data.raw)}
                                        </pre>
                                    </div>
                                </div>
                            )}

                            {/* Exception Block */}
                            {selectedJob.data.exception && (
                                <div>
                                    <div className="flex items-center gap-2 mb-2 pt-4 border-t border-red-900/20">
                                        <AlertTriangle size={12} className="text-red-500" />
                                        <span className={`text-[10px] uppercase tracking-widest font-bold text-red-500`}>Stack_Trace</span>
                                    </div>
                                    <div className={`relative rounded-sm border border-red-900/50 bg-[#1a0505] overflow-hidden shadow-[0_0_15px_rgba(220,38,38,0.05)]`}>
                                        <div className={`absolute top-0 bottom-0 left-0 w-1 bg-red-900`}></div>
                                        <pre className={`p-4 pl-6 overflow-x-auto whitespace-pre-wrap text-[11px] leading-relaxed text-red-400/90`}>
                                            {selectedJob.data.exception}
                                        </pre>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </Modal>

        </AuthenticatedLayout>
    );
}
