# The arcade look (decided by Cory, Dec 25, 2026)

Realism is dropped completely, in both sports. What we had tried to be real, fell short, and looked cheap. Everything is now
**arcade**: bold, clean, bright, exaggerated. Nothing in the game may look like it is trying to be a photo.

## Judge it here
On an iPhone, in the game's own camera, a player is about 80 to 160 pixels tall. If a detail can't be seen there, don't spend
triangles, texture or time on it. If a shape doesn't read there, make it bigger. Always look at your own pictures at 844x390 and
390x844 before you say something is done, and be hard on them: would this pass in a good paid arcade sports game?

## Rules for everything
1. **Shape first.** Big simple forms, rounded chunky edges (bevels that catch light), clear silhouettes. No thin fiddly parts.
2. **Flat color, not photo texture.** Colors come in clean areas with one soft gradient. No noise, grain or tiling photo detail.
3. **Two-step light.** One warm key light, a clear cool shade side, a bright rim from behind. Shade is a color, never grey or black.
4. **Saturated, bright, controlled.** The playing surface is the brightest calm area. The crowd is darker and bluer than the
   players and never competes with them. Team colors drive the arena and stadium.
5. **Players pop.** Nothing behind a player may have the same brightness and as much contrast as he has.
6. **Depth.** Far things go toward one haze color. Light shafts, glow on screens and lamps, soft dark at the picture's edges.
7. **Energy.** The place reacts: crowd bounce, screens, light sweeps, confetti, on big plays. Calm between them.

## Players
- About 5.5 heads tall. Big head, hands and shoes; thick forearms and calves; small waist; wide shoulders.
- Faces are graphic: big clear eyes, bold brows, simple nose, strong jaw. Hair is solid chunky shapes, not strands.
- The 25 joints (docs/skeleton.md) do not change. The ball may be drawn bigger, up to 1.2 times.

## Movement
- Strong poses you can read from one still. Wind-up, snap, hold, settle. Fast in, slow out, overshoot on landings and stops.
- Deep knee bend, wide stance, big lean into cuts, big arm swing. Squash and stretch through the pose, not by scaling bones.
- Moving straight from recordings of real people is what looked weak at this size. Recordings may be a base, never the result.
- Game timing and outcomes don't change: contact, release and catch frames stay where the game expects them.
- Basketball: `scripts/athlete/anim/arcade*.py` authors every move and stride; `arcade_build.py` writes the one file (`arcade-moves-*.bin`)
  and `arcade-moves-data.ts`. `athlete/arcade-walk.ts` does the standing, running, stopping and dribbling. With the switch on, phones load
  that file instead of today's moves and the library of recordings; with it off, none of it loads.
- See it as a phone does: `scripts/athlete/phone.html?arcade=1` on the test bench (`vite.anim.config.ts`).

## Phones
60 frames a second on an iPhone with both teams on. Each area keeps to the draw calls and triangles it uses today, or fewer.
Download for each sport grows by 1 MB at the most.

## The switch
Everything new sits behind `arcadeOn()` (`src/lib/rebuild/arcade.ts`), which starts **off**. Off must look and run exactly as
it does today: put new drawing in new files and branch once, where a scene is made. Never both loaded at once.

## Techniques to use (only where they clearly look better)
- **Yes:** rounded, beveled edges; shapes built in code with variation; a different roughness and shine for hardwood, rubber,
  cloth, leather, metal; glowing screens, signs and lamps; soft shadows with a dark contact shadow; dust and confetti; bloom,
  then one color finish; crowds and anything repeated drawn in one go; light beams.
- **Careful:** real glass only for the backboard and only if a phone can afford it. Blur only on close-ups nobody is
  controlling. Small bumps only where they read from the game's camera.
- **No:** water, and any fine photo texture.
- If a phone struggles, effects turn themselves off, dearest first: glass and blur, then beams, bloom, crowd detail.
- Looks only: nothing about how the game plays changes. Each player keeps his skin tone, hair, body type and face picks.
- Before and after pictures from the same camera. If the new one isn't clearly better, fix it or drop it.

## Not allowed
Real player likenesses, league or team logos, brands, betting or cash wording, anything bought, any source art in this public
repository. Colors for app screens still come from the theme; 3D paint may be fixed values.
