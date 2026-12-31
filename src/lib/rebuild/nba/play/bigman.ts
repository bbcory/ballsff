/**
 * Career, arcade: what a man without the ball has of his own (Cory, Dec 29: "as a big man it's hard to do anything").
 * His screen stays on while the stick moves him, stops the man it is set on, and ends in a roll or a pop; a call for the ball
 * always gets an answer; and near the basket a man with his defender behind him has him sealed off.
 * Nothing of this is in the Park, online or ranked: `bigOn` is the only way in.
 */
import { CT, rimDist } from "./court";
import { fineOf } from "./career";
import { holdsPost } from "./takeovers/defense";
import type { Ent, HoopSim } from "./sim";

export const BIG = {
  /** Steps a screen stays on if nobody uses it. */
  screenFor: 360,
  /** How close to the man on the ball's defender he stands for it to be set, and how slow. */
  near: 3.4,
  slow: 2.5,
  /** Steps the defender who runs into it is held, before strength. */
  hit: 14,
  /** Steps after a call before he is told why the ball did not come. */
  answer: 45,
  /** Steps the roll or the pop is shown as one. */
  after: 70,
  /** Feet from the rim a seal can be had. */
  seal: 12,
  /** Boxing out: how near his man has to be, and the height a rebound is taken at (the ring shows where the ball gets down to it). */
  box: 3.4,
  catchAt: 8.5,
  /** Rebounds here are decided more by rating than by dice (the ordinary arcade game: 0.45, 60 and 40). */
  rate: 0.9,
  dice: 35,
  inside: 6,
  /** Hands up: how near the rim he can hold his ground, how near his attacker, what it takes off a shot over him, and how much less he gives way. */
  wallRim: 15,
  wallNear: 7.5,
  wallSlow: 7,
  /** The person's big standing where he belongs on a rebound: how near the rim that is, and what it is worth. */
  homeIn: 14,
  home: 8,
  /** BOX OUT: how far from his man it still takes, and how much less of a man he may be. */
  glutCost: 40,
  glutBoxed: 130,
  boxFrom: 18,
  boxEases: 0.85,
  boxCrash: 4,
  boxOwn: 14,
  boxWeak: 12,
  /** How often a computer big stays down with his hands up where he could have jumped. */
  wallKeeps: 0.45,
  wall: 0.12,
  hold: 0.3,
  /** Post up: how near the rim and his man it can start, how long a computer big works at it (steps), and what a shot out of it gains. */
  postRim: 15.5,
  postNear: 4,
  /** The person's own post up: any man this near will do, and he is turned round on to his back. */
  postAny: 5.5,
  postFor: 70,
  postGain: 0.04,
  /** Steps a spin or a drop step out of the post turns him over (the drawing goes by this). */
  turn: 24,
} as const;

/** Why a call went unanswered: somebody on him, no safe way through, or the man with the ball had his own idea. */
export const WHY = { covered: 0, tight: 1, kept: 2 } as const;
export type Why = (typeof WHY)[keyof typeof WHY];

// (The Park runs on the career rules too: it keeps its own game.)
export const bigOn = (sim: HoopSim): boolean => !!sim.career && !!sim.arc && !sim.park;

const gap = (a: Ent, b: Ent) => Math.hypot(a.x - b.x, a.y - b.y);
/** The man he is up against: the one he guards, or whoever is guarding him now (a switch changes who that is). */
const opposite = (sim: HoopSim, e: Ent): Ent | undefined => (e.side === 1 ? sim.ents[e.man] : sim.side(1).find((d) => d.man === e.i));

/** How hard a man is to move: his strength, what he weighs against an ordinary big man (230), and the badge for it. */
export function mass(sim: HoopSim, e: Ent): number {
  const wt = e.pl.wt ?? 195 + (e.pl.ht - 75) * 6.5;
  return fineOf(e.pl).str + (wt - 230) * 0.1 + sim.bx(e.pl, "immovable");
}

