-- Applied remotely via Supabase MCP: add_room_members_for_my_rooms
ALTER TABLE public.rooms
  ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS public.room_members (
  room_id uuid NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'member')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (room_id, user_id)
);

CREATE INDEX IF NOT EXISTS room_members_user_id_idx ON public.room_members (user_id);

ALTER TABLE public.room_members ENABLE ROW LEVEL SECURITY;

CREATE POLICY room_members_select
  ON public.room_members FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY room_members_insert
  ON public.room_members FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY room_members_delete
  ON public.room_members FOR DELETE TO authenticated
  USING (user_id = auth.uid());
