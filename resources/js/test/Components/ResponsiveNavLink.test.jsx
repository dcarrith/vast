import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from '@/Contexts/ThemeContext';
import ResponsiveNavLink from '@/Components/ResponsiveNavLink';

function renderWithTheme(ui, theme = 'matrix') {
    return render(<ThemeProvider initialTheme={theme}>{ui}</ThemeProvider>);
}

describe('ResponsiveNavLink', () => {
    it('renders children text', () => {
        renderWithTheme(<ResponsiveNavLink href="/dashboard">Dashboard</ResponsiveNavLink>);
        expect(screen.getByText('Dashboard')).toBeInTheDocument();
    });

    it('renders as an anchor element', () => {
        renderWithTheme(<ResponsiveNavLink href="/dashboard">Dashboard</ResponsiveNavLink>);
        const link = screen.getByText('Dashboard');
        expect(link.tagName).toBe('A');
        expect(link).toHaveAttribute('href', '/dashboard');
    });

    it('applies active styling when active=true', () => {
        renderWithTheme(<ResponsiveNavLink href="/dashboard" active={true}>Dashboard</ResponsiveNavLink>);
        const link = screen.getByText('Dashboard');
        expect(link.className).not.toContain('border-transparent');
    });

    it('applies inactive styling when active=false', () => {
        renderWithTheme(<ResponsiveNavLink href="/dashboard" active={false}>Dashboard</ResponsiveNavLink>);
        const link = screen.getByText('Dashboard');
        expect(link.className).toContain('border-transparent');
    });

    it('defaults to active=false', () => {
        renderWithTheme(<ResponsiveNavLink href="/test">Test</ResponsiveNavLink>);
        const link = screen.getByText('Test');
        expect(link.className).toContain('border-transparent');
    });

    it('has border-l-4 for left border indicator', () => {
        renderWithTheme(<ResponsiveNavLink href="/test">Test</ResponsiveNavLink>);
        const link = screen.getByText('Test');
        expect(link.className).toContain('border-l-4');
    });

    it('merges custom className', () => {
        renderWithTheme(<ResponsiveNavLink href="/test" className="custom-class">Test</ResponsiveNavLink>);
        const link = screen.getByText('Test');
        expect(link.className).toContain('custom-class');
    });

    it('passes through additional props', () => {
        renderWithTheme(<ResponsiveNavLink href="/test" method="post" as="button">Logout</ResponsiveNavLink>);
        expect(screen.getByText('Logout')).toBeInTheDocument();
    });
});
