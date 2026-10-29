import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Table } from "./Table";
import { useTableColumns } from "./useTableColumns";
import { useTableSelection } from "./useTableSelection";
import { useTableSort } from "./useTableSort";

afterEach(cleanup);

const ROWS = [
    { id: "a", name: "Fire rating", value: "REI 60" },
    { id: "b", name: "Is external", value: "true" },
    { id: "c", name: "Load bearing", value: "false" },
];

function Plain({ pinned = 0, spacer = true }: { pinned?: number; spacer?: boolean }) {
    return (
        <Table widths={["lg", "sm", "xs"]} pinned={pinned} spacer={spacer} label="Properties">
            <Table.Head>
                <Table.Row>
                    <Table.HeadCell>Property</Table.HeadCell>
                    <Table.HeadCell>Value</Table.HeadCell>
                    <Table.HeadCell align="right">Count</Table.HeadCell>
                </Table.Row>
            </Table.Head>
            <Table.Body>
                {ROWS.map((row) => (
                    <Table.Row key={row.id}>
                        <Table.Cell title={row.name}>{row.name}</Table.Cell>
                        <Table.Cell>{row.value}</Table.Cell>
                        <Table.Cell align="right">1</Table.Cell>
                    </Table.Row>
                ))}
                <Table.Empty hidden={ROWS.length > 0}>Nothing asked for yet</Table.Empty>
            </Table.Body>
        </Table>
    );
}

describe("declared columns", () => {
    it("generates a colgroup from the widths, plus the spacer that takes what is left", () => {
        const { container } = render(<Plain />);
        const cols = container.querySelectorAll("col");
        expect(cols).toHaveLength(4);
        expect(cols[0].getAttribute("style")).toContain("var(--ds-col-at-0, var(--ds-col-lg))");
        expect(cols[2].getAttribute("style")).toContain("var(--ds-col-xs)");
        expect(cols[3].getAttribute("style")).toBeNull();
    });

    it("gives every row the spacer cell, so the rules reach the pane's edge", () => {
        render(<Plain />);
        const row = screen.getByTitle("Fire rating").closest("tr");
        expect(row?.cells).toHaveLength(4);
        expect(row?.cells[3].className).toContain("ds-table__spacer");
    });

    it("leaves the spacer out when a table wants its last column flush", () => {
        const { container } = render(<Plain spacer={false} />);
        expect(container.querySelectorAll("col")).toHaveLength(3);
        expect(screen.getByTitle("Fire rating").closest("tr")?.cells).toHaveLength(3);
    });

    it("spans the empty row across every column, the spacer included", () => {
        render(
            <Table widths={["lg", "sm"]} label="Empty">
                <Table.Body>
                    <Table.Empty>Nothing yet</Table.Empty>
                </Table.Body>
            </Table>,
        );
        expect(screen.getByText("Nothing yet").getAttribute("colspan")).toBe("3");
    });

    it("renders no empty row while the table has rows", () => {
        render(<Plain />);
        expect(screen.queryByText("Nothing asked for yet")).toBeNull();
    });
});

describe("frozen columns", () => {
    it("says how many are frozen and where the second one starts", () => {
        const { container } = render(<Plain pinned={2} />);
        const table = container.querySelector("table");
        expect(table?.getAttribute("data-pinned")).toBe("2");
        expect(table?.getAttribute("style")).toContain("--ds-pin-1: calc(var(--ds-col-at-0, var(--ds-col-lg)))");
    });

    it("freezes nothing by default, and never more than the CSS covers", () => {
        const { container: none } = render(<Plain />);
        expect(none.querySelector("table")?.hasAttribute("data-pinned")).toBe(false);
        cleanup();
        const { container: many } = render(<Plain pinned={9} />);
        expect(many.querySelector("table")?.getAttribute("data-pinned")).toBe("3");
    });
});

describe("a table with nothing to select", () => {
    it("is an ordinary table in a focusable, named scroll region — which is how keys reach hidden columns", () => {
        render(<Plain />);
        const region = screen.getByRole("region", { name: "Properties" });
        expect(region.getAttribute("tabindex")).toBe("0");
        expect(region.className).toContain("ds-scroll-quiet");
        expect(screen.queryByRole("grid")).toBeNull();
    });
});

function Selectable({ onChange = () => {} }: { onChange?: (ids: string[]) => void }) {
    const selection = useTableSelection({ ids: ROWS.map((row) => row.id), onChange });
    return (
        <Table widths={["lg", "sm"]} label="Objects" selection={selection}>
            <Table.Body>
                {ROWS.map((row) => (
                    <Table.Row key={row.id} id={row.id}>
                        <Table.Cell>{row.name}</Table.Cell>
                        <Table.Cell>
                            <button type="button">Remove</button>
                        </Table.Cell>
                    </Table.Row>
                ))}
            </Table.Body>
        </Table>
    );
}

