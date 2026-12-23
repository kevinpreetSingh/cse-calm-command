-- Student OS foundation (additive migration)
-- This migration deliberately preserves the existing Semester 3 app tables and data.
-- Apply only after a database backup and a review of the live schema.

-- -----------------------------------------------------------------------------
-- 1. Student semesters and semester-to-subject mapping
-- -----------------------------------------------------------------------------
DO $$ BEGIN
  CREATE TYPE public.student_semester_state AS ENUM ('Planned', 'Active', 'Completed', 'Paused');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.student_semesters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  semester_number smallint NOT NULL CHECK (semester_number BETWEEN 1 AND 8),
  display_name text NOT NULL,
  academic_year text,
  starts_on date,
  ends_on date,
  state public.student_semester_state NOT NULL DEFAULT 'Planned',
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT student_semesters_user_number_unique UNIQUE (user_id, semester_number),
  CONSTRAINT student_semesters_date_order CHECK (ends_on IS NULL OR starts_on IS NULL OR ends_on >= starts_on),
  CONSTRAINT student_semesters_id_user_unique UNIQUE (id, user_id)
);

ALTER TABLE public.student_semesters ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.student_semesters TO authenticated;
DROP POLICY IF EXISTS student_semesters_own ON public.student_semesters;
CREATE POLICY student_semesters_own ON public.student_semesters
  FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- Add ownership to the existing reference tables. Legacy reference rows keep
-- owner_user_id NULL and remain readable; new rows belong to the signed-in user.
ALTER TABLE public.subjects ADD COLUMN IF NOT EXISTS owner_user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.syllabus_topics ADD COLUMN IF NOT EXISTS owner_user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.lab_tasks ADD COLUMN IF NOT EXISTS owner_user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE;

DROP POLICY IF EXISTS subjects_read ON public.subjects;
CREATE POLICY subjects_read ON public.subjects FOR SELECT TO authenticated
  USING (owner_user_id IS NULL OR owner_user_id = auth.uid());
DROP POLICY IF EXISTS subjects_insert_own ON public.subjects;
CREATE POLICY subjects_insert_own ON public.subjects FOR INSERT TO authenticated
  WITH CHECK (owner_user_id = auth.uid());
DROP POLICY IF EXISTS subjects_update_own ON public.subjects;
CREATE POLICY subjects_update_own ON public.subjects FOR UPDATE TO authenticated
  USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
GRANT INSERT, UPDATE ON public.subjects TO authenticated;

DROP POLICY IF EXISTS syllabus_read ON public.syllabus_topics;
CREATE POLICY syllabus_read ON public.syllabus_topics FOR SELECT TO authenticated
  USING (owner_user_id IS NULL OR owner_user_id = auth.uid());
DROP POLICY IF EXISTS syllabus_insert_own ON public.syllabus_topics;
CREATE POLICY syllabus_insert_own ON public.syllabus_topics FOR INSERT TO authenticated
  WITH CHECK (owner_user_id = auth.uid());
DROP POLICY IF EXISTS syllabus_update_own ON public.syllabus_topics;
CREATE POLICY syllabus_update_own ON public.syllabus_topics FOR UPDATE TO authenticated
  USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
GRANT INSERT, UPDATE ON public.syllabus_topics TO authenticated;

DROP POLICY IF EXISTS lab_tasks_read ON public.lab_tasks;
CREATE POLICY lab_tasks_read ON public.lab_tasks FOR SELECT TO authenticated
  USING (owner_user_id IS NULL OR owner_user_id = auth.uid());
DROP POLICY IF EXISTS lab_tasks_insert_own ON public.lab_tasks;
CREATE POLICY lab_tasks_insert_own ON public.lab_tasks FOR INSERT TO authenticated
  WITH CHECK (owner_user_id = auth.uid());
DROP POLICY IF EXISTS lab_tasks_update_own ON public.lab_tasks;
CREATE POLICY lab_tasks_update_own ON public.lab_tasks FOR UPDATE TO authenticated
  USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
