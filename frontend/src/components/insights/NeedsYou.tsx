"use client";

import { AlertTriangle, CalendarClock, CheckCircle2, Flag, UserCheck } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { cn } from "@/lib/cn";
import type { Portfolio } from "./parts";

type Mine = { counts: Record<string, number> };
type Appr = { waiting_for_me: unknown[] };

/** The first line of Home: what needs this person today, each item one click from the list behind it. Quiet when there is nothing to do. */
export default function NeedsYou({ data, onProjects }: { data: Portfolio; onProjects: (light?: string) => void }) {
  const [mine, setMine] = useState<Mine | null>(null);
  const [appr, setAppr] = useState<number | null>(null);
  useEffect(() => {
    api<Mine>("/my/tasks").then(setMine).catch(() => setMine({ counts: {} }));
    api<Appr>("/my/approvals").then((r) => setAppr(r.waiting_for_me.length)).catch(() => setAppr(0));
  }, []);
  const soon = data.projects.filter((p) => p.milestones.next && p.milestones.next.days >= 0 && p.milestones.next.days <= 7).length;
  const items = [
    { n: mine?.counts.overdue, label: "of your tasks overdue", href: "/my-tasks?tab=project", icon: AlertTriangle, tone: "text-danger" },
    { n: mine?.counts.today, label: "due today", href: "/my-tasks?tab=project", icon: CalendarClock, tone: "text-warning" },
    { n: appr ?? undefined, label: appr === 1 ? "sign-off waiting for you" : "sign-offs waiting for you", href: "/my-tasks?tab=project", icon: UserCheck, tone: "text-info" },
    { n: data.totals.red, label: data.totals.red === 1 ? "project off track" : "projects off track", go: () => onProjects("red"), icon: Flag, tone: "text-danger" },
    { n: soon, label: soon === 1 ? "milestone in the next 7 days" : "milestones in the next 7 days", go: () => onProjects(), icon: CalendarClock, tone: "text-fg" },
  ];
  const loading = mine === null || appr === null;
  const any = items.some((x) => x.n);
  return (
    <section aria-label="Needs you" className="flex flex-wrap items-center gap-x-1 gap-y-2 rounded-card border border-line bg-surface px-4 py-3">
      <h2 className="mr-3 text-small font-semibold text-fg">Needs you</h2>
      {loading ? <span className="text-small text-fg-muted">Checking…</span>
        : !any ? <span className="inline-flex items-center gap-1.5 text-small text-fg-muted"><CheckCircle2 className="size-4 text-success" aria-hidden="true" />Nothing waiting on you. All clear.</span>
        : items.filter((x) => x.n).map((x) => {
          const inner = <><x.icon className={cn("size-4", x.tone)} aria-hidden="true" /><b className={cn("tabular font-semibold", x.tone)}>{x.n}</b>{x.label}</>;
          const cls = "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-small text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg";
          return "go" in x && x.go ? <button key={x.label} type="button" onClick={x.go} className={cls}>{inner}</button> : <Link key={x.label} href={(x as { href: string }).href} className={cls}>{inner}</Link>;
        })}
    </section>
  );
}
