import { supabase } from "@/integrations/supabase/client";
import { istToday, weekdayOf } from "@/lib/ist";

export type SubjectType = "Theory" | "Lab" | "Humanities";
export type AttendanceStatus = "Unmarked" | "Present" | "Absent" | "No Class";
export type ProgressStatus = "Not Started" | "In Progress" | "Completed" | "Revised";
export type ResourceType = "PDF" | "Class Notes" | "Handwritten" | "Assignment" | "Reference";

export type Subject = {
  id: string;
  name: string;
  code: string | null;
  credits: number | null;
  type: SubjectType;
  target_attendance_percentage: number;
  active: boolean;
};

export type ScheduleRow = {
  id: string;
  weekday: string;
  day_order: number;
  period: number;
  start_time: string;
  end_time: string;
  subject_id: string;
  session_type: string;
  subjects: { name: string; code: string | null } | null;
};

export type AttendanceRow = {
  id: string;
  class_schedule_id: string;
  subject_id: string;
  attendance_date: string;
  start_time: string;
  end_time: string;
  status: AttendanceStatus;
  subjects: { name: string; code: string | null } | null;
  class_schedule: { session_type: string } | null;
};

function unwrap<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

export async function fetchSubjects(): Promise<Subject[]> {
  return unwrap(
    await supabase
      .from("subjects")
      .select("id,name,code,credits,type,target_attendance_percentage,active")
      .eq("active", true)
      .order("type", { ascending: true })
      .order("name", { ascending: true }),
  );
}

export async function fetchSchedule(): Promise<ScheduleRow[]> {
  return unwrap(
    await supabase
      .from("class_schedule")
      .select(
        "id,weekday,day_order,period,start_time,end_time,subject_id,session_type,subjects(name,code)",
      )
      .eq("active", true)
      .order("day_order", { ascending: true })
      .order("start_time", { ascending: true }),
  ) as unknown as ScheduleRow[];
}

/**
 * Idempotent: ensures one attendance row per (today, class_schedule_id), then
 * returns today's rows joined with subject names.
 */
export async function fetchTodayAttendance(): Promise<{
  date: string;
  rows: AttendanceRow[];
}> {
  return fetchAttendanceForDate(istToday());
}

/**
 * Idempotent for ANY date (today or past): ensures one attendance row per
 * (date, class_schedule_id), then returns that date's rows joined with
 * subject names. Relies on UNIQUE(attendance_date, class_schedule_id).
 */
export async function fetchAttendanceForDate(date: string): Promise<{
  date: string;
  rows: AttendanceRow[];
}> {
  const weekday = weekdayOf(date);

  const slots = unwrap(
    await supabase
      .from("class_schedule")
      .select("id,subject_id,start_time,end_time")
      .eq("active", true)
      .eq("weekday", weekday)
      .order("start_time", { ascending: true }),
  );

  if (slots.length > 0) {
    const { error } = await supabase.from("attendance").upsert(
      slots.map((s) => ({
        class_schedule_id: s.id,
        subject_id: s.subject_id,
        attendance_date: date,
        start_time: s.start_time,
        end_time: s.end_time,
        status: "Unmarked" as const,
      })),
      { onConflict: "attendance_date,class_schedule_id", ignoreDuplicates: true },
    );
    if (error) throw new Error(error.message);
  }

  const rows = unwrap(
    await supabase
      .from("attendance")
      .select(
        "id,class_schedule_id,subject_id,attendance_date,start_time,end_time,status,subjects(name,code),class_schedule(session_type)",
      )
      .eq("attendance_date", date)
      .order("start_time", { ascending: true }),
  ) as unknown as AttendanceRow[];

  return { date, rows };
}

export async function setAttendanceStatus(id: string, status: AttendanceStatus) {
  const { error } = await supabase.from("attendance").update({ status }).eq("id", id);
  if (error) throw new Error(error.message);
}

/** Sets Present only on rows for `date` that are still Unmarked. Returns updated ids. */
export async function markAllUnmarkedPresent(date: string): Promise<string[]> {
  const { data, error } = await supabase
    .from("attendance")
    .update({ status: "Present" })
    .eq("attendance_date", date)
    .eq("status", "Unmarked")
    .select("id");
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => r.id);
}