/** He has a defender between him and nothing: the man guarding him is farther from the ball than he is, and he stands his ground. */
export function sealed(sim: HoopSim, me: Ent): boolean {
  if (!bigOn(sim)) return false;
  const h = sim.handler();
  const d = opposite(sim, me);
  if (!h || !d || h === me || h.side !== me.side) return false;
  // (A much stronger man is not held there: he gets round him.)
  return mass(sim, d) - mass(sim, me) < 15 && rimDist(me.x, me.y) <= BIG.seal && gap(me, d) < 3.6 && Math.hypot(me.vx, me.vy) < BIG.slow && gap(h, d) > gap(h, me) + 1;
}

/** The ball that is loose came off a miss, not off a block. */
function missed(sim: HoopSim): boolean {
  for (let i = sim.events.length - 1; i >= 0; i--) if (sim.events[i]!.k === "miss" || sim.events[i]!.k === "block") return sim.events[i]!.k === "miss";
  return false;
}
/**
 * Play Now and franchise by hand against the computer (new look; never ranked or online): the same mark, without BOX OUT, so one sees where to
 * stand. Only off a miss, so from the rim on; not off a block.
 */
const handMark = (sim: HoopSim): boolean => sim.game && !sim.career && !sim.park && !!sim.arc?.rules.aim && missed(sim);

/** Where a ball off the rim comes down to rebounding height, and in how many seconds. Null while there is nothing to read (the shot is still up). */
export function landing(sim: HoopSim): [number, number, number] | null {
  const b = sim.ball;
  if (!(bigOn(sim) || handMark(sim)) || !sim.reb || b.state !== "loose") return null;
  const up = b.vz * b.vz + 64.4 * (b.z - BIG.catchAt);
  const t = up > 0 ? Math.max(0, (b.vz + Math.sqrt(up)) / 32.2) : 0;
  return [Math.max(1, Math.min(CT.w - 1, b.x + b.vx * t)), Math.max(1, Math.min(CT.len - 1, b.y + b.vy * t)), t];
}

/**
 * Whom the person's player boxes out: the man of the other side to deal with from where he is, the nearer him and the basket
 * the better, a tall one first. His own man is often out on the arc, and boxing him out there would win nothing.
 */
function prey(sim: HoopSim, me: Ent): Ent | undefined {
  let best: Ent | undefined;
  let low = 1e9;
  for (const o of sim.ents) {
    if (o.side === me.side || o.down || o.act === "shoot") continue;
    const score = gap(me, o) + rimDist(o.x, o.y) * 0.5 - (o.pl.ht - 78) * 0.5;
    if (score < low) [best, low] = [o, score];
  }
  return best;
}

/**
 * BOX OUT, one try a shot, and a chance rather than a switch: even men in time, about 6 in 10; clearly stronger, up to 8;
 * clearly weaker, about 3; half of that when the ball is nearly down or the man is far off. Won, his man is held off the
 * ball; it is still whoever's gets there. He is told at once, and why when it doesn't take.
 */
export function boxPress(sim: HoopSim) {
  const again = sim.myBox;
  sim.myBox = bigOn(sim) && sim.loose();
  const me = sim.me();
  if (again || !sim.myBox || !me) return;
  // (His own man if he is anywhere near: a guard boxes a guard. Else the nearest, one by the basket first.)
  const own = opposite(sim, me);
  const near = (o: Ent) => gap(me, o) + rimDist(o.x, o.y) * 0.8;
  const m = own && !own.down && gap(me, own) <= BIG.boxOwn ? own : sim.ents.filter((o) => o.side !== me.side && !o.down).sort((a, b) => near(a) - near(b))[0];
  if (!m) return;
  const at = landing(sim);
  const glass = (me.side === 1 ? me.pl.a.drb - m.pl.a.orb : me.pl.a.orb - m.pl.a.drb) * 0.5;
  const edge = mass(sim, me) - mass(sim, m) + glass;
  const late = !!at && at[2] < 0.3;
  const far = gap(me, m) > BIG.boxFrom;
  const won = sim.rng.next() < Math.max(0.3, Math.min(0.8, 0.6 + edge * 0.015)) * (late || far ? 0.5 : 1);
  sim.boxHold = won ? m.i : -1;
  sim.events.push({ k: "box", n: sim.n, e: me.i, how: won ? "got" : late ? "late" : far ? "far" : edge < -8 ? "strong" : "slipped" });
}

