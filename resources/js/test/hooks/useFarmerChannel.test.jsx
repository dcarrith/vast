import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

const { mockUseChannel, triggerEvent } = vi.hoisted(() => {
    const listeners = {};
    return {
        triggerEvent: (event, data) => {
            if (listeners[event]) {
                listeners[event](data);
            }
        },
        mockUseChannel: vi.fn((channelName, eventName, callback) => {
            listeners[eventName] = callback;
        })
    };
});

vi.mock('@/hooks/useChannel', () => ({
    useChannel: mockUseChannel
}));

import { useFarmerChannel } from '@/hooks/useFarmerChannel';

describe('useFarmerChannel', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('returns default initial state', () => {
        const { result } = renderHook(() => useFarmerChannel('0x123'));
        expect(result.current.latestPartial).toBeNull();
        expect(result.current.farmerStats).toBeNull();
        expect(result.current.payouts).toEqual([]);
        expect(result.current.partialCount).toBe(0);
    });

    it('returns initial stats when provided', () => {
        const initial = {
            stats: { points: 1000, estimated_size: 5.2 },
        };
        const { result } = renderHook(() => useFarmerChannel('0x123', initial));
        expect(result.current.farmerStats).toEqual({
            points: 1000,
            estimated_size: 5.2,
        });
    });

    it('returns initial payouts when provided', () => {
        const initial = {
            payouts: [{ amount: 100 }, { amount: 200 }],
        };
        const { result } = renderHook(() => useFarmerChannel('0x123', initial));
        expect(result.current.payouts).toHaveLength(2);
    });

    it('constructs channel name from launcherId', () => {
        // With echo mocked as null, this verifies no error with valid id
        expect(() => {
            renderHook(() => useFarmerChannel('0x123abc'));
        }).not.toThrow();
    });

    it('handles null launcherId gracefully', () => {
        const { result } = renderHook(() => useFarmerChannel(null));
        expect(result.current.latestPartial).toBeNull();
        expect(result.current.farmerStats).toBeNull();
        expect(result.current.payouts).toEqual([]);
    });

    it('handles empty initial object', () => {
        const { result } = renderHook(() => useFarmerChannel('0x123', {}));
        expect(result.current.farmerStats).toBeNull();
        expect(result.current.payouts).toEqual([]);
    });

    it('does not throw when hook is unmounted', () => {
        const { unmount } = renderHook(() => useFarmerChannel('0x123'));
        expect(() => unmount()).not.toThrow();
    });

    it('updates state when PartialReceived event is triggered', () => {
        const { result } = renderHook(() => useFarmerChannel('0x123', { stats: { points: 100 } }));

        act(() => {
            triggerEvent('PartialReceived', {
                hash: '123',
                new_total_points: 150
            });
        });

        expect(result.current.latestPartial).toEqual({ hash: '123', new_total_points: 150 });
        expect(result.current.partialCount).toBe(1);
        expect(result.current.farmerStats.points).toBe(150);
    });

    it('updates FarmerStats when FarmerStatsUpdated event is triggered', () => {
        const { result } = renderHook(() => useFarmerChannel('0x123', { stats: { points: 100 } }));

        act(() => {
            triggerEvent('FarmerStatsUpdated', {
                estimated_size: 10.5
            });
        });

        expect(result.current.farmerStats).toEqual({ points: 100, estimated_size: 10.5 });
    });

    it('adds payout when PayoutProcessed event is triggered', () => {
        const { result } = renderHook(() => useFarmerChannel('0x123', { payouts: [{ amount: 50 }] }));

        act(() => {
            triggerEvent('PayoutProcessed', { amount: 200 });
        });

        expect(result.current.payouts).toEqual([{ amount: 200 }, { amount: 50 }]);
    });

    it('updates state when PartialReceived event is triggered and stats are null', () => {
        const { result } = renderHook(() => useFarmerChannel('0x123'));

        act(() => {
            triggerEvent('PartialReceived', {
                hash: '123',
                new_total_points: 150
            });
        });

        expect(result.current.latestPartial).toEqual({ hash: '123', new_total_points: 150 });
        expect(result.current.partialCount).toBe(1);
        expect(result.current.farmerStats).toBeNull();
    });

    it('does not update farmerStats points when new_total_points is undefined', () => {
        const { result } = renderHook(() => useFarmerChannel('0x123', { stats: { points: 100 } }));

        act(() => {
            triggerEvent('PartialReceived', {
                hash: '456',
            });
        });

        expect(result.current.latestPartial).toEqual({ hash: '456' });
        expect(result.current.farmerStats.points).toBe(100);
    });
});
