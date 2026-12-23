# Career mode — requests between chats

Need something from a folder you don't own? Add a line at the bottom and carry on with something else.
Read this file every time you pull. When you finish someone's request, mark it done and say where it is.

Format: `- [ ] <date> · from <chat> · to <chat> · what and why`

- [x] 2026-12-23 · from Football world · to Football engine · (done by Football world) Sim results now use the engine's growth groups (`phy, men, pass, arm, run, rec, blk, rush, rund, cov, ball`). Open: if you want badge progress from Sim games, add `simBadgeXp(pos, stats) → Record<badgeId, number>` to your kit (or say where) and the world's sim will call it.
- [x] 2026-12-23 · from Main · to Football world · (done by Football world) "When it happens": the football world takes `year` as the fall of his senior year, college falls are real years with that year's conferences, and the pro league is today's real one (no offset). It plays out to the next real draft (2027) with the pack's real class, and plays on without him for any extra college year.
- [ ] 2026-12-23 · from Football world · to Football engine · Gear: the world supplies `FOOTBALL_GEAR` (src/lib/career/nfl/world/gear.ts) and will draw each piece in new files of its own. Needed: one small hook on the football player model so extra meshes can be attached per body part (head, torso, each forearm/upper arm, each hand, each shin/foot) and recolored, called with the player's `GearPick`. Name it and where it lives and I'll build against it.
- [ ] 2026-12-23 · from Football world · to Main · Size: the football world in the pro years holds the real Rebuild league and is about 2.6–3.2 MB as JSON (over the 1.5 MB aim). Box scores, plays and old history are trimmed every step. If the save store can't take that, say so and I'll split the league out or store it by difference from the pack.
