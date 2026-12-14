# Moving off Lovable: working files

The plan is the Claude doc "BB Sports: moving off Lovable". This folder holds what the plan runs.

| File | What it is |
|---|---|
| `.github/workflows/deploy-test.yml` | Builds the app and deploys it to the TEST address (Worker `bbsports-test`). Refuses to deploy a build that contains the Lovable project id. Carries only database keys: no push, Discord, X, PFF, odds or AI keys, so the copy cannot notify, post or spend. |
| `.github/workflows/move-db.yml` | "Move: database task". Acts on the NEW database only (refuses the Lovable one). Tasks: check, restore, after-restore, jobs-off, jobs-night, jobs-all. |
| `docs/move/cron-jobs.sql` | The 47 scheduled jobs as they ran on Lovable on Dec 14, 2026. The export does not carry them. `__BASE__` is filled in by the job. |

## GitHub secrets (Settings > Secrets and variables > Actions)

`CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`, `NEW_SUPABASE_URL`, `NEW_SUPABASE_PROJECT_ID`, `NEW_SUPABASE_PUBLISHABLE_KEY`, `NEW_SUPABASE_SERVICE_ROLE_KEY`, `NEW_SUPABASE_DB_URL` (the Session pooler connection string with the password filled in).

## Restore

Facts from Lovable's reading of the Dec 14 export (`ballsff_261214.backup`, 336 MB): pg_dump 18.7, zstd, from Postgres 17.6; 3,700 entries; schemas auth, storage, public, realtime, vault, extensions, graphql, pgbouncer, drizzle, supabase_migrations, cron. 32 accounts, all with bcrypt passwords, 32 sign-in identities, so passwords carry. Sessions do not.

A fresh Supabase project already has auth, storage, realtime, vault and cron, so the file is never restored whole. The job runs four passes: accounts (data only) first; then the whole public schema and the drizzle migration log, keeping access rules (56 tables have narrower grants than the default, e.g. profiles has no table SELECT for signed-in users and account_recovery_codes has none at all); then bucket rows, the 24 file policies, triggers on auth.users and the live-update table list; nothing else.

Steps:
1. New Supabase project > Storage > Settings: raise the upload size limit to 1 GB (the default 50 MB is too small for the 336 MB file).
2. Storage > New bucket named `move`, private. Upload the export file into it.
3. GitHub > Actions > "Move: database task" > Run workflow > task `restore`, backup = the file's name.
4. The last lines compare counts with the file: tables 316, policies 375, functions 104, triggers 66, indexes 289, RLS off 0, file policies 24, and check three narrow access rules stayed narrow.
5. Delete the file from the `move` bucket afterwards: it holds every account's sign-in data.

## Rules

- The export file contains every account's sign-in data. Never commit it, never paste any of it in a chat, delete every copy but one after the move.
- Jobs on the new database must never call a Lovable address (the job refuses).
- Errors about objects that already exist are expected when restoring into a fresh Supabase project (it ships with its own auth and storage tables). The job prints them grouped by kind.
- The cron schema is not restored (jobs are re-created from `cron-jobs.sql`). File rows (storage.objects) are not restored either: the 20 files are uploaded through the Storage API, which creates their rows at the same paths.
