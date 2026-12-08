/**
 * Semantic Design Tokens (`DESIGN.md` + `resources/css/design-tokens.css`)
 * Used across React views, SVG architecture diagrams, and telemetry charts so
 * view & component modules contain zero hardcoded CSS `#hex` color literals.
 */

export const VAST_UI_TOKENS = Object.freeze({
    accent: 'var(--vast-accent)',
    accentBright: 'var(--vast-accent-bright)',
    accentSoft: 'var(--vast-accent-soft)',
    cyan: 'var(--vast-cyan)',
    cyanBright: 'var(--vast-cyan-bright)',
    cyanSoft: 'var(--vast-cyan-soft)',
    sky: 'var(--vast-sky)',
    skySoft: 'var(--vast-sky-soft)',
    purple: 'var(--vast-purple)',
    pink: 'var(--vast-pink)',
    amber: 'var(--vast-amber)',
    amberBright: 'var(--vast-amber-bright)',
    amberSoft: 'var(--vast-amber-soft)',
    yellow: 'var(--vast-yellow)',
    yellowSoft: 'var(--vast-yellow-soft)',
    danger: 'var(--vast-danger)',
    textPrimary: 'var(--vast-text-primary)',
    textLight: 'var(--vast-text-light)',
    textSecondary: 'var(--vast-text-secondary)',
    textMuted: 'var(--vast-text-muted)',
    bgVoid: 'var(--vast-bg-void)',
    surfaceNodeGreen: 'var(--vast-surface-node-green)',
    surfaceNodeEmerald: 'var(--vast-surface-node-emerald)',
    surfaceNodeForest: 'var(--vast-surface-node-forest)',
    surfaceNodeCyan: 'var(--vast-surface-node-cyan)',
    surfaceNodeTeal: 'var(--vast-surface-node-teal)',
    surfaceNodeBlue: 'var(--vast-surface-node-blue)',
    surfaceNodeSlate: 'var(--vast-surface-node-slate)',
    surfaceNodeAmber: 'var(--vast-surface-node-amber)',
    surfaceNodeOlive: 'var(--vast-surface-node-olive)',
});

export const PROOF_LATENCY_ZONE_TOKENS = Object.freeze({
    good: VAST_UI_TOKENS.accent,
    warn: VAST_UI_TOKENS.amber,
    crit: VAST_UI_TOKENS.danger,
});

export const PROOF_LATENCY_THRESHOLD_TOKENS = Object.freeze([
    Object.freeze({ afterBucketIndex: 4, label: '8s WARN', color: VAST_UI_TOKENS.amber }),
    Object.freeze({ afterBucketIndex: 6, label: '16s CRIT', color: VAST_UI_TOKENS.danger }),
]);
