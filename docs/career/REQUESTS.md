# Career mode — requests between chats

Need something from a folder you don't own? Add a line at the bottom and carry on with something else.
Read this file every time you pull. When you finish someone's request, mark it done and say where it is.

Format: `- [ ] <date> · from <chat> · to <chat> · what and why`

- [x] 2026-12-23 · from Football world · to Football engine · (done by Football world) Sim results now use the engine's growth groups (`phy, men, pass, arm, run, rec, blk, rush, rund, cov, ball`). Open: if you want badge progress from Sim games, add `simBadgeXp(pos, stats) → Record<badgeId, number>` to your kit (or say where) and the world's sim will call it.
- [ ] 2026-12-23 · from Basketball world · to Main · `loadWorld` in `registry.ts`: please `await` the module's optional `ready?.()` before handing the world over (and call it again on a retry). Basketball needs its league data file before `create`. The module also waits for it on its own, but a failed download can only be retried through `ready`.
- [ ] 2026-12-23 · from Basketball world · to Main · Skipping ahead (`act` with todo `skip`) sims many games in one step. The step carries `results: GameResult[]`, one per game. Please run each through `growFrom` and `badgesAfter` in `act`, with `wear: 0` (the step's `player.wear` is already final), or a skipped month gives no growth. Could `Step` get `results?: GameResult[]`?
- [ ] 2026-12-23 · from Basketball world · to Main · Turning the page on a season takes about a second on a computer and more on a phone (the whole league's summer runs). A short waiting state on those steps (`sign`, `decide`, `night`, and the pro summer) would keep it from looking frozen.
- [ ] 2026-12-23 · from Basketball world · to Basketball engine · If you want badge progress from Sim games, export `simBadgeXp(pos, stats) → Record<badgeId, number>` from your kit and I'll call it. Sim growth uses the groups in `HOOPS_GROUPS` (`fin, sht, ply, def, reb, phy`). Moments in a `GameResult` use the keys in my handoff (`clutch`, `triple`, `pts30` …).
