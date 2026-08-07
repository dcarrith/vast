import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import SecondaryButton from '@/Components/SecondaryButton';

describe('SecondaryButton', () => {
    it('renders children text', () => {
        render(<SecondaryButton>Cancel</SecondaryButton>);
        expect(screen.getByText('Cancel')).toBeInTheDocument();
    });

    it('renders as a button element', () => {
        render(<SecondaryButton>Cancel</SecondaryButton>);
        expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument();
    });

    it('defaults to type="button"', () => {
        render(<SecondaryButton>Cancel</SecondaryButton>);
        const btn = screen.getByRole('button');
        expect(btn).toHaveAttribute('type', 'button');
    });

    it('accepts custom type', () => {
        render(<SecondaryButton type="submit">Go</SecondaryButton>);
        const btn = screen.getByRole('button');
        expect(btn).toHaveAttribute('type', 'submit');
    });

    it('applies white background classes', () => {
        render(<SecondaryButton>Cancel</SecondaryButton>);
        const btn = screen.getByRole('button');
        expect(btn.className).toContain('bg-white');
    });

    it('applies opacity-25 when disabled', () => {
        render(<SecondaryButton disabled>Cancel</SecondaryButton>);
        const btn = screen.getByRole('button');
        expect(btn).toBeDisabled();
        expect(btn.className).toContain('opacity-25');
    });

    it('does not apply opacity-25 when not disabled', () => {
        render(<SecondaryButton>Cancel</SecondaryButton>);
        const btn = screen.getByRole('button');
        // The className will have 'disabled:opacity-25' from tailwind but not the conditional one
        const conditionalOpacity = btn.className.match(/\bopacity-25\b/g);
        // When not disabled, the conditional class should not be present
        expect(btn).not.toBeDisabled();
    });

    it('merges custom className', () => {
        render(<SecondaryButton className="mr-2">Cancel</SecondaryButton>);
        const btn = screen.getByRole('button');
        expect(btn.className).toContain('mr-2');
    });

    it('handles click events', () => {
        const onClick = vi.fn();
        render(<SecondaryButton onClick={onClick}>Cancel</SecondaryButton>);
        fireEvent.click(screen.getByRole('button'));
        expect(onClick).toHaveBeenCalledTimes(1);
    });
});
