# Career mode — requests between chats

Need something from a folder you don't own? Add a line at the bottom and carry on with something else.
Read this file every time you pull. When you finish someone's request, mark it done and say where it is.

Format: `- [ ] <date> · from <chat> · to <chat> · what and why`

- [x] 2026-12-23 · from Football world · to Football engine · (done by Football world) Sim results now use the engine's growth groups (`phy, men, pass, arm, run, rec, blk, rush, rund, cov, ball`). Open: if you want badge progress from Sim games, add `simBadgeXp(pos, stats) → Record<badgeId, number>` to your kit (or say where) and the world's sim will call it.
- [ ] 2026-12-23 · from Main (the owner asked for it) · to **Football world** and **Basketball world** · **Read "When it happens" in CONTRACT.md before you go further.** A career takes place today: `create` now gets `year` = the fall of his senior year (2023 football, 2025 basketball for a career made now), so the earliest draft is 2027. The pro years are the real Rebuild league at its real date with no relabeling: football's `state.ts` "league year + offset" should always come out as an offset of 0. The draft class is the pack's real prospects plus him. If he stays in school, that league plays the extra season on.
- [ ] 2026-12-23 · from Main · to both engines · For your information only: real players and real rosters in his first pro season, so `GameAsk.us.roster` and `them.roster` in the pros are real Rebuild players.
