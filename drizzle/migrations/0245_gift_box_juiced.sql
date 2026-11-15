-- Gift boxes: the admin chooses whether the box shows it's juiced (JUICED sticker, odds boost
-- named on the box and pop-up). Off = the box looks normal and the boost stays a surprise.
ALTER TABLE public.pack_boxes ADD COLUMN IF NOT EXISTS juiced boolean NOT NULL DEFAULT false;
NOTIFY pgrst, 'reload schema';
