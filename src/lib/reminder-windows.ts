/**
 * Pure time math for push reminders. All "wall clock" values are Asia/Kolkata
 * (UTC+05:30, no daylight saving), so we convert by a fixed offset.
 */
const IST_OFFSET_MIN = 5 * 60 + 30;

export const CLASS_WINDOW_MIN = { from: 55, to: 70 } as const;
export const TASK_WINDOW_MIN = { from: 23 * 60, to: 25 * 60 } as const;

/** Epoch ms for an IST wall-clock date ("yyyy-mm-dd") + time ("HH:MM[:SS]"). */
export function istToEpoch(date: string, time = "00:00:00"): number {
  const [y = 1970, m = 1, d = 1] = date.split("-").map(Number);
  const [hh = 0, mm = 0, ss = 0] = time.split(":").map(Number);
  return Date.UTC(y, m - 1, d, hh, mm, ss) - IST_OFFSET_MIN * 60_000;
}

/** IST calendar date for an epoch ms, offset by whole days. */
export function istDate(nowMs: number, addDays = 0): string {
  const dt = new Date(nowMs + IST_OFFSET_MIN * 60_000 + addDays * 86_400_000);
  return dt.toISOString().slice(0, 10);
}

function minutesUntil(nowMs: number, targetMs: number): number {
  return (targetMs - nowMs) / 60_000;
}

/** True when a class starting at date+start_time is 55–70 minutes away. */
export function classDueForReminder(nowMs: number, date: string, startTime: string): boolean {
  const m = minutesUntil(nowMs, istToEpoch(date, startTime));
  return m >= CLASS_WINDOW_MIN.from && m <= CLASS_WINDOW_MIN.to;
}

/**
 * Tasks without a time: remind when the due date is tomorrow (IST).
 * Tasks with a time: remind when the due moment is 23–25 hours away.
 */
export function taskDueForReminder(
  nowMs: number,
  dueDate: string,
  dueTime: string | null,
): boolean {
  if (!dueTime) return dueDate === istDate(nowMs, 1);
  const m = minutesUntil(nowMs, istToEpoch(dueDate, dueTime));
  return m >= TASK_WINDOW_MIN.from && m <= TASK_WINDOW_MIN.to;
}
