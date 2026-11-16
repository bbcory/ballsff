ALTER TABLE public.pack_boxes ADD COLUMN IF NOT EXISTS juiced boolean NOT NULL DEFAULT false;
NOTIFY pgrst, 'reload schema';