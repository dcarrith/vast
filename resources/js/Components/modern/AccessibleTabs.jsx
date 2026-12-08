import { useEffect, useId, useRef } from 'react';
import { VAST_UI_TOKENS } from '../../lib/designTokens';

/**
 * Accessible Single-Row Tabs implementing `modern-web-guidance` `tabs`:
 * - Single-row horizontally scrollable `role="tablist"`
 * - Active underline drawn via CSS `::after` border (survives Forced Colors mode)
 * - Inactive panels use `hidden="until-found"` with `beforematch` auto-switching
 * - Zero styling on `[role="tabpanel"]`; layout lives on `.vast-tabpanel-inner`
 */
export default function AccessibleTabs({ label, tabs, activeId, onChange, accentColor = VAST_UI_TOKENS.accent }) {
    const baseId = useId().replace(/:/g, '');
    const tabRefs = useRef({});
    const panelRefs = useRef({});

    useEffect(() => {
        const cleanups = [];
        tabs.forEach((t) => {
            const panel = panelRefs.current[t.id];
            if (!panel) return;
            if (t.id !== activeId) {
                panel.setAttribute('hidden', 'until-found');
            } else {
                panel.removeAttribute('hidden');
            }
            const onBeforeMatch = () => onChange(t.id);
            panel.addEventListener('beforematch', onBeforeMatch);
            cleanups.push(() => panel.removeEventListener('beforematch', onBeforeMatch));
        });
        return () => cleanups.forEach((fn) => fn());
    }, [tabs, activeId, onChange]);

    const focusAndSelect = (nextIndex) => {
        const bounded = (nextIndex + tabs.length) % tabs.length;
        const nextTab = tabs[bounded];
        if (!nextTab) return;
        onChange(nextTab.id);
        const btn = tabRefs.current[nextTab.id];
        if (btn) {
            btn.focus();
            if (typeof btn.scrollIntoView === 'function') {
                try {
                    btn.scrollIntoView({ block: 'nearest', inline: 'nearest', container: 'nearest' });
                } catch {
                    btn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
                }
            }
        }
    };

    const handleKeyDown = (e, idx) => {
        if (e.key === 'ArrowRight') {
            e.preventDefault();
            focusAndSelect(idx + 1);
        } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            focusAndSelect(idx - 1);
        } else if (e.key === 'Home') {
            e.preventDefault();
            focusAndSelect(0);
        } else if (e.key === 'End') {
            e.preventDefault();
            focusAndSelect(tabs.length - 1);
        }
    };

    const inlineStyle =
        accentColor && accentColor !== VAST_UI_TOKENS.accent
            ? { '--vast-accent': accentColor }
            : undefined;

    return (
        <div style={inlineStyle}>
            <div role="tablist" aria-label={label} className="vast-tablist">
                {tabs.map((tab, idx) => {
                    const selected = tab.id === activeId;
                    const tabDomId = `${baseId}-tab-${tab.id}`;
                    const panelDomId = `${baseId}-panel-${tab.id}`;
                    return (
                        <button
                            key={tab.id}
                            ref={(el) => {
                                tabRefs.current[tab.id] = el;
                            }}
                            id={tabDomId}
                            type="button"
                            role="tab"
                            aria-selected={selected}
                            aria-controls={panelDomId}
                            tabIndex={selected ? 0 : -1}
                            onClick={() => focusAndSelect(idx)}
                            onKeyDown={(e) => handleKeyDown(e, idx)}
                            className="vast-tab"
                        >
                            {tab.label}
                        </button>
                    );
                })}
            </div>

            {tabs.map((tab) => {
                const selected = tab.id === activeId;
                const tabDomId = `${baseId}-tab-${tab.id}`;
                const panelDomId = `${baseId}-panel-${tab.id}`;
                return (
                    <div
                        key={tab.id}
                        ref={(el) => {
                            panelRefs.current[tab.id] = el;
                        }}
                        id={panelDomId}
                        role="tabpanel"
                        aria-labelledby={tabDomId}
                    >
                        <div className="vast-tabpanel-inner">
                            {selected ? tab.render() : tab.previewText || null}
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
