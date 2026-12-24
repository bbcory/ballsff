# Players and player creator: the complete overhaul

Handoff written Dec 23, 2026 for the chat running on Cory's PC (Windows, RTX 5070, Blender with the Blender connector, Unreal Engine with MetaHuman). Read this, then `CLAUDE.md`, then the end of `src/components/AGENTS.md` and `src/lib/AGENTS.md`.

## What Cory wants, in his words
- "completely upgrade the player creator and model and all that... completely overhaul everything. i want it to be 100x better cause rn its worse than a cheap mobile game and i want it to be high quality."
- "even creating a player all the options are so shitty it's like a 1/10 at best and that's unacceptable"
- "it also drags them down in game because they look so shit and in game it's the wrong character sometimes too"
- "this change would be a complete overhaul and even effect the non user created player models as well"
- Both sports: football players too.

## The bar
1. The man in the creator, the menus and the game is the same man, in both sports.
2. Heads, hair, skin, hands, bodies and uniforms look like a current sports game, not a phone toy. It has to run in a phone browser (iPhone Safari), so aim for the best that holds a steady frame rate, and tell Cory honestly where that stops short of a console game.
3. The creator has real choices with pictures of them, not word chips and "Middle" sliders.
4. Everybody else on the floor and field gets the same quality, with enough different heads and builds that they don't look like clones.

## What there is now
- **One shared athlete, both sports:** `src/components/rebuild/athlete/athlete.ts` (skeleton, movement, foot planting, hands on the ball), `match.ts` (motion matching), `athlete-data.ts` (generated). Files the phone loads: `public/rebuild-data/athlete/{nba,nfl,moves,match}-<hash>.bin`, about 2 MB together, cached for a year, so a changed file must get a new name.
- **Bodies:** MakeHuman (CC0), 8,230 points for basketball and 6,335 for football. Pipeline in `scripts/athlete/make/`, order in `scripts/athlete/README.md`. Skeleton in `scripts/athlete/make/rig.json`: 25 joints, `+z` forward, `+y` up, lengths in heights, `p` = his left, `n` = his right.
- **Keep the skeleton and the movement.** They were redone on Dec 23 and Cory's animation complaints are being handled there. New bodies should be bound to these 25 joints (extra face or finger joints can be added under them).
- **How each sport dresses him:** basketball `src/components/rebuild/nba/gameday/player3d.ts` (`Rig`, painted atlas), `hair.ts`; football `src/components/rebuild/gameday/body3d.ts` (`paintAthlete`, `padBody`) and `stage3d.ts` (`Rig`, helmets, `HeadLook` for skin and hair out of the helmet).
- **His look:** `CareerLook` in `src/lib/career/contract.ts`; menu choices in `src/lib/rebuild/nba/play/appearance.ts` (16 hairs, 7 beards) and `face-shape.ts`; real players' looks in `looks-data.ts`; mapped to the game by `lookOf` in `src/lib/career/nba/engine/player.ts`.
- **Creator:** `src/components/career/create.tsx`, `look-editor.tsx`, `figure.tsx`, `player3d-view.ts`. Gear drawing: `src/components/career/nba/world/gear3d.ts` and `src/components/rebuild/gameday/gear3d.ts`.
- **Benches:** `bunx vite --config scripts/athlete/vite.lab.config.ts --port 5201`, then `/hoops.html`, `/grid.html`, `/down.html`, `/body.html`.

## Weak spots to fix
Heads are nearly the same with small slider changes; hair reads as a cap; skin is one flat color with no detail; no eyes, brows, lips, ears or age to pick; tattoos are a single pattern on an arm; jerseys, shorts and pads have little cloth detail; football benches, coaches and refs are still an older model.

## Order of work
1. **Test one man end to end first.** One head, one hairstyle, one body: Unreal or Blender, bound to `rig.json`, in the game on the bench, at the size a phone can load. Show Cory a picture beside the current player and get his OK on the look before making the rest.
2. The set: a range of heads that blend, skin with real detail in many tones, hairstyles, beards, brows, eyes, bodies from guard to lineman, then basketball and football uniforms and gear.
3. The creator screen, built around pictures and a big live view of him.
4. Everyone else: real players keep their skin, hair and beard from `looks-data.ts`; made-up players get varied ones.
5. Old careers must keep loading, with each old choice turned into the nearest new one.

## Budget (starting targets, measure and adjust)
- Under about 6 MB to load for a game, loaded in parts so the first screen isn't held up.
- About 12,000 triangles for the man you play, with lighter versions for the other 9 (basketball) or 21 (football), and fewer far away.
- One or two draws a player. Test on a real iPhone; it runs out of graphics memory before anything else.

## Rules
- **Read the licenses before anything ships.** MetaHuman is covered by the Unreal Engine license: confirm on Epic's own pages that a phone web game may ship converted heads AND that end users may build their own character from them. If it isn't clearly allowed, use CC0 sources and say so to Cory. No likeness of a real player's face, no league or brand logos, nothing paid without asking him.
- **This repository is public.** Never commit source assets (Unreal projects, MetaHuman files, purchased or licensed models). They stay in his `BB Players` folder. Only finished files the license allows go in `public/`.
- Work on the branch `claude/players-overhaul`, never straight on `main`. Pull `main` in often: another chat owns gameplay, movement and AI (`src/lib/**/play/`, `match.ts`, `scripts/gameday/`). Leave those files alone and tell Cory if one has to change.
- Merge only when type check, tests, build and CI pass, and Cory has seen pictures and said yes. Then tell him to hit Publish in Lovable.
- Career stays admin only and Gameday's launch switch stays as it is. No betting or cash wording. Secrets never go in code, logs or chat.
- Cory is not a developer: plain words, pictures, short check-ins when a part starts and finishes, no long silences. Say what wasn't tested.

## Changed on main while you work (Dec 23, 2026)
- The creator has new steps (skill pie, body pie, abilities) (`src/components/career/pie.tsx`), and `create.tsx` grew for it. It doesn't touch looks. Pull main before editing `create.tsx`, and keep both sides if it conflicts.
