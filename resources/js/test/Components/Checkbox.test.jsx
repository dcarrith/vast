import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Checkbox from '@/Components/Checkbox';

describe('Checkbox', () => {
    it('renders an input checkbox', () => {
        render(<Checkbox />);
        const checkbox = screen.getByRole('checkbox');
        expect(checkbox).toBeInTheDocument();
        expect(checkbox.type).toBe('checkbox');
    });

    it('is unchecked by default', () => {
        render(<Checkbox />);
        expect(screen.getByRole('checkbox')).not.toBeChecked();
    });

    it('can be toggled', async () => {
        const user = userEvent.setup();
        render(<Checkbox />);
        const checkbox = screen.getByRole('checkbox');
        await user.click(checkbox);
        expect(checkbox).toBeChecked();
    });

    it('applies custom className', () => {
        render(<Checkbox className="custom-check" />);
        const checkbox = screen.getByRole('checkbox');
        expect(checkbox).toHaveClass('custom-check');
    });
});
