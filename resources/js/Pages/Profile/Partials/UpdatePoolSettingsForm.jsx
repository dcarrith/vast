import { useState } from 'react';
import InputError from '@/Components/InputError';
import InputLabel from '@/Components/InputLabel';
import PrimaryButton from '@/Components/PrimaryButton';
import TextInput from '@/Components/TextInput';
import { Link, useForm, usePage } from '@inertiajs/react';
import { Transition } from '@headlessui/react';
import { useTheme } from '@/Contexts/ThemeContext';

export default function UpdatePoolSettingsForm({ className = '' }) {
    const user = usePage().props.auth.user;
    const sessionLifetime = usePage().props.sessionLifetime;
    const { currentTheme } = useTheme();

    const { data, setData, patch, errors, processing, recentlySuccessful } = useForm({
        difficulty: user.difficulty || 18,
        payout_frequency: user.payout_frequency || 'DAILY',
        min_payout: user.min_payout || 0.01,
    });

    const sessionForm = useForm({
        session_lifetime: sessionLifetime || 120,
    });

    const submit = (e) => {
        e.preventDefault();
        patch(route('profile.pool-settings.update'));
    };

    const submitSessionLifetime = (e) => {
        e.preventDefault();
        sessionForm.patch(route('profile.session-lifetime.update'));
    };

    const SESSION_OPTIONS = [
        { value: 120, label: '2 HOURS', desc: 'DEFAULT // RECOMMENDED' },
        { value: 480, label: '8 HOURS', desc: 'EXTENDED_WORKDAY' },
        { value: 1440, label: '24 HOURS', desc: 'FULL_CYCLE' },
        { value: 10080, label: '7 DAYS', desc: 'WEEKLY_PERSISTENCE' },
        { value: 43200, label: '30 DAYS', desc: 'MAX_RETENTION' },
    ];

    const isHighRisk = sessionForm.data.session_lifetime > 1440;

    return (
        <section className={className}>
            <header className={`border-b ${currentTheme.border800} pb-4 mb-6`}>
                <div className="flex items-center justify-between mb-2">
                    <span className={`text-xs ${currentTheme.textMuted} tracking-tighter`}>SYS_VER: 2.0.4-STABLE</span>
                    <div className="flex gap-1">
                        <div className={`w-2 h-2 ${currentTheme.dotBg} animate-pulse`}></div>
                        <span className={`text-[10px] ${currentTheme.text}`}>LINK_ESTABLISHED</span>
                    </div>
                </div>
                <h2 className={`text-xl font-bold tracking-[0.2em] ${currentTheme.text} uppercase terminal-glow`}>
                    &gt; POOLING_PROTOCOL_SETTINGS
                </h2>
                <div className="flex items-start gap-2 mt-4">
                    <span className={`${currentTheme.bg500} text-black px-1 text-xs font-bold mt-0.5`}>INFO</span>
                    <p className={`text-sm leading-relaxed ${currentTheme.textBright} opacity-90 uppercase tracking-tight`}>
                        Configure your farmer difficulty and payout preferences.
                        Changes require network synchronization.
                    </p>
                </div>
            </header>

            <form onSubmit={submit} className="space-y-6">
                {/* Difficulty */}
                <div className="space-y-2 group">
                    <InputLabel htmlFor="difficulty" value="DIFFICULTY" className={`${currentTheme.text} tracking-widest uppercase flex items-center gap-2`} />
                    <div className="relative">
                        <TextInput
                            id="difficulty"
                            type="number"
                            className="w-full font-mono"
                            value={data.difficulty}
                            onChange={(e) => setData('difficulty', e.target.value)}
                            required
                        />
                        <span className={`absolute right-3 top-1/2 -translate-y-1/2 text-[10px] ${currentTheme.text} opacity-40`}>INT_32</span>
                    </div>
                    <InputError className="mt-2" message={errors.difficulty} />
                    <p className={`text-[10px] ${currentTheme.text600} uppercase tracking-tighter`}>Adjusts challenge intensity for block proofs.</p>
                </div>

                {/* Payout Frequency */}
                <div className="space-y-2">
                    <InputLabel htmlFor="payout_frequency" value="PAYOUT_FREQUENCY" className={`${currentTheme.text} tracking-widest uppercase flex items-center gap-2`} />
                    <div className="relative">
                        <select
                            id="payout_frequency"
                            className={`w-full bg-black border-2 ${currentTheme.border800} ${currentTheme.text} px-4 py-3 font-mono appearance-none ${currentTheme.focusRing} rounded-none cursor-pointer uppercase`}
                            value={data.payout_frequency}
                            onChange={(e) => setData('payout_frequency', e.target.value)}
                        >
                            <option value="INSTANT" className={`bg-black ${currentTheme.text}`}>INSTANT</option>
                            <option value="DAILY" className={`bg-black ${currentTheme.text}`}>DAILY</option>
                            <option value="WEEKLY" className={`bg-black ${currentTheme.text}`}>WEEKLY</option>
                        </select>
                        <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none">
                            <span className={`${currentTheme.text} text-xs`}>▼</span>
                        </div>
                    </div>
                    <InputError className="mt-2" message={errors.payout_frequency} />
                    <p className={`text-[10px] ${currentTheme.text600} uppercase tracking-tighter`}>Sets the interval for reward distribution to local wallet.</p>
                </div>

                {/* Min Payout */}
                <div className="space-y-2 group">
                    <InputLabel htmlFor="min_payout" value="MIN_PAYOUT (XCH)" className={`${currentTheme.text} tracking-widest uppercase flex items-center gap-2`} />
                    <div className="relative">
                        <TextInput
                            id="min_payout"
                            type="number"
                            step="0.01"
                            className="w-full font-mono"
                            value={data.min_payout}
                            onChange={(e) => setData('min_payout', e.target.value)}
                            required
                        />
                        <span className={`absolute right-3 top-1/2 -translate-y-1/2 text-[10px] ${currentTheme.text} opacity-40`}>FLOAT_64</span>
                    </div>
                    <InputError className="mt-2" message={errors.min_payout} />
                    <p className={`text-[10px] ${currentTheme.text600} uppercase tracking-tighter`}>Minimum accumulation threshold for transaction trigger.</p>
                </div>

                {/* Technical Footer Decoration */}
                <div className={`pt-4 opacity-20 text-[10px] space-y-1 font-mono ${currentTheme.text} border-t ${currentTheme.borderDim} mt-8`}>
                    <p>&gt; FETCHING_NETWORK_LOAD... [OK]</p>
                    <p>&gt; CHECKING_NODE_STABILITY... [100%]</p>
                    <p>&gt; WAITING_FOR_USER_INPUT_</p>
                </div>

                <div className="flex items-center gap-4">
                    <button
                        type="submit"
                        disabled={processing}
                        className={`w-full border-2 ${currentTheme.border500} ${currentTheme.bg500_10} ${currentTheme.bgHover500} ${currentTheme.text} p-4 transition-all uppercase tracking-[0.3em] font-bold text-sm relative group overflow-hidden`}
                    >
                        <span className="relative z-10">[ COMMIT_CHANGES // SAVE_CONFIG ]</span>
                        <div className={`absolute top-0 right-0 w-2 h-2 border-t border-r ${currentTheme.border500}`}></div>
                        <div className={`absolute bottom-0 left-0 w-2 h-2 border-b border-l ${currentTheme.border500}`}></div>
                    </button>

                    <Transition
                        show={recentlySuccessful}
                        enter="transition ease-in-out"
                        enterFrom="opacity-0"
                        leave="transition ease-in-out"
                        leaveTo="opacity-0"
                    >
                        <p className={`text-sm ${currentTheme.textBright} font-mono`}>[ SAVED ]</p>
                    </Transition>
                </div>
            </form>

            {/* Session Timeout — Separate form */}
            <form onSubmit={submitSessionLifetime} className={`mt-8 pt-6 border-t ${currentTheme.border800} space-y-4`}>
                <h3 className={`text-sm font-bold tracking-[0.2em] ${currentTheme.text} uppercase`}>
                    &gt; SESSION_TIMEOUT
                </h3>

                <div className="space-y-2">
                    <InputLabel htmlFor="session_lifetime" value="LOGIN_PERSISTENCE" className={`${currentTheme.text} tracking-widest uppercase flex items-center gap-2`} />
                    <div className="relative">
                        <select
                            id="session_lifetime"
                            className={`w-full bg-black border-2 ${currentTheme.border800} ${currentTheme.text} px-4 py-3 font-mono appearance-none ${currentTheme.focusRing} rounded-none cursor-pointer uppercase`}
                            value={sessionForm.data.session_lifetime}
                            onChange={(e) => sessionForm.setData('session_lifetime', parseInt(e.target.value))}
                        >
                            {SESSION_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value} className={`bg-black ${currentTheme.text}`}>
                                    {opt.label} // {opt.desc}
                                </option>
                            ))}
                        </select>
                        <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none">
                            <span className={`${currentTheme.text} text-xs`}>▼</span>
                        </div>
                    </div>
                    <InputError className="mt-2" message={sessionForm.errors.session_lifetime} />
                    <p className={`text-[10px] ${currentTheme.text600} uppercase tracking-tighter`}>
                        Duration before automatic session termination.
                    </p>
                </div>

                {/* Security Warning */}
                {isHighRisk && (
                    <div className="flex items-start gap-2 p-3 border border-yellow-500/40 bg-yellow-500/5">
                        <span className="bg-yellow-500 text-black px-1 text-xs font-bold mt-0.5 shrink-0">WARN</span>
                        <p className="text-xs text-yellow-400/90 uppercase tracking-tight font-mono leading-relaxed">
                            Extended session persistence increases exposure risk.
                            Unauthorized access to this device could compromise your farming account.
                            Only enable on trusted, secured hardware.
                        </p>
                    </div>
                )}

                <div className="flex items-center gap-4">
                    <button
                        type="submit"
                        disabled={sessionForm.processing}
                        className={`w-full border-2 ${currentTheme.border500} ${currentTheme.bg500_10} ${currentTheme.bgHover500} ${currentTheme.text} p-3 transition-all uppercase tracking-[0.3em] font-bold text-xs relative group overflow-hidden`}
                    >
                        <span className="relative z-10">[ UPDATE_SESSION_CONFIG ]</span>
                        <div className={`absolute top-0 right-0 w-2 h-2 border-t border-r ${currentTheme.border500}`}></div>
                        <div className={`absolute bottom-0 left-0 w-2 h-2 border-b border-l ${currentTheme.border500}`}></div>
                    </button>

                    <Transition
                        show={sessionForm.recentlySuccessful}
                        enter="transition ease-in-out"
                        enterFrom="opacity-0"
                        leave="transition ease-in-out"
                        leaveTo="opacity-0"
                    >
                        <p className={`text-sm ${currentTheme.textBright} font-mono`}>[ SAVED ]</p>
                    </Transition>
                </div>
            </form>
        </section>
    );
}

