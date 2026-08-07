import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from '@/Contexts/ThemeContext';
import NavLink from '@/Components/NavLink';

function renderWithTheme(ui, theme = 'matrix') {
    return render(<ThemeProvider initialTheme={theme}>{ui}</ThemeProvider>);
}

describe('NavLink', () => {
    it('renders children text', () => {
        renderWithTheme(<NavLink href="/dashboard">Dashboard</NavLink>);
        expect(screen.getByText('Dashboard')).toBeInTheDocument();
    });

    it('renders as an anchor element', () => {
        renderWithTheme(<NavLink href="/dashboard">Dashboard</NavLink>);
        const link = screen.getByText('Dashboard');
        expect(link.tagName).toBe('A');
        expect(link).toHaveAttribute('href', '/dashboard');
    });

    it('applies active styling when active=true', () => {
        renderWithTheme(<NavLink href="/dashboard" active={true}>Dashboard</NavLink>);
        const link = screen.getByText('Dashboard');
        // Active link should not have transparent border
        expect(link.className).not.toContain('border-transparent');
    });

    it('applies inactive styling when active=false', () => {
        renderWithTheme(<NavLink href="/dashboard" active={false}>Dashboard</NavLink>);
        const link = screen.getByText('Dashboard');
        expect(link.className).toContain('border-transparent');
    });

    it('defaults to active=false', () => {
        renderWithTheme(<NavLink href="/test">Test</NavLink>);
        const link = screen.getByText('Test');
        expect(link.className).toContain('border-transparent');
    });

    it('includes transition classes', () => {
        renderWithTheme(<NavLink href="/test">Test</NavLink>);
        const link = screen.getByText('Test');
        expect(link.className).toContain('transition');
        expect(link.className).toContain('duration-150');
    });

    it('merges custom className', () => {
        renderWithTheme(<NavLink href="/test" className=" custom-class">Test</NavLink>);
        const link = screen.getByText('Test');
        expect(link.className).toContain('custom-class');
    });
});
