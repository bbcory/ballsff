/**
 * Rebuild NBA · Gameday — the arcade game that never stops (`ArcadeRules.flow`, off unless it is passed). Pure and seeded like the rest.
 *
 * After a basket nobody freezes and nobody is put anywhere: a man takes the ball out of the net and throws it in while the other nine
 * are already running (`takeOut`, `outStep`). After a rebound, a block or a steal the man with it can go at once, the nearest defender
 * who is back picks him up (`stopBall`), and whoever is late getting back leaves them a man short. Only a trip to the line and the end
 * of a quarter still stop play. In plain words, with the numbers: docs/arcade-gameplay-basketball.md.
 */
import { bigOn } from "./bigman";
import { defend, offenseSpots } from "./ai";
import { fineOf } from "./career";
import { clamp, CT, rimDist } from "./court";
import type { Ent, HoopSim } from "./sim";

export const FLOW = {
  /** Steps after a basket in which he takes it out of the net: not before the first, whatever happens by the second. */
  grab: [22, 80],
  /** Steps from having it to throwing it in, the first time and when the first man was covered. */
  windup: 23,
  again: 24,
  /** Steps a beaten offense keeps doing what it was doing before it turns and runs back (smart players less). */
  /** Career: how keyed on him a defense has to be (0 to 1) before his man leaves the rest to the others. */
  shadow: 0.3,
  /** Steps he has to stand with it before they stop running and play for him, and how long one go of it lasts. */
  look: 22,
  beat: 300,
  asleep: 14,
  /** Steps the men right on top of a rebound or a steal take to get going again. */
  beaten: 18,
  /** Fewer whistles: what is left of the chance that contact on a shot is called. */
  calls: 0.7,
  /** Steps at the line before the one free throw. */
  line: 26,
} as const;

/** The ball is being taken out after a basket. */
export interface Out {
  t: number;
  /** He has it, and the floor has turned round. */
  taken: boolean;
  by: number;
  to: number;
  /** Which side of the basket he steps out on. */
  way: 1 | -1;
}
export const flowing = (sim: HoopSim) => sim.game && !!sim.arc?.rules.flow;

const handle = (e: Ent) => fineOf(e.pl).hnd * 0.6 + fineOf(e.pl).pac * 0.4;

/** A basket: somebody on the other team goes for the ball in the net, and everybody else is already on his way. */
export function takeOut(sim: HoopSim) {
  const b = sim.ball;
  const us = sim.side(1);
  const mine = sim.career ? sim.me() : null;
  const guard = us.reduce((x, y) => (handle(y) > handle(x) ? y : x));
  const cost = (e: Ent) => rimDist(e.x, e.y) + (e === mine ? 60 : 0) + (e === guard ? 9 : 0) + e.stun * 0.2 + (e.down ? 40 : 0);
  const by = us.reduce((x, y) => (cost(y) < cost(x) ? y : x));
  const to = by === guard ? us.filter((e) => e !== by).reduce((x, y) => (handle(y) > handle(x) ? y : x)) : guard;
  sim.arc!.out = { t: 0, taken: false, by: by.i, to: to.i, way: b.x + by.x > CT.w ? -1 : 1 };
  sim.arc!.tell = null;
  for (const e of sim.ents) e.cut = 0;
}