const rowOf = (name: string) => screen.getByText(name).closest("tr") as HTMLTableRowElement;

describe("a selectable table", () => {
    it("is a grid with one tab stop", () => {
        render(<Selectable />);
        const grid = screen.getByRole("grid", { name: "Objects" });
        expect(grid.getAttribute("aria-multiselectable")).toBe("true");
        expect(rowOf("Fire rating").tabIndex).toBe(0);
        expect(rowOf("Is external").tabIndex).toBe(-1);
    });

    it("picks a row on a press and moves the tab stop with it", () => {
        render(<Selectable />);
        fireEvent.mouseDown(rowOf("Is external"));
        expect(rowOf("Is external").getAttribute("aria-selected")).toBe("true");
        expect(rowOf("Is external").tabIndex).toBe(0);
        expect(rowOf("Fire rating").getAttribute("aria-selected")).toBe("false");
    });

    it("extends on Shift without starting a text selection", () => {
        render(<Selectable />);
        fireEvent.mouseDown(rowOf("Fire rating"));
        const notPrevented = fireEvent.mouseDown(rowOf("Load bearing"), { shiftKey: true });
        expect(notPrevented).toBe(false);
        expect(ROWS.map((row) => rowOf(row.name).getAttribute("aria-selected"))).toEqual(["true", "true", "true"]);
    });

    it("leaves the selection alone when a row's own button was pressed", () => {
        const onChange = vi.fn();
        render(<Selectable onChange={onChange} />);
        fireEvent.mouseDown(screen.getAllByRole("button", { name: "Remove" })[1]);
        expect(onChange).not.toHaveBeenCalled();
    });

    it("moves with the arrow keys, grows the range on Shift, takes everything on Ctrl+A and clears on Escape", () => {
        render(<Selectable />);
        const grid = screen.getByRole("grid");
        fireEvent.mouseDown(rowOf("Fire rating"));

        fireEvent.keyDown(grid, { key: "ArrowDown" });
        expect(rowOf("Is external").getAttribute("aria-selected")).toBe("true");

        fireEvent.keyDown(grid, { key: "ArrowDown", shiftKey: true });
        expect(rowOf("Load bearing").getAttribute("aria-selected")).toBe("true");
        expect(rowOf("Is external").getAttribute("aria-selected")).toBe("true");

        fireEvent.keyDown(grid, { key: "a", ctrlKey: true });
        expect(rowOf("Fire rating").getAttribute("aria-selected")).toBe("true");

        fireEvent.keyDown(grid, { key: "Escape" });
        expect(ROWS.map((row) => rowOf(row.name).getAttribute("aria-selected"))).toEqual(["false", "false", "false"]);
    });
});

function Sorted() {
    const sort = useTableSort();
    return (
        <Table widths={["lg", "sm"]} label="Objects">
            <Table.Head>
                <Table.Row>
                    <Table.HeadCell sort={sort} sortKey="name">
                        Object
                    </Table.HeadCell>
                    <Table.HeadCell>Applies to</Table.HeadCell>
                </Table.Row>
            </Table.Head>
        </Table>
    );
}

describe("sorting", () => {
    it("makes only the sortable header a button, and says how the table is sorted", () => {
        render(<Sorted />);
        const header = screen.getByRole("button", { name: /Object/ });
        const cell = header.closest("th") as HTMLTableCellElement;
        expect(cell.hasAttribute("aria-sort")).toBe(false);
        expect(screen.getByText("Applies to").tagName).toBe("TH");

        fireEvent.click(header);
        expect(cell.getAttribute("aria-sort")).toBe("ascending");
        fireEvent.click(header);
        expect(cell.getAttribute("aria-sort")).toBe("descending");
        fireEvent.click(header);
        expect(cell.hasAttribute("aria-sort")).toBe(false);
    });
});

function Resizable({ onChange }: { onChange?: (value: Record<string, number>) => void }) {
    const columns = useTableColumns({ onChange });
    return (
        <Table widths={["lg", "sm"]} columns={columns} label="Objects">
            <Table.Head>
                <Table.Row>
                    <Table.HeadCell resizeLabel="Widen column">Object</Table.HeadCell>
                    <Table.HeadCell resizable={false}>Applies to</Table.HeadCell>
                </Table.Row>
            </Table.Head>
        </Table>
    );
}

