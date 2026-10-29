import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { useTableSort } from "./useTableSort";

afterEach(cleanup);

describe("sorting", () => {
    it("goes ascending, descending, then back to the app's own order", () => {
        const { result } = renderHook(() => useTableSort());
        expect(result.current.key).toBeUndefined();

        act(() => result.current.toggle("name"));
        expect(result.current).toMatchObject({ key: "name", direction: "asc" });

        act(() => result.current.toggle("name"));
        expect(result.current).toMatchObject({ key: "name", direction: "desc" });

        act(() => result.current.toggle("name"));
        expect(result.current.key).toBeUndefined();
    });

    it("starts again at ascending on another column", () => {
        const { result } = renderHook(() => useTableSort({ key: "name", direction: "desc" }));
        act(() => result.current.toggle("value"));
        expect(result.current).toMatchObject({ key: "value", direction: "asc" });
    });

    it("says what a header cell should announce", () => {
        const { result } = renderHook(() => useTableSort({ key: "name" }));
        expect(result.current.ariaSort("name")).toBe("ascending");
        expect(result.current.ariaSort("value")).toBe("none");
    });
});