/** He is the man the person has boxed out: this ball is not his. */
export const heldOff = (sim: HoopSim, e: Ent): boolean => e.i === sim.boxHold && sim.me()?.side === 1;

/** The man he has: he goes to the inside of him by himself and stays there, and the man stays on his back. */
function holding(sim: HoopSim, me: Ent, sx: number, sy: number) {
  const m = sim.ents[sim.boxHold];
  if (!m) return;
  const out = Math.hypot(sx - m.x, sy - m.y) || 1;
  // (Inside him, and there he stays: beating his man is what it does.)
  const [tx, ty] = [m.x + ((sx - m.x) / out) * Math.min(2, out), m.y + ((sy - m.y) / out) * Math.min(2, out)];
  const far = Math.hypot(tx - me.x, ty - me.y);
  // (A thumb that walks him off has let the man go.)
  if (sim.steering(me.side)) {
    if (gap(me, m) > BIG.box + 3) sim.boxHold = -1;
  } else if (far > 0.1 && me.jump === 0 && me.stun <= 0 && rimDist(m.x, m.y) <= BIG.homeIn) {
    const step = Math.min(far, 0.3);
    me.x += ((tx - me.x) / far) * step;
    me.y += ((ty - me.y) / far) * step;
  }
  if (sim.boxHold < 0 || gap(me, m) > BIG.box) return;
  const edge = 2 + Math.max(0, mass(sim, me) - mass(sim, m)) * 0.2;
  // (On offense it is a smaller thing: his man is the one between him and the basket, so he is not put behind him.)
  if (me.side === 0) return void (me.box = BIG.boxCrash);
  me.box = edge;
  m.box = -edge;
  stand(me, "boxout", m);
  stand(m, "boxed", me);
  m.x = me.x + ((me.x - sx) / (Math.hypot(me.x - sx, me.y - sy) || 1)) * 1.9;
  m.y = me.y + ((me.y - sy) / (Math.hypot(me.x - sx, me.y - sy) || 1)) * 1.9;
}

/**
 * A shot is up: a man between his man and the ball has him on his back. The man behind is eased away, and it counts on the
 * rebound both ways. The person's player does it wherever he gets inside (better for having pressed BOX OUT), the computer's
 * two tallest defenders do it too.
 */
function boxing(sim: HoopSim, me: Ent) {
  for (const e of sim.ents) e.box = 0;
  sim.boxOn = -1;
  if (!sim.loose()) {
    sim.myBox = false;
    sim.boxHold = -1;
    return;
  }
  // (Whom he is going for shows from the press.)
  if (sim.myBox) sim.boxOn = sim.boxHold >= 0 ? sim.boxHold : (prey(sim, me)?.i ?? -1);
  const [sx, sy] = landing(sim) ?? [CT.rimX, CT.rimY];
  const bigs = [...sim.side(1)].sort((a, b) => b.pl.ht - a.pl.ht).slice(0, 2);
  if (sim.boxHold >= 0) holding(sim, me, sx, sy);
  for (const e of [me, ...bigs.filter((b) => b !== me)]) {
    if (e === me && sim.boxHold >= 0) continue;
    const m = e === me ? prey(sim, me) : opposite(sim, e);
    if (!m || e.box || m.box || e.act === "shoot" || m.act === "shoot" || e.stun > 0 || e.jump > 0 || m.jump > 0 || e.down || m.down) continue;
    const out = Math.hypot(m.x - sx, m.y - sy);
    if (gap(e, m) > BIG.box || Math.hypot(e.x - sx, e.y - sy) + 0.3 > out) continue;
    const str = mass(sim, e) - mass(sim, m);
    // (And who reads the glass better: his rating for the end of the floor he is at, against the other man's.)
    const glass = (e.side === 1 ? e.pl.a.drb - m.pl.a.orb : e.pl.a.orb - m.pl.a.drb) * 0.25;
    // (Worth more to the person than to the computer, and most when he asked for it.)
    const edge = Math.max(2, Math.min(34, (e === me ? 14 : 4) + str * 0.5 + glass));
    e.box = edge;
    m.box = -edge;
    stand(e, "boxout", m);
    stand(m, "boxed", e);
    // Eased off: a step every second or so, more for the stronger man.
    const push = (Math.max(0.6, Math.min(3, 1.5 + str * 0.06)) / 60) / (out || 1);
    m.x = Math.max(0.5, Math.min(CT.w - 0.5, m.x + (m.x - sx) * push));
    m.y = Math.max(0.5, Math.min(CT.len - 0.5, m.y + (m.y - sy) * push));
  }
}

