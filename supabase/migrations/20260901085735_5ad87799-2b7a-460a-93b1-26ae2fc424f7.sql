-- ENUMS
CREATE TYPE public.subject_type AS ENUM ('Theory','Lab','Humanities');
CREATE TYPE public.attendance_status AS ENUM ('Unmarked','Present','Absent');
CREATE TYPE public.progress_status AS ENUM ('Not Started','In Progress','Completed','Revised');
CREATE TYPE public.resource_type AS ENUM ('PDF','Class Notes','Handwritten','Assignment','Reference');

CREATE OR REPLACE FUNCTION public.touch_updated_at() RETURNS TRIGGER AS $$ BEGIN NEW.updated_at = now(); RETURN NEW; END; $$ LANGUAGE plpgsql SET search_path = public;

-- SUBJECTS
CREATE TABLE public.subjects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  code text NOT NULL UNIQUE,
  credits int NOT NULL DEFAULT 3,
  type public.subject_type NOT NULL,
  target_attendance_percentage int NOT NULL DEFAULT 75,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.subjects TO authenticated;
GRANT ALL ON public.subjects TO service_role;
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
CREATE POLICY "subjects_all" ON public.subjects FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- CLASS SCHEDULE
CREATE TABLE public.class_schedule (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  weekday text NOT NULL,
  day_order int NOT NULL,
  period int NOT NULL,
  start_time time NOT NULL,
  end_time time NOT NULL,
  subject_id uuid NOT NULL REFERENCES public.subjects(id) ON DELETE RESTRICT,
  session_type text NOT NULL DEFAULT 'Lecture',
  subgroup text NOT NULL DEFAULT '3C23',
  source_entry text,
  active boolean NOT NULL DEFAULT true
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.class_schedule TO authenticated;
GRANT ALL ON public.class_schedule TO service_role;
ALTER TABLE public.class_schedule ENABLE ROW LEVEL SECURITY;
CREATE POLICY "class_schedule_all" ON public.class_schedule FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- ATTENDANCE
CREATE TABLE public.attendance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  class_schedule_id uuid NOT NULL REFERENCES public.class_schedule(id) ON DELETE CASCADE,
  subject_id uuid NOT NULL REFERENCES public.subjects(id) ON DELETE RESTRICT,
  attendance_date date NOT NULL,
  start_time time NOT NULL,
  end_time time NOT NULL,
  status public.attendance_status NOT NULL DEFAULT 'Unmarked',
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT attendance_unique_slot UNIQUE (attendance_date, class_schedule_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.attendance TO authenticated;
GRANT ALL ON public.attendance TO service_role;
ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;
CREATE POLICY "attendance_own" ON public.attendance FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE TRIGGER attendance_touch BEFORE UPDATE ON public.attendance FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- SYLLABUS TOPICS
CREATE TABLE public.syllabus_topics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_id uuid NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  unit_module text NOT NULL,
  topic text NOT NULL,
  order_index int NOT NULL,
  status public.progress_status NOT NULL DEFAULT 'Not Started',
  notes text
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.syllabus_topics TO authenticated;
GRANT ALL ON public.syllabus_topics TO service_role;
ALTER TABLE public.syllabus_topics ENABLE ROW LEVEL SECURITY;
CREATE POLICY "syllabus_all" ON public.syllabus_topics FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- LAB TASKS
CREATE TABLE public.lab_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_id uuid NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  task_number int NOT NULL,
  title text NOT NULL,
  status public.progress_status NOT NULL DEFAULT 'Not Started'
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.lab_tasks TO authenticated;
GRANT ALL ON public.lab_tasks TO service_role;
ALTER TABLE public.lab_tasks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "lab_tasks_all" ON public.lab_tasks FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- NOTES
CREATE TABLE public.notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  title text NOT NULL,
  subject_id uuid REFERENCES public.subjects(id) ON DELETE SET NULL,
  topic text,
  resource_type public.resource_type NOT NULL DEFAULT 'Reference',
  file_url text,
  description text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notes TO authenticated;
GRANT ALL ON public.notes TO service_role;
ALTER TABLE public.notes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "notes_own" ON public.notes FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- SETTINGS
CREATE TABLE public.settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE DEFAULT auth.uid(),
  subgroup text NOT NULL DEFAULT '3C23',
  timezone text NOT NULL DEFAULT 'Asia/Kolkata',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.settings TO authenticated;
GRANT ALL ON public.settings TO service_role;
ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "settings_own" ON public.settings FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE INDEX idx_schedule_day ON public.class_schedule(day_order, start_time);
CREATE INDEX idx_attendance_date ON public.attendance(user_id, attendance_date);