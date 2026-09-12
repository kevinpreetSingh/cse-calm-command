import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  BookOpen,
  CalendarCheck,
  CalendarDays,
  FlaskConical,
  Layers,
  StickyNote,
} from "lucide-react";
import { PageBody, PageHeader } from "@/components/app/page";
import { computeStats, fetchMarkedAttendance, fetchSchedule } from "@/lib/academics";
import { friendlyDate, istToday, weekdayOf } from "@/lib/ist";

export const Route = createFileRoute("/_authenticated/")({
  head: () => ({
    meta: [
      { title: "Home — Semester 3 Command Center" },
      {
        name: "description",
        content: "Today's classes and overall attendance for BTech CSE Semester 3.",
      },
      { property: "og:title", content: "Home — Semester 3 Command Center" },
      {
        property: "og:description",
        content: "Today's classes and overall attendance at a glance.",
      },
    ],
  }),
  component: HomePage,
});

const academics = [
  { to: "/syllabus", label: "Syllabus", Icon: BookOpen },
  { to: "/labs", label: "Labs", Icon: FlaskConical },
  { to: "/notes", label: "Notes", Icon: StickyNote },
  { to: "/subjects", label: "Subjects", Icon: Layers },
] as const;

function HomePage() {
  const today = istToday();
  const schedule = useQuery({ queryKey: ["schedule"], queryFn: fetchSchedule });
  const marked = useQuery({ queryKey: ["attendance", "marked"], queryFn: fetchMarkedAttendance });

  const todayCount =
    schedule.data?.filter((r) => r.weekday === weekdayOf(today)).length ?? undefined;
  const overall = marked.data ? computeStats(marked.data).overall : undefined;

  return (
    <>
      <PageHeader title="Semester 3" subtitle={friendlyDate(today)} />
      <PageBody>
        <div className="grid grid-cols-2 gap-3">
          <Stat label="Classes today" value={todayCount === undefined ? "—" : String(todayCount)} />
          <Stat
            label="Overall attendance"
            value={
              overall === undefined
                ? "—"
                : overall.percentage === null
                  ? "No records"
                  : `${overall.percentage}%`
            }
          />
        </div>

        <div className="mt-4 space-y-3">
          <BigLink
            to="/attendance/today"
            Icon={CalendarCheck}
            title="Today's attendance"
            hint="Mark present or absent"
          />
          <BigLink
            to="/timetable"
            Icon={CalendarDays}
            title="Weekly timetable"
            hint="Monday to Friday"
          />
        </div>

        <h2 className="mt-8 mb-3 text-sm font-semibold text-muted-foreground">Academics</h2>
        <div className="grid grid-cols-2 gap-3">
          {academics.map(({ to, label, Icon }) => (
            <Link
              key={to}
              to={to}
              className="flex min-h-[88px] flex-col justify-between rounded-xl border border-border bg-card p-4 transition-colors hover:bg-muted"
            >
              <Icon className="size-5 text-muted-foreground" aria-hidden />
              <span className="text-sm font-medium">{label}</span>
            </Link>
          ))}
        </div>
      </PageBody>
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1.5 text-2xl font-semibold tabular-nums">{value}</p>
    </div>
  );
}

function BigLink({
  to,
  Icon,
  title,
  hint,
}: {
  to: string;
  Icon: typeof CalendarCheck;
  title: string;
  hint: string;
}) {
  return (
    <Link
      to={to}
      className="flex min-h-[64px] items-center gap-3.5 rounded-xl border border-border bg-card px-4 py-3.5 transition-colors hover:bg-muted"
    >
      <Icon className="size-5 text-primary" aria-hidden />
      <span className="min-w-0">
        <span className="block text-sm font-medium">{title}</span>
        <span className="block text-xs text-muted-foreground">{hint}</span>
      </span>
    </Link>
  );
}
