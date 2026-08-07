import { useEffect, useRef, useState } from 'react';

/**
 * Visual debug hook — returns a CSS class that triggers a glow animation
 * whenever `value` changes (ignoring the initial mount).
 *
 * Usage:
 *   const glowClass = useWsGlow(poolStats?.farmerCount);
 *   <span className={glowClass}>{poolStats?.farmerCount}</span>
 *
 * The glow lasts 1.5s and fades out automatically.
 *
 * @param {*} value - The value to watch for changes
 * @param {object} options
 * @param {number} options.duration - Glow duration in ms (default 1500)
 * @param {string} options.color - Glow color (default 'cyan')
 * @returns {string} CSS class name to apply ('ws-glow' when active, '' otherwise)
 */
export function useWsGlow(value, { duration = 1500, color = 'cyan' } = {}) {
    const [glowing, setGlowing] = useState(false);
    const isFirstRender = useRef(true);
    const timerRef = useRef(null);

    useEffect(() => {
        // Skip the initial mount — only glow on subsequent updates
        if (isFirstRender.current) {
            isFirstRender.current = false;
            return;
        }

        // Trigger glow
        setGlowing(true);

        // Clear any existing timer
        if (timerRef.current) {
            clearTimeout(timerRef.current);
        }

        // Remove glow after duration
        timerRef.current = setTimeout(() => {
            setGlowing(false);
        }, duration);

        return () => {
            clearTimeout(timerRef.current);
        };
    }, [value, duration]);

    return glowing ? `ws-glow ws-glow--${color}` : '';
}

export default useWsGlow;