export async function fetchMarkedAttendance(): Promise<AttendanceRow[]> {
  return unwrap(
    await supabase
      .from("attendance")
      .select(
        "id,class_schedule_id,subject_id,attendance_date,start_time,end_time,status,subjects(name,code),class_schedule(session_type)",
      )
      .neq("status", "Unmarked")
      .order("attendance_date", { ascending: false })
      .order("start_time", { ascending: true }),
  ) as unknown as AttendanceRow[];
}

export type SubjectStats = {
  subjectId: string;
  name: string;
  present: number;
  absent: number;
  noClass: number;
  recorded: number;
  percentage: number | null;
};

export function computeStats(rows: AttendanceRow[]): {
  bySubject: SubjectStats[];
  overall: {
    present: number;
    absent: number;
    noClass: number;
    recorded: number;
    percentage: number | null;
  };
} {
  const map = new Map<string, SubjectStats>();
  for (const r of rows) {
    const key = r.subject_id;
    let entry = map.get(key);
    if (!entry) {
      entry = {
        subjectId: key,
        name: r.subjects?.name ?? "Subject",
        present: 0,
        absent: 0,
        noClass: 0,
        recorded: 0,
        percentage: null,
      };
      map.set(key, entry);
    }
    if (r.status === "Present") entry.present += 1;
    if (r.status === "Absent") entry.absent += 1;
    if (r.status === "No Class") entry.noClass += 1;
  }
  let present = 0;
  let absent = 0;
  let noClass = 0;
  for (const e of map.values()) {
    // "No Class" and "Unmarked" are deliberately excluded from the denominator.
    e.recorded = e.present + e.absent;
    e.percentage = e.recorded > 0 ? Math.round((e.present / e.recorded) * 1000) / 10 : null;
    present += e.present;
    absent += e.absent;
    noClass += e.noClass;
  }
  const recorded = present + absent;
  return {
    bySubject: [...map.values()].sort((a, b) => a.name.localeCompare(b.name)),
    overall: {
      present,
      absent,
      noClass,
      recorded,
      percentage: recorded > 0 ? Math.round((present / recorded) * 1000) / 10 : null,
    },
  };
}

export type SyllabusTopic = {
  id: string;
  subject_id: string;
  unit_module: string;
  topic: string;
  order_index: number;
  status: ProgressStatus;
};

export async function fetchSyllabus(): Promise<SyllabusTopic[]> {
  return unwrap(
    await supabase
      .from("syllabus_topics")
      .select("id,subject_id,unit_module,topic,order_index,status")
      .order("order_index", { ascending: true }),
  );
}

export async function setTopicStatus(id: string, status: ProgressStatus) {
  const { error } = await supabase.from("syllabus_topics").update({ status }).eq("id", id);
  if (error) throw new Error(error.message);
}

export type LabTask = {
  id: string;
  subject_id: string;
  task_number: number;
  title: string;
  status: ProgressStatus;
};

export async function fetchLabTasks(): Promise<LabTask[]> {
  return unwrap(
    await supabase
      .from("lab_tasks")
      .select("id,subject_id,task_number,title,status")
      .order("task_number", { ascending: true }),
  );
}

export async function setLabTaskStatus(id: string, status: ProgressStatus) {
  const { error } = await supabase.from("lab_tasks").update({ status }).eq("id", id);
  if (error) throw new Error(error.message);
}

export type NoteRow = {
  id: string;
  title: string;
  subject_id: string | null;
  topic: string | null;
  resource_type: ResourceType;
  file_url: string | null;
  description: string | null;
};

export async function fetchNotes(): Promise<NoteRow[]> {
  return unwrap(
    await supabase
      .from("notes")
      .select("id,title,subject_id,topic,resource_type,file_url,description")
      .order("created_at", { ascending: false }),
  );
}

export async function saveNote(note: Omit<NoteRow, "id"> & { id?: string }) {
  if (note.id) {
    const { id, ...rest } = note;
    const { error } = await supabase.from("notes").update(rest).eq("id", id);
    if (error) throw new Error(error.message);
  } else {
    const { id: _ignored, ...rest } = note;
    const { error } = await supabase.from("notes").insert(rest);
    if (error) throw new Error(error.message);
  }
}

export async function deleteNote(id: string) {
  const { error } = await supabase.from("notes").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

export async function setSubjectTarget(id: string, target: number) {
  const { error } = await supabase
    .from("subjects")
    .update({ target_attendance_percentage: target })
    .eq("id", id);
  if (error) throw new Error(error.message);
}
