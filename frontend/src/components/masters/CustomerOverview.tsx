"use client";

import { useEffect, useState } from "react";
import { Input, MultiCombobox, Select } from "@/components/ui/form";
import { api, ApiError } from "@/lib/api";
import { CUSTOMER_TYPES, type Country, type Customer } from "@/lib/masters";
import { ENGAGEMENT, opts, REPORT_PRIORITY, SUPPORT_TYPE } from "@/lib/support";

const NONE = "__none";

export type SaveHandle = { current: (() => Promise<Customer | null>) | null };

/**
 * The customer's details card. Read-only unless the page is in edit (or create) mode; then each value turns into a field where it is.
 * The page's Save button calls `saveRef.current()`, which validates, saves and returns the saved customer (or null when it could not).
 * With `cur` null the card is the empty form of a new customer.
 */
export default function CustomerOverview({ cur, countries, editing, saveRef, onConflict }: { cur: Customer | null; countries: Country[]; editing: boolean; saveRef: SaveHandle; onConflict: () => void }) {
  const [f, setF] = useState({ name: "", code: "", contactName: "", contactEmail: "", phone: "", whatsapp: "", type: "", countryIds: [] as string[], engagement: "", supportType: "", reportPriority: "" });
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (!editing) return;
    setErr(null);
    setF({ name: cur?.name ?? "", code: "", contactName: cur?.contact_name ?? "", contactEmail: cur?.email_missing ? "" : cur?.contact_email ?? "", phone: cur?.phone ?? "", whatsapp: cur?.whatsapp_number ?? "", type: cur?.customer_type ?? "", countryIds: cur ? (cur.country_ids ?? (cur.country_id ? [cur.country_id] : [])) : [], engagement: cur?.engagement ?? "", supportType: cur?.support_type ?? "", reportPriority: cur?.report_priority ?? "" });
  }, [editing, cur]);
  const set = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }));

  useEffect(() => {
    saveRef.current = async () => {
      if (!f.name.trim()) { setErr("Enter the customer name"); return null; }
      const code = f.code.trim();
      if (!cur && code && !/^[A-Za-z0-9_.\-]+$/.test(code)) { setErr("The customer ID may use letters, digits, dot, dash and underscore only"); return null; }
      const email = f.contactEmail.trim();
      if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { setErr("Enter a valid contact e-mail address"); return null; }
      setErr(null);
      const contact = { contact_name: f.contactName.trim() || null, contact_email: email || null, phone: f.phone.trim() || null, whatsapp_number: f.whatsapp.trim() || null };
      const body = { name: f.name.trim(), ...contact, country_ids: f.countryIds, customer_type: f.type || null, engagement: f.engagement || null, support_type: f.supportType || null, report_priority: f.reportPriority || null };
      try {
        return cur ? await api<Customer>(`/customers/${cur.id}`, { method: "PATCH", body: { ...body, version: cur.version } }) : await api<Customer>("/customers", { method: "POST", body: { ...body, ...(code ? { code } : {}) } });
      } catch (e) {
        if (e instanceof ApiError && e.status === 409 && (e.detail as { code?: string })?.code === "version_conflict") onConflict();
        else setErr(e instanceof Error ? e.message : "Could not save");
        return null;
      }
    };
    return () => { saveRef.current = null; };
  }, [f, cur, saveRef, onConflict]);

  const countriesText = cur?.countries?.length ? cur.countries.map((x) => `${x.flag} ${x.name}`).join(", ") : cur?.country ? `${cur.flag ?? ""} ${cur.country}` : null;
  const link = (href: string | null, text: string | null | undefined) => (text ? (href ? <a href={href} className="text-primary hover:underline">{text}</a> : text) : null);
  type F = [string, React.ReactNode, React.ReactNode];
  const groups: { title: string; hint: string; rows: F[] }[] = [
    { title: "Identity", hint: "Who the customer is", rows: [
      ["Customer name", cur?.name, <Input key="n" autoFocus={!cur} aria-label="Customer name" autoComplete="off" placeholder="For example Tegra" value={f.name} onChange={(e) => set({ name: e.target.value })} />],
      ["Customer ID", cur?.code, cur ? <span key="c" className="font-medium text-fg-muted" title="The customer ID cannot be changed after it is created">{cur.code}</span>
        : <Input key="c" aria-label="Customer ID" autoComplete="off" placeholder="Leave empty to number it automatically" value={f.code} maxLength={50} onChange={(e) => set({ code: e.target.value.toUpperCase() })} />],
      ["Customer type", cur?.customer_type, <Select key="t" aria-label="Customer type" value={f.type || "__none"} onValueChange={(v) => set({ type: v === "__none" ? "" : v })} options={[{ value: "__none", label: "Not set" }, ...CUSTOMER_TYPES.map((t) => ({ value: t, label: t }))]} />],
      ["Countries", countriesText, <MultiCombobox key="co" values={f.countryIds} onValuesChange={(v) => set({ countryIds: v })} placeholder="Choose countries" searchPlaceholder="Search countries" options={countries.map((c) => ({ value: c.id, label: `${c.flag} ${c.name}` }))} />],
    ] },
    { title: "Support", hint: "How WFX works with them", rows: [
      ["Customer is in", cur?.engagement ? ENGAGEMENT[cur.engagement].label : null, <Select key="e" aria-label="Customer is in" value={f.engagement || NONE} onValueChange={(v) => set({ engagement: v === NONE ? "" : v })} options={[{ value: NONE, label: "Not tagged" }, ...opts(ENGAGEMENT)]} />],
      ["Support type", cur?.support_type ? SUPPORT_TYPE[cur.support_type] : null, <Select key="st" aria-label="Support type" value={f.supportType || NONE} onValueChange={(v) => set({ supportType: v === NONE ? "" : v })} options={[{ value: NONE, label: "Not set" }, ...opts(SUPPORT_TYPE)]} />],
      ["Report priority", cur?.report_priority ? REPORT_PRIORITY[cur.report_priority] : null, <Select key="rp" aria-label="Report priority" value={f.reportPriority || NONE} onValueChange={(v) => set({ reportPriority: v === NONE ? "" : v })} options={[{ value: NONE, label: "Not set" }, ...opts(REPORT_PRIORITY)]} />],
      ["Status", cur?.status ? cur.status.charAt(0) + cur.status.slice(1).toLowerCase() : null, <span key="s" className="font-medium text-fg-muted">{cur?.status ? cur.status.charAt(0) + cur.status.slice(1).toLowerCase() : "Active"}</span>],
    ] },
    { title: "Contact", hint: "Who to reach", rows: [
      ["Primary contact", cur?.contact_name, <Input key="cn" aria-label="Primary contact" autoComplete="off" placeholder="Name of the main contact" value={f.contactName} maxLength={150} onChange={(e) => set({ contactName: e.target.value })} />],
      ["E-mail", cur?.email_missing ? null : link(cur?.contact_email ? `mailto:${cur.contact_email}` : null, cur?.contact_email), <Input key="ce" type="email" aria-label="Contact e-mail" autoComplete="off" placeholder="name@customer.com" value={f.contactEmail} onChange={(e) => set({ contactEmail: e.target.value })} />],
      ["Phone", link(cur?.phone ? `tel:${cur.phone.replace(/\s+/g, "")}` : null, cur?.phone), <Input key="ph" type="tel" aria-label="Phone" autoComplete="off" placeholder="+44 20 1234 5678" value={f.phone} maxLength={40} onChange={(e) => set({ phone: e.target.value })} />],
      ["WhatsApp", link(cur?.whatsapp_number ? `https://wa.me/${cur.whatsapp_number.replace(/[^0-9]/g, "")}` : null, cur?.whatsapp_number), <Input key="wa" type="tel" aria-label="WhatsApp" autoComplete="off" placeholder="+447700900123" value={f.whatsapp} maxLength={40} onChange={(e) => set({ whatsapp: e.target.value })} />],
    ] },
  ];
  return (
    <div className="space-y-3">
      <div className="grid gap-3 xl:grid-cols-3">
        {groups.map((g, gi) => (
          <section key={g.title} aria-label={g.title} className="wfx-enter rounded-card border-[1.5px] border-card-edge bg-surface p-4 shadow-card" style={{ animationDelay: `${gi * 60}ms` }}>
            <h3 className="text-small font-semibold text-fg">{g.title} <span className="font-normal text-fg-subtle">· {g.hint}</span></h3>
            <dl className="mt-3 space-y-3 text-small">
              {g.rows.map(([k, v, field]) => (
                <div key={k} className={editing ? "" : "flex items-baseline justify-between gap-3 border-b border-line/60 pb-2 last:border-0 last:pb-0"}>
                  <dt className="shrink-0 text-caption text-fg-muted">{k}{editing && k === "Customer name" && <span className="text-danger"> *</span>}</dt>
                  <dd className={editing ? "mt-1" : "min-w-0 truncate text-right font-medium text-fg"}>{editing ? field : (v || <span className="font-normal text-fg-subtle">—</span>)}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
      {err && <p role="alert" className="text-small text-danger">{err}</p>}
    </div>
  );
}
