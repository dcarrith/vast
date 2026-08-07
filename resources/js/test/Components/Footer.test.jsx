import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from '@/Contexts/ThemeContext';
import Footer from '@/Components/Footer';
import { usePage } from '@inertiajs/react';

vi.mock('@inertiajs/react', async () => {
    const actual = await vi.importActual('@inertiajs/react');
    return {
        ...actual,
        usePage: vi.fn(),
        Link: ({ children, href, className }) => <a href={href} className={className}>{children}</a>,
    };
});

function renderWithTheme(ui, theme = 'matrix') {
    return render(<ThemeProvider initialTheme={theme}>{ui}</ThemeProvider>);
}

describe('Footer', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        // Default to anonymous user
        usePage.mockReturnValue({
            props: {
                auth: {
                    user: null
                }
            }
        });
    });

    it('renders without crashing', () => {
        const { container } = renderWithTheme(<Footer />);
        expect(container.firstChild).toBeInTheDocument();
    });

    it('contains the VAST.FARM branding', () => {
        renderWithTheme(<Footer />);
        const vastElements = screen.getAllByText(/VAST/i);
        expect(vastElements.length).toBeGreaterThan(0);
    });

    it('renders with matrix theme', () => {
        const { container } = renderWithTheme(<Footer />, 'matrix');
        expect(container.firstChild).toBeInTheDocument();
    });

    it('renders with plasma theme', () => {
        const { container } = renderWithTheme(<Footer />, 'plasma');
        expect(container.firstChild).toBeInTheDocument();
    });

    it('renders with void theme', () => {
        const { container } = renderWithTheme(<Footer />, 'void');
        expect(container.firstChild).toBeInTheDocument();
    });

    it('renders anonymous links for guest users', () => {
        renderWithTheme(<Footer />);
        const links = screen.getAllByRole('link');
        const linkLabels = links.map(l => l.textContent);

        expect(linkLabels).toContain('[HOME]');
        expect(linkLabels).toContain('[DOCS]');
        expect(linkLabels).not.toContain('[CONSOLE]');
        expect(linkLabels).not.toContain('[TESTING]');
    });

    it('renders farmer links for authenticated farmers', () => {
        usePage.mockReturnValue({
            props: {
                auth: {
                    user: { name: 'Test Farmer', is_admin: false }
                }
            }
        });
        renderWithTheme(<Footer />);
        const links = screen.getAllByRole('link');
        const linkLabels = links.map(l => l.textContent);

        expect(linkLabels).toContain('[HOME]');
        expect(linkLabels).toContain('[CONSOLE]');
        expect(linkLabels).toContain('[PROFILE]');
        expect(linkLabels).not.toContain('[TESTING]');
        expect(linkLabels).not.toContain('[ADMIN]');
    });

    it('renders admin links for admin users', () => {
        usePage.mockReturnValue({
            props: {
                auth: {
                    user: { name: 'Test Admin', is_admin: true }
                }
            }
        });
        renderWithTheme(<Footer />);
        const links = screen.getAllByRole('link');
        const linkLabels = links.map(l => l.textContent);

        expect(linkLabels).toContain('[HOME]');
        expect(linkLabels).toContain('[CONSOLE]');
        expect(linkLabels).toContain('[PROFILE]');
        expect(linkLabels).toContain('[TESTING]');
        expect(linkLabels).toContain('[ADMIN]');
    });
});
