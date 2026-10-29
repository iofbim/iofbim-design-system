"use client";
import * as React from "react";

/**
 * Which column a table is sorted by. The design system owns the affordance — the header button,
 * the caret and `aria-sort` — and the app owns the comparing, because only it knows whether a
 * column is text, a number or an IFC class:
 *
 *   const sort = useTableSort();
 *   const shown = React.useMemo(
 *     () => (sort.key ? [...rows].sort(compare[sort.key](sort.direction)) : rows),
 *     [rows, sort.key, sort.direction]);
 *   <Table.HeadCell sort={sort} sortKey="name">Object</Table.HeadCell>
 *
 * A third click clears the sort, so the rows go back to the order the app put them in — in loin
 * that order is the project's own and carries meaning. Nothing is persisted: a screen opens in
 * the app's order every time.
 */

export type SortDirection = "asc" | "desc";

export interface TableSort {
    readonly key: string | undefined;
    readonly direction: SortDirection;
    /** Ascending, then descending, then off. */
    toggle(key: string): void;
    /** For the header cell's `aria-sort`. */
    ariaSort(key: string): "ascending" | "descending" | "none";
}

export function useTableSort(initial?: { key: string; direction?: SortDirection }): TableSort {
    const [state, setState] = React.useState<{ key: string | undefined; direction: SortDirection }>({
        key: initial?.key,
        direction: initial?.direction ?? "asc",
    });

    const toggle = React.useCallback((key: string) => {
        setState((current) => {
            if (current.key !== key) return { key, direction: "asc" };
            if (current.direction === "asc") return { key, direction: "desc" };
            return { key: undefined, direction: "asc" };
        });
    }, []);

    return React.useMemo(
        () => ({
            key: state.key,
            direction: state.direction,
            toggle,
            ariaSort: (key: string) => (state.key !== key ? "none" : state.direction === "asc" ? "ascending" : "descending"),
        }),
        [state, toggle],
    );
}
