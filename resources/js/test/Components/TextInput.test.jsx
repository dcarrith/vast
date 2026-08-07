import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { createRef } from 'react';
import { ThemeProvider } from '@/Contexts/ThemeContext';
import TextInput from '@/Components/TextInput';

function renderWithTheme(ui, theme = 'matrix') {
    return render(<ThemeProvider initialTheme={theme}>{ui}</ThemeProvider>);
}

describe('TextInput', () => {
    it('renders an input element', () => {
        renderWithTheme(<TextInput data-testid="input" />);
        expect(screen.getByTestId('input')).toBeInTheDocument();
        expect(screen.getByTestId('input').tagName).toBe('INPUT');
    });

    it('defaults to type="text"', () => {
        renderWithTheme(<TextInput data-testid="input" />);
        expect(screen.getByTestId('input')).toHaveAttribute('type', 'text');
    });

    it('accepts custom type', () => {
        renderWithTheme(<TextInput type="email" data-testid="input" />);
        expect(screen.getByTestId('input')).toHaveAttribute('type', 'email');
    });

    it('applies theme-aware classes', () => {
        renderWithTheme(<TextInput data-testid="input" />);
        const input = screen.getByTestId('input');
        expect(input.className).toContain('bg-black');
        expect(input.className).toContain('rounded-none');
    });

    it('merges custom className', () => {
        renderWithTheme(<TextInput className="w-full" data-testid="input" />);
        const input = screen.getByTestId('input');
        expect(input.className).toContain('w-full');
    });

    it('auto-focuses when isFocused is true', () => {
        renderWithTheme(<TextInput isFocused={true} data-testid="input" />);
        expect(screen.getByTestId('input')).toHaveFocus();
    });

    it('does not auto-focus when isFocused is false', () => {
        renderWithTheme(<TextInput isFocused={false} data-testid="input" />);
        expect(screen.getByTestId('input')).not.toHaveFocus();
    });

    it('exposes focus via imperative handle ref', () => {
        const ref = createRef();
        renderWithTheme(<TextInput ref={ref} data-testid="input" />);
        ref.current.focus();
        expect(screen.getByTestId('input')).toHaveFocus();
    });

    it('handles onChange events', () => {
        const onChange = vi.fn();
        renderWithTheme(<TextInput onChange={onChange} data-testid="input" />);
        fireEvent.change(screen.getByTestId('input'), { target: { value: 'hello' } });
        expect(onChange).toHaveBeenCalledTimes(1);
    });

    it('passes through additional props', () => {
        renderWithTheme(<TextInput placeholder="Enter text" name="field" data-testid="input" />);
        const input = screen.getByTestId('input');
        expect(input).toHaveAttribute('placeholder', 'Enter text');
        expect(input).toHaveAttribute('name', 'field');
    });
});
