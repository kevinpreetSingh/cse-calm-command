import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { FileText, Loader2, Paperclip, Plus, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { EmptyState, LoadingBlock, PageBody, PageHeader } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { fetchSubjects } from "@/lib/academics";
import { istToday } from "@/lib/ist";
import {
  daysLeftLabel,
  deleteTask,
  deleteTaskAttachment,
  dueLabel,
  fetchTasks,
  saveTask,
  setTaskStatus,
  signedFileUrl,
  type Task,
  type TaskAttachment,
  type TaskStatus,
  type TaskType,
} from "@/lib/tasks";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/exams")({
  head: () => ({
    meta: [
      { title: "Exams & Assignments — Semester 3" },
      { name: "description", content: "Upcoming exams, assignment deadlines and submissions." },
      { property: "og:title", content: "Exams & Assignments — Semester 3" },
      { property: "og:description", content: "Deadlines and submissions at a glance." },
    ],
  }),
  component: ExamsPage,
});

const KEY = ["tasks"];

function ExamsPage() {
  const tasks = useQuery({ queryKey: KEY, queryFn: fetchTasks });
  const [editing, setEditing] = useState<Task | "new" | null>(null);
  const today = istToday();

  return (
    <>
      <PageHeader
        title="Exams & Assignments"
        back="/academics"
        action={
          <Button size="sm" className="min-h-[44px]" onClick={() => setEditing("new")}>
            <Plus className="size-4" aria-hidden /> Add
          </Button>
        }
      />
      <PageBody>
        {editing === "new" ? <TaskForm onDone={() => setEditing(null)} /> : null}
        {tasks.isPending ? <LoadingBlock /> : null}
        {tasks.data && tasks.data.length === 0 && editing !== "new" ? (
          <EmptyState>No exams or assignments yet. Tap Add to create one.</EmptyState>
        ) : null}
        <ul className="space-y-3">
          {tasks.data?.map((t) =>
            editing !== "new" && editing?.id === t.id ? (
              <li key={t.id}>
                <TaskForm task={t} onDone={() => setEditing(null)} />
              </li>
            ) : (
              <li key={t.id}>
                <button
                  type="button"
                  onClick={() => setEditing(t)}
                  className="w-full rounded-xl border border-border bg-card px-4 py-3.5 text-left transition-colors hover:bg-muted"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p
                        className={cn(
                          "truncate text-sm font-medium",
                          t.status === "Done" && "text-muted-foreground line-through",
                        )}
                      >
                        {t.title}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {t.subjects?.name ?? "General"}
                      </p>
                    </div>
                    <TaskStatusPill status={t.status} />
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                    <span className="rounded-full bg-muted px-2 py-0.5 font-medium text-muted-foreground">
                      {t.type}
                    </span>
                    <span
                      className={cn(
                        "tabular-nums",
                        t.status === "Pending" && t.due_date < today
                          ? "font-medium text-destructive"
                          : "text-foreground",
                      )}
                    >
                      {dueLabel(t.due_date, t.due_time)}
                    </span>
                    {t.status === "Pending" ? (
                      <span className="text-muted-foreground">{daysLeftLabel(t.due_date)}</span>
                    ) : null}
                    {t.task_attachments.length ? (
                      <span className="inline-flex items-center gap-0.5 text-muted-foreground">
                        <Paperclip className="size-3" aria-hidden />
                        {t.task_attachments.length}
                      </span>
                    ) : null}
                  </div>
                </button>
              </li>
            ),
          )}
        </ul>
      </PageBody>
    </>
  );
}

function TaskStatusPill({ status }: { status: TaskStatus }) {
  return (
    <span
      className={cn(
        "shrink-0 rounded-full px-2.5 py-1 text-xs font-medium",
        status === "Done" ? "bg-done-soft text-done" : "bg-progress-soft text-progress",
      )}
    >
      {status}
    </span>
  );
}

