import { createFileRoute, Link, Outlet, useNavigate } from "@tanstack/react-router";
import { CalendarCheck, CalendarDays, GraduationCap, Home } from "lucide-react";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { fetchMySubgroup, setMySubgroup, SUBGROUPS, type Subgroup } from "@/lib/academics";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  component: AppLayout,
});

const items = [
  { to: "/", label: "Home", Icon: Home },
  { to: "/attendance/today", label: "Attendance", Icon: CalendarCheck },
  { to: "/timetable", label: "Timetable", Icon: CalendarDays },
  { to: "/academics", label: "Academics", Icon: GraduationCap },
] as const;

function AppLayout() {
  const [checking, setChecking] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;

    async function verifyUser() {
      try {
        const { data, error } = await supabase.auth.getUser();
        if (!active) return;
        if (error || !data.user) {
          void navigate({ to: "/auth", replace: true });
        } else {
          setAuthenticated(true);
        }
      } catch {
        if (active) {
          void navigate({ to: "/auth", replace: true });
        }
      } finally {
        if (active) setChecking(false);
      }
    }

    void verifyUser();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (!session?.user && event === "SIGNED_OUT") {
        void navigate({ to: "/auth", replace: true });
      } else if (session?.user) {
        setAuthenticated(true);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [navigate]);

  if (checking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="size-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!authenticated) {
    return null;
  }

  return <SubgroupGate />;
}

function SubgroupGate() {
  const qc = useQueryClient();
  const sg = useQuery({ queryKey: ["my-subgroup"], queryFn: fetchMySubgroup });
  const [saving, setSaving] = useState<Subgroup | null>(null);

  if (sg.isPending) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="size-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!sg.data) {
    return (
      <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-6 bg-background px-6">
        <div>
          <h1 className="text-xl font-semibold">Which subgroup are you in?</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Your timetable and attendance follow this. You can change it later in Settings.
          </p>
        </div>
        <div className="grid gap-3">
          {SUBGROUPS.map((g) => (
            <Button
              key={g}
              size="lg"
              variant="outline"
              disabled={saving !== null}
              onClick={async () => {
                setSaving(g);
                try {
                  await setMySubgroup(g);
                  await qc.invalidateQueries();
                } finally {
                  setSaving(null);
                }
              }}
            >
              {saving === g ? "Saving…" : g}
            </Button>
          ))}
        </div>
      </main>
    );
  }

  return <Shell />;
}

function Shell() {
  return (
    <div className="min-h-screen bg-background pb-20">
      <Outlet />
      <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-background/95 backdrop-blur">
        <ul className="mx-auto flex max-w-2xl">
          {items.map(({ to, label, Icon }) => (
            <li key={to} className="flex-1">
              <Link
                to={to}
                activeOptions={{ exact: to === "/" }}
                className="flex min-h-[56px] flex-col items-center justify-center gap-1 py-2 text-[11px] font-medium text-muted-foreground transition-colors"
                activeProps={{ className: "text-primary" }}
              >
                <Icon className="size-5" aria-hidden />
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
