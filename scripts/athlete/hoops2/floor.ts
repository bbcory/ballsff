/**
 * Is the dribble heard on the picture's own frame? Plays the Cage and five on five on the real court at 60 and 30 pictures a second, and writes down
 * for every picture how high the ball is and whether a bounce was counted then (that is when the sound is asked for).
 *   window.floor(fps, secs) → { heard, floor, off: {frames: count}, silent, extra }
 */
import { setParkCourt } from "@/lib/park/court";
import { arcadeReady, Court3D } from "@/components/rebuild/nba/gameday/court3d";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { want } from "@/components/rebuild/athlete/packs";
import { PACKS } from "@/components/rebuild/athlete/packs/index";
import { makeRng } from "@/lib/games/rng";
import { ParkGame } from "@/lib/park/game/game";
import { PARK_TEAMS, testSquad } from "@/lib/park/game/teams";
import { ParkThumb } from "@/lib/park/game/thumbs";
import { CT } from "@/lib/rebuild/nba/play/court";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;
localStorage.setItem("bb-arcade", "1");
setParkCourt("cage", false);
await Promise.all([loadAthletes("nba"), arcadeReady(), loadHero(1), loadHero(2), ...(Object.keys(PACKS) as Any[]).filter((p) => p.startsWith("nba-")).map((p) => want(p))]);
const kits = [{ c: "#1d4ed8", c2: "#f8fafc", ab: "YOU", city: "H", name: "You" }, { c: "#e2461b", c2: "#fff7ed", ab: "HIM", city: "A", name: "Him" }] as Any;
(window as Any).floor = async (fps: number, secs: number) => {
  const cv = document.createElement("canvas");
  document.body.append(cv);
  const court = new Court3D(cv, kits[0], kits[1]);
  court.resize(844, 390);
  const off: Record<string, number> = {};
  let heard = 0, floor = 0, silent = 0, extra = 0, seed = 1;
  let g: ParkGame, th: ParkThumb, seen = 0;
  const start = () => { seed++; g = new ParkGame({ seed, squad: testSquad(), seats: [0], foe: PARK_TEAMS[seed % PARK_TEAMS.length]!.id } as Any); th = new ParkThumb(g, makeRng(seed * 31 + 1), "good" as never, false); seen = 0; };
  start();
  const steps = 60 / fps, frames: { y: number; n: number; low: boolean }[] = [];
  for (let k = 0; k < secs * fps; k++) {
    for (let j = 0; j < steps; j++) { if (g!.over) start(); th!.press(); g!.step(); }
    court.events(g!.sim, g!.sim.events.slice(seen));
    seen = g!.sim.events.length;
    court.frame(g!.sim, kits, 1 / fps, (g!.manOf(0) as Any)?.i ?? -1);
    const n = court.takeBounces();
    frames.push({ y: (court as Any).ball.position.y - CT.ballR, n, low: court.ballLow, held: g!.sim.ball.state === "held" });
    if (k % 200 === 0) await new Promise((r) => setTimeout(r));
  }
  court.dispose();
  cv.remove();
  // A touch of the floor: the lowest picture of a stretch near it.
  const touch: number[] = [];
  for (let i = 1; i + 1 < frames.length; i++) {
    const y = frames[i]!.y;
    if (frames[i]!.held && y < 0.3 && y <= frames[i - 1]!.y && y < frames[i + 1]!.y) touch.push(i);
  }
  const used = new Set<number>();
  frames.forEach((f, i) => {
    if (!f.n || !f.low) return;
    heard++;
    const near = touch.filter((t) => Math.abs(t - i) <= 8 && !used.has(t)).sort((a, b) => Math.abs(a - i) - Math.abs(b - i))[0];
    if (near === undefined) return void extra++;
    used.add(near);
    off[String(i - near)] = (off[String(i - near)] ?? 0) + 1;
  });
  floor = touch.length;
  silent = touch.filter((t) => !used.has(t)).length;
  return { fps, heard, floor, silent, extra, off };
};
document.title = "done";
