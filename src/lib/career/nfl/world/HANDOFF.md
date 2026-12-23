# Career · Football world — handoff

Owned by the Football world chat. What is built, what is not, and every call made along the way.

## Files

| File | What |
| --- | --- |
| `sim.ts` | Part 1. `simCareerGame(ask)` (WorldKit.sim): his game played snap by snap by the Rebuild engine with both lineups, lifted to the engine's tuned level (an average pro starter, 79) for high school and college, then his line scaled by level (`LEVEL_VOLUME`: hs 0.85, college 1.15, pro 1). Grade, growth events, wear, a seeded injury roll, moments (fact keys), goals. `quickScore` for every other game. |
| `roster.ts` | Made-up rosters in the engine's `Player` shape (`makeRoster`), his player in that shape (`asEnginePlayer`, id always `me-…`), `teamOvr`. |
| `schools.ts` | The 136 FBS schools: name, nickname, colors (same as the app's college pack), 2026 conference, program pull 40–96, and the rivalries (plain names, no trophy names). `src/lib/college-divisions.ts` has divisions only, not schools, so the list lives here. |
| `league.ts` | The college season for every school: schedule, results, standings, top 25, title games, 12-team playoff. |
| `state.ts` | The world's JSON shape. |
| `testkit.ts` | A made-up player for tests. |

## Calls made

- **Growth groups.** The world reports `GrowthEvent.group` as one of `phys, mind, pass, carry, catch, block, rush, tackle, cover` (`GROWTH_GROUPS` in sim.ts). Asked the Football engine chat in REQUESTS.md to key `growth.groups` on these.
- **Badge progress from Sim** is empty (`badgeXp: {}`, `fired: {}`): badge ids belong to the engine chat and the sim has no snap-level events to judge them on.
- **Standouts.** The engine spreads a unit's targets and sacks fairly evenly, so the sim pushes his share by how far he sits above his own team's starters (`standout`, capped at 1.7×).
- **Estimated stats.** The engine doesn't count snaps, drops, pressures, catches allowed; they are estimated from his ratings and the rest of the line. Safeties get a few extra break-ups (the engine almost never credits them).

## Fact keys added

None yet beyond CONTRACT.md.
