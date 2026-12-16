-- Post Agent (Dec 16, 2026): replaces the content calendar's approve-every-post flow.
-- Every post the agent plans, writes, renders and hands to Buffer, one row each.
-- Status: planned → ready (written + fact-checked) → rendering (claimed by the GitHub render job)
-- → rendered (media saved) → queued (sent to Buffer) → posted, or dropped (didn't clear the bar) / failed.
CREATE TABLE IF NOT EXISTS public.post_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  day date NOT NULL,
  slot integer NOT NULL,
  platform text NOT NULL CHECK (platform IN ('x', 'tiktok')),
  format text NOT NULL CHECK (format IN ('image', 'video')),
  template text NOT NULL,
  kind text NOT NULL,
  sport text NOT NULL DEFAULT 'nfl',
  post_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'planned' CHECK (status IN ('planned', 'ready', 'rendering', 'rendered', 'queued', 'posted', 'dropped', 'failed')),
  data jsonb,
  facts jsonb,
  caption text NOT NULL DEFAULT '',
  checks jsonb,
  media_path text,
  media_url text,
  buffer_post_id text,
  post_url text,
  error text,
  attempts integer NOT NULL DEFAULT 0,
  claimed_at timestamptz,
  posted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (day, platform, slot)
);
CREATE INDEX IF NOT EXISTS post_queue_due ON public.post_queue (status, post_at);
CREATE INDEX IF NOT EXISTS post_queue_day ON public.post_queue (day);

ALTER TABLE public.post_queue ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Site admins read the post queue" ON public.post_queue;
CREATE POLICY "Site admins read the post queue" ON public.post_queue
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
REVOKE ALL ON public.post_queue FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.post_queue FROM authenticated;
GRANT SELECT ON public.post_queue TO authenticated;
GRANT ALL ON public.post_queue TO service_role;

-- Rendered images and videos. Public on purpose: Buffer downloads each file by its link when the post is created.
-- Files hold only what is posted publicly anyway, and the nightly cleanup removes them after 7 days.
INSERT INTO storage.buckets (id, name, public) VALUES ('post-media', 'post-media', true) ON CONFLICT (id) DO UPDATE SET public = true;
