CREATE TYPE public.class_work_type AS ENUM ('CW', 'LW');

CREATE TABLE public.class_notes (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL DEFAULT auth.uid(),
  attendance_id uuid NOT NULL UNIQUE REFERENCES public.attendance(id) ON DELETE CASCADE,
  class_schedule_id uuid NOT NULL REFERENCES public.class_schedule(id) ON DELETE CASCADE,
  subject_id uuid NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  date date NOT NULL,
  work_type public.class_work_type NOT NULL,
  content text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.class_notes TO authenticated;
GRANT ALL ON public.class_notes TO service_role;
ALTER TABLE public.class_notes ENABLE ROW LEVEL SECURITY;
CREATE POLICY class_notes_own ON public.class_notes FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TRIGGER class_notes_touch BEFORE UPDATE ON public.class_notes
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE INDEX class_notes_date_idx ON public.class_notes (date);
CREATE INDEX class_notes_subject_idx ON public.class_notes (subject_id);

CREATE TABLE public.class_note_attachments (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL DEFAULT auth.uid(),
  class_notes_id uuid NOT NULL REFERENCES public.class_notes(id) ON DELETE CASCADE,
  attendance_id uuid NOT NULL REFERENCES public.attendance(id) ON DELETE CASCADE,
  file_url text NOT NULL,
  file_name text NOT NULL,
  mime_type text,
  file_size integer,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.class_note_attachments TO authenticated;
GRANT ALL ON public.class_note_attachments TO service_role;
ALTER TABLE public.class_note_attachments ENABLE ROW LEVEL SECURITY;
CREATE POLICY class_note_attachments_own ON public.class_note_attachments FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE INDEX class_note_attachments_note_idx ON public.class_note_attachments (class_notes_id);

CREATE POLICY "class note photos select own" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'class-note-photos' AND owner = auth.uid());
CREATE POLICY "class note photos insert own" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'class-note-photos' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "class note photos update own" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'class-note-photos' AND owner = auth.uid());
CREATE POLICY "class note photos delete own" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'class-note-photos' AND owner = auth.uid());