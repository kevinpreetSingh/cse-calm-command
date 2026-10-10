import { describe, expect, it } from "vitest";
import { dailyTrend } from "./trend";

// 2026-10-10 12:00 IST
const NOW = Date.UTC(2026, 9, 10, 6, 30);

describe("dailyTrend", () => {
  it("covers the last 7 IST days ending today", () => {
    const t = dailyTrend([], NOW);
    expect(t.map((d) => d.date)).toEqual([
      "2026-10-04",
      "2026-10-05",
      "2026-10-06",
      "2026-10-07",
      "2026-10-08",
      "2026-10-09",
      "2026-10-10",
    ]);
  });

  it("counts only Present and Absent", () => {
    const t = dailyTrend(
      [
        { attendance_date: "2026-10-09", status: "Present" },
        { attendance_date: "2026-10-09", status: "Present" },
        { attendance_date: "2026-10-09", status: "Absent" },
        { attendance_date: "2026-10-09", status: "No Class" },
        { attendance_date: "2026-10-09", status: "Unmarked" },
      ],
      NOW,
    );
    expect(t[5]).toEqual({ date: "2026-10-09", present: 2, absent: 1, percentage: 66.7 });
    expect(t[6]?.percentage).toBeNull();
  });
});
