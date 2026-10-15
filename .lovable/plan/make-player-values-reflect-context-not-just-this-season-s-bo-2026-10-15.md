# Make player values reflect context, not just this season's box scores

Ja'Marr Chase (47, about 3 points above Garrett Wilson) and Ashton Jeanty (well outside the top 10 RBs) show the same problem. Right now the value treats every game as equally meaningful. It doesn't know when a player left in the first quarter, how much he's being used compared with how much he's scored, or how good his QB and offense are. The fix gives the model that context. The exact cause of Chase's 47 still has to be confirmed, so step 1 is checking it.

## Step 1 — Confirm what's dragging them down (before changing numbers)
- Print a full breakdown for Chase, Jeanty, Wilson, JSN and Puka: preseason expectation, the game-by-game points used, injury discount, schedule factor, and the final value.
- Confirm whether Chase's concussion game (left in Q1) counts as a full game with almost no points. That's the likely main cause, but it isn't confirmed yet.

## Step 2 — Context the model will learn
1. **Partial games don't count against a player.** A game he left early with injury, or was ejected from, is dropped or counted only for the snaps he played. One cut-short game will no longer pull down a top WR's average.
2. **Preseason talent holds on longer for proven stars.** Players with a long track record (several seasons of strong per-game production) trust their baseline longer. Rookies and unproven players still move quickly on what they've actually done. A Chase-type player won't drop from top 3 to WR15 after 5 games, two of them affected by injury.
3. **Usage counts more than touchdowns.** Touchdowns come back toward what a player's usage predicts. A heavy-carry, red-zone back with zero TDs (Jeanty) is projected as the scorer his workload suggests, not the one his box scores show so far.
4. **Offense and QB quality.** Projections get a lift or cut from the team's expected scoring and the QB's efficiency. An elite QB-WR pair is credited for that.
5. **Upside counts for something.** Players who regularly win weeks get a modest bonus for their ceiling, on top of their average.
6. **Injuries that heal.** Injuries that are improving (like Jeanty's) get a discount that shrinks over the coming weeks, not a flat cut for the rest of the season.
6b. **Back from injury means back.** Once a player has returned and played a full, healthy game (Jayden Daniels: non-throwing arm, 36 points in his first game back), the injury discount and "missed games" drag go away. His healthy pre-injury level is restored, not averaged together with the games he missed or was hurt in.
7. **Remaining schedule.** This already exists. It will be checked so that easy schedules actually move the value.

## Step 3 — Sanity checks against the market
- Every player's value is compared with consensus rest-of-season rankings. Anyone off by a large gap is flagged in the Rank Gaps report and Fantasy HQ with a short "why we differ" note: injury game removed, TD-light, usage, schedule.
- Targets for the test: Chase in the top 4–6 WRs and clearly above Wilson, Jeanty in about the RB7–14 range, and QBs still kept in check (your 1-QB adjustment stays).

## Step 4 — Show the reasoning
- In the player detail sheet (Fantasy HQ and the trade tools), a "Why this value" section lists each factor and how much it added or subtracted.

## Step 2b — Your advanced formulas (added on top)
The projection is rebuilt the way your formulas describe: expected opportunity first, then efficiency, then context.
- **Core:** (expected touches x yards per touch) + (expected red-zone looks x TD rate for that role) + (expected receptions x PPR bonus).
- **Volume:** implied team total x the player's share of team touches. The spread moves rush share toward favorites and pass share toward teams expected to trail.
- **Opportunity shares:** snap, target, carry, air-yards, red-zone and goal-line share, weighted toward recent games.
- **Efficiency, pulled back toward normal:** yards per route run, explosive-play rate, success rate, aDOT and fantasy points over expectation.
- **TD regression:** actual TDs minus the TDs a player's red-zone looks and field position predict. This is the main Jeanty fix.
- **QB context:** the passer's EPA per play and completion % over expected lift his receivers (Chase).
- **Matchup:** points the opponent allows to the position divided by the league average, recent games weighted more, plus EPA allowed.
- **Situational:** home/road, short week or coming off a bye, and wind/rain for outdoor games.
- **Floor/ceiling:** 20th and 80th percentile of the player's recent similar games, shown with the value.
- **Injury-adjusted snaps:** only healthy games count toward a player's normal snap share.

**Data:** We already collect snaps, targets, carries, red-zone work and air yards. EPA, completion % over expected, success rate and expected yards will come from free public NFL play-by-play data, updated weekly. Charting-only stats (routes run, broken tackles, yards after contact, drops, contested catches) have no reliable free source. Those are estimated from what we have (routes from snaps x team pass rate) or left out, and are never made up.

## Scope
Applies to the shared projection engine, so the member Trade Hub, Players screen and your private Lab all improve. Your manual rankings are still not used by the Lab.

## Technical notes
- `projection-model.ts`: per-player `priorStrength` from career games and production, a partial-game filter (snap share or early exit, using injury news timestamps), TD-regression term from carries and targets inside the 10 and red zone, team implied-total and QB-efficiency multiplier, ceiling term.
- `trade-scale.ts`: injury recovery curve replaces the flat `RETURN_UNCERTAINTY`, plus a small boom premium.
- Diagnostic script, then tests in `tests/` for: partial game excluded, veteran prior retention, TD regression, Chase above Wilson using fixture data.
- Rebuild projections and values after deploying.
