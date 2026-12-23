-- Student OS fresh-start metadata and profile
-- Additive only. Does not delete, copy, or rewrite any legacy Semester 3 records.
-- Do not apply to production until tested on a restored non-production database.

ALTER TABLE public.student_semesters
  ADD COLUMN IF NOT EXISTS record_kind text NOT NULL DEFAULT 'workspace',
  ADD COLUMN IF NOT EXISTS historical_subjects jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS reported_reappear_count smallint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS reappear_result_status text NOT NULL DEFAULT 'not_applicable',
  ADD COLUMN IF NOT EXISTS semester_result_status text NOT NULL DEFAULT 'not_supplied';

DO $$ BEGIN
  ALTER TABLE public.student_semesters
    ADD CONSTRAINT student_semesters_record_kind_check
    CHECK (record_kind IN ('historical_summary', 'workspace'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE public.student_semesters
    ADD CONSTRAINT student_semesters_historical_subjects_array_check
    CHECK (jsonb_typeof(historical_subjects) = 'array');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE public.student_semesters
    ADD CONSTRAINT student_semesters_reappear_count_check
    CHECK (reported_reappear_count BETWEEN 0 AND 30);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE public.student_semesters
    ADD CONSTRAINT student_semesters_reappear_status_check
    CHECK (reappear_result_status IN ('not_applicable', 'pending', 'partially_declared', 'declared'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE public.student_semesters
    ADD CONSTRAINT student_semesters_result_status_check
    CHECK (semester_result_status IN ('not_supplied', 'not_started', 'pending', 'declared'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- One profile per signed-in student. Active semester can be Semester 4 while
-- Semesters 1-3 remain display-only summaries.
CREATE TABLE IF NOT EXISTS public.student_os_profiles (
  user_id uuid PRIMARY KEY DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  active_semester_id uuid,
  timezone text NOT NULL DEFAULT 'Asia/Kolkata',
  gate_weekly_target_minutes smallint NOT NULL DEFAULT 210
    CHECK (gate_weekly_target_minutes BETWEEN 60 AND 1200),
  onboarding_completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT student_os_profiles_semester_owner_fk
    FOREIGN KEY (active_semester_id, user_id)
    REFERENCES public.student_semesters(id, user_id) ON DELETE RESTRICT
);

ALTER TABLE public.student_os_profiles ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.student_os_profiles TO authenticated;
DROP POLICY IF EXISTS student_os_profiles_own ON public.student_os_profiles;
CREATE POLICY student_os_profiles_own ON public.student_os_profiles
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

DROP TRIGGER IF EXISTS student_os_profiles_touch ON public.student_os_profiles;
CREATE TRIGGER student_os_profiles_touch
  BEFORE UPDATE ON public.student_os_profiles
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- Reappear attempts are stored as individual records, not overwritten grades.
-- Paper name and marks may stay NULL until the student has an official marksheet.
CREATE TABLE IF NOT EXISTS public.student_reappear_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  semester_id uuid NOT NULL,
  attempt_number smallint NOT NULL DEFAULT 1 CHECK (attempt_number > 0),
  paper_name text,
  attempt_status text NOT NULL DEFAULT 'attempted'
    CHECK (attempt_status IN ('planned', 'attempted', 'result_declared')),
  result_status text NOT NULL DEFAULT 'pending'
    CHECK (result_status IN ('pending', 'pass', 'fail', 'not_applicable')),
  marks numeric(6,2),
  result_declared_on date,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT student_reappear_attempts_semester_owner_fk
    FOREIGN KEY (semester_id, user_id)
    REFERENCES public.student_semesters(id, user_id) ON DELETE CASCADE
);

ALTER TABLE public.student_reappear_attempts ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.student_reappear_attempts TO authenticated;
DROP POLICY IF EXISTS student_reappear_attempts_own ON public.student_reappear_attempts;
CREATE POLICY student_reappear_attempts_own ON public.student_reappear_attempts
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE INDEX IF NOT EXISTS student_reappear_attempts_semester_idx
  ON public.student_reappear_attempts(user_id, semester_id, attempt_number);

DROP TRIGGER IF EXISTS student_reappear_attempts_touch ON public.student_reappear_attempts;
CREATE TRIGGER student_reappear_attempts_touch
  BEFORE UPDATE ON public.student_reappear_attempts
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- IMPORTANT:
-- The application must create Semesters 1-3 using record_kind='historical_summary',
-- populate historical_subjects and reported_reappear_count, and must NOT create
-- any class_schedule or attendance records for those semesters.
-- Semester 4 is record_kind='workspace', state='Planned', with no subjects or
-- timetable slots until the current official course scheme and timetable are supplied.
