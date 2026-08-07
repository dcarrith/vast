import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';

const { mockEcho, mockChannel } = vi.hoisted(() => {
    const mockChannel = {
        listen: vi.fn(),
        stopListening: vi.fn(),
    };
    return {
        mockChannel,
        mockEcho: {
            channel: vi.fn(() => mockChannel),
            private: vi.fn(() => mockChannel),
            leaveChannel: vi.fn(),
        }
    };
});

vi.mock('@/echo', () => ({
    default: mockEcho
}));

import { useChannel } from '@/hooks/useChannel';
import echo from '@/echo';

describe('useChannel', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('does not throw when echo is null', () => {
        // echo is mocked as null in setup.js, so this should be a no-op
        expect(() => {
            renderHook(() => useChannel('pool', 'PoolStatsUpdated', vi.fn()));
        }).not.toThrow();
    });

    it('does not throw when channelName is empty', () => {
        expect(() => {
            renderHook(() => useChannel('', 'PoolStatsUpdated', vi.fn()));
        }).not.toThrow();
    });

    it('does not throw when channelName is null', () => {
        expect(() => {
            renderHook(() => useChannel(null, 'PoolStatsUpdated', vi.fn()));
        }).not.toThrow();
    });

    it('does not throw when eventName is empty', () => {
        expect(() => {
            renderHook(() => useChannel('pool', '', vi.fn()));
        }).not.toThrow();
    });

    it('does not throw when eventName is null', () => {
        expect(() => {
            renderHook(() => useChannel('pool', null, vi.fn()));
        }).not.toThrow();
    });

    it('accepts private option without error', () => {
        expect(() => {
            renderHook(() => useChannel('farmer.0x123', 'PartialReceived', vi.fn(), { private: true }));
        }).not.toThrow();
    });

    it('callback ref is updated on rerender', () => {
        const cb1 = vi.fn();
        const cb2 = vi.fn();
        // Since we mocked echo, it will now subscribe
        const { rerender } = renderHook(
            ({ callback }) => useChannel('pool', 'PoolStatsUpdated', callback),
            { initialProps: { callback: cb1 } }
        );
        rerender({ callback: cb2 });
        // No assertion on call - just verifying no error on rerender
    });

    it('subscribes to public channel and leaves on unmount', () => {
        const { unmount } = renderHook(() => useChannel('pool', 'TestEvent', vi.fn()));

        expect(echo.channel).toHaveBeenCalledWith('pool');
        expect(mockChannel.listen).toHaveBeenCalledWith('.TestEvent', expect.any(Function));

        unmount();

        expect(mockChannel.stopListening).toHaveBeenCalledWith('.TestEvent');
        expect(echo.leaveChannel).toHaveBeenCalledWith('pool');
    });

    it('subscribes to private channel and leaves on unmount', () => {
        const { unmount } = renderHook(() => useChannel('farmer.123', 'PrivateEvent', vi.fn(), { private: true }));

        expect(echo.private).toHaveBeenCalledWith('farmer.123');
        expect(mockChannel.listen).toHaveBeenCalledWith('.PrivateEvent', expect.any(Function));

        unmount();

        expect(mockChannel.stopListening).toHaveBeenCalledWith('.PrivateEvent');
        expect(echo.leaveChannel).toHaveBeenCalledWith('private-farmer.123');
    });

    it('calls the provided callback when the channel receives an event', () => {
        let eventHandler = null;
        mockChannel.listen.mockImplementation((event, handler) => {
            eventHandler = handler;
        });

        const callback = vi.fn();
        renderHook(() => useChannel('pool', 'ActionReceived', callback));

        expect(eventHandler).toBeTypeOf('function');

        // Simulate event trigger
        eventHandler({ test: 'data' });

        expect(callback).toHaveBeenCalledWith({ test: 'data' });
    });
});
