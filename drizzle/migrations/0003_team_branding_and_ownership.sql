CREATE TABLE public.team_branding (
  espn_team_id integer PRIMARY KEY,
  owner_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text,
  image_path text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.team_branding TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.team_branding TO authenticated;
GRANT ALL ON public.team_branding TO service_role;

ALTER TABLE public.team_branding ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members can view team branding"
ON public.team_branding FOR SELECT TO authenticated
USING (true);

CREATE POLICY "Members can claim an unowned team"
ON public.team_branding FOR INSERT TO authenticated
WITH CHECK (owner_user_id = auth.uid());

CREATE POLICY "Owners and commissioners can update team branding"
ON public.team_branding FOR UPDATE TO authenticated
USING (owner_user_id = auth.uid() OR public.has_role(auth.uid(), 'commish'))
WITH CHECK (owner_user_id = auth.uid() OR public.has_role(auth.uid(), 'commish'));

CREATE POLICY "Owners and commissioners can delete team branding"
ON public.team_branding FOR DELETE TO authenticated
USING (owner_user_id = auth.uid() OR public.has_role(auth.uid(), 'commish'));

CREATE TRIGGER team_branding_updated_at
BEFORE UPDATE ON public.team_branding
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE POLICY "Members can view team images"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'team-images');

CREATE POLICY "Members can upload their team images"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'team-images'
  AND (
    (storage.foldername(name))[1] = auth.uid()::text
    OR public.has_role(auth.uid(), 'commish')
  )
);

CREATE POLICY "Owners and commissioners can update team images"
ON storage.objects FOR UPDATE TO authenticated
USING (
  bucket_id = 'team-images'
  AND (
    owner_id = auth.uid()::text
    OR public.has_role(auth.uid(), 'commish')
  )
)
WITH CHECK (
  bucket_id = 'team-images'
  AND (
    owner_id = auth.uid()::text
    OR public.has_role(auth.uid(), 'commish')
  )
);

CREATE POLICY "Owners and commissioners can delete team images"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'team-images'
  AND (
    owner_id = auth.uid()::text
    OR public.has_role(auth.uid(), 'commish')
  )
);