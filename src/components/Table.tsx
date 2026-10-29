"use client";
import * as React from "react";
import { pinStyle, widthExpression, type ColumnWidth } from "./tableWidths";
import { useTablePan } from "./useTablePan";
import type { TableColumnsState } from "./useTableColumns";
import type { TableSelection } from "./useTableSelection";
import type { TableSort } from "./useTableSort";

/**
 * The one table of every IofBIM app: declared column widths, columns frozen on the left, sideways
 * movement with no scrollbar in sight, and optional row selection, sorting and resizing.
 *
 *   <Table widths={["lg", "sm", "md", "xs"]} pinned={1} label={t("properties.table")}>
 *     <Table.Head>
 *       <Table.Row>
 *         <Table.HeadCell>Property</Table.HeadCell>
 *         <Table.HeadCell align="right">Value</Table.HeadCell>
 *       </Table.Row>
 *     </Table.Head>
 *     <Table.Body>
 *       {rows.map((row) => (
 *         <Table.Row key={row.id}>
 *           <Table.Cell title={row.name}>{row.name}</Table.Cell>
 *           <Table.Cell align="right">{row.value}</Table.Cell>
 *         </Table.Row>
 *       ))}
 *       <Table.Empty hidden={rows.length > 0}>{t("properties.none")}</Table.Empty>
 *     </Table.Body>
 *   </Table>
 *
 * Widths come from the scale (`xs` 4rem … `xl` 24rem) or as any CSS length. Every column is
 * declared: a `<colgroup>` is generated from `widths`, and an inert spacer column takes whatever
 * is left over, so no real column stretches to fill the pane. A cell that would overflow is
 * clipped, so give it a `title`.
 *
 * `pinned` freezes that many leading columns (up to 3). The header row freezes too, and a frozen
 * column's header cell freezes on both axes.
 *
 * Selection, sorting and resizing are opt-in hooks the app wires up and owns the data for:
 * `useTableSelection`, `useTableSort`, `useTableColumns`. With a selection, or with `grid`, the
 * table becomes a `role="grid"` with one tab stop; without them it is an ordinary table inside a
 * focusable, labelled scroll region, which is how the arrow keys reach the hidden columns.
 *
 * A row written by hand rather than with `Table.Row` needs the spacer cell as its last child:
 * `<td className="ds-table__spacer" aria-hidden="true" />`.
 */

interface TableContextValue {
    widths: readonly ColumnWidth[];
    pinned: number;
    spacer: boolean;
    /** Columns a row spans, the spacer included. */
    columnCount: number;
    grid: boolean;
    selection?: TableSelection;
    columns?: TableColumnsState;
}

const TableContext = React.createContext<TableContextValue | undefined>(undefined);

function useTableContext(part: string): TableContextValue {
    const context = React.useContext(TableContext);
    if (!context) throw new Error(`<Table.${part}> must be inside <Table>`);
    return context;
}

/** The most frozen columns the pinning CSS covers. */
const MAX_PINNED = 3;

export interface TableProps extends Omit<React.TableHTMLAttributes<HTMLTableElement>, "children"> {
    /** One width per column, in order: a scale name or any CSS length. */
    widths: readonly ColumnWidth[];
    /** How many leading columns stay put while the rest scroll (0–3). */
    pinned?: number;
    /** Accessible name of the table (its scroll region, or the grid). */
    label: string;
    /** A visible title above the rows, rendered as the table's `<caption>`. */
    caption?: React.ReactNode;
    /** Treat it as a grid even without a selection — for a table whose cells are acted on. */
    grid?: boolean;
    selection?: TableSelection;
    columns?: TableColumnsState;
    /** The inert column that absorbs leftover width; on unless a table wants its own last column flush. */
    spacer?: boolean;
    className?: string;
    frameClassName?: string;
    scrollClassName?: string;
    /** The table element itself — a grid that moves its own cell focus needs it. */
    ref?: React.Ref<HTMLTableElement>;
    children?: React.ReactNode;
}

