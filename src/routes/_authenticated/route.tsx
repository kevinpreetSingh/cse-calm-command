import { createFileRoute, Link, Outlet, redirect } from "@tanstack/react-router";
import { CalendarCheck, CalendarDays, GraduationCap, Home } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/auth" });
    return { user: data.user };
  },
  component: AppLayout,
});

const items = [
  { to: "/", label: "Home", Icon: Home },
  { to: "/attendance/today", label: "Attendance", Icon: CalendarCheck },
  { to: "/timetable", label: "Timetable", Icon: CalendarDays },
  { to: "/academics", label: "Academics", Icon: GraduationCap },
] as const;

function AppLayout() {
  return (
    <div className="min-h-screen bg-background">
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