GRANT INSERT, UPDATE ON public.lab_tasks TO authenticated;

CREATE TABLE IF NOT EXISTS public.student_semester_subjects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  semester_id uuid NOT NULL,
  subject_id uuid NOT NULL REFERENCES public.subjects(id) ON DELETE RESTRICT,
  subject_role text NOT NULL DEFAULT 'Core' CHECK (subject_role IN ('Core', 'Elective', 'Lab', 'Humanities', 'Other')),
  source_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT student_semester_subjects_semester_owner_fk
    FOREIGN KEY (semester_id, user_id) REFERENCES public.student_semesters(id, user_id) ON DELETE CASCADE,
  CONSTRAINT student_semester_subjects_unique UNIQUE (user_id, semester_id, subject_id)
);
ALTER TABLE public.student_semester_subjects ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.student_semester_subjects TO authenticated;
DROP POLICY IF EXISTS student_semester_subjects_own ON public.student_semester_subjects;
CREATE POLICY student_semester_subjects_own ON public.student_semester_subjects
  FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- -----------------------------------------------------------------------------
-- 2. Versioned timetable using existing class_schedule and attendance tables
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.student_timetable_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  semester_id uuid NOT NULL,
  version_name text NOT NULL,
  effective_from date NOT NULL,
  effective_to date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT student_timetable_versions_semester_owner_fk
    FOREIGN KEY (semester_id, user_id) REFERENCES public.student_semesters(id, user_id) ON DELETE RESTRICT,
  CONSTRAINT student_timetable_versions_date_order CHECK (effective_to IS NULL OR effective_to >= effective_from),
  CONSTRAINT student_timetable_versions_start_unique UNIQUE (user_id, semester_id, effective_from),
  CONSTRAINT student_timetable_versions_id_user_unique UNIQUE (id, user_id)
);
ALTER TABLE public.student_timetable_versions ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.student_timetable_versions TO authenticated;
DROP POLICY IF EXISTS student_timetable_versions_own ON public.student_timetable_versions;
CREATE POLICY student_timetable_versions_own ON public.student_timetable_versions
  FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- Prevent overlapping effective date ranges for a user's timetable versions.
CREATE OR REPLACE FUNCTION public.prevent_overlapping_student_timetable_versions()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.student_timetable_versions v
    WHERE v.user_id = NEW.user_id
      AND v.semester_id = NEW.semester_id
      AND v.id <> COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid)
      AND daterange(v.effective_from, v.effective_to, '[]')
          && daterange(NEW.effective_from, NEW.effective_to, '[]')
  ) THEN
    RAISE EXCEPTION 'Timetable effective dates overlap with another version for this semester.';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS student_timetable_no_overlap ON public.student_timetable_versions;
CREATE TRIGGER student_timetable_no_overlap
  BEFORE INSERT OR UPDATE OF user_id, semester_id, effective_from, effective_to
  ON public.student_timetable_versions
  FOR EACH ROW EXECUTE FUNCTION public.prevent_overlapping_student_timetable_versions();

ALTER TABLE public.class_schedule ADD COLUMN IF NOT EXISTS owner_user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.class_schedule ADD COLUMN IF NOT EXISTS timetable_version_id uuid;
DO $$ BEGIN
  ALTER TABLE public.class_schedule
    ADD CONSTRAINT class_schedule_timetable_version_owner_fk
    FOREIGN KEY (timetable_version_id, owner_user_id)
    REFERENCES public.student_timetable_versions(id, user_id) ON DELETE RESTRICT;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DROP POLICY IF EXISTS class_schedule_read ON public.class_schedule;
CREATE POLICY class_schedule_read ON public.class_schedule FOR SELECT TO authenticated
  USING (owner_user_id IS NULL OR owner_user_id = auth.uid());
