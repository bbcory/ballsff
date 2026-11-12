-- Chat photo privacy: a message may only carry a photo from the sender's own upload folder.
-- Without this, a member could post a message pointing at someone else's photo path and,
-- through the "Readers of the message read chat images" storage rule, read that photo.
-- Server inserts (service role) bypass RLS and are unaffected.
DROP POLICY IF EXISTS "Chat photos come from the sender" ON public.chat_messages;
CREATE POLICY "Chat photos come from the sender" ON public.chat_messages
  AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (image_path IS NULL OR split_part(image_path, '/', 1) = auth.uid()::text);

DROP POLICY IF EXISTS "DM photos come from the sender" ON public.dm_messages;
CREATE POLICY "DM photos come from the sender" ON public.dm_messages
  AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (image_path IS NULL OR split_part(image_path, '/', 1) = auth.uid()::text);

-- Same guard if a message is ever edited.
DROP POLICY IF EXISTS "Chat photos stay the sender's on edit" ON public.chat_messages;
CREATE POLICY "Chat photos stay the sender's on edit" ON public.chat_messages
  AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (true)
  WITH CHECK (image_path IS NULL OR split_part(image_path, '/', 1) = auth.uid()::text);

DROP POLICY IF EXISTS "DM photos stay the sender's on edit" ON public.dm_messages;
CREATE POLICY "DM photos stay the sender's on edit" ON public.dm_messages
  AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (true)
  WITH CHECK (image_path IS NULL OR split_part(image_path, '/', 1) = auth.uid()::text);