/** One step of it. */
export function outStep(sim: HoopSim) {
  const o = sim.arc!.out!;
  const b = sim.ball;
  o.t++;
  const by = sim.ents[o.by]!;
  if (!o.taken) {
    // Still in the view of the team that scored: the other basket is at the far end.
    const back = CT.len;
    sim.side(1).forEach((e, k) => {
      if (e === by) [e.tx, e.ty] = [b.x, Math.max(b.y, 4.8)];
      else if (e.i === o.to) [e.tx, e.ty] = [CT.rimX + (e.x < CT.rimX ? -8 : 8), 36];
      else [e.tx, e.ty] = [k % 2 ? 6 : 44, back - 20];
      e.late = 0;
    });
    // (The man who scored is slower to turn round than the others, and celebrates as he goes.)
    sim.side(0).forEach((e, k) => ([e.tx, e.ty] = [CT.rimX + (k - 2) * 6, back - 16 - (k % 3) * 6]));
    const near = Math.hypot(by.x - b.x, by.y - b.y);
    if ((o.t < FLOW.grab[0] || near > 2.2 || b.z > 6.5) && o.t < FLOW.grab[1]) return;
    b.state = "held";
    b.holder = by.i;
    b.fl = null;
    sim.turnRound();
    sim.arc!.out = { ...o, t: 0, taken: true, way: o.way === 1 ? -1 : 1 };
    return;
  }
  if (b.state === "held" && b.holder !== o.by) return inPlay(sim);
  if (b.state !== "held") {
    defend(sim, 1);
    return getBack(sim);
  }
  offenseSpots(sim, 0);
  runOut(sim);
  const to = sim.ents[o.to]!;
  by.tx = CT.rimX + o.way * 5.5;
  by.ty = CT.len + 1.4;
  // He comes to it on the run, already on his way up the floor.
  to.tx = CT.rimX - o.way * 6;
  to.ty = 50;
  defend(sim, 1);
  getBack(sim);
  if (o.t > 240) return inPlay(sim);
  const a = sim.arc!;
  const tell = a.tell;
  if (!tell) {
    if (o.t < 2) return;
    const m = o.t < 8 ? first(sim, by, to) : safest(sim, by, to);
    o.to = sim.human[0] && o.t < 8 ? o.to : m.i;
    const len = Math.hypot(m.x - by.x, m.y - by.y) || 1;
    a.tell = { k: "pass", e: by.i, to: m.i, dx: (m.x - by.x) / len, dy: (m.y - by.y) / len, move: "hesi", t: 0, T: o.t < 8 ? FLOW.windup : FLOW.again, fake: false, n: sim.n };
    return;
  }
  if (++tell.t < tell.T) return;
  a.tell = null;
  // Somebody has run in front of it since: he keeps it and looks for another man.
  if (sim.passRisk(by, sim.ents[tell.to]!).p > 0.2 && o.t < 110) return;
  sim.throwBall(by, tell.to);
}

/** Who he looks for first: a man who has got behind everybody, or the one bringing it up. */
function first(sim: HoopSim, by: Ent, to: Ent): Ent {
  if (sim.human[0]) return to;
  const last = Math.min(...sim.side(1).map((d) => rimDist(d.x, d.y)));
  const gone = sim.side(0).find((m) => m !== by && m !== to && m.y < 55 && rimDist(m.x, m.y) < last - 3 && sim.passRisk(by, m).p < 0.1);
  return gone ?? safest(sim, by, to);
}
function safest(sim: HoopSim, by: Ent, to: Ent): Ent {
  // (Career, arcade: it is not thrown in to a man who can't bring it up. A big man stood nearest, was given it in the
  // backcourt and had it stripped off him: most of what a centre lost in a game.)
  const heavy = (m: Ent) => (bigOn(sim) ? Math.max(0, 65 - handle(m)) * 0.8 : 0);
  const cost = (m: Ent) => heavy(m) + sim.passRisk(by, m).p * 60 - clamp(sim.openness(m), -1, 0.4) * 10 + Math.hypot(m.x - by.x, m.y - by.y) * 0.25 - (m === to ? 12 : 0);
  return sim.side(0).filter((m) => m !== by).reduce((x, y) => (cost(y) < cost(x) ? y : x));
}
/** PASS while it is being taken out: throw it in now, to whoever the stick points at (or to the man under his thumb). */
export function outPass(sim: HoopSim, to: number) {
  const o = sim.arc!.out!;
  if (!o.taken || sim.ball.state !== "held") return;
  const by = sim.ents[o.by]!;
  const t = sim.ents[to]?.side === 0 && to !== o.by ? to : sim.steering(0) ? (sim.passTarget(by)?.i ?? o.to) : o.to;
  sim.arc!.tell = null;
  sim.throwBall(by, t);
}
function inPlay(sim: HoopSim) {
  sim.arc!.out = null;
  sim.arc!.tell = null;
  sim.playT = 30;
}

/** The ball changes hands with nothing to bring in (time ran out on them, or it got away): the nearest man on the other team has it. */
export function giveOver(sim: HoopSim) {
  const b = sim.ball;
  const cost = (e: Ent) => Math.hypot(e.x - b.x, e.y - b.y) + e.stun * 0.3;
  const him = sim.side(1).reduce((x, y) => (cost(y) < cost(x) ? y : x));
  const [x, y, z] = [b.x, b.y, Math.max(b.z, 2)];
  b.holder = him.i;
  b.state = "held";
  b.fl = null;
  sim.turnRound();
  const far = Math.hypot(him.x - (CT.w - x), him.y - (CT.len - y));
  if (far < 3) return;
  Object.assign(b, { state: "pass", holder: -1, to: him.i, pt: 0, px: CT.w - x, py: CT.len - y, pz: z, pT: Math.max(8, Math.round(far * 1.4)), pick: -1, lob: false });
}

