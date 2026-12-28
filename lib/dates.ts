/**
 * dates.ts — Small date helper functions.
 *
 * Everywhere in the app a date is a "YYYY-MM-DD" string (e.g. "2026-12-28").
 * Keeping it a string makes comparison easy: "2026-12-28" < "2026-12-29".
 */

/** Today's date in the local timezone, "YYYY-MM-DD". */
export function todayISO(): string {
  return toISO(new Date());
}

/** Turn a Date object into a "YYYY-MM-DD" string (local time). */
export function toISO(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Add days to a date. addDays("2026-12-28", 1) = "2026-12-29". */
export function addDays(iso: string, days: number): string {
  const d = new Date(iso + "T00:00:00");
  d.setDate(d.getDate() + days);
  return toISO(d);
}

/** How many days between two dates. daysBetween(today, tomorrow) = 1. */
export function daysBetween(fromISO: string, toISODate: string): number {
  const a = new Date(fromISO + "T00:00:00").getTime();
  const b = new Date(toISODate + "T00:00:00").getTime();
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

/** A readable date for the screen: "Monday, 28 December 2026". */
export function prettyDate(iso: string): string {
  return new Date(iso + "T00:00:00").toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}