/**
 * While a shot is up: the computer's two tallest defenders get to the inside of their men, and so does the person's player
 * when he has pressed BOX OUT and leaves the stick alone. Off the rim, whoever can get to the ball goes and gets it.
 */
export function boxSpot(sim: HoopSim) {
  if (!bigOn(sim)) return;
  const me = sim.me();
  const at = landing(sim);
  const [sx, sy] = at ?? [CT.rimX, CT.rimY];
  // (His own player is one of them when he is that tall: hands off, he does what a big man does.)
  const bigs = [...sim.side(1)].sort((a, b) => b.pl.ht - a.pl.ht).slice(0, 2);
  if (me && sim.myBox && !bigs.includes(me)) bigs.push(me);
  for (const e of bigs) {
    const m = e === me ? prey(sim, me) : opposite(sim, e);
    if (!m || (e !== me && rimDist(m.x, m.y) > 17) || (at && Math.hypot(e.x - at[0], e.y - at[1]) < 11)) continue;
    const len = Math.hypot(sx - m.x, sy - m.y) || 1;
    const step = Math.min(2, len);
    e.tx = m.x + ((sx - m.x) / len) * step;
    e.ty = m.y + ((sy - m.y) / len) * step;
  }
}

/**
 * Hands up: a big defender standing his ground between a man and the basket, close in. He bothers the shot without leaving
 * his feet (so nothing to be faked into the air by, and no foul) and is much harder to move. The person's player and the
 * computer's two tallest alike: stand still there and he does it.
 */
function walls(sim: HoopSim, me: Ent) {
  if (sim.phase !== "live" || sim.loose()) return;
  const bigs = [...sim.side(1)].sort((a, b) => b.pl.ht - a.pl.ht).slice(0, 2);
  if (me.side === 1 && !bigs.includes(me)) bigs.push(me);
  for (const d of bigs) {
    const out = rimDist(d.x, d.y);
    const holding = (d.wallUntil ?? 0) > sim.n;
    if (out > BIG.wallRim || d.jump > 0 || d.stun > 0 || d.down || (!holding && Math.hypot(d.vx, d.vy) >= BIG.wallSlow)) continue;
    const by = sim.side(0).find((o) => gap(o, d) < BIG.wallNear && rimDist(o.x, o.y) > out + 0.5 && (o.i === sim.ball.holder || o.i === d.man));
    if (by) stand(d, "wall", by);
  }
}

/**
 * A shot is going up close in: some of the time a computer's big man between it and the basket does not leave his feet but
 * holds his ground with his hands up (walls). Nothing to fake into the air, no foul. Never the person's own player.
 */
