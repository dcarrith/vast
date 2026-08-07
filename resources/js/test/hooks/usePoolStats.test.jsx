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

import { usePoolStats } from '@/hooks/usePoolStats';

describe('usePoolStats', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('returns default null/empty values when no initial data', () => {
        const { result } = renderHook(() => usePoolStats());
        expect(result.current.poolStats).toBeNull();
        expect(result.current.recentBlocks).toEqual([]);
        expect(result.current.leaderboard).toEqual([]);
    });

    it('returns initial globalStats', () => {
        const initial = {
            globalStats: { pool_space: '10.5 PiB', farmers_online: 42 },
        };
        const { result } = renderHook(() => usePoolStats(initial));
        expect(result.current.poolStats).toEqual({
            pool_space: '10.5 PiB',
            farmers_online: 42,
        });
    });

    it('returns initial recentBlocks', () => {
        const initial = {
            recentBlocks: [{ height: 100 }, { height: 99 }],
        };
        const { result } = renderHook(() => usePoolStats(initial));
        expect(result.current.recentBlocks).toHaveLength(2);
        expect(result.current.recentBlocks[0].height).toBe(100);
    });

    it('returns initial rankings as leaderboard', () => {
        const initial = {
            rankings: [{ launcher_id: '0x1', points: 500 }],
        };
        const { result } = renderHook(() => usePoolStats(initial));
        expect(result.current.leaderboard).toHaveLength(1);
        expect(result.current.leaderboard[0].launcher_id).toBe('0x1');
    });

    it('handles empty initial object', () => {
        const { result } = renderHook(() => usePoolStats({}));
        expect(result.current.poolStats).toBeNull();
        expect(result.current.recentBlocks).toEqual([]);
        expect(result.current.leaderboard).toEqual([]);
    });

    it('does not throw when hook is unmounted', () => {
        const { unmount } = renderHook(() => usePoolStats());
        expect(() => unmount()).not.toThrow();
    });

    it('updates poolStats on PoolStatsUpdated event', () => {
        const { result } = renderHook(() => usePoolStats({ globalStats: { farmers_online: 10 } }));
        act(() => {
            triggerEvent('PoolStatsUpdated', { pool_space: '20 PiB' });
        });
        expect(result.current.poolStats).toEqual({ farmers_online: 10, pool_space: '20 PiB' });
    });

    it('adds new block on NewBlockFound event', () => {
        const { result } = renderHook(() => usePoolStats({ recentBlocks: [{ height: 10 }] }));
        act(() => {
            triggerEvent('NewBlockFound', { height: 11 });
        });
        expect(result.current.recentBlocks).toEqual([{ height: 11 }, { height: 10 }]);
    });

    it('updates leaderboard on LeaderboardUpdated event', () => {
        const { result } = renderHook(() => usePoolStats());
        act(() => {
            triggerEvent('LeaderboardUpdated', { rankings: [{ id: 1 }] });
        });
        expect(result.current.leaderboard).toEqual([{ id: 1 }]);
    });

    it('does not update leaderboard if rankings is missing in LeaderboardUpdated event', () => {
        const { result } = renderHook(() => usePoolStats({ rankings: [{ id: 1 }] }));
        act(() => {
            triggerEvent('LeaderboardUpdated', {}); // missing rankings
        });
        expect(result.current.leaderboard).toEqual([{ id: 1 }]);
    });
});
