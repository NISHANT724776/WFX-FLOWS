"use client";

import { AlertTriangle, BarChart3, ClipboardList, Download, FileSpreadsheet, FileText, GanttChartSquare, LayoutDashboard, ListChecks, Presentation, Printer, Search, Timer } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { CountUp } from "@/components/ui";
import { Badge } from "@/components/ui/display";
import { Button } from "@/components/ui/button";
import { FormField, Input } from "@/components/ui/form";
import { PageContainer } from "@/components/ui/page-container";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { api, downloadFile, qs as toQs } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/cn";
import { fmt } from "@/lib/plan";
import { monthYear } from "@/lib/dates";

type Health = "green" | "amber" | "red";
type Row = { id: string; code: string; name: string; customer: string | null; status: string; owner: string | null; go_live: string | null; health: Health; progress: number; total: number; done: number; late: number; due_soon: number; open_risks: number; reasons: string[] };
type Res = { as_of: string; items: Row[]; totals: { projects: number; red: number; amber: number; green: number; late_tasks: number } };
const H: Record<Health, { label: string; chip: string; bar: string }> = {
  green: { label: "On track", chip: "bg-success-soft text-success", bar: "bg-success" },
  amber: { label: "At risk", chip: "bg-warning-soft text-warning", bar: "bg-warning" },
  red: { label: "Off track", chip: "bg-danger-soft text-danger", bar: "bg-danger" },
};
const STATUSES = ["ACTIVE", "DRAFT", "ON_HOLD", "CLOSED"];
const statusLabel = (s: string) => s.replace("_", " ").toLowerCase().replace(/^./, (c) => c.toUpperCase());
const today = () => new Date().toISOString().slice(0, 10);

type View = "portfolio" | "project" | "effort";
const VIEWS: { key: View; label: string; hint: string; icon: React.ReactNode }[] = [
  { key: "portfolio", label: "All projects", hint: "Health, progress and delays across the portfolio", icon: <BarChart3 className="size-4" aria-hidden /> },
  { key: "project", label: "One project", hint: "Status report, plan, Gantt and every management report", icon: <FileText className="size-4" aria-hidden /> },
  { key: "effort", label: "Effort", hint: "Time logged by project, person and month", icon: <Timer className="size-4" aria-hidden /> },
];

