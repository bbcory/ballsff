/** Shooting: what the thumb does with its one thing. */
import type { Rng } from "@/lib/games/rng";
import { PERSON } from "@/lib/rebuild/nba/play/bot";
import { CT, rimDist } from "@/lib/rebuild/nba/play/court";
import type { HoopSim, ShotState } from "@/lib/rebuild/nba/play/sim";
import { own } from "@/lib/rebuild/nba/play/takeovers/base";
import { inSpot, SHOOTING } from "@/lib/rebuild/nba/play/takeovers/shooting";
import type { Teach } from "./types";

/** Tough Shot Maker: this shot he holds, and by how much his thumb will be off the second time. */
const held = new WeakMap<ShotState, number>();
/** Since when he has had the ball. */
const got = new WeakMap<HoopSim, { whose: number; n: number }>();
const up = (sim: HoopSim, t: 0 | 1) => (sim.stick(t, 0, 0), sim.shootDown(t), true);

export const teach: Teach = (sim, id, rng: Rng) => {
  const me = sim.me();
  if (!me || me.side !== 0 || sim.phase !== "live" || own(sim, me) !== id) return false;
  const t = sim.career!.team;
  const s = me.shot;
  if (s) {
    if (id !== "hot.sht" || s.rel >= 0 || s.auto || s.kind !== "jumper" || !s.gold) return false;
    // Somebody is up in his face as the first gold comes: he keeps his thumb down and takes the second.
    const face = sim.ents.some((d) => d.side === 1 && d.jump > 0 && Math.hypot(d.x - me.x, d.y - me.y) < 5);
    if (!held.has(s) && face && s.t < s.ideal + s.gold.mid - 3) held.set(s, rng.normal() * PERSON.sharp.aim);
    const err = held.get(s);
    if (err === undefined) return false;
    if (s.hung && s.t >= s.ideal + Math.round(s.gold.mid + err)) sim.shootUp(t);
    return true;
  }
  const has = sim.ball.state === "held" && sim.ball.holder === me.i && me.act === "idle";
  const g = got.get(sim);
  if (!has) return void got.delete(sim), false;
  if (g?.whose !== me.i) got.set(sim, { whose: me.i, n: sim.n });
  const long = sim.n - (got.get(sim)?.n ?? sim.n);
  // (A quarter of a second before he does anything with it, and he looks up ten times a second.)
  if (long < 16 || sim.arc?.out) return false;
  const open = sim.openness(me), rim = rimDist(me.x, me.y);
  if (id === "sig.zone") {
    if (inSpot(sim, me)) return sim.n % 6 === 0 && open > -0.4 ? up(sim, t) : false;
    // To the nearest of his places, if it is on this side and not far.
    const to = SHOOTING.sights!(sim, me, id).flatMap((x) => (x.k === "spot" ? [{ x: x.x, y: x.y, d: Math.hypot(x.x - me.x, x.y - me.y) }] : [])).sort((a, b) => a.d - b.d)[0];
    if (!to || to.d > 18 || sim.hurry() < 4 || long > 240) return false;
    sim.stick(t, (to.x - me.x) / to.d, (to.y - me.y) / to.d);
    return true;
  }
  if (sim.n % 6 !== 0) return false;
  // Over his man, from where he likes it.
  if (id === "hot.sht") return long > 40 && rim > 8 && rim < 26 && open < 0.2 && rng.next() < 0.12 ? up(sim, t) : false;
  // As soon as he is over half court with a little room.
  if (id === "pure.sht") return me.y <= CT.half && rim > 25 && open > 0 && sim.peek(me).base * 3 >= 1.05 ? up(sim, t) : false;
  return false;
};
