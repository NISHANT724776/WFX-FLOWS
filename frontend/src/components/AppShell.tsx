"use client";

import BrandLoader, { takeSignIn } from "@/components/BrandLoader";
import NavLoader from "@/components/NavLoader";
import MotionEffects from "@/components/motion/MotionEffects";
import dynamic from "next/dynamic";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import SessionGuard from "@/components/auth/SessionGuard";
import { QuickAddProvider } from "@/components/QuickAdd";
import { MobileNav, Sidebar } from "@/components/shell/Sidebar";
import { crumbsFor } from "@/components/shell/nav-config";
import { PageTransition } from "@/components/shell/PageTransition";
import { ShortcutsModal, useShortcuts } from "@/components/shell/Shortcuts";
import { Topbar } from "@/components/shell/Topbar";
import { ToastProvider } from "@/components/ui/toast";
import { UnsavedProvider } from "@/components/Unsaved";
import { PermissionDenied } from "@/components/ui/states";
import TableColumns from "@/components/shell/TableColumns";
import { useAuth } from "@/lib/auth";
import { denied } from "@/lib/route-access";

// the palette (and cmdk) load the first time it is opened, not with the page
const CommandPalette = dynamic(() => import("@/components/shell/CommandPalette"), { ssr: false });

function store(key: string, value?: string): string | null {
  try {
    if (value === undefined) return window.localStorage.getItem(key);
    window.localStorage.setItem(key, value);
  } catch { /* the preference is only a convenience */ }
  return null;
}

/** Sidebar, top bar, command palette and shortcuts around every signed-in page. It stays mounted while pages change. */
export default function AppShell({ children }: { children: React.ReactNode }) {
  const { me, loading, offline, gate, endReason, can, reload } = useAuth();
  const router = useRouter();
  const path = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [palette, setPalette] = useState(false);
  const [paletteLoaded, setPaletteLoaded] = useState(false);
  const [help, setHelp] = useState(false);

  // not signed in (or just signed out): go to sign-in and come back to this page afterwards
  useEffect(() => {
    if (loading || me || offline) return;
    const back = path + window.location.search;
    const q = new URLSearchParams();
    if (endReason && endReason !== "logout") q.set("reason", endReason);
    if (endReason !== "logout" && back !== "/") q.set("returnTo", back);
    router.replace(`/login${q.size ? `?${q}` : ""}`);
  }, [loading, me, offline, endReason, path, router]);
  // a step that must come first: choose your own password, or set up two-step verification
  useEffect(() => {
    if (!me) return;
    if ((me.must_change_password || gate === "password_change_required") && path !== "/change-password") router.replace("/change-password");
    else if ((me.mfa.must_enroll || gate === "mfa_enrollment_required") && !path.startsWith("/settings/security")) router.replace("/settings/security?enroll=1");
  }, [me, gate, path, router]);
  useEffect(() => { setCollapsed(store("wfx_nav_collapsed") === "1"); }, []);
  useEffect(() => { setDrawer(false); }, [path]); // a page change closes the mobile drawer
  // right after signing in: the full welcome (greeting, who is signed in) for a moment; every other load shows only the dial
  const [welcome, setWelcome] = useState(false);
  useEffect(() => { if (takeSignIn()) setWelcome(true); }, []);
  useEffect(() => {
    if (!welcome) return;
    const end = () => setWelcome(false);
    const t = setTimeout(end, 1500);
    // a click or a key skips it
    window.addEventListener("pointerdown", end); window.addEventListener("keydown", end);
    return () => { clearTimeout(t); window.removeEventListener("pointerdown", end); window.removeEventListener("keydown", end); };
  }, [welcome]);

  const toggle = useCallback(() => setCollapsed((c) => { store("wfx_nav_collapsed", c ? "0" : "1"); return !c; }), []);
  const openPalette = useCallback(() => { setPaletteLoaded(true); setPalette(true); }, []);
  const openHelp = useCallback(() => setHelp(true), []);
  useShortcuts({ onPalette: openPalette, onHelp: openHelp, onToggleSidebar: toggle });

  if (!loading && !me && offline) return <ServerUnreachable onRetry={() => void reload()} />;
  if (loading || !me) {
    return (
      <BrandLoader full={welcome} delayed={!welcome} />
    );
  }

  return (
    <ToastProvider><UnsavedProvider><QuickAddProvider>
      <div className="flex min-h-screen bg-app text-fg">
        <TableColumns />
        <a href="#main" className="sr-only z-[var(--z-toast)] rounded-ctl bg-brand px-3 py-2 text-brand-on focus:not-sr-only focus:fixed focus:left-3 focus:top-3">Skip to content</a>
        <NavLoader />
        <MotionEffects />
        {welcome && <BrandLoader full />}
        <div key={path} className="wfx-progress pointer-events-none fixed inset-x-0 top-0 z-[var(--z-toast)] h-0.5 brand-gradient print:hidden" aria-hidden="true" />
        <Sidebar path={path} collapsed={collapsed} onToggle={toggle} />
        <MobileNav open={drawer} onOpenChange={setDrawer} path={path} />
        <div className="flex min-w-0 flex-1 flex-col">
          <Topbar crumbs={crumbsFor(path)} onMenu={() => setDrawer(true)} onSearch={openPalette} />
          <main id="main" tabIndex={-1} className="flex-1 px-3 pb-6 pt-4 outline-none lg:px-6 print:p-0">
            {/* the white card the existing screens were built for; new screens can use PageContainer inside it */}
            <div className="rise min-h-full overflow-x-auto px-1 py-2 lg:px-2 lg:py-3 print:p-0">
              <PageTransition path={path}>{me && denied(path, can, me.account_type) ? <PermissionDenied {...denied(path, can, me.account_type)!} /> : children}</PageTransition>
            </div>
          </main>
        </div>
      </div>
      {paletteLoaded && <CommandPalette open={palette} onOpenChange={setPalette} />}
      <ShortcutsModal open={help} onOpenChange={setHelp} />
      <SessionGuard />
    </QuickAddProvider></UnsavedProvider></ToastProvider>
  );
}

/** The server did not answer: say so and offer a retry, instead of a loading screen that never ends. */
function ServerUnreachable({ onRetry }: { onRetry: () => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <main className="grid min-h-screen place-items-center bg-app px-6 text-fg">
      <div role="alert" className="max-w-md text-center">
        <p className="text-caption font-semibold uppercase tracking-wider text-brand-fg">WFX Flow</p>
        <h1 className="mt-2 text-h2 font-semibold">We can&apos;t reach the server</h1>
        <p className="mt-2 text-body text-fg-muted">It may be starting up, or your connection dropped. Your work is safe. Try again in a few seconds.</p>
        <div className="mt-5 flex justify-center gap-2">
          <button type="button" disabled={busy} onClick={() => { setBusy(true); onRetry(); setTimeout(() => setBusy(false), 1500); }} className="rounded-ctl bg-brand px-4 py-2 text-small font-medium text-brand-on hover:opacity-90 disabled:opacity-60">{busy ? "Trying…" : "Try again"}</button>
          <a href="/login" className="rounded-ctl border border-line px-4 py-2 text-small font-medium text-fg hover:bg-surface-2">Go to sign-in</a>
        </div>
      </div>
    </main>
  );
}
