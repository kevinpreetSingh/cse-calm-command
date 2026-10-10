import { istDate } from "@/lib/reminder-windows";

export type TrendDay = { date: string; present: number; absent: number; percentage: number | null };

/**
 * Per-day attendance for the last `days` IST days ending today.
 * Only Present and Absent count; No Class and Unmarked are ignored.
 */
export function dailyTrend(
  rows: { attendance_date: string; status: string }[],
  nowMs: number,
  days = 7,
): TrendDay[] {
  const out: TrendDay[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const date = istDate(nowMs, -i);
    let present = 0;
    let absent = 0;
    for (const r of rows) {
      if (r.attendance_date !== date) continue;
      if (r.status === "Present") present++;
      else if (r.status === "Absent") absent++;
    }
    const total = present + absent;
    out.push({
      date,
      present,
      absent,
      percentage: total ? Math.round((present / total) * 1000) / 10 : null,
    });
  }
  return out;
}
