/* Beta testers: accounts the site admin has let into features that are still being tested (first use: Rebuild).
   A role like the others, so it lives in user_roles and is granted and removed only by the site admin through
   lib/rebuild-beta.functions.ts. It carries no admin powers. */
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'beta';
