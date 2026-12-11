"use client";

import { AlertTriangle, ArrowLeft, CalendarClock, CheckCircle2, FileSpreadsheet, FileText, Flag, Presentation, Printer, Timer } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import type { Insight } from "@/components/insights/parts";
import { CountUp } from "@/components/ui";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { api, downloadFile, qs } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/cn";
import { fmt } from "@/lib/plan";
import { month } from "@/lib/dates";
import { HEALTH_COLOR, HEALTH_LABEL, HEALTH_SOFT, STATE } from "@/lib/status-colors";

type Task = { id: string; title: string; phase: string | null; finish: string | null; days_late: number; who: string | null; kind?: "finish" | "start" };
type Sum = {
  as_of: string; health: "green" | "amber" | "red"; health_reasons: string[]; progress: number; go_live: string | null;
  counts: { total: number; done: number; in_progress: number; not_started: number; late: number; due_soon: number };
  late: Task[]; due_soon: Task[]; milestones: { id: string; name: string; total: number; done: number; late: number; finish: string | null; pct: number }[];
  register: Record<string, number>;
};
type Proj = { id: string; code: string; name: string; status: string; customer_name?: string | null; start_date: string | null; target_go_live?: string | null; owner_name?: string | null; manager_name?: string | null };
const HEALTH = Object.fromEntries((["green", "amber", "red"] as const).map((k) => [k, { label: HEALTH_LABEL[k], color: HEALTH_COLOR[k], soft: HEALTH_SOFT[k] }])) as Record<"green" | "amber" | "red", { label: string; color: string; soft: string }>;
const today = () => new Date().toISOString().slice(0, 10);
const days = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** A progress ring: the share of tasks done, in the project's health colour. */
function Ring({ pct, color }: { pct: number; color: string }) {
  const r = 34, c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 84 84" className="size-24 shrink-0" role="img" aria-label={`${pct}% of tasks done`}>
      <circle cx="42" cy="42" r={r} fill="none" stroke="currentColor" strokeWidth="8" className="text-surface-3" />
      <circle cx="42" cy="42" r={r} fill="none" stroke={color} strokeWidth="8" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(100, pct) / 100)} transform="rotate(-90 42 42)" className="transition-[stroke-dashoffset] duration-1000 ease-out" />
      <text x="42" y="40" textAnchor="middle" className="fill-fg text-[17px] font-semibold">{pct}%</text>
      <text x="42" y="55" textAnchor="middle" className="fill-fg-muted text-[8px]">done</text>
    </svg>
  );
}

