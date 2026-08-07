import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import PixelAvatar from '@/Components/PixelAvatar';

describe('PixelAvatar', () => {
    it('renders an SVG element', () => {
        const { container } = render(<PixelAvatar farmerId="0xabc123" />);
        const svg = container.querySelector('svg');
        expect(svg).toBeInTheDocument();
    });

    it('respects the size prop', () => {
        const { container } = render(<PixelAvatar farmerId="0xabc123" size={64} />);
        const svg = container.querySelector('svg');
        expect(svg).toHaveAttribute('width', '64');
        expect(svg).toHaveAttribute('height', '64');
    });

    it('uses default size of 40', () => {
        const { container } = render(<PixelAvatar farmerId="0xabc123" />);
        const svg = container.querySelector('svg');
        expect(svg).toHaveAttribute('width', '40');
        expect(svg).toHaveAttribute('height', '40');
    });

    it('has an accessible aria-label', () => {
        render(<PixelAvatar farmerId="0xabc123" />);
        const svg = screen.getByRole('img');
        expect(svg).toHaveAttribute('aria-label');
        expect(svg.getAttribute('aria-label')).toMatch(/avatar$/);
    });

    it('renders deterministically for the same farmerId', () => {
        const { container: c1 } = render(<PixelAvatar farmerId="0xsameId" />);
        const { container: c2 } = render(<PixelAvatar farmerId="0xsameId" />);
        expect(c1.innerHTML).toBe(c2.innerHTML);
    });

    it('renders different avatars for different farmerIds', () => {
        const { container: c1 } = render(<PixelAvatar farmerId="0xfarmer1" />);
        const { container: c2 } = render(<PixelAvatar farmerId="0xfarmer2" />);
        // SVGs should be structurally different (different characters)
        expect(c1.innerHTML).not.toBe(c2.innerHTML);
    });

    it('handles missing farmerId gracefully', () => {
        const { container } = render(<PixelAvatar farmerId={null} />);
        const svg = container.querySelector('svg');
        expect(svg).toBeInTheDocument();
    });

    it('applies custom className', () => {
        const { container } = render(<PixelAvatar farmerId="0xabc123" className="custom-class" />);
        const svg = container.querySelector('svg');
        expect(svg).toHaveClass('custom-class');
    });

    it('renders colored pixel rects inside the SVG', () => {
        const { container } = render(<PixelAvatar farmerId="0xabc123" />);
        const rects = container.querySelectorAll('svg rect');
        // At minimum: 1 background rect + several pixel rects
        expect(rects.length).toBeGreaterThan(5);
    });

    it('generates all 8 unique characters across different inputs', () => {
        const ariaLabels = new Set();
        // Try many different IDs to hit all 8 character types
        for (let i = 0; i < 100; i++) {
            const { container } = render(<PixelAvatar farmerId={`test-${i}`} />);
            const svg = container.querySelector('svg');
            ariaLabels.add(svg.getAttribute('aria-label'));
        }
        expect(ariaLabels.size).toBe(8);
    });
});
