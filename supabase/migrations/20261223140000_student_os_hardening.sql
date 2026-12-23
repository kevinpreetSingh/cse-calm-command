-- Student OS hardening migration v1.6
-- Apply ONLY after migrations 20261223120000 and 20261223130000,
-- after restore-testing on a non-production Lovable Cloud database,
-- and alongside the matching application-code release.
-- Additive/constraint-hardening only. Does not delete or rewrite legacy rows.

-- -----------------------------------------------------------------------------
-- 1. Semester-scope user-owned notes, tasks and class notes.
-- Existing legacy rows intentionally keep semester_id NULL and remain archived
-- outside the Semester 4 workspace. New app writes must supply a workspace id.
-- -----------------------------------------------------------------------------
ALTER TABLE public.notes ADD COLUMN IF NOT EXISTS semester_id uuid;
ALTER TABLE public.tasks ADD COLUMN IF NOT EXISTS semester_id uuid;
ALTER TABLE public.class_notes ADD COLUMN IF NOT EXISTS semester_id uuid;

DO $$ BEGIN
  ALTER TABLE public.notes
    ADD CONSTRAINT notes_semester_owner_fk
    FOREIGN KEY (semester_id, user_id)
    REFERENCES public.student_semesters(id, user_id) ON DELETE RESTRICT;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE public.tasks
    ADD CONSTRAINT tasks_semester_owner_fk
    FOREIGN KEY (semester_id, user_id)
    REFERENCES public.student_semesters(id, user_id) ON DELETE RESTRICT;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE public.class_notes
    ADD CONSTRAINT class_notes_semester_owner_fk
    FOREIGN KEY (semester_id, user_id)
    REFERENCES public.student_semesters(id, user_id) ON DELETE RESTRICT;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE INDEX IF NOT EXISTS notes_user_semester_created_idx
  ON public.notes(user_id, semester_id, created_at DESC);
CREATE INDEX IF NOT EXISTS tasks_user_semester_due_idx
  ON public.tasks(user_id, semester_id, due_date, due_time);
CREATE INDEX IF NOT EXISTS class_notes_user_semester_date_idx
  ON public.class_notes(user_id, semester_id, date DESC);

-- Enforce that new semester-scoped operational content belongs to a workspace,
-- never to a historical summary. Legacy rows with NULL semester_id are retained.
CREATE OR REPLACE FUNCTION public.assert_student_operational_workspace()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE v_kind text;
BEGIN
  IF NEW.semester_id IS NULL THEN
    -- Preserve pre-existing legacy records. New application writes must provide
    -- semester_id explicitly; enforced in app and by the insert-specific trigger.
    IF TG_OP = 'INSERT' THEN
      RAISE EXCEPTION 'New operational records must be linked to a semester workspace.';
    END IF;
    RETURN NEW;
  END IF;

  SELECT record_kind INTO v_kind
  FROM public.student_semesters
  WHERE id = NEW.semester_id AND user_id = NEW.user_id;

  IF NOT FOUND OR v_kind <> 'workspace' THEN
    RAISE EXCEPTION 'Operational records must reference your own workspace semester.';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS notes_workspace_guard ON public.notes;
CREATE TRIGGER notes_workspace_guard
  BEFORE INSERT OR UPDATE OF semester_id, user_id ON public.notes
  FOR EACH ROW EXECUTE FUNCTION public.assert_student_operational_workspace();
DROP TRIGGER IF EXISTS tasks_workspace_guard ON public.tasks;
CREATE TRIGGER tasks_workspace_guard
  BEFORE INSERT OR UPDATE OF semester_id, user_id ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION public.assert_student_operational_workspace();
DROP TRIGGER IF EXISTS class_notes_workspace_guard ON public.class_notes;
CREATE TRIGGER class_notes_workspace_guard
  BEFORE INSERT OR UPDATE OF semester_id, user_id ON public.class_notes
  FOR EACH ROW EXECUTE FUNCTION public.assert_student_operational_workspace();

-- -----------------------------------------------------------------------------
-- 2. Timetable invariants and dated one-off exceptions.
-- Legacy class_schedule rows have both owner_user_id and timetable_version_id
-- NULL. New Student OS rows must populate both.
-- -----------------------------------------------------------------------------
DO $$ BEGIN
  ALTER TABLE public.class_schedule
    ADD CONSTRAINT class_schedule_owner_version_pair_check
    CHECK (
      (owner_user_id IS NULL AND timetable_version_id IS NULL)
      OR
      (owner_user_id IS NOT NULL AND timetable_version_id IS NOT NULL)
    ) NOT VALID;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
ALTER TABLE public.class_schedule
  VALIDATE CONSTRAINT class_schedule_owner_version_pair_check;

