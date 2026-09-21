# Dynasty Leagues

Add dynasty as a first-class league format alongside redraft: rosters that carry over every year, real draft-pick assets you can trade up to three seasons out, an annual rookie draft built from the real NFL rookie class, taxi squads, contracts, and a full offseason rollover — plus the dynasty-specific valuation and analysis tools that make the format fun.

## 1. League format

- When creating a league, choose **Redraft** or **Dynasty** (a third option, **Keeper**, reuses most of the dynasty machinery with a keeper count instead of full carryover).
- Dynasty leagues get their own settings block: startup draft type, rookie draft rounds and order rule, taxi squad size and eligibility, contract mode on/off, pick trading horizon (default 3 years), offseason dates.
- The league switcher, home screen, and standings show a small DYNASTY tag so the two formats never get confused.
- Everything existing (scoring, slots, waivers, trades, playoffs, live scoring) keeps working unchanged for both formats.

## 2. Two drafts, not one

**Startup draft** — the first year only. Full player pool, snake or linear, optionally an auction later. This reuses the current draft room.

**Rookie draft** — every offseason after that. Rookie-only pool, its own room, its own order, typically 4–5 rounds, with a slower clock and the ability to pause for days.

Rookie draft order rules (commissioner picks one):
- Reverse standings
- Reverse standings with a lottery for non-playoff teams (configurable odds)
- Consolation-bracket result ("toilet bowl") ordering
- Manual order

Both rooms share the same clock, autopick, queue, and chat behavior already built for the redraft room.

## 3. Draft picks as real assets

- Every team owns explicit pick assets for the current year plus the next three (e.g. "2029 2nd — originally Cory's team").
- Picks are tradeable individually, bundled with players, and show original-owner lineage after being traded more than once.
- A pick becomes a real slot in the rookie draft when that year's order is set; the room reads ownership, not seat number, so traded picks land with the right team.
- Pick assets auto-generate each rollover so the three-year window always stays full.
- Commissioner can void, restore, or hand-assign a pick.

## 4. Taxi squad, IR, and contracts

- **Taxi squad**: rookie-only (configurable to years 1–2), doesn't count against the roster, promote/demote rules, locks during the season if the commissioner wants.
- **Dynasty IR**: multi-season eligible, tied to the real injury tags already in the app.
- **Contracts (optional per league)**: each player carries a contract length in years plus a cap number or cost; expiring contracts surface in the offseason, and you either re-sign, franchise-tag, or release with a configurable dead-cap penalty. Leagues that don't want this just leave contracts off.

## 5. Offseason rollover

A guided, commissioner-run flow with clear stages, so nobody wonders what's happening:

1. Season ends → final standings locked, awards and history recorded.
2. Rollover opens → rosters carry over, contracts tick down, expiring players go to a decision list.
3. Cut/re-sign window → roster limits enforced, released players hit free agency.
4. Rookie draft order set → standings/lottery resolved, pick assets bound to slots.
5. Rookie draft runs.
6. Preseason free agency / waivers reopen, new season starts.

Each stage shows every team's status so the commissioner can nudge the stragglers, and the whole thing is reversible until the next stage begins.

## 6. Dynasty values and analysis

- **Dynasty player values** — age-adjusted, not redraft values. Sourced from a dynasty value feed and blended with our own projection engine, then adjusted for the league's scoring, superflex/1QB, and team count.
- **Pick value chart** — every future pick gets a value with a range (an unknown 2029 1st is a band, not a number), tightening as the season narrows the likely slot.
- **Trade calculator, dynasty mode** — players plus picks on both sides, with a fair/lopsided read and the age/win-now vs future split shown explicitly.
- **Contend vs rebuild grade** — each team gets a window read from roster age curve, starter strength, and pick capital.
- **Team age and asset profile** — average starter age weighted by production, positional age cliffs, pick capital chart.
- **Dynasty power rankings** — combines this-year strength with future assets, separate from the existing in-season power ranks.
- **Rookie class board** — draft-class rankings with tiers, landing spot, and our projections, usable as a live board in the rookie draft.

## 7. Screens

- **Dynasty hub** — your window, roster age, pick capital, contract alerts, offseason stage.
- **Assets** page per team — players, picks, taxi, contracts in one place; this is what people browse before proposing trades.
- **Rookie draft room** — separate from the startup room, board defaults to the rookie class.
- **Offseason** page — the stage tracker described above.
- Existing trades screen gains pick selection; rosters gain taxi and contract columns; history gains draft-pick lineage.

## Technical notes

- New `league_format` column on `leagues` (`redraft` | `keeper` | `dynasty`), plus a `dynasty_json` settings block in `league_settings` mirroring the existing normalize/settingsToRow pattern in `src/lib/league-settings.ts`.
- New tables: `dynasty_pick_assets` (league, season, round, original_team, current_team, slot, lineage), `dynasty_seasons` (rollover stage + timestamps), `taxi_spots`, `player_contracts`, `rookie_class` (season, player, class rank, source), `rookie_draft_order` (with lottery result). Each gets GRANTs, RLS, and league-member policies matching existing league tables.
- Drafts get a `kind` column (`startup` | `rookie`) so `drafts` / `draft_picks_v2` and the existing draft engine in `src/lib/engine.server.ts` serve both rooms; the rookie room maps picks to owners through `dynasty_pick_assets`.
- Trades extend `league_trade_items` with a pick kind referencing `dynasty_pick_assets`; `applyTrade` transfers ownership atomically.
- Rookie class ingestion runs through a public cron hook (like the existing `refresh-*` hooks), pulling the real NFL rookie class from the same player feeds already in use, with a commissioner override table for corrections.
- Dynasty values live in a new `dynasty_values` table refreshed on a schedule, alongside the existing `market_values`; pick values are computed server-side from historical slot outcomes plus the value curve.
- All new server work uses `createServerFn` with `requireSupabaseAuth`, matching the existing engine functions.

## Build order

1. League format + dynasty settings + roster carryover
2. Pick assets, pick trading, assets page
3. Offseason rollover flow
4. Rookie class ingestion + rookie draft room
5. Taxi squad, dynasty IR, contracts
6. Dynasty values, pick chart, trade calculator mode
7. Contend/rebuild grades, dynasty power rankings, rookie board, dynasty hub