/** The project on one timeline: a month axis, each phase as a bar in its state colour filled to its % done, milestones as diamonds, and today as a red line. */
function Gantt({ t, asOf }: { t: Insight["timeline"]; asOf: string }) {
  const rows = t.phases;
  const starts = [...rows.map((r) => r.start), t.start].filter(Boolean) as string[];
  const ends = [...rows.map((r) => r.end), t.end, ...t.stars.map((s) => s.date)].filter(Boolean) as string[];
  if (!starts.length || !ends.length) return <p className="rounded-ctl bg-surface-2 px-3 py-3 text-small text-fg-muted">No dated phases yet, so there is no timeline.</p>;
  const lo0 = new Date(Math.min(...starts.map(Date.parse), Date.parse(asOf))), hi0 = new Date(Math.max(...ends.map(Date.parse), Date.parse(asOf)));
  const lo = new Date(Date.UTC(lo0.getUTCFullYear(), lo0.getUTCMonth(), 1)), hi = new Date(Date.UTC(hi0.getUTCFullYear(), hi0.getUTCMonth() + 1, 1));
  const span = hi.getTime() - lo.getTime();
  const x = (d: string) => Math.max(0, Math.min(100, ((Date.parse(d) - lo.getTime()) / span) * 100));
  const months: { at: number; w: number; label: string; year: boolean }[] = [];
  for (let m = new Date(lo); m < hi; m = new Date(Date.UTC(m.getUTCFullYear(), m.getUTCMonth() + 1, 1))) {
    const next = new Date(Date.UTC(m.getUTCFullYear(), m.getUTCMonth() + 1, 1));
    months.push({ at: ((m.getTime() - lo.getTime()) / span) * 100, w: ((next.getTime() - m.getTime()) / span) * 100, label: month(m), year: m.getUTCMonth() === 0 || months.length === 0 ? true : false });
  }
  const now = x(asOf);
  const many = months.length > 14;
  return (
    <div className="overflow-x-auto">
      <div className="min-w-[44rem]">
        {/* axis */}
        <div className="grid grid-cols-[13rem_1fr] text-[10.5px] text-fg-muted">
          <div />
          <div className="relative h-8 border-b border-line">
            {months.map((m, i) => (
              <div key={i} className="absolute inset-y-0 border-l border-line/70 pl-1" style={{ left: `${m.at}%`, width: `${m.w}%` }}>
                {m.year && <div className="font-semibold text-fg">{lo.getUTCFullYear() + Math.floor((lo.getUTCMonth() + i) / 12)}</div>}
                {(!many || i % 2 === 0) && <div className={m.year ? "" : "pt-[15px]"}>{m.label}</div>}
              </div>
            ))}
          </div>
        </div>
        {/* phases */}
        <div className="relative">
          <div className="pointer-events-none absolute inset-y-0 left-[13rem] right-0">
            {months.map((m, i) => <span key={i} className="absolute inset-y-0 border-l border-line/40" style={{ left: `${m.at}%` }} />)}
            <span className="absolute inset-y-0 z-[2] w-0.5 bg-danger" style={{ left: `${now}%` }} title={`Today, ${fmt(asOf)}`}><span className="absolute -top-0.5 left-1 whitespace-nowrap rounded bg-danger px-1 text-[9px] font-bold uppercase text-white">Today</span></span>
          </div>
          {rows.map((r, i) => {
            const s = STATE[r.state] ?? STATE.upcoming;
            const left = x(r.start), w = Math.max(0.8, x(r.end) - left);
            return (
              <div key={i} className="grid grid-cols-[13rem_1fr] items-center border-b border-line/50 py-1.5 last:border-0">
                <div className="truncate pr-3 text-small text-fg" title={r.label}>{r.label}</div>
                <div className="relative h-6">
                  <div className="wfx-gantt-bar absolute top-1 h-4 overflow-hidden rounded-[5px]" style={{ left: `${left}%`, width: `${w}%`, background: `color-mix(in srgb, ${s.c} 22%, transparent)`, boxShadow: `inset 0 0 0 1px ${s.c}`, animationDelay: `${i * 60}ms` }}
                    title={`${r.label}: ${s.l}, ${r.pct}% done · ${fmt(r.start)} → ${fmt(r.end)}`}>
                    <div className="h-full" style={{ width: `${Math.min(100, r.pct)}%`, background: s.c }} />
                  </div>
                  {w > 9 && <span className="pointer-events-none absolute top-1 h-4 px-1.5 text-[10px] font-semibold leading-4 text-fg" style={{ left: `calc(${left + w}% + 4px)` }}>{r.pct}%</span>}
                </div>
              </div>
            );
          })}
          {t.stars.length > 0 && (
            <div className="grid grid-cols-[13rem_1fr] items-center py-1.5">
              <div className="flex items-center gap-1.5 text-small font-medium text-fg"><Flag className="size-3.5 text-[var(--accent)]" aria-hidden />Milestones</div>
              <div className="relative h-6">{t.stars.map((m, i) => <span key={i} className="absolute top-1.5 size-3 rotate-45 rounded-[2px] border border-surface bg-[var(--accent)] shadow-sm" style={{ left: `calc(${x(m.date)}% - 6px)` }} title={`${m.title} · ${fmt(m.date)}`} />)}</div>
            </div>
          )}
        </div>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-fg-muted">
          {Object.values(STATE).map((s) => <span key={s.l} className="inline-flex items-center gap-1.5"><span className="h-2.5 w-4 rounded-sm" style={{ background: s.c }} />{s.l}</span>)}
          <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rotate-45 bg-[var(--accent)]" />Milestone</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-3 w-0.5 bg-danger" />Today</span>
          <span>The solid part of a bar is the share done.</span>
        </div>
      </div>
    </div>
  );
}

function Section({ title, icon, children, aside, className }: { title: string; icon: React.ReactNode; children: React.ReactNode; aside?: React.ReactNode; className?: string }) {
  return (
    <section className={cn("wfx-reveal break-inside-avoid rounded-card border-[1.5px] border-card-edge bg-surface p-5 shadow-card print:shadow-none", className)}>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2"><h2 className="flex items-center gap-2 text-h4 font-semibold text-fg">{icon}{title}</h2>{aside && <span className="text-small text-fg-muted">{aside}</span>}</div>
      {children}
    </section>
  );
}

