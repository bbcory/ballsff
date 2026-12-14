# Moving off Lovable: working files

The plan is the Claude doc "BB Sports: moving off Lovable". This folder holds what the plan runs.

| File | What it is |
|---|---|
| `.github/workflows/deploy-test.yml` | Builds the app and deploys it to the TEST address (Worker `bbsports-test`). Refuses to deploy a build that contains the Lovable project id. Carries only database keys: no push, Discord, X, PFF, odds or AI keys, so the copy cannot notify, post or spend. |
| `.github/workflows/move-db.yml` | "Move: database task". Acts on the NEW database only (refuses the Lovable one). Tasks: check, restore, after-restore, jobs-off, jobs-night, jobs-all. |
| `docs/move/cron-jobs.sql` | The 47 scheduled jobs as they ran on Lovable on Dec 14, 2026. The export does not carry them. `__BASE__` is filled in by the job. |

## GitHub secrets (Settings > Secrets and variables > Actions)

`CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`, `NEW_SUPABASE_URL`, `NEW_SUPABASE_PROJECT_ID`, `NEW_SUPABASE_PUBLISHABLE_KEY`, `NEW_SUPABASE_SERVICE_ROLE_KEY`, `NEW_SUPABASE_DB_URL` (the Session pooler connection string with the password filled in).

## Restore, two ways

**From the phone (GitHub does it):**
1. New Supabase project > Storage > New bucket named `move`, private.
2. Upload the export file from Lovable into it.
3. GitHub > Actions > "Move: database task" > Run workflow > task `restore`, backup = the file's name.
4. When it finishes, the last lines list accounts, tables, live tables and jobs. Delete the file from the `move` bucket afterwards: it holds every account's sign-in data.

**From the computer:** needs Postgres 18's `pg_restore` (the export is pg_dump 18 with zstd; older tools cannot read it).
```
pg_restore --list export.backup | grep -c "TABLE DATA"
pg_restore --no-owner --no-privileges -d "<session pooler connection string>" export.backup 2> restore-errors.log
```
Then run the `after-restore` task from GitHub.

## Rules

- The export file contains every account's sign-in data. Never commit it, never paste any of it in a chat, delete every copy but one after the move.
- Jobs on the new database must never call a Lovable address (the job refuses).
- Errors about objects that already exist are expected when restoring into a fresh Supabase project (it ships with its own auth and storage tables). The job prints them grouped by kind.
- Known traps (from other people's moves): sign-in identities can load before users and be rejected (the job does a second pass); the cron schema does not restore (jobs are re-created from `cron-jobs.sql`); restored file rows point at files that are not there yet (copied separately, through the Storage API, never deleted with SQL).
