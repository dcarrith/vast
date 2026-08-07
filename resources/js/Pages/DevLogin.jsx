import { Head, Link, useForm } from '@inertiajs/react';
import { useTheme } from '@/Contexts/ThemeContext';
import { User, Shield, Zap } from 'lucide-react';

export default function DevLogin({ farmers }) {
    const { currentTheme } = useTheme();
    const { post, processing } = useForm({});

    const handleLogin = (launcherId) => {
        post(route('dev.login.submit', { launcher_id: launcherId }));
    };

    return (
        <div className={`min-h-screen flex flex-col items-center justify-center ${currentTheme.bg} transition-colors duration-500`}>
            <Head title="Dev Login" />

            <div className={`w-full max-w-4xl p-8 rounded-lg border ${currentTheme.accent} border-opacity-30 bg-black/40 backdrop-blur-md`}>
                <div className="text-center mb-8">
                    <h1 className="text-3xl font-black text-white uppercase tracking-tighter mb-2">
                        <span className="text-red-500">DEV</span> ENVIRONMENT
                    </h1>
                    <p className="text-white/50 text-sm uppercase tracking-widest">Select a seeded farmer to simulate login</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {farmers.map((farmer) => (
                        <button
                            key={farmer.launcher_id}
                            onClick={() => handleLogin(farmer.launcher_id)}
                            disabled={processing}
                            className={`p-4 rounded border border-white/5 bg-white/5 hover:bg-white/10 hover:border-opacity-50 hover:${currentTheme.accent} transition-all text-left group relative overflow-hidden`}
                        >
                            <div className="flex items-center gap-3 mb-2">
                                <div className={`p-2 rounded-full bg-black/50 ${currentTheme.text}`}>
                                    <User size={16} />
                                </div>
                                <div>
                                    <div className={`font-bold text-white text-sm group-hover:${currentTheme.text}`}>{farmer.name}</div>
                                    <div className="text-[10px] text-white/40 font-mono">{farmer.launcher_id.substring(0, 10)}...</div>
                                </div>
                            </div>

                            <div className="flex justify-between items-center text-[10px] uppercase font-bold text-white/30 mt-2">
                                <span className="flex items-center gap-1">
                                    <Zap size={10} /> {farmer.points.toLocaleString()} pts
                                </span>
                                <span className="px-1.5 py-0.5 rounded bg-white/5">
                                    Diff: {farmer.difficulty}
                                </span>
                            </div>

                            {farmer.is_hero && (
                                <div className="absolute top-2 right-2">
                                    <span className="flex items-center gap-1 text-[8px] font-black uppercase text-yellow-500 bg-yellow-500/10 px-1.5 py-0.5 rounded border border-yellow-500/20">
                                        <Shield size={8} /> HERO
                                    </span>
                                </div>
                            )}
                        </button>
                    ))}
                </div>

                <div className="mt-8 text-center">
                    <Link href="/" className="text-white/30 hover:text-white text-xs uppercase tracking-widest transition-colors">
                        &larr; Back to Landing
                    </Link>
                </div>
            </div>
        </div>
    );
}
