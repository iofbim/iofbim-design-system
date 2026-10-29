import { act, cleanup, render, screen } from "@testing-library/react";
import * as React from "react";
import { afterEach, describe, expect, it } from "vitest";
import { useTablePan } from "./useTablePan";

afterEach(cleanup);

/**
 * jsdom has no layout, so the box's metrics are defined by hand. The ref callback runs before the
 * hook's effect, so the metrics are in place by the time it first reads them.
 */
function patch(node: HTMLElement) {
    let left = 0;
    let top = 0;
    const fixed = (name: string, value: number) => Object.defineProperty(node, name, { get: () => value, configurable: true });
    fixed("clientWidth", 100);
    fixed("scrollWidth", 500);
    fixed("clientHeight", 50);
    fixed("scrollHeight", 200);
    Object.defineProperty(node, "scrollLeft", { get: () => left, set: (value: number) => { left = value; }, configurable: true });
    Object.defineProperty(node, "scrollTop", { get: () => top, set: (value: number) => { top = value; }, configurable: true });
}

function Harness() {
    const ref = React.useRef<HTMLDivElement | null>(null);
    const overflow = useTablePan(ref);
    return (
        <div
            data-testid="box"
            data-left={String(overflow.left)}
            data-right={String(overflow.right)}
            ref={(node) => {
                ref.current = node;
                if (node) patch(node);
            }}
        />
    );
}

const middle = (type: string, clientX = 0, clientY = 0) => new MouseEvent(type, { button: 1, buttons: 4, clientX, clientY, bubbles: true, cancelable: true });

describe("panning a table with no scrollbar", () => {
    it("says which edge still hides content", () => {
        render(<Harness />);
        const box = screen.getByTestId("box");
        expect(box.dataset.left).toBe("false");
        expect(box.dataset.right).toBe("true");

        box.scrollLeft = 40;
        act(() => void box.dispatchEvent(new Event("scroll")));
        expect(box.dataset.left).toBe("true");
        expect(box.dataset.right).toBe("true");

        box.scrollLeft = 400;
        act(() => void box.dispatchEvent(new Event("scroll")));
        expect(box.dataset.right).toBe("false");
    });

    it("follows the pointer while the middle button is held, in both directions", () => {
        render(<Harness />);
        const box = screen.getByTestId("box");

        box.dispatchEvent(middle("mousedown", 100, 100));
        expect(box.hasAttribute("data-panning")).toBe(true);

        window.dispatchEvent(new MouseEvent("mousemove", { clientX: 60, clientY: 90 }));
        expect(box.scrollLeft).toBe(40);
        expect(box.scrollTop).toBe(10);

        window.dispatchEvent(new MouseEvent("mouseup", {}));
        expect(box.hasAttribute("data-panning")).toBe(false);

        // Nothing follows the pointer once the button is up
        window.dispatchEvent(new MouseEvent("mousemove", { clientX: 0 }));
        expect(box.scrollLeft).toBe(40);
    });

    it("keeps the browser's own middle button out of it", () => {
        render(<Harness />);
        const box = screen.getByTestId("box");

        const down = middle("mousedown", 10);
        box.dispatchEvent(down);
        expect(down.defaultPrevented).toBe(true);

        // Autoscroll on Windows, paste of the primary selection on X11
        const click = middle("auxclick");
        box.dispatchEvent(click);
        expect(click.defaultPrevented).toBe(true);
    });

    it("ignores the other buttons, so a left press still selects", () => {
        render(<Harness />);
        const box = screen.getByTestId("box");
        const left = new MouseEvent("mousedown", { button: 0, clientX: 100, bubbles: true, cancelable: true });
        box.dispatchEvent(left);
        expect(left.defaultPrevented).toBe(false);
        expect(box.hasAttribute("data-panning")).toBe(false);
    });
});
