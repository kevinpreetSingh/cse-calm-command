import { createFileRoute, Link } from "@tanstack/react-router";
import { BookOpen, FlaskConical, Layers, Settings, StickyNote } from "lucide-react";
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
  { to: "/subjects", label: "Subjects", hint: "Codes and credits", Icon: Layers },
  { to: "/settings", label: "Settings", hint: "Targets and preferences", Icon: Settings },
] as const;

function AcademicsPage() {
  return (
    <>
      <PageHeader title="Academics" />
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
