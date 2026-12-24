/** Immutable membership is the boundary: dates and subject names are not a semester boundary. */
export type AttendanceScope = {
  semesterId: string;
  timetableVersionId: string;
  scheduleIds: readonly string[];
  startsOn: string;
  endsOn: string;
};

export function scopedScheduleIds(scope: AttendanceScope, date?: string): string[] {
  if (!scope.semesterId || !scope.timetableVersionId || scope.startsOn > scope.endsOn) return [];
  if (date && (date < scope.startsOn || date > scope.endsOn)) return [];
  return [...new Set(scope.scheduleIds)];
}

export function isolateAttendance<T extends { class_schedule_id: string; attendance_date: string }>(
  rows: readonly T[],
  scope: AttendanceScope,
): T[] {
  const ids = new Set(scopedScheduleIds(scope));
  return rows.filter(
    (row) => ids.has(row.class_schedule_id) && row.attendance_date >= scope.startsOn && row.attendance_date <= scope.endsOn,
  );
}

export function attendanceProjection(present: number, absent: number, target: number) {
  if (!Number.isInteger(present) || !Number.isInteger(absent) || present < 0 || absent < 0 || !Number.isFinite(target) || target <= 0 || target > 100) {
    throw new Error("Enter whole, non-negative class counts and a target from 1 to 100.");
  }
  const total = present + absent;
  const rate = target / 100;
  const required = target === 100 ? (absent > 0 ? null : 0) : Math.max(0, Math.ceil((rate * total - present) / (1 - rate) - 1e-10));
  const canMiss = total === 0 ? 0 : Math.max(0, Math.floor(present / rate - total + 1e-10));
  return { percentage: total ? Math.round(present / total * 1000) / 10 : null, required, canMiss };
}

export type VersionedSlot = { id: string; versionId: string; subjectId: string; weekday: string; start: string; end: string };
export type ClassException =
  | { kind: "cancel"; date: string; slotId: string; versionId: string }
  | { kind: "replace"; date: string; slotId: string; versionId: string; replacement: VersionedSlot }
  | { kind: "extra"; date: string; versionId: string; slot: VersionedSlot };

/** Caller passes the approved version, never mixes old and new versions. Old records stay untouched. */
export function effectiveClasses(versionId: string, date: string, weekday: string, slots: readonly VersionedSlot[], exceptions: readonly ClassException[]): VersionedSlot[] {
  const list = new Map(slots.filter(s => s.versionId === versionId && s.weekday === weekday).map(s => [s.id, s]));
  const touched = new Set<string>();
  for (const exception of exceptions.filter(e => e.versionId === versionId && e.date === date)) {
    if (exception.kind === "extra") {
      if (exception.slot.versionId !== versionId || list.has(exception.slot.id)) throw new Error("Extra class must have its own ID in the same version.");
      list.set(exception.slot.id, exception.slot);
      continue;
    }
    if (touched.has(exception.slotId)) throw new Error("Only one cancellation or replacement is allowed per occurrence.");
    touched.add(exception.slotId);
    if (!list.has(exception.slotId)) throw new Error("Exception references a class outside this version or date.");
    list.delete(exception.slotId);
    if (exception.kind === "replace") {
      if (exception.replacement.versionId !== versionId || exception.replacement.id === exception.slotId || list.has(exception.replacement.id)) throw new Error("Replacement must have its own ID in the same version.");
      list.set(exception.replacement.id, exception.replacement);
    }
  }
  return [...list.values()].sort((a,b) => a.start.localeCompare(b.start) || a.id.localeCompare(b.id));
}
