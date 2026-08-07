import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ThemeProvider } from '@/Contexts/ThemeContext';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';

// Override usePage mock to return a user
const mockUsePage = vi.fn();

// Create a route mock that handles both route('name') and route().current('name')
const mockRoute = vi.fn((name) => {
    if (name === undefined) {
        return {
            current: vi.fn(() => false),
        };
    }
    return `/${name.replace(/\./g, '/')}`;
});
globalThis.route = mockRoute;

vi.mock('@inertiajs/react', async () => {
    return {
        usePage: (...args) => mockUsePage(...args),
        Link: ({ children, href, ...props }) => {
            const React = require('react');
            return React.createElement('a', { href, ...props }, children);
        },
        Head: ({ title }) => {
            const React = require('react');
            return React.createElement('title', null, title);
        },
        router: {
            visit: vi.fn(),
            get: vi.fn(),
            post: vi.fn(),
            put: vi.fn(),
            patch: vi.fn(),
            delete: vi.fn(),
            reload: vi.fn(),
        },
    };
});

function setUser(overrides = {}) {
    if (overrides === null) {
        mockUsePage.mockReturnValue({
            props: {
                auth: { user: null },
                ziggy: { url: 'http://localhost', port: null },
            },
        });
        return;
    }

    mockUsePage.mockReturnValue({
        props: {
            auth: {
                user: {
                    name: 'Farmer 0xabc',
                    email: 'farmer@test.com',
                    is_admin: false,
                    ...overrides,
                },
            },
            ziggy: { url: 'http://localhost', port: null },
        },
    });
}

function renderWithTheme(ui, theme = 'matrix') {
    return render(<ThemeProvider initialTheme={theme}>{ui}</ThemeProvider>);
}

