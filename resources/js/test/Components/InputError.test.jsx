import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import InputError from '@/Components/InputError';

describe('InputError', () => {
    it('renders message when provided', () => {
        render(<InputError message="This field is required" />);
        expect(screen.getByText('This field is required')).toBeInTheDocument();
    });

    it('renders as a paragraph element', () => {
        render(<InputError message="Error" />);
        const el = screen.getByText('Error');
        expect(el.tagName).toBe('P');
    });

    it('returns null when message is empty', () => {
        const { container } = render(<InputError message="" />);
        expect(container.firstChild).toBeNull();
    });

    it('returns null when message is undefined', () => {
        const { container } = render(<InputError />);
        expect(container.firstChild).toBeNull();
    });

    it('returns null when message is null', () => {
        const { container } = render(<InputError message={null} />);
        expect(container.firstChild).toBeNull();
    });

    it('applies error text class', () => {
        render(<InputError message="Error" />);
        const el = screen.getByText('Error');
        expect(el.className).toContain('text-red-600');
        expect(el.className).toContain('text-sm');
    });

    it('merges custom className', () => {
        render(<InputError message="Error" className="mt-2" />);
        const el = screen.getByText('Error');
        expect(el.className).toContain('mt-2');
    });

    it('passes through additional props', () => {
        render(<InputError message="Error" data-testid="error-msg" id="email-error" />);
        const el = screen.getByTestId('error-msg');
        expect(el).toHaveAttribute('id', 'email-error');
    });
});
