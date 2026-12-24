# Cards: the complete visual overhaul

Handoff written Dec 24, 2026 (UTC) by a cloud chat for the chat running on Cory's PC. Cory moved the work there because the cloud chat can't reach Unreal. Read this, then `CLAUDE.md`, then the card lines in `AGENTS.md`, `src/lib/AGENTS.md` and `src/components/AGENTS.md`.

## What Cory asked for, in his words
- "use unreal engine / blender and find a way to entirely overhaul/upgrade the cards side of the app. the animations and visuals and actual cards themselves and the background and boxes and literally every aspect can be vastly improved overall and the tools you have on my computer now allow you to do that without sacrificing in app speed"
- When told the cloud chat had no Unreal: "well my other chat is using unreal engine so find it", then he chose to switch this work to a local chat.

Dec 23, 2026 (evening): Cory saw a before/after picture of the new look (diamond stage, foil pack, cards with solid numbers, box) and said **"Build the pack first"**. That is his yes to the look and to the pack opening, not to putting anything live.

After the pack opening he said **"just do it all"**: every set, finish, type and the Player Cards that level up.

## Where it stands (Cards 4)
Everything is wired into the app, **site admin only** (`src/lib/cards4.ts`; Look Lab has the on/off button). Members get the earlier look and download none of the new art. To launch: set `EVERYONE` to true there and add a What's New line. **Not tried on an iPhone yet.**

| Piece | Where |
|---|---|
| Card engine: one program lights every Set Card, insert, Player Card, Multiplier and Moment | `src/lib/card4/` (`shader.ts` light, `looks.ts` materials, `faces.ts` lettering, `plates.ts` loading) |
| 18 sculpted reliefs + the store pack, 45-190 KB each, fetched one by one as needed | `public/cards-art/plate-*`, names in `card4/plate-files.ts` |
| Where cards use it | `live-card.tsx`, `face-canvas.tsx` (Multipliers, Moments), `break-table.ts` `paintTableFace` (openings), `card-art.ts` `face4` (saved images) |
| Openings: stage, foil pack, box, film, smoke | `stage/art-set.ts`, `room/foil-pack.ts`, `room/room-box.ts`, `room/box-parts.ts`, `room/opening-parts.ts` |
| Shelf boxes (a photo of the 3D box), screens' backdrop | `shelf-box.tsx`, `room/box-still.ts`, `gate-backdrop.tsx` |

Every piece falls back to the earlier look: no WebGL, a program that won't compile, or art that doesn't load.

How a card is lit: a relief is six grey tiles (slope x, slope y, height, glow, open sky, part). The phone adds the number, skyline and name as distance fields, so they get real edges, sides and shadows at any size, then picks each part's material from the finish. A new design = one function in `plates.py` plus one entry in `looks.ts` and `faces.ts`. A new finish = one entry in `looks.ts`.

Memory: a relief unpacks to 14 MB, so it is handed to the GPU and freed at once (`plates.ts` `release`). Cards under 300 px wide use quarter-size pictures.

Still the old art: card backs, the Card Room test, and the big explainer image.

