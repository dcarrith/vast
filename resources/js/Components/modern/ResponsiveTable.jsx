import { useId } from 'react';

/**
 * Accessible Container-Query Responsive Data Table (`modern-web-guidance` `responsive-table`):
 * - Focusable `<div tabIndex={0} role="region" aria-labelledby={captionId}>` with `container-type: inline-size`
 * - Sticky `<thead>` on desktop / wide containers
 * - Stacks rows & hides `<thead>` when `@container (width < 600px)`, injecting column labels via `--label-n`
 */
export default function ResponsiveTable({ caption, columns, rows, getRowKey, emptyMessage = 'No records.' }) {
    const captionId = useId();
    const labelVars = {};
    columns.forEach((col, idx) => {
        labelVars[`--label-${idx + 1}`] = `"${String(col.header).replace(/"/g, '')}"`;
    });

    return (
        <div
            tabIndex={0}
            role="region"
            aria-labelledby={captionId}
            className="vast-table-region border border-white/10 bg-black/50"
        >
            <table style={labelVars} className="font-mono text-xs">
                <caption id={captionId} className="sr-only">
                    {caption}
                </caption>
                <thead className="vast-thead-surface text-[10px] uppercase tracking-widest text-gray-400 border-b border-white/15">
                    <tr>
                        {columns.map((col) => (
                            <th
                                key={col.key}
                                scope="col"
                                className={`px-4 py-3 text-left font-bold ${col.headerClassName || ''}`}
                            >
                                {col.header}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                    {rows.length === 0 ? (
                        <tr>
                            <td colSpan={columns.length} className="px-4 py-8 text-center text-gray-500">
                                {emptyMessage}
                            </td>
                        </tr>
                    ) : (
                        rows.map((row, rIdx) => (
                            <tr
                                key={getRowKey ? getRowKey(row, rIdx) : rIdx}
                                className="hover:bg-white/[0.03] transition-colors"
                            >
                                {columns.map((col) => (
                                    <td
                                        key={col.key}
                                        className={`px-4 py-3 align-middle ${col.cellClassName || ''}`}
                                    >
                                        {col.render ? col.render(row, rIdx) : row[col.key]}
                                    </td>
                                ))}
                            </tr>
                        ))
                    )}
                </tbody>
            </table>
        </div>
    );
}