DROP POLICY IF EXISTS class_schedule_insert_own ON public.class_schedule;
CREATE POLICY class_schedule_insert_own ON public.class_schedule FOR INSERT TO authenticated
  WITH CHECK (owner_user_id = auth.uid());
DROP POLICY IF EXISTS class_schedule_update_own ON public.class_schedule;
CREATE POLICY class_schedule_update_own ON public.class_schedule FOR UPDATE TO authenticated
  USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
-- Deliberately do not grant DELETE: schedule rows referenced by attendance are archived,
-- not deleted, so historical attendance cannot be orphaned by an editor action.
GRANT INSERT, UPDATE ON public.class_schedule TO authenticated;

CREATE INDEX IF NOT EXISTS student_timetable_versions_date_idx
  ON public.student_timetable_versions(user_id, semester_id, effective_from, effective_to);
CREATE INDEX IF NOT EXISTS class_schedule_version_day_time_idx
  ON public.class_schedule(timetable_version_id, day_order, start_time)
  WHERE timetable_version_id IS NOT NULL;

-- -----------------------------------------------------------------------------
-- 3. GATE / placement learning catalogue and per-item progress
-- -----------------------------------------------------------------------------
DO $$ BEGIN
  CREATE TYPE public.student_learning_track_type AS ENUM ('GATE', 'Placement', 'Self Study', 'Career');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE TYPE public.student_learning_item_type AS ENUM ('Lecture', 'DPP', 'Test', 'Practice', 'Revision');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE TYPE public.student_learning_progress_state AS ENUM
    ('Not Started', 'In Progress', 'Completed', 'Needs Revision', 'Mastered', 'Deferred');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE TYPE public.student_study_session_type AS ENUM ('Focused Study', 'Lecture', 'Practice', 'Revision', 'Project');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.student_learning_tracks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  track_type public.student_learning_track_type NOT NULL,
  track_key text NOT NULL,
  title text NOT NULL,
  provider text,
  batch_label text,
  target_year smallint,
  purchased_on date,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT student_learning_tracks_user_key_unique UNIQUE (user_id, track_key),
  CONSTRAINT student_learning_tracks_id_user_unique UNIQUE (id, user_id)
);
ALTER TABLE public.student_learning_tracks ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.student_learning_tracks TO authenticated;
DROP POLICY IF EXISTS student_learning_tracks_own ON public.student_learning_tracks;
CREATE POLICY student_learning_tracks_own ON public.student_learning_tracks
  FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE TABLE IF NOT EXISTS public.student_learning_courses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  track_id uuid NOT NULL,
  course_key text NOT NULL,
  title text NOT NULL,
  course_group text,
  sort_order integer NOT NULL DEFAULT 0,
  source_document text,
  source_pages integer[] NOT NULL DEFAULT '{}',
  source_completeness text NOT NULL DEFAULT 'Name only'
    CHECK (source_completeness IN ('Complete', 'Partial', 'Name only')),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT student_learning_courses_track_owner_fk
    FOREIGN KEY (track_id, user_id) REFERENCES public.student_learning_tracks(id, user_id) ON DELETE CASCADE,
  CONSTRAINT student_learning_courses_user_key_unique UNIQUE (user_id, track_id, course_key),
  CONSTRAINT student_learning_courses_id_user_unique UNIQUE (id, user_id)
);
ALTER TABLE public.student_learning_courses ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.student_learning_courses TO authenticated;
DROP POLICY IF EXISTS student_learning_courses_own ON public.student_learning_courses;
CREATE POLICY student_learning_courses_own ON public.student_learning_courses
  FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE TABLE IF NOT EXISTS public.student_learning_chapters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  course_id uuid NOT NULL,
  chapter_code text NOT NULL,
  title text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  observed_lecture_count integer CHECK (observed_lecture_count IS NULL OR observed_lecture_count >= 0),
  observed_dpp_count integer CHECK (observed_dpp_count IS NULL OR observed_dpp_count >= 0),
  source_page integer,
  source_verified boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT student_learning_chapters_course_owner_fk
    FOREIGN KEY (course_id, user_id) REFERENCES public.student_learning_courses(id, user_id) ON DELETE CASCADE,
  CONSTRAINT student_learning_chapters_user_code_unique UNIQUE (user_id, course_id, chapter_code),
  CONSTRAINT student_learning_chapters_id_user_unique UNIQUE (id, user_id)
);
ALTER TABLE public.student_learning_chapters ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.student_learning_chapters TO authenticated;
DROP POLICY IF EXISTS student_learning_chapters_own ON public.student_learning_chapters;
CREATE POLICY student_learning_chapters_own ON public.student_learning_chapters
  FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE TABLE IF NOT EXISTS public.student_learning_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  chapter_id uuid NOT NULL,
  item_type public.student_learning_item_type NOT NULL,
  item_number smallint NOT NULL CHECK (item_number > 0),
  title text NOT NULL,
  estimated_minutes integer CHECK (estimated_minutes IS NULL OR estimated_minutes > 0),
  source_page integer,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT student_learning_items_chapter_owner_fk
    FOREIGN KEY (chapter_id, user_id) REFERENCES public.student_learning_chapters(id, user_id) ON DELETE CASCADE,
  CONSTRAINT student_learning_items_unique UNIQUE (user_id, chapter_id, item_type, item_number),
  CONSTRAINT student_learning_items_id_user_unique UNIQUE (id, user_id)
);
ALTER TABLE public.student_learning_items ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.student_learning_items TO authenticated;
DROP POLICY IF EXISTS student_learning_items_own ON public.student_learning_items;
CREATE POLICY student_learning_items_own ON public.student_learning_items
  FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE TABLE IF NOT EXISTS public.student_learning_item_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  item_id uuid NOT NULL,
  status public.student_learning_progress_state NOT NULL DEFAULT 'Not Started',
  watched_minutes integer NOT NULL DEFAULT 0 CHECK (watched_minutes >= 0),
  completed_at timestamptz,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT student_learning_item_progress_item_owner_fk
    FOREIGN KEY (item_id, user_id) REFERENCES public.student_learning_items(id, user_id) ON DELETE CASCADE,
  CONSTRAINT student_learning_item_progress_unique UNIQUE (user_id, item_id)
);
ALTER TABLE public.student_learning_item_progress ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.student_learning_item_progress TO authenticated;
DROP POLICY IF EXISTS student_learning_item_progress_own ON public.student_learning_item_progress;
CREATE POLICY student_learning_item_progress_own ON public.student_learning_item_progress
  FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- -----------------------------------------------------------------------------
