import { useState, useCallback } from 'react';
import { useChannel } from './useChannel';

/**
 * Hook for subscribing to the private admin channel.
 * Returns live admin dashboard metrics.
 *
 * @param {object} initial - Initial metrics from Inertia props
 * @returns {{ metrics }}
 */
export function useAdminMetrics(initial = {}) {
    const [metrics, setMetrics] = useState(initial);

    useChannel('admin', 'AdminMetricsUpdated', useCallback((data) => {
        setMetrics((prev) => ({ ...prev, ...data }));
    }, []), { private: true });

    return { metrics };
}

export default useAdminMetrics;
