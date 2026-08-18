-- Applied remotely via Supabase MCP: personal_notes_and_optional_rooms
ALTER TABLE public.calendar_notes
  ALTER COLUMN room_id DROP NOT NULL;

DROP POLICY IF EXISTS notes_select ON public.calendar_notes;
DROP POLICY IF EXISTS notes_insert ON public.calendar_notes;
DROP POLICY IF EXISTS notes_update ON public.calendar_notes;
DROP POLICY IF EXISTS notes_delete ON public.calendar_notes;

CREATE POLICY notes_select ON public.calendar_notes
  FOR SELECT TO authenticated
  USING (
    (room_id IS NULL AND author_id = auth.uid())
    OR (room_id IS NOT NULL)
  );

CREATE POLICY notes_insert ON public.calendar_notes
  FOR INSERT TO authenticated
  WITH CHECK (
    author_id = auth.uid()
    AND (
      room_id IS NULL
      OR EXISTS (SELECT 1 FROM public.rooms r WHERE r.id = room_id)
    )
  );

CREATE POLICY notes_update ON public.calendar_notes
  FOR UPDATE TO authenticated
  USING (author_id = auth.uid())
  WITH CHECK (author_id = auth.uid());

CREATE POLICY notes_delete ON public.calendar_notes
  FOR DELETE TO authenticated
  USING (author_id = auth.uid());
