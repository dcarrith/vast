import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import ApplicationLogo from '@/Components/ApplicationLogo';

describe('ApplicationLogo', () => {
    it('renders an SVG element', () => {
        const { container } = render(<ApplicationLogo />);
        const svg = container.querySelector('svg');
        expect(svg).toBeInTheDocument();
    });

    it('has correct viewBox', () => {
        const { container } = render(<ApplicationLogo />);
        const svg = container.querySelector('svg');
        expect(svg).toHaveAttribute('viewBox', '0 0 316 316');
    });

    it('passes through className prop', () => {
        const { container } = render(<ApplicationLogo className="w-10 h-10 text-red-500" />);
        const svg = container.querySelector('svg');
        expect(svg).toHaveClass('w-10', 'h-10', 'text-red-500');
    });

    it('passes through additional props', () => {
        const { container } = render(<ApplicationLogo data-testid="logo" aria-label="App Logo" />);
        const svg = container.querySelector('svg');
        expect(svg).toHaveAttribute('data-testid', 'logo');
        expect(svg).toHaveAttribute('aria-label', 'App Logo');
    });

    it('contains a path element', () => {
        const { container } = render(<ApplicationLogo />);
        const path = container.querySelector('path');
        expect(path).toBeInTheDocument();
        expect(path).toHaveAttribute('d');
    });
});
