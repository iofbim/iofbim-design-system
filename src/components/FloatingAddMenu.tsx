"use client";

// Floating "+" on a panel's edge: the suite's way of adding a thing to the panel you are looking
// at. It began in the IDS editor (IdsTool, components/ids/facets/FloatingAddMenu), was copied into
// L.O.I.N, and lives here so a third copy is not made - every tool adds things the same way, and a
// change to the pattern is made once.
//
// It follows the visible part of the panel (centred on it, or pinned to its top), hides when a
// centred button no longer fits, and flares the items out in an arc away from the edge, in order.
// `onSelect` may **keep the menu open** by returning true, so one "+" can walk a short tree: the
// next list simply replaces the current one, which L.O.I.N's four-step new specification uses and
// the BEP tool uses to reach a section's subsections.
//
// The flare animation needs the `flare-in` keyframes, which ship in this package's `tokens.css`.
import React from "react";

const BUTTON = 36;
const MARGIN = 8; // min distance between the button and the visible panel ends
const STEP = 34; // vertical distance between flared items

export type FloatingAddItem = { key: string; label: string; count?: number; disabled?: boolean; title?: string; back?: boolean };

type Geometry = { top: number; visibleTop: number; visibleBottom: number } | null;
export type FloatingAlign = "center" | "top";

/** Nearest ancestor that scrolls vertically; its box clips what is visible of the panel */
function scrollParent(el: HTMLElement): HTMLElement | null {
  for (let p = el.parentElement; p; p = p.parentElement) {
    const oy = getComputedStyle(p).overflowY;
    if (oy === "auto" || oy === "scroll") return p;
  }
  return null;
}

/** Where the button sits: measured on `anchor` (its visible part), in the coordinates of `frame`. */
function useEdgePosition(anchor: React.RefObject<HTMLElement | null>, align: FloatingAlign, frameRef?: React.RefObject<HTMLElement | null>) {
  const [geo, setGeo] = React.useState<Geometry>(null);
  React.useEffect(() => {
    const el = anchor.current;
    if (!el) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const r = el.getBoundingClientRect();
      const box = frameRef?.current ?? el;
      const f = box.getBoundingClientRect();
      const clip = scrollParent(el)?.getBoundingClientRect();
      const visibleTop = Math.max(r.top, clip?.top ?? 0, 0);
      const visibleBottom = Math.min(r.bottom, clip?.bottom ?? window.innerHeight, window.innerHeight);
      // jsdom has no layout: keep the button reachable at the top
      if (r.height === 0 && f.height === 0) {
        setGeo({ top: 0, visibleTop: 0, visibleBottom: 400 });
        return;
      }
      const scale = box.offsetHeight ? f.height / box.offsetHeight : 1;
      if (align === "center" && visibleBottom - visibleTop < (BUTTON + 2 * MARGIN) * scale) {
        setGeo(null);
        return;
      }
      const top = align === "top" ? (visibleTop - f.top) / scale : ((visibleTop + visibleBottom) / 2 - f.top) / scale - BUTTON / 2;
      const bottom = align === "top" ? Math.max(visibleBottom, Math.min(f.bottom, clip?.bottom ?? f.bottom)) : visibleBottom;
      setGeo({ top, visibleTop: (visibleTop - f.top) / scale, visibleBottom: (bottom - f.top) / scale });
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    measure();
    document.addEventListener("scroll", schedule, { passive: true, capture: true });
    window.addEventListener("resize", schedule);
    const ro = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(schedule);
    ro?.observe(el);
    if (frameRef?.current) ro?.observe(frameRef.current);
    return () => {
      document.removeEventListener("scroll", schedule, { capture: true });
      window.removeEventListener("resize", schedule);
      ro?.disconnect();
      if (frame) cancelAnimationFrame(frame);
    };
  }, [anchor, align, frameRef]);
  return geo;
}

