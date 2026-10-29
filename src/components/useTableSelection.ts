"use client";
import * as React from "react";

/**
 * Which rows are selected, and the one gesture that selects them: a click picks a row,
 * Ctrl/Cmd+click adds or removes one, Shift+click extends from the row last picked.
 *
 *   const rows = useTableSelection({ ids: objects.map((o) => o.id), value, onChange: setValue });
 *   <Table widths={["lg", "sm"]} selection={rows} grid label="Objects">
 *     <Table.Body>{objects.map((o) => <Table.Row key={o.id} id={o.id}>…</Table.Row>)}</Table.Body>
 *
 * The press never starts a text selection on a modifier — that is the collision the gesture is
 * there to avoid — and it ignores a press that landed on something interactive, so clicking into
 * a field or hitting a row's button leaves the selection alone. Without `value`/`onChange` the
 * hook keeps the selection itself.
 *
 * The axis is `"row"`. Column selection is only useful where columns are data; it is left out
 * until a screen needs it, and would arrive as `axis: "column"` over the same shape.
 */

export interface TableSelectionPress {
    shiftKey: boolean;
    ctrlKey: boolean;
    metaKey: boolean;
    target: EventTarget | null;
    preventDefault(): void;
}

export interface TableSelection {
    readonly axis: "row";
    readonly multiple: boolean;
    readonly selected: ReadonlySet<string>;
    /** The row holding the grid's one tab stop; the first row until something is picked. */
    readonly focused: string | undefined;
    isSelected(id: string): boolean;
    /** A pointer press on a row: picks, toggles or extends it. */
    press(id: string, event: TableSelectionPress): void;
    /** Keyboard movement: `extend` is Shift held, which grows the range instead of moving it. */
    move(delta: number, extend: boolean): void;
    selectAll(): void;
    clear(): void;
}

export interface TableSelectionOptions {
    /** Every selectable row, in the order they are shown — a range is read off this. */
    ids: readonly string[];
    /** Controlled selection; leave out to let the hook keep it. */
    value?: readonly string[];
    onChange?: (ids: string[]) => void;
    /** Several rows at once (the default). `false` means one row and no range. */
    multiple?: boolean;
}

const INTERACTIVE = "input, textarea, select, button, a[href], label, [role='button'], [contenteditable='true']";

/** Whether a press landed on something that answers it already. */
export function pressedInteractive(target: EventTarget | null): boolean {
    return target instanceof Element && target.closest(INTERACTIVE) !== null;
}

export function useTableSelection({ ids, value, onChange, multiple = true }: TableSelectionOptions): TableSelection {
    const [own, setOwn] = React.useState<readonly string[]>([]);
    const anchor = React.useRef<string | undefined>(undefined);
    const [focused, setFocused] = React.useState<string | undefined>(undefined);

    const current = value ?? own;
    // A selection outlives the rows it was made on (a filter, a delete), so what is reported is
    // always what is still on screen, in the order the rows are in.
    const selected = React.useMemo(() => {
        const held = new Set(current);
        return new Set(ids.filter((id) => held.has(id)));
    }, [current, ids]);

    const commit = React.useCallback(
        (next: Set<string>) => {
            const list = ids.filter((id) => next.has(id));
            if (value === undefined) setOwn(list);
            onChange?.(list);
        },
        [ids, onChange, value],
    );

    const range = React.useCallback(
        (from: string, to: string) => {
            const start = ids.indexOf(from);
            const end = ids.indexOf(to);
            if (start < 0 || end < 0) return [to];
            return ids.slice(Math.min(start, end), Math.max(start, end) + 1);
        },
        [ids],
    );

    const press = React.useCallback(
        (id: string, event: TableSelectionPress) => {
            if (pressedInteractive(event.target)) return;
            const modified = event.shiftKey || event.ctrlKey || event.metaKey;
            // No text range: the browser would otherwise extend one under the row selection
            if (modified) event.preventDefault();
            setFocused(id);
            if (multiple && event.shiftKey) {
                const extended = new Set(selected);
                for (const member of range(anchor.current ?? id, id)) extended.add(member);
                commit(extended);
                return;
            }
            if (multiple && (event.ctrlKey || event.metaKey)) {
                const toggled = new Set(selected);
                if (!toggled.delete(id)) toggled.add(id);
                anchor.current = id;
                commit(toggled);
                return;
            }
            anchor.current = id;
            commit(new Set([id]));
        },
        [commit, multiple, range, selected],
    );

    const move = React.useCallback(
        (delta: number, extend: boolean) => {
            if (ids.length === 0) return;
            const at = focused === undefined ? -1 : ids.indexOf(focused);
            const next = ids[Math.min(ids.length - 1, Math.max(0, at + delta))];
            if (next === undefined) return;
            setFocused(next);
            if (multiple && extend) {
                const extended = new Set(selected);
                for (const member of range(anchor.current ?? next, next)) extended.add(member);
                commit(extended);
                return;
            }
            anchor.current = next;
            commit(new Set([next]));
        },
        [commit, focused, ids, multiple, range, selected],
    );

    const selectAll = React.useCallback(() => {
        if (!multiple) return;
        commit(new Set(ids));
    }, [commit, ids, multiple]);

    const clear = React.useCallback(() => {
        anchor.current = undefined;
        commit(new Set());
    }, [commit]);

    return React.useMemo(
        () => ({
            axis: "row" as const,
            multiple,
            selected,
            focused: focused ?? ids[0],
            isSelected: (id: string) => selected.has(id),
            press,
            move,
            selectAll,
            clear,
        }),
        [clear, focused, ids, move, multiple, press, selectAll, selected],
    );
}
