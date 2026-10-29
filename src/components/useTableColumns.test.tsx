import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Table } from "./Table";
import { useTableColumns } from "./useTableColumns";
import { RESIZE_MAX, RESIZE_MIN } from "./tableWidths";

afterEach(cleanup);

function Resizable({ onChange }: { onChange: (value: Record<string, number>) => void }) {
    const columns = useTableColumns({ onChange });
    return (
        <Table widths={["lg", "sm"]} columns={columns} label="Objects">
            <Table.Head>
                <Table.Row>
                    <Table.HeadCell>Object</Table.HeadCell>
                    <Table.HeadCell>Applies to</Table.HeadCell>
                </Table.Row>
            </Table.Head>
        </Table>
    );
}

/** jsdom has no layout: a header cell is given a width so a drag has something to start from. */
function widthOf(cell: HTMLElement, px: number) {
    Object.defineProperty(cell, "offsetWidth", { get: () => px, configurable: true });
}

const drag = (handle: HTMLElement, from: number, to: number) => {
    fireEvent.mouseDown(handle, { button: 0, clientX: from });
    fireEvent.mouseMove(window, { clientX: to });
};

describe("dragging a column wider", () => {
    it("follows the pointer from the column's current width", () => {
        const onChange = vi.fn();
        render(<Resizable onChange={onChange} />);
        const handle = screen.getAllByRole("separator")[0];
        widthOf(handle.closest("th") as HTMLElement, 200);

        drag(handle, 500, 540);
        expect(onChange).toHaveBeenLastCalledWith({ "0": 240 });

        fireEvent.mouseMove(window, { clientX: 460 });
        expect(onChange).toHaveBeenLastCalledWith({ "0": 160 });
    });

    it("stops following once the button is up", () => {
        const onChange = vi.fn();
        render(<Resizable onChange={onChange} />);
        const handle = screen.getAllByRole("separator")[0];
        widthOf(handle.closest("th") as HTMLElement, 200);

        drag(handle, 500, 520);
        fireEvent.mouseUp(window);
        onChange.mockClear();
        fireEvent.mouseMove(window, { clientX: 700 });
        expect(onChange).not.toHaveBeenCalled();
    });

    it("keeps a column within the bounds, however far the pointer goes", () => {
        const onChange = vi.fn();
        render(<Resizable onChange={onChange} />);
        const handle = screen.getAllByRole("separator")[0];
        widthOf(handle.closest("th") as HTMLElement, 200);

        drag(handle, 500, -5000);
        expect(onChange).toHaveBeenLastCalledWith({ "0": RESIZE_MIN });
        fireEvent.mouseMove(window, { clientX: 5000 });
        expect(onChange).toHaveBeenLastCalledWith({ "0": RESIZE_MAX });
    });

    it("resizes the column the handle belongs to, not the first one", () => {
        const onChange = vi.fn();
        render(<Resizable onChange={onChange} />);
        const handle = screen.getAllByRole("separator")[1];
        widthOf(handle.closest("th") as HTMLElement, 128);

        drag(handle, 0, 20);
        expect(onChange).toHaveBeenLastCalledWith({ "1": 148 });
    });

    it("ignores a press of any other button, so middle-drag still pans", () => {
        const onChange = vi.fn();
        render(<Resizable onChange={onChange} />);
        const handle = screen.getAllByRole("separator")[0];
        widthOf(handle.closest("th") as HTMLElement, 200);

        fireEvent.mouseDown(handle, { button: 1, clientX: 500 });
        fireEvent.mouseMove(window, { clientX: 560 });
        expect(onChange).not.toHaveBeenCalled();
    });
});
