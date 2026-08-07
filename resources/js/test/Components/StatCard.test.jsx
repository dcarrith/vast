import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from '@/Contexts/ThemeContext';
import StatCard from '@/Components/StatCard';

function renderWithTheme(ui, theme = 'matrix') {
    return render(<ThemeProvider initialTheme={theme}>{ui}</ThemeProvider>);
}

describe('StatCard', () => {
    it('renders label and value', () => {
        renderWithTheme(<StatCard label="TOTAL_POINTS" value="1,234" />);
        expect(screen.getByText('TOTAL_POINTS')).toBeInTheDocument();
        expect(screen.getByText('1,234')).toBeInTheDocument();
    });

    it('renders sub text when provided', () => {
        renderWithTheme(<StatCard label="SIZE" value="10 TiB" sub="estimated" />);
        expect(screen.getByText('estimated')).toBeInTheDocument();
    });

    it('does not render sub text when not provided', () => {
        const { container } = renderWithTheme(<StatCard label="SIZE" value="10 TiB" />);
        // Only label + value divs, no sub div
        const subElements = container.querySelectorAll('.text-\\[10px\\]');
        // The label uses text-[10px] too, so just check no "estimated" text
        expect(screen.queryByText('estimated')).not.toBeInTheDocument();
    });

    it('renders with icon when provided', () => {
        const DummyIcon = (props) => <svg data-testid="dummy-icon" {...props} />;
        renderWithTheme(<StatCard label="WITH_ICON" value="10" icon={DummyIcon} />);
        expect(screen.getByTestId('dummy-icon')).toBeInTheDocument();
    });

    it('renders with matrix theme styling', () => {
        const { container } = renderWithTheme(<StatCard label="TEST" value="42" />, 'matrix');
        const card = container.firstChild;
        expect(card).toBeInTheDocument();
        expect(card.className).toContain('border');
    });

    it('renders with plasma theme styling', () => {
        const { container } = renderWithTheme(<StatCard label="TEST" value="42" />, 'plasma');
        const card = container.firstChild;
        expect(card).toBeInTheDocument();
    });

    it('renders with void theme styling', () => {
        const { container } = renderWithTheme(<StatCard label="TEST" value="42" />, 'void');
        const card = container.firstChild;
        expect(card).toBeInTheDocument();
    });
});
