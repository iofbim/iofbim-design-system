import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useTableSelection, type TableSelectionPress } from "./useTableSelection";

afterEach(cleanup);

const IDS = ["a", "b", "c", "d"];

function press(overrides: Partial<TableSelectionPress> = {}): TableSelectionPress & { preventDefault: ReturnType<typeof vi.fn> } {
    return {
        shiftKey: false,
        ctrlKey: false,
        metaKey: false,
        target: null,
        preventDefault: vi.fn(),
        ...overrides,
    } as TableSelectionPress & { preventDefault: ReturnType<typeof vi.fn> };
}

describe("row selection", () => {
    it("picks one row on a plain press", () => {
        const { result } = renderHook(() => useTableSelection({ ids: IDS }));
        act(() => result.current.press("b", press()));
        expect([...result.current.selected]).toEqual(["b"]);
        expect(result.current.isSelected("b")).toBe(true);
        expect(result.current.focused).toBe("b");
    });

    it("extends from the row last picked on Shift, in the order the rows are shown", () => {
        const { result } = renderHook(() => useTableSelection({ ids: IDS }));
        act(() => result.current.press("c", press()));
        act(() => result.current.press("a", press({ shiftKey: true })));
        expect([...result.current.selected]).toEqual(["a", "b", "c"]);
    });

    it("adds and removes one row on Ctrl or Cmd", () => {
        const { result } = renderHook(() => useTableSelection({ ids: IDS }));
        act(() => result.current.press("a", press()));
        act(() => result.current.press("c", press({ ctrlKey: true })));
        expect([...result.current.selected]).toEqual(["a", "c"]);
        act(() => result.current.press("a", press({ metaKey: true })));
        expect([...result.current.selected]).toEqual(["c"]);
    });

    it("never lets a modifier press start a text selection", () => {
        const { result } = renderHook(() => useTableSelection({ ids: IDS }));
        const plain = press();
        act(() => result.current.press("a", plain));
        expect(plain.preventDefault).not.toHaveBeenCalled();

        const extend = press({ shiftKey: true });
        act(() => result.current.press("c", extend));
        expect(extend.preventDefault).toHaveBeenCalled();
    });

    it("leaves the selection alone when the press landed on something interactive", () => {
        const { result } = renderHook(() => useTableSelection({ ids: IDS }));
        act(() => result.current.press("a", press()));
        const button = document.createElement("button");
        document.body.append(button);
        act(() => result.current.press("d", press({ target: button })));
        expect([...result.current.selected]).toEqual(["a"]);
        button.remove();
    });

    it("moves with the arrow keys, and grows the range when Shift is held", () => {
        const { result } = renderHook(() => useTableSelection({ ids: IDS }));
        act(() => result.current.press("a", press()));
        act(() => result.current.move(1, false));
        expect([...result.current.selected]).toEqual(["b"]);
        act(() => result.current.move(1, true));
        expect([...result.current.selected]).toEqual(["b", "c"]);
    });

    it("stops at the ends rather than wrapping", () => {
        const { result } = renderHook(() => useTableSelection({ ids: IDS }));
        act(() => result.current.press("a", press()));
        act(() => result.current.move(-1, false));
        expect([...result.current.selected]).toEqual(["a"]);
    });

    it("selects all and clears", () => {
        const { result } = renderHook(() => useTableSelection({ ids: IDS }));
        act(() => result.current.selectAll());
        expect(result.current.selected.size).toBe(4);
        act(() => result.current.clear());
        expect(result.current.selected.size).toBe(0);
    });

    it("keeps one row at a time when it is not a several-row table", () => {
        const { result } = renderHook(() => useTableSelection({ ids: IDS, multiple: false }));
        act(() => result.current.press("a", press()));
        act(() => result.current.press("c", press({ shiftKey: true })));
        expect([...result.current.selected]).toEqual(["c"]);
        act(() => result.current.selectAll());
        expect([...result.current.selected]).toEqual(["c"]);
    });

    it("reports only rows still on screen, so a filter cannot leave a ghost selection", () => {
        const onChange = vi.fn();
        const { result, rerender } = renderHook(({ ids }) => useTableSelection({ ids, value: ["a", "c"], onChange }), {
            initialProps: { ids: IDS },
        });
        expect([...result.current.selected]).toEqual(["a", "c"]);
        rerender({ ids: ["a", "b"] });
        expect([...result.current.selected]).toEqual(["a"]);
    });

    it("hands a controlled table its new selection instead of keeping one of its own", () => {
        const onChange = vi.fn();
        const { result } = renderHook(() => useTableSelection({ ids: IDS, value: ["a"], onChange }));
        act(() => result.current.press("c", press({ ctrlKey: true })));
        expect(onChange).toHaveBeenCalledWith(["a", "c"]);
        // The value it was given is still what it reports: the app owns it
        expect([...result.current.selected]).toEqual(["a"]);
    });
});
