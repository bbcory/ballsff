# Easy player rankings you actually control

Replace the paste-a-text-list player board with a real ranking editor, and make the team position rankings and composite calculate themselves from it.

## What you get

**1. A ranking editor in commissioner settings**

- Opens pre-filled with the app's projected-points board (best players first), so you only move the ones you disagree with.
- Tabs: Overall, QB, RB, WR, TE, K, D/ST. Editing a position tab reorders those players within the overall board too.
- Reorder by dragging a row, or tap a rank number and type the spot you want ("move to 7") for big jumps. Up/down arrows for small nudges.
- Search to add any NFL player, swipe/tap to remove, optional short note per player.
- "Reset to projections" button to start over from the auto board.
- Save writes the board instantly; the home screen and player pages pick it up right away.
- The board is site-wide — one list you maintain, every league sees it.

**2. Home screen ranking card rebuilt**

- The current "Player rankings" card reads from your new board: top players per position with real headshots, team, and movement since your last save.
- Tapping a player opens the normal player popup.

**3. Team position rankings + composite go automatic**

- Each team's QB/RB/WR/TE/bench rank is calculated from where your ranked players sit on the rosters of that league.
- The composite roster score on the home screen is calculated from those position ranks.
- Auto is the default and refreshes whenever you save the board or a roster changes.
- A manual override stays available: publish a hand-made edition on the Position Rankings page and the home screen uses that until you switch back to auto.

**4. History kept**

Every save snapshots the board so past versions stay viewable in the archive, like today.

## Technical notes

- New table `ranking_board_entries` (site-wide): `player_id` → `nfl_players.id`, `overall_rank`, `position`, `position_rank`, `note`, `prev_overall_rank`, plus `updated_at`. Grants + RLS: read for all authenticated users, writes restricted to the site-admin role via a security-definer path (same `requireCommissioner` server-function guard used today).
- New server functions in `src/lib/rankings.functions.ts`: `getRankingBoard`, `saveRankingBoard` (full-order replace with prev-rank capture and snapshot into `player_ranking_snapshots`), `seedRankingBoardFromProjections` (uses `nfl_players.proj_ppr` / `ppr_rank`).
- New route `src/routes/_league/rank-board.tsx` (linked from Commish), using dnd-kit for drag reorder with an arrow/number fallback; virtualized list so 300+ rows stay smooth on a phone.
- `player_rankings` (the legacy name-matched paste table) stops backing the home card; the paste importer stays as a one-time bulk-seed option inside the new editor.
- Auto team ranks: a derived calculation over `roster_spots` + `teams_v2` + the new board, exposed through the engine query layer and cached; `computeComposite` in `src/lib/positional-composite.ts` is reused with the derived ranks. `positional_ranking_editions` gains an `is_published` flag so a manual edition can override auto.
- Home card and `src/components/league/home/engine-panels.tsx` composite panel read the new sources; `/position-ranks` shows both auto and manual with a toggle for commissioners.
