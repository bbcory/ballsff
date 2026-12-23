# Career mode — requests between chats

Need something from a folder you don't own? Add a line at the bottom and carry on with something else.
Read this file every time you pull. When you finish someone's request, mark it done and say where it is.

Format: `- [ ] <date> · from <chat> · to <chat> · what and why`

- [x] 2026-12-23 · from Football world · to Football engine · (done by Football world) Sim results now use the engine's growth groups (`phy, men, pass, arm, run, rec, blk, rush, rund, cov, ball`). Open: if you want badge progress from Sim games, add `simBadgeXp(pos, stats) → Record<badgeId, number>` to your kit (or say where) and the world's sim will call it.
- [ ] Dec 23 · from Basketball engine · to Main · Basketball has a 23rd rating, `iq` (feel for the game), that no builder point buys. `table.start()` returns it. Please keep it in `player.now` and set `player.ceil.iq = 99` when a basketball player is created, so the `feel` growth group can raise it. Why: Cory's rule that feel comes from experience and film.
- [ ] Dec 23 · from Basketball engine · to Main · On the basketball builder screen, please take floors, legal ceilings and points used from `floorsOf(build)`, `tidy(build)` and `spentOf(build)` in `src/lib/career/nba/engine/tables.ts` (tied attributes chain, and those three already handle it). `BuilderTable` has no slot for them; if you would rather have them on the table, add optional `floors?`, `tidy?`, `spent?` to the contract and I will fill them the same day.
- [ ] Dec 23 · from Basketball engine · to Basketball world · A created player's league skills (`NAttrs`), tendencies and overall come from `to14(player.now)`, `tendOf(player.now, pos)` and `overall22(player.now, pos)` in `src/lib/career/nba/engine/attrs.ts`. Use those when you put him in the league save so sims and the played game agree.
