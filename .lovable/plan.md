# Site Admin upgrade: understand how people use the app

Site Admin (reached only from My Account) gets a cleaner layout with tabs, plus new "insights" screens. They mostly show totals and trends, so you see what people enjoy without reading anyone's private stuff.

## New layout

```text
Site Admin
 [Overview] [People] [Engagement] [Notifications] [Leagues] [Health]
```

- **Overview**: active users today / this week / this month, new signups, a 30-day activity chart, top 5 screens, top 5 actions, and warnings that need you (failed alerts, stuck jobs, open reports).
- **People** (upgraded): the current list and user detail page, plus new columns: last seen, device (iPhone / Android / web), push on or off, leagues joined, favorite sport, and a "how engaged" tag (Power / Regular / Drifting / Gone quiet). Filters and sorting for each. Each person's page also shows their notification switches and the sports they follow.
- **Engagement**: which screens and features get used most (Scores, My Team, Trades, Chat, Draft, Players, Badges, Shop), split by sport. Shows how long people stick around (day-1 / day-7 / day-30 return rate), busiest hours and days, and features almost nobody opens so you know what to fix or cut.
- **Notifications**:
  - For each notification type (trades, waivers, injuries, game alerts, matchup swings, chat, recaps...): how many people have it on vs off.
  - How many have push turned on, quiet hours set, or no device registered.
  - Alerts sent in the last 7 days by type, failed sends, and which types people switch off most (a sign they're too noisy).
  - Click a type to see who has it on.
- **Leagues**: every league with sport, member count, draft status, how active it is (trades, waivers, chat, lineup changes this week), and the commissioner. Flags leagues that have gone quiet or never drafted.
- **Health**: background job status (last run, failures), when live scores and injury data last updated, and recent errors. These are the controls that used to be on the main admin page.

## Privacy

- No private messages or chat text are shown anywhere. Chat only appears as counts.
- Per-person activity stays on the existing user detail page. The new screens show totals.
- Everything stays site-admin only and is checked on the server.

## Technical details

- Split `src/routes/_league/admin.tsx` into tabbed child routes (`admin_.engagement`, `admin_.notifications`, `admin_.leagues`, `admin_.health`) and keep `admin_.people*`.
- New server-only aggregations in `src/lib/admin-insights.server.ts`, exposed through admin-gated `admin-insights.functions.ts` (`has_role` admin check via `context.supabase`, then the admin client for reads). Sources:
  - `notification_preferences` (on/off counts per column)
  - `push_device_tokens` (device and push status)
  - `user_activity_events` (screens, actions, retention, hours)
  - `notification_log` / `game_alert_log` (sends and failures)
  - `league_members`, `league_transactions`, `chat_messages` counts
  - `job_locks` (job health)
- Engagement tags come from last-seen time and 7-day event counts.
- Add a database view or RPC for the heavy rollups, so pages stay fast and don't pull tens of thousands of rows.
- Use the existing compact card and list styles. Mobile first.
