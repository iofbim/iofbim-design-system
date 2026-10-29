"use client";
import * as React from "react";
import { clampWidth } from "./tableWidths";

/**
 * Column widths a user has dragged. Declared widths stay what they are; a drag writes an override
 * for one column, which the `<col>` and the frozen columns' offsets both read
 * (`--ds-col-at-<index>`). Double-clicking the handle drops the override, so the column is back to
 * the width the table declared.
 *
 *   const columns = useTableColumns({ value: stored, onChange: setStored });
 *   <Table widths={["lg", "sm", "md"]} pinned={1} columns={columns}>
 *     <Table.Head><Table.Row>
 *       <Table.HeadCell>Object</Table.HeadCell>    -- a header cell gains a resize handle
 *
 * The design system never stores anything: pass `value`/`onChange` and the app decides whether a
 * width outlives the session (loin keeps it with `useSetting`); pass neither and a width lasts
 * until the page is reloaded. Widths are CSS px, keyed by column index — a shape that survives
 * JSON, since that is where an app will put it.
 */

export interface TableColumnsState {
    readonly value: Readonly<Record<string, number>>;
    /** The `--ds-col-at-*` overrides, set on the table element. */
    readonly style: React.CSSProperties;
    /** Start dragging the handle in a header cell. */
    begin(event: React.MouseEvent<HTMLElement>): void;
    /** Keyboard resize: the focused handle's column, by a number of CSS px. */
    nudge(event: React.KeyboardEvent<HTMLElement>, px: number): void;
    /** Back to the declared width. */
    reset(event: React.SyntheticEvent<HTMLElement>): void;
}

export interface TableColumnsOptions {
    value?: Readonly<Record<string, number>>;
    onChange?: (value: Record<string, number>) => void;
}

/** Which column a handle belongs to: the header cell it sits in. */
function columnOf(element: HTMLElement): { index: number; cell: HTMLTableCellElement } | undefined {
    const cell = element.closest("th, td");
    if (!(cell instanceof HTMLTableCellElement)) return undefined;
    return { index: cell.cellIndex, cell };
}

/**
 * How many screen px one CSS px is. `ds-density-compact` zooms the whole body, so a pointer's
 * movement is in zoomed px while a column's width is not; the ratio of the two readings of the
 * same cell converts between them without having to know the zoom factor.
 */
function zoomOf(cell: HTMLElement): number {
    const measured = cell.getBoundingClientRect().width;
    return measured > 0 && cell.offsetWidth > 0 ? measured / cell.offsetWidth : 1;
}

export function useTableColumns({ value, onChange }: TableColumnsOptions = {}): TableColumnsState {
    const [own, setOwn] = React.useState<Readonly<Record<string, number>>>({});
    const current = value ?? own;
    const latest = React.useRef(current);
    latest.current = current;

    const put = React.useCallback(
        (index: number, px: number | null) => {
            const next = { ...latest.current };
            if (px === null) delete next[String(index)];
            else next[String(index)] = px;
            latest.current = next;
            if (value === undefined) setOwn(next);
            onChange?.(next);
        },
        [onChange, value],
    );

    const begin = React.useCallback(
        (event: React.MouseEvent<HTMLElement>) => {
            if (event.button !== 0) return;
            const found = columnOf(event.currentTarget);
            if (!found) return;
            event.preventDefault();
            event.stopPropagation();
            const { index, cell } = found;
            const scale = zoomOf(cell);
            const startX = event.clientX;
            const startWidth = cell.offsetWidth;
            const move = (moved: MouseEvent) => put(index, clampWidth(startWidth + (moved.clientX - startX) / scale));
            const end = () => {
                window.removeEventListener("mousemove", move);
                window.removeEventListener("mouseup", end);
                document.body.style.removeProperty("cursor");
            };
            window.addEventListener("mousemove", move);
            window.addEventListener("mouseup", end);
            document.body.style.setProperty("cursor", "col-resize");
        },
        [put],
    );

    const nudge = React.useCallback(
        (event: React.KeyboardEvent<HTMLElement>, px: number) => {
            const found = columnOf(event.currentTarget);
            if (!found) return;
            event.preventDefault();
            put(found.index, clampWidth(found.cell.offsetWidth + px));
        },
        [put],
    );

    const reset = React.useCallback(
        (event: React.SyntheticEvent<HTMLElement>) => {
            const found = columnOf(event.currentTarget);
            if (!found) return;
            event.preventDefault();
            put(found.index, null);
        },
        [put],
    );

    const style = React.useMemo(() => {
        const properties: Record<string, string> = {};
        for (const [index, px] of Object.entries(current)) properties[`--ds-col-at-${index}`] = `${px}px`;
        return properties as React.CSSProperties;
    }, [current]);

    return React.useMemo(() => ({ value: current, style, begin, nudge, reset }), [begin, current, nudge, reset, style]);
}
