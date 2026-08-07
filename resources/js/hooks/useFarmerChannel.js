import { useState, useCallback } from 'react';
import { useChannel } from './useChannel';

/**
 * Hook for subscribing to a private farmer channel.
 * Returns live partials, stats, and payouts for the given farmer.
 *
 * @param {string} launcherId - Farmer's launcher_id
 * @param {object} initial - Initial data from Inertia props
 * @returns {{ partials, farmerStats, payouts, latestPartial }}
 */
export function useFarmerChannel(launcherId, initial = {}) {
    const [latestPartial, setLatestPartial] = useState(null);
    const [farmerStats, setFarmerStats] = useState(initial.stats ?? null);
    const [payouts, setPayouts] = useState(initial.payouts ?? []);
    const [partialCount, setPartialCount] = useState(0);

    const channelName = launcherId ? `farmer.${launcherId}` : null;

    // New partial received
    useChannel(channelName, 'PartialReceived', useCallback((data) => {
        setLatestPartial(data);
        setPartialCount((prev) => prev + 1);
        // Update farmer stats with new total points if available
        if (data.new_total_points !== undefined) {
            setFarmerStats((prev) => prev ? { ...prev, points: data.new_total_points } : prev);
        }
    }, []), { private: true });

    // Farmer stats update (overview, harvesters, blocks)
    useChannel(channelName, 'FarmerStatsUpdated', useCallback((data) => {
        setFarmerStats((prev) => ({ ...prev, ...data }));
    }, []), { private: true });

    // Payout processed
    useChannel(channelName, 'PayoutProcessed', useCallback((data) => {
        setPayouts((prev) => [data, ...prev]);
    }, []), { private: true });

    return { latestPartial, farmerStats, payouts, partialCount };
}

export default useFarmerChannel;
