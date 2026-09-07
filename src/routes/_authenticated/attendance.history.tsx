import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { FileText, Image as ImageIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { ClassNoteEditor } from "@/components/app/class-note-editor";
import { EmptyState, LoadingBlock, PageBody, PageHeader } from "@/components/app/page";
import { SessionPill } from "@/components/app/session-pill";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  computeStats,
  fetchMarkedAttendance,
  fetchSubjects,
  type AttendanceRow,
} from "@/lib/academics";
import { fetchClassNoteFlags, workTypeFor } from "@/lib/class-notes";
import { shortDate, timeRange } from "@/lib/ist";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/attendance/history")({
  head: () => ({
    meta: [
      { title: "Attendance History — Semester 3" },
      {
        name: "description",
        content: "Per-subject attendance percentages and a full record of marked classes.",
      },
      { property: "og:title", content: "Attendance History — Semester 3" },
      {
        property: "og:description",
        content: "Per-subject attendance percentages and marked class records.",
      },
    ],
  }),
  component: HistoryPage,
});

type Filter = "All" | "Absences only" | "No Class";

function HistoryPage() {
  const [filter, setFilter] = useState<Filter>("All");
  const [subjectId, setSubjectId] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const marked = useQuery({ queryKey: ["attendance", "marked"], queryFn: fetchMarkedAttendance });
  const subjects = useQuery({ queryKey: ["subjects"], queryFn: fetchSubjects });
  const noteFlags = useQuery({ queryKey: ["class-note-flags"], queryFn: fetchClassNoteFlags });
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const stats = useMemo(() => (marked.data ? computeStats(marked.data) : undefined), [marked.data]);

  const rows = useMemo(() => {
    let list: AttendanceRow[] = marked.data ?? [];
    if (filter === "Absences only") list = list.filter((r) => r.status === "Absent");
    if (filter === "No Class") list = list.filter((r) => r.status === "No Class");
    if (subjectId !== "all") list = list.filter((r) => r.subject_id === subjectId);
    if (from) list = list.filter((r) => r.attendance_date >= from);
    if (to) list = list.filter((r) => r.attendance_date <= to);
    return list;
  }, [marked.data, filter, subjectId, from, to]);

  const tracked = subjects.data ?? [];

  return (
    <>
      <PageHeader title="Attendance" subtitle="Percentages and history" back="/attendance/today" />
      <PageBody>
        <section className="rounded-xl border border-border bg-card p-4">
          <p className="text-xs text-muted-foreground">Overall</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">
            {stats?.overall.percentage === null || stats === undefined
              ? "No attendance recorded"
              : `${stats.overall.percentage}%`}
          </p>
          {stats && (stats.overall.recorded > 0 || stats.overall.noClass > 0) ? (
            <p className="mt-1 text-xs text-muted-foreground">
              {stats.overall.present} present · {stats.overall.absent} absent ·{" "}
              {stats.overall.noClass} no class
            </p>
          ) : null}
          <p className="mt-2 text-xs text-muted-foreground">
            Percentage counts present and absent classes only — cancelled and unmarked classes are
            excluded.
          </p>
        </section>

        <h2 className="mt-6 mb-3 text-sm font-semibold text-muted-foreground">By subject</h2>
        <div className="space-y-2.5">
          {tracked.map((s) => {
            const st = stats?.bySubject.find((x) => x.subjectId === s.id);
            return (
              <div key={s.id} className="rounded-xl border border-border bg-card p-4">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="min-w-0 text-sm font-medium">{s.name}</p>
                  <p className="shrink-0 text-base font-semibold tabular-nums">
                    {st && st.percentage !== null ? `${st.percentage}%` : "—"}
                  </p>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {st && (st.recorded > 0 || st.noClass > 0)
                    ? `${st.present} present · ${st.absent} absent · ${st.noClass} no class`
                    : "No attendance recorded"}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Target {s.target_attendance_percentage}%
                </p>
              </div>
            );
          })}
        </div>

        <h2 className="mt-8 mb-3 text-sm font-semibold text-muted-foreground">Records</h2>
        <div className="mb-3 flex gap-2">
          {(["All", "Absences only", "No Class"] as Filter[]).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={cn(
                "min-h-[44px] rounded-full border px-4 text-sm font-medium transition-colors",
                filter === f
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background text-muted-foreground",
              )}
            >
              {f}
            </button>
          ))}
        </div>
        <div className="mb-4 space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="subject">Subject</Label>
            <select
              id="subject"
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm"
            >
              <option value="all">All subjects</option>
              {tracked.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="from">From</Label>
              <Input
                id="from"
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                className="h-11"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="to">To</Label>
              <Input
                id="to"
                type="date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                className="h-11"
              />
            </div>
          </div>
        </div>

        {marked.isPending ? <LoadingBlock /> : null}
        {marked.data && rows.length === 0 ? (
          <EmptyState>No attendance recorded for this selection.</EmptyState>
        ) : null}
        <ul className="space-y-2">
          {rows.map((r) => {
            const flag = noteFlags.data?.[r.id];
            const workType = workTypeFor(r.status);
            return (
              <li key={r.id} className="rounded-xl border border-border bg-card px-4 py-3">
                <div
                  className={cn(
                    "flex items-center justify-between gap-3",
                    workType ? "cursor-pointer" : undefined,
                  )}
                  role={workType ? "button" : undefined}
                  tabIndex={workType ? 0 : undefined}
                  onClick={() => {
                    if (workType) setExpandedId(expandedId === r.id ? null : r.id);
                  }}
                  onKeyDown={(e) => {
                    if (workType && (e.key === "Enter" || e.key === " ")) {
                      e.preventDefault();
                      setExpandedId(expandedId === r.id ? null : r.id);
                    }
                  }}
                >
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 truncate text-sm font-medium">
                      <span className="truncate">{r.subjects?.name ?? "Class"}</span>
                      {flag?.hasNote ? (
                        <FileText
                          className="size-3.5 shrink-0 text-muted-foreground"
                          aria-label="Has a work log"
                        />
                      ) : null}
                      {flag?.hasPhotos ? (
                        <ImageIcon
                          className="size-3.5 shrink-0 text-muted-foreground"
                          aria-label="Has photos"
                        />
                      ) : null}
                    </p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs tabular-nums text-muted-foreground">
                      <span>
                        {shortDate(r.attendance_date)} · {timeRange(r.start_time, r.end_time)}
                      </span>
                      <SessionPill sessionType={r.class_schedule?.session_type} />
                    </p>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 rounded-full px-2.5 py-1 text-xs font-medium",
                      r.status === "Present"
                        ? "bg-present-soft text-present"
                        : r.status === "Absent"
                          ? "bg-absent-soft text-absent"
                          : "bg-noclass-soft text-noclass",
                    )}
                  >
                    {r.status}
                  </span>
                </div>
                {workType && expandedId === r.id ? (
                  <ClassNoteEditor
                    attendanceId={r.id}
                    classScheduleId={r.class_schedule_id}
                    subjectId={r.subject_id}
                    date={r.attendance_date}
                    workType={workType}
                    open
                    onOpenChange={(o) => setExpandedId(o ? r.id : null)}
                  />
                ) : null}
              </li>
            );
          })}
        </ul>
      </PageBody>
    </>
  );
}
