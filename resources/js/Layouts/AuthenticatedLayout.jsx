import ApplicationLogo from '@/Components/ApplicationLogo';
import Dropdown from '@/Components/Dropdown';
import Footer from '@/Components/Footer';
import NavLink from '@/Components/NavLink';
import ResponsiveNavLink from '@/Components/ResponsiveNavLink';
import { Link, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { useTheme } from '@/Contexts/ThemeContext';
import { Shield } from 'lucide-react';

export default function AuthenticatedLayout({ header, children }) {
    const user = usePage().props.auth.user || null;
    const { theme, setTheme, currentTheme } = useTheme();

    const [showingNavigationDropdown, setShowingNavigationDropdown] =
        useState(false);

    return (
        <div className={`min-h-screen transition-colors duration-500 ${currentTheme.bg} text-white`}>
            <nav className={`relative z-50 border-b ${currentTheme.accent} border-opacity-30 bg-black/50 backdrop-blur-md`}>
                <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                    <div className="flex h-20 justify-between items-center">
                        <div className="flex items-center gap-8">
                            <Link href="/" className="flex items-center gap-3">
                                <currentTheme.icon className={`w-8 h-8 ${currentTheme.text}`} />
                                <span className={`text-2xl font-bold tracking-widest ${currentTheme.text}`}>VAST<span className="opacity-50">.FARM</span></span>
                            </Link>

                            <div className="hidden space-x-8 sm:-my-px sm:flex">
                                {user && (
                                    <NavLink
                                        href={route('dashboard')}
                                        active={route().current('dashboard')}
                                        className={`${currentTheme.text} hover:text-white transition-colors text-sm font-bold uppercase tracking-widest`}
                                    >
                                        Dashboard
                                    </NavLink>
                                )}
                                <NavLink
                                    href={route('leaderboard')}
                                    active={route().current('leaderboard')}
                                    className={`${currentTheme.text} hover:text-white transition-colors text-sm font-bold uppercase tracking-widest`}
                                >
                                    Leaderboard
                                </NavLink>
                                {user?.is_admin && (
                                    <NavLink
                                        href={route('testing')}
                                        active={route().current('testing')}
                                        className={`${currentTheme.text} hover:text-white transition-colors text-sm font-bold uppercase tracking-widest`}
                                    >
                                        Testing
                                    </NavLink>
                                )}
                                {user?.is_admin && (
                                    <NavLink
                                        href={route('admin.dashboard')}
                                        active={route().current('admin.*')}
                                        className={`${currentTheme.text} hover:text-white transition-colors text-sm font-bold uppercase tracking-widest flex items-center gap-1.5`}
                                    >
                                        <Shield className="w-3.5 h-3.5" />
                                        Admin
                                    </NavLink>
                                )}
                            </div>
                        </div>

                        <div className="hidden sm:ms-6 sm:flex sm:items-center gap-4">
                            {/* Theme Switcher */}
                            <div className="flex gap-2 bg-black/40 p-1 rounded-md border border-white/10">
                                {['plasma', 'void', 'matrix'].map(t => (
                                    <button
                                        key={t}
                                        onClick={() => setTheme(t)}
                                        className={`px-2 py-0.5 rounded text-[10px] uppercase font-bold transition-all
                                            ${theme === t ? `${currentTheme.text} bg-white/10 shadow-[0_0_10px_rgba(255,255,255,0.1)]` : 'text-gray-500 hover:text-white'}
                                        `}
                                    >
                                        {t}
                                    </button>
                                ))}
                            </div>

                            <div className="relative ms-3">
                                {user ? (
                                    <Dropdown>
                                        <Dropdown.Trigger>
                                            <span className="inline-flex rounded-md">
                                                <button
                                                    type="button"
                                                    className={`inline-flex items-center rounded-md border border-transparent bg-transparent px-3 py-2 text-sm font-medium leading-4 ${currentTheme.textDim} transition duration-150 ease-in-out hover:${currentTheme.text} focus:outline-none`}
                                                >
                                                    {user.name}

                                                    <svg
                                                        className="-me-0.5 ms-2 h-4 w-4"
                                                        xmlns="http://www.w3.org/2000/svg"
                                                        viewBox="0 0 20 20"
                                                        fill="currentColor"
                                                    >
                                                        <path
                                                            fillRule="evenodd"
                                                            d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
                                                            clipRule="evenodd"
                                                        />
                                                    </svg>
                                                </button>
                                            </span>
                                        </Dropdown.Trigger>

                                        <Dropdown.Content contentClasses={`${currentTheme.cardBg} ${currentTheme.text}`}>
                                            <Dropdown.Link
                                                href={route('profile.edit')}
                                                className={`${currentTheme.textBright} ${currentTheme.bgHover} hover:text-white`}
                                            >
                                                Profile
                                            </Dropdown.Link>
                                            {user.is_admin && (
                                                <Dropdown.Link
                                                    href={route('admin.dashboard')}
                                                    className={`${currentTheme.textBright} ${currentTheme.bgHover} hover:text-white flex items-center gap-2`}
                                                >
                                                    <Shield className="w-3.5 h-3.5" />
                                                    Admin Panel
                                                </Dropdown.Link>
                                            )}
                                            <Dropdown.Link
                                                href={route('logout')}
                                                method="post"
                                                as="button"
                                                className={`${currentTheme.textBright} ${currentTheme.bgHover} hover:text-white`}
                                            >
                                                Log Out
                                            </Dropdown.Link>
                                        </Dropdown.Content>
                                    </Dropdown>
                                ) : (
                                    <Link href="/dev/login" className={`px-4 py-2 ${currentTheme.textDim} ${currentTheme.textHover} text-sm uppercase tracking-wider`}>
                                        [ Dev_Login ]
                                    </Link>
                                )}
                            </div>
                        </div>

                        <div className="-me-2 flex items-center sm:hidden">
                            <button
                                onClick={() =>
                                    setShowingNavigationDropdown(
                                        (previousState) => !previousState,
                                    )
                                }
                                className={`inline-flex items-center justify-center rounded-md p-2 ${currentTheme.textDim} transition duration-150 ease-in-out hover:bg-gray-900 hover:${currentTheme.text} focus:bg-gray-900 focus:${currentTheme.text} focus:outline-none`}
                            >
                                <svg
                                    className="h-6 w-6"
                                    stroke="currentColor"
                                    fill="none"
                                    viewBox="0 0 24 24"
                                >
                                    <path
                                        className={
                                            !showingNavigationDropdown
                                                ? 'inline-flex'
                                                : 'hidden'
                                        }
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth="2"
                                        d="M4 6h16M4 12h16M4 18h16"
                                    />
                                    <path
                                        className={
                                            showingNavigationDropdown
                                                ? 'inline-flex'
                                                : 'hidden'
                                        }
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth="2"
                                        d="M6 18L18 6M6 6l12 12"
                                    />
                                </svg>
                            </button>
                        </div>
                    </div>
                </div>

                <div
                    className={
                        (showingNavigationDropdown ? 'block' : 'hidden') +
                        ' sm:hidden border-t border-gray-800 bg-black/90'
                    }
                >
                    <div className="space-y-1 pb-3 pt-2">
                        {user && (
                            <ResponsiveNavLink
                                href={route('dashboard')}
                                active={route().current('dashboard')}
                                className={`text-white hover:bg-white/10 ${currentTheme.accent}`}
                            >
                                Dashboard
                            </ResponsiveNavLink>
                        )}
                        <ResponsiveNavLink
                            href={route('leaderboard')}
                            active={route().current('leaderboard')}
                            className={`text-white hover:bg-white/10 ${currentTheme.accent}`}
                        >
                            Leaderboard
                        </ResponsiveNavLink>
                        {user?.is_admin && (
                            <ResponsiveNavLink
                                href={route('testing')}
                                active={route().current('testing')}
                                className={`text-white hover:bg-white/10 ${currentTheme.accent}`}
                            >
                                Testing
                            </ResponsiveNavLink>
                        )}
                        {user?.is_admin && (
                            <ResponsiveNavLink
                                href={route('admin.dashboard')}
                                active={route().current('admin.*')}
                                className={`text-white hover:bg-white/10 ${currentTheme.accent} flex items-center gap-2`}
                            >
                                <Shield className="w-4 h-4" />
                                Admin
                            </ResponsiveNavLink>
                        )}
                    </div>

                    <div className="border-t border-gray-800 pb-1 pt-4">
                        {user ? (
                            <>
                                <div className="px-4">
                                    <div className={`text-base font-medium ${currentTheme.text}`}>
                                        {user.name}
                                    </div>
                                    <div className="text-sm font-medium text-gray-500">
                                        {user.email}
                                    </div>
                                </div>

                                <div className="mt-3 space-y-1">
                                    <ResponsiveNavLink href={route('profile.edit')} className="text-gray-400 hover:text-white hover:bg-white/5">
                                        Profile
                                    </ResponsiveNavLink>
                                    <ResponsiveNavLink
                                        method="post"
                                        href={route('logout')}
                                        as="button"
                                        className="text-gray-400 hover:text-white hover:bg-white/5"
                                    >
                                        Log Out
                                    </ResponsiveNavLink>
                                </div>
                            </>
                        ) : (
                            <div className="mt-3 space-y-1">
                                <ResponsiveNavLink href="/dev/login" className="text-gray-400 hover:text-white hover:bg-white/5">
                                    [ Dev_Login ]
                                </ResponsiveNavLink>
                            </div>
                        )}
                    </div>
                </div>
            </nav>

            {header && (
                <header className={`bg-black/20 shadow backdrop-blur-sm border-b ${currentTheme.accent} border-opacity-10`}>
                    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
                        {header}
                    </div>
                </header>
            )}

            <main className="flex-1">{children}</main>

            <Footer />
        </div>
    );
}
