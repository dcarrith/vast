import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider, useTheme, themes } from '@/Contexts/ThemeContext';

// Helper: component that exposes theme context values
function ThemeConsumer() {
    const { theme, setTheme, currentTheme } = useTheme();
    return (
        <div>
            <span data-testid="theme-name">{theme}</span>
            <span data-testid="chart-color">{currentTheme.chartColor}</span>
            <button onClick={() => setTheme('plasma')}>Switch to Plasma</button>
            <button onClick={() => setTheme('void')}>Switch to Void</button>
            <button onClick={() => setTheme('matrix')}>Switch to Matrix</button>
        </div>
    );
}

beforeEach(() => {
    window.localStorage.clear();
    vi.clearAllMocks();
    globalThis.fetch = vi.fn().mockResolvedValue(new Response());
});

describe('ThemeContext', () => {
    it('defaults to matrix theme', () => {
        render(
            <ThemeProvider>
                <ThemeConsumer />
            </ThemeProvider>
        );
        expect(screen.getByTestId('theme-name').textContent).toBe('matrix');
    });

    it('respects initialTheme prop', () => {
        render(
            <ThemeProvider initialTheme="plasma">
                <ThemeConsumer />
            </ThemeProvider>
        );
        expect(screen.getByTestId('theme-name').textContent).toBe('plasma');
    });

    it('provides correct chart color for matrix', () => {
        render(
            <ThemeProvider initialTheme="matrix">
                <ThemeConsumer />
            </ThemeProvider>
        );
        expect(screen.getByTestId('chart-color').textContent).toBe('#22c55e');
    });

    it('provides correct chart color for plasma', () => {
        render(
            <ThemeProvider initialTheme="plasma">
                <ThemeConsumer />
            </ThemeProvider>
        );
        expect(screen.getByTestId('chart-color').textContent).toBe('#06B6D4');
    });

    it('provides correct chart color for void', () => {
        render(
            <ThemeProvider initialTheme="void">
                <ThemeConsumer />
            </ThemeProvider>
        );
        expect(screen.getByTestId('chart-color').textContent).toBe('#EA580C');
    });

    it('switches theme on setTheme call', async () => {
        const user = userEvent.setup();
        render(
            <ThemeProvider initialTheme="matrix">
                <ThemeConsumer />
            </ThemeProvider>
        );
        expect(screen.getByTestId('theme-name').textContent).toBe('matrix');
        await user.click(screen.getByText('Switch to Plasma'));
        expect(screen.getByTestId('theme-name').textContent).toBe('plasma');
    });

    it('persists theme to localStorage', async () => {
        const user = userEvent.setup();
        render(
            <ThemeProvider initialTheme="matrix">
                <ThemeConsumer />
            </ThemeProvider>
        );
        await user.click(screen.getByText('Switch to Void'));
        expect(window.localStorage.setItem).toHaveBeenCalledWith('vast_theme', 'void');
    });

    it('restores theme from localStorage', () => {
        window.localStorage.getItem.mockReturnValue('void');
        render(
            <ThemeProvider>
                <ThemeConsumer />
            </ThemeProvider>
        );
        expect(screen.getByTestId('theme-name').textContent).toBe('void');
    });

    it('falls back to matrix if stored theme is invalid', () => {
        window.localStorage.getItem.mockReturnValue('nonexistent_theme');
        render(
            <ThemeProvider>
                <ThemeConsumer />
            </ThemeProvider>
        );
        expect(screen.getByTestId('theme-name').textContent).toBe('matrix');
    });

    it('ignores invalid theme names', async () => {
        const user = userEvent.setup();

        function InvalidThemeSetter() {
            const { theme, setTheme } = useTheme();
            return (
                <div>
                    <span data-testid="theme">{theme}</span>
                    <button onClick={() => setTheme('nonexistent')}>Bad Theme</button>
                </div>
            );
        }

        render(
            <ThemeProvider initialTheme="matrix">
                <InvalidThemeSetter />
            </ThemeProvider>
        );
        await user.click(screen.getByText('Bad Theme'));
        expect(screen.getByTestId('theme').textContent).toBe('matrix');
    });

    it('calls fetch to persist theme to server', async () => {
        const user = userEvent.setup();
        render(
            <ThemeProvider initialTheme="matrix">
                <ThemeConsumer />
            </ThemeProvider>
        );
        await user.click(screen.getByText('Switch to Plasma'));
        expect(globalThis.fetch).toHaveBeenCalledWith('/profile/theme', expect.objectContaining({
            method: 'PATCH',
        }));
    });

    it('catches and ignores network errors when persisting theme', async () => {
        const user = userEvent.setup();
        globalThis.fetch = vi.fn().mockRejectedValue(new Error('Network error'));
        render(
            <ThemeProvider initialTheme="matrix">
                <ThemeConsumer />
            </ThemeProvider>
        );
        await user.click(screen.getByText('Switch to Plasma'));
        // It should update theme and not crash
        expect(screen.getByTestId('theme-name').textContent).toBe('plasma');
    });
});

describe('themes object', () => {
    it('has exactly 3 themes', () => {
        expect(Object.keys(themes)).toHaveLength(3);
    });

    it('has matrix, plasma, and void themes', () => {
        expect(themes).toHaveProperty('matrix');
        expect(themes).toHaveProperty('plasma');
        expect(themes).toHaveProperty('void');
    });

    it.each(['matrix', 'plasma', 'void'])('%s theme has all required keys', (themeName) => {
        const t = themes[themeName];
        const requiredKeys = [
            'bg', 'text', 'textDim', 'textBright', 'textMuted',
            'chartColor', 'gradientFrom', 'gradientTo',
            'cardBg', 'cardBorder', 'title', 'icon', 'font',
            'border500', 'border800', 'border900',
            'activeBg', 'activeBorder', 'activeText',
            'colors',
        ];
        for (const key of requiredKeys) {
            expect(t, `${themeName} missing key: ${key}`).toHaveProperty(key);
        }
    });

    it.each(['matrix', 'plasma', 'void'])('%s theme colors has primary and background', (themeName) => {
        const c = themes[themeName].colors;
        expect(c).toHaveProperty('primary');
        expect(c).toHaveProperty('background');
        expect(c).toHaveProperty('border');
        expect(c).toHaveProperty('glow');
    });
});

describe('useTheme', () => {
    it('throws when used outside ThemeProvider', () => {
        // Suppress expected errors from React and JSDOM
        const originalError = console.error;
        console.error = vi.fn();

        const errorHandler = (e) => e.preventDefault();
        window.addEventListener('error', errorHandler);

        expect(() => {
            function Orphan() {
                useTheme();
                return null;
            }
            render(<Orphan />);
        }).toThrow('useTheme must be used within a ThemeProvider');

        console.error = originalError;
        window.removeEventListener('error', errorHandler);
    });
});
