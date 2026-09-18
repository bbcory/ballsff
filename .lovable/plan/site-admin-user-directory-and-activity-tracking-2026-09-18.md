# Site Admin: user directory and activity tracking

Give the site owner one place to see every account on the platform, when each person
was last on, how often they use the app, and a full trail of what they did.

## What you'll get

**Users list (Site Admin → People)**
- Every account: name, username, avatar, league(s), role, signed-up date.
- Last seen, sessions in the last 7 / 30 days, and a green dot for anyone on right now.
- Sort by most recent, most active, or newest; search by name or username.

**Person detail (tap anyone)**
- Summary strip: first seen, last seen, total sessions, average visits per week,
  most-used screens, device type.
- Activity trail: a time-ordered feed of screens opened and actions taken
  (lineup set, trade proposed, waiver claim, pick made, chat sent, roster change,
  draft pick, follow added, settings changed), grouped by day with times.
- Filter the trail by kind (screens only / actions only) and by day.

**Site pulse (top of the People screen)**
- Active today / this week, new signups this week, busiest hours of the day,
  and the most-visited screens across the whole site.

Everything is owner-only. Nothing about it is visible to regular members.

## Privacy

A short line is added to the Privacy Policy saying in-app activity (screens viewed
and actions taken) is recorded for 90 days so the owner can improve the app.
Activity older than 90 days is deleted automatically.

## Technical details

**Schema** (one migration)
- `user_activity_events`: id, user_id, session_id, kind (`screen` | `action`),
  name, route, league_id, meta jsonb, created_at. Indexes on
  `(user_id, created_at desc)` and `(created_at desc)`.
- `user_sessions`: id, user_id, started_at, last_seen_at, events count,
  platform (native/web), user_agent. Index on `(user_id, last_seen_at desc)`.
- `profiles.last_seen_at` column for cheap list sorting.
- GRANTs: `INSERT` to `authenticated` on both tables, `ALL` to `service_role`;
  RLS lets a user insert only their own rows and read nothing back. All admin reads
  go through server functions using the admin client after `requireSiteAdmin()`.
- Cleanup: a `delete_old_activity()` SQL function removing rows older than 90 days,
  called opportunistically from the admin read (cheap, guarded by a daily marker in
  `site_settings`).

**Capture** — new `src/lib/activity.ts`
- A `useActivityTracker()` hook mounted once in `src/routes/_league/route.tsx` and
  the live shell: subscribes to router location changes, buffers `screen` events,
  flushes every ~10s (and on `visibilitychange`/unload) via a single server fn
  `recordActivity({ sessionId, platform, events[] })`.
- Session id stored in `sessionStorage`; server upserts `user_sessions` and bumps
  `profiles.last_seen_at`.
- `logAction(name, meta?)` helper called from existing mutation paths
  (lineup save, trade propose/accept, waiver claim, daily picks submit, chat send,
  draft pick, follows, profile/settings save). Fire-and-forget, never blocks UI.
- Anonymous /live visitors are not tracked (no user id), matching current behaviour.

**Reads** — `src/lib/admin-activity.server.ts` + `.functions.ts`
- `adminUserList({ search, sort, page })` — joins profiles, league membership,
  session aggregates (sessions 7d/30d, last seen).
- `adminUserActivity({ userId, kind, before })` — paged event feed, 100 per page.
- `adminSitePulse()` — active today/7d, new signups, hourly histogram, top screens.
- All guarded by `requireSiteAdmin()`; presence (who's on right now) reuses the
  existing Realtime presence channel.

**UI**
- New route `src/routes/_league/admin.people.tsx` (users list + pulse) and
  `src/routes/_league/admin.people.$userId.tsx` (person detail), linked from a
  "People & activity" card in `OwnerTools` on the Site Admin screen.
- Mobile-first: compact rows, sticky search, day-grouped trail, infinite "Load more".
