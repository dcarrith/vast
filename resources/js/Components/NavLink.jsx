import { Link } from '@inertiajs/react';
import { useTheme } from '@/Contexts/ThemeContext';

export default function NavLink({
    active = false,
    className = '',
    children,
    ...props
}) {
    const { currentTheme } = useTheme();

    return (
        <Link
            {...props}
            className={
                'inline-flex items-center border-b-2 px-1 pt-1 text-sm font-medium leading-5 transition duration-150 ease-in-out focus:outline-none ' +
                (active
                    ? `${currentTheme.border500} ${currentTheme.text} ${currentTheme.focusBorder}`
                    : 'border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700 focus:border-gray-300 focus:text-gray-700') +
                className
            }
        >
            {children}
        </Link>
    );
}
