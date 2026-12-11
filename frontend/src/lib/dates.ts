/**
 * Every date and time the app shows goes through here, so they all read the same way whatever the browser language:
 *   date        10 Dec 2026          dateShort   10 Dec            weekday   Thu 10 Dec
 *   dateTime    10 Dec 2026, 14:05   time        14:05             dayLong   Thursday, 10 December 2026
 *   month       Dec                  monthYear   Dec 2026          monthLong December 2026
 *   range       10 Dec – 18 Jan 2027 (one year shown when both are in the same year)
 *   relative    today · tomorrow · in 3 days · yesterday · 5 days late
 * Plain dates ("2026-12-10") are calendar days and read in UTC, so they never shift by a day; timestamps are shown in local time.
 */
const LOCALE = "en-GB";
type In = string | Date | null | undefined;

function toDate(v: In): Date | null {
  if (!v) return null;
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : v;
  const d = /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T00:00:00Z`) : new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}
/** A plain calendar date, and a Date built for a chart (always made in UTC here), are shown in UTC; a timestamp string in local time. */
const zone = (v: In) => (v instanceof Date || (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v)) ? "UTC" : undefined);
const f = (v: In, o: Intl.DateTimeFormatOptions, empty = "—") => { const d = toDate(v); return d ? d.toLocaleString(LOCALE, { ...o, timeZone: zone(v) }) : empty; };

export const date = (v: In, empty = "—") => f(v, { day: "2-digit", month: "short", year: "numeric" }, empty);
export const dateShort = (v: In, empty = "—") => f(v, { day: "2-digit", month: "short" }, empty);
export const weekday = (v: In, empty = "—") => f(v, { weekday: "short", day: "numeric", month: "short" }, empty);
export const weekdayOnly = (v: In, empty = "—") => f(v, { weekday: "short" }, empty);
export const dayLong = (v: In, empty = "—") => f(v, { weekday: "long", day: "numeric", month: "long", year: "numeric" }, empty);
export const dateTime = (v: In, empty = "—") => f(v, { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }, empty);
export const dateTimeShort = (v: In, empty = "—") => f(v, { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: false }, empty);
export const time = (v: In, empty = "—") => f(v, { hour: "2-digit", minute: "2-digit", hour12: false }, empty);
export const month = (v: In, empty = "—") => f(v, { month: "short" }, empty);
export const monthYear = (v: In, empty = "—") => f(v, { month: "short", year: "numeric" }, empty);
export const monthLong = (v: In, empty = "—") => f(v, { month: "long", year: "numeric" }, empty);

/** "10 Dec – 18 Jan 2027", or "10 – 18 Dec 2026"-style shortening is not used: both ends always carry day and month. */
export function range(a: In, b: In, empty = "Dates not set"): string {
  const x = toDate(a), y = toDate(b);
  if (!x && !y) return empty;
  if (!x) return `until ${date(b)}`;
  if (!y) return `from ${date(a)}`;
  const sameYear = f(a, { year: "numeric" }) === f(b, { year: "numeric" });
  return `${sameYear ? dateShort(a) : date(a)} – ${date(b)}`;
}

/** Days from today, in words: "today", "in 3 days", "5 days late". */
export function relative(days: number, late = "late"): string {
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  if (days === -1) return late === "late" ? "1 day late" : "yesterday";
  return days > 0 ? `in ${days} days` : `${-days} days ${late}`;
}

/** "3 min ago", "2 h ago", then the date. */
export function ago(v: In): string {
  const d = toDate(v);
  if (!d) return "—";
  const m = Math.round((Date.now() - d.getTime()) / 60000);
  return m < 1 ? "just now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : dateShort(d);
}

/** "1 day", "5 days": for "5 days late", "3 days overdue". */
export const days = (n: number) => `${n} day${Math.abs(n) === 1 ? "" : "s"}`;
