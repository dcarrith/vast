import { Link, usePage } from '@inertiajs/react';
import { useTheme } from '@/Contexts/ThemeContext';
import { Cpu, ExternalLink } from 'lucide-react';

export default function Footer() {
    const { currentTheme } = useTheme();
    const user = usePage().props.auth.user || null;

    const siteLinks = [
        { label: 'HOME', href: '/' },
        { label: 'DOCS', href: '/docs' },
    ];

    if (user) {
        siteLinks.push(
            { label: 'CONSOLE', href: '/dashboard' },
            { label: 'LEADERBOARD', href: '/leaderboard' },
            { label: 'PROFILE', href: '/profile' }
        );
    }

    if (user?.is_admin) {
        siteLinks.push(
            { label: 'ADMIN', href: '/admin' },
            { label: 'TESTING', href: '/testing' }
        );
    }

    const externalLinks = [
        { label: 'CHIA_MAINNET', href: 'https://www.chia.net/' },
        { label: 'POOL_PROTOCOL', href: 'https://docs.chia.net/pool-protocol/' },
        { label: 'GITHUB', href: 'https://github.com/' },
    ];

    return (
        <footer className={`border-t ${currentTheme.borderMuted} bg-black/80 backdrop-blur-sm mt-auto`}>
            <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
                {/* Top Row: Site Links + External Links */}
                <div className="flex flex-col md:flex-row justify-between items-start gap-8 mb-6">
                    {/* Site Navigation */}
                    <div>
                        <h3 className={`text-[10px] uppercase tracking-[0.3em] ${currentTheme.textDim} mb-3 font-mono`}>
                            // SITE_MAP
                        </h3>
                        <div className="flex flex-wrap gap-4">
                            {siteLinks.map((link) => (
                                <Link
                                    key={link.label}
                                    href={link.href}
                                    className={`text-xs font-mono uppercase tracking-wider ${currentTheme.linkDim} transition-colors duration-200`}
                                >
                                    [{link.label}]
                                </Link>
                            ))}
                        </div>
                    </div>

                    {/* External Links */}
                    <div>
                        <h3 className={`text-[10px] uppercase tracking-[0.3em] ${currentTheme.textDim} mb-3 font-mono`}>
                            // EXTERNAL_LINKS
                        </h3>
                        <div className="flex flex-wrap gap-4">
                            {externalLinks.map((link) => (
                                <a
                                    key={link.label}
                                    href={link.href}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className={`text-xs font-mono uppercase tracking-wider ${currentTheme.linkDim} transition-colors duration-200 flex items-center gap-1`}
                                >
                                    {link.label}
                                    <ExternalLink className="w-3 h-3" />
                                </a>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Divider */}
                <div className={`border-t ${currentTheme.borderDim} mb-4`} />

                {/* Bottom Row: Logo + Copyright */}
                <div className="flex flex-col sm:flex-row justify-between items-center gap-3">
                    <div className="flex items-center gap-2">
                        <Cpu className={`w-4 h-4 ${currentTheme.text} opacity-50`} />
                        <span className={`text-xs font-mono tracking-widest ${currentTheme.text} opacity-50`}>
                            VAST<span className="opacity-30">.FARM</span>
                        </span>
                    </div>
                    <p className={`text-[10px] font-mono tracking-wider text-gray-600`}>
                        © {new Date().getFullYear()} VAST.FARM_DAO // ALL_RIGHTS_RESERVED
                    </p>
                </div>
            </div>
        </footer>
    );
}