export function Table({
    widths, pinned = 0, label, caption, grid = false, selection, columns, spacer = true,
    className = "", frameClassName = "", scrollClassName = "", style, ref, children, ...rest
}: TableProps) {
    const scroll = React.useRef<HTMLDivElement | null>(null);
    const table = React.useRef<HTMLTableElement | null>(null);
    const overflow = useTablePan(scroll);
    const frozen = Math.max(0, Math.min(pinned, MAX_PINNED, widths.length));
    const asGrid = grid || selection !== undefined;

    const context = React.useMemo<TableContextValue>(
        () => ({ widths, pinned: frozen, spacer, columnCount: widths.length + (spacer ? 1 : 0), grid: asGrid, selection, columns }),
        [asGrid, columns, frozen, selection, spacer, widths],
    );

    // The focused row keeps the grid's one tab stop; moving it with the arrow keys moves the focus
    // with it, but only while the focus is already inside the table — never on first render.
    const focused = selection?.focused;
    React.useEffect(() => {
        const node = table.current;
        if (!node || !asGrid || focused === undefined) return;
        if (!node.contains(document.activeElement)) return;
        const rows = Array.from(node.querySelectorAll<HTMLElement>("[data-row-id]"));
        rows.find((row) => row.getAttribute("data-row-id") === focused)?.focus();
    }, [asGrid, focused]);

    const onKeyDown = (event: React.KeyboardEvent<HTMLTableElement>) => {
        rest.onKeyDown?.(event);
        if (!selection || event.defaultPrevented) return;
        if (event.key === "ArrowDown") {
            event.preventDefault();
            selection.move(1, event.shiftKey);
        } else if (event.key === "ArrowUp") {
            event.preventDefault();
            selection.move(-1, event.shiftKey);
        } else if ((event.key === "a" || event.key === "A") && (event.ctrlKey || event.metaKey)) {
            event.preventDefault();
            selection.selectAll();
        } else if (event.key === "Escape") {
            selection.clear();
        }
    };

    const edges = [overflow.left ? "left" : "", overflow.right ? "right" : ""].filter(Boolean).join(" ");

    return (
        <div className={`ds-table-frame ${frameClassName}`} data-overflow={edges || undefined}>
            <div
                ref={scroll}
                className={`ds-table-scroll ds-scroll-quiet ${scrollClassName}`}
                {...(asGrid ? {} : { role: "region", tabIndex: 0, "aria-label": label })}
            >
                <table
                    {...rest}
                    ref={(node) => {
                        table.current = node;
                        if (typeof ref === "function") ref(node);
                        else if (ref) (ref as React.RefObject<HTMLTableElement | null>).current = node;
                    }}
                    className={`ds-table ${className}`}
                    data-pinned={frozen > 0 ? frozen : undefined}
                    role={asGrid ? "grid" : undefined}
                    aria-label={asGrid ? label : undefined}
                    aria-multiselectable={asGrid && selection?.multiple ? true : undefined}
                    style={{ ...pinStyle(widths, frozen), ...columns?.style, ...style }}
                    onKeyDown={onKeyDown}
                >
                    {caption === undefined ? null : <caption className="ds-table__caption">{caption}</caption>}
                    <colgroup>
                        {widths.map((width, index) => (
                            <col key={index} style={{ width: widthExpression(width, index) }} />
                        ))}
                        {spacer ? <col /> : null}
                    </colgroup>
                    <TableContext.Provider value={context}>{children}</TableContext.Provider>
                </table>
            </div>
        </div>
    );
}

function Head({ className = "", children, ...rest }: React.HTMLAttributes<HTMLTableSectionElement>) {
    const { grid } = useTableContext("Head");
    return (
        <thead {...rest} role={grid ? "rowgroup" : undefined} className={`ds-table__head ${className}`}>
            {children}
        </thead>
    );
}

function Body({ className = "", children, ...rest }: React.HTMLAttributes<HTMLTableSectionElement>) {
    const { grid } = useTableContext("Body");
    return (
        <tbody {...rest} role={grid ? "rowgroup" : undefined} className={`ds-table__body ${className}`}>
            {children}
        </tbody>
    );
}

function Foot({ className = "", children, ...rest }: React.HTMLAttributes<HTMLTableSectionElement>) {
    const { grid } = useTableContext("Foot");
    return (
        <tfoot {...rest} role={grid ? "rowgroup" : undefined} className={`ds-table__foot ${className}`}>
            {children}
        </tfoot>
    );
}

export interface TableRowProps extends React.HTMLAttributes<HTMLTableRowElement> {
    /** The row's id, which is what a selection is made of; a row without one is never selected. */
    id?: string;
}

