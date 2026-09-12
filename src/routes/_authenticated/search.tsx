import { useQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { EmptyState, PageBody, PageHeader } from "@/components/app/page";
import { Input } from "@/components/ui/input";
import { fetchLabTasks, fetchNotes, fetchSubjects, fetchSyllabus } from "@/lib/academics";

export const Route = createFileRoute("/_authenticated/search")({
  head: () => ({
    meta: [
      { title: "Search Academics — Semester 3" },
      {
        name: "description",
        content: "Search subjects, syllabus topics, lab tasks and notes in one place.",
      },
      { property: "og:title", content: "Search Academics — Semester 3" },
      {
        property: "og:description",
        content: "Search subjects, syllabus topics, lab tasks and notes.",
      },
    ],
  }),
  component: SearchPage,
});

type Result = {
  key: string;
  kind: "Subject" | "Syllabus" | "Lab" | "Note";
  title: string;
  hint: string;
  go: () => void;
};

function SearchPage() {
  const navigate = useNavigate();
  const [q, setQ] = useState("");

  const subjects = useQuery({ queryKey: ["subjects"], queryFn: fetchSubjects });
  const syllabus = useQuery({ queryKey: ["syllabus"], queryFn: fetchSyllabus });
  const labs = useQuery({ queryKey: ["lab-tasks"], queryFn: fetchLabTasks });
  const notes = useQuery({ queryKey: ["notes"], queryFn: fetchNotes });

  const results = useMemo<Result[]>(() => {
    const term = q.trim().toLowerCase();
    if (term.length === 0) return [];
    const has = (...parts: (string | null | undefined)[]) =>
      parts.some((p) => (p ?? "").toLowerCase().includes(term));
    const subjectName = (id: string | null) =>
      subjects.data?.find((s) => s.id === id)?.name ?? "Subject";

    const out: Result[] = [];

    for (const s of subjects.data ?? []) {
      if (has(s.name, s.code)) {
        out.push({
          key: `subject-${s.id}`,
          kind: "Subject",
          title: s.name,
          hint: `${s.code ?? "Code pending"} · ${s.type}`,
          go: () => void navigate({ to: "/subjects" }),
        });
      }
    }
    for (const t of syllabus.data ?? []) {
      if (has(t.topic, t.unit_module)) {
        out.push({
          key: `syllabus-${t.id}`,
          kind: "Syllabus",
          title: t.topic,
          hint: `${subjectName(t.subject_id)} · ${t.unit_module}`,
          go: () => void navigate({ to: "/syllabus", search: { subject: t.subject_id } }),
        });
      }
    }
    for (const t of labs.data ?? []) {
      if (has(t.title)) {
        out.push({
          key: `lab-${t.id}`,
          kind: "Lab",
          title: `${t.task_number}. ${t.title}`,
          hint: subjectName(t.subject_id),
          go: () => void navigate({ to: "/labs", search: { subject: t.subject_id } }),
        });
      }
    }
    for (const n of notes.data ?? []) {
      if (has(n.title, n.description, n.topic)) {
        out.push({
          key: `note-${n.id}`,
          kind: "Note",
          title: n.title,
          hint: `${n.resource_type}${n.topic ? ` · ${n.topic}` : ""}`,
          go: () => void navigate({ to: "/notes" }),
        });
      }
    }
    return out.slice(0, 60);
  }, [q, subjects.data, syllabus.data, labs.data, notes.data, navigate]);

  return (
    <>
      <PageHeader title="Search" back="/academics" />
      <PageBody>
        <Input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search subjects, topics, lab tasks, notes"
          aria-label="Search academics"
          className="mb-4 h-11"
        />
        {q.trim().length === 0 ? (
          <EmptyState>Start typing to search across subjects, syllabus, labs and notes.</EmptyState>
        ) : results.length === 0 ? (
          <EmptyState>No matches for “{q.trim()}”.</EmptyState>
        ) : (
          <ul className="space-y-2">
            {results.map((r) => (
              <li key={r.key}>
                <button
                  type="button"
                  onClick={r.go}
                  className="flex w-full items-start gap-3 rounded-xl border border-border bg-card px-3.5 py-3 text-left transition-colors hover:bg-muted"
                >
                  <span className="mt-0.5 shrink-0 rounded-full border border-border px-2 py-0.5 text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
                    {r.kind}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm">{r.title}</span>
                    <span className="block truncate text-xs text-muted-foreground">{r.hint}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </PageBody>
    </>
  );
}