-- Needed for a composite FK that ensures an exception can only alter a slot
-- belonging to the same owner and timetable version.
DO $$ BEGIN
  ALTER TABLE public.class_schedule
    ADD CONSTRAINT class_schedule_id_owner_version_unique
    UNIQUE (id, owner_user_id, timetable_version_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- The original project migration granted DELETE on class_schedule. The first
-- Student OS migration intentionally omitted a new DELETE grant but did not
-- revoke the old grant, so revoke it explicitly now. Rows are archived instead.
REVOKE DELETE ON public.class_schedule FROM authenticated;

CREATE TABLE IF NOT EXISTS public.student_timetable_exceptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  semester_id uuid NOT NULL,
  timetable_version_id uuid NOT NULL,
  exception_date date NOT NULL,
  exception_type text NOT NULL CHECK (exception_type IN ('cancel', 'replace', 'extra')),
  original_class_schedule_id uuid,
  replacement_subject_id uuid,
  replacement_start_time time,
  replacement_end_time time,
  replacement_session_type text,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT student_timetable_exceptions_semester_owner_fk
    FOREIGN KEY (semester_id, user_id)
    REFERENCES public.student_semesters(id, user_id) ON DELETE RESTRICT,
  CONSTRAINT student_timetable_exceptions_version_owner_fk
    FOREIGN KEY (timetable_version_id, user_id)
    REFERENCES public.student_timetable_versions(id, user_id) ON DELETE RESTRICT,
  CONSTRAINT student_timetable_exceptions_original_slot_owner_fk
    FOREIGN KEY (original_class_schedule_id, user_id, timetable_version_id)
    REFERENCES public.class_schedule(id, owner_user_id, timetable_version_id) ON DELETE RESTRICT,
  CONSTRAINT student_timetable_exceptions_replacement_subject_fk
    FOREIGN KEY (replacement_subject_id)
    REFERENCES public.subjects(id) ON DELETE RESTRICT,
  CONSTRAINT student_timetable_exceptions_shape_check CHECK (
    (exception_type = 'cancel'
      AND original_class_schedule_id IS NOT NULL
      AND replacement_subject_id IS NULL
      AND replacement_start_time IS NULL
      AND replacement_end_time IS NULL)
    OR
    (exception_type = 'replace'
      AND original_class_schedule_id IS NOT NULL
      AND replacement_subject_id IS NOT NULL
      AND replacement_start_time IS NOT NULL
      AND replacement_end_time IS NOT NULL
      AND replacement_end_time > replacement_start_time)
    OR
    (exception_type = 'extra'
      AND original_class_schedule_id IS NULL
      AND replacement_subject_id IS NOT NULL
      AND replacement_start_time IS NOT NULL
      AND replacement_end_time IS NOT NULL
      AND replacement_end_time > replacement_start_time)
  )
);

ALTER TABLE public.student_timetable_exceptions ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.student_timetable_exceptions TO authenticated;
DROP POLICY IF EXISTS student_timetable_exceptions_own ON public.student_timetable_exceptions;
CREATE POLICY student_timetable_exceptions_own
  ON public.student_timetable_exceptions FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE UNIQUE INDEX IF NOT EXISTS student_timetable_exceptions_source_date_unique
  ON public.student_timetable_exceptions(user_id, exception_date, original_class_schedule_id)
  WHERE original_class_schedule_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS student_timetable_exceptions_extra_slot_unique
  ON public.student_timetable_exceptions(user_id, exception_date, replacement_start_time)
  WHERE exception_type = 'extra';
CREATE INDEX IF NOT EXISTS student_timetable_exceptions_date_idx
  ON public.student_timetable_exceptions(user_id, semester_id, exception_date);

CREATE OR REPLACE FUNCTION public.validate_student_timetable_exception_subject()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.replacement_subject_id IS NOT NULL THEN
    PERFORM public.assert_student_subject_visible_to_owner(NEW.replacement_subject_id, NEW.user_id);
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS student_timetable_exception_subject_check ON public.student_timetable_exceptions;
CREATE TRIGGER student_timetable_exception_subject_check
  BEFORE INSERT OR UPDATE OF user_id, replacement_subject_id
  ON public.student_timetable_exceptions
  FOR EACH ROW EXECUTE FUNCTION public.validate_student_timetable_exception_subject();

DROP TRIGGER IF EXISTS student_timetable_exceptions_touch ON public.student_timetable_exceptions;
CREATE TRIGGER student_timetable_exceptions_touch BEFORE UPDATE ON public.student_timetable_exceptions
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- -----------------------------------------------------------------------------
-- 3. Archive-safe GATE curriculum and study history.
-- The initial foundation migration used ON DELETE CASCADE for learning hierarchy
-- and study sessions. That would erase progress when a course/chapter is deleted.
-- Archive instead; prevent authenticated DELETE and use RESTRICT FKs.
-- -----------------------------------------------------------------------------
ALTER TABLE public.student_learning_tracks ADD COLUMN IF NOT EXISTS archived_at timestamptz;
ALTER TABLE public.student_learning_courses ADD COLUMN IF NOT EXISTS archived_at timestamptz;
ALTER TABLE public.student_learning_chapters ADD COLUMN IF NOT EXISTS archived_at timestamptz;
ALTER TABLE public.student_learning_items ADD COLUMN IF NOT EXISTS archived_at timestamptz;

