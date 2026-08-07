import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import InputLabel from '@/Components/InputLabel';

describe('InputLabel', () => {
    it('renders value prop as text', () => {
        render(<InputLabel value="Email" />);
        expect(screen.getByText('Email')).toBeInTheDocument();
    });

    it('renders as a label element', () => {
        render(<InputLabel value="Name" htmlFor="name-input" />);
        const label = screen.getByText('Name');
        expect(label.tagName).toBe('LABEL');
        expect(label).toHaveAttribute('for', 'name-input');
    });

    it('falls back to children when value is not provided', () => {
        render(<InputLabel><span>Custom Label</span></InputLabel>);
        expect(screen.getByText('Custom Label')).toBeInTheDocument();
    });

    it('prefers value over children', () => {
        render(<InputLabel value="Value Text">Children Text</InputLabel>);
        expect(screen.getByText('Value Text')).toBeInTheDocument();
        expect(screen.queryByText('Children Text')).not.toBeInTheDocument();
    });

    it('applies default styling classes', () => {
        render(<InputLabel value="Test" />);
        const label = screen.getByText('Test');
        expect(label.className).toContain('text-sm');
        expect(label.className).toContain('font-medium');
    });

    it('merges custom className', () => {
        render(<InputLabel value="Test" className="mt-2 text-red-500" />);
        const label = screen.getByText('Test');
        expect(label.className).toContain('mt-2');
        expect(label.className).toContain('text-red-500');
    });

    it('passes through additional props', () => {
        render(<InputLabel value="Test" data-testid="label-test" />);
        expect(screen.getByTestId('label-test')).toBeInTheDocument();
    });
});
