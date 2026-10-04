import { describe, expect, it } from "vitest";
import { classDueForReminder, istDate, istToEpoch, taskDueForReminder } from "./reminder-windows";

// 2026-10-07 09:00 IST == 03:30 UTC
const at = (time: string, date = "2026-10-07") => istToEpoch(date, time);

describe("class 1-hour reminder window (55–70 min before start, IST)", () => {
  it("fires 60 minutes before a 10:40 class", () => {
    expect(classDueForReminder(at("09:40"), "2026-10-07", "10:40:00")).toBe(true);
  });
  it("fires at exactly 55 and 70 minutes", () => {
    expect(classDueForReminder(at("09:45"), "2026-10-07", "10:40:00")).toBe(true);
    expect(classDueForReminder(at("09:30"), "2026-10-07", "10:40:00")).toBe(true);
  });
  it("does not fire 54 or 71 minutes before", () => {
    expect(classDueForReminder(at("09:46"), "2026-10-07", "10:40:00")).toBe(false);
    expect(classDueForReminder(at("09:29"), "2026-10-07", "10:40:00")).toBe(false);
  });
  it("every 15-minute cron tick catches each class exactly within the window", () => {
    const start = "10:40:00";
    const ticks = ["09:15", "09:30", "09:45", "10:00"].filter((t) =>
      classDueForReminder(at(t), "2026-10-07", start),
    );
    expect(ticks.length).toBeGreaterThanOrEqual(1);
  });
});

describe("task 24-hour reminder", () => {
  it("date-only task due tomorrow (IST) fires", () => {
    // 23:00 IST on 7 Oct is still 7 Oct in IST although 17:30 UTC
    expect(istDate(at("23:00"))).toBe("2026-10-07");
    expect(taskDueForReminder(at("23:00"), "2026-10-08", null)).toBe(true);
  });
  it("date-only task due today or in two days does not fire", () => {
    expect(taskDueForReminder(at("10:00"), "2026-10-07", null)).toBe(false);
    expect(taskDueForReminder(at("10:00"), "2026-10-09", null)).toBe(false);
  });
  it("timed task fires between 23 and 25 hours ahead only", () => {
    expect(taskDueForReminder(at("10:00"), "2026-10-08", "10:00:00")).toBe(true);
    expect(taskDueForReminder(at("10:00"), "2026-10-08", "09:00:00")).toBe(true);
    expect(taskDueForReminder(at("10:00"), "2026-10-08", "11:00:00")).toBe(true);
    expect(taskDueForReminder(at("10:00"), "2026-10-08", "08:59:00")).toBe(false);
    expect(taskDueForReminder(at("10:00"), "2026-10-08", "11:01:00")).toBe(false);
  });
});
