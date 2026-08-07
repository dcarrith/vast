import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useWsGlow } from '@/hooks/useWsGlow';

beforeEach(() => {
    vi.useFakeTimers();
});

afterEach(() => {
    vi.useRealTimers();
});

describe('useWsGlow', () => {
    it('returns empty string on initial mount', () => {
        const { result } = renderHook(() => useWsGlow('initial-value'));
        expect(result.current).toBe('');
    });

    it('returns glow class when value changes', () => {
        const { result, rerender } = renderHook(
            ({ value }) => useWsGlow(value),
            { initialProps: { value: 'a' } }
        );
        expect(result.current).toBe('');

        rerender({ value: 'b' });
        expect(result.current).toBe('ws-glow ws-glow--cyan');
    });

    it('glow fades after default duration (1500ms)', () => {
        const { result, rerender } = renderHook(
            ({ value }) => useWsGlow(value),
            { initialProps: { value: 'a' } }
        );

        rerender({ value: 'b' });
        expect(result.current).toBe('ws-glow ws-glow--cyan');

        act(() => {
            vi.advanceTimersByTime(1500);
        });
        expect(result.current).toBe('');
    });

    it('glow fades after custom duration', () => {
        const { result, rerender } = renderHook(
            ({ value }) => useWsGlow(value, { duration: 500 }),
            { initialProps: { value: 'a' } }
        );

        rerender({ value: 'b' });
        expect(result.current).toBe('ws-glow ws-glow--cyan');

        act(() => {
            vi.advanceTimersByTime(499);
        });
        expect(result.current).toBe('ws-glow ws-glow--cyan');

        act(() => {
            vi.advanceTimersByTime(1);
        });
        expect(result.current).toBe('');
    });

    it('uses custom color in class name', () => {
        const { result, rerender } = renderHook(
            ({ value }) => useWsGlow(value, { color: 'green' }),
            { initialProps: { value: 'a' } }
        );

        rerender({ value: 'b' });
        expect(result.current).toBe('ws-glow ws-glow--green');
    });

    it('re-triggers glow on rapid successive changes', () => {
        const { result, rerender } = renderHook(
            ({ value }) => useWsGlow(value, { duration: 1000 }),
            { initialProps: { value: 'a' } }
        );

        rerender({ value: 'b' });
        expect(result.current).toBe('ws-glow ws-glow--cyan');

        act(() => {
            vi.advanceTimersByTime(500);
        });
        expect(result.current).toBe('ws-glow ws-glow--cyan');

        // Change again before timeout
        rerender({ value: 'c' });
        expect(result.current).toBe('ws-glow ws-glow--cyan');

        // Original timeout would have fired at 1000ms, but timer was reset
        act(() => {
            vi.advanceTimersByTime(500);
        });
        expect(result.current).toBe('ws-glow ws-glow--cyan');

        act(() => {
            vi.advanceTimersByTime(500);
        });
        expect(result.current).toBe('');
    });

    it('does not glow when value stays the same', () => {
        const { result, rerender } = renderHook(
            ({ value }) => useWsGlow(value),
            { initialProps: { value: 'same' } }
        );

        rerender({ value: 'same' });
        expect(result.current).toBe('');
    });
});
