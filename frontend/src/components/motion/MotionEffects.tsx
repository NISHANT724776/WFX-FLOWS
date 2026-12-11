"use client";

import { ArrowUpRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const INTERACTIVE = "a, button, input, select, textarea, label, summary, [role=button], [role=checkbox], [role=menuitem], [contenteditable=true]";

/**
 * Motion that works by marking elements, mounted once around every page:
 *  - .wfx-tilt        cards lean toward the mouse with a soft glare (mouse only)
 *  - tr[data-href]    the row lights up, an "Open" pill follows the cursor, and a click anywhere on the row opens it
 *  - .wfx-reveal      sections fade and rise as they scroll into view
 */
export default function MotionEffects() {
  const router = useRouter();
  const [pill, setPill] = useState<{ x: number; y: number; label: string } | null>(null);
  const pillRow = useRef<HTMLElement | null>(null);

  // cards that lean toward the mouse
  useEffect(() => {
    if (reduced() || window.matchMedia("(hover: none)").matches) return; // phones and tablets: no lean
    let cur: HTMLElement | null = null;
    const reset = (el: HTMLElement) => { el.style.removeProperty("--rx"); el.style.removeProperty("--ry"); el.classList.remove("is-tilting"); };
    const move = (e: MouseEvent) => {
      const el = (e.target as Element | null)?.closest?.(".wfx-tilt") as HTMLElement | null;
      if (cur && cur !== el) { reset(cur); cur = null; }
      if (!el) return;
      cur = el;
      const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      const k = Number(el.dataset.tilt ?? 5);
      el.style.setProperty("--rx", `${((0.5 - py) * k).toFixed(2)}deg`);
      el.style.setProperty("--ry", `${((px - 0.5) * k).toFixed(2)}deg`);
      el.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
      el.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
      el.classList.add("is-tilting");
    };
    const leave = () => { if (cur) { reset(cur); cur = null; } };
    document.addEventListener("mousemove", move, { passive: true });
    document.addEventListener("mouseleave", leave);
    window.addEventListener("blur", leave);
    return () => { document.removeEventListener("mousemove", move); document.removeEventListener("mouseleave", leave); window.removeEventListener("blur", leave); };
  }, []);

  // table rows that open something: the pill and the click
  useEffect(() => {
    const move = (e: MouseEvent) => {
      const row = (e.target as Element | null)?.closest?.("tr[data-href]") as HTMLElement | null;
      const overControl = !!(e.target as Element | null)?.closest?.(INTERACTIVE);
      if (!row || overControl) { if (pillRow.current) { pillRow.current = null; setPill(null); } return; }
      pillRow.current = row;
      setPill({ x: e.clientX, y: e.clientY, label: row.dataset.pill ?? "Open" });
    };
    const click = (e: MouseEvent) => {
      if (e.button !== 0 || e.defaultPrevented) return;
      const row = (e.target as Element | null)?.closest?.("tr[data-href]") as HTMLElement | null;
      if (!row || (e.target as Element).closest(INTERACTIVE) || window.getSelection()?.toString()) return;
      const href = row.dataset.href!;
      if (e.metaKey || e.ctrlKey) { window.open(href, "_blank"); return; }
      pillRow.current = null; setPill(null);
      window.dispatchEvent(new CustomEvent("wfx:navigate", { detail: { href } })); // the page-change loading screen
      router.push(href);
    };
    const hide = () => { pillRow.current = null; setPill(null); };
    document.addEventListener("mousemove", move, { passive: true });
    document.addEventListener("click", click);
    window.addEventListener("scroll", hide, { passive: true, capture: true });
    return () => { document.removeEventListener("mousemove", move); document.removeEventListener("click", click); window.removeEventListener("scroll", hide, { capture: true }); };
  }, [router]);

  // sections that rise into view
  useEffect(() => {
    if (reduced() || !("IntersectionObserver" in window)) { document.documentElement.classList.add("wfx-reveal-off"); return; }
    const io = new IntersectionObserver((entries) => entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("is-in"); io.unobserve(en.target); } }), { rootMargin: "0px 0px -6% 0px", threshold: 0.08 });
    const scan = (root: ParentNode) => root.querySelectorAll?.(".wfx-reveal:not(.is-in):not([data-reveal-seen])").forEach((el) => { el.setAttribute("data-reveal-seen", ""); io.observe(el); });
    scan(document);
    const mo = new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => { if (n instanceof Element) { if (n.matches(".wfx-reveal")) scan(n.parentNode ?? document); scan(n); } })));
    mo.observe(document.body, { childList: true, subtree: true });
    return () => { io.disconnect(); mo.disconnect(); };
  }, []);

  return pill ? (
    <div aria-hidden="true" className="wfx-row-pill" style={{ transform: `translate3d(${pill.x + 14}px, ${pill.y + 14}px, 0)` }}>
      {pill.label}<ArrowUpRight className="size-3.5" />
    </div>
  ) : null;
}
