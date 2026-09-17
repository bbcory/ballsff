# Scores: fix team pages, add player pages, follows, and header controls

## 1. Fix team pages on the live site

Team profiles read ESPN's `site.api.espn.com` feed only. That host is the one
the published app can't reach reliably, so the page has nothing to show and
reports "can't load". The scoreboard already avoids this by falling back to a
second ESPN address, so team pages get the same treatment:

- Add the `cdn.espn.com` fallback to team profile, roster, schedule, news and
  injuries requests, plus a light retry.
- If the profile itself can't be fetched but the team is known from the
  scoreboard, still render the page with logo, name and schedule instead of a
  hard error.
- Replace the dead-end error with a retry button.

## 2. Player pages in Scores

New screen at `/live/player/<sport>/<playerId>`, working signed out, built the
same way team pages are:

- Header: headshot, name, number, position, team (tap through to the team page).
- Bio line: height, weight, age, experience, college, injury status.
- Season stats for that player's sport, plus recent game log.
- Recent news mentioning the player.
- Next/last game link into the live game screen.

Players become tappable from: team roster lists, box scores, Top Grades /
daily rankings, and Pick Five cards.

## 3. Follow + notifications for players and teams

- A single "Follow" bell on both the player page and the team page.
- Options per follow: game start, scoring plays / big plays, final score,
  and news & injury updates.
- Followed players and teams get a small list in Settings → Notifications so
  they can be managed or removed in one place.
- Uses the existing notification preference and delivery system — nothing new
  in how alerts are sent.

## 4. Scores-side header controls

The Scores header currently has only the world toggle and a back arrow. Add,
on the Scores home:

- Notification bell (unread dot) → Settings → Notifications
- Settings gear → Settings
- Account avatar → profile, or "Sign in" when signed out

These stay out of the way on sub-screens (game, team, player) so the back
arrow and title keep their space.

## Technical notes

- `src/lib/sports-teams.server.ts`: add `cdn.espn.com/core/...?xhr=1` mirrors
  alongside the existing `site`/`site.web` URL lists, and stop returning a bare
  `null` profile when partial data is available.
- New `src/routes/live.player.$sport.$playerId.tsx`, with server/query layers
  mirroring `sports-teams.functions.ts` / `sports-teams-queries.ts`, sourced
  from ESPN athlete overview, gamelog and news endpoints (same fallback chain).
- New migration: `sports_follows` (user_id, sport, kind player|team, ref_id,
  display name, alert flags jsonb) with GRANTs + RLS scoped to `auth.uid()`.
  Existing `player_news_follows` is fantasy-only (uuid player ids) and stays
  as-is; `game_follows` stays for per-game follows.
- Alert dispatch hooks into the existing news/live-alert paths already used by
  `news.server.ts` and `live-alerts.server.ts`.
- Header controls added to `LiveShell` behind a `controls` prop so sub-screens
  opt out.

## Out of scope

No changes to fantasy rules, scoring, box score layout, providers, or the
WebView/no-PWA setup. No native Firebase work — phone delivery still depends
on the Median build already in progress.
