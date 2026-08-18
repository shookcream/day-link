-- Applied remotely via Supabase MCP: add_note_author
ALTER TABLE public.calendar_notes
  ADD COLUMN author_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN author_name text;

CREATE INDEX calendar_notes_author_id_idx ON public.calendar_notes (author_id);
