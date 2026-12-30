/** Playmaking: what the thumb does with its one thing. */
import type { HoopSim } from "@/lib/rebuild/nba/play/sim";
import { CT, rimDist } from "@/lib/rebuild/nba/play/court";
import { own } from "@/lib/rebuild/nba/play/takeovers/base";
import { atTheRim, BREAKER, glows, upToHim } from "@/lib/rebuild/nba/play/takeovers/playmaking";
import type { Teach } from "./types";

/** Ankle Breaker: the second of the two moves he has in mind, and when he last did a pair. */
const pair = new WeakMap<HoopSim, { next: "burst" | "behind" | "cross" | null; lr: number; n: number }>();
const PAIRS = [["cross", "behind"], ["cross", "burst"], ["behind", "cross"], ["behind", "burst"]] as const;

export const teach: Teach = (sim, id, rng) => {
  const me = sim.me();
  if (!me || me.side !== 0 || sim.phase !== "live" || own(sim, me) !== id || me.act !== "idle" || sim.arc?.out) return false;
  if (sim.ball.state !== "held" || sim.ball.holder !== me.i) return false;
  const t = sim.career!.team;
  if (id === "hot.ply") {
    const d = sim.ents[me.man];
    if (!d) return false;
    const near = Math.hypot(d.x - me.x, d.y - me.y);
    const p = pair.get(sim);
    if (p?.next) {
      // The second one as soon as his hands are free, while his man is still in front of him.
      if (d.down || near >= BREAKER.room || sim.n - p.n > 60) return void (p.next = null), false;
      if (me.mv > 0 || me.cd > 30) return true;
      sim.dribble(t, p.next, -p.lr);
      p.next = null;
      return true;
    }
    if (sim.n % 6 !== 0 || me.cd > 0 || d.stun > 0 || near > 4.2 || sim.hurry() < 4 || rimDist(me.x, me.y) > 30 || (p && sim.n - p.n < 150)) return false;
    const [a, b] = PAIRS[Math.floor(rng.next() * PAIRS.length)]!;
    const lr = rng.next() < 0.5 ? 1 : -1;
    const r = rimDist(me.x, me.y) || 1, [ux, uy] = [(CT.rimX - me.x) / r, (CT.rimY - me.y) / r];
    sim.stick(t, -uy * lr * 0.8 + ux * 0.4, ux * lr * 0.8 + uy * 0.4);
    sim.dribble(t, a, lr);
    pair.set(sim, { next: b, lr, n: sim.n });
    return true;
  }
  if (sim.n % 6 !== 0) return false;
  const us = sim.ents.filter((o) => o.side === 0 && o !== me);
  if (id === "sig.maestro") {
    // Up to whoever lifts his hand, unless somebody tall is standing right there.
    const o = us.filter((m) => upToHim(sim, me, m)).map((m) => ({ m, p: atTheRim(sim, m).p })).sort((x, y) => x.p - y.p)[0];
    if (o && o.p < 0.2) return sim.pass(t, o.m.i), true;
  }
  if (id === "pure.ply") {
    // To the one who glows, the best shot first.
    const o = us.filter((m) => glows(sim, me, m) && sim.passRisk(me, m).p < 0.2).map((m) => { const r = sim.peek(m); return { m, w: r.base * (r.three ? 3 : 2) }; }).sort((x, y) => y.w - x.w)[0];
    if (o && o.w > 1.05) return sim.pass(t, o.m.i), true;
  }
  return false;
};
