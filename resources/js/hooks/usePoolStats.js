import { useState, useCallback } from 'react';
import { useChannel } from './useChannel';

/**
 * Hook for subscribing to the public 'pool' channel.
 * Returns live pool stats, recent blocks, and leaderboard data.
 *
 * @param {object} initial - Initial data from Inertia props
 * @returns {{ poolStats, recentBlocks, leaderboard }}
 */
export function usePoolStats(initial = {}) {
    const [poolStats, setPoolStats] = useState(initial.globalStats ?? null);
    const [recentBlocks, setRecentBlocks] = useState(initial.recentBlocks ?? []);
    const [leaderboard, setLeaderboard] = useState(initial.rankings ?? []);

    // Pool stats updates
    useChannel('pool', 'PoolStatsUpdated', useCallback((data) => {
        setPoolStats((prev) => ({ ...prev, ...data }));
    }, []));

    // New block found
    useChannel('pool', 'NewBlockFound', useCallback((data) => {
        setRecentBlocks((prev) => [data, ...prev.slice(0, 19)]);
    }, []));

    // Leaderboard updates
    useChannel('pool', 'LeaderboardUpdated', useCallback((data) => {
        if (data.rankings) {
            setLeaderboard(data.rankings);
        }
    }, []));

    return { poolStats, recentBlocks, leaderboard };
}

export default usePoolStats;
