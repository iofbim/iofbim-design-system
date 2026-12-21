"use client";
import * as React from "react";

type DialogProps = {
    open: boolean;
    onClose: () => void;
    title?: string;
    children?: React.ReactNode;
    footer?: React.ReactNode;
    className?: string;
};

export function Dialog({ open, onClose, title, children, footer, className }: DialogProps) {
    // Escape closes it. `aria-modal` promises a dialog, and a dialog that traps you until you find
    // its button is not one; the backdrop already closes on click, so this is the keyboard's half
    // of the same affordance. Listening on the document rather than the panel means it works
    // before anything inside has been focused.
    React.useEffect(() => {
        if (!open) return;
        const onKey = (event: KeyboardEvent) => {
            // An Escape that something inside has already used is not the dialog's. A combobox
            // closes its list on Escape and calls `preventDefault`; without this check the same
            // press closed the list *and* the dialog around it, losing what had been typed.
            if (event.key === "Escape" && !event.defaultPrevented) onClose();
        };
        document.addEventListener("keydown", onKey);
        return () => document.removeEventListener("keydown", onKey);
    }, [open, onClose]);

    if (!open) return null;
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={onClose}>
            <div
                className={`w-full rounded-xl bg-surface text-textDark p-4 shadow-2xl ${className || "max-w-5xl"}`}
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
                aria-labelledby="dialog-title"
            >
                {title ? (
                    <div className="mb-3 text-lg font-semibold" id="dialog-title">
                        {title}
                    </div>
                ) : null}
                <div className="mb-4">{children}</div>
                {footer ? <div className="mt-2 flex justify-end gap-2">{footer}</div> : null}
            </div>
        </div>
    );
}
