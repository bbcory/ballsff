-- Members can't edit chat or DM messages at all (no update rules exist), so the edit guards
-- added in 0228 are unnecessary; drop them so a future edit feature (e.g. a commissioner
-- pinning someone else's photo message) isn't silently blocked.
DROP POLICY IF EXISTS "Chat photos stay the sender's on edit" ON public.chat_messages;
DROP POLICY IF EXISTS "DM photos stay the sender's on edit" ON public.dm_messages;