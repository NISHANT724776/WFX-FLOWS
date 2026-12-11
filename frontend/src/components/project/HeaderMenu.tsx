"use client";

import { MoreHorizontal } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * The "More" menu of a page header: the actions people need now and then (import, versions, delete…), out of the way of the everyday ones.
 * The items are the existing action buttons. The panel is drawn on the page body (so no card below can cover it) and stays mounted while
 * closed, so a dialog an item opened keeps working.
 */
export default function HeaderMenu({ children, label = "More actions" }: { children: ReactNode; label?: string }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; right: number } | null>(null);
  const [host, setHost] = useState<HTMLElement | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => setHost(document.body), []);
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => { const r = btn.current?.getBoundingClientRect(); if (r) setPos({ top: r.bottom + 6, right: Math.max(8, window.innerWidth - r.right) }); };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => { window.removeEventListener("resize", place); window.removeEventListener("scroll", place, true); };
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { const t = e.target as Node; if (!panel.current?.contains(t) && !btn.current?.contains(t)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); btn.current?.focus(); } };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", esc); };
  }, [open]);
  return (
    <>
      <button ref={btn} type="button" aria-haspopup="menu" aria-expanded={open} aria-label={label} title={label} onClick={() => setOpen((o) => !o)}
        className="inline-flex h-10 items-center gap-1.5 rounded-btn border-[1.5px] border-line-strong bg-surface px-3 text-small font-medium text-fg transition-colors hover:bg-surface-2">
        <MoreHorizontal className="size-4" aria-hidden="true" /><span className="hidden sm:inline">More</span>
      </button>
      {host && createPortal(
        <div ref={panel} hidden={!open} role="menu" aria-label={label} style={pos ? { top: pos.top, right: pos.right } : undefined}
          onClickCapture={(e) => { if ((e.target as HTMLElement).closest("button")) setTimeout(() => setOpen(false), 0); }}
          className="fixed z-[var(--z-overlay)] flex min-w-64 flex-col gap-0.5 rounded-card border border-line bg-elevated p-1.5 shadow-raised
            [&_button]:h-9 [&_button]:w-full [&_button]:justify-start [&_button]:whitespace-nowrap [&_button]:rounded-ctl [&_button]:border-0 [&_button]:bg-transparent [&_button]:px-2.5 [&_button]:shadow-none [&_button:hover]:bg-surface-2">
          {children}
        </div>, host)}
    </>
  );
}
