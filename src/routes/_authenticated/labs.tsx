import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { EmptyState, InfoBanner, LoadingBlock, PageBody, PageHeader } from "@/components/app/page";
import { PROGRESS_STATUSES, StatusPill } from "@/components/app/status-pill";
import type { ProgressStatus } from "@/lib/academics";
import { fetchLabTasks, fetchSubjects, setLabTaskStatus } from "@/lib/academics";

export const Route = createFileRoute("/_authenticated/labs")({
  validateSearch: (search: Record<string, unknown>) => ({
    subject: typeof search["subject"] === "string" ? (search["subject"] as string) : "",
  }),
  head: () => ({
    meta: [
      { title: "Labs — Semester 3" },
      {
        name: "description",
        content: "Track lab task progress for OOP, DSA, DE and IT Workshop labs.",
      },
      { property: "og:title", content: "Labs — Semester 3" },
      { property: "og:description", content: "Track lab task progress across lab subjects." },
    ],
  }),
  component: LabsPage,
});

function LabsPage() {
  const qc = useQueryClient();
  const { subject: subjectParam } = Route.useSearch();
  const subjects = useQuery({ queryKey: ["subjects"], queryFn: fetchSubjects });
  const tasks = useQuery({ queryKey: ["lab-tasks"], queryFn: fetchLabTasks });
  const [subjectId, setSubjectId] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: ProgressStatus }) =>
      setLabTaskStatus(id, status),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["lab-tasks"] }),
  });

  const labSubjects = (subjects.data ?? []).filter((s) => s.type === "Lab");
  const active = subjectId ?? (subjectParam || null) ?? labSubjects[0]?.id ?? null;
  const activeSubject = labSubjects.find((s) => s.id === active);
  const rows = (tasks.data ?? []).filter((t) => t.subject_id === active);
  const code = activeSubject?.code ?? "";
  const completed = rows.filter((t) => t.status === "Completed").length;


  return (
    <>
      <PageHeader title="Labs" back="/academics" />
      <PageBody>
        {code === "BTCS303-18" ? (
          <InfoBanner>
            Only DSA lab tasks 14–20 are sourced. Tasks 1–13 were not available in the manual and are
            not listed yet.
          </InfoBanner>
        ) : null}
        {activeSubject?.name === "IT Workshop" ? (
          <InfoBanner>
            No IT Workshop task list has been supplied yet, so no tasks are listed. Attendance is
            still tracked normally.
          </InfoBanner>
        ) : null}
        {code === "BTES302-18" ? (
          <InfoBanner>
            No Digital Electronics lab manual was available, so no tasks are listed yet.
          </InfoBanner>
        ) : null}

        <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
          {labSubjects.map((s) => (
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
              {s.code ?? s.name}
            </button>
          ))}
        </div>

        {rows.length > 0 ? (
          <p className="mb-4 -mt-2 text-xs text-muted-foreground">
            {completed} of {rows.length} tasks completed
          </p>
        ) : null}


        {tasks.isLoading ? (
          <LoadingBlock />
        ) : rows.length === 0 ? (
          <EmptyState>No lab tasks recorded for this lab yet.</EmptyState>
        ) : (
          <ul className="space-y-2">
            {rows.map((t) => (
              <li key={t.id} className="rounded-xl border border-border bg-card px-3.5 py-3">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm">
                    <span className="text-muted-foreground tabular-nums">{t.task_number}.</span>{" "}
                    {t.title}
                  </p>
                  <StatusPill status={t.status} />
                </div>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {PROGRESS_STATUSES.map((s) => (
                    <button
                      key={s}
                      type="button"
                      disabled={mutation.isPending}
                      onClick={() => mutation.mutate({ id: t.id, status: s })}
                      className={`rounded-lg border px-2.5 py-1 text-xs transition-colors ${
                        t.status === s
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
        )}
      </PageBody>
    </>
  );
}
