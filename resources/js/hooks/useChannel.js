import { useEffect, useRef } from 'react';
import echo from '@/echo';

/**
 * Subscribe to a public or private Echo channel and listen for an event.
 * Automatically cleans up the subscription on unmount.
 *
 * @param {string} channelName - Channel name (e.g., 'pool', 'farmer.0x123')
 * @param {string} eventName - Event class name (e.g., 'PoolStatsUpdated')
 * @param {function} callback - Called with event data when received
 * @param {object} options - { private: boolean } for private channels
 */
export function useChannel(channelName, eventName, callback, options = {}) {
    const callbackRef = useRef(callback);
    callbackRef.current = callback;

    useEffect(() => {
        if (!channelName || !eventName || !echo) return;

        const channel = options.private
            ? echo.private(channelName)
            : echo.channel(channelName);

        channel.listen(`.${eventName}`, (data) => {
            callbackRef.current(data);
        });

        return () => {
            channel.stopListening(`.${eventName}`);
            if (options.private) {
                echo.leaveChannel(`private-${channelName}`);
            } else {
                echo.leaveChannel(channelName);
            }
        };
    }, [channelName, eventName, options.private]);
}

export default useChannel;
