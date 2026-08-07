import { describe, it, expect, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import useAdminMetrics from '../../hooks/useAdminMetrics';
import * as useChannelModule from '../../hooks/useChannel';

describe('useAdminMetrics', () => {
    it('returns initial metrics', () => {
        vi.spyOn(useChannelModule, 'useChannel').mockImplementation(() => { });
        const initial = { users: 10, revenue: 100 };
        const { result } = renderHook(() => useAdminMetrics(initial));

        expect(result.current.metrics).toEqual(initial);
    });

    it('updates metrics when channel event is received', () => {
        let callback = null;
        vi.spyOn(useChannelModule, 'useChannel').mockImplementation((channel, event, cb) => {
            callback = cb;
        });

        const initial = { users: 10, revenue: 100 };
        const { result } = renderHook(() => useAdminMetrics(initial));

        expect(result.current.metrics).toEqual(initial);

        act(() => {
            if (callback) {
                callback({ revenue: 150 });
            }
        });

        expect(result.current.metrics).toEqual({ users: 10, revenue: 150 });
    });
});
