import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import PrimaryButton from '@/Components/PrimaryButton';

describe('PrimaryButton', () => {
    it('renders children text', () => {
        render(<PrimaryButton>Submit</PrimaryButton>);
        expect(screen.getByText('Submit')).toBeInTheDocument();
    });

    it('renders as a button element', () => {
        render(<PrimaryButton>Go</PrimaryButton>);
        expect(screen.getByRole('button', { name: 'Go' })).toBeInTheDocument();
    });

    it('applies gray background classes', () => {
        render(<PrimaryButton>Submit</PrimaryButton>);
        const btn = screen.getByRole('button');
        expect(btn.className).toContain('bg-gray-800');
    });

    it('applies opacity-25 when disabled', () => {
        render(<PrimaryButton disabled>Submit</PrimaryButton>);
        const btn = screen.getByRole('button');
        expect(btn).toBeDisabled();
        expect(btn.className).toContain('opacity-25');
    });

    it('does not apply opacity-25 when not disabled', () => {
        render(<PrimaryButton>Submit</PrimaryButton>);
        const btn = screen.getByRole('button');
        expect(btn.className).not.toContain('opacity-25');
    });

    it('merges custom className', () => {
        render(<PrimaryButton className="ml-2">Submit</PrimaryButton>);
        const btn = screen.getByRole('button');
        expect(btn.className).toContain('ml-2');
    });

    it('handles click events', () => {
        const onClick = vi.fn();
        render(<PrimaryButton onClick={onClick}>Submit</PrimaryButton>);
        fireEvent.click(screen.getByRole('button'));
        expect(onClick).toHaveBeenCalledTimes(1);
    });

    it('passes through additional props', () => {
        render(<PrimaryButton data-testid="primary-btn" type="submit">Go</PrimaryButton>);
        const btn = screen.getByTestId('primary-btn');
        expect(btn).toHaveAttribute('type', 'submit');
    });
});
