import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { EmptyState, LoadingBlock, PageBody, PageHeader } from "@/components/app/page";
import { SessionPill } from "@/components/app/session-pill";
import { fetchSchedule } from "@/lib/academics";
import { timeRange, WEEK_ORDER } from "@/lib/ist";

export const Route = createFileRoute("/_authenticated/timetable")({
  head: () => ({
    meta: [
      { title: "Weekly Timetable — Semester 3" },
      {
        name: "description",
        content: "Monday to Friday class timetable for BTech CSE Semester 3.",
      },
      { property: "og:title", content: "Weekly Timetable — Semester 3" },
      { property: "og:description", content: "Monday to Friday class timetable." },
    ],
  }),
  component: TimetablePage,
});

function TimetablePage() {
  const schedule = useQuery({ queryKey: ["schedule"], queryFn: fetchSchedule });

  return (
    <>
      <PageHeader title="Weekly timetable" subtitle="Monday to Friday" />
      <PageBody>
        {schedule.isPending ? <LoadingBlock /> : null}
        {schedule.isError ? <EmptyState>Could not load the timetable.</EmptyState> : null}
        <div className="space-y-6">
          {schedule.data
            ? WEEK_ORDER.map((day) => {
                const rows = schedule.data.filter((r) => r.weekday === day);
                return (
                  <section key={day}>
                    <h2 className="mb-2 text-sm font-semibold">{day}</h2>
                    {rows.length === 0 ? (
                      <p className="text-sm text-muted-foreground">No classes.</p>
                    ) : (
                      <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
                        {rows.map((r) => (
                          <li key={r.id} className="flex gap-3 px-4 py-3">
                            <span className="w-28 shrink-0 text-sm tabular-nums text-muted-foreground">
                              {timeRange(r.start_time, r.end_time)}
                            </span>
                            <span className="flex min-w-0 flex-wrap items-center gap-2">
                              <span className="text-sm font-medium">
                                {r.subjects?.name ?? "Class"}
                              </span>
                              <SessionPill sessionType={r.session_type} />
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                );
              })
            : null}
        </div>
      </PageBody>
    </>
  );
}
