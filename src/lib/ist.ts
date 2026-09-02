const TZ = "Asia/Kolkata";

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** ISO calendar date (yyyy-mm-dd) for "now" in Asia/Kolkata. */
export function istToday(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function parts(iso: string): [number, number, number] {
  const [y = 1970, m = 1, d = 1] = iso.split("-").map(Number);
  return [y, m, d];
}

/** Weekday name for an ISO date string, computed without UTC drift. */
export function weekdayOf(iso: string): string {
  const [y, m, d] = parts(iso);
  return WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()] ?? "Sunday";
}

/** "Monday · 18 August" */
export function friendlyDate(iso: string): string {
  const [y, m, d] = parts(iso);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const month = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", month: "long" }).format(dt);
  return `${weekdayOf(iso)} · ${d} ${month}`;
}

/** "18 Aug 2026" */
export function shortDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(dt);
}

/** "10:40" from "10:40:00" */
export function hm(time: string): string {
  return time.slice(0, 5);
}

export function timeRange(start: string, end: string): string {
  return `${hm(start)} – ${hm(end)}`;
}

export const WEEK_ORDER = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"] as const;