export function holdsUp(sim: HoopSim, d: Ent, e: Ent): boolean {
  if (!bigOn(sim) || d.pl.ht < 80 || d === sim.me() || rimDist(d.x, d.y) > BIG.wallRim) return false;
  if (Math.hypot(d.x - e.x, d.y - e.y) >= BIG.wallNear || rimDist(e.x, e.y) <= rimDist(d.x, d.y) + 0.5 || sim.rng.next() >= BIG.wallKeeps) return false;
  d.wallUntil = sim.n + 45;
  d.react = 0;
  return true;
}

/** What a shot by `e` from close in loses to hands up in front of him. Taller and better defenders take more. */
export function walled(sim: HoopSim, e: Ent): number {
  if (!bigOn(sim) || rimDist(e.x, e.y) > BIG.wallRim + 1) return 0;
  let most = 0;
  for (const d of sim.ents) {
    if (d.side === e.side || d.stance !== "wall" || gap(d, e) > 5.5) continue;
    most = Math.max(most, BIG.wall * Math.max(0.5, Math.min(1.5, 1 + (d.pl.ht - e.pl.ht) * 0.06 + (d.pl.a.pdf - 70) * 0.01)));
  }
  return most;
}

/** The man behind him: close, and between him and the basket. */
function leanOn(sim: HoopSim, e: Ent): Ent | undefined {
  const out = rimDist(e.x, e.y);
  if (out > BIG.postRim || out < 3) return undefined;
  return sim.ents.find((d) => d.side !== e.side && !d.down && d.stun <= 0 && gap(d, e) <= BIG.postNear && rimDist(d.x, d.y) < out - 0.5);
}

/** Whom a post up is on: the man behind him, or for the person's own player any man on him, who then gets behind. */
function postMan(sim: HoopSim, e: Ent): Ent | undefined {
  const behind = leanOn(sim, e);
  const out = rimDist(e.x, e.y);
  if (behind || e !== sim.me() || out > BIG.postRim || out < 3) return behind;
  return sim.ents.find((d) => d.side !== e.side && !d.down && d.stun <= 0 && gap(d, e) <= BIG.postAny);
}

/** He has the ball where a post up can be had (the button shows). */
export function canPost(sim: HoopSim, e: Ent): boolean {
  return bigOn(sim) && sim.phase === "live" && sim.ball.state === "held" && sim.ball.holder === e.i && e.side === 0 && e.act === "idle" && !!postMan(sim, e);
}

/**
 * Backing a man down: the stick toward the basket (the computer's big just does it) takes them both in, faster the stronger
 * he is than the man behind him. Ends with the ball gone, the shot up, or nobody left to lean on.
 */
