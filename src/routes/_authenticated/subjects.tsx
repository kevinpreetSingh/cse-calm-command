import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { LoadingBlock, PageBody, PageHeader } from "@/components/app/page";
import { fetchSubjects } from "@/lib/academics";

export const Route = createFileRoute("/_authenticated/subjects")({
  head: () => ({
    meta: [
      { title: "Subjects — Semester 3" },
      { name: "description", content: "All eight Semester 3 CSE subjects with codes and credits." },
      { property: "og:title", content: "Subjects — Semester 3" },
      { property: "og:description", content: "All eight Semester 3 subjects with codes and credits." },
    ],
  }),
  component: SubjectsPage,
});

function SubjectsPage() {
  const subjects = useQuery({ queryKey: ["subjects"], queryFn: fetchSubjects });

  return (
    <>
      <PageHeader title="Subjects" back="/academics" />
      <PageBody>
        {subjects.isPending ? <LoadingBlock /> : null}
        <ul className="space-y-2.5">
          {subjects.data?.map((s) => (
            <li key={s.id} className="rounded-xl border border-border bg-card p-4">
              <p className="text-sm font-medium">{s.name}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {s.code ?? "Code pending"} ·{" "}
                {s.credits === null
                  ? "Credits pending"
                  : `${s.credits} ${s.credits === 1 ? "credit" : "credits"}`}{" "}
                · {s.type}
              </p>
            </li>
          ))}
        </ul>
      </PageBody>
    </>
  );
}