function TaskForm({ task, onDone }: { task?: Task; onDone: () => void }) {
  const qc = useQueryClient();
  const subjects = useQuery({ queryKey: ["subjects"], queryFn: fetchSubjects });
  const [title, setTitle] = useState(task?.title ?? "");
  const [subjectId, setSubjectId] = useState(task?.subject_id ?? "");
  const [type, setType] = useState<TaskType>(task?.type ?? "Assignment");
  const [dueDate, setDueDate] = useState(task?.due_date ?? istToday());
  const [dueTime, setDueTime] = useState(task?.due_time?.slice(0, 5) ?? "");
  const [status, setStatus] = useState<TaskStatus>(task?.status ?? "Pending");
  const [notes, setNotes] = useState(task?.notes ?? "");
  const [files, setFiles] = useState<File[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  const refresh = () => qc.invalidateQueries({ queryKey: KEY });

  const save = useMutation({
    mutationFn: () =>
      saveTask({
        ...(task ? { id: task.id } : {}),
        title: title.trim(),
        subject_id: subjectId || null,
        type,
        due_date: dueDate,
        due_time: dueTime || null,
        status,
        notes: notes.trim() || null,
        newFiles: files,
      }),
    onSuccess: async () => {
      await refresh();
      toast.success("Saved");
      onDone();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Could not save."),
  });

  const toggle = useMutation({
    mutationFn: (s: TaskStatus) => setTaskStatus(task!.id, s),
    onSuccess: (_d, s) => {
      setStatus(s);
      void refresh();
    },
  });

  const remove = useMutation({
    mutationFn: () => deleteTask(task!),
    onSuccess: async () => {
      await refresh();
      toast.success("Deleted");
      onDone();
    },
    onError: () => toast.error("Could not delete."),
  });

  const removeFile = useMutation({
    mutationFn: (a: TaskAttachment) => deleteTaskAttachment(a),
    onSuccess: () => void refresh(),
  });

  return (
    <form
      className="mb-3 space-y-3 rounded-xl border border-border bg-card p-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!title.trim()) {
          toast.error("Add a title.");
          return;
        }
        save.mutate();
      }}
    >
      <div className="space-y-1.5">
        <Label htmlFor="task-title">Title</Label>
        <Input id="task-title" value={title} onChange={(e) => setTitle(e.target.value)} />
      </div>
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Type">
        {(["Assignment", "Exam"] as const).map((t) => (
          <Button
            key={t}
            type="button"
            variant={type === t ? "default" : "outline"}
            className="min-h-[44px]"
            onClick={() => setType(t)}
          >
            {t}
          </Button>
        ))}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="task-subject">Subject</Label>
        <select
          id="task-subject"
          value={subjectId}
          onChange={(e) => setSubjectId(e.target.value)}
          className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
        >
          <option value="">General</option>
          {subjects.data?.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="min-w-0 space-y-1.5">
          <Label htmlFor="task-date">Due date</Label>
          <Input
            id="task-date"
            type="date"
            required
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />
        </div>
        <div className="min-w-0 space-y-1.5">
          <Label htmlFor="task-time">Time (optional)</Label>
          <Input
            id="task-time"
            type="time"
            value={dueTime}
            onChange={(e) => setDueTime(e.target.value)}
          />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="task-notes">Notes</Label>
        <Textarea
          id="task-notes"
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </div>

      <div className="space-y-2">
        <input
          ref={fileRef}
          type="file"
          multiple
          className="hidden"
          aria-label="Attach files"
          onChange={(e) => {
            const picked = Array.from(e.target.files ?? []);
            if (picked.length) setFiles((p) => [...p, ...picked]);
            e.target.value = "";
          }}
        />
        <Button
          type="button"
          variant="outline"
          className="min-h-[44px]"
          onClick={() => fileRef.current?.click()}
        >
          <Paperclip className="size-4" aria-hidden /> Attach files
        </Button>
        <ul className="flex flex-wrap gap-2">
          {task?.task_attachments.map((a) => (
            <SavedFile key={a.id} a={a} onRemove={() => removeFile.mutate(a)} />
          ))}
          {files.map((f, i) => (
            <PendingFile
              key={`${f.name}-${i}`}
              file={f}
              onRemove={() => setFiles((p) => p.filter((_, idx) => idx !== i))}
            />
          ))}
        </ul>
      </div>

      {task ? (
        <div className="grid grid-cols-2 gap-2">
          <Button
            type="button"
            variant="outline"
            className="min-h-[44px]"
            disabled={toggle.isPending}
            onClick={() => toggle.mutate(status === "Done" ? "Pending" : "Done")}
          >
            Mark {status === "Done" ? "Pending" : "Done"}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-[44px] text-destructive"
            disabled={remove.isPending}
            onClick={() => {
              if (confirm("Delete this task?")) remove.mutate();
            }}
          >
            <Trash2 className="size-4" aria-hidden /> Delete
          </Button>
        </div>
      ) : null}

      <div className="flex gap-2">
        <Button type="submit" className="min-h-[44px] flex-1" disabled={save.isPending}>
          {save.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
          Save
        </Button>
        <Button type="button" variant="ghost" className="min-h-[44px]" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function Tile({
  src,
  name,
  onOpen,
  onRemove,
}: {
  src: string | null;
  name: string;
  onOpen?: () => void;
  onRemove: () => void;
}) {
  return (
    <li className="relative size-16 overflow-hidden rounded-lg border border-border bg-background">
      <button type="button" onClick={onOpen} className="flex size-full items-center justify-center" aria-label={`Open ${name}`}>
        {src ? (
          <img src={src} alt={name} className="size-full object-cover" />
        ) : (
          <FileText className="size-5 text-muted-foreground" aria-hidden />
        )}
      </button>
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove ${name}`}
        className="absolute top-0.5 right-0.5 flex size-5 items-center justify-center rounded-full bg-background/90 text-foreground"
      >
        <X className="size-3" />
      </button>
    </li>
  );
}

function PendingFile({ file, onRemove }: { file: File; onRemove: () => void }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!file.type.startsWith("image/")) return;
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  return <Tile src={url} name={file.name} onRemove={onRemove} />;
}

function SavedFile({ a, onRemove }: { a: TaskAttachment; onRemove: () => void }) {
  const url = useQuery({
    queryKey: ["task-file", a.id],
    queryFn: () => signedFileUrl(a.file_url),
    staleTime: 30 * 60 * 1000,
  });
  const isImage = a.mime_type?.startsWith("image/");
  return (
    <Tile
      src={isImage ? (url.data ?? null) : null}
      name={a.file_name}
      onOpen={() => url.data && window.open(url.data, "_blank", "noopener")}
      onRemove={onRemove}
    />
  );
}
