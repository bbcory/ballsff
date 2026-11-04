-- Password recovery without email: one hashed, single-use recovery code per account.
CREATE TABLE IF NOT EXISTS public.account_recovery_codes (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  code_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  failed_attempts integer NOT NULL DEFAULT 0,
  locked_until timestamptz
);

-- Only the server (service role) reads or writes codes; nobody can query them from the app.
ALTER TABLE public.account_recovery_codes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.account_recovery_codes FROM anon, authenticated;
GRANT ALL ON public.account_recovery_codes TO service_role;