/** A project status report that reads like a board pack: headline, numbers, timeline, milestones, what is late and what is next. Print it, or download it as PDF, PowerPoint or Excel. */
export default function StatusReport() {
  const { id } = useParams<{ id: string }>();
  const { can } = useAuth();
  const toast = useToast();
  const [s, setS] = useState<Sum | null>(null);
  const [p, setP] = useState<Proj | null>(null);
  const [ins, setIns] = useState<Insight | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  useEffect(() => {
    Promise.all([api<Sum>(`/projects/${id}/summary`), api<Proj>(`/projects/${id}`), api<Insight>(`/insights/projects/${id}`).catch(() => null)])
      .then(([a, b, c]) => { setS(a); setP(b); setIns(c); }).catch((e) => setErr(e instanceof Error ? e.message : "Could not load the report"));
  }, [id]);
  if (err) return <ErrorState description={err} />;
  if (!s || !p) return <div className="mx-auto max-w-6xl space-y-4"><Skeleton className="h-40 w-full" /><Skeleton className="h-28 w-full" /><Skeleton className="h-80 w-full" /></div>;

  const h = HEALTH[s.health];
  const risks = Object.values(s.register).reduce((a, b) => a + b, 0);
  const goLive = s.go_live ?? p.target_go_live ?? null;
  const toGo = goLive ? days(s.as_of, goLive) : null;
  const c = s.counts;
  const dl = async (key: string, path: string, name: string) => {
    setBusy(key);
    try { await downloadFile(path, name); toast.success(`${name} downloaded`); } catch (e) { toast.error(e instanceof Error ? e.message : "Export failed"); } finally { setBusy(null); }
  };
  const base = `/projects/${id}/exports`;
  const canExport = can("dashboards:export");
  const btn = "inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 text-small font-medium text-fg transition-colors hover:border-brand hover:bg-brand-soft disabled:opacity-50";

  return (
    <div className="mx-auto max-w-6xl space-y-5 print:max-w-none print:space-y-3">
      {/* toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={`/reports?view=project&project=${id}`} className="inline-flex items-center gap-1.5 text-small font-medium text-primary hover:underline"><ArrowLeft className="size-4" aria-hidden />All reports for {p.code}</Link>
        <div className="flex flex-wrap gap-2">
          {canExport && <>
            <button type="button" className={btn} disabled={busy !== null} onClick={() => void dl("pdf", `${base}/overall${qs({ format: "pdf", as_of: today() })}`, `${p.code}-status-${today()}.pdf`)}><FileText className="size-4" aria-hidden />{busy === "pdf" ? "Preparing…" : "PDF"}</button>
            <button type="button" className={btn} disabled={busy !== null} onClick={() => void dl("pptx", `${base}/overall${qs({ format: "pptx", as_of: today() })}`, `${p.code}-status-${today()}.pptx`)}><Presentation className="size-4" aria-hidden />{busy === "pptx" ? "Preparing…" : "PowerPoint"}</button>
            <button type="button" className={btn} disabled={busy !== null} onClick={() => void dl("xlsx", `${base}/overall${qs({ format: "xlsx", as_of: today() })}`, `${p.code}-status-${today()}.xlsx`)}><FileSpreadsheet className="size-4" aria-hidden />{busy === "xlsx" ? "Preparing…" : "Excel"}</button>
          </>}
          <button type="button" onClick={() => window.print()} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-brand px-4 text-small font-medium text-brand-on hover:opacity-90"><Printer className="size-4" aria-hidden />Print</button>
        </div>
      </div>

      {/* cover */}
      <header className="wfx-enter relative overflow-hidden rounded-card p-6 text-white shadow-raised print:rounded-none" style={{ background: "linear-gradient(120deg, #0b1f4b 0%, #16336f 55%, #0f6f7a 100%)" }}>
        <div aria-hidden className="pointer-events-none absolute -right-16 -top-20 size-72 rounded-full opacity-25 blur-2xl" style={{ background: h.color }} />
        <div className="relative flex flex-wrap items-start justify-between gap-6">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[.14em] text-white/70">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/wfx-flow-mark.png" alt="" className="h-4 w-auto" />Project status report · as of {fmt(s.as_of)}
            </div>
            <h1 className="mt-2 text-[28px] font-semibold leading-tight">{p.name}</h1>
            <div className="mt-1 text-white/80">{p.code}{p.customer_name ? ` · ${p.customer_name}` : ""} · {cap(p.status.toLowerCase().replace("_", " "))}{p.start_date ? ` · Started ${fmt(p.start_date)}` : ""}</div>
          </div>
          <div className="flex items-center gap-4 rounded-2xl bg-white/10 px-5 py-3 backdrop-blur">
            <div className="text-right"><div className="text-[11px] uppercase tracking-wider text-white/70">Health</div><div className="text-2xl font-bold" style={{ color: s.health === "green" ? "#4ade80" : s.health === "amber" ? "#fbbf24" : "#f87171" }}>{h.label}</div></div>
            <div className="h-10 w-px bg-white/25" />
            <div className="text-right"><div className="text-[11px] uppercase tracking-wider text-white/70">Go-live</div><div className="text-lg font-semibold">{goLive ? fmt(goLive) : "Not set"}</div>{toGo !== null && <div className="text-[11px] text-white/70">{toGo >= 0 ? `${toGo} days to go` : `${-toGo} days past`}</div>}</div>
          </div>
        </div>
      </header>

      {/* numbers */}
      <section className="wfx-reveal grid gap-4 rounded-card border-[1.5px] border-card-edge bg-surface p-5 shadow-card sm:grid-cols-[auto_1fr] print:shadow-none">
        <div className="flex items-center gap-4"><Ring pct={s.progress} color={h.color} /><div className="text-small text-fg-muted"><b className="block text-h4 text-fg">{c.done} of {c.total}</b>tasks done</div></div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {([["In progress", c.in_progress, STATE.in_progress.c], ["Not started", c.not_started, "#64748b"], ["Late plan tasks", c.late, c.late ? STATE.overdue.c : undefined], ["Due in 14 days", c.due_soon, c.due_soon ? HEALTH_COLOR.amber : undefined], ["Open risks & issues", risks, risks ? HEALTH_COLOR.amber : undefined]] as [string, number, string | undefined][]).map(([l, n, col]) => (
            <div key={l} className="rounded-xl bg-surface-2 px-3 py-2.5"><div className="text-2xl font-semibold tabular-nums" style={{ color: col }}><CountUp value={n} /></div><div className="text-caption text-fg-muted">{l}</div></div>
          ))}
          <div className="col-span-2 sm:col-span-5">
            <div className="flex h-2.5 overflow-hidden rounded-full bg-surface-3" role="img" aria-label={`${c.done} done, ${c.in_progress} in progress, ${c.not_started} not started`}>
              {c.total > 0 && <><span style={{ width: `${(c.done / c.total) * 100}%`, background: STATE.done.c }} /><span style={{ width: `${(c.in_progress / c.total) * 100}%`, background: STATE.in_progress.c }} /><span style={{ width: `${(c.not_started / c.total) * 100}%`, background: STATE.upcoming.c }} /></>}
            </div>
            <div className="mt-1 flex gap-4 text-[11px] text-fg-muted"><span><span className="mr-1 inline-block size-2 rounded-full bg-[var(--health-green)]" />Done</span><span><span className="mr-1 inline-block size-2 rounded-full bg-[#2f5a7a]" />In progress</span><span><span className="mr-1 inline-block size-2 rounded-full bg-[#94a3b8]" />Not started</span></div>
          </div>
        </div>
      </section>

      {/* summary */}
      <Section title="In short" icon={<CheckCircle2 className="size-5" style={{ color: h.color }} aria-hidden />}>
        <ul className="space-y-1.5 text-body text-fg">
          {s.health_reasons.map((r, i) => <li key={i} className="flex gap-2"><span className="mt-2 size-1.5 shrink-0 rounded-full" style={{ background: h.color }} />{cap(r.replace(/\.$/, ""))}.</li>)}
          <li className="flex gap-2"><span className="mt-2 size-1.5 shrink-0 rounded-full bg-fg-subtle" />{c.done} of {c.total} tasks are done{c.in_progress ? `, ${c.in_progress} in progress` : ""}{c.not_started ? `, ${c.not_started} not started` : ""}.</li>
          {ins?.milestones.next && <li className="flex gap-2"><span className="mt-2 size-1.5 shrink-0 rounded-full bg-[var(--accent)]" />Next milestone: <b>{ins.milestones.next.title}</b> on {fmt(ins.milestones.next.date)} ({ins.milestones.next.days < 0 ? `${-ins.milestones.next.days} days late` : ins.milestones.next.days === 0 ? "today" : `in ${ins.milestones.next.days} days`}).</li>}
        </ul>
      </Section>

      {/* timeline */}
      <Section title="Timeline" icon={<CalendarClock className="size-5 text-primary" aria-hidden />} aside={ins ? `${fmt(ins.timeline.start)} → ${fmt(ins.timeline.end)}` : undefined}>
        {ins ? <Gantt t={ins.timeline} asOf={s.as_of} /> : <p className="text-small text-fg-muted">The timeline could not be loaded.</p>}
      </Section>

      {/* milestones */}
      <Section title="Milestones" icon={<Flag className="size-5 text-[var(--accent)]" aria-hidden />} aside={`${s.milestones.filter((m) => m.total && m.done === m.total).length} of ${s.milestones.length} complete`}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[36rem] text-left text-small">
            <thead><tr className="border-b border-line text-caption uppercase tracking-wide text-fg-muted"><th className="py-2 pr-3 font-semibold">Milestone</th><th className="w-[40%] py-2 pr-3 font-semibold">Progress</th><th className="py-2 pr-3 font-semibold">Ends</th><th className="py-2 text-right font-semibold">Late</th></tr></thead>
            <tbody className="divide-y divide-line">
              {s.milestones.map((m) => {
                const st = m.total && m.done === m.total ? "done" : m.late ? "overdue" : m.done ? "in_progress" : "upcoming";
                return (
                  <tr key={m.id} className="break-inside-avoid">
                    <td className="py-2.5 pr-3"><span className="flex items-center gap-2"><span className="size-2.5 rotate-45 rounded-[2px]" style={{ background: STATE[st].c }} /><span className="font-medium text-fg">{m.name}</span></span></td>
                    <td className="py-2.5 pr-3"><div className="flex items-center gap-2"><div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-3"><div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${m.pct}%`, background: STATE[st].c }} /></div><span className="w-24 shrink-0 text-right tabular-nums text-fg-muted">{m.done}/{m.total} · {m.pct}%</span></div></td>
                    <td className="py-2.5 pr-3 whitespace-nowrap">{m.finish ? fmt(m.finish) : "—"}</td>
                    <td className="py-2.5 text-right">{m.late ? <span className="rounded-full bg-danger-soft px-2 py-0.5 text-caption font-semibold text-danger">{m.late} late</span> : <span className="text-fg-subtle">—</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Section>

      {/* late and next */}
      <div className="grid gap-5 lg:grid-cols-2 print:grid-cols-2">
        <Section title="Needs attention" icon={<AlertTriangle className="size-5 text-danger" aria-hidden />} aside={`${s.late.length} late`}>
          {s.late.length === 0 ? <p className="rounded-ctl bg-success-soft px-3 py-2 text-small text-success">Nothing is late.</p> : (
            <ul className="space-y-2">{s.late.slice(0, 10).map((t) => (
              <li key={t.id} className="flex items-start gap-3 rounded-xl border border-line px-3 py-2">
                <span className="mt-0.5 shrink-0 rounded-md bg-danger-soft px-2 py-1 text-center text-caption font-bold leading-tight text-danger tabular-nums">{t.days_late}<span className="block text-[9px] font-semibold">days</span></span>
                <span className="min-w-0"><span className="block font-medium text-fg">{t.title}</span><span className="block text-caption text-fg-muted">{[t.phase, t.who ?? "nobody responsible", t.kind === "start" ? "start is late" : t.finish ? `was due ${fmt(t.finish)}` : null].filter(Boolean).join(" · ")}</span></span>
              </li>
            ))}{s.late.length > 10 && <li className="text-caption text-fg-muted">and {s.late.length - 10} more in the Excel and PDF.</li>}</ul>
          )}
        </Section>
        <Section title="Coming up · next 14 days" icon={<Timer className="size-5 text-primary" aria-hidden />} aside={`${s.due_soon.length} due`}>
          {s.due_soon.length === 0 ? <p className="rounded-ctl bg-surface-2 px-3 py-2 text-small text-fg-muted">Nothing is due in the next two weeks.</p> : (
            <ol className="relative space-y-2 border-l-2 border-line pl-4">{s.due_soon.slice(0, 10).map((t) => (
              <li key={t.id} className="relative">
                <span className="absolute -left-[21px] top-1.5 size-2.5 rounded-full border-2 border-surface bg-primary" />
                <span className="text-caption font-semibold text-primary">{t.finish ? fmt(t.finish) : "—"}</span>
                <span className="block font-medium text-fg">{t.title}</span>
                <span className="block text-caption text-fg-muted">{[t.phase, t.who].filter(Boolean).join(" · ") || "—"}</span>
              </li>
            ))}</ol>
          )}
        </Section>
      </div>

      <footer className="flex flex-wrap justify-between gap-2 border-t border-line pt-3 text-caption text-fg-subtle">
        <span>WFX Flow · {p.code} status report · built from the project plan as of {fmt(s.as_of)}</span>
        <span>Health rule: late share of open items · green ≤ 10%, amber ≤ 25%, red above</span>
      </footer>
    </div>
  );
}
