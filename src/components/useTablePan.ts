"use client";
import * as React from "react";

/**
 * Moving a table that is wider than its pane, with no scrollbar in sight.
 *
 * The scroll box hides its bars (`.ds-scroll-quiet`), so the browser's own gestures do most of the
 * work: Shift+wheel, a trackpad's sideways swipe, a tilt wheel, and the arrow keys on the focused
 * box. On top of those this hook adds **middle-button drag** — press the wheel and the table
 * follows the pointer in both directions — and it reports which edge still has content hidden, so
 * the frame can fade that edge and say so.
 *
 * The middle button is also the browser's: on X11 it pastes the primary selection and on Windows
 * it starts autoscroll. Both are suppressed on the table (`mousedown` and `auxclick`), which is
 * the price of the gesture.
 */

export interface TableOverflow {
    /** Content is hidden to the left (the table has been panned). */
    left: boolean;
    /** Content is hidden to the right. */
    right: boolean;
}

const MIDDLE = 1;

export function useTablePan(ref: React.RefObject<HTMLElement | null>): TableOverflow {
    const [overflow, setOverflow] = React.useState<TableOverflow>({ left: false, right: false });

    React.useEffect(() => {
        const element = ref.current;
        if (!element) return;

        const read = () => {
            const hiddenRight = element.scrollWidth - element.clientWidth - element.scrollLeft;
            setOverflow((current) => {
                const next = { left: element.scrollLeft > 1, right: hiddenRight > 1 };
                return current.left === next.left && current.right === next.right ? current : next;
            });
        };

        let panning: { x: number; y: number; left: number; top: number; scale: number } | undefined;

        const move = (event: MouseEvent) => {
            if (!panning) return;
            element.scrollLeft = panning.left - (event.clientX - panning.x) / panning.scale;
            element.scrollTop = panning.top - (event.clientY - panning.y) / panning.scale;
        };
        const end = () => {
            panning = undefined;
            element.removeAttribute("data-panning");
            window.removeEventListener("mousemove", move);
            window.removeEventListener("mouseup", end);
        };
        const down = (event: MouseEvent) => {
            if (event.button !== MIDDLE) return;
            // Keeps the browser's own middle button out of it: autoscroll, and paste on X11
            event.preventDefault();
            const box = element.getBoundingClientRect();
            panning = {
                x: event.clientX,
                y: event.clientY,
                left: element.scrollLeft,
                top: element.scrollTop,
                // Pointer movement is screen px while scrollLeft is the box's own px; under
                // `ds-density-compact` the body is zoomed and the two differ
                scale: box.width > 0 && element.clientWidth > 0 ? box.width / element.clientWidth : 1,
            };
            element.setAttribute("data-panning", "");
            window.addEventListener("mousemove", move);
            window.addEventListener("mouseup", end);
        };
        const auxclick = (event: MouseEvent) => {
            if (event.button === MIDDLE) event.preventDefault();
        };

        read();
        element.addEventListener("scroll", read, { passive: true });
        element.addEventListener("mousedown", down);
        element.addEventListener("auxclick", auxclick);
        const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(read);
        observer?.observe(element);
        if (element.firstElementChild) observer?.observe(element.firstElementChild);

        return () => {
            end();
            element.removeEventListener("scroll", read);
            element.removeEventListener("mousedown", down);
            element.removeEventListener("auxclick", auxclick);
            observer?.disconnect();
        };
    }, [ref]);

    return overflow;
}
