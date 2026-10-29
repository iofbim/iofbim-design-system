import { describe, expect, it } from "vitest";
import { clampWidth, pinOffsets, pinStyle, widthExpression, RESIZE_MAX, RESIZE_MIN } from "./tableWidths";

describe("column widths", () => {
    it("reads a scale name as its token, and anything else as the length it is", () => {
        expect(widthExpression("md", 2)).toBe("var(--ds-col-at-2, var(--ds-col-md))");
        expect(widthExpression("2rem", 0)).toBe("var(--ds-col-at-0, 2rem)");
    });

    it("lets a dragged width win over the declared one", () => {
        // The override variable comes first, so setting --ds-col-at-1 on the table is enough
        expect(widthExpression("sm", 1).startsWith("var(--ds-col-at-1,")).toBe(true);
    });
});

describe("frozen columns", () => {
    it("puts the first at the left edge and each next after the ones before it", () => {
        expect(pinOffsets(["lg", "sm", "md"], 2)).toEqual(["0px", "calc(var(--ds-col-at-0, var(--ds-col-lg)))"]);
        expect(pinOffsets(["lg", "sm", "md"], 3)[2]).toBe("calc(var(--ds-col-at-0, var(--ds-col-lg)) + var(--ds-col-at-1, var(--ds-col-sm)))");
    });

    it("offers no more offsets than there are columns, and none when nothing is frozen", () => {
        expect(pinOffsets(["lg"], 3)).toHaveLength(1);
        expect(pinOffsets(["lg", "sm"], 0)).toEqual([]);
    });

    it("gives the first frozen column no custom property, because it sits at zero", () => {
        expect(pinStyle(["lg", "sm"], 1)).toEqual({});
        expect(pinStyle(["lg", "sm"], 2)).toEqual({ "--ds-pin-1": "calc(var(--ds-col-at-0, var(--ds-col-lg)))" });
    });
});

describe("a dragged width", () => {
    it("snaps to a quarter of a rem and stays within the bounds", () => {
        expect(clampWidth(101)).toBe(100);
        expect(clampWidth(5)).toBe(RESIZE_MIN);
        expect(clampWidth(5000)).toBe(RESIZE_MAX);
    });
});
