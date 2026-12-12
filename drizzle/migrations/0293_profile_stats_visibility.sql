-- Who can see a member's Fantasy Stats on their profile (public / friends / private).
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS stats_visibility text NOT NULL DEFAULT 'public';
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_stats_visibility_check;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_stats_visibility_check CHECK (stats_visibility IN ('public', 'friends', 'private'));
