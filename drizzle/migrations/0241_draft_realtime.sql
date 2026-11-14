-- Draft rooms update the moment a pick is made: stream draft and pick changes to
-- members (existing "members read draft" / "members read picks" policies apply).
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'drafts') THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.drafts;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'draft_picks_v2') THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.draft_picks_v2;
    END IF;
  END IF;
END $$;
