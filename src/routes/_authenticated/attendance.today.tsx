import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, History, X } from "lucide-react";
import { toast } from "sonner";
import { EmptyState, LoadingBlock, PageBody, PageHeader } from "@/components/app/page";
import {
  fetchTodayAttendance,
  setAttendanceStatus,
  type AttendanceRow,
  type AttendanceStatus,
} from "@/lib/academics";
import { friendlyDate, istToday, timeRange } from "@/lib/ist";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/attendance/today")({
  head: () => ({
    meta: [
      { title: "Today's Attendance — Semester 3" },
      { name: "description", content: "Mark yourself present or absent for today's classes." },
      { property: "og:title", content: "Today's Attendance — Semester 3" },
      {
        property: "og:description",
        content: "Mark yourself present or absent for today's classes.",
      },
    ],
  }),
  component: TodayPage,
});

function TodayPage() {
  const queryClient = useQueryClient();
  const today = istToday();
  const key = ["attendance", "today", today];

  const query = useQuery({ queryKey: key, queryFn: fetchTodayAttendance });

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
    },
  });

  return (
    <>
      <PageHeader
        title={friendlyDate(today)}
        subtitle="Tap to mark each class"
        action={
          <Link
            to="/attendance/history"
            aria-label="Attendance history"
            className="flex size-11 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <History className="size-5" />
          </Link>
        }
      />
      <PageBody>
        {query.isPending ? <LoadingBlock /> : null}
        {query.isError ? (
          <EmptyState>Could not load today's classes. Pull down to retry.</EmptyState>
        ) : null}
        {query.data && query.data.rows.length === 0 ? (
          <EmptyState>No classes scheduled today. Enjoy the break.</EmptyState>
        ) : null}

        <div className="space-y-3">
          {query.data?.rows.map((row) => (
            <article key={row.id} className="rounded-2xl border border-border bg-card p-4">
              <p className="text-sm font-medium tabular-nums text-muted-foreground">
                {timeRange(row.start_time, row.end_time)}
              </p>
              <h2 className="mt-1 text-lg leading-snug font-semibold">
                {row.subjects?.name ?? "Class"}
              </h2>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <MarkButton
                  tone="present"
                  selected={row.status === "Present"}
                  onClick={() => mutation.mutate({ id: row.id, status: "Present" })}
                />
                <MarkButton
                  tone="absent"
                  selected={row.status === "Absent"}
                  onClick={() => mutation.mutate({ id: row.id, status: "Absent" })}
                />
              </div>
            </article>
          ))}
        </div>
      </PageBody>
    </>
  );
}

function MarkButton({
  tone,
  selected,
  onClick,
}: {
  tone: "present" | "absent";
  selected: boolean;
  onClick: () => void;
}) {
  const label = tone === "present" ? "Present" : "Absent";
  const Icon = tone === "present" ? Check : X;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cn(
        "flex min-h-[52px] items-center justify-center gap-2 rounded-xl border text-base font-semibold transition-colors",
        selected
          ? tone === "present"
            ? "border-present bg-present text-present-foreground"
            : "border-absent bg-absent text-absent-foreground"
          : "border-border bg-background text-muted-foreground hover:bg-muted",
      )}
    >
      {selected ? <Icon className="size-5" aria-hidden /> : null}
      {label}
    </button>
  );
}
