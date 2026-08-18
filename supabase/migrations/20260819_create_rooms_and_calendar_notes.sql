-- Applied remotely via Supabase MCP: create_rooms_and_calendar_notes
CREATE TABLE public.rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL DEFAULT '우리 달력',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.calendar_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  date date NOT NULL,
  start_time time,
  end_time time,
  text text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX calendar_notes_room_date_idx ON public.calendar_notes (room_id, date);

ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.calendar_notes ENABLE ROW LEVEL SECURITY;

CREATE POLICY rooms_select_by_code
  ON public.rooms FOR SELECT TO anon, authenticated
  USING (true);

CREATE POLICY rooms_insert
  ON public.rooms FOR INSERT TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY notes_select
  ON public.calendar_notes FOR SELECT TO anon, authenticated
  USING (true);

CREATE POLICY notes_insert
  ON public.calendar_notes FOR INSERT TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY notes_update
  ON public.calendar_notes FOR UPDATE TO anon, authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY notes_delete
  ON public.calendar_notes FOR DELETE TO anon, authenticated
  USING (true);
