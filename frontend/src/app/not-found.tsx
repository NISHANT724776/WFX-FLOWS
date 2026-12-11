import Link from "next/link";

/** Any address the app does not know: stay in the product and offer a way back, instead of the framework's bare page. */
export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center bg-app px-6 text-fg">
      <div className="max-w-md text-center">
        <p className="text-caption font-semibold uppercase tracking-wider text-brand-fg">WFX Flow · 404</p>
        <h1 className="mt-2 text-h2 font-semibold">This page doesn&apos;t exist</h1>
        <p className="mt-2 text-body text-fg-muted">The link may be old, or the item was moved or deleted. Search with Ctrl K once you&apos;re back in the app.</p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Link href="/" className="rounded-ctl bg-brand px-4 py-2 text-small font-medium text-brand-on hover:opacity-90">Go to Home</Link>
          <Link href="/projects" className="rounded-ctl border border-line px-4 py-2 text-small font-medium text-fg hover:bg-surface-2">Open Projects</Link>
        </div>
      </div>
    </main>
  );
}
