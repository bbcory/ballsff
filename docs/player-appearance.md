# What a basketball player looks like (for My Career, or anything with created players)

Everything about a player's looks is one record, `Appearance`, in `src/lib/rebuild/nba/play/appearance.ts` (pure, no drawing).
The 3D player (`src/components/rebuild/nba/gameday/player3d.ts`) draws whatever that record says. It only affects the **New**
players (Settings → Players). It never affects the game: ratings, results and online play don't read it.

## Giving a created player a look
Set `look` on the player. Any part can be left out; the rest is made up steadily from his id and size.

```ts
const me: PPlayer = {
  id: "mc-1", n: "First Last", j: "7", p: "SG", ht: 77, wt: 205, a, td,
  look: {
    skin: "#8a5a3c",
    hair: { style: "twists", color: HAIR_COLORS.black },
    face: { style: "circle" },
    band: { kind: "wide", color: "#f4f4f2" },
    sleeve: "left", wristband: "both", kneePad: "right", legSleeve: "none", tattoos: "both",
    shoe: "#35d0c0", sock: "#15171c", hand: "left",
    build: { shoulders: 1.05, arms: 1.1 },
  },
};
```
- `toPlayer()` carries `wt` and `look` along, so putting `look` on a franchise player (`NPlayer`-shaped object) is enough.
- Use an id that isn't an ESPN id (letters in it). A numeric id would try to load a headshot.
- `look` is plain JSON: save it with the career as it is. `LookPatch` is its type.

## Menu lists for a creation screen
`HAIR` (16 styles) and `FACE` (7) have labels, `HAIR_COLORS` is a palette, `BUILD_RANGE` is the sensible slider range for
each part of a build, `buildOf(ht, wt)` turns height and weight into a starting build. `withLook(a, patch)` merges choices.

## Showing him outside a game
`new Rig(ent, teamLook, shadowMat, blobGeo, aniso)` draws one player standing in any three.js scene. To change his look,
dispose the rig and make a new one. (There is no preview screen yet.)

## Where NBA players' looks come from
`looks-data.ts`, one short line each, read by eye off the ESPN headshots on Dec 23, 2026: hair, face hair, headband, goggles,
hair color and skin color. Height and weight are the real ones from the league file. Tattooed arms, long arms, strong or soft
builds, left-handers and the two arm sleeves come from general knowledge, not the photos. Tattoos are made-up shapes, never a
player's real ones. To fix a player, change his line (the letters are explained at the top of the file).
Rookies and draft picks without a line get a made-up look corrected by their headshot (`looks.ts`).
To redo it for a new season: `scripts/rebuild-nba/looks/` (`sheet.py` lays out the photos, `tags.py` holds the letters).
