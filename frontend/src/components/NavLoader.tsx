"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import BrandLoader, { placeOf } from "@/components/BrandLoader";

const DELAY_MS = 300; // a page that is there sooner than this never shows the loader: fast switches stay instant
const MIN_SHOWN_MS = 250; // once it is up, it stays this long so it does not flash
const MAX_MS = 10000; // a navigation that never lands (cancelled, or the same page) stops showing it
const GROW_MS = 380; // a card opening into the page: how long it takes to fill the content area

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export type Area = { left: number; top: number };

/** Where the page content sits on screen: the loader covers only that, so the sidebar and top bar stay sharp. */
function contentArea(): Area {
  const main = document.getElementById("main");
  if (!main) return { left: 0, top: 0 };
  const r = main.getBoundingClientRect();
  return { left: Math.max(0, Math.round(r.left)), top: Math.max(0, Math.round(r.top)) };
}

/** A card marked data-grow swells from where it sits to fill the content area, in its own colour, then melts away. */
function grow(card: HTMLElement) {
  if (reduced()) return;
  const r = card.getBoundingClientRect();
  const a = contentArea();
  const cs = getComputedStyle(card);
  const panel = document.createElement("div");
  panel.className = "wfx-grow-panel";
  const tint = card.dataset.grow || null;
  Object.assign(panel.style, { background: tint ? `linear-gradient(180deg, color-mix(in srgb, ${tint} 22%, var(--surface)), var(--bg))` : "var(--surface)" });
  document.body.appendChild(panel);
  card.classList.add("is-opening");
  const from = { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, borderRadius: cs.borderRadius, opacity: 0.6 };
  const to = { left: `${a.left}px`, top: `${a.top}px`, width: `${window.innerWidth - a.left}px`, height: `${window.innerHeight - a.top}px`, borderRadius: "24px", opacity: 1 };
  panel.animate([from, to], { duration: GROW_MS, easing: "cubic-bezier(.7, 0, .2, 1)", fill: "forwards" }).onfinish = () => {
    panel.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 280, easing: "ease-out", fill: "forwards" }).onfinish = () => panel.remove();
    card.classList.remove("is-opening");
  };
}

/** The loader while you move between pages: only when the next page takes a moment, over the content area, gone the moment the page is there. */
export default function NavLoader() {
  const path = usePathname();
  const [area, setArea] = useState<Area | null>(null); // null: not showing
  const [to, setTo] = useState<string | null>(null);
  const first = useRef(true);
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null); // waiting to see if the page is slow
  const giveUp = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hiding = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shownAt = useRef(0);

  const clear = useCallback(() => { [pending, giveUp, hiding].forEach((t) => { if (t.current) clearTimeout(t.current); t.current = null; }); }, []);
  const hide = useCallback(() => { clear(); setArea(null); setTo(null); }, [clear]);

  useEffect(() => {
    const start = (href: string, from: Element | null) => {
      const url = new URL(href, window.location.href);
      if (url.origin !== window.location.origin || url.pathname === window.location.pathname || url.pathname.startsWith("/api/")) return;
      clear();
      setTo(placeOf(url.pathname));
      const card = from?.closest?.("[data-grow]") as HTMLElement | null;
      if (card) grow(card);
      pending.current = setTimeout(() => { pending.current = null; shownAt.current = Date.now(); setArea(contentArea()); }, DELAY_MS);
      giveUp.current = setTimeout(hide, MAX_MS);
    };
    // a click on a link to another page of the app
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      start(a.href, e.target as Element);
    };
    // a clickable table row (or anything else) announcing where it goes
    const onNav = (e: Event) => { const d = (e as CustomEvent<{ href: string; from?: Element }>).detail; if (d?.href) start(d.href, d.from ?? null); };
    document.addEventListener("click", onClick, true); // capture: before the link itself handles the click
    window.addEventListener("wfx:navigate", onNav);
    return () => { document.removeEventListener("click", onClick, true); window.removeEventListener("wfx:navigate", onNav); clear(); };
  }, [clear, hide]);

  // the new page is there: if the loader never came up, nothing to do; if it did, let it go (after a short minimum, so it never flashes)
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (pending.current) { hide(); return; }
    const left = MIN_SHOWN_MS - (Date.now() - shownAt.current);
    if (hiding.current) clearTimeout(hiding.current);
    hiding.current = setTimeout(hide, Math.max(0, left));
  }, [path, hide]);

  return area ? <BrandLoader to={to} area={area} /> : null;
}
