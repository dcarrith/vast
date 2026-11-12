import { useEffect, useId, useRef, useState } from 'react';
import { Activity, AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';

/**
 * Hook implementing `modern-web-guidance` `efficient-background-processing`:
 * Attaches `contentvisibilityautostatechange` directly on a `content-visibility: auto`
 * container (with `IntersectionObserver` fallback when `contentVisibility` is unsupported)
 * so off-screen SVG telemetry animations pause cleanly.
 */
export function useContentVisibilityActive(containerRef, enabled = true) {
    const [isVisible, setIsVisible] = useState(true);

    useEffect(() => {
        if (!enabled || typeof window === 'undefined' || typeof document === 'undefined') {
            return undefined;
        }
        const el = containerRef.current;
        if (!el) return undefined;

        const supportsCv =
            document.documentElement?.style &&
            'contentVisibility' in document.documentElement.style;

        if (supportsCv) {
            const onCvChange = (e) => {
                setIsVisible(!e.skipped);
            };
            el.addEventListener('contentvisibilityautostatechange', onCvChange);
            return () => el.removeEventListener('contentvisibilityautostatechange', onCvChange);
        }

        if (typeof IntersectionObserver === 'function') {
            const io = new IntersectionObserver((entries) => {
                if (entries[0]) {
                    setIsVisible(entries[0].isIntersecting);
                }
            });
            io.observe(el);
            return () => io.disconnect();
        }

        return undefined;
    }, [containerRef, enabled]);

    return isVisible;
}

/**
 * Authentic Vast.Farm Green Matrix Terminal Window Chrome (`root@vast-farm:~/...`).
 */
export function MatrixWindow({
    path = 'root@vast-farm:~/telemetry',
    title,
    subtitle,
    rightBadge,
    deferred = false,
    className = '',
    children,
}) {
    const ref = useRef(null);
    useContentVisibilityActive(ref, deferred);

    return (
        <section
            ref={ref}
            className={`matrix-window ${deferred ? 'vast-deferred-section' : ''} ${className}`}
        >
            <div className="matrix-window-bar">
                <div className="flex items-center gap-2 min-w-0">
                    <span className="inline-flex items-center gap-1" aria-hidden="true">
                        <span className="h-2.5 w-2.5 rounded-full bg-red-500/75" />
                        <span className="h-2.5 w-2.5 rounded-full bg-amber-400/75" />
                        <span className="h-2.5 w-2.5 rounded-full bg-green-400/90" />
                    </span>
                    <span className="truncate text-green-400 font-bold">{path}</span>
                </div>
                {rightBadge && (
                    <div className="text-[10px] uppercase tracking-wider text-cyan-300 font-bold">
                        {rightBadge}
                    </div>
                )}
            </div>

            <div className="p-5 sm:p-6 space-y-4">
                {(title || subtitle) && (
                    <div className="space-y-1">
                        {title && (
                            <h3 className="font-mono text-xs sm:text-sm font-black uppercase tracking-widest text-green-400">
                                &gt;&gt; {title}
                            </h3>
                        )}
                        {subtitle && (
                            <p className="font-mono text-xs text-gray-300">{subtitle}</p>
                        )}
                    </div>
                )}
                {children}
            </div>
        </section>
    );
}

/**
 * Dual-Series Accessible SVG Area & Line Chart (`role="img"` + `<title>`).
 */
export function MatrixDualAreaChart({
    title,
    data = [],
    xKey = 'day_label',
    primaryKey,
    primaryLabel,
    primaryColor = '#22c55e',
    secondaryKey,
    secondaryLabel,
    secondaryColor = '#06b6d4',
    unit = '',
    height = 210,
    baselineValue = null,
    baselineLabel = '',
}) {
    const titleId = useId();
    const gradId1 = useId().replace(/:/g, '');
    const gradId2 = useId().replace(/:/g, '');
    const [hoverIdx, setHoverIdx] = useState(null);

    if (!data.length) {
        return <div className="font-mono text-xs text-gray-500 py-8 text-center">No telemetry series available.</div>;
    }

    const w = 760;
    const h = height;
    const padL = 54;
    const padR = 18;
    const padT = 16;
    const padB = 28;
    const innerW = w - padL - padR;
    const innerH = h - padT - padB;

    const vals = data.flatMap((d) => {
        const out = [Number(d[primaryKey] || 0)];
        if (secondaryKey) out.push(Number(d[secondaryKey] || 0));
        return out;
    });
    if (baselineValue !== null) vals.push(Number(baselineValue));
    const maxV = Math.max(1, ...vals) * 1.08;
    const minV = 0;

    const toX = (i) => padL + (data.length === 1 ? innerW / 2 : (i / (data.length - 1)) * innerW);
    const toY = (v) => padT + innerH - ((Number(v || 0) - minV) / (maxV - minV || 1)) * innerH;

    const p1Points = data.map((d, i) => `${toX(i).toFixed(1)},${toY(d[primaryKey]).toFixed(1)}`).join(' ');
    const p1Area = `M ${toX(0).toFixed(1)},${(padT + innerH).toFixed(1)} L ${data
        .map((d, i) => `${toX(i).toFixed(1)},${toY(d[primaryKey]).toFixed(1)}`)
        .join(' L ')} L ${toX(data.length - 1).toFixed(1)},${(padT + innerH).toFixed(1)} Z`;

    const p2Points = secondaryKey
        ? data.map((d, i) => `${toX(i).toFixed(1)},${toY(d[secondaryKey]).toFixed(1)}`).join(' ')
        : '';
    const p2Area = secondaryKey
        ? `M ${toX(0).toFixed(1)},${(padT + innerH).toFixed(1)} L ${data
              .map((d, i) => `${toX(i).toFixed(1)},${toY(d[secondaryKey]).toFixed(1)}`)
              .join(' L ')} L ${toX(data.length - 1).toFixed(1)},${(padT + innerH).toFixed(1)} Z`
        : '';

    const activeIdx = hoverIdx !== null && data[hoverIdx] ? hoverIdx : data.length - 1;
    const activePoint = data[activeIdx];

    return (
        <div className="space-y-2 font-mono">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <div className="flex flex-wrap items-center gap-4">
                    <span className="inline-flex items-center gap-1.5 text-gray-200">
                        <span className="h-2.5 w-2.5 rounded-xs" style={{ backgroundColor: primaryColor }} />
                        <span>{primaryLabel}</span>
                    </span>
                    {secondaryKey && (
                        <span className="inline-flex items-center gap-1.5 text-gray-300">
                            <span
                                className="h-0.5 w-3 border-t-2 border-dashed"
                                style={{ borderColor: secondaryColor }}
                            />
                            <span>{secondaryLabel}</span>
                        </span>
                    )}
                </div>
                {activePoint && (
                    <div className="text-xs text-gray-300">
                        <span className="text-green-400 font-bold">{activePoint[xKey]}</span>:{' '}
                        <strong className="text-white">
                            {Number(activePoint[primaryKey] || 0).toLocaleString()}
                            {unit}
                        </strong>
                        {secondaryKey && (
                            <span className="ml-2 text-cyan-300">
                                / {Number(activePoint[secondaryKey] || 0).toLocaleString()}
                                {unit}
                            </span>
                        )}
                    </div>
                )}
            </div>

            <svg
                viewBox={`0 0 ${w} ${h}`}
                role="img"
                aria-labelledby={titleId}
                className="w-full h-auto overflow-visible select-none"
                onMouseLeave={() => setHoverIdx(null)}
            >
                <title id={titleId}>{title}</title>
                <defs>
                    <linearGradient id={gradId1} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={primaryColor} stopOpacity="0.38" />
                        <stop offset="100%" stopColor={primaryColor} stopOpacity="0.02" />
                    </linearGradient>
                    <linearGradient id={gradId2} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={secondaryColor} stopOpacity="0.22" />
                        <stop offset="100%" stopColor={secondaryColor} stopOpacity="0.01" />
                    </linearGradient>
                </defs>

                {[0, 0.25, 0.5, 0.75, 1].map((tick) => {
                    const y = padT + innerH * (1 - tick);
                    const val = Math.round(maxV * tick * 10) / 10;
                    return (
                        <g key={tick}>
                            <line
                                x1={padL}
                                y1={y}
                                x2={w - padR}
                                y2={y}
                                stroke="rgba(34,197,94,0.14)"
                                strokeDasharray="3 3"
                            />
                            <text x={padL - 6} y={y + 3} textAnchor="end" fill="#9ca3af" fontSize="9.5">
                                {val.toLocaleString()}
                            </text>
                        </g>
                    );
                })}

                {baselineValue !== null && (
                    <g>
                        <line
                            x1={padL}
                            y1={toY(baselineValue)}
                            x2={w - padR}
                            y2={toY(baselineValue)}
                            stroke="#f59e0b"
                            strokeWidth="1.2"
                            strokeDasharray="5 4"
                        />
                        {baselineLabel && (
                            <text
                                x={w - padR - 4}
                                y={toY(baselineValue) - 4}
                                textAnchor="end"
                                fill="#fbbf24"
                                fontSize="9.5"
                            >
                                {baselineLabel}
                            </text>
                        )}
                    </g>
                )}

                {secondaryKey && <path d={p2Area} fill={`url(#${gradId2})`} />}
                <path d={p1Area} fill={`url(#${gradId1})`} />

                {secondaryKey && (
                    <polyline
                        fill="none"
                        stroke={secondaryColor}
                        strokeWidth="1.8"
                        strokeDasharray="5 3"
                        points={p2Points}
                    />
                )}
                <polyline fill="none" stroke={primaryColor} strokeWidth="2.4" points={p1Points} />

                {/* X-Axis Labels */}
                {[0, Math.floor(data.length / 2), data.length - 1]
                    .filter((v, idx, arr) => arr.indexOf(v) === idx)
                    .map((idx) => (
                        <text
                            key={idx}
                            x={toX(idx)}
                            y={h - 6}
                            textAnchor={idx === 0 ? 'start' : idx === data.length - 1 ? 'end' : 'middle'}
                            fill="#9ca3af"
                            fontSize="9.5"
                        >
                            {data[idx]?.[xKey]}
                        </text>
                    ))}

                {/* Interactive Hover Slices */}
                {data.map((d, i) => {
                    const sliceW = innerW / Math.max(1, data.length);
                    return (
                        <g key={i}>
                            <rect
                                x={toX(i) - sliceW / 2}
                                y={padT}
                                width={sliceW}
                                height={innerH}
                                fill="transparent"
                                onMouseEnter={() => setHoverIdx(i)}
                            />
                            {activeIdx === i && (
                                <>
                                    <line
                                        x1={toX(i)}
                                        y1={padT}
                                        x2={toX(i)}
                                        y2={padT + innerH}
                                        stroke="rgba(34,197,94,0.4)"
                                    />
                                    <circle
                                        cx={toX(i)}
                                        cy={toY(d[primaryKey])}
                                        r="4"
                                        fill={primaryColor}
                                        stroke="#000"
                                        strokeWidth="1.5"
                                    />
                                </>
                            )}
                        </g>
                    );
                })}
            </svg>
        </div>
    );
}

/**
 * Step-Area Accessible SVG Chart (`./blockchain/difficulty.log` & `./pool/etw_estimate.log`).
 */
export function MatrixStepAreaChart({
    title,
    data = [],
    xKey = 'day_label',
    valueKey,
    label,
    color = '#22c55e',
    unit = '',
    height = 165,
}) {
    const titleId = useId();
    const gradId = useId().replace(/:/g, '');

    if (!data.length) return null;

    const w = 520;
    const h = height;
    const padL = 48;
    const padR = 14;
    const padT = 14;
    const padB = 24;
    const innerW = w - padL - padR;
    const innerH = h - padT - padB;

    const vals = data.map((d) => Number(d[valueKey] || 0));
    const maxV = Math.max(1, ...vals) * 1.1;
    const minV = Math.min(...vals) * 0.82;

    const toX = (i) => padL + (data.length === 1 ? innerW / 2 : (i / (data.length - 1)) * innerW);
    const toY = (v) => padT + innerH - ((Number(v || 0) - minV) / (maxV - minV || 1)) * innerH;

    let stepLine = `M ${toX(0).toFixed(1)},${toY(vals[0]).toFixed(1)}`;
    for (let i = 1; i < data.length; i += 1) {
        stepLine += ` H ${toX(i).toFixed(1)} V ${toY(vals[i]).toFixed(1)}`;
    }
    const stepArea = `${stepLine} V ${(padT + innerH).toFixed(1)} H ${toX(0).toFixed(1)} Z`;
    const latest = vals[vals.length - 1];

    return (
        <div className="space-y-2 font-mono">
            <div className="flex items-center justify-between text-[11px]">
                <span className="text-gray-300">{label}</span>
                <span className="font-bold text-white">
                    Latest: <span style={{ color }}>{latest.toLocaleString()}{unit}</span>
                </span>
            </div>
            <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-labelledby={titleId} className="w-full h-auto">
                <title id={titleId}>{title}</title>
                <defs>
                    <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={color} stopOpacity="0.34" />
                        <stop offset="100%" stopColor={color} stopOpacity="0.02" />
                    </linearGradient>
                </defs>
                {[0, 0.5, 1].map((t) => {
                    const y = padT + innerH * (1 - t);
                    const val = Math.round((minV + (maxV - minV) * t) * 10) / 10;
                    return (
                        <g key={t}>
                            <line x1={padL} y1={y} x2={w - padR} y2={y} stroke="rgba(34,197,94,0.12)" strokeDasharray="3 3" />
                            <text x={padL - 5} y={y + 3} textAnchor="end" fill="#9ca3af" fontSize="9">
                                {val}
                            </text>
                        </g>
                    );
                })}
                <path d={stepArea} fill={`url(#${gradId})`} />
                <path d={stepLine} fill="none" stroke={color} strokeWidth="2.1" />
                <text x={padL} y={h - 5} fill="#9ca3af" fontSize="9">
                    {data[0]?.[xKey]}
                </text>
                <text x={w - padR} y={h - 5} textAnchor="end" fill="#9ca3af" fontSize="9">
                    {data[data.length - 1]?.[xKey]}
                </text>
            </svg>
        </div>
    );
}

/**
 * Accessible Vertical Bar Chart with Optional Stacked/Paired Series & Threshold Reference Markers.
 */
export function MatrixBarChart({
    title,
    data = [],
    xKey,
    barKey,
    barLabel,
    barColor = '#22c55e',
    secondaryBarKey = null,
    secondaryBarLabel = '',
    secondaryBarColor = '#06b6d4',
    unit = '',
    height = 195,
    zoneColorMap = null,
    verticalThresholds = [],
}) {
    const titleId = useId();
    if (!data.length) return null;

    const w = 700;
    const h = height;
    const padL = 48;
    const padR = 16;
    const padT = 18;
    const padB = 34;
    const innerW = w - padL - padR;
    const innerH = h - padT - padB;

    const maxV =
        Math.max(
            1,
            ...data.map(
                (d) =>
                    Number(d[barKey] || 0) +
                    (secondaryBarKey ? Number(d[secondaryBarKey] || 0) : 0)
            )
        ) * 1.12;

    const slotW = innerW / data.length;
    const barW = Math.min(34, Math.max(6, slotW * 0.68));

    return (
        <div className="space-y-2 font-mono">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <div className="flex flex-wrap items-center gap-4">
                    <span className="inline-flex items-center gap-1.5 text-gray-200">
                        <span className="h-2.5 w-2.5 rounded-xs" style={{ backgroundColor: barColor }} />
                        <span>{barLabel}</span>
                    </span>
                    {secondaryBarKey && (
                        <span className="inline-flex items-center gap-1.5 text-gray-300">
                            <span className="h-2.5 w-2.5 rounded-xs" style={{ backgroundColor: secondaryBarColor }} />
                            <span>{secondaryBarLabel}</span>
                        </span>
                    )}
                </div>
                {verticalThresholds.length > 0 && (
                    <div className="flex items-center gap-3 text-[10px]">
                        {verticalThresholds.map((th) => (
                            <span key={th.label} className="inline-flex items-center gap-1" style={{ color: th.color }}>
                                <span>▍</span>
                                <span>{th.label}</span>
                            </span>
                        ))}
                    </div>
                )}
            </div>

            <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-labelledby={titleId} className="w-full h-auto">
                <title id={titleId}>{title}</title>
                {[0, 0.5, 1].map((t) => {
                    const y = padT + innerH * (1 - t);
                    const val = Math.round(maxV * t * 10) / 10;
                    return (
                        <g key={t}>
                            <line x1={padL} y1={y} x2={w - padR} y2={y} stroke="rgba(34,197,94,0.12)" strokeDasharray="3 3" />
                            <text x={padL - 5} y={y + 3} textAnchor="end" fill="#9ca3af" fontSize="9">
                                {val.toLocaleString()}
                            </text>
                        </g>
                    );
                })}

                {data.map((d, i) => {
                    const v1 = Number(d[barKey] || 0);
                    const v2 = secondaryBarKey ? Number(d[secondaryBarKey] || 0) : 0;
                    const h1 = (v1 / maxV) * innerH;
                    const h2 = (v2 / maxV) * innerH;
                    const cx = padL + slotW * i + slotW / 2;
                    const fill1 =
                        zoneColorMap && d.zone && zoneColorMap[d.zone]
                            ? zoneColorMap[d.zone]
                            : barColor;
                    const showLabel = data.length <= 10 || i % Math.ceil(data.length / 8) === 0 || i === data.length - 1;

                    return (
                        <g key={`${d[xKey]}-${i}`}>
                            <rect
                                x={cx - barW / 2}
                                y={padT + innerH - h1}
                                width={barW}
                                height={Math.max(1.5, h1)}
                                fill={fill1}
                                fillOpacity="0.86"
                                rx="1.5"
                            >
                                <title>{`${d[xKey]}: ${v1}${unit}`}</title>
                            </rect>
                            {secondaryBarKey && v2 > 0 && (
                                <rect
                                    x={cx - barW / 2}
                                    y={padT + innerH - h1 - h2}
                                    width={barW}
                                    height={Math.max(1.5, h2)}
                                    fill={secondaryBarColor}
                                    fillOpacity="0.82"
                                    rx="1.5"
                                />
                            )}
                            {showLabel && (
                                <text x={cx} y={h - 9} textAnchor="middle" fill="#9ca3af" fontSize="9">
                                    {String(d[xKey]).slice(0, 12)}
                                </text>
                            )}
                        </g>
                    );
                })}

                {/* Vertical Threshold Dividers (e.g., 8s WARN / 16s CRIT on Proof Time buckets) */}
                {verticalThresholds.map((th) => {
                    const xPos = padL + slotW * th.afterBucketIndex;
                    return (
                        <g key={th.label}>
                            <line
                                x1={xPos}
                                y1={padT}
                                x2={xPos}
                                y2={padT + innerH}
                                stroke={th.color}
                                strokeWidth="1.6"
                                strokeDasharray="4 3"
                            />
                            <text x={xPos + 4} y={padT + 10} fill={th.color} fontSize="9" fontWeight="bold">
                                {th.label}
                            </text>
                        </g>
                    );
                })}
            </svg>
        </div>
    );
}

/**
 * Accessible Horizontal Comparative Bar Chart (Scaling Scenarios, Top Farmers, Effort Bands).
 */
export function MatrixHorizontalBarChart({
    items = [],
    labelKey,
    primaryKey,
    primaryLabel,
    primaryColor = '#22c55e',
    secondaryKey = null,
    secondaryLabel = '',
    secondaryColor = '#ef4444',
    unit = '',
}) {
    if (!items.length) return null;
    const maxVal = Math.max(
        1,
        ...items.flatMap((it) => [
            Number(it[primaryKey] || 0),
            secondaryKey ? Number(it[secondaryKey] || 0) : 0,
        ])
    );

    return (
        <div className="space-y-3 font-mono text-xs">
            <div className="flex flex-wrap gap-4 text-[11px] text-gray-300">
                <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-xs" style={{ backgroundColor: primaryColor }} />
                    <span>{primaryLabel}</span>
                </span>
                {secondaryKey && (
                    <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-xs" style={{ backgroundColor: secondaryColor }} />
                        <span>{secondaryLabel}</span>
                    </span>
                )}
            </div>

            <div className="space-y-3">
                {items.map((it, idx) => {
                    const v1 = Number(it[primaryKey] || 0);
                    const v2 = secondaryKey ? Number(it[secondaryKey] || 0) : null;
                    const pct1 = Math.max(2, Math.round((v1 / maxVal) * 100));
                    const pct2 = v2 !== null ? Math.max(2, Math.round((v2 / maxVal) * 100)) : 0;

                    return (
                        <div key={`${it[labelKey]}-${idx}`} className="space-y-1">
                            <div className="flex items-center justify-between gap-2 text-[11px]">
                                <span className="text-gray-200 font-bold truncate">{it[labelKey]}</span>
                                <span className="text-green-300 shrink-0">
                                    {unit === '$' ? `$${v1.toLocaleString()}` : `${v1.toLocaleString()}${unit}`}
                                    {v2 !== null && (
                                        <span className="text-red-300 ml-2">
                                            vs {unit === '$' ? `$${v2.toLocaleString()}` : `${v2.toLocaleString()}${unit}`}
                                        </span>
                                    )}
                                </span>
                            </div>
                            <div className="space-y-1">
                                <div className="h-2.5 w-full rounded-xs bg-white/[0.06] overflow-hidden">
                                    <div
                                        className="h-full rounded-xs"
                                        style={{ width: `${pct1}%`, backgroundColor: primaryColor }}
                                    />
                                </div>
                                {v2 !== null && (
                                    <div className="h-2 w-full rounded-xs bg-white/[0.05] overflow-hidden">
                                        <div
                                            className="h-full rounded-xs opacity-80"
                                            style={{ width: `${pct2}%`, backgroundColor: secondaryColor }}
                                        />
                                    </div>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

/**
 * Accessible SVG Donut / Ring Chart with Non-Color-Only Shape/Numeric Legend.
 */
export function MatrixDonutChart({
    title,
    centerTop,
    centerBottom,
    segments = [],
    labelKey = 'label',
    valueKey = 'value',
    unit = '',
}) {
    const titleId = useId();
    const total = segments.reduce((acc, s) => acc + Number(s[valueKey] || 0), 0) || 1;
    const radius = 52;
    const circumference = 2 * Math.PI * radius;
    const palette = ['#22c55e', '#06b6d4', '#f59e0b', '#a855f7', '#ec4899'];
    const glyphs = ['●', '◆', '▲', '■', '★'];

    let cumulative = 0;

    return (
        <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-4 font-mono">
            <div className="sm:col-span-5 flex justify-center">
                <svg width="144" height="144" viewBox="0 0 144 144" role="img" aria-labelledby={titleId}>
                    <title id={titleId}>{title}</title>
                    <circle cx="72" cy="72" r={radius} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="16" />
                    {segments.map((seg, idx) => {
                        const val = Number(seg[valueKey] || 0);
                        const frac = val / total;
                        const dash = frac * circumference;
                        const offset = -cumulative * circumference;
                        cumulative += frac;
                        const stroke = seg.color || palette[idx % palette.length];
                        return (
                            <circle
                                key={`${seg[labelKey]}-${idx}`}
                                cx="72"
                                cy="72"
                                r={radius}
                                fill="none"
                                stroke={stroke}
                                strokeWidth="16"
                                strokeDasharray={`${dash} ${circumference - dash}`}
                                strokeDashoffset={offset}
                                transform="rotate(-90 72 72)"
                            />
                        );
                    })}
                    <text x="72" y="68" textAnchor="middle" fill="#ffffff" fontSize="13" fontWeight="bold">
                        {centerTop}
                    </text>
                    <text x="72" y="84" textAnchor="middle" fill="#4ade80" fontSize="9.5">
                        {centerBottom}
                    </text>
                </svg>
            </div>

            <div className="sm:col-span-7 space-y-2 text-xs">
                {segments.map((seg, idx) => {
                    const val = Number(seg[valueKey] || 0);
                    const pct = Math.round((val / total) * 1000) / 10;
                    const color = seg.color || palette[idx % palette.length];
                    return (
                        <div
                            key={`${seg[labelKey]}-${idx}`}
                            className="flex items-center justify-between gap-2 rounded border border-white/10 bg-black/50 px-2.5 py-1.5"
                        >
                            <span className="inline-flex items-center gap-2 truncate text-gray-200">
                                <span style={{ color }} aria-hidden="true">
                                    {glyphs[idx % glyphs.length]}
                                </span>
                                <span className="truncate">{seg[labelKey]}</span>
                            </span>
                            <span className="shrink-0 font-bold text-white">
                                {unit === '$' ? `$${val.toFixed(2)}` : `${val}${unit}`}{' '}
                                <span className="text-[10px] text-gray-400">({pct}%)</span>
                            </span>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

/**
 * Restored Full-Width Animated SVG `NETWORK_TOPOLOGY` Pipeline from `FarmerProfile.jsx`:
 * Harvester Nodes (with mini proof-time sparklines + non-color-only health icons)
 * -> Bezier Proof Curves -> Rotated Diamond `FARMER_NODE` -> Dashed Bezier -> `VAST_POOL`.
 */
export function FarmerTopologyMap({ farmer, harvesters = [], motionPaused = false }) {
    const titleId = useId();
    const wrapRef = useRef(null);
    const inViewport = useContentVisibilityActive(wrapRef, true);

    const prefersReduced =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const animateFlow = !motionPaused && !prefersReduced && inViewport;
    const nodes = harvesters.length
        ? harvesters
        : [
              {
                  harvester_id: 'nvme-rack-a-1',
                  short_id: 'nvme-rack-a',
                  k_size: farmer?.preferred_k_size || 28,
                  plot_strength: farmer?.avg_plot_strength || 16,
                  est_size_tib: farmer?.raw_tib || 420,
                  proof_time_s: 0.92,
                  status: 'GOOD',
                  sparkline_ms: [880, 910, 860, 940, 890, 920],
              },
          ];

    const svgH = Math.max(240, nodes.length * 72 + 28);
    const midY = svgH / 2;
    const farmerX = 435;
    const poolX = 685;

    return (
        <div ref={wrapRef} className="space-y-3 font-mono">
            <svg
                viewBox={`0 0 820 ${svgH}`}
                role="img"
                aria-labelledby={titleId}
                className="w-full h-auto rounded border border-green-500/20 bg-[#040906] p-2"
            >
                <title id={titleId}>
                    {`Harvester to Farmer Node to Vast.Farm Pool network topology for ${farmer?.display_name || 'farmer'}`}
                </title>

                {/* Bezier Paths from Harvesters -> Rotated Diamond Farmer Node */}
                {nodes.map((hNode, idx) => {
                    const y = 44 + idx * ((svgH - 88) / Math.max(1, nodes.length - 1 || 1));
                    const nodeY = nodes.length === 1 ? midY : y;
                    const pathD = `M 235,${nodeY} C 325,${nodeY} 340,${midY} ${farmerX - 38},${midY}`;
                    const strokeColor =
                        hNode.status === 'GOOD'
                            ? '#22c55e'
                            : hNode.status === 'WARN'
                            ? '#f59e0b'
                            : '#ef4444';

                    // Mini sparkline inside harvester card
                    const sp = hNode.sparkline_ms || [800, 900, 850, 920];
                    const maxSp = Math.max(1, ...sp);
                    const spPoints = sp
                        .map((v, sIdx) => {
                            const sx = 148 + (sIdx / Math.max(1, sp.length - 1)) * 74;
                            const sy = nodeY + 14 - (v / maxSp) * 14;
                            return `${sx.toFixed(1)},${sy.toFixed(1)}`;
                        })
                        .join(' ');

                    return (
                        <g key={hNode.harvester_id}>
                            <path d={pathD} fill="none" stroke={strokeColor} strokeOpacity="0.38" strokeWidth="2" />
                            {animateFlow && (
                                <circle r="3.5" fill={strokeColor}>
                                    <animateMotion
                                        dur={`${2.1 + idx * 0.45}s`}
                                        repeatCount="indefinite"
                                        path={pathD}
                                    />
                                </circle>
                            )}

                            {/* Harvester Terminal Card */}
                            <rect
                                x="16"
                                y={nodeY - 25}
                                width="219"
                                height="50"
                                rx="3"
                                fill="#07120b"
                                stroke={strokeColor}
                                strokeOpacity="0.65"
                            />
                            <text x="26" y={nodeY - 8} fill="#e5e7eb" fontSize="10.5" fontWeight="bold">
                                {hNode.short_id} (k{hNode.k_size}·s{hNode.plot_strength})
                            </text>
                            <text x="26" y={nodeY + 8} fill="#86efac" fontSize="9.5">
                                {hNode.est_size_tib} TiB · PT {hNode.proof_time_s}s
                            </text>
                            <text x="26" y={nodeY + 20} fill={strokeColor} fontSize="8.5" fontWeight="bold">
                                [{hNode.status}]
                            </text>
                            <polyline fill="none" stroke={strokeColor} strokeWidth="1.4" points={spPoints} />
                        </g>
                    );
                })}

                {/* Dashed Bezier from Farmer Node -> VAST_POOL */}
                <path
                    d={`M ${farmerX + 38},${midY} C 540,${midY - 18} 590,${midY + 18} ${poolX - 58},${midY}`}
                    fill="none"
                    stroke="#06b6d4"
                    strokeWidth="2.2"
                    strokeDasharray="6 4"
                />
                {animateFlow && (
                    <circle r="4" fill="#22d3ee">
                        <animateMotion
                            dur="1.9s"
                            repeatCount="indefinite"
                            path={`M ${farmerX + 38},${midY} C 540,${midY - 18} 590,${midY + 18} ${poolX - 58},${midY}`}
                        />
                    </circle>
                )}

                {/* Central Rotated Diamond `FARMER_NODE` */}
                <g transform={`translate(${farmerX}, ${midY})`}>
                    <polygon
                        points="0,-38 38,0 0,38 -38,0"
                        fill="#06190e"
                        stroke="#22c55e"
                        strokeWidth="2.4"
                    />
                    <text x="0" y="-3" textAnchor="middle" fill="#4ade80" fontSize="9" fontWeight="bold">
                        FARMER
                    </text>
                    <text x="0" y="9" textAnchor="middle" fill="#ffffff" fontSize="8.5">
                        NODE
                    </text>
                </g>
                <text x={farmerX} y={midY + 54} textAnchor="middle" fill="#9ca3af" fontSize="9.5">
                    {farmer?.display_name || 'PlotNFT'} · diff={farmer?.difficulty || 120}
                </text>

                {/* Right-Side `VAST_POOL` Terminal Box */}
                <rect
                    x={poolX - 56}
                    y={midY - 34}
                    width="156"
                    height="68"
                    rx="3"
                    fill="#061318"
                    stroke="#06b6d4"
                    strokeWidth="2"
                />
                <text x={poolX + 22} y={midY - 12} textAnchor="middle" fill="#22d3ee" fontSize="11" fontWeight="bold">
                    VAST.FARM POOL
                </text>
                <text x={poolX + 22} y={midY + 4} textAnchor="middle" fill="#e5e7eb" fontSize="9">
                    CHIP-0059 + PoS 2.0
                </text>
                <text x={poolX + 22} y={midY + 19} textAnchor="middle" fill="#4ade80" fontSize="8.5">
                    DataLayer Merkle Root
                </text>
            </svg>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-gray-400">
                <div className="flex flex-wrap items-center gap-4">
                    <span className="inline-flex items-center gap-1 text-green-400">
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>GOOD (&lt; 5s)</span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-amber-300">
                        <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>WARN (5-12s)</span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-red-400">
                        <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>CRIT (&gt; 12s)</span>
                    </span>
                </div>
                <span className="inline-flex items-center gap-1 text-cyan-300">
                    <Activity className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{animateFlow ? 'LIVE_SIGNAL_FLOW' : 'STATIC_SNAPSHOT_MODE'}</span>
                </span>
            </div>
        </div>
    );
}
