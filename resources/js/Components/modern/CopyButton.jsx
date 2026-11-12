import { useEffect, useId, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';

/**
 * Accessible Copy Button implementing `modern-web-guidance` `copy-button`:
 * - Invoker Command (`command="--copy"` + `commandfor`) with click fallback when `!('CommandEvent' in window)`
 * - Minimum 24x24 CSS px target size
 * - Sibling `<span role="status">` hidden via `opacity` (never `display: none` / `visibility: hidden`)
 * - Alternates `"Copied"` and `"Copied\u00A0"` on rapid re-copies so screen readers re-announce
 */
export default function CopyButton({ text, targetId, label = 'Copy', ariaLabel, className = '' }) {
    const autoId = useId().replace(/:/g, '');
    const resolvedId = targetId || `vast-copy-src-${autoId}`;
    const btnRef = useRef(null);
    const targetRef = useRef(null);
    const timerRef = useRef(null);
    const [copiedAttr, setCopiedAttr] = useState(false);
    const [statusMsg, setStatusMsg] = useState('');

    const triggerCopy = async () => {
        const sourceEl = document.getElementById(resolvedId) || targetRef.current;
        const payload = text !== undefined
            ? String(text)
            : (sourceEl ? ('value' in sourceEl ? sourceEl.value : sourceEl.textContent) || '' : '');

        let ok = false;
        try {
            if (navigator?.clipboard?.writeText) {
                await navigator.clipboard.writeText(payload);
                ok = true;
            }
        } catch {
            ok = false;
        }
        if (!ok && typeof document !== 'undefined') {
            try {
                const ta = document.createElement('textarea');
                ta.value = payload;
                ta.setAttribute('readonly', '');
                ta.style.position = 'fixed';
                ta.style.opacity = '0';
                document.body.appendChild(ta);
                ta.select();
                document.execCommand('copy');
                document.body.removeChild(ta);
                ok = true;
            } catch {
                ok = false;
            }
        }

        setCopiedAttr(true);
        setStatusMsg((prev) => (prev === 'Copied' ? 'Copied\u00A0' : 'Copied'));
        if (timerRef.current) clearTimeout(timerRef.current);
        timerRef.current = setTimeout(() => {
            setCopiedAttr(false);
        }, 1800);
    };

    useEffect(() => {
        const el = document.getElementById(resolvedId) || targetRef.current;
        if (!el) return undefined;
        const onCommand = (e) => {
            if (e.command === '--copy') {
                triggerCopy();
            }
        };
        el.addEventListener('command', onCommand);
        return () => {
            el.removeEventListener('command', onCommand);
            if (timerRef.current) clearTimeout(timerRef.current);
        };
    }, [resolvedId, text]);

    const handleClick = () => {
        if (typeof window === 'undefined' || !('CommandEvent' in window)) {
            triggerCopy();
        }
    };

    return (
        <span className={`vast-copy-wrap ${className}`}>
            {!targetId && (
                <span id={resolvedId} ref={targetRef} className="sr-only">
                    {text}
                </span>
            )}
            <button
                ref={btnRef}
                type="button"
                command="--copy"
                commandfor={resolvedId}
                aria-label={ariaLabel || label}
                data-copied={copiedAttr ? '' : undefined}
                onClick={handleClick}
                className="vast-copy-btn"
            >
                <Copy className="w-3.5 h-3.5 icon-copy" aria-hidden="true" />
                <Check className="w-3.5 h-3.5 text-green-400 icon-check" aria-hidden="true" />
                {label && <span>{label}</span>}
            </button>
            <span className="vast-copy-tip" role="status">
                {statusMsg}
            </span>
        </span>
    );
}