function posting(sim: HoopSim, me: Ent) {
  const b = sim.ball;
  // A computer big who has just caught it close in with a man behind him may go to work. (Only just: so that a basket
  // out of it is still the passer's assist, which the game gives inside 150 steps of the catch.)
  if (!sim.post && b.state === "held" && sim.phase === "live") {
    const h = sim.ents[b.holder]!;
    if (h.caught >= 2 && h.caught <= 60 && h.pl.ht >= 80 && !(h.side === 0 && sim.human[0] && sim.ctrl[0] === h.i) && canPost(sim, h) && sim.rng.next() < 0.5) sim.post = { e: h.i, since: sim.n };
  }
  const p = sim.post;
  if (!p) return;
  const h = sim.ents[p.e]!;
  if (b.state !== "held" || b.holder !== h.i || sim.phase !== "live") {
    sim.post = null;
    return;
  }
  if (h.act !== "idle") return;
  const d = postMan(sim, h);
  if (!d || h.mv > 0) {
    sim.post = null;
    return;
  }
  stand(h, "back", d);
  stand(d, "backed", h);
  const out = rimDist(h.x, h.y) || 1;
  // Both face away from the basket, the man behind as well.
  h.dir = d.dir = Math.atan2(h.y - CT.rimY, h.x - CT.rimX);
  const [ux, uy] = [(CT.rimX - h.x) / out, (CT.rimY - h.y) / out];
  const mine = h === me && sim.human[0] && sim.ctrl[0] === h.i;
  // A man beside him or in front is turned round on to his back as he squares up to it.
  if (rimDist(d.x, d.y) > out - 0.5 || gap(d, h) > BIG.postNear) {
    const [bx, by] = [h.x + ux * 1.9 - d.x, h.y + uy * 1.9 - d.y];
    const far = Math.hypot(bx, by) || 1;
    d.x += (bx / far) * Math.min(far, 0.25);
    d.y += (by / far) * Math.min(far, 0.25);
  }
  const leaning = mine ? sim.steering(0) && sim.sx[0] * ux + sim.sy[0] * uy > 0.3 * Math.hypot(sim.sx[0], sim.sy[0]) : true;
  if (leaning && out > 3.5) {
    // (Feet a second. The weaker man gets nowhere, and much the weaker is pushed off his spot.)
    const step = Math.min(holdsPost(sim, h, d) ? 0 : 4.5, Math.max(-0.8, 1.6 + (mass(sim, h) - mass(sim, d)) * 0.11)) / 60;
    for (const m of [h, d]) {
      m.x += ux * step;
      m.y += uy * step;
    }
  }
  // A shoulder into him, at the start and every so often: the stronger man moves him, anybody else bounces off.
  if (leaning && (sim.n - p.since) % 48 === 12) {
    const moved = mass(sim, h) - mass(sim, d) >= 5 && !holdsPost(sim, h, d);
    if (moved && out > 4) for (const m of [h, d]) (m.x += ux * 0.5), (m.y += uy * 0.5);
    sim.events.push({ k: "bump", n: sim.n, e: h.i, on: d.i, moved });
  }
  // The person's player, being backed down, stays on his man by himself; only a thumb pulling away takes him off.
  // (The computer's defence used to back him away from it, and there was nobody to lean on.)
  const guard = sim.me();
  if (d === guard && d.side === 1 && sim.human[1] && !(sim.steering(1) && sim.sx[1] * (d.x - h.x) + sim.sy[1] * (d.y - h.y) > 0.5 * Math.hypot(d.x - h.x, d.y - h.y) * Math.hypot(sim.sx[1], sim.sy[1]))) {
    d.x = h.x + ux * 1.9;
    d.y = h.y + uy * 1.9;
    d.vx = d.vy = 0;
  }
  if (!mine && (sim.n - p.since > BIG.postFor || out < 5)) {
    sim.gather(h, true);
    sim.post = null;
  }
}

/** The shot out of a post up: a hook over the shoulder, or a fade with the thumb pulling away from the basket. */
export function postShot(sim: HoopSim, e: Ent): "hook" | "fade" | undefined {
  if (sim.post?.e !== e.i) return undefined;
  const out = rimDist(e.x, e.y) || 1;
  const away = sim.human[0] && sim.ctrl[0] === e.i && sim.steering(0) && sim.sx[0] * (e.x - CT.rimX) + sim.sy[0] * (e.y - CT.rimY) > 0.4 * out * Math.hypot(sim.sx[0], sim.sy[0]);
  return away ? "fade" : "hook";
}

/** The rating a shot out of the post is made with: mid-range for a fade from 8 feet out, close shot for everything nearer. */
const touch = (e: Ent, st: string | undefined): number => (st === "fade" && rimDist(e.x, e.y) >= 8 ? e.pl.a.mid : fineOf(e.pl).cls);

/** The same for the size of the gold: timing is timing, and his ratings say how much room he has. */
export const postRating = (e: Ent, st: string): number => touch(e, st) * 0.7 + fineOf(e.pl).pst * 0.3;

/**
 * What working for it adds to (or takes from) the shot: his touch and his post game against the defender's inside defense,
 * and who is the stronger. Also the finish straight out of a spin or a drop step.
 */
