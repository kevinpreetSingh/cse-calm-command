import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";
import { LoadingBlock, PageBody, PageHeader } from "@/components/app/page";
import { computeStats, fetchMarkedAttendance, fetchSubjects } from "@/lib/academics";

export const Route = createFileRoute("/_authenticated/subjects")({
  head: () => ({
    meta: [
      { title: "Subjects — Semester 3" },
      {
        name: "description",
        content: "All nine Semester 3 CSE subjects with codes, credits and attendance.",
      },
      { property: "og:title", content: "Subjects — Semester 3" },
      {
        property: "og:description",
        content: "All nine Semester 3 subjects with codes, credits and attendance.",
      },
    ],
  }),
  component: SubjectsPage,
});

function SubjectsPage() {
  const subjects = useQuery({ queryKey: ["subjects"], queryFn: fetchSubjects });
  const marked = useQuery({ queryKey: ["attendance", "marked"], queryFn: fetchMarkedAttendance });

  const statsBySubject = useMemo(() => {
    const map = new Map<string, number | null>();
    if (marked.data) {
      for (const s of computeStats(marked.data).bySubject) map.set(s.subjectId, s.percentage);
    }
    return map;
  }, [marked.data]);

  return (
    <>
      <PageHeader title="Subjects" back="/academics" />
      <PageBody>
        {subjects.isPending ? <LoadingBlock /> : null}
        <ul className="space-y-2.5">
          {subjects.data?.map((s) => {
            const pct = statsBySubject.get(s.id) ?? null;
            return (
              <li key={s.id} className="rounded-xl border border-border bg-card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{s.name}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {s.code ?? "Code pending"} ·{" "}
                      {s.credits === null
                        ? "Credits pending"
                        : `${s.credits} ${s.credits === 1 ? "credit" : "credits"}`}{" "}
                      · {s.type}
                    </p>
                  </div>
                  <p
                    className={
                      pct === null
                        ? "shrink-0 text-right text-xs text-muted-foreground"
                        : "shrink-0 text-right text-lg font-semibold tabular-nums"
                    }
                  >
                    {pct === null ? "No attendance recorded" : `${pct}%`}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      </PageBody>
    </>
  );
}