-- 4. Cross-link college subjects with GATE chapters and record study sessions
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.student_topic_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  subject_id uuid NOT NULL REFERENCES public.subjects(id) ON DELETE RESTRICT,
  chapter_id uuid NOT NULL,
  link_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT student_topic_links_chapter_owner_fk
    FOREIGN KEY (chapter_id, user_id) REFERENCES public.student_learning_chapters(id, user_id) ON DELETE CASCADE,
  CONSTRAINT student_topic_links_unique UNIQUE (user_id, subject_id, chapter_id)
);
ALTER TABLE public.student_topic_links ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.student_topic_links TO authenticated;
DROP POLICY IF EXISTS student_topic_links_own ON public.student_topic_links;
CREATE POLICY student_topic_links_own ON public.student_topic_links
  FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE TABLE IF NOT EXISTS public.student_study_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  session_type public.student_study_session_type NOT NULL DEFAULT 'Focused Study',
  subject_id uuid REFERENCES public.subjects(id) ON DELETE SET NULL,
  course_id uuid,
  chapter_id uuid,
  learning_item_id uuid,
  started_at timestamptz NOT NULL,
  ended_at timestamptz,
  duration_seconds integer NOT NULL DEFAULT 0 CHECK (duration_seconds >= 0),
  completed boolean NOT NULL DEFAULT false,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT student_study_sessions_course_owner_fk
    FOREIGN KEY (course_id, user_id) REFERENCES public.student_learning_courses(id, user_id) ON DELETE CASCADE,
  CONSTRAINT student_study_sessions_chapter_owner_fk
    FOREIGN KEY (chapter_id, user_id) REFERENCES public.student_learning_chapters(id, user_id) ON DELETE CASCADE,
  CONSTRAINT student_study_sessions_item_owner_fk
    FOREIGN KEY (learning_item_id, user_id) REFERENCES public.student_learning_items(id, user_id) ON DELETE CASCADE,
  CONSTRAINT student_study_sessions_time_order CHECK (ended_at IS NULL OR ended_at >= started_at)
);
ALTER TABLE public.student_study_sessions ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.student_study_sessions TO authenticated;
DROP POLICY IF EXISTS student_study_sessions_own ON public.student_study_sessions;
CREATE POLICY student_study_sessions_own ON public.student_study_sessions
  FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- Indexes for the most common dashboard and planner queries.
