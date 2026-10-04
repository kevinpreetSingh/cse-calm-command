CREATE TABLE public.cron_tokens (
  name text PRIMARY KEY,
  token text NOT NULL
);
GRANT ALL ON public.cron_tokens TO service_role;
ALTER TABLE public.cron_tokens ENABLE ROW LEVEL SECURITY;
INSERT INTO public.cron_tokens(name, token)
VALUES ('reminders', encode(extensions.gen_random_bytes(32), 'hex'));