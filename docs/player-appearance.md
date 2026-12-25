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

# Real players in the arcade style (both sports)
Broad things anybody can see, never a copied face: height, weight and build, skin tone, hair and its color, beard, number and
name, and a few things he is known to wear. No tattoo is anybody's real one. Nobody's background is written down or guessed.
These only draw: no rating, result or online game reads them. With arcade off both games draw what they did before.

- **Basketball:** the lines above, plus `arcade-looks.ts` (his body type from his real size and the m/s notes, brown eyes).
- **Football:** `src/lib/rebuild/play/looks-data.ts`, one line a man, spelled out by `looks.ts`; `stage3d.ts` asks for it where it
  picks his skin. Read by eye off the headshots the app shows (Dec 25, 2026). To fix a man, change his code in
  `scripts/rebuild-nfl/looks/read.txt` and run `make.ts` (or change his line, but the next `make.ts` writes over it).
  Gloves follow his position (quarterbacks and kickers bare); dark visors (`gear.txt`) come from general knowledge, not photos.
- **Tattoos (both sports):** `src/lib/rebuild/ink-data.ts` says only who has some, where and how much; what is drawn is always our own
  mix, picked by his id (`inkFor` in `arcade-ink.ts`). Names and codes are in `scripts/rebuild-nfl/looks/ink.txt`, made into the file by
  `ink.ts`. Shoulders (NBA) and necks were seen on headshots; forearms and every NFL arm are general knowledge. No line = bare arms.
- **No line:** a real man gets one plain look. A made-up rookie borrows a line by his id, always the same one.
- **Skin** is written as the photo shows it and made deeper for the arcade man by `arcadeSkin`, because his lights brighten it.
- **New season:** `sheet.ts` lays out the photos 40 at a time (they are never saved in the repo), somebody writes the codes in
  `read.txt`, `make.ts` writes the file. Sheets are ordered by rating, so a new league file needs all of them read again.
- **Checking:** `bun scripts/athlete/roster-shots.ts "sport=nfl&team=KC" "sport=nba&team=DEN&shot=head"` draws real teams;
  `bun scripts/athlete/roster-twins.ts` counts who has a look and lists teammates who could be mistaken for each other.
