import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, useForm } from '@inertiajs/react';
import { Terminal, Save, Settings as SettingsIcon, ArrowLeft, Activity } from 'lucide-react';
import { useState } from 'react';
import { useTheme } from '@/Contexts/ThemeContext';

const InputField = ({ label, name, type = 'text', help, value, onChange, theme, ...props }) => (
    <div className="flex flex-col gap-1">
        <label className={`text-[10px] ${theme.text600} uppercase tracking-[0.2em] font-bold`}>{label}</label>
        <input
            type={type}
            value={value}
            onChange={onChange}
            className={`bg-black border ${theme.inputBorder} ${theme.inputText} font-mono text-sm px-4 py-2.5 ${theme.focusBorder} focus:outline-none focus:ring-0 transition-colors rounded-none`}
            {...props}
        />
        {help && <span className={`text-[10px] ${theme.textMuted} font-mono`}>{help}</span>}
    </div>
);

export default function Settings({ auth, settings, timezones }) {
    const { currentTheme } = useTheme();
    const { data, setData, post, processing, recentlySuccessful } = useForm({
        pool_fee: settings.pool_fee ?? 0.01,
        payout_time: settings.payout_time ?? '00:00',
        payout_timezone: settings.payout_timezone ?? 'UTC',
        min_payout_amount: settings.min_payout_amount ?? 100000000,
        pool_name: settings.pool_name ?? '',
        pool_description: settings.pool_description ?? '',
    });

    const submit = (e) => {
        e.preventDefault();
        post(route('admin.settings.update'));
    };

    return (
        <AuthenticatedLayout header={null}>
            <Head title="Admin Settings" />

            <div className={`min-h-screen ${currentTheme.bg} font-mono ${currentTheme.selection}`}>

                {/* Admin Navbar */}
                <nav className={`border-b ${currentTheme.border800} bg-black/90 backdrop-blur sticky top-0 z-50`}>
                    <div className="max-w-7xl mx-auto px-6 h-16 flex justify-between items-center">
                        <div className="flex items-center gap-4">
                            <Terminal className={`w-6 h-6 ${currentTheme.text}`} />
                            <span className={`text-lg font-bold ${currentTheme.text} tracking-wider`}>
                                VAST<span className="opacity-50">ADMIN</span>
                                <span className={`text-xs ml-2 ${currentTheme.textMuted} uppercase`}>[ settings ]</span>
                            </span>
                        </div>
                        <div className="flex items-center gap-4 text-xs font-mono">
                            <Link href={route('admin.dashboard')} className={`${currentTheme.textDim} ${currentTheme.hoverText500} transition-colors`}>DASHBOARD</Link>
                            <Link href={route('admin.settings')} className={`${currentTheme.text} border-b ${currentTheme.border500} pb-0.5`}>SETTINGS</Link>
                            <Link href={route('admin.wallet')} className={`${currentTheme.textDim} ${currentTheme.hoverText500} transition-colors`}>WALLET</Link>
                            <Link href={route('admin.payouts')} className={`${currentTheme.textDim} ${currentTheme.hoverText500} transition-colors`}>PAYOUTS</Link>
                            <Link href={route('admin.cost-report')} className={`${currentTheme.textDim} ${currentTheme.hoverText500} transition-colors`}>COSTS</Link>
                            <Link href={route('admin.queue')} className={`${currentTheme.textDim} ${currentTheme.hoverText500} transition-colors flex items-center gap-1`}>
                                QUEUE <Activity size={10} />
                            </Link>
                            <Link href={route('dashboard')} className={`${currentTheme.textMuted} ${currentTheme.hoverText500} transition-colors`}>← POOL</Link>
                        </div>
                    </div>
                </nav>

                <main className="max-w-4xl mx-auto px-6 py-8">

                    {/* Success Banner */}
                    {recentlySuccessful && (
                        <div className={`mb-6 border ${currentTheme.border500} ${currentTheme.bg900_20} p-4 ${currentTheme.text} text-xs font-mono flex items-center gap-2`}>
                            <div className={`w-2 h-2 ${currentTheme.bg500} rounded-full`} />
                            SETTINGS SAVED SUCCESSFULLY
                        </div>
                    )}

                    <form onSubmit={submit}>

                        {/* Pool Settings */}
                        <div className={`border ${currentTheme.border800} bg-black p-6 mb-6`}>
                            <h3 className={`text-xs ${currentTheme.text} tracking-[0.2em] uppercase font-bold mb-6 flex items-center gap-2`}>
                                <SettingsIcon size={14} /> POOL CONFIGURATION
                            </h3>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <InputField
                                    label="Pool Name"
                                    name="pool_name"
                                    value={data.pool_name}
                                    onChange={(e) => setData('pool_name', e.target.value)}
                                    theme={currentTheme}
                                    placeholder="Vast.Farm"
                                />
                                <InputField
                                    label="Pool Fee"
                                    name="pool_fee"
                                    type="number"
                                    value={data.pool_fee}
                                    onChange={(e) => setData('pool_fee', parseFloat(e.target.value))}
                                    theme={currentTheme}
                                    step="0.001"
                                    min="0"
                                    max="1"
                                    help={`Current: ${(data.pool_fee * 100).toFixed(1)}%`}
                                />
                            </div>

                            <div className="mt-6">
                                <InputField
                                    label="Pool Description"
                                    name="pool_description"
                                    value={data.pool_description}
                                    onChange={(e) => setData('pool_description', e.target.value)}
                                    theme={currentTheme}
                                    placeholder="A high-performance Chia farming pool"
                                />
                            </div>
                        </div>

                        {/* Payout Settings */}
                        <div className={`border ${currentTheme.border800} bg-black p-6 mb-6`}>
                            <h3 className={`text-xs ${currentTheme.text} tracking-[0.2em] uppercase font-bold mb-6 flex items-center gap-2`}>
                                <SettingsIcon size={14} /> PAYOUT SCHEDULE
                            </h3>

                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                <InputField
                                    label="Payout Time"
                                    name="payout_time"
                                    type="time"
                                    value={data.payout_time}
                                    onChange={(e) => setData('payout_time', e.target.value)}
                                    theme={currentTheme}
                                    help="Time of daily payout"
                                />
                                <div className="flex flex-col gap-1">
                                    <label className={`text-[10px] ${currentTheme.text600} uppercase tracking-[0.2em] font-bold`}>TIMEZONE</label>
                                    <select
                                        value={data.payout_timezone}
                                        onChange={(e) => setData('payout_timezone', e.target.value)}
                                        className={`bg-black border ${currentTheme.inputBorder} ${currentTheme.inputText} font-mono text-sm px-4 py-2.5 ${currentTheme.focusBorder} focus:outline-none focus:ring-0 rounded-none`}
                                    >
                                        {(timezones ?? []).map((tz) => (
                                            <option key={tz} value={tz}>{tz}</option>
                                        ))}
                                    </select>
                                </div>
                                <InputField
                                    label="Min Payout (mojos)"
                                    name="min_payout_amount"
                                    type="number"
                                    value={data.min_payout_amount}
                                    onChange={(e) => setData('min_payout_amount', parseFloat(e.target.value))}
                                    theme={currentTheme}
                                    min="0"
                                    help={`= ${(data.min_payout_amount / 1e12).toFixed(6)} XCH`}
                                />
                            </div>
                        </div>

                        {/* Submit */}
                        <div className="flex justify-end">
                            <button
                                type="submit"
                                disabled={processing}
                                className={`flex items-center gap-2 px-6 py-3 bg-black border ${currentTheme.border500} ${currentTheme.text} ${currentTheme.bgHover500} transition-colors font-mono text-sm uppercase tracking-wider disabled:opacity-50`}
                            >
                                <Save size={14} />
                                {processing ? 'SAVING...' : 'SAVE SETTINGS'}
                            </button>
                        </div>
                    </form>
                </main>
            </div>
        </AuthenticatedLayout>
    );
}
