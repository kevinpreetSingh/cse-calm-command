import { supabase } from "@/integrations/supabase/client";

export const CLASS_NOTE_BUCKET = "class-note-photos";

export type WorkType = "CW" | "LW";

export type ClassNoteAttachment = {
  id: string;
  class_notes_id: string;
  file_url: string;
  file_name: string;
  mime_type: string | null;
  file_size: number | null;
};

export type ClassNote = {
  id: string;
  attendance_id: string;
  work_type: WorkType;
  content: string;
  class_note_attachments: ClassNoteAttachment[];
};

export function workTypeFor(status: string): WorkType | null {
  if (status === "Present") return "CW";
  if (status === "Absent") return "LW";
  return null;
}

export function workLabel(workType: WorkType): string {
  return workType === "CW" ? "Class Work / Topic" : "Lecture Work / Topic";
}

export function workPlaceholder(workType: WorkType): string {
  return workType === "CW" ? "What was done in class?" : "What was covered / assigned?";
}

/** Note (with photos) for a single attendance occurrence, or null when none saved yet. */
export async function fetchClassNote(attendanceId: string): Promise<ClassNote | null> {
  const { data, error } = await supabase
    .from("class_notes")
    .select(
      "id,attendance_id,work_type,content,class_note_attachments(id,class_notes_id,file_url,file_name,mime_type,file_size)",
    )
    .eq("attendance_id", attendanceId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as unknown as ClassNote | null) ?? null;
}

export type NoteFlag = { attendance_id: string; hasNote: boolean; hasPhotos: boolean };

/** Lightweight map of which attendance occurrences have a note and/or photos. */
export async function fetchClassNoteFlags(): Promise<Record<string, NoteFlag>> {
  const { data, error } = await supabase
    .from("class_notes")
    .select("id,attendance_id,content,class_note_attachments(id)");
  if (error) throw new Error(error.message);
  const map: Record<string, NoteFlag> = {};
  for (const row of (data ?? []) as unknown as Array<{
    attendance_id: string;
    content: string | null;
    class_note_attachments: Array<{ id: string }> | null;
  }>) {
    map[row.attendance_id] = {
      attendance_id: row.attendance_id,
      hasNote: Boolean(row.content && row.content.trim().length > 0),
      hasPhotos: (row.class_note_attachments?.length ?? 0) > 0,
    };
  }
  return map;
}

export async function signedPhotoUrl(path: string): Promise<string | null> {
  const { data, error } = await supabase.storage
    .from(CLASS_NOTE_BUCKET)
    .createSignedUrl(path, 60 * 60);
  if (error) return null;
  return data?.signedUrl ?? null;
}

function safeName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-60);
}

/**
 * Upserts the single class_notes row for this attendance occurrence and uploads
 * any newly picked photos. Never reads or writes the attendance status.
 */
export async function saveClassNote(input: {
  attendanceId: string;
  classScheduleId: string;
  subjectId: string;
  date: string;
  workType: WorkType;
  content: string;
  newFiles: File[];
}): Promise<ClassNote> {
  const { data: userData } = await supabase.auth.getUser();
  const userId = userData.user?.id;
  if (!userId) throw new Error("Please sign in again to save this.");

  const { data: saved, error: saveError } = await supabase
    .from("class_notes")
    .upsert(
      {
        attendance_id: input.attendanceId,
        class_schedule_id: input.classScheduleId,
        subject_id: input.subjectId,
        date: input.date,
        work_type: input.workType,
        content: input.content,
        user_id: userId,
      },
      { onConflict: "attendance_id" },
    )
    .select("id")
    .single();
  if (saveError) throw new Error(saveError.message);

  const noteId = saved.id;

  for (const file of input.newFiles) {
    const path = `${userId}/${noteId}/${Date.now()}-${safeName(file.name || "photo.jpg")}`;
    const { error: uploadError } = await supabase.storage
      .from(CLASS_NOTE_BUCKET)
      .upload(path, file, { contentType: file.type || "image/jpeg", upsert: false });
    if (uploadError) throw new Error(uploadError.message);

    const { error: linkError } = await supabase.from("class_note_attachments").insert({
      class_notes_id: noteId,
      attendance_id: input.attendanceId,
      file_url: path,
      file_name: file.name || "photo.jpg",
      mime_type: file.type || null,
      file_size: file.size ?? null,
      user_id: userId,
    });
    if (linkError) throw new Error(linkError.message);
  }

  const note = await fetchClassNote(input.attendanceId);
  if (!note) throw new Error("Could not reload the saved note.");
  return note;
}

export async function deleteClassNoteAttachment(id: string, path: string) {
  const { error } = await supabase.from("class_note_attachments").delete().eq("id", id);
  if (error) throw new Error(error.message);
  await supabase.storage.from(CLASS_NOTE_BUCKET).remove([path]);
}
