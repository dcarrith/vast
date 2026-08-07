import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import DangerButton from '@/Components/DangerButton';

describe('DangerButton', () => {
    it('renders children text', () => {
        render(<DangerButton>Delete</DangerButton>);
        expect(screen.getByText('Delete')).toBeInTheDocument();
    });

    it('renders as a button element', () => {
        render(<DangerButton>Click</DangerButton>);
        expect(screen.getByRole('button', { name: 'Click' })).toBeInTheDocument();
    });

    it('applies red background classes', () => {
        render(<DangerButton>Delete</DangerButton>);
        const btn = screen.getByRole('button');
        expect(btn.className).toContain('bg-red-600');
    });

    it('applies opacity-25 when disabled', () => {
        render(<DangerButton disabled>Delete</DangerButton>);
        const btn = screen.getByRole('button');
        expect(btn).toBeDisabled();
        expect(btn.className).toContain('opacity-25');
    });

    it('does not apply opacity-25 when not disabled', () => {
        render(<DangerButton>Delete</DangerButton>);
        const btn = screen.getByRole('button');
        expect(btn.className).not.toContain('opacity-25');
    });

    it('merges custom className', () => {
        render(<DangerButton className="mt-4">Delete</DangerButton>);
        const btn = screen.getByRole('button');
        expect(btn.className).toContain('mt-4');
    });

    it('handles click events', () => {
        const onClick = vi.fn();
        render(<DangerButton onClick={onClick}>Delete</DangerButton>);
        fireEvent.click(screen.getByRole('button'));
        expect(onClick).toHaveBeenCalledTimes(1);
    });

    it('passes through additional props', () => {
        render(<DangerButton data-testid="danger-btn" type="submit">Go</DangerButton>);
        const btn = screen.getByTestId('danger-btn');
        expect(btn).toHaveAttribute('type', 'submit');
    });
});
