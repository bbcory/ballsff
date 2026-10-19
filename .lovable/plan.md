# Status: Injury Detail + 3D Body Explorer

Everything already in Status stays as it is: the board, the sport buttons, the list and how the player card opens. All new work is added on top.

## Sources (answers "is there a sports-focused one?")

Yes. Two strong ones work together:

- **Physiopedia**: a large sports-medicine and physical-therapy encyclopedia written by clinicians, with thousands of injury pages under a free, attributable license. It is the **sports basis**: how the injury happens, what it affects in an athlete, and the return-to-play stages.
- **MedlinePlus (US National Library of Medicine)**: a free official index with an open lookup service. It adds the **medical detail**: what the body part is, symptoms and treatment.
- **AAOS OrthoInfo** (orthopedic surgeons) and **NIAMS** (NIH) are listed as extra sources when they cover the injury. We only show their names, never made-up links.

From these I'll build one **Injury Library** of about 120 injuries. Each entry has a body region, a plain-language explanation, position effects for every sport (e.g. a QB's throwing shoulder, a pitcher's elbow UCL, a hockey goalie's groin), and the source names. The **recovery ranges are not written by hand**. They are calculated from real missed time in our injury history (below), so nothing is invented.

## Injury history (for recovery ranges and similar cases)

- Last **5 seasons, every sport at once**: NFL, CFB, NBA, both college basketball leagues, MLB, NHL.
- NFL: the public weekly injury reports by ESPN ID (nflverse), plus ESPN injury feeds.
- Other sports: ESPN athlete injury and transaction feeds, plus our own Status snapshots from now on.
- Each "stint" stores the athlete ID, sport, injury, body region, start, return, games missed and whether he played through it. Games come from the box-score game logs we already have, matched by athlete ID and never by name.
- If a sport's history is thin, that line shows a dash. Nothing is filled in.

## Injury Detail block (player page and fantasy player card)

Shown only when the player has an active or recent notable injury. It is **collapsed by default**:
1. Plain-language explanation: what it is, which body part, how it usually happens.
2. How it affects play **for his position**.
3. Typical recovery at his position: the middle value and range in games and weeks, with "based on N cases".
4. Played through vs. sat: the percentage at his position.
5. **Similar cases (3–5)**: same or a related injury, similar position and skill tier, sorted by closest match and then most recent. Each shows his team then, time missed, played-through yes or no, production while hurt vs. before, his first 2–3 games back, and a one-line outcome (returned to form / limited role / reinjured). Every case is tappable.
6. Sources: 1–2 short labels.

## 3D Body Explorer

- A real 3D anatomical body you can rotate, pinch to zoom and pan, with front, back and side shortcuts and a reset button.
- On a player's page, his injured area glows in a pulsing red, orange or yellow that matches his status color. Recently healed areas show a faint ring.
- **Tap any body region** (about 30: head, neck, shoulders, elbows, wrists and hands, ribs, back, hips and groin, hamstrings, quads, knees, calves and Achilles, ankles, feet...). A bottom sheet lists the injuries in that area from the library. Tapping one opens its explanation, its typical recovery by sport and position, and **current players with it** (linked to Status).
- It also lives at its own page: **Status › Body**, with a sport filter. A league-wide heat view shows which body areas are hurting most right now.
- Keeping it smooth on phones: one optimized, compressed model (under about 60K triangles), region outlines that light up without extra objects, capped sharpness, no shadows, and rendering only while you're touching it or it's animating. It loads only when opened, with a 2D outline fallback if the phone can't run 3D.

## Build order

1. Injury Library and source ingestion, plus tests.
2. Injury history backfill (5 seasons, all sports), with recovery and similar-case math, plus tests.
3. Injury Detail block on the player page and the fantasy card.
4. 3D model, tappable regions and the explorer, then the Status › Body page and heat view.
5. Phone checks at your screen size, plus a performance pass.

## Technical details

- New tables: `injury_library` (public reference, read-only), `injury_stints` (public facts, written by the service role, keyed by athlete ID + sport + start date) and `injury_region_counts` (rollup). RLS and grants on each one.
- A nightly scheduled job (`requireJobToken` + `runJob`, lease, staggered by sport) captures Status snapshots into stints. The backfill runs as a one-time job in chunks.
- `src/lib/injury-library.ts` (pure): mapping from feed injury text to library entry. `src/lib/injury-cases.ts` (pure): recovery percentiles and similar-case scoring (position, then injury closeness, then skill tier by BB Score/season value, then recency).
- 3D: three + @react-three/fiber + drei, loaded lazily behind ClientOnly. A CC-licensed anatomical GLB (BodyParts3D or Z-Anatomy base, with credit shown) is decimated and Draco-compressed, with vertex-group region IDs used for picking and a shader highlight. `frameloop="demand"` and a DPR cap of 1.5.
- Feed injury text that doesn't match the library falls back to the body region only, with a generic note and no invented details.
