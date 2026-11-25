ALTER TABLE public.attendance ADD CONSTRAINT attendance_unique_user_slot UNIQUE (user_id, attendance_date, class_schedule_id);
ALTER TABLE public.attendance DROP CONSTRAINT attendance_unique_slot;

ALTER TABLE public.settings ADD CONSTRAINT settings_user_unique UNIQUE (user_id);
ALTER TABLE public.settings ADD CONSTRAINT settings_subgroup_valid CHECK (subgroup IN ('3C21','3C22','3C23'));

CREATE TABLE public.user_syllabus_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  syllabus_topic_id uuid NOT NULL REFERENCES public.syllabus_topics(id) ON DELETE CASCADE,
  status public.progress_status NOT NULL DEFAULT 'Not Started',
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, syllabus_topic_id)
);
CREATE TABLE public.user_lab_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  lab_task_id uuid NOT NULL REFERENCES public.lab_tasks(id) ON DELETE CASCADE,
  status public.progress_status NOT NULL DEFAULT 'Not Started',
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, lab_task_id)
);
CREATE TABLE public.user_subject_targets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  subject_id uuid NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  target integer NOT NULL DEFAULT 75 CHECK (target BETWEEN 0 AND 100),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, subject_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_syllabus_progress, public.user_lab_progress, public.user_subject_targets TO authenticated;
GRANT ALL ON public.user_syllabus_progress, public.user_lab_progress, public.user_subject_targets TO service_role;
ALTER TABLE public.user_syllabus_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_lab_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_subject_targets ENABLE ROW LEVEL SECURITY;
CREATE POLICY usp_own ON public.user_syllabus_progress FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY ulp_own ON public.user_lab_progress FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY ust_own ON public.user_subject_targets FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE TRIGGER usp_touch BEFORE UPDATE ON public.user_syllabus_progress FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER ulp_touch BEFORE UPDATE ON public.user_lab_progress FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER ust_touch BEFORE UPDATE ON public.user_subject_targets FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

INSERT INTO public.user_syllabus_progress (user_id, syllabus_topic_id, status)
  SELECT '8aeec936-7fee-42b9-a76f-701e07427d08', id, status FROM public.syllabus_topics WHERE status <> 'Not Started';
INSERT INTO public.user_lab_progress (user_id, lab_task_id, status)
  SELECT '8aeec936-7fee-42b9-a76f-701e07427d08', id, status FROM public.lab_tasks WHERE status <> 'Not Started';
INSERT INTO public.user_subject_targets (user_id, subject_id, target)
  SELECT '8aeec936-7fee-42b9-a76f-701e07427d08', id, target_attendance_percentage FROM public.subjects;
INSERT INTO public.settings (user_id, subgroup) VALUES ('8aeec936-7fee-42b9-a76f-701e07427d08', '3C23') ON CONFLICT (user_id) DO NOTHING;

COMMENT ON COLUMN public.syllabus_topics.status IS 'DEPRECATED: replaced by user_syllabus_progress';
COMMENT ON COLUMN public.lab_tasks.status IS 'DEPRECATED: replaced by user_lab_progress';
COMMENT ON COLUMN public.subjects.target_attendance_percentage IS 'DEPRECATED: default only; per-user value in user_subject_targets';

DROP POLICY subjects_all ON public.subjects;
DROP POLICY class_schedule_all ON public.class_schedule;
DROP POLICY syllabus_all ON public.syllabus_topics;
DROP POLICY lab_tasks_all ON public.lab_tasks;
REVOKE INSERT, UPDATE, DELETE ON public.subjects, public.class_schedule, public.syllabus_topics, public.lab_tasks FROM authenticated, anon;
GRANT SELECT ON public.subjects, public.class_schedule, public.syllabus_topics, public.lab_tasks TO authenticated;
CREATE POLICY subjects_read ON public.subjects FOR SELECT TO authenticated USING (true);
CREATE POLICY class_schedule_read ON public.class_schedule FOR SELECT TO authenticated USING (true);
CREATE POLICY syllabus_read ON public.syllabus_topics FOR SELECT TO authenticated USING (true);
CREATE POLICY lab_tasks_read ON public.lab_tasks FOR SELECT TO authenticated USING (true);