function Row({ id, className = "", children, onMouseDown, ...rest }: TableRowProps) {
    const { spacer, grid, selection } = useTableContext("Row");
    const selectable = id !== undefined ? selection : undefined;
    const selected = selectable !== undefined && id !== undefined ? selectable.isSelected(id) : false;
    return (
        <tr
            {...rest}
            role={grid ? "row" : rest.role}
            data-row-id={id}
            className={`ds-table__row ${className}`}
            aria-selected={selectable ? selected : undefined}
            data-selected={selected ? "" : undefined}
            tabIndex={selectable && grid ? (selectable.focused === id ? 0 : -1) : rest.tabIndex}
            onMouseDown={(event) => {
                onMouseDown?.(event);
                if (selectable && id !== undefined && !event.defaultPrevented && event.button === 0) selectable.press(id, event);
            }}
        >
            {children}
            {spacer ? <td className="ds-table__spacer" aria-hidden="true" /> : null}
        </tr>
    );
}

export interface TableCellProps extends React.TdHTMLAttributes<HTMLTableCellElement> {
    align?: "left" | "right" | "center";
    /** Let the text wrap instead of being clipped; the row grows taller. */
    wrap?: boolean;
    /** The cell that names its row: a `<th scope="row">`, which reads as the row's label. */
    header?: boolean;
}

function Cell({ align, wrap, header = false, className = "", children, ...rest }: TableCellProps) {
    const { grid } = useTableContext("Cell");
    const classes = `ds-table__td${align && align !== "left" ? ` ds-table__td--${align}` : ""}${wrap ? " ds-table__td--wrap" : ""} ${className}`;
    if (header)
        return (
            <th {...rest} scope="row" role={grid ? "rowheader" : rest.role} className={classes}>
                {children}
            </th>
        );
    return (
        <td {...rest} role={grid ? "gridcell" : rest.role} className={classes}>
            {children}
        </td>
    );
}

export interface TableHeadCellProps extends Omit<React.ThHTMLAttributes<HTMLTableCellElement>, "align"> {
    align?: "left" | "right" | "center";
    /** Makes the header a sort button; needs `sortKey`. */
    sort?: TableSort;
    sortKey?: string;
    /** A resize handle, when the table has a `columns` state. On by default. */
    resizable?: boolean;
    /** Accessible name of the resize handle. */
    resizeLabel?: string;
}

function HeadCell({ align, sort, sortKey, resizable = true, resizeLabel = "Resize column", className = "", children, ...rest }: TableHeadCellProps) {
    const { columns, grid } = useTableContext("HeadCell");
    const sorted = sort && sortKey ? sort.ariaSort(sortKey) : undefined;
    const handle = columns && resizable;
    return (
        <th
            scope="col"
            {...rest}
            role={grid ? "columnheader" : rest.role}
            aria-sort={sorted && sorted !== "none" ? sorted : undefined}
            className={`ds-table__th${align && align !== "left" ? ` ds-table__th--${align}` : ""} ${className}`}
        >
            {sort && sortKey ? (
                <button type="button" className="ds-table__sort" onClick={() => sort.toggle(sortKey)}>
                    {children}
                    <span className="ds-table__caret" aria-hidden="true">
                        {sorted === "ascending" ? "▲" : sorted === "descending" ? "▼" : "⇅"}
                    </span>
                </button>
            ) : (
                children
            )}
            {handle ? (
                <span
                    className="ds-table__resizer"
                    role="separator"
                    aria-orientation="vertical"
                    aria-label={resizeLabel}
                    tabIndex={0}
                    onMouseDown={columns.begin}
                    onDoubleClick={columns.reset}
                    onKeyDown={(event) => {
                        if (event.key === "ArrowRight") columns.nudge(event, 16);
                        else if (event.key === "ArrowLeft") columns.nudge(event, -16);
                        else if (event.key === "Home" || event.key === "Escape") columns.reset(event);
                    }}
                />
            ) : null}
        </th>
    );
}

export interface TableEmptyProps extends React.HTMLAttributes<HTMLTableRowElement> {
    /** Nothing is rendered when there are rows, so a table can keep the row in place. */
    hidden?: boolean;
}

function Empty({ hidden, className = "", children, ...rest }: TableEmptyProps) {
    const { columnCount } = useTableContext("Empty");
    if (hidden) return null;
    return (
        <tr {...rest} className={`ds-table__empty ${className}`}>
            <td colSpan={columnCount}>{children}</td>
        </tr>
    );
}

Table.Head = Head;
Table.Body = Body;
Table.Foot = Foot;
Table.Row = Row;
Table.Cell = Cell;
Table.HeadCell = HeadCell;
Table.Empty = Empty;

export { Head as TableHead, Body as TableBody, Foot as TableFoot, Row as TableRow, Cell as TableCell, HeadCell as TableHeadCell, Empty as TableEmpty };
