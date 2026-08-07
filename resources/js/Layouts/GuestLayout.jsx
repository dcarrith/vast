import { Link } from '@inertiajs/react';
import { useTheme } from '@/Contexts/ThemeContext';
import Footer from '@/Components/Footer';
import { Cpu } from 'lucide-react';

export default function GuestLayout({ children }) {
    const { currentTheme } = useTheme();
    const c = currentTheme.colors;

    return (
        <div className={`flex min-h-screen flex-col ${currentTheme.bg} font-mono`}>
            {/* Background Grid Effect */}
            <div className="fixed inset-0 opacity-[0.03] pointer-events-none"
                style={{
                    backgroundImage: `linear-gradient(${c.glow} 1px, transparent 1px), linear-gradient(90deg, ${c.glow} 1px, transparent 1px)`,
                    backgroundSize: '40px 40px',
                }}
            />

            {/* Content */}
            <div className="relative z-10 flex flex-1 flex-col items-center pt-12 sm:justify-center sm:pt-0">
                {/* Logo */}
                <div className="mb-8">
                    <Link href="/" className="flex items-center gap-3 group">
                        <Cpu className={`w-10 h-10 ${currentTheme.text} group-hover:animate-pulse transition-all`} />
                        <span className={`text-3xl font-bold tracking-[0.3em] ${currentTheme.text}`}>
                            VAST<span className="opacity-40">.FARM</span>
                        </span>
                    </Link>
                    <p className={`text-center text-[10px] mt-2 tracking-[0.2em] uppercase ${currentTheme.textDim}`}>
                        System_Access_v1.0 // Chia_Network
                    </p>
                </div>

                {/* Form Card */}
                <div className={`w-full max-w-md overflow-hidden border ${currentTheme.borderMuted} bg-black/60 backdrop-blur-md px-8 py-6 shadow-[0_0_30px_${c.glow.replace(')', ',0.05)')}] sm:rounded-md`}>
                    {/* Terminal Header Bar */}
                    <div className={`flex items-center gap-2 mb-6 pb-3 border-b ${currentTheme.borderDim}`}>
                        <div className={`w-2 h-2 rounded-full ${currentTheme.dotBg} animate-pulse`} />
                        <div className={`w-2 h-2 rounded-full`} style={{ backgroundColor: c.primaryDim }} />
                        <div className={`w-2 h-2 rounded-full`} style={{ backgroundColor: c.border }} />
                        <span className={`ml-2 text-[10px] tracking-wider ${currentTheme.textDim}`}>
                            // AUTHENTICATION_MODULE
                        </span>
                    </div>
                    {children}
                </div>
            </div>

            <Footer />
        </div>
    );
}
