import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { LoadingBlock, PageBody, PageHeader } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { fetchSubjects, setSubjectTarget } from "@/lib/academics";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({
    meta: [
      { title: "Settings — Semester 3" },
      { name: "description", content: "Attendance targets and account preferences." },
      { property: "og:title", content: "Settings — Semester 3" },
      { property: "og:description", content: "Attendance targets and account preferences." },
    ],
  }),
  component: SettingsPage,
});

function SettingsPage() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const subjects = useQuery({ queryKey: ["subjects"], queryFn: fetchSubjects });

  const update = useMutation({
    mutationFn: ({ id, target }: { id: string; target: number }) => setSubjectTarget(id, target),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["subjects"] }),
  });

  return (
    <>
      <PageHeader title="Settings" back="/academics" />
      <PageBody>
        <h2 className="mb-3 text-sm font-semibold text-muted-foreground">
          Attendance targets (%)
        </h2>
        {subjects.isLoading ? (
          <LoadingBlock />
        ) : (
          <ul className="space-y-2">
            {(subjects.data ?? []).map((s) => (
              <li
                key={s.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-3.5 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{s.name}</p>
                  <p className="text-xs text-muted-foreground">{s.code}</p>
                </div>
                <Input
                  type="number"
                  min={0}
                  max={100}
                  className="w-20 text-right tabular-nums"
                  defaultValue={s.target_attendance_percentage}
                  onBlur={(e) => {
                    const target = Number(e.target.value);
                    if (Number.isFinite(target) && target !== s.target_attendance_percentage) {
                      update.mutate({ id: s.id, target });
                    }
                  }}
                />
              </li>
            ))}
          </ul>
        )}

        <Button
          variant="outline"
          className="mt-8 w-full"
          onClick={async () => {
            await supabase.auth.signOut();
            navigate({ to: "/auth" });
          }}
        >
          Sign out
        </Button>
      </PageBody>
    </>
  );
}