/** A shot goes up: the defender furthest from the basket whose man is not going to the glass either is already leaving. */
export function leak(sim: HoopSim) {
  const b = sim.ball;
  if (sim.phase !== "live") return;
  let far: Ent | null = null;
  for (const d of sim.side(1)) {
    const m = sim.ents[d.man];
    if ((sim.human[1] && sim.ctrl[1] === d.i) || d.act === "shoot" || d.jump > 0 || d.stun > 0) continue;
    if (m && rimDist(m.x, m.y) > 17 && Math.hypot(d.x - b.x, d.y - b.y) > 9 && (!far || d.y > far.y)) far = d;
  }
  // (Not every time, or nobody would stay to rebound; and the other team keeps a man back for it.)
  if (far && far.y > 12 && (sim.trips * 7) % 10 < 2) [far.tx, far.ty] = [far.x < CT.rimX ? 7 : 43, CT.half - 4];
  const safe = sim.side(0).filter((e) => e.act !== "shoot" && !(sim.human[0] && sim.ctrl[0] === e.i && sim.steering(0))).sort((x, y) => y.y - x.y)[0];
  if (safe) [safe.tx, safe.ty] = [CT.rimX + (safe.x - CT.rimX) * 0.4, Math.max(safe.y, 45)];
}

/** Running back, not sliding: a defender this far from where he has to be, with the ball still on its way up. */
export const hurrying = (sim: HoopSim, e: Ent) => e.side === 1 && flowing(sim) && ((e.y > 20 && (sim.handler()?.y ?? 0) > 27) || shadow(sim, e));

/** Career: the man on somebody the whole defense is watching. He stays with him, wherever the others are needed. */
function shadow(sim: HoopSim, d: Ent): boolean {
  const me = sim.career ? sim.me() : null;
  return !!me && me.side === 0 && d.man === me.i && sim.attention() > FLOW.shadow && Math.hypot(d.x - me.x, d.y - me.y) > 4;
}

/** Nobody is running any more: the man with the ball has stopped to look, out beyond the arc. It stays so for the rest of the trip. */
const isSet = (sim: HoopSim) => sim.arc!.setUp === sim.trips;

/**
 * He stands there with it, so the others don't: somebody clearly comes to get it within a second, the big man is there to screen by about two and
 * a half, and one cuts; and nobody stands on top of him. (Before `defend`, so that their men go with them.)
 */
export function workIt(sim: HoopSim) {
  const a = sim.arc!;
  const h = sim.handler();
  if (!h || sim.ball.state !== "held") return;
  const slow = Math.hypot(h.vx, h.vy) < 4;
  a.held = a.on2 === h.i && slow ? a.held + 1 : 0;
  a.on2 = h.i;
  if (h.y > 29 && a.held > FLOW.look) a.setUp = sim.trips;
  if (!isSet(sim) || h.y < 25) return;
  const mates = sim.side(0).filter((e) => e !== h && !(sim.human[0] && sim.ctrl[0] === e.i && sim.steering(0)) && e !== (sim.career ? sim.me() : null));
  if (!mates.length) return;
  // One go of it, over and over with other men: somebody comes right up to him for it, the big man is on his way to screen at the same time and
  // stays until he has been used, and the man furthest off cuts behind all that.
  const go = Math.floor(a.held / FLOW.beat);
  const t = a.held % FLOW.beat;
  const d = sim.ents[h.man];
  const big = mates.reduce((x, y) => (y.pl.ht > x.pl.ht ? y : x));
  const near = mates.filter((e) => e !== big).sort((x, y) => Math.hypot(x.x - h.x, x.y - h.y) - Math.hypot(y.x - h.x, y.y - h.y));
  if (t === FLOW.look + 1 || a.comes < 0 || !near.some((e) => e.i === a.comes)) a.comes = near[go % Math.min(2, near.length)]?.i ?? -1;
  const screens = !!d && t > 34 && t < 230;
  if (screens) {
    big.cut = 0;
    big.tx = d.x + (h.x < CT.rimX ? 2.6 : -2.6);
    big.ty = d.y + 0.6;
  }
  const comes = t > FLOW.look && t < 150 ? near.find((e) => e.i === a.comes) : undefined;
  if (comes) {
    comes.cut = 0;
    comes.tx = clamp(h.x + (comes.x < h.x ? -9 : 9), 4, CT.w - 4);
    comes.ty = Math.max(24, h.y - 3);
  }
  if (t === 120 && near.length > 1) sim.startCut(near[near.length - 1]!);
  // He has given it up, or it was never his: out of the way.
  for (const e of mates) {
    const r = Math.hypot(e.x - h.x, e.y - h.y);
    if (e.cut > 0 || r > 6 || e === comes || (e === big && screens)) continue;
    const s = e.x < h.x || (e.x === h.x && e.i % 2) ? -1 : 1;
    e.tx = clamp(h.x + s * 13, 4, CT.w - 4);
    e.ty = Math.max(20, h.y - 9);
  }
}

