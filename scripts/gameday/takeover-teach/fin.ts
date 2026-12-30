/** Finishing: what the thumb does with its one thing. */
import { CT, rimDist } from "@/lib/rebuild/nba/play/court";
import { own } from "@/lib/rebuild/nba/play/takeovers/base";
import { BUMP, DOWN, rockLine } from "@/lib/rebuild/nba/play/takeovers/finishing";
import type { Teach } from "./types";

export const teach: Teach = (sim, id, rng) => {
  const me = sim.me();
  if (!me || me.side !== 0 || sim.phase !== "live" || own(sim, me) !== id || me.act !== "idle" || sim.arc?.out) return false;
  if (sim.ball.state !== "held" || sim.ball.holder !== me.i) return false;
  const t = sim.career!.team;
  const rim = rimDist(me.x, me.y);
  if (rim > 32) return false;
  const [ux, uy] = [(CT.rimX - me.x) / (rim || 1), (CT.rimY - me.y) / (rim || 1)];
  const speed = Math.hypot(me.vx, me.vy);
  const d = sim.ents[me.man];
  const front = !!d && d.stun <= 0 && Math.hypot(d.x - me.x, d.y - me.y) < 4.6 && (d.x - me.x) * ux + (d.y - me.y) * uy > 0;
  // Which side of his man there is more room on.
  const side = d && (d.x - me.x) * uy - (d.y - me.y) * ux > 0 ? 1 : -1;
  const run = (bend: number) => (sim.stick(t, ux * Math.cos(bend) - uy * Math.sin(bend), ux * Math.sin(bend) + uy * Math.cos(bend)), true);
  if (id === "sig.downhill") {
    // On the run, a move past whoever is in front of him, and on at the rim.
    if (rim < 7) return false;
    if (front && me.cd === 0 && me.mv === 0 && speed > DOWN.pace && sim.n % 6 === 0 && rng.next() < 0.6) {
      run(0.8 * side);
      sim.dribble(t, rng.next() < 0.5 ? "cross" : "burst", side);
      return true;
    }
    return run(front ? 0.8 * side : 0);
  }
  if (id === "hot.fin") {
    const line = rockLine(me);
    if (!line) return false;
    // From the line, if it is there; else he runs at it.
    if (rim < line && rim > 5 && sim.n % 4 === 0 && sim.peek(me).kind === "dunk") return sim.shootDown(t), true;
    return rim > 5 ? run(front ? 0.7 * side : 0) : false;
  }
  if (id === "pure.fin") {
    if (rim > 9) return run(front ? 0.5 * side : 0);
    // Near the rim: into the nearest man who isn't planted, and up.
    const o = sim.ents.filter((x) => x.side === 1 && !x.down && (x.still ?? 0) < BUMP.set).map((x) => ({ x, r: Math.hypot(x.x - me.x, x.y - me.y) })).sort((a, b) => a.r - b.r)[0];
    if (rim > 5 && (!o || o.r > BUMP.near)) return run(0);
    if (!o || o.r > BUMP.near || sim.n % 4 !== 0) return false;
    sim.stick(t, (o.x.x - me.x) / (o.r || 1), (o.x.y - me.y) / (o.r || 1));
    sim.shootDown(t);
    return true;
  }
  return false;
};
