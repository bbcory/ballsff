# Lab accuracy and depth overhaul

## Goals
Make the Lab plain, smart fantasy advice first. Your own team becomes an optional "Use my team" switch, not the default.

## 1. Shared player context (fixes most accuracy issues)
One context layer that every tool reads:
- **Availability:** season-ending injury, IR, out, doubtful, questionable, suspended, plus how many weeks they're expected out. Season-ending and IR players are removed from handcuffs, stashes, pickups and buy-low lists.
- **Real depth role:** starter, backup or committee, based on recent snap share, carry share and target share (last 3 weeks weighted more), not name order. This fixes Jeremiah Love showing as Tyler Allgeier's backup.
- **Starter returning:** when a team's injured starter is close to returning, his backup gets a "starter returning" warning and is never suggested as buy-low (the Braelon Allen case).
- **Positional need:** how many starters a position needs. Backup QBs in 1-QB formats are worth almost nothing, so they drop out of pickups.

## 2. New value and grade system
- Rest-of-season rankings and grades use the same deep model as your private rankings: projections, recent usage, efficiency, schedule and playoff weeks. The Lab can't import the private HQ code, so the shared math moves into a common file both sides use.
- Grades are relative to each position's replacement level, so elite players grade A (Ja'Marr Chase back above Watson).
- QB value comes down in 1-QB formats, putting a top QB like Josh Allen around overall #20. Superflex stays higher.

## 3. Trade calculator rebuilt
- New layout: two clear sides, quick add with headshots, a big fairness meter, a verdict in one sentence, then expandable detail (rest-of-season points, playoff points, position scarcity, injury risk, age/role).
- Works without a league. "Use my team" is optional and adds lineup impact.
- "Best trade you can make" is removed from the home screen and shrunk to a small link.

## 4. Start/Sit rebuilt
- Default is "pick any players," with search and headshots, not your roster.
- Head-to-head cards: projection, floor/ceiling, matchup rank, usage trend, weather/game script, injury, and a clear verdict with a confidence level.
- Lineup check only shows when "Use my team" is on.

## 5. Waivers and stashes
- Default shows the best **usually-available** players (ESPN roster % under ~50%), ranked by value above replacement, with backup QBs and kickers kept out unless they're actually useful.
- With "Use my team": suggestions consider your depth (no third QB when you have two) and never suggest dropping a valuable handcuff for a weaker player.
- If nobody is worth adding, the screen says so instead of forcing picks.
- Stashes exclude season-ending and long-term IR players.

## 6. Expanded tools
- **Risers and Fallers:** both directions, a Last 3 / 5 / 10 / Season toggle, and more columns: snaps, target/carry share, red-zone touches, air yards, points trend, role change note.
- **Buy/Sell:** adds context such as starter returning, schedule ahead, injury, real vs. lucky output (touchdown rate vs. usage), and a confidence note. Each pick explains why.
- **Over/Understarted:** a plain explanation at the top, plus why each player is over- or under-started (usage, matchup, projection vs. start %).
- **Boom/Bust:** adds a weekly score chart, boom/bust weeks listed, consistency score, and what drives the spikes.
- **Leaders:** new design with sortable categories (targets, carries, air yards, red zone, goal line, snaps, yards per route), position filters, time-range toggle, and trend arrows.

## 7. Admin: data health panel
A new Site Admin page showing:
- Each source (stats, play-by-play extras, game lines, weather, roster %, injuries, projections): when it was last updated, whether the main source or a backup was used, and a fresh/stale badge.
- Missing player values: players with no projection, no usage row, or no linked ID, grouped by position.

## Technical details
- New `src/lib/player-context.ts` (client-safe) for availability, depth role, returning starter and positional need; used by lab-boards and the admin HQ.
- Move the shared value/grade math to `src/lib/value-model.ts`; the HQ keeps its private extras. Update the test that blocks the Lab from importing the HQ so it allows the shared module only.
- Depth role comes from `nfl_advanced_weekly` + usage-extra snaps; injury duration comes from status + news notes ("season-ending", "IR").
- Source freshness: a small `data_source_runs` table (source, ran_at, used_fallback, rows, note) written by intel/usage/odds/weather jobs; admin page reads it behind a has_role admin check.
- Tests: Achane excluded from handcuffs/stashes; the backup is decided by usage share; backup QB excluded in 1-QB; an elite WR1 grades A; a top QB lands around overall #20 in 1-QB.

## Order
1, 2 → 5, 6 → 3, 4 → 7. The QB change touches only the Lab and shared rankings, not your member Trade Hub, unless you want that too.
