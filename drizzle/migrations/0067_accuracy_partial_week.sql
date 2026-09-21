ALTER TABLE public.projection_accuracy_runs
  ADD COLUMN IF NOT EXISTS partial boolean NOT NULL DEFAULT false;