/** Running out: one wide on each side, one through the middle, the last man behind the ball. They spread first and then they fly. */
export function runOut(sim: HoopSim) {
  const h = sim.handler();
  if (!h || h.y < 34 || isSet(sim)) return;
  const mates = sim.side(0).filter((e) => e !== h && !(sim.human[0] && sim.ctrl[0] === e.i && sim.steering(0))).sort((x, y) => x.y - y.y);
  const wide = (h.i + sim.trips) % 2 ? [5, 45] : [45, 5];
  if (mates.length > 1 && (mates[0]!.x - mates[1]!.x) * (wide[0]! - wide[1]!) < 0) wide.reverse();
  mates.forEach((e, k) => {
    if (e.cut > 0 && e.y < 27) return;
    const lane = k < 2 ? wide[k]! : k === 2 ? CT.rimX + (h.x > CT.rimX ? -9 : 9) : CT.rimX + (h.x > CT.rimX ? 6 : -6);
    e.tx = lane;
    e.ty = k === 3 ? Math.max(30, h.y + 4) : Math.abs(e.x - lane) > 5 ? Math.max(8, e.y - Math.abs(e.x - lane) * 1.6) : k < 2 ? 8 : 10;
  });
}

/** Getting back: the basket first, then the ball, then a man each. (After `defend`, which only knows who has whom.) */
export function getBack(sim: HoopSim) {
  const h = sim.handler();
  if (!h || h.y < 33 || sim.cover === "press" || isSet(sim)) return;
  const free = sim.side(1).filter((d) => !(sim.human[1] && sim.ctrl[1] === d.i && sim.steering(1)));
  const on = sim.ents[h.man];
  const him = sim.career && sim.attention() > FLOW.shadow ? sim.me() : null;
  const deep = free.filter((d) => d !== on && !(him && him.side === 0 && d.man === him.i)).sort((x, y) => rimDist(x.x, x.y) - rimDist(y.x, y.y));
  deep.forEach((d, k) => {
    if (d.late > 0) return;
    if (k === 0) [d.tx, d.ty] = [CT.rimX, 9];
    else if (k === 1) [d.tx, d.ty] = [CT.rimX + (h.x - CT.rimX) * 0.35, 18];
    else d.ty = Math.min(d.ty, 22);
  });
  // He gives ground in front of the ball until it is over half court.
  if (on && free.includes(on) && on.late <= 0) [on.tx, on.ty] = [h.x + (CT.rimX - h.x) * 0.3, clamp(h.y - 14, 27, 38)];
}

/** On the way up the floor: if the man on the ball has been left behind, whoever is back in front of it takes it, and the man he had is open. */
export function stopBall(sim: HoopSim) {
  const h = sim.handler();
  if (!h || sim.n % 6 !== 0 || h.y < 24 || sim.cover === "zone") return;
  const on = sim.ents[h.man];
  const hr = rimDist(h.x, h.y);
  if (!on || (rimDist(on.x, on.y) < hr - 0.5 && on.stun < 12)) return;
  let up: Ent | null = null;
  for (const d of sim.side(1)) if (d !== on && d.stun <= 0 && rimDist(d.x, d.y) < hr - 2 && (!up || rimDist(d.x, d.y) > rimDist(up.x, up.y))) up = d;
  if (!up) return;
  const his = sim.ents[up.man];
  if (his) [his.man, on.man] = [on.i, his.i];
  [h.man, up.man] = [up.i, h.i];
}
