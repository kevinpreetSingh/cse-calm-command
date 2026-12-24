import { supabase } from "@/integrations/supabase/client";
import { CLASS_NOTE_BUCKET } from "@/lib/class-notes";
import { istToday } from "@/lib/ist";
import { queueIfOffline } from "@/lib/offline-queue";

export type TaskType = "Assignment" | "Exam";
export type TaskStatus = "Pending" | "Done";

export type TaskAttachment = {
  id: string;
  task_id: string;
  file_url: string;
  file_name: string;
  mime_type: string | null;
  file_size: number | null;
};

export type Task = {
  id: string;
  subject_id: string | null;
  type: TaskType;
  title: string;
  due_date: string;
  due_time: string | null;
  status: TaskStatus;
  notes: string | null;
  subjects: { name: string } | null;
  task_attachments: TaskAttachment[];
};

const SELECT =
  "id,subject_id,type,title,due_date,due_time,status,notes,subjects(name),task_attachments(id,task_id,file_url,file_name,mime_type,file_size)";

export async function fetchTasks(): Promise<Task[]> {
  const { data, error } = await supabase
    .from("tasks")
    .select(SELECT)
    .order("due_date", { ascending: true })
    .order("due_time", { ascending: true, nullsFirst: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as Task[];
}

/** Nearest Pending tasks due today or later. */
export function upcomingPending(tasks: Task[], limit = 3): Task[] {
  const today = istToday();
  return tasks.filter((t) => t.status === "Pending" && t.due_date >= today).slice(0, limit);
}

export function daysLeft(dueDate: string): number {
  const [y1, m1, d1] = istToday().split("-").map(Number);
  const [y2, m2, d2] = dueDate.split("-").map(Number);
  return Math.round(
    (Date.UTC(y2 ?? 0, (m2 ?? 1) - 1, d2 ?? 1) - Date.UTC(y1 ?? 0, (m1 ?? 1) - 1, d1 ?? 1)) /
      86_400_000,
  );
}

export function daysLeftLabel(dueDate: string): string {
  const n = daysLeft(dueDate);
  if (n < 0) return "overdue";
  if (n === 0) return "today";
  if (n === 1) return "tomorrow";
  return `in ${n} days`;
}

/** "Due Mon, 15 Sep" (+ " · 10:00" when a time is set) */
export function dueLabel(dueDate: string, dueTime: string | null): string {
  const [y, m, d] = dueDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1));
  const s = new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(dt);
  return `Due ${s}${dueTime ? ` · ${dueTime.slice(0, 5)}` : ""}`;
}

function safeName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-60);
}

export async function saveTask(input: {
  id?: string;
  subject_id: string | null;
  type: TaskType;
  title: string;
  due_date: string;
  due_time: string | null;
  status: TaskStatus;
  notes: string | null;
  newFiles: File[];
}) {
  const { data: userData } = await supabase.auth.getUser();
  const userId = userData.user?.id;
  if (!userId) throw new Error("Please sign in again.");
  const { id, newFiles, ...fields } = input;
  let taskId = id;
  if (taskId) {
    const { error } = await supabase.from("tasks").update(fields).eq("id", taskId);
    if (error) throw new Error(error.message);
  } else {
    const { data, error } = await supabase
      .from("tasks")
      .insert({ ...fields, user_id: userId })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    taskId = data.id;
  }
  for (const file of newFiles) {
    const path = `${userId}/tasks/${taskId}/${Date.now()}-${safeName(file.name || "file")}`;
    const { error: upErr } = await supabase.storage
      .from(CLASS_NOTE_BUCKET)
      .upload(path, file, { contentType: file.type || "application/octet-stream", upsert: false });
    if (upErr) throw new Error(upErr.message);
    const { error: linkErr } = await supabase.from("task_attachments").insert({
      task_id: taskId,
      file_url: path,
      file_name: file.name || "file",
      mime_type: file.type || null,
      file_size: file.size ?? null,
      user_id: userId,
    });
    if (linkErr) throw new Error(linkErr.message);
  }
}

export async function setTaskStatus(id: string, status: TaskStatus) {
  if (await queueIfOffline({ kind: "task", id, status })) return;
  const { error } = await supabase.from("tasks").update({ status }).eq("id", id);
  if (error) throw new Error(error.message);
}

export async function deleteTaskAttachment(a: TaskAttachment) {
  const { error } = await supabase.from("task_attachments").delete().eq("id", a.id);
  if (error) throw new Error(error.message);
  await supabase.storage.from(CLASS_NOTE_BUCKET).remove([a.file_url]);
}

export async function deleteTask(task: Task) {
  const paths = task.task_attachments.map((a) => a.file_url);
  const { error: aErr } = await supabase.from("task_attachments").delete().eq("task_id", task.id);
  if (aErr) throw new Error(aErr.message);
  const { error } = await supabase.from("tasks").delete().eq("id", task.id);
  if (error) throw new Error(error.message);
  if (paths.length) await supabase.storage.from(CLASS_NOTE_BUCKET).remove(paths);
}

export async function signedFileUrl(path: string): Promise<string | null> {
  const { data } = await supabase.storage.from(CLASS_NOTE_BUCKET).createSignedUrl(path, 3600);
  return data?.signedUrl ?? null;
}
