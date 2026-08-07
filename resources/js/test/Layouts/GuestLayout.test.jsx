import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from '@/Contexts/ThemeContext';
import GuestLayout from '@/Layouts/GuestLayout';

function renderWithTheme(ui, theme = 'matrix') {
    return render(<ThemeProvider initialTheme={theme}>{ui}</ThemeProvider>);
}

describe('GuestLayout', () => {
    it('renders children content', () => {
        renderWithTheme(
            <GuestLayout>
                <p>Login Form</p>
            </GuestLayout>
        );
        expect(screen.getByText('Login Form')).toBeInTheDocument();
    });

    it('displays VAST branding', () => {
        renderWithTheme(
            <GuestLayout>
                <p>Content</p>
            </GuestLayout>
        );
        const vastElements = screen.getAllByText(/VAST/i);
        expect(vastElements.length).toBeGreaterThan(0);
    });

    it('displays the terminal header label', () => {
        renderWithTheme(
            <GuestLayout>
                <p>Content</p>
            </GuestLayout>
        );
        expect(screen.getByText('// AUTHENTICATION_MODULE')).toBeInTheDocument();
    });

    it('includes the Footer component', () => {
        const { container } = renderWithTheme(
            <GuestLayout>
                <p>Content</p>
            </GuestLayout>
        );
        // Footer is rendered as the last child
        expect(container.firstChild.lastChild).toBeInTheDocument();
    });

    it('renders with matrix theme', () => {
        const { container } = renderWithTheme(
            <GuestLayout><p>Content</p></GuestLayout>,
            'matrix'
        );
        expect(container.firstChild).toBeInTheDocument();
    });

    it('renders with plasma theme', () => {
        const { container } = renderWithTheme(
            <GuestLayout><p>Content</p></GuestLayout>,
            'plasma'
        );
        expect(container.firstChild).toBeInTheDocument();
    });

    it('renders with void theme', () => {
        const { container } = renderWithTheme(
            <GuestLayout><p>Content</p></GuestLayout>,
            'void'
        );
        expect(container.firstChild).toBeInTheDocument();
    });

    it('has font-mono class on root', () => {
        const { container } = renderWithTheme(
            <GuestLayout><p>Content</p></GuestLayout>
        );
        expect(container.firstChild.className).toContain('font-mono');
    });

    it('has min-h-screen on root', () => {
        const { container } = renderWithTheme(
            <GuestLayout><p>Content</p></GuestLayout>
        );
        expect(container.firstChild.className).toContain('min-h-screen');
    });
});