export function postGain(sim: HoopSim, e: Ent, st: string | undefined): number {
  const moved = e.post === "spin" || e.post === "dropstep";
  if (!bigOn(sim) || (st !== "hook" && st !== "fade" && !moved)) return 0;
  const d = sim.ents.find((o) => o.side !== e.side && o.stance === "backed") ?? opposite(sim, e);
  if (!d) return 0;
  const gain = BIG.postGain + (touch(e, st) - 75) * (st === "fade" && rimDist(e.x, e.y) >= 8 ? 0.002 : 0.004) + (fineOf(e.pl).pst - 75) * 0.001 - (d.pl.a.idf - 75) * 0.002 + (mass(sim, e) - mass(sim, d)) * 0.0012;
  return Math.max(-0.14, Math.min(0.2, gain));
}

/** A spin or a drop step out of the post: how long it leaves the man behind him standing. Post skill against inside defense. */
export function postLoose(sim: HoopSim, e: Ent) {
  const d = postMan(sim, e);
  if (!d) return;
  const held = Math.round(Math.max(0, Math.min(30, 8 + (fineOf(e.pl).pst - d.pl.a.idf) * 0.6)));
  d.stun = Math.max(d.stun, held);
}

/**
 * How easily a reach takes the ball off him, against anybody else's 1. A big man shields it with his body: a move with a
 * poor handle cost him the ball nearly every time (2.6 a game), and better post feet now keep more of them.
 */
export function grip(sim: HoopSim, h: Ent): number {
  if (!bigOn(sim) || h.pl.ht < 80) return 1;
  return Math.max(0.2, Math.min(0.6, 0.45 - (fineOf(h.pl).pst - 60) * 0.008));
}

/**
 * The person's own player running after the ball, on a night when he already has plenty: the others get theirs (a man
 * standing where he belongs is never braked). From the ninth board he has to be
 * nearer the ball for it to be his, down to about half as near (a chaser was getting 23 a game, and 35 in the biggest).
 * 0 = as anybody, up to 0.55 off his reach.
 */
export function glutted(sim: HoopSim, e: Ent): number {
  if (!bigOn(sim) || e.pl.id !== sim.career!.id || e.team !== sim.career!.team) return 0;
  // (A man standing where he belongs is braked later and more gently than one running after it or boxing for it.)
  if (!sim.steering(e.side)) return Math.max(0, Math.min(0.75, ((sim.career!.boards ?? 0) + e.st.orb + e.st.drb - 8) * 0.15)) * (sim.boxHold >= 0 && e.side === 1 ? BIG.boxEases : 1);
  const slowed = Math.max(0, Math.min(0.65, ((sim.career!.boards ?? 0) + e.st.orb + e.st.drb - 6) * 0.1));
  // (A box out won pays: with his man behind him it is eased, never made harsher by having pressed.)
  return sim.boxHold >= 0 && e.side === 1 ? slowed * BIG.boxEases : slowed;
}

/** A big man of the person's who is where he belongs, not running after it: the ball that comes down there is more his. */
export function atHome(sim: HoopSim, e: Ent): number {
  if (!bigOn(sim) || e.pl.ht < 80 || e.pl.id !== sim.career!.id || e.team !== sim.career!.team) return 0;
  return !sim.steering(e.side) && rimDist(e.x, e.y) <= BIG.homeIn ? BIG.home : 0;
}