CREATE INDEX IF NOT EXISTS student_semesters_user_state_idx ON public.student_semesters(user_id, state, semester_number);
CREATE INDEX IF NOT EXISTS student_semester_subjects_semester_idx ON public.student_semester_subjects(user_id, semester_id);
CREATE INDEX IF NOT EXISTS student_learning_courses_track_order_idx ON public.student_learning_courses(user_id, track_id, sort_order);
CREATE INDEX IF NOT EXISTS student_learning_chapters_course_order_idx ON public.student_learning_chapters(user_id, course_id, sort_order);
CREATE INDEX IF NOT EXISTS student_learning_items_chapter_idx ON public.student_learning_items(user_id, chapter_id, item_type, item_number);
CREATE INDEX IF NOT EXISTS student_learning_progress_status_idx ON public.student_learning_item_progress(user_id, status);
CREATE INDEX IF NOT EXISTS student_study_sessions_started_idx ON public.student_study_sessions(user_id, started_at DESC);

-- Updated-at triggers use the existing public.touch_updated_at() helper.
DROP TRIGGER IF EXISTS student_semesters_touch ON public.student_semesters;
CREATE TRIGGER student_semesters_touch BEFORE UPDATE ON public.student_semesters
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
DROP TRIGGER IF EXISTS student_timetable_versions_touch ON public.student_timetable_versions;
CREATE TRIGGER student_timetable_versions_touch BEFORE UPDATE ON public.student_timetable_versions
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
DROP TRIGGER IF EXISTS student_learning_tracks_touch ON public.student_learning_tracks;
CREATE TRIGGER student_learning_tracks_touch BEFORE UPDATE ON public.student_learning_tracks
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
DROP TRIGGER IF EXISTS student_learning_courses_touch ON public.student_learning_courses;
CREATE TRIGGER student_learning_courses_touch BEFORE UPDATE ON public.student_learning_courses
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
DROP TRIGGER IF EXISTS student_learning_chapters_touch ON public.student_learning_chapters;
CREATE TRIGGER student_learning_chapters_touch BEFORE UPDATE ON public.student_learning_chapters
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
DROP TRIGGER IF EXISTS student_learning_item_progress_touch ON public.student_learning_item_progress;
CREATE TRIGGER student_learning_item_progress_touch BEFORE UPDATE ON public.student_learning_item_progress
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- No personal curriculum or progress is seeded here. The signed-in user's
-- onboarding/import step will create semesters and the GATE catalog, with all
-- learner progress initially Not Started. Screenshot counters are source metadata,
-- not trusted current completion state.