/* ------------------------------------------------------------------ helpers */
function useDownload() {
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const run = useCallback(async (id: string, path: string, name: string) => {
    setBusy(id);
    try { await downloadFile(path, name); toast.success(`${name} downloaded`); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Export failed"); }
    finally { setBusy(null); }
  }, [toast]);
  return { busy, run };
}

function Stat({ label, value, sub, tone }: { label: string; value: number; sub?: string; tone?: string }) {
  return (
    <div className="wfx-tile flex flex-col justify-between p-4">
      <span className="text-xs font-medium text-fg-muted">{label}</span>
      <span className={cn("mt-1 text-3xl font-semibold leading-none tabular-nums", tone)}><CountUp value={value} /></span>
      {sub && <span className="mt-1 text-[11px] text-fg-subtle">{sub}</span>}
    </div>
  );
}

/* ------------------------------------------------------------------ all projects */
function Portfolio({ res, onOpenProject }: { res: Res; onOpenProject: (id: string) => void }) {
  const [health, setHealth] = useState<Health | "">("");
  const [status, setStatus] = useState("");
  const [customer, setCustomer] = useState("");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<{ k: "name" | "progress" | "late" | "go_live" | "health"; dir: 1 | -1 }>({ k: "health", dir: 1 });
  const { busy, run } = useDownload();
  const customers = useMemo(() => [...new Set(res.items.map((r) => r.customer).filter(Boolean) as string[])].sort(), [res]);
  const rank: Record<Health, number> = { red: 0, amber: 1, green: 2 };
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    const out = res.items.filter((r) => (!health || r.health === health) && (!status || r.status === status) && (!customer || r.customer === customer) && (!t || `${r.code} ${r.name} ${r.customer ?? ""} ${r.owner ?? ""}`.toLowerCase().includes(t)));
    const val = (r: Row) => sort.k === "name" ? r.name.toLowerCase() : sort.k === "progress" ? r.progress : sort.k === "late" ? r.late : sort.k === "go_live" ? (r.go_live ?? "9999") : rank[r.health] * 1000 - r.late;
    return out.sort((a, b) => (val(a) < val(b) ? -1 : val(a) > val(b) ? 1 : 0) * sort.dir);
  }, [res, health, status, customer, q, sort]); // eslint-disable-line react-hooks/exhaustive-deps
  const n = res.totals.projects || 1;
  const th = (k: typeof sort.k, label: string, right = false) => (
    <th className={cn("p-3 font-medium", right && "text-right")} aria-sort={sort.k === k ? (sort.dir === 1 ? "ascending" : "descending") : undefined}>
      <button type="button" className="inline-flex items-center gap-1 hover:text-fg" onClick={() => setSort((s) => ({ k, dir: s.k === k ? (-s.dir as 1 | -1) : 1 }))}>{label}{sort.k === k && <span aria-hidden>{sort.dir === 1 ? "↑" : "↓"}</span>}</button>
    </th>
  );
  const exportQs = toQs({ health: health || undefined, status: status || undefined });

  return (
    <div className="space-y-5">
      {/* health split */}
      <section className="wfx-reveal rounded-card border-[1.5px] border-card-edge bg-surface p-4 shadow-card">
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-h4 font-semibold text-fg">Portfolio health</h2>
          <span className="text-small text-fg-muted">As of {fmt(res.as_of)} · click a colour to filter</span>
        </div>
        <div className="flex h-3 overflow-hidden rounded-full bg-surface-2" role="img" aria-label={`${res.totals.green} on track, ${res.totals.amber} at risk, ${res.totals.red} late`}>
          {(["red", "amber", "green"] as Health[]).map((h) => res.totals[h] > 0 && <span key={h} className={cn("h-full transition-[width] duration-700 first:rounded-l-full last:rounded-r-full", H[h].bar)} style={{ width: `${(res.totals[h] / n) * 100}%` }} />)}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {(["red", "amber", "green"] as Health[]).map((h) => (
            <button key={h} type="button" aria-pressed={health === h} onClick={() => setHealth(health === h ? "" : h)}
              className={cn("inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-small transition-colors", health === h ? "border-brand bg-brand-soft font-medium text-brand-fg" : "border-line text-fg-muted hover:text-fg")}>
              <span className={cn("size-2.5 rounded-full", H[h].bar)} />{H[h].label}<b className="tabular-nums text-fg">{res.totals[h]}</b>
              <span className="text-fg-subtle">{Math.round((res.totals[h] / n) * 100)}%</span>
            </button>
          ))}
        </div>
      </section>

      {/* filters + exports, one row */}
      <div className="flex flex-wrap items-end gap-3">
        <label className="relative min-w-56 flex-1"><span className="sr-only">Search projects</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-fg-subtle" aria-hidden />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search code, name, customer or owner" className="h-10 w-full rounded-ctl border-[1.5px] border-line-strong bg-surface pl-9 pr-3 text-body outline-none focus:border-brand" />
        </label>
        <select aria-label="Customer" value={customer} onChange={(e) => setCustomer(e.target.value)} className="h-10 rounded-ctl border-[1.5px] border-line-strong bg-surface px-3 text-body"><option value="">All customers</option>{customers.map((c) => <option key={c}>{c}</option>)}</select>
        <select aria-label="Project status" value={status} onChange={(e) => setStatus(e.target.value)} className="h-10 rounded-ctl border-[1.5px] border-line-strong bg-surface px-3 text-body"><option value="">Any status</option>{STATUSES.map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}</select>
        <div className="ml-auto flex gap-2">
          <Button variant="secondary" disabled={busy !== null} onClick={() => void run("pf", `/reports/portfolio.xlsx${exportQs}`, `portfolio-${today()}.xlsx`)}><FileSpreadsheet className="size-4" aria-hidden />{busy === "pf" ? "Preparing…" : "Excel"}</Button>
          <Button variant="secondary" onClick={() => window.print()}><Printer className="size-4" aria-hidden />Print</Button>
        </div>
      </div>

      {rows.length === 0 ? <EmptyState title="No projects match" description="Clear a filter or the search to see more." /> : (
        <div className="wfx-reveal overflow-x-auto rounded-card border-[1.5px] border-card-edge bg-surface shadow-card">
          <table className="w-full min-w-[60rem] text-left">
            <caption className="sr-only">Every project with its health, progress and delays</caption>
            <thead><tr className="border-b border-line text-small text-fg-muted">{th("name", "Project")}{th("health", "Health")}{th("progress", "Progress")}{th("late", "Late plan tasks", true)}<th className="p-3 text-right font-medium">Due in 14 d</th><th className="p-3 text-right font-medium">Open risks</th>{th("go_live", "Go-live")}<th className="p-3"><span className="sr-only">Reports</span></th></tr></thead>
            <tbody className="divide-y divide-line">
              {rows.map((r) => (
                <tr key={r.id} data-href={`/reports/${r.id}`} data-pill={`Status report · ${r.code}`} className="wfx-row align-top">
                  <td className="p-3"><div className="font-medium text-fg">{r.name}</div><div className="text-small text-fg-muted">{r.code} · {r.customer ?? "No customer"} · {r.owner ?? "no owner"}</div></td>
                  <td className="p-3"><span className={cn("inline-block rounded-full px-2.5 py-0.5 text-small font-medium", H[r.health].chip)}>{H[r.health].label}</span>{r.reasons[0] && <div className="mt-1 max-w-56 text-caption text-fg-subtle">{r.reasons[0]}</div>}</td>
                  <td className="p-3"><div className="flex items-center gap-2"><div className="h-2 w-24 overflow-hidden rounded-full bg-surface-3"><div className={cn("h-full rounded-full", H[r.health].bar)} style={{ width: `${r.progress}%` }} /></div><span className="text-small tabular-nums">{r.progress}%</span></div><div className="text-caption text-fg-subtle">{r.done} of {r.total} tasks</div></td>
                  <td className={cn("p-3 text-right tabular-nums", r.late > 0 && "font-semibold text-danger")}>{r.late}</td>
                  <td className="p-3 text-right tabular-nums">{r.due_soon}</td>
                  <td className="p-3 text-right tabular-nums">{r.open_risks}</td>
                  <td className="p-3 text-small whitespace-nowrap">{r.go_live ? fmt(r.go_live) : <Badge tone="neutral">not set</Badge>}</td>
                  <td className="p-3 text-right"><button type="button" onClick={() => onOpenProject(r.id)} className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-3 py-1.5 text-small font-medium whitespace-nowrap hover:bg-surface-3"><ListChecks className="size-3.5" aria-hidden />All reports</button></td>
                </tr>
              ))}
            </tbody>
            <tfoot><tr className="border-t-2 border-line text-small font-semibold text-fg"><td className="p-3" colSpan={3}>{rows.length} project{rows.length === 1 ? "" : "s"} shown</td><td className="p-3 text-right tabular-nums">{rows.reduce((s, r) => s + r.late, 0)}</td><td className="p-3 text-right tabular-nums">{rows.reduce((s, r) => s + r.due_soon, 0)}</td><td className="p-3 text-right tabular-nums">{rows.reduce((s, r) => s + r.open_risks, 0)}</td><td colSpan={2} /></tr></tfoot>
          </table>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ one project */
type Entry = { key: string; label: string; description: string; needs_product: boolean; takes_period: boolean; formats: string[] };
type Prod = { id: string; code: string; name: string };
const FMT: Record<string, { label: string; icon: React.ReactNode }> = {
  pdf: { label: "PDF", icon: <FileText className="size-3.5" aria-hidden /> },
  xlsx: { label: "Excel", icon: <FileSpreadsheet className="size-3.5" aria-hidden /> },
  pptx: { label: "PowerPoint", icon: <Presentation className="size-3.5" aria-hidden /> },
};

function ReportCard({ icon, title, description, children, accent = "#17b9c4" }: { icon: React.ReactNode; title: string; description: string; children: React.ReactNode; accent?: string }) {
  return (
    <div className="wfx-tilt wfx-reveal flex flex-col gap-3 rounded-card border-[1.5px] border-card-edge bg-surface p-4 shadow-card" data-tilt="3">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl" style={{ background: `color-mix(in srgb, ${accent} 15%, transparent)`, color: accent }}>{icon}</span>
        <div className="min-w-0"><div className="font-semibold text-fg">{title}</div><p className="text-small text-fg-muted">{description}</p></div>
      </div>
      <div className="mt-auto flex flex-wrap gap-2">{children}</div>
    </div>
  );
}
const linkBtn = "inline-flex h-8 items-center gap-1.5 rounded-full border border-line bg-surface-2 px-3 text-small font-medium text-fg transition-colors hover:border-brand hover:bg-brand-soft";
const primaryBtn = "inline-flex h-8 items-center gap-1.5 rounded-full bg-brand px-3 text-small font-medium text-brand-on transition-opacity hover:opacity-90 disabled:opacity-50";

function ProjectReports({ rows, id, setId }: { rows: Row[]; id: string; setId: (id: string) => void }) {
  const { can } = useAuth();
  const allowed = can("dashboards:export");
  const p = rows.find((r) => r.id === id) ?? null;
  const [list, setList] = useState<Entry[] | null>(null);
  const [prods, setProds] = useState<Prod[]>([]);
  const [productId, setProductId] = useState("");
  const [period, setPeriod] = useState("next_week");
  const { busy, run } = useDownload();
  useEffect(() => {
    if (!id) return;
    let live = true;
    setList(null);
    api<Entry[]>(`/projects/${id}/exports`).then((l) => live && setList(l)).catch(() => live && setList([]));
    api<{ product_chips?: Prod[] }>(`/projects/${id}`).then((x) => { if (!live) return; const ps = x.product_chips ?? []; setProds(ps); setProductId(ps[0]?.id ?? ""); }).catch(() => undefined);
    return () => { live = false; };
  }, [id]);

  const base = `/projects/${id}`;
  const dl = (key: string, path: string, name: string, f: string) => (
    <button key={key} type="button" disabled={!allowed || busy !== null} onClick={() => void run(key, path, name)} className={f === "pdf" ? primaryBtn : linkBtn}>{FMT[f]?.icon}{busy === key ? "Preparing…" : FMT[f]?.label ?? f}</button>
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-3 rounded-card border-[1.5px] border-card-edge bg-surface p-4 shadow-card">
        <FormField label="Project" className="min-w-72 flex-1">
          <select value={id} onChange={(e) => setId(e.target.value)} className="h-10 w-full rounded-ctl border-[1.5px] border-line-strong bg-surface px-3 text-body">
            <option value="">Choose a project…</option>
            {rows.map((r) => <option key={r.id} value={r.id}>{r.code} · {r.name}{r.customer ? ` (${r.customer})` : ""}</option>)}
          </select>
        </FormField>
        {p && <>
          <FormField label="Product (product reports)" className="w-56"><select value={productId} onChange={(e) => setProductId(e.target.value)} className="h-10 w-full rounded-ctl border-[1.5px] border-line-strong bg-surface px-3 text-body" disabled={prods.length === 0}>{prods.length === 0 ? <option value="">No products</option> : prods.map((x) => <option key={x.id} value={x.id}>{x.code} · {x.name}</option>)}</select></FormField>
          <FormField label="Week plan period" className="w-44"><select value={period} onChange={(e) => setPeriod(e.target.value)} className="h-10 w-full rounded-ctl border-[1.5px] border-line-strong bg-surface px-3 text-body"><option value="this_week">This week</option><option value="next_week">Next week</option><option value="this_month">This month</option><option value="next_month">Next month</option></select></FormField>
        </>}
      </div>

      {!p ? <EmptyState title="Choose a project" description="Pick a project above to see its status report, plan, Gantt chart and every management report in PDF, Excel and PowerPoint." /> : (
        <>
          {/* the chosen project at a glance */}
          <section key={p.id} className="wfx-reveal grid gap-3 rounded-card border-[1.5px] border-card-edge bg-surface p-4 shadow-card sm:grid-cols-[1fr_auto]">
            <div className="min-w-0">
              <div className="text-small text-fg-muted">{p.code} · {p.customer ?? "No customer"} · {statusLabel(p.status)}</div>
              <div className="truncate text-h3 font-semibold text-fg">{p.name}</div>
              {p.reasons[0] && <div className="mt-1 text-small text-fg-muted">{p.reasons.slice(0, 2).join(" · ")}</div>}
            </div>
            <div className="flex flex-wrap items-center gap-4 text-center">
              <div><div className={cn("rounded-full px-3 py-1 text-small font-semibold", H[p.health].chip)}>{H[p.health].label}</div></div>
              <div><div className="text-2xl font-semibold tabular-nums"><CountUp value={`${p.progress}%`} /></div><div className="text-caption text-fg-muted">done</div></div>
              <div><div className={cn("text-2xl font-semibold tabular-nums", p.late > 0 && "text-danger")}><CountUp value={p.late} /></div><div className="text-caption text-fg-muted">late tasks</div></div>
              <div><div className="text-2xl font-semibold">{p.go_live ? fmt(p.go_live) : "—"}</div><div className="text-caption text-fg-muted">go-live</div></div>
            </div>
          </section>

          {!allowed && <p className="rounded-ctl bg-warning-soft px-3 py-2 text-small text-warning">Your role can open these reports but not download them.</p>}

          <h2 className="text-h4 font-semibold text-fg">Status and schedule</h2>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            <ReportCard icon={<ClipboardList className="size-5" />} title="Status report" description="One page: health, progress, milestones, what is late and what is coming up. Print it or save it as PDF." accent="#2f6fdf">
              <Link href={`/reports/${p.id}`} className={primaryBtn}><FileText className="size-3.5" aria-hidden />Open report</Link>
            </ReportCard>
            <ReportCard icon={<GanttChartSquare className="size-5" />} title="Gantt chart" description="Every milestone and task on a timeline, with dependencies and today's line." accent="#7c5cff">
              <Link href={`${base}?tab=Plan&view=Gantt`} className={linkBtn}>Open Gantt</Link>
            </ReportCard>
            <ReportCard icon={<ListChecks className="size-5" />} title="Project plan" description="The full plan workbook: one row per task in milestone order, plus every detail line." accent="#17b9c4">
              <Link href={`${base}?tab=Plan`} className={linkBtn}>Open plan</Link>
              {dl("plan", `${base}/plan-export`, `${p.code}-plan-${today()}.xlsx`, "xlsx")}
            </ReportCard>
            <ReportCard icon={<LayoutDashboard className="size-5" />} title="Project dashboard" description="The live dashboard with KPIs and trackers. Its slides and week plan are under Management reports below." accent="#1f9d63">
              <Link href={`${base}?tab=Dashboard`} className={linkBtn}>Open dashboard</Link>
            </ReportCard>
            <ReportCard icon={<AlertTriangle className="size-5" />} title="Summary and detailed views" description="The governance views as Excel: one line per stage, or every activity with its state." accent="#e5484d">
              <button type="button" disabled={!allowed || busy !== null} onClick={() => void run("summary", `${base}/view-export${toQs({ view: "summary", as_of: today() })}`, `${p.code}-summary.xlsx`)} className={linkBtn}><FileSpreadsheet className="size-3.5" aria-hidden />{busy === "summary" ? "Preparing…" : "Summary"}</button>
              <button type="button" disabled={!allowed || busy !== null} onClick={() => void run("detailed", `${base}/view-export${toQs({ view: "detailed", as_of: today() })}`, `${p.code}-detailed.xlsx`)} className={linkBtn}><FileSpreadsheet className="size-3.5" aria-hidden />{busy === "detailed" ? "Preparing…" : "Detailed"}</button>
            </ReportCard>
          </div>

          <h2 className="pt-2 text-h4 font-semibold text-fg">Management reports <span className="text-small font-normal text-fg-muted">· the same numbers as the dashboards, as of today</span></h2>
          {!list ? <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-36" />)}</div> : list.length === 0 ? <EmptyState title="No reports" description="These reports could not be loaded for this project." /> : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {list.map((e) => {
                const blocked = e.needs_product && !productId;
                const path = (f: string) => `${base}/exports/${e.key}${toQs({ format: f, as_of: today(), product_id: e.needs_product ? productId : undefined, period: e.takes_period ? period : undefined })}`;
                return (
                  <ReportCard key={e.key} icon={<FileText className="size-5" />} title={e.label} description={blocked ? `${e.description} Needs a product: this project has none.` : e.description}>
                    {["pdf", "xlsx", "pptx"].filter((f) => e.formats.includes(f)).map((f) => blocked ? <span key={f} className={cn(linkBtn, "opacity-50")}>{FMT[f].icon}{FMT[f].label}</span> : dl(`${e.key}.${f}`, path(f), `${p.code}-${e.key}-${today()}.${f}`, f))}
                  </ReportCard>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ effort */
type EffortRow = { project_code: string; project: string; customer: string | null; person: string; month: string; hours: number; man_days: number };
type EffortRes = { from: string; to: string; rows: EffortRow[]; total_hours: number; total_md: number };
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const num = (n: number) => n.toLocaleString("en-GB", { maximumFractionDigits: 1 });
const monthName = (m: string) => monthYear(`${m}-01`);

function EffortReport() {
  const [from, setFrom] = useState(() => { const d = new Date(); return ymd(new Date(d.getFullYear(), d.getMonth() - 2, 1)); });
  const [to, setTo] = useState(() => ymd(new Date()));
  const [res, setRes] = useState<EffortRes | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const { busy, run } = useDownload();
  const bad = !from || !to || from > to;
  const q = useMemo(() => new URLSearchParams({ from, to }).toString(), [from, to]);
  const load = useCallback(async () => { if (bad) return; try { setErr(null); setRes(null); setRes(await api<EffortRes>(`/reports/effort?${q}`)); } catch (e) { setErr(e instanceof Error ? e.message : "Could not load the effort report"); } }, [q, bad]);
  useEffect(() => { void load(); }, [load]);
  const byPerson = useMemo(() => { const m = new Map<string, number>(); res?.rows.forEach((r) => m.set(r.person, (m.get(r.person) ?? 0) + r.man_days)); return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8); }, [res]);
  const top = byPerson[0]?.[1] || 1;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-3">
        <FormField label="From" className="w-44"><Input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} /></FormField>
        <FormField label="To" className="w-44" error={bad && from && to ? "The end is before the start." : null}><Input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} /></FormField>
        <div className="ml-auto"><Button variant="secondary" disabled={bad || busy !== null} onClick={() => void run("effort", `/reports/effort.xlsx?${q}`, `effort-${from}-to-${to}.xlsx`)}><Download className="size-4" aria-hidden />{busy ? "Preparing…" : "Excel (2 sheets)"}</Button></div>
      </div>
      {bad ? null : err ? <ErrorState description={err} onRetry={() => void load()} /> : !res ? <Skeleton className="h-64 w-full" /> : res.rows.length === 0 ? <EmptyState title="No time logged in these dates" description="Pick a wider range, or check that people are logging their time." /> : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Stat label="Hours logged" value={Math.round(res.total_hours)} sub={`${fmt(res.from)} to ${fmt(res.to)}`} />
            <Stat label="Man-days" value={Math.round(res.total_md)} />
            <Stat label="People" value={new Set(res.rows.map((r) => r.person)).size} sub={`on ${new Set(res.rows.map((r) => r.project_code)).size} projects`} />
          </div>
          <section className="wfx-reveal rounded-card border-[1.5px] border-card-edge bg-surface p-4 shadow-card">
            <h2 className="mb-3 text-h4 font-semibold text-fg">Most effort by person <span className="text-small font-normal text-fg-muted">· man-days</span></h2>
            <ul className="space-y-2">{byPerson.map(([name, md]) => (
              <li key={name} className="grid grid-cols-[10rem_1fr_3.5rem] items-center gap-3 text-small"><span className="truncate text-fg">{name}</span><span className="h-2.5 overflow-hidden rounded-full bg-surface-2"><span className="block h-full rounded-full bg-[#17b9c4] transition-[width] duration-700" style={{ width: `${(md / top) * 100}%` }} /></span><span className="text-right tabular-nums text-fg-muted">{num(md)}</span></li>
            ))}</ul>
          </section>
          <div className="overflow-x-auto rounded-card border-[1.5px] border-card-edge bg-surface shadow-card">
            <table className="w-full min-w-[40rem] text-left">
              <thead><tr className="border-b border-line text-small text-fg-muted"><th className="p-3 font-medium">Project</th><th className="p-3 font-medium">Person</th><th className="p-3 font-medium">Month</th><th className="p-3 text-right font-medium">Hours</th><th className="p-3 text-right font-medium">Man-days</th></tr></thead>
              <tbody className="divide-y divide-line">
                {res.rows.map((r, i) => (
                  <tr key={`${r.project_code}|${r.person}|${r.month}|${i}`} className="transition-colors hover:bg-surface-2">
                    <td className="p-3"><div className="font-medium text-fg">{r.project_code} · {r.project}</div><div className="text-small text-fg-muted">{r.customer ?? "—"}</div></td>
                    <td className="p-3">{r.person}</td>
                    <td className="p-3 whitespace-nowrap">{monthName(r.month)}</td>
                    <td className="p-3 text-right tabular-nums">{num(r.hours)}</td>
                    <td className="p-3 text-right tabular-nums">{num(r.man_days)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot><tr className="border-t-2 border-line font-semibold text-fg"><td className="p-3" colSpan={3}>Total</td><td className="p-3 text-right tabular-nums">{num(res.total_hours)}</td><td className="p-3 text-right tabular-nums">{num(res.total_md)}</td></tr></tfoot>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ the page */
/** The report centre: the whole portfolio, any one project (status report, plan, Gantt, management reports in PDF, Excel and PowerPoint), and effort. */
export default function ReportsPage() {
  const [res, setRes] = useState<Res | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [view, setViewState] = useState<View>("portfolio");
  const [project, setProjectState] = useState("");
  const sync = (v: View, pid: string) => { try { const u = new URL(window.location.href); u.searchParams.set("view", v); if (pid) u.searchParams.set("project", pid); else u.searchParams.delete("project"); window.history.replaceState(window.history.state, "", u); } catch { /* optional */ } };
  const setView = (v: View) => { setViewState(v); sync(v, project); };
  const setProject = (id: string) => { setProjectState(id); sync(view, id); };
  const openProject = (id: string) => { setProjectState(id); setViewState("project"); sync("project", id); window.scrollTo({ top: 0, behavior: "smooth" }); };
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const v = q.get("view"); if (v === "portfolio" || v === "project" || v === "effort") setViewState(v);
    const pid = q.get("project"); if (pid) setProjectState(pid);
  }, []);
  const load = useCallback(async () => { try { setErr(null); setRes(await api<Res>(`/reports/portfolio`)); } catch (e) { setErr(e instanceof Error ? e.message : "Could not load the reports"); } }, []);
  useEffect(() => { void load(); }, [load]);
  const avg = res && res.items.length ? Math.round(res.items.reduce((s, r) => s + r.progress, 0) / res.items.length) : 0;

  return (
    <PageContainer title="Reports" description="Every report in one place: the whole portfolio, any single project, and the effort logged. Open them on screen, print them, or download PDF, Excel and PowerPoint.">
      <div className="space-y-6">
        {err ? <ErrorState description={err} onRetry={() => void load()} /> : !res ? <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-5">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-24" />)}</div> : (
          <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-5">
            <Stat label="Projects" value={res.totals.projects} sub={`as of ${fmt(res.as_of)}`} />
            <Stat label="Due in 14 days" value={res.items.reduce((s, r) => s + r.due_soon, 0)} sub="tasks" />
            <Stat label="Open risks" value={res.items.reduce((s, r) => s + r.open_risks, 0)} />
            <Stat label="Late plan tasks" value={res.totals.late_tasks} tone={res.totals.late_tasks ? "text-danger" : undefined} />
            <Stat label="Average progress" value={avg} sub="% of tasks done" />
          </div>
        )}

        <div role="tablist" aria-label="Report" className="grid gap-2 sm:grid-cols-3">
          {VIEWS.map((v) => (
            <button key={v.key} type="button" role="tab" aria-selected={view === v.key} onClick={() => setView(v.key)}
              className={cn("flex items-start gap-3 rounded-card border-[1.5px] p-3 text-left transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5",
                view === v.key ? "border-brand bg-brand-soft shadow-raised" : "border-card-edge bg-surface hover:border-line-strong")}>
              <span className={cn("grid size-9 shrink-0 place-items-center rounded-lg", view === v.key ? "bg-brand text-brand-on" : "bg-surface-2 text-fg-muted")}>{v.icon}</span>
              <span><span className="block font-semibold text-fg">{v.label}</span><span className="block text-small text-fg-muted">{v.hint}</span></span>
            </button>
          ))}
        </div>

        <div key={view} className="wfx-enter">
          {view === "effort" ? <EffortReport />
            : !res ? <Skeleton className="h-64 w-full" />
            : view === "portfolio" ? <Portfolio res={res} onOpenProject={openProject} />
            : <ProjectReports rows={res.items} id={project} setId={setProject} />}
        </div>
      </div>
    </PageContainer>
  );
}