/** Once a step, after everybody has moved. */
export function bigStep(sim: HoopSim) {
  if (!bigOn(sim)) return;
  const me = sim.me();
  if (!me) return;
  const h = sim.handler();
  const s = sim.myScreen;
  let stance: Ent["stance"] = "";
  let on = -1;
  const was = sim.ents.map((e) => e.stance ?? "");
  for (const e of sim.ents) {
    stand(e, "");
    if (e.post && (sim.n - (e.postAt ?? 0) > 45 && e.act !== "shoot")) e.post = "";
  }
  boxing(sim, me);

  if (s) {
    const hd = h ? sim.ents[h.man] : undefined;
    if (!h || !hd || h === me || h.side !== me.side || sim.phase !== "live" || sim.n - s.since > BIG.screenFor) sim.myScreen = null;
    else {
      const d = gap(me, hd);
      const still = Math.hypot(me.vx, me.vy) < BIG.slow;
      if (s.set < 0 && d <= BIG.near && still) {
        s.set = sim.n;
        sim.events.push({ k: "screen", n: sim.n, e: me.i, how: "set" });
      } else if (s.set >= 0 && d > BIG.near + 1.1 && !s.hit) s.set = -1;
      if (s.set >= 0) {
        stance = "screen";
        on = h.i;
        // The man it is set on runs into it: the stronger the screener, the longer he is held.
        if (!s.hit && d < 2.7 && Math.hypot(hd.vx, hd.vy) > 3 && hd.stun <= 0) {
          hd.stun = Math.round(BIG.hit + Math.max(0, Math.min(16, (fineOf(me.pl).str - fineOf(hd.pl).str) * 0.4 + 6)));
          s.hit = true;
          sim.events.push({ k: "screen", n: sim.n, e: me.i, how: "hit" });
        }
        // The man with the ball has gone by: roll to the basket, or step out if the stick says away from it.
        const past = (s.hit && gap(h, me) > 4.5) || (gap(h, me) < 5 && (h.x - me.x) * h.vx + (h.y - me.y) * h.vy > 4 && sim.n - s.set > 12);
        if (past) {
          const len = rimDist(me.x, me.y) || 1;
          // (Which way the thumb leans, however lightly.)
          const toRim = (sim.sx[0] * (CT.rimX - me.x) + sim.sy[0] * (CT.rimY - me.y)) / (len * (Math.hypot(sim.sx[0], sim.sy[0]) || 1));
          const pop = sim.steering(0) && toRim < -0.3;
          sim.myScreen = null;
          // (He wants it now; nothing is said about it if it does not come.)
          sim.asked.ball = sim.n;
          sim.owed = -999;
          sim.bigAfter = { kind: pop ? "pop" : "roll", until: sim.n + BIG.after };
          sim.events.push({ k: "screen", n: sim.n, e: me.i, how: pop ? "pop" : "roll" });
          if (pop) {
            me.tx = CT.rimX + (me.x < CT.rimX ? -1 : 1) * 17;
            me.ty = CT.rimY + 17;
          } else if (me.cut === 0) sim.startCut(me);
        }
      }
    }
  }

  const after = sim.bigAfter;
  if (after) {
    if (sim.n > after.until || !h || h === me || h.side !== me.side) sim.bigAfter = null;
    else (stance = after.kind), (on = h.i);
  }
  if (!stance && sim.n - sim.asked.ball < 150 && sealed(sim, me)) (stance = "seal"), (on = opposite(sim, me)?.i ?? -1);
  if (stance) stand(me, stance, sim.ents[on]);
  walls(sim, me);
  posting(sim, me);
  for (const e of sim.ents) if (e.stance !== was[e.i]) e.stanceAt = sim.n;
  answer(sim, me, h);
}

/** How he stands, and against or for whom. */
function stand(e: Ent, stance: NonNullable<Ent["stance"]>, other?: Ent) {
  e.stance = stance;
  e.stanceOn = other?.i ?? -1;
}

/** Every call for the ball is answered: it comes, or a moment later he is told why not. */
function answer(sim: HoopSim, me: Ent, h: Ent | null | undefined) {
  if (sim.owed < 0) return;
  // It came (or is on its way): nothing to explain.
  if (sim.ball.to === me.i && sim.ball.state === "pass") sim.owed = -999;
  if (sim.n - sim.owed < BIG.answer || sim.owed < 0) return;
  sim.owed = -999;
  if (!h || h === me || h.side !== me.side) return;
  const why: Why = sim.openness(me) <= -0.15 ? WHY.covered : sim.passRisk(h, me).p > 0.24 + sim.cred * 0.0012 ? WHY.tight : WHY.kept;
  sim.events.push({ k: "answer", n: sim.n, e: me.i, why });
}
