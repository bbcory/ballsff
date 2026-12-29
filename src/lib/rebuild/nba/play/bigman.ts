/**
 * Career, arcade: what a man without the ball has of his own (Cory, Dec 29: "as a big man it's hard to do anything").
 * His screen stays on while the stick moves him, stops the man it is set on, and ends in a roll or a pop; a call for the ball
 * always gets an answer; and near the basket a man with his defender behind him has him sealed off.
 * Nothing of this is in the Park, online or ranked: `bigOn` is the only way in.
 */
import { CT, rimDist } from "./court";
import { fineOf } from "./career";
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
  wallRim: 13,
  wallNear: 6,
  wall: 0.12,
  hold: 0.3,
  /** Post up: how near the rim and his man it can start, how long a computer big works at it (steps), and what a shot out of it gains. */
  postRim: 14,
  postNear: 4,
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

/** He has a defender between him and nothing: the man guarding him is farther from the ball than he is, and he stands his ground. */
export function sealed(sim: HoopSim, me: Ent): boolean {
  if (!bigOn(sim)) return false;
  const h = sim.handler();
  const d = opposite(sim, me);
  if (!h || !d || h === me || h.side !== me.side) return false;
  return rimDist(me.x, me.y) <= BIG.seal && gap(me, d) < 3.6 && Math.hypot(me.vx, me.vy) < BIG.slow && gap(h, d) > gap(h, me) + 1;
}

/** Where a ball off the rim comes down to rebounding height, and in how many seconds. Null while there is nothing to read (the shot is still up). */
export function landing(sim: HoopSim): [number, number, number] | null {
  const b = sim.ball;
  if (!bigOn(sim) || !sim.reb || b.state !== "loose") return null;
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
 * A shot is up: a man between his man and the ball has him on his back. The man behind is eased away, and it counts on the
 * rebound both ways. The person's player does it wherever he gets inside (better for having pressed BOX OUT), the computer's
 * two tallest defenders do it too.
 */
function boxing(sim: HoopSim, me: Ent) {
  for (const e of sim.ents) e.box = 0;
  sim.boxOn = -1;
  if (!sim.loose()) {
    if (sim.myBox && !sim.boxSaid) sim.events.push({ k: "box", n: sim.n, e: me.i, how: "lost" });
    sim.myBox = false;
    return;
  }
  // (Whom he is going for shows from the press, got inside him or not.)
  if (sim.myBox) sim.boxOn = prey(sim, me)?.i ?? -1;
  const [sx, sy] = landing(sim) ?? [CT.rimX, CT.rimY];
  const bigs = [...sim.side(1)].sort((a, b) => b.pl.ht - a.pl.ht).slice(0, 2);
  for (const e of [me, ...bigs.filter((b) => b !== me)]) {
    const m = e === me ? prey(sim, me) : opposite(sim, e);
    if (!m || e.box || m.box || e.act === "shoot" || m.act === "shoot" || e.stun > 0 || e.jump > 0 || m.jump > 0 || e.down || m.down) continue;
    const out = Math.hypot(m.x - sx, m.y - sy);
    if (gap(e, m) > BIG.box || Math.hypot(e.x - sx, e.y - sy) + 0.3 > out) continue;
    const str = fineOf(e.pl).str - fineOf(m.pl).str;
    // (Worth more to the person than to the computer, and most when he asked for it.)
    const edge = Math.max(2, Math.min(30, (e === me ? 14 : 4) + str * 0.5)) + (e === me && sim.myBox ? 10 : 0);
    e.box = edge;
    m.box = -edge;
    stand(e, "boxout", m);
    stand(m, "boxed", e);
    // Eased off: a step every second or so, more for the stronger man.
    const push = (Math.max(0.6, Math.min(3, 1.5 + str * 0.06)) / 60) / (out || 1);
    m.x = Math.max(0.5, Math.min(CT.w - 0.5, m.x + (m.x - sx) * push));
    m.y = Math.max(0.5, Math.min(CT.len - 0.5, m.y + (m.y - sy) * push));
  }
  if (sim.myBox && !sim.boxSaid && me.box! > 0) {
    sim.boxSaid = true;
    sim.events.push({ k: "box", n: sim.n, e: me.i, how: "got" });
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
    if (out > BIG.wallRim || d.jump > 0 || d.stun > 0 || d.down || Math.hypot(d.vx, d.vy) >= BIG.slow) continue;
    const by = sim.side(0).find((o) => gap(o, d) < BIG.wallNear && rimDist(o.x, o.y) > out + 0.5 && (o.i === sim.ball.holder || o.i === d.man));
    if (by) stand(d, "wall", by);
  }
}

/** What a shot by `e` from close in loses to hands up in front of him. Taller and better defenders take more. */
export function walled(sim: HoopSim, e: Ent): number {
  if (!bigOn(sim) || rimDist(e.x, e.y) > BIG.wallRim + 1) return 0;
  let most = 0;
  for (const d of sim.ents) {
    if (d.side === e.side || d.stance !== "wall" || gap(d, e) > 4) continue;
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

/** He has the ball where a post up can be had (the button shows). */
export function canPost(sim: HoopSim, e: Ent): boolean {
  return bigOn(sim) && sim.phase === "live" && sim.ball.state === "held" && sim.ball.holder === e.i && e.side === 0 && e.act === "idle" && !!leanOn(sim, e);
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
  const d = leanOn(sim, h);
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
  const leaning = mine ? sim.steering(0) && sim.sx[0] * ux + sim.sy[0] * uy > 0.3 * Math.hypot(sim.sx[0], sim.sy[0]) : true;
  if (leaning && out > 3.5) {
    const step = Math.max(0.4, Math.min(4, 1.8 + (fineOf(h.pl).str - fineOf(d.pl).str) * 0.09)) / 60;
    for (const m of [h, d]) {
      m.x += ux * step;
      m.y += uy * step;
    }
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

/** What working for it adds to the shot: more for the stronger man. */
export function postGain(sim: HoopSim, e: Ent, st: string | undefined): number {
  if (!bigOn(sim) || (st !== "hook" && st !== "fade")) return 0;
  const d = sim.ents.find((o) => o.side !== e.side && o.stance === "backed");
  return d ? Math.max(0, Math.min(0.1, BIG.postGain + (fineOf(e.pl).str - fineOf(d.pl).str) * 0.0015)) : 0;
}

/**
 * How easily a reach takes the ball off him, against anybody else's 1. A big man shields it with his body: a move with a
 * poor handle cost him the ball nearly every time (2.6 a game), and better post feet now keep more of them.
 */
export function grip(sim: HoopSim, h: Ent): number {
  if (!bigOn(sim) || h.pl.ht < 80) return 1;
  return Math.max(0.2, Math.min(0.6, 0.45 - (fineOf(h.pl).pst - 60) * 0.008));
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