-- Validate subject references so a user cannot attach another user's private
-- subject to their own semester, syllabus, lab, timetable or study log.
CREATE OR REPLACE FUNCTION public.assert_student_subject_visible_to_owner(p_subject_id uuid, p_user_id uuid)
RETURNS void LANGUAGE plpgsql SET search_path = public AS $$
DECLARE v_subject_owner uuid;
BEGIN
  SELECT owner_user_id INTO v_subject_owner
  FROM public.subjects
  WHERE id = p_subject_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Subject does not exist or is not accessible.';
  END IF;

  IF v_subject_owner IS NOT NULL AND v_subject_owner <> p_user_id THEN
    RAISE EXCEPTION 'Cannot link a subject owned by another user.';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.validate_student_semester_subject_owner()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  PERFORM public.assert_student_subject_visible_to_owner(NEW.subject_id, NEW.user_id);
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS student_semester_subjects_owner_check ON public.student_semester_subjects;
CREATE TRIGGER student_semester_subjects_owner_check
  BEFORE INSERT OR UPDATE OF user_id, subject_id ON public.student_semester_subjects
  FOR EACH ROW EXECUTE FUNCTION public.validate_student_semester_subject_owner();

CREATE OR REPLACE FUNCTION public.validate_student_schedule_subject_owner()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.owner_user_id IS NOT NULL THEN
    PERFORM public.assert_student_subject_visible_to_owner(NEW.subject_id, NEW.owner_user_id);
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS student_schedule_subject_owner_check ON public.class_schedule;
CREATE TRIGGER student_schedule_subject_owner_check
  BEFORE INSERT OR UPDATE OF owner_user_id, subject_id ON public.class_schedule
  FOR EACH ROW EXECUTE FUNCTION public.validate_student_schedule_subject_owner();

CREATE OR REPLACE FUNCTION public.validate_student_syllabus_subject_owner()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.owner_user_id IS NOT NULL THEN
    PERFORM public.assert_student_subject_visible_to_owner(NEW.subject_id, NEW.owner_user_id);
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS student_syllabus_subject_owner_check ON public.syllabus_topics;
CREATE TRIGGER student_syllabus_subject_owner_check
  BEFORE INSERT OR UPDATE OF owner_user_id, subject_id ON public.syllabus_topics
  FOR EACH ROW EXECUTE FUNCTION public.validate_student_syllabus_subject_owner();
DROP TRIGGER IF EXISTS student_lab_subject_owner_check ON public.lab_tasks;
CREATE TRIGGER student_lab_subject_owner_check
  BEFORE INSERT OR UPDATE OF owner_user_id, subject_id ON public.lab_tasks
  FOR EACH ROW EXECUTE FUNCTION public.validate_student_syllabus_subject_owner();

CREATE OR REPLACE FUNCTION public.validate_student_topic_link_subject_owner()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  PERFORM public.assert_student_subject_visible_to_owner(NEW.subject_id, NEW.user_id);
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS student_topic_links_subject_owner_check ON public.student_topic_links;
CREATE TRIGGER student_topic_links_subject_owner_check
  BEFORE INSERT OR UPDATE OF user_id, subject_id ON public.student_topic_links
  FOR EACH ROW EXECUTE FUNCTION public.validate_student_topic_link_subject_owner();

CREATE OR REPLACE FUNCTION public.validate_student_study_session_subject_owner()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.subject_id IS NOT NULL THEN
    PERFORM public.assert_student_subject_visible_to_owner(NEW.subject_id, NEW.user_id);
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS student_study_sessions_subject_owner_check ON public.student_study_sessions;
CREATE TRIGGER student_study_sessions_subject_owner_check
  BEFORE INSERT OR UPDATE OF user_id, subject_id ON public.student_study_sessions
  FOR EACH ROW EXECUTE FUNCTION public.validate_student_study_session_subject_owner();

CREATE UNIQUE INDEX IF NOT EXISTS class_schedule_version_slot_unique
  ON public.class_schedule(timetable_version_id, weekday, start_time)
  WHERE timetable_version_id IS NOT NULL;
