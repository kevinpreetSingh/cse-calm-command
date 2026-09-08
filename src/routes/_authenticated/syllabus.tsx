import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { EmptyState, InfoBanner, LoadingBlock, PageBody, PageHeader } from "@/components/app/page";
import { PROGRESS_STATUSES, StatusPill } from "@/components/app/status-pill";
import type { ProgressStatus } from "@/lib/academics";
import { fetchSubjects, fetchSyllabus, setTopicStatus } from "@/lib/academics";

export const Route = createFileRoute("/_authenticated/syllabus")({
  validateSearch: (search: Record<string, unknown>) => ({
    subject: typeof search["subject"] === "string" ? (search["subject"] as string) : "",
  }),
  head: () => ({
    meta: [
      { title: "Syllabus — Semester 3" },
      { name: "description", content: "Track syllabus topic progress module by module." },
      { property: "og:title", content: "Syllabus — Semester 3" },
      { property: "og:description", content: "Track syllabus topic progress module by module." },
    ],
  }),
  component: SyllabusPage,
});

function SyllabusPage() {
  const qc = useQueryClient();
  const { subject: subjectParam } = Route.useSearch();
  const subjects = useQuery({ queryKey: ["subjects"], queryFn: fetchSubjects });
  const topics = useQuery({ queryKey: ["syllabus"], queryFn: fetchSyllabus });
  const [subjectId, setSubjectId] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: ProgressStatus }) =>
      setTopicStatus(id, status),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["syllabus"] }),
  });

  const active = subjectId ?? (subjectParam || null) ?? subjects.data?.[0]?.id ?? null;
  const activeSubject = subjects.data?.find((s) => s.id === active);
  const rows = (topics.data ?? []).filter((t) => t.subject_id === active);
  const modules = [...new Set(rows.map((r) => r.unit_module))];
  const completed = rows.filter((r) => r.status === "Completed").length;


  return (
    <>
      <PageHeader title="Syllabus" back="/academics" />
      <PageBody>
        {activeSubject?.code === "BTCS302-18" ? (
          <InfoBanner>
            Object Oriented Programming syllabus is only partially sourced — verify remaining units
            against your handbook.
          </InfoBanner>
        ) : null}

        <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
          {(subjects.data ?? []).map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSubjectId(s.id)}
              className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                s.id === active
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground"
              }`}
            >
              {s.code}
            </button>
          ))}
        </div>

        {rows.length > 0 ? (
          <p className="mb-4 -mt-2 text-xs text-muted-foreground">
            {completed} of {rows.length} topics completed
          </p>
        ) : null}


        {topics.isLoading ? (
          <LoadingBlock />
        ) : rows.length === 0 ? (
          <EmptyState>No syllabus topics recorded for this subject yet.</EmptyState>
        ) : (
          <div className="space-y-6">
            {modules.map((mod) => (
              <section key={mod}>
                <h2 className="mb-2 text-sm font-semibold text-muted-foreground">{mod}</h2>
                <ul className="space-y-2">
                  {rows
                    .filter((r) => r.unit_module === mod)
                    .map((r) => (
                      <li
                        key={r.id}
                        className="rounded-xl border border-border bg-card px-3.5 py-3"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <p className="text-sm">{r.topic}</p>
                          <StatusPill status={r.status} />
                        </div>
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          {PROGRESS_STATUSES.map((s) => (
                            <button
                              key={s}
                              type="button"
                              disabled={mutation.isPending}
                              onClick={() => mutation.mutate({ id: r.id, status: s })}
                              className={`rounded-lg border px-2.5 py-1 text-xs transition-colors ${
                                r.status === s
                                  ? "border-primary text-primary"
                                  : "border-border text-muted-foreground hover:bg-muted"
                              }`}
                            >
                              {s}
                            </button>
                          ))}
                        </div>
                      </li>
                    ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </PageBody>
    </>
  );
}
