CREATE TABLE public.stream_submissions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), ticket bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
 created_at timestamptz NOT NULL DEFAULT now(), viewer_handle text NOT NULL,
 mode text NOT NULL, preset text NOT NULL, side_a jsonb NOT NULL, side_b jsonb NOT NULL DEFAULT '[]', slots jsonb NOT NULL DEFAULT '[]',
 note text NOT NULL DEFAULT '', is_app_user boolean NOT NULL DEFAULT false,
 status text NOT NULL DEFAULT 'pending', verdict text, creator_note text NOT NULL DEFAULT '', answered_at timestamptz
);
GRANT SELECT, UPDATE, DELETE ON public.stream_submissions TO authenticated;
GRANT ALL ON public.stream_submissions TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.stream_submissions_ticket_seq TO service_role;
ALTER TABLE public.stream_submissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY creator_admin_read ON public.stream_submissions FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY creator_admin_update ON public.stream_submissions FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY creator_admin_delete ON public.stream_submissions FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE INDEX stream_queue_idx ON public.stream_submissions(status, is_app_user DESC, ticket);
ALTER PUBLICATION supabase_realtime ADD TABLE public.stream_submissions;
CREATE TABLE public.creator_content (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), created_at timestamptz NOT NULL DEFAULT now(), title text NOT NULL, config jsonb NOT NULL
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.creator_content TO authenticated;
GRANT ALL ON public.creator_content TO service_role;
ALTER TABLE public.creator_content ENABLE ROW LEVEL SECURITY;
CREATE POLICY creator_content_admin ON public.creator_content FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE OR REPLACE FUNCTION public.submit_stream_question(payload jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p jsonb; pid text; player jsonb; seen text[] := '{}'; n integer; new_id uuid; new_ticket bigint; mode_key text := payload->>'mode'; a jsonb := payload->'sideA'; b jsonb := payload->'sideB'; sl jsonb := coalesce(payload->'slots','[]'::jsonb); preset_key text := payload->>'preset';
BEGIN
 IF length(trim(coalesce(payload->>'handle',''))) NOT BETWEEN 1 AND 40 OR length(coalesce(payload->>'note','')) > 280 OR mode_key NOT IN ('start_sit','trade','lineup') OR preset_key NOT IN ('ppr','half','std','sf','tep') THEN RAISE EXCEPTION 'Invalid submission'; END IF;
 IF jsonb_typeof(a) IS DISTINCT FROM 'array' OR jsonb_typeof(b) IS DISTINCT FROM 'array' OR jsonb_typeof(sl) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Select players'; END IF;
 IF jsonb_array_length(a) NOT BETWEEN 1 AND 12 OR jsonb_array_length(b) > 4 THEN RAISE EXCEPTION 'Too many players'; END IF;
 IF mode_key='start_sit' AND (jsonb_array_length(a)<>1 OR jsonb_array_length(b)<>1) THEN RAISE EXCEPTION 'Select one player per side'; END IF;
 IF mode_key='trade' AND (jsonb_array_length(a)>4 OR jsonb_array_length(b)<1) THEN RAISE EXCEPTION 'Select 1 to 4 per side'; END IF;
 IF mode_key='lineup' AND (jsonb_array_length(b)<>0 OR jsonb_array_length(sl)<>jsonb_array_length(a) OR (SELECT count(DISTINCT value) FROM jsonb_array_elements_text(sl))<>jsonb_array_length(sl)) THEN RAISE EXCEPTION 'Assign unique lineup slots'; END IF;
 SELECT pool INTO p FROM public.public_lab_snapshots WHERE preset=preset_key;
 IF p IS NULL THEN RAISE EXCEPTION 'Player data is updating'; END IF;
 n:=0;
 FOR pid IN SELECT jsonb_array_elements_text(a || b) LOOP
  IF pid=ANY(seen) THEN RAISE EXCEPTION 'Duplicate player'; END IF;
  seen:=array_append(seen,pid);
  SELECT value INTO player FROM jsonb_array_elements(p->'players') WHERE value->>'id'=pid LIMIT 1;
  IF player IS NULL THEN RAISE EXCEPTION 'Unknown player'; END IF;
  IF mode_key='lineup' THEN
   IF (sl->>n) NOT IN ('QB','RB1','RB2','WR1','WR2','TE','FLEX','SFLEX','K','DEF') THEN RAISE EXCEPTION 'Invalid slot'; END IF;
   IF (sl->>n)='FLEX' AND (player->>'pos') NOT IN ('RB','WR','TE') THEN RAISE EXCEPTION 'Invalid flex player';
   ELSIF (sl->>n)='SFLEX' AND (preset_key<>'sf' OR (player->>'pos') NOT IN ('QB','RB','WR','TE')) THEN RAISE EXCEPTION 'Invalid superflex player';
   ELSIF (sl->>n) NOT IN ('FLEX','SFLEX') AND regexp_replace(sl->>n,'[0-9]','','g')<>(player->>'pos') THEN RAISE EXCEPTION 'Invalid slot player'; END IF;
  END IF;
  n:=n+1;
 END LOOP;
 INSERT INTO public.stream_submissions(viewer_handle,mode,preset,side_a,side_b,slots,note,is_app_user)
 VALUES(trim(payload->>'handle'),mode_key,preset_key,a,b,sl,coalesce(payload->>'note',''),auth.uid() IS NOT NULL AND coalesce((payload->>'app')::boolean,false)) RETURNING id,ticket INTO new_id,new_ticket;
 RETURN jsonb_build_object('id',new_id,'ticket',new_ticket);
END $$;
REVOKE ALL ON FUNCTION public.submit_stream_question(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_stream_question(jsonb) TO anon, authenticated;
COMMENT ON FUNCTION public.submit_stream_question(jsonb) IS 'Write-only public submission; validates against scheduled public player snapshot, returns only caller ticket. Device app flag is a non-security hint and requires authentication.';