ALTER TABLE public.student_learning_courses DROP CONSTRAINT IF EXISTS student_learning_courses_track_owner_fk;
ALTER TABLE public.student_learning_courses
  ADD CONSTRAINT student_learning_courses_track_owner_fk
  FOREIGN KEY (track_id, user_id)
  REFERENCES public.student_learning_tracks(id, user_id) ON DELETE RESTRICT;

ALTER TABLE public.student_learning_chapters DROP CONSTRAINT IF EXISTS student_learning_chapters_course_owner_fk;
ALTER TABLE public.student_learning_chapters
  ADD CONSTRAINT student_learning_chapters_course_owner_fk
  FOREIGN KEY (course_id, user_id)
  REFERENCES public.student_learning_courses(id, user_id) ON DELETE RESTRICT;

ALTER TABLE public.student_learning_items DROP CONSTRAINT IF EXISTS student_learning_items_chapter_owner_fk;
ALTER TABLE public.student_learning_items
  ADD CONSTRAINT student_learning_items_chapter_owner_fk
  FOREIGN KEY (chapter_id, user_id)
  REFERENCES public.student_learning_chapters(id, user_id) ON DELETE RESTRICT;

ALTER TABLE public.student_learning_item_progress DROP CONSTRAINT IF EXISTS student_learning_item_progress_item_owner_fk;
ALTER TABLE public.student_learning_item_progress
  ADD CONSTRAINT student_learning_item_progress_item_owner_fk
  FOREIGN KEY (item_id, user_id)
  REFERENCES public.student_learning_items(id, user_id) ON DELETE RESTRICT;

ALTER TABLE public.student_topic_links DROP CONSTRAINT IF EXISTS student_topic_links_chapter_owner_fk;
ALTER TABLE public.student_topic_links
  ADD CONSTRAINT student_topic_links_chapter_owner_fk
  FOREIGN KEY (chapter_id, user_id)
  REFERENCES public.student_learning_chapters(id, user_id) ON DELETE RESTRICT;

ALTER TABLE public.student_study_sessions DROP CONSTRAINT IF EXISTS student_study_sessions_course_owner_fk;
ALTER TABLE public.student_study_sessions
  ADD CONSTRAINT student_study_sessions_course_owner_fk
  FOREIGN KEY (course_id, user_id)
  REFERENCES public.student_learning_courses(id, user_id) ON DELETE RESTRICT;

ALTER TABLE public.student_study_sessions DROP CONSTRAINT IF EXISTS student_study_sessions_chapter_owner_fk;
ALTER TABLE public.student_study_sessions
  ADD CONSTRAINT student_study_sessions_chapter_owner_fk
  FOREIGN KEY (chapter_id, user_id)
  REFERENCES public.student_learning_chapters(id, user_id) ON DELETE RESTRICT;

ALTER TABLE public.student_study_sessions DROP CONSTRAINT IF EXISTS student_study_sessions_item_owner_fk;
ALTER TABLE public.student_study_sessions
  ADD CONSTRAINT student_study_sessions_item_owner_fk
  FOREIGN KEY (learning_item_id, user_id)
  REFERENCES public.student_learning_items(id, user_id) ON DELETE RESTRICT;

REVOKE DELETE ON public.student_learning_tracks,
  public.student_learning_courses,
  public.student_learning_chapters,
  public.student_learning_items,
  public.student_learning_item_progress,
  public.student_topic_links,
  public.student_study_sessions
FROM authenticated;

CREATE INDEX IF NOT EXISTS student_learning_tracks_active_idx
  ON public.student_learning_tracks(user_id, track_type) WHERE archived_at IS NULL;
CREATE INDEX IF NOT EXISTS student_learning_courses_active_idx
  ON public.student_learning_courses(user_id, track_id, sort_order) WHERE archived_at IS NULL;
CREATE INDEX IF NOT EXISTS student_learning_chapters_active_idx
  ON public.student_learning_chapters(user_id, course_id, sort_order) WHERE archived_at IS NULL;
CREATE INDEX IF NOT EXISTS student_learning_items_active_idx
  ON public.student_learning_items(user_id, chapter_id, item_type, item_number) WHERE archived_at IS NULL;

-- No records are seeded here. The application must filter archived_at IS NULL,
-- use the date-effective timetable resolver plus these exceptions, and set
-- semester_id on every new note/task/class-note record.
