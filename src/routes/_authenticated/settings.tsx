import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { LoadingBlock, PageBody, PageHeader } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { Switch } from "@/components/ui/switch";
import { fetchSubjects, setSubjectTarget } from "@/lib/academics";
import { currentSubscription, disableReminders, enableReminders, pushSupported } from "@/lib/push";
import { useEffect, useState } from "react";
import { toast } from "sonner";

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
        <RemindersToggle />
        <h2 className="mb-3 text-sm font-semibold text-muted-foreground">Attendance targets (%)</h2>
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

function RemindersToggle() {
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [supported, setSupported] = useState(true);
  useEffect(() => {
    setSupported(pushSupported());
    void currentSubscription().then((s) => setOn(!!s));
  }, []);

  return (
    <div className="mb-6 flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-3.5 py-3">
      <div className="min-w-0">
        <label htmlFor="reminders" className="text-sm font-medium">
          Class & deadline reminders
        </label>
        <p className="text-xs text-muted-foreground">
          {supported
            ? "1 hour before each class, 24 hours before each deadline."
            : "Not supported here. On iPhone, add the app to your Home Screen first."}
        </p>
      </div>
      <Switch
        id="reminders"
        checked={on}
        disabled={busy}
        onCheckedChange={async (next) => {
          setBusy(true);
          try {
            if (next) await enableReminders();
            else await disableReminders();
            setOn(next);
            toast.success(next ? "Reminders on" : "Reminders off");
          } catch (e) {
            toast.error(e instanceof Error ? e.message : "Could not change reminders.");
          } finally {
            setBusy(false);
          }
        }}
      />
    </div>
  );
}