### Making the art
In `scripts/cards-bench/blender`, run with `blender -b --python <file> -- <args>`. Working files live outside the repo in `BB Cards/source`.
- `plates.py` (all designs, or names) then `plates.py publish`; `packface.py` for the store pack.
- `bake.py stage key|ring|gateA|gateB`, `bake.py foil`, `smoke.py`, then `bake.py pack`.
- Look at results on the bench: `gallery.html` (`G.all()` saves sheets of every card) and `app.html?what=mix|binder|level` (the app's own components).

### Unreal
Unreal 5.9 starts and runs Python without a window here. Its fluid templates (`Grid3D_Gas_DustExplosion`, `Grid3D_Gas_Explosion`) ran, and a test cube showed up in the pictures, but the smoke never drew. The smoke in use is from Blender.

## What is wrong with the old look (seen in the bench)
- **Pack:** a flat `BoxGeometry` slab with the foil shine painted on. Reflections nearly off (`envMapIntensity` 0.08). The tear lifts a stiff straight strip.
- **Stage:** mostly empty. An LED point light makes a blown-out blob on the front of the table.
- **Big moments:** the pack opening and the gold reveal wash the whole screen out in yellow-white fog.
- **Cards in 3D:** milky and flat; the same face painted by `card-gl.ts` loses contrast under the stage's lighting.
- **Box:** thin cuboid, tan lid under the wrap, the wrap flies off as two stiff grey boxes, the sparks are square dots.

The bench now loads the card fonts before painting.

## How the code fits together
- `src/components/cards/stage/opening-stage.ts`: renderer, table, LEDs, bloom. Gives an `OpeningHost` to the two below.
- `room/room-opening.ts`: the pack, tear, cards, reveal order and effects. Also exports the camera (`OPEN_POS`, `OPEN_LOOK`, `OPEN_FOV`). `room/room-box.ts`: the box. The Card Room (`room/room-hub.ts`) is a separate site-admin test that shares them.
- `room/pack-opening-3d.tsx` and `room/box-stage-3d.tsx` are what members see; `cards-shell-v3.tsx` loads the 3D code in idle time.
- Faces are canvases painted in code: `card-print3.ts` (cards, pack wrapper, box faces, per-set themes), `card-gl.ts` (foil shaders), `break-table.ts` (`paintTableFace`, `paintPackFace`). So names, stats, set colors and team colors stay live; new art has to work under them.
- Six set designs: Genesis, Meridian, Circuit, Monolith, Halo, Tide (`LAB_SETS` in `look-extras.ts`).

## The plan it was following
The idea for keeping speed: do the heavy rendering once on a computer and ship small finished files.
1. **Stage:** render the set from the opening camera as separate brightness pictures per light group (lamp, table ring, two sets of gate lights), project them onto simple shapes, and tint them live. LEDs can still change color, and the live lights and shadows can go. Rough target 80 to 150 KB a layer. The set drafted is a black lacquer table with a light ring and a tunnel of diamond gates (from the BB diamond) behind it.
2. **Pack:** a cloth-simulated foil pouch around real cards, with a detail map for the wrinkles, real reflections, a jagged peeling tear and a mouth that opens.
3. **Box:** modelled with thickness, bevels and baked shading, and a proper shrink wrap.
4. **Cards:** real rounded edges, punchier faces, and a rendered background plate per set.
5. **Effects:** rendered smoke and burst sheets, and no more full-screen washout.
6. **Cards screens:** matching backdrops, pack and box pictures on the shelves.

Total target was under about 1.2 MB, loaded only in Cards, with today's look kept as the fallback if files fail to load. All of these are targets; none has been measured.

With Unreal and an RTX 5070 available, the render tool is open again. The app is a web page using three.js, so Unreal can make the pictures, maps and models but can't run in the app.

## Facts already found
- Real Blender installs with `pip install bpy` (5.3.1 on Python 3.13 worked).
- Cycles light groups write to a multi-part EXR; read every part (`OpenEXR.File(path).parts`), since `.channels()` shows only the first.
- In the bench, three.js 0.186 warns that `PCFSoftShadowMap` was removed and it uses `PCFShadowMap`.
- `public/_headers` has long caching for `/assets`, `/fonts` and `/rebuild-data/athlete` only, and `public/sw.js` keeps `/assets` and `/fonts`. A new art folder needs its own line, with contents-based file names.
- `bun install` failed in the cloud because `bun.lock` points at a Google package host that was blocked there. The host was swapped for the install, then `bun.lock` was put back unchanged.

## Rules already in the repo that apply
- Card art has no photos, logos or figures and uses fixed colors (`AGENTS.md`, Player Cards line).
- One shared WebGL context draws live cards, at most 3 animate at once, and iPhones have run out of canvas memory before (`src/lib/AGENTS.md`, Cards 2.1 and device cache lines).
- Respect reduced motion. Odds, pack contents and server rolls are not part of this work. No casino wording.
- This repository is public: `docs/players-overhaul.md` says source assets (Unreal projects, MetaHuman files, licensed models) never go in it.
- `docs/players-overhaul.md` is the other local job (players, branch `claude/players-overhaul`).

## Run the bench
```bash
bunx vite --config scripts/cards-bench/vite.config.ts --port 5210
```
Open `http://127.0.0.1:5210/?kind=pack&set=0&best=gold` or `?kind=box&set=2`. Add `&look=old` for today's look and `&dpr=2` for phone sharpness. `window.B` has the stage and the pack or box for stepping by hand.
