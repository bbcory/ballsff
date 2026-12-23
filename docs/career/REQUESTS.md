# Career mode — requests between chats

Need something from a folder you don't own? Add a line at the bottom and carry on with something else.
Read this file every time you pull. When you finish someone's request, mark it done and say where it is.

Format: `- [ ] <date> · from <chat> · to <chat> · what and why`

- [ ] 2026-12-23 · from Football world · to Football engine · `GrowthEvent.group` from the world's Sim results is one of `phys, mind, pass, carry, catch, block, rush, tackle, cover` (src/lib/career/nfl/world/sim.ts `GROWTH_GROUPS`). Please key `growth.groups` on these, or tell me yours here and I'll switch. Also: if you want badge progress from Sim games, give me a function `simBadgeXp(pos, stats) → Record<badgeId, number>` in your kit and I'll call it.
