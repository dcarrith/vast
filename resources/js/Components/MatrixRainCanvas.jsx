import { useEffect, useRef } from 'react';

const GLYPHS = '0123456789ABCDEFVASTFARMCHIAPOS2ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉ';

/**
 * Ambient Green Matrix Digital Rain `<canvas>` (`modern-web-guidance` `motion` & `efficient-background-processing`):
 * - Purely decorative (`aria-hidden="true"`), ultra-subtle opacity (`0.09`) so text contrast stays >= 7:1
 * - Disabled automatically when `prefers-reduced-motion: reduce` is active or user clicks `Pause Motion`
 * - Pauses `requestAnimationFrame` immediately when `document.hidden` (`visibilitychange`)
 */
export default function MatrixRainCanvas({ paused = false, theme = 'matrix' }) {
    const canvasRef = useRef(null);

    useEffect(() => {
        if (typeof window === 'undefined') return undefined;
        if (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent || '')) {
            return undefined;
        }
        const mql =
            typeof window.matchMedia === 'function'
                ? window.matchMedia('(prefers-reduced-motion: reduce)')
                : null;
        if (paused || mql?.matches) return undefined;

        const canvas = canvasRef.current;
        if (!canvas || typeof canvas.getContext !== 'function') return undefined;
        const ctx = canvas.getContext('2d');
        if (!ctx) return undefined;

        let rafId = null;
        let lastFrame = 0;
        let cols = 0;
        let drops = [];

        const primaryHex =
            theme === 'plasma' ? '#a855f7' : theme === 'void' ? '#f59e0b' : '#22c55e';

        const resize = () => {
            canvas.width = window.innerWidth || 1280;
            canvas.height = window.innerHeight || 720;
            cols = Math.max(8, Math.floor(canvas.width / 22));
            drops = Array.from({ length: cols }, (_, i) => ((i * 7) % 40) - 20);
        };

        resize();

        const draw = (ts) => {
            if (document.hidden) {
                rafId = null;
                return;
            }
            if (ts - lastFrame >= 75) {
                lastFrame = ts;
                ctx.fillStyle = 'rgba(6, 10, 7, 0.14)';
                ctx.fillRect(0, 0, canvas.width, canvas.height);
                ctx.fillStyle = primaryHex;
                ctx.font = '12px ui-monospace, SFMono-Regular, Menlo, monospace';

                for (let i = 0; i < drops.length; i += 1) {
                    const ch = GLYPHS[(i * 13 + Math.abs(drops[i])) % GLYPHS.length];
                    ctx.fillText(ch, i * 22, drops[i] * 18);
                    if (drops[i] * 18 > canvas.height && (i + ts) % 19 < 2) {
                        drops[i] = 0;
                    }
                    drops[i] += 1;
                }
            }
            rafId = window.requestAnimationFrame(draw);
        };

        const onVisibility = () => {
            if (document.hidden) {
                if (rafId) {
                    window.cancelAnimationFrame(rafId);
                    rafId = null;
                }
            } else if (!rafId) {
                rafId = window.requestAnimationFrame(draw);
            }
        };

        rafId = window.requestAnimationFrame(draw);
        window.addEventListener('resize', resize);
        document.addEventListener('visibilitychange', onVisibility);

        return () => {
            if (rafId) window.cancelAnimationFrame(rafId);
            window.removeEventListener('resize', resize);
            document.removeEventListener('visibilitychange', onVisibility);
        };
    }, [paused, theme]);

    return (
        <canvas
            ref={canvasRef}
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-0 opacity-[0.085]"
        />
    );
}
