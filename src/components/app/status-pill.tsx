import { Check, Circle, CircleDot, RotateCcw } from "lucide-react";
import type { ProgressStatus } from "@/lib/academics";
import { cn } from "@/lib/utils";

const styles: Record<ProgressStatus, { className: string; Icon: typeof Check }> = {
  "Not Started": { className: "bg-muted text-muted-foreground", Icon: Circle },
  "In Progress": { className: "bg-progress-soft text-progress", Icon: CircleDot },
  Completed: { className: "bg-done-soft text-done", Icon: Check },
  Revised: { className: "bg-revised-soft text-revised", Icon: RotateCcw },
};

export function StatusPill({ status, className }: { status: ProgressStatus; className?: string }) {
  const { className: tone, Icon } = styles[status];
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium",
        tone,
        className,
      )}
    >
      <Icon className="size-3" aria-hidden />
      {status}
    </span>
  );
}

export const PROGRESS_STATUSES: ProgressStatus[] = [
  "Not Started",
  "In Progress",
  "Completed",
  "Revised",
];
