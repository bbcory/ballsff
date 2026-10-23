DROP POLICY IF EXISTS "Anyone can view team badges" ON public.team_badges;
CREATE POLICY "Signed-in users view team badges" ON public.team_badges FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "Anyone can view weekly awards" ON public.weekly_awards;
CREATE POLICY "Signed-in users view weekly awards" ON public.weekly_awards FOR SELECT TO authenticated USING (true);
REVOKE SELECT ON public.team_badges, public.weekly_awards FROM anon;