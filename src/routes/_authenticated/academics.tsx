import { createFileRoute, Link } from "@tanstack/react-router";
import {
  BookOpen,
  ClipboardList,
  FlaskConical,
  Layers,
  Search,
  Settings,
  StickyNote,
} from "lucide-react";
import { PageBody, PageHeader } from "@/components/app/page";

export const Route = createFileRoute("/_authenticated/academics")({
  head: () => ({
    meta: [
      { title: "Academics — Semester 3" },
      { name: "description", content: "Syllabus, labs, notes and subjects for Semester 3 CSE." },
      { property: "og:title", content: "Academics — Semester 3" },
      { property: "og:description", content: "Syllabus, labs, notes and subjects." },
    ],
  }),
  component: AcademicsPage,
});

const links = [
  { to: "/syllabus", label: "Syllabus", hint: "Topic progress by module", Icon: BookOpen },
  { to: "/labs", label: "Labs", hint: "Lab task progress", Icon: FlaskConical },
  { to: "/notes", label: "Notes", hint: "Resource library", Icon: StickyNote },
  { to: "/subjects", label: "Subjects", hint: "Codes, credits and attendance", Icon: Layers },
  { to: "/exams", label: "Exams & Assignments", hint: "Deadlines & submissions", Icon: ClipboardList },
  { to: "/settings", label: "Settings", hint: "Targets and preferences", Icon: Settings },
] as const;

function AcademicsPage() {
  return (
    <>
      <PageHeader
        title="Academics"
        action={
          <Link
            to="/search"
            aria-label="Search academics"
            className="-mr-2 flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <Search className="size-5" />
          </Link>
        }
      />

      <PageBody>
        <ul className="space-y-3">
          {links.map(({ to, label, hint, Icon }) => (
            <li key={to}>
              <Link
                to={to}
                className="flex min-h-[64px] items-center gap-3.5 rounded-xl border border-border bg-card px-4 py-3.5 transition-colors hover:bg-muted"
              >
                <Icon className="size-5 text-primary" aria-hidden />
                <span className="min-w-0">
                  <span className="block text-sm font-medium">{label}</span>
                  <span className="block text-xs text-muted-foreground">{hint}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </PageBody>
    </>
  );
}
