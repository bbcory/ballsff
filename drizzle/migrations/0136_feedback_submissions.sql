CREATE TABLE public.feedback_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  category text NOT NULL DEFAULT 'general' CHECK (category IN ('bug','feature','data_scoring','ui_experience','general')),
  sentiment text CHECK (sentiment IN ('positive','neutral','frustrated')),
  rating smallint CHECK (rating BETWEEN 1 AND 5),
  message text NOT NULL CHECK (char_length(message) BETWEEN 3 AND 2000),
  screenshot_path text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new','under_review','planned','resolved','dismissed')),
  priority text NOT NULL DEFAULT 'medium' CHECK (priority IN ('low','medium','high','critical')),
  admin_notes text NOT NULL DEFAULT '',
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX feedback_submissions_status_idx ON public.feedback_submissions (status, created_at DESC);
CREATE INDEX feedback_submissions_user_idx ON public.feedback_submissions (user_id, created_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.feedback_submissions TO authenticated;
GRANT ALL ON public.feedback_submissions TO service_role;
ALTER TABLE public.feedback_submissions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users submit own feedback" ON public.feedback_submissions FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND status = 'new' AND admin_notes = '' AND reviewed_by IS NULL);
CREATE POLICY "Admins read feedback" ON public.feedback_submissions FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins update feedback" ON public.feedback_submissions FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins delete feedback" ON public.feedback_submissions FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.feedback_intake_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE recent int;
BEGIN
  IF EXISTS (SELECT 1 FROM public.site_settings WHERE key = 'feedback_enabled' AND (value->>'enabled')::boolean = false) THEN
    RAISE EXCEPTION 'Feedback is paused right now.';
  END IF;
  SELECT count(*) INTO recent FROM public.feedback_submissions
    WHERE user_id = NEW.user_id AND created_at > now() - interval '1 hour';
  IF recent >= 5 THEN
    RAISE EXCEPTION 'You''ve sent a lot of feedback recently. Try again in a bit.';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER feedback_intake_guard BEFORE INSERT ON public.feedback_submissions
  FOR EACH ROW EXECUTE FUNCTION public.feedback_intake_guard();

CREATE POLICY "Users upload own feedback screenshots" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'feedback' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Admins read feedback screenshots" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'feedback' AND public.has_role(auth.uid(), 'admin'));