export function FloatingAddMenu({
  anchor,
  frame,
  items,
  onSelect,
  onClose,
  label,
  menuLabel,
  side = "right",
  align = "center",
}: {
  anchor: React.RefObject<HTMLElement | null>;
  /** Positioned element the menu renders in, when it is not the anchor */
  frame?: React.RefObject<HTMLElement | null>;
  items: FloatingAddItem[];
  /** Return true to keep the menu open (the items have changed to the next list) */
  onSelect: (key: string) => boolean | void;
  /** Called whenever the menu closes */
  onClose?: () => void;
  /** The button's name */
  label: string;
  /** The open menu's name; defaults to `label` */
  menuLabel?: string;
  /** Edge the button straddles; the items flare away from it */
  side?: "left" | "right";
  align?: FloatingAlign;
}) {
  const geo = useEdgePosition(anchor, align, frame);
  const [open, setOpenState] = React.useState(false);
  const rootRef = React.useRef<HTMLDivElement | null>(null);
  const menuId = React.useId();
  const setOpen = React.useCallback(
    (next: boolean) => {
      setOpenState(next);
      if (!next) onClose?.();
    },
    [onClose],
  );

  React.useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open, setOpen]);

  // The first item takes the focus when the list opens or changes, so the steps work by keyboard
  const itemsKey = items.map((item) => item.key).join("|");
  React.useEffect(() => {
    if (open) rootRef.current?.querySelector<HTMLButtonElement>('[role="menuitem"]:not([disabled])')?.focus();
  }, [open, itemsKey]);

  React.useEffect(() => {
    if (!geo && open) setOpen(false);
  }, [geo, open, setOpen]);
  if (!geo) return null;

  const n = items.length;
  const offsets = items.map((_, i) => (i - (n - 1) / 2) * STEP);
  const btnCenter = geo.top + BUTTON / 2;
  const firstY = btnCenter + (offsets[0] ?? 0) - 14;
  const lastY = btnCenter + (offsets[n - 1] ?? 0) + 14;
  let shift = 0;
  if (lastY > geo.visibleBottom - MARGIN) shift = geo.visibleBottom - MARGIN - lastY;
  if (firstY + shift < geo.visibleTop + MARGIN) shift = geo.visibleTop + MARGIN - firstY;
  const maxDy = Math.max(...offsets.map((o) => Math.abs(o + shift)), 1);

  return (
    // z-30, not z-20: the button straddles its panel's edge, so it is drawn over whatever sits in
    // the next column. A panel that wants it above a *later* sibling still needs its own stacking
    // order - z-index only ranks children of the same context.
    <div ref={rootRef} className="absolute z-30" style={{ [side]: -BUTTON / 2, top: geo.top, width: BUTTON, height: BUTTON }}>
      {open && (
        <ul id={menuId} role="menu" aria-label={menuLabel ?? label} className="absolute inset-0">
          {items.map((it, i) => {
            const dy = offsets[i] + shift;
            // Items nearest the button's height flare out furthest: an arc around the "+"
            const dx = 34 + 30 * Math.sqrt(Math.max(0, 1 - (dy / (maxDy + STEP)) ** 2));
            return (
              <li
                key={it.key}
                role="none"
                className={`absolute top-1/2 flex items-center gap-1 motion-safe:animate-[flare-in_160ms_ease-out_both] ${side === "right" ? "right-full" : "left-full"}`}
                style={{
                  transform: `translate(${side === "right" ? BUTTON / 2 - dx : dx - BUTTON / 2}px, calc(-50% + ${dy}px))`,
                  transformOrigin: side === "right" ? "right center" : "left center",
                  animationDelay: `${i * 22}ms`,
                }}
              >
                <button
                  type="button"
                  role="menuitem"
                  disabled={it.disabled}
                  title={it.title}
                  onClick={() => {
                    if (!onSelect(it.key)) setOpen(false);
                  }}
                  className={`whitespace-nowrap rounded-full border bg-surface px-3 py-1 text-[11px] font-semibold shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-textAccent disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:border-border disabled:hover:text-textDark ${
                    it.back ? "border-dashed border-borderStrong text-textMid hover:border-textAccent hover:text-textAccent" : "border-border text-textDark hover:border-textAccent hover:text-textAccent"
                  }`}
                >
                  {it.label}
                  {it.count ? <span className="ml-1.5 tabular-nums text-textMuted">{it.count}</span> : null}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <button
        type="button"
        aria-label={label}
        title={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen(!open)}
        className={`relative grid place-items-center rounded-full border border-black/10 bg-brand text-textLight shadow-lg transition-transform duration-150 hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-textAccent ${open ? "rotate-45" : ""}`}
        style={{ width: BUTTON, height: BUTTON }}
      >
        <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M8 2.5v11M2.5 8h11" />
        </svg>
      </button>
    </div>
  );
}
