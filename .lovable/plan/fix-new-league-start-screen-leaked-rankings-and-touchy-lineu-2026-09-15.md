# Fix new-league start screen, leaked rankings, and touchy lineup rows

## 1. A new league opens into a draft hub, not a roster screen

Until a league's draft is finished, the Home tab becomes a draft hub and the usual
matchup/standings home is hidden.

**If you're the commissioner:** setup and control in one place — teams and who owns
them, invite code to share, draft type/rounds/seconds per pick, who still needs to
join, and the Start draft button. Once the draft is live it turns into the draft room.

**If you're a member:** the waiting room — the draft board as it fills in, the full
player list with search and position filters, and your own queue.

- Members can drag players into their own order for the draft. This order is
  personal, visible only to them, and exists just for the draft — switching
  devices starts fresh.
- Queue picks are used automatically: when your clock runs out, the top available
  player in your queue is drafted; if your queue is empty it falls back to best
  available.

When the draft completes, Home goes back to normal for everyone.

## 2. Big Balls rankings stop showing up in other leagues

The hand-made power rankings and position rankings were saved without a league
attached, so every league was reading yours. They get tied to Big Balls, and every
other league sees only its own — empty until that league's commissioner creates
some. The same league filter is applied to the older league content (teams list,
draft pick records, legacy trades) that was loading the same way.

Your existing Big Balls rankings, notes and ordering are untouched.

## 3. Lineup rows are easier to tap

In the lineup, the stat line and the matchup grade each open their own popup, and
they sit inside the row you tap to move a player — so a swap often opened a popup
instead.

- Tapping a player row anywhere now selects them for a move.
- Stats and matchup details move to small, deliberate targets: the grade stays a
  compact chip, and the live stat line is no longer tappable in the lineup editor.
- Full news/stats/schedule stays available from the row's Details button.
- The same treatment applies on the matchup screen, where taps only ever open
  popups, so nothing is lost there.

## Technical notes

- Migration: add nullable `league_id` to `power_ranking_weeks` and
  `positional_ranking_editions` (FK to `leagues`), backfill existing rows to the
  Big Balls league id, index on `league_id`. No drops, no data loss.
- `getLeagueData` in `src/lib/league.functions.ts` filters power rankings,
  positional editions, legacy teams/roster/picks/trades by `leagueId`; write paths
  (`saveRankingWeek`, positional edition saves) stamp the active league.
- New route content: `src/components/league/home/draft-hub.tsx`, rendered by
  `src/routes/_league/index.tsx` when `draftStateQuery` reports no draft or a
  draft in `pending`/`in_progress`; commissioner vs member branches off
  `useActiveLeague().isCommish`.
- Personal board order: React state + `sessionStorage` keyed by league + draft id,
  never written to the database.
- Queue: reuse `draft_queues` and the existing queue read in
  `src/lib/engine.server.ts`; add member-facing add/remove/reorder server fns and
  confirm autopick consumes the queue before best-available.
- Touch zones: in `src/routes/_league/roster.tsx`, render `LivePlayerMeta` with a
  new `interactive={false}` prop inside the lineup editor; keep the interactive
  version on matchups. `MatchupGradeChip` keeps `stopPropagation` but gets a
  tighter hit area inside the swap row.
