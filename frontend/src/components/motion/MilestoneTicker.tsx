"use client";

import { CalendarClock, Flag, Rocket } from "lucide-react";
import Link from "next/link";
import type { Insight } from "@/components/insights/parts";
import { fmt } from "@/lib/plan";
import { month, days } from "@/lib/dates";

type Item = { key: string; href: string; kind: "milestone" | "golive"; title: string; code: string; project: string; date: string; days: number };

const when = (d: number) => (d < 0 ? `${days(-d)} late` : d === 0 ? "Today" : d === 1 ? "Tomorrow" : `In ${d} d`);
const tone = (d: number) => (d < 0 ? "late" : d <= 7 ? "soon" : "later");
const SCROLL_FROM = 4; // fewer than this: a still row (a scrolling strip of two things repeating looks broken)

/** Where a click goes: a milestone opens the project's detailed "Upcoming milestones" view narrowed to it; a go-live opens the project. */
function hrefOf(p: Insight, kind: Item["kind"]): string {
  const base = `/projects/${p.project.id}`;
  const m = p.milestones.next;
  if (kind === "milestone") return `${base}?tab=Dashboard&kind=upcoming_milestones${m?.title ? `&q=${encodeURIComponent(m.title)}` : ""}`; // the detailed list of the project's upcoming milestones, narrowed to this one, nearest date first
  return base;
}

/** The dashboard's "Coming up" strip: every project's next milestone and the go-lives ahead, nearest first. Hover pauses it; each item opens exactly what it names. */
export default function MilestoneTicker({ projects, horizon = 45 }: { projects: Insight[]; horizon?: number }) {
  const items: Item[] = [];
  const seen = new Set<string>();
  for (const p of projects) {
    const m = p.milestones.next;
    if (m && m.days <= horizon && m.days >= -30) {
      const key = `m-${p.project.id}-${m.id ?? m.title}`;
      if (!seen.has(key)) { seen.add(key); items.push({ key, href: hrefOf(p, "milestone"), kind: "milestone", title: m.title, code: p.project.code, project: p.project.name, date: m.date, days: m.days }); }
    }
    const g = p.project.days_to_go_live;
    if (p.project.go_live && g !== null && g >= 0 && g <= horizon) items.push({ key: `g-${p.project.id}`, href: hrefOf(p, "golive"), kind: "golive", title: "Go-live", code: p.project.code, project: p.project.name, date: p.project.go_live, days: g });
  }
  if (items.length === 0) return null;
  items.sort((a, b) => a.days - b.days);
  const late = items.filter((x) => x.days < 0).length;
  const moving = items.length >= SCROLL_FROM;

  const row = (dup: boolean) => (
    <ul className="wfx-ticker-row" aria-hidden={dup || undefined}>
      {items.map((x) => {
        return (
          <li key={x.key}>
            <Link href={x.href} tabIndex={dup ? -1 : undefined} className={`wfx-ticker-item ${tone(x.days)}`}
              title={`${x.kind === "golive" ? "Go-live" : "Milestone"} · ${x.code} ${x.project}: ${x.title}, ${fmt(x.date)}. ${x.kind === "golive" ? "Opens the project." : "Opens the milestone."}`}>
              <span className="wfx-ticker-date" aria-hidden="true"><b>{Number(x.date.slice(8, 10))}</b><small>{month(x.date)}</small></span>
              <span className="wfx-ticker-text">
                <span className="wfx-ticker-kind">{x.kind === "golive" ? <Rocket className="size-3" aria-hidden="true" /> : <Flag className="size-3" aria-hidden="true" />}{x.kind === "golive" ? "Go-live" : "Milestone"} · {x.code}</span>
                <span className="wfx-ticker-title">{x.title}</span>
              </span>
              <span className="wfx-ticker-when">{when(x.days)}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
  return (
    <section aria-label="Coming up" className="wfx-ticker wfx-reveal">
      <span className="wfx-ticker-label"><CalendarClock className="size-4" aria-hidden="true" /><span>Coming up<small>next {horizon} days</small></span>{late > 0 && <span className="wfx-ticker-late">{late} late</span>}</span>
      <div className={`wfx-ticker-track ${moving ? "" : "still"}`}>
        <div className="wfx-ticker-belt" style={moving ? { animationDuration: `${Math.max(30, items.length * 6)}s` } : { animation: "none" }}>{row(false)}{moving && row(true)}</div>
      </div>
    </section>
  );
}