describe("resizing", () => {
    it("puts a handle on a resizable header only", () => {
        render(<Resizable />);
        expect(screen.getAllByRole("separator")).toHaveLength(1);
        expect(screen.getByRole("separator", { name: "Widen column" })).toBeTruthy();
    });

    it("has no handle at all on a table that was given no column state", () => {
        render(<Plain />);
        expect(screen.queryAllByRole("separator")).toHaveLength(0);
    });

    it("resizes from the keyboard, and reports the width for the app to keep", () => {
        const onChange = vi.fn();
        const { container } = render(<Resizable onChange={onChange} />);
        const handle = screen.getByRole("separator", { name: "Widen column" });

        fireEvent.keyDown(handle, { key: "ArrowRight" });
        // jsdom measures every cell as 0 wide, so the nudge lands on the narrowest allowed width
        expect(onChange).toHaveBeenCalledWith({ "0": 32 });
        expect(container.querySelector("table")?.getAttribute("style")).toContain("--ds-col-at-0: 32px");

        fireEvent.keyDown(handle, { key: "Home" });
        expect(onChange).toHaveBeenLastCalledWith({});
        expect(container.querySelector("table")?.getAttribute("style")).not.toContain("--ds-col-at-0");
    });

    it("drops the override on a double-click, so the column is the width it was declared", () => {
        const onChange = vi.fn();
        render(<Resizable onChange={onChange} />);
        const handle = screen.getByRole("separator", { name: "Widen column" });
        fireEvent.keyDown(handle, { key: "ArrowRight" });
        fireEvent.doubleClick(handle);
        expect(onChange).toHaveBeenLastCalledWith({});
    });
});

describe("the primitives", () => {
    it("say so when one is used outside a table", () => {
        const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
        expect(() => render(<Table.Row>
            <Table.Cell>stray</Table.Cell>
        </Table.Row>)).toThrow(/must be inside <Table>/);
        quiet.mockRestore();
    });
});

describe("a table with a title of its own", () => {
    it("renders it as the caption, before anything else in the table", () => {
        const { container } = render(
            <Table widths={["lg"]} label="Checks" caption="Checks at Stage 3">
                <Table.Body>
                    <Table.Row>
                        <Table.Cell>Visual</Table.Cell>
                    </Table.Row>
                </Table.Body>
            </Table>,
        );
        const table = container.querySelector("table") as HTMLTableElement;
        expect(table.firstElementChild?.tagName).toBe("CAPTION");
        expect(table.caption?.textContent).toBe("Checks at Stage 3");
    });

    it("has no caption element at all without one", () => {
        const { container } = render(<Plain />);
        expect(container.querySelector("caption")).toBeNull();
    });
});

describe("the cell that names its row", () => {
    it("is a row-scoped header, so the row reads with its own label", () => {
        render(
            <Table widths={["lg", "sm"]} label="Matrix">
                <Table.Body>
                    <Table.Row>
                        <Table.Cell header>IfcWall</Table.Cell>
                        <Table.Cell>3</Table.Cell>
                    </Table.Row>
                </Table.Body>
            </Table>,
        );
        const cell = screen.getByText("IfcWall");
        expect(cell.tagName).toBe("TH");
        expect(cell.getAttribute("scope")).toBe("row");
        expect(cell.className).toContain("ds-table__td");
    });
});

describe("the table element", () => {
    it("is handed to a ref, for a grid that moves its own cell focus", () => {
        let node: HTMLTableElement | null = null;
        render(
            <Table widths={["lg"]} label="Matrix" ref={(element) => { node = element; }}>
                <Table.Body>
                    <Table.Row>
                        <Table.Cell>one</Table.Cell>
                    </Table.Row>
                </Table.Body>
            </Table>,
        );
        expect((node as HTMLTableElement | null)?.tagName).toBe("TABLE");
    });
});

describe("a grid's roles", () => {
    it("states them, because role=\"grid\" takes the table's own away from its cells", () => {
        render(
            <Table widths={["lg", "sm"]} label="Matrix" grid>
                <Table.Head>
                    <Table.Row>
                        <Table.HeadCell>Rule</Table.HeadCell>
                        <Table.HeadCell>Stage 1</Table.HeadCell>
                    </Table.Row>
                </Table.Head>
                <Table.Body>
                    <Table.Row>
                        <Table.Cell header>FireRating</Table.Cell>
                        <Table.Cell>yes</Table.Cell>
                    </Table.Row>
                </Table.Body>
            </Table>,
        );
        expect(screen.getByRole("grid", { name: "Matrix" })).toBeTruthy();
        expect(screen.getAllByRole("rowgroup")).toHaveLength(2);
        expect(screen.getAllByRole("row")).toHaveLength(2);
        expect(screen.getByRole("rowheader", { name: "FireRating" })).toBeTruthy();
        expect(screen.getByRole("columnheader", { name: "Stage 1" })).toBeTruthy();
        // The one data cell; the spacer is scenery and stays out of the accessibility tree
        expect(screen.getAllByRole("gridcell")).toHaveLength(1);
    });

    it("leaves an ordinary table's own roles alone", () => {
        render(<Plain />);
        expect(screen.getAllByRole("cell").length).toBeGreaterThan(0);
        expect(screen.queryAllByRole("gridcell")).toHaveLength(0);
    });
});
