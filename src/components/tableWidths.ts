/**
 * The table's width arithmetic, kept pure so it can be tested without a DOM.
 *
 * A column is the width it was given, never the width of its longest cell: the table is
 * `table-layout: fixed` and every column declares a width from the scale below. What is left over
 * on a wide pane goes to an inert spacer column, so the rules reach the pane's right edge without
 * any real column stretching. A column wider than its content clips (`.ds-table__td` ellipsis), so
 * a clipped cell needs a `title`.
 */

/** A width from the scale, or any CSS length for an odd column (a 2rem tick column, say). */
export type ColumnWidth = "xs" | "sm" | "md" | "lg" | "xl" | (string & {});

const SCALE = new Set(["xs", "sm", "md", "lg", "xl"]);

/**
 * What one column's `<col>` is set to: the drag override for that column if there is one
 * (`--ds-col-at-<index>`, written by `useTableColumns`), otherwise the declared width.
 */
export function widthExpression(width: ColumnWidth, index: number): string {
    const declared = SCALE.has(width) ? `var(--ds-col-${width})` : width;
    return `var(--ds-col-at-${index}, ${declared})`;
}

/**
 * Where each frozen column sits: the first at 0, the next after the widths of the ones before it.
 * The widths are CSS expressions rather than numbers, so a drag-resized frozen column moves the
 * ones after it without anything being measured.
 */
export function pinOffsets(widths: readonly ColumnWidth[], pinned: number): string[] {
    const count = Math.max(0, Math.min(pinned, widths.length));
    const offsets: string[] = [];
    for (let index = 0; index < count; index += 1) {
        if (index === 0) {
            offsets.push("0px");
            continue;
        }
        const before = widths.slice(0, index).map((width, at) => widthExpression(width, at));
        offsets.push(`calc(${before.join(" + ")})`);
    }
    return offsets;
}

/** The `--ds-pin-*` custom properties the pinning CSS reads; the first column needs none (0). */
export function pinStyle(widths: readonly ColumnWidth[], pinned: number): Record<string, string> {
    const style: Record<string, string> = {};
    pinOffsets(widths, pinned).forEach((offset, index) => {
        if (index > 0) style[`--ds-pin-${index}`] = offset;
    });
    return style;
}

/** Narrowest and widest a column may be dragged to, in CSS px. */
export const RESIZE_MIN = 32;
export const RESIZE_MAX = 768;
/** A drag lands on a quarter of a rem, so columns stay on a tidy grid. */
export const RESIZE_STEP = 4;

/** A dragged width, clamped to the bounds and snapped to the step. */
export function clampWidth(px: number): number {
    const snapped = Math.round(px / RESIZE_STEP) * RESIZE_STEP;
    return Math.min(RESIZE_MAX, Math.max(RESIZE_MIN, snapped));
}
