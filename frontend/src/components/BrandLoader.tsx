"use client";

import { useEffect, useMemo, useState } from "react";
import { Avatar } from "@/components/ui/display";
import { useAuth, type Me } from "@/lib/auth";

/** Where a path goes, in words ("Opening Projects…"). */
export function placeOf(path: string | null | undefined): string | null {
  if (!path) return null;
  const [a, b] = path.split("/").filter(Boolean);
  const names: Record<string, string> = {
    dashboard: "your dashboard", projects: b && b !== "new" ? "the project" : b === "new" ? "a new project" : "Projects", customers: "the Customer Hub", "my-tasks": "My tasks",
    masters: "Masters", master: "Masters", reports: "Reports", notifications: "Notifications", settings: "your settings", admin: "Administration", portal: "your portal",
    guide: "the guide", "design-system": "the design system", "excel-intelligence": "Excel intelligence",
  };
  return a ? names[a] ?? null : "your dashboard";
}

const greeting = () => { const h = new Date().getHours(); return h < 5 ? "Working late" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"; };

function linesFor(me: Me | null): string[] {
  if (!me) return ["Starting WFX Flow…", "Checking your sign-in…", "Preparing your workspace…"];
  if (me.account_type === "customer") return ["Gathering your project updates…", "Checking what WFX delivered this week…", "Getting your milestones ready…"];
  if (me.is_admin) return ["Syncing every project and customer…", "Checking delays and escalations…", "Lining up your dashboards…"];
  return ["Loading your tasks…", "Checking what is due today…", "Bringing in your projects…"];
}

function roleOf(me: Me): string {
  if (me.account_type === "customer") return "Customer";
  if (me.in_product_team) return "Product team · full access";
  if (me.is_admin) return me.account_type === "admin" ? "Administrator · full access" : "Full access";
  return "Team member";
}

/** Rounded so the server and the browser write the same numbers (no hydration warnings). */
const r2 = (n: number) => Math.round(n * 100) / 100;
const TICKS = Array.from({ length: 72 }, (_, i) => i);
const DEGREES = Array.from({ length: 12 }, (_, i) => i * 30);
const MOTES = Array.from({ length: 14 }, (_, i) => i);

const SIGN_IN_KEY = "wfx.just-signed-in";
/** Called by the sign-in page: the next screen shows the full welcome once. */
export function markSignIn() { try { sessionStorage.setItem(SIGN_IN_KEY, "1"); } catch { /* only a nicety */ } }
/** True once, right after signing in (and clears the mark). */
export function takeSignIn(): boolean { try { const v = sessionStorage.getItem(SIGN_IN_KEY) === "1"; sessionStorage.removeItem(SIGN_IN_KEY); return v; } catch { return false; } }

/**
 * The loading screen. `full` (right after signing in): the dial, a greeting, what is being prepared, a progress line and who is signed in.
 * Otherwise only the dial with the WFX mark, over the page behind it, softly blurred.
 */
export default function BrandLoader({ to, title = "WFX Flow", full = false, area, inline = false, delayed = false }: {
  to?: string | null; title?: string; full?: boolean;
  /** cover only from here to the bottom-right of the screen (the content area), leaving the sidebar and top bar sharp */
  area?: { left: number; top: number };
  /** sit inside the page instead of over it (the page's own loading state) */
  inline?: boolean;
  /** fade in only after a moment, so a quick load never shows it */
  delayed?: boolean;
}) {
  const { me } = useAuth();
  const lines = useMemo(() => { const l = linesFor(me); return to ? [`Opening ${to}…`, ...l] : l; }, [me, to]);
  const [i, setI] = useState(0);
  const [pct, setPct] = useState(4);
  useEffect(() => {
    const t = setInterval(() => setI((x) => (x + 1) % lines.length), 1800);
    return () => clearInterval(t);
  }, [lines.length]);
  useEffect(() => {
    const t = setInterval(() => setPct((p) => (p >= 96 ? p : p + Math.max(1, Math.round((97 - p) / 7)))), 120); // fast at first, slower as it nears the end
    return () => clearInterval(t);
  }, []);
  const first = me?.full_name?.split(/\s+/)[0];

  return (
    <div className={full ? "wfx-loader" : ["wfx-loader compact", inline && "inline", delayed && "delayed"].filter(Boolean).join(" ")} style={area ? { left: area.left, top: area.top } : undefined} role="status" aria-live="polite" aria-label={to ? `Opening ${to}` : "Loading"}>
      {full && <>
        <div className="wfx-loader-glow a" aria-hidden="true" /><div className="wfx-loader-glow b" aria-hidden="true" />
        <div className="wfx-loader-motes" aria-hidden="true">{MOTES.map((m) => <span key={m} style={{ left: `${(m * 37) % 100}%`, animationDelay: `${(m * 0.53) % 6}s`, animationDuration: `${6 + (m % 5)}s` }} />)}</div>
      </>}

      <div className="wfx-loader-dial" aria-hidden="true">
        {full && <span className="wfx-loader-ripple" />}{full && <span className="wfx-loader-ripple r2" />}{full && <span className="wfx-loader-ripple r3" />}
        {/* outer bezel: degree numbers, turning slowly (the full screen only: too busy when small) */}
        {full && <svg viewBox="0 0 260 260" className="wfx-loader-bezel">
          <circle cx="130" cy="130" r="124" className="wfx-loader-bezel-line" />
          {DEGREES.map((d) => {
            const a = (d * Math.PI) / 180;
            const x = r2(130 + Math.sin(a) * 115), y = r2(130 - Math.cos(a) * 115);
            return <text key={d} x={x} y={y} className="wfx-loader-deg" textAnchor="middle" dominantBaseline="central" transform={`rotate(${d} ${x} ${y})`}>{d === 0 ? "N" : d}</text>;
          })}
        </svg>}
        {/* the dial: face, ticks and the north marker */}
        <svg viewBox="0 0 260 260" className="wfx-loader-face">
          <defs>
            <radialGradient id="wfxl-face" cx="50%" cy="42%" r="60%"><stop offset="0%" className="wfx-loader-face-hi" /><stop offset="100%" className="wfx-loader-face-lo" /></radialGradient>
          </defs>
          <circle cx="130" cy="130" r="104" fill="url(#wfxl-face)" className="wfx-loader-face-edge" />
          {TICKS.filter((t) => full || t % 6 === 0).map((t) => {
            const major = t % 6 === 0;
            const a = (t / TICKS.length) * Math.PI * 2;
            const r1 = major ? 91 : 96;
            return <line key={t} x1={r2(130 + Math.sin(a) * r1)} y1={r2(130 - Math.cos(a) * r1)} x2={r2(130 + Math.sin(a) * 101)} y2={r2(130 - Math.cos(a) * 101)} className={major ? "wfx-loader-tick major" : "wfx-loader-tick"} />;
          })}
          <circle cx="130" cy="130" r="80" className="wfx-loader-inner" />
        </svg>
        <div className="wfx-loader-sweep" />
        {/* the counter-turning dashed ring */}
        <svg viewBox="0 0 260 260" className="wfx-loader-dash"><circle cx="130" cy="130" r="72" /></svg>
        {/* the main arc with a bright head */}
        <svg viewBox="0 0 260 260" className="wfx-loader-arc">
          <defs>
            <linearGradient id="wfxl-arc" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#17b9c4" stopOpacity="0" /><stop offset="100%" stopColor="#17b9c4" /></linearGradient>
          </defs>
          <circle cx="130" cy="130" r="110" pathLength="100" stroke="url(#wfxl-arc)" />
          <circle cx="130" cy="20" r="4" className="wfx-loader-head" />
        </svg>
        {/* three orbiting dots */}
        {full && <><span className="wfx-loader-orbit o1"><i /></span><span className="wfx-loader-orbit o2"><i /></span><span className="wfx-loader-orbit o3"><i /></span></>}
        <div className="wfx-loader-core">
          <span className="wfx-loader-shine" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/wfx-flow-mark.png" alt="" width={560} height={381} className="wfx-loader-mark" />
        </div>
      </div>

      {full && <>
      {first ? <div className="wfx-loader-hello">{greeting()}, {first}</div> : <div className="wfx-loader-hello">Welcome</div>}
      <div className="wfx-loader-title">{title.split("").map((c, k) => <span key={k} style={{ animationDelay: `${k * 60}ms` }}>{c === " " ? " " : c}</span>)}</div>
      <div key={`${i}-${lines[i]}`} className="wfx-loader-line">{lines[i]}</div>

      <div className="wfx-loader-progress" aria-hidden="true">
        <div className="wfx-loader-track"><div className="wfx-loader-fill" style={{ width: `${pct}%` }} /><div className="wfx-loader-glint" /></div>
        <span className="wfx-loader-pct">{pct}%</span>
      </div>

      {me && (
        <div className="wfx-loader-who">
          <Avatar name={me.full_name} src={me.photo_url} size="sm" />
          <span className="min-w-0"><b>{me.full_name}</b><small>{[me.designation, roleOf(me)].filter(Boolean).join(" · ")}</small></span>
          <span className="wfx-loader-live" title="Connected"><i />Secure</span>
        </div>
      )}
      </>}
    </div>
  );
}
