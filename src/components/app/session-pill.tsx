import { FlaskConical, Presentation } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Small secondary pill showing whether a slot is a Lecture or a Lab.
 * Distinguished by icon + border style, not by colour alone.
 */
export function SessionPill({
  sessionType,
  className,
}: {
  sessionType?: string | null | undefined;
  className?: string;
}) {
  if (!sessionType) return null;
  const isLab = sessionType.toLowerCase() === "lab";
  const Icon = isLab ? FlaskConical : Presentation;
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium text-muted-foreground",
        isLab ? "border-dashed border-foreground/40" : "border-border",
        className,
      )}
    >
      <Icon className="size-3" aria-hidden />
      {isLab ? "Lab" : "Lecture"}
    </span>
  );
}
