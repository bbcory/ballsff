// Scripted thumbs that differ where a person's differ, for counts only: engine/auto.ts plays every passer and every man with the ball the same, whatever
// `skill` says, and its defender never wraps. 0.2 = lazy (often presses nothing, throws it at the first man), 0.55 = ordinary, 0.9 = good.
import type { Rng } from "@/lib/games/rng";
import { autoStep } from "@/lib/career/nfl/engine/auto";
import type { CareerDown } from "@/lib/career/nfl/engine/down";
import { defenseThumb, offenseThumb } from "@/lib/rebuild/play/thumbs";
/* eslint-disable @typescript-eslint/no-explicit-any */
/** A passer: who he looks at, whether he believes the ring, how long he holds it. */
function pass(d: CareerDown, skill: number, rng: Rng) {
  const sim = d.sim as any;
  if (sim.tick % 6) return;
  const r = sim.rusher;
  if (r && r.eta < 0.3 && rng.next() < skill * 0.6) sim.dodge();
  const quick = sim.o.play.cat === "short", screen = sim.o.play.kind === "screen", start = screen ? 0.95 : quick ? 1 : 1.45;
  const all = [...sim.targets] as any[], read = all.find((x) => x.role === sim.o.play.read) ?? all[0];
  // Bombs Away: the glowing man, seen before he is open.
  const ghost = sim.t > 0.6 && sim.foresee?.().find((g: any) => g.open);
  if (ghost && rng.next() < skill * 0.35) return sim.lookAt(ghost.id) && sim.throwTo(ghost.id, 0.5);
  if (sim.t < start || !all.length) return;
  const go = (x: any) => sim.lookAt(x.id) && sim.throwTo(x.id, x.y > 16 ? 0.5 : x.y > 8 ? 0.25 : 0.05);
  if (screen) return void (read && (sim.t > 1.45 || sim.pressure > 0.75) && sim.throwTo(read.id, 0.25));
  // The good one sees a green man soon; the poor one stares at his first man and throws it to him covered or not.
  const green = all.filter((x) => sim.rings[x.id] === 2), yellow = all.filter((x) => sim.rings[x.id] === 1 && x.y < 20), late = sim.t > start + 1.1 || sim.pressure > 0.7;
  if (green.length && rng.next() < 0.06 + skill * 0.4) return go(green.sort((a, b) => b.y - a.y)[rng.next() < skill ? 0 : rng.int(green.length)]);
  if (rng.next() < (1 - skill) * 0.12) return go(rng.next() < 0.6 ? read : all[rng.int(all.length)]);
  if (late && yellow.length && rng.next() < 0.25) return go(yellow[0]);
  if ((sim.pressure > 0.85 || sim.t > 4.2) && rng.next() < skill * 0.6) sim.throwAway();
}
export function thumbDown(d: CareerDown, skill: number, rng: Rng) {
  const sim = d.sim as any;
  // Whether he bothers this down: with the break of his route, and with running to a ball that isn't his.
  const cuts = rng.next() < 0.2 + skill * 0.75, runs = rng.next() < 0.3 + skill * 0.65;
  if (!cuts) sim.cut = () => false;
  if (d.job === "def") sim.switchDef = () => false;
  for (let i = 0; i < 2400 && !sim.result; i++) {
    if (d.job === "qb" && sim.phase === "live" && !sim.canKeep) pass(d, skill, rng);
    else if (d.job !== "def" && d.mine && sim.phase === "run") offenseThumb(sim, skill, rng);
    else if (d.job === "def" && sim.phase === "run") {
      const c = sim.carrier(), near = c && Math.hypot(c.x - d.me.x, c.y - d.me.y) < 4;
      if (near || sim.lockedBy || (runs && sim.t > 0.9 - skill * 0.5)) defenseThumb(sim, skill, rng);
    } else if (d.job === "def" && sim.ball.air) defenseThumb(sim, skill, rng);
    else autoStep(d, skill, rng);
    d.step();
  }
  return d.report();
}