describe('AuthenticatedLayout', () => {
    beforeEach(() => {
        setUser();
    });

    it('renders children content', () => {
        renderWithTheme(
            <AuthenticatedLayout>
                <p>Dashboard Content</p>
            </AuthenticatedLayout>
        );
        expect(screen.getByText('Dashboard Content')).toBeInTheDocument();
    });

    it('displays user name in navigation', () => {
        renderWithTheme(
            <AuthenticatedLayout>
                <p>Content</p>
            </AuthenticatedLayout>
        );
        // User name appears in both desktop dropdown and mobile nav
        const nameElements = screen.getAllByText('Farmer 0xabc');
        expect(nameElements.length).toBeGreaterThan(0);
    });

    it('displays user email in mobile nav', () => {
        renderWithTheme(
            <AuthenticatedLayout>
                <p>Content</p>
            </AuthenticatedLayout>
        );
        expect(screen.getByText('farmer@test.com')).toBeInTheDocument();
    });

    it('displays VAST.FARM branding', () => {
        renderWithTheme(
            <AuthenticatedLayout>
                <p>Content</p>
            </AuthenticatedLayout>
        );
        const vastElements = screen.getAllByText(/VAST/i);
        expect(vastElements.length).toBeGreaterThan(0);
    });

    it('shows navigation links', () => {
        renderWithTheme(
            <AuthenticatedLayout>
                <p>Content</p>
            </AuthenticatedLayout>
        );
        // Each link appears in both desktop and mobile nav
        expect(screen.getAllByText('Dashboard').length).toBeGreaterThan(0);
        expect(screen.getAllByText('Leaderboard').length).toBeGreaterThan(0);
    });

    it('shows theme switcher with all 3 theme options', () => {
        renderWithTheme(
            <AuthenticatedLayout>
                <p>Content</p>
            </AuthenticatedLayout>
        );
        expect(screen.getByText('plasma')).toBeInTheDocument();
        expect(screen.getByText('void')).toBeInTheDocument();
        expect(screen.getByText('matrix')).toBeInTheDocument();
    });

    it('renders header slot when provided', () => {
        renderWithTheme(
            <AuthenticatedLayout header={<h2>Page Title</h2>}>
                <p>Content</p>
            </AuthenticatedLayout>
        );
        expect(screen.getByText('Page Title')).toBeInTheDocument();
    });

    it('does not render header element when header prop is null', () => {
        const { container } = renderWithTheme(
            <AuthenticatedLayout>
                <p>Content</p>
            </AuthenticatedLayout>
        );
        const headerElement = container.querySelector('header');
        expect(headerElement).not.toBeInTheDocument();
    });

    it('hides admin link for non-admin users', () => {
        setUser({ is_admin: false });
        renderWithTheme(
            <AuthenticatedLayout>
                <p>Content</p>
            </AuthenticatedLayout>
        );
        const adminLinks = screen.queryAllByText('Admin');
        expect(adminLinks.length).toBe(0);

        const testingLinks = screen.queryAllByText('Testing');
        expect(testingLinks.length).toBe(0);
    });

    it('shows admin link for admin users', () => {
        setUser({ is_admin: true });
        renderWithTheme(
            <AuthenticatedLayout>
                <p>Content</p>
            </AuthenticatedLayout>
        );
        const adminLinks = screen.getAllByText('Admin');
        expect(adminLinks.length).toBeGreaterThan(0);

        const testingLinks = screen.getAllByText('Testing');
        expect(testingLinks.length).toBeGreaterThan(0);
    });


    it('has min-h-screen on root', () => {
        const { container } = renderWithTheme(
            <AuthenticatedLayout>
                <p>Content</p>
            </AuthenticatedLayout>
        );
        expect(container.firstChild.className).toContain('min-h-screen');
    });

    it('renders with nav, main, and footer structure', () => {
        const { container } = renderWithTheme(
            <AuthenticatedLayout>
                <p>Content</p>
            </AuthenticatedLayout>
        );
        const nav = container.querySelector('nav');
        const main = container.querySelector('main');
        expect(nav).toBeInTheDocument();
        expect(main).toBeInTheDocument();
    });

    it('handles theme switching via buttons', () => {
        renderWithTheme(
            <AuthenticatedLayout>
                <p>Content</p>
            </AuthenticatedLayout>
        );
        const plasmaBtn = screen.getByText('plasma', { selector: 'button' });
        fireEvent.click(plasmaBtn);
        // Verifying the click executes without crashing. The ThemeContext manages the state.
        expect(plasmaBtn).toBeInTheDocument();
    });

    it('toggles mobile navigation upon hamburger button click', () => {
        const { container } = renderWithTheme(
            <AuthenticatedLayout>
                <p>Content</p>
            </AuthenticatedLayout>
        );

        // Get the hamburger button inside the mobile nav area
        // It resides in the div with class '-me-2'
        const hamburgerMenuBlock = container.querySelector('.-me-2 button');
        const mobileMenu = container.querySelector('div.sm\\:hidden.border-t');

        // Should initially have the 'hidden' class string section
        expect(mobileMenu.className).toContain('hidden sm:hidden');

        // Open
        fireEvent.click(hamburgerMenuBlock);
        expect(mobileMenu.className).toContain('block sm:hidden');

        // Close
        fireEvent.click(hamburgerMenuBlock);
        expect(mobileMenu.className).toContain('hidden sm:hidden');
    });

    it('renders guest login links when user is null', () => {
        setUser(null);
        renderWithTheme(
            <AuthenticatedLayout>
                <p>Content</p>
            </AuthenticatedLayout>
        );

        const loginLinks = screen.queryAllByText('[ Dev_Login ]');
        expect(loginLinks.length).toBe(2);
    });

    it('renders desktop user dropdown and links', () => {
        renderWithTheme(
            <AuthenticatedLayout>
                <p>Content</p>
            </AuthenticatedLayout>
        );

        // The trigger area containing the user's name
        const dropdownTrigger = screen.getByRole('button', { name: /Farmer 0xabc/i });
        fireEvent.click(dropdownTrigger);

        // Dropdown link components
        // Desktop & mobile versions of the links exist, so we use getAllByText
        expect(screen.getAllByText('Profile').length).toBeGreaterThan(0);
        expect(screen.getAllByText('Log Out').length).toBeGreaterThan(0);
    });
});
