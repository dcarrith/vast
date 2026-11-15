import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

/**
 * Accessible Native Modal Dialog implementing `modern-web-guidance` `dialog`:
 * - Native `<dialog closedby="any" aria-labelledby={titleId}>` opened via `showModal()`
 * - No redundant `role="dialog"` or `aria-modal`
 * - Layout scoped strictly to `dialog[open]` in CSS
 * - Pointer-coordinate backdrop dismiss fallback when `!('closedBy' in HTMLDialogElement.prototype)`
 */
export default function ModalDialog({ open, onClose, title, subtitle, children }) {
    const titleId = useId();
    const dialogRef = useRef(null);

    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return;

        if (open) {
            if (!dialog.open) {
                if (typeof dialog.showModal === 'function') {
                    dialog.showModal();
                } else {
                    dialog.setAttribute('open', '');
                }
            }
        } else if (dialog.open) {
            if (typeof dialog.close === 'function') {
                dialog.close();
            } else {
                dialog.removeAttribute('open');
            }
        }
    }, [open]);

    const handlePointerClick = (e) => {
        const dialog = dialogRef.current;
        if (!dialog || typeof HTMLDialogElement === 'undefined') return;
        if (!('closedBy' in HTMLDialogElement.prototype) && e.target === dialog) {
            const rect = dialog.getBoundingClientRect();
            const outside =
                e.clientX < rect.left ||
                e.clientX > rect.right ||
                e.clientY < rect.top ||
                e.clientY > rect.bottom;
            if (outside) {
                onClose?.();
            }
        }
    };

    const handleDialogClose = () => {
        const dialog = dialogRef.current;
        const action = dialog?.returnValue || '';
        if (dialog) {
            dialog.returnValue = '';
        }
        onClose?.(action);
    };

    return (
        <dialog
            ref={dialogRef}
            closedby="any"
            aria-labelledby={titleId}
            onClose={handleDialogClose}
            onClick={handlePointerClick}
            className="vast-dialog shadow-2xl"
        >
            <header className="flex items-start justify-between gap-4 border-b border-green-500/25 bg-black/80 px-5 py-4">
                <div>
                    <h2 id={titleId} className="font-mono text-sm font-bold uppercase tracking-widest text-green-400">
                        {title}
                    </h2>
                    {subtitle && (
                        <p className="mt-1 font-mono text-xs text-gray-400">{subtitle}</p>
                    )}
                </div>
                <button
                    type="button"
                    aria-label="Close modal"
                    onClick={() => onClose?.()}
                    className="inline-flex min-h-[28px] min-w-[28px] items-center justify-center rounded border border-white/20 p-1 text-gray-400 hover:border-green-400 hover:text-green-400"
                >
                    <X className="h-4 w-4" aria-hidden="true" />
                </button>
            </header>
            <div className="overflow-y-auto p-5 text-sm">{children}</div>
        </dialog>
    );
}
