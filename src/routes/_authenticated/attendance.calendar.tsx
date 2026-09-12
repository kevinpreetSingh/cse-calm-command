import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { CalendarOff, Check, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ClassNoteEditor } from "@/components/app/class-note-editor";
import { EmptyState, LoadingBlock, PageBody, PageHeader } from "@/components/app/page";
import { SessionPill } from "@/components/app/session-pill";
import { Calendar } from "@/components/ui/calendar";
import {
  fetchAttendanceForDate,
  setAttendanceStatus,
  type AttendanceRow,
  type AttendanceStatus,
} from "@/lib/academics";
import { workTypeFor } from "@/lib/class-notes";
import { friendlyDate, istToday, timeRange } from "@/lib/ist";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/attendance/calendar")({
  head: () => ({
    meta: [
      { title: "Edit Past Attendance — Semester 3" },
      { name: "description", content: "Pick a past date and mark attendance for its classes." },
      { property: "og:title", content: "Edit Past Attendance — Semester 3" },
      {
        property: "og:description",
        content: "Pick a past date and mark attendance for its classes.",
      },
    ],
  }),
  component: CalendarPage,
});

function isoFromDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function dateFromIso(iso: string): Date {
  const [y = 1970, m = 1, d = 1] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function CalendarPage() {
  const queryClient = useQueryClient();
  const today = istToday();
  const [selected, setSelected] = useState<string>(today);
  const key = ["attendance", "date", selected];

  const [expandedId, setExpandedId] = useState<string | null>(null);

  const query = useQuery({
    queryKey: key,
    queryFn: () => fetchAttendanceForDate(selected),
  });

  const mutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: AttendanceStatus }) =>
      setAttendanceStatus(id, status),
    onMutate: async ({ id, status }) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<{ date: string; rows: AttendanceRow[] }>(key);
      queryClient.setQueryData<{ date: string; rows: AttendanceRow[] }>(key, (old) =>
        old ? { ...old, rows: old.rows.map((r) => (r.id === id ? { ...r, status } : r)) } : old,
      );
      return { previous };
    },
    onError: (error, _vars, ctx) => {
      if (ctx?.previous) queryClient.setQueryData(key, ctx.previous);
      toast.error(error instanceof Error ? error.message : "Could not save. Please try again.");
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["attendance", "marked"] });
      void queryClient.invalidateQueries({ queryKey: ["attendance", "today"] });
    },
  });

  return (
    <>
      <PageHeader
        title={friendlyDate(selected)}
        subtitle={selected === today ? "Today" : "Editing past attendance"}
        back="/attendance/today"
      />
      <PageBody>
        <div className="mb-4 flex justify-center rounded-2xl border border-border bg-card p-2">
          <Calendar
            mode="single"
            selected={dateFromIso(selected)}
            onSelect={(d) => {
              if (d) setSelected(isoFromDate(d));
            }}
            disabled={{ after: dateFromIso(today) }}
            className="pointer-events-auto p-3"
          />
        </div>

        {query.isPending ? <LoadingBlock /> : null}
        {query.isError ? (
          <EmptyState>Could not load classes for this date. Please retry.</EmptyState>
        ) : null}
        {query.data && query.data.rows.length === 0 ? (
          <EmptyState>No classes scheduled on this day.</EmptyState>
        ) : null}

        <div className="space-y-3">
          {query.data?.rows.map((row) => (
            <article key={row.id} className="rounded-2xl border border-border bg-card p-4">
              <div className="flex items-center gap-2">
                <p className="text-sm font-medium tabular-nums text-muted-foreground">
                  {timeRange(row.start_time, row.end_time)}
                </p>
                <SessionPill sessionType={row.class_schedule?.session_type} />
              </div>
              <h2 className="mt-1 text-lg leading-snug font-semibold">
                {row.subjects?.name ?? "Class"}
              </h2>
              <div className="mt-4 grid grid-cols-3 gap-2">
                {(["Present", "Absent", "No Class"] as const).map((tone) => (
                  <MarkButton
                    key={tone}
                    tone={tone}
                    selected={row.status === tone}
                    onClick={() => {
                      mutation.mutate({ id: row.id, status: tone });
                      setExpandedId(tone === "No Class" ? null : row.id);
                    }}
                  />
                ))}
              </div>
              {workTypeFor(row.status) ? (
                <ClassNoteEditor
                  attendanceId={row.id}
                  classScheduleId={row.class_schedule_id}
                  subjectId={row.subject_id}
                  date={row.attendance_date}
                  workType={workTypeFor(row.status)!}
                  open={expandedId === row.id}
                  onOpenChange={(o) => setExpandedId(o ? row.id : null)}
                />
              ) : null}
            </article>
          ))}
        </div>
      </PageBody>
    </>
  );
}

const TONES = {
  Present: {
    Icon: Check,
    selected: "border-present bg-present text-present-foreground",
  },
  Absent: {
    Icon: X,
    selected: "border-absent bg-absent text-absent-foreground",
  },
  "No Class": {
    Icon: CalendarOff,
    selected: "border-noclass bg-noclass text-noclass-foreground",
  },
} as const;

function MarkButton({
  tone,
  selected,
  onClick,
}: {
  tone: "Present" | "Absent" | "No Class";
  selected: boolean;
  onClick: () => void;
}) {
  const { Icon, selected: selectedClass } = TONES[tone];
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cn(
        "flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-xl border px-1 text-sm font-semibold transition-colors",
        selected
          ? selectedClass
          : "border-border bg-background text-muted-foreground hover:bg-muted",
      )}
    >
      <Icon className="size-4" aria-hidden />
      <span className="leading-none">{tone}</span>
    </button>
  );
}
