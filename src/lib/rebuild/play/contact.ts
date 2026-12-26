/**
 * THE CONTACT (BB Players/CATCH.md): one decision, made early and kept. Rules only, no drawing.
 *
 * As soon as it can be known, the rules play the next moment ahead, write down what happens when the ball gets to a man, and then that IS what happens. The drawing picks
 * its move FOR it and brings the hands there. There is no other way for a ball to be caught, tipped or missed.
 *
 * WHEN IT IS THERE
 *  - In a jump or a dive: from the step of the press, if the ball comes near him in it at all.
 *  - On his feet: AHEAD seconds before the ball is at him.
 *  - `man.contact` is his own part in it. Two men at one ball both have one, with the same `t` or nearly, and each names the other in `foe`. Null: no ball is coming to him.
 *
 * WHAT CAN CHANGE IT, AND NOTHING ELSE
 *  - Somebody in it presses (JUMP, DIVE, DIVE in a jump), or a man is bumped, or another pair of hands touches the ball first. Then it is settled anew: a new object with a
 *    new `n`. A moved thumb does NOT change it: in the air he can't steer from then on, and on his feet his legs take him to `body`.
 *  - After a bobble the ball is a new ball: a new contact follows for whoever can get it.
 *
 * WHAT THE DRAWING MAY ASK: `bring(world, man, dx, dy)`: move the MAN himself (so shadow, camera and the other man agree with the picture) so that his feet are this much
 * farther at `t`. At most BRING yards in all, spread over the time that is left. Never more, never after `t`.
 */

import { BODY, reach, snapOf, stepAir, type Air, type Man } from "./air";

/** Seconds before the ball is at a man on his feet when it is settled; and how far the drawing may have him moved, yards. */
export const AHEAD = 0.35;
export const BRING = 0.6;

/** How he gets to it. `stretch`: DIVE pressed in the middle of a jump. */
export type Stance = "stand" | "run" | "jump" | "dive" | "stretch";
/** Where on him the ball is at `t`, from the soles up. The number is in `at3.high`: ankles < 0.18, knees < 0.38, chest < 0.72, head < 1.02, high above that. */
export type Height = "ankles" | "knees" | "chest" | "head" | "high";
/** As HE sees it. `behind`: past his shoulder, he has to turn or reach back for it. */
export type Side = "left" | "middle" | "right" | "behind";
/** What he is doing, seen from the ball: standing, running away from where it comes from (over the shoulder), toward it, or across its path. */
export type Way = "still" | "away" | "toward" | "across";
export type Hands = "both" | "left" | "right";
/**
 * How it ends FOR HIM.
 *  caught    his: palms on it at `t`, in them from then on (a defender's catch too: then `side` "d", that is a pick)
 *  bobbled   his hands are on it at `t` and somebody (`by`) is the reason that it hops: it is alive again
 *  knocked   this man knocks it away (his hand is on it at `t`)
 *  robbed    it was coming to him, and `by` takes it or knocks it away first, in front of his hands: his arms close on nothing
 *  short     nobody else in it: he doesn't get there. `gap` says by how much. The picture has to SHOW that: hands clearly not at the ball
 */
export type Ends = "caught" | "bobbled" | "knocked" | "robbed" | "short";

export interface Contact {
  /** Counts up through the whole world: a new number is a new decision (choose the move again), the same number is the same one (keep it). */
  readonly n: number;
  readonly who: string;
  /** World seconds: when it was settled, and when the ball is at his hands (short: when it is nearest to them). */
  readonly at: number;
  readonly t: number;
  /** The ball at `t`: where, and how fast it comes (yards, yards a second; z is height). */
  readonly ball: { readonly x: number; readonly y: number; readonly z: number; readonly vx: number; readonly vy: number; readonly vz: number };
  /** He at `t`, before any `bring`: his feet on the map, how high they are off the grass, which way he faces, how fast he is. */
  readonly body: { readonly x: number; readonly y: number; readonly up: number; readonly dir: number; readonly speed: number };
  readonly stance: Stance;
  /** World seconds of the press he is in (null: on his feet). */
  readonly press: number | null;
  readonly way: Way;
  readonly height: Height;
  readonly side: Side;
  /** The same as numbers, in shares of his height, from his feet as he faces: ahead of him, to his right, up from his soles. */
  readonly at3: { readonly ahead: number; readonly right: number; readonly high: number };
  readonly hands: Hands;
  readonly ends: Ends;
  /** Yards his hands are short of it (0 when they are on it). */
  readonly gap: number;
  /** He met it at the very top of his jump, or at the best moment: a clean, sure one. */
  readonly clean: boolean;
  /** The man of the other side who is in it with him: who, how far his body is (yards), whether his hands are at the ball too, whether he is off the grass. */
  readonly foe: { readonly id: string; readonly far: number; readonly hands: boolean; readonly up: boolean } | null;
  /** Whose doing it is when it is bobbled or robbed. */
  readonly by: string | null;
  /** What comes after: he runs on, he lands on his feet, he goes down (after a dive always). World seconds he is back on the grass (null: he never leaves it). */
  readonly after: "run" | "feet" | "down";
  readonly lands: number | null;
}

// ---------------------------------------------------------------- how it is settled

/** What the rules will do with the ball, and when: made by looking ahead, then done exactly so (air.ts `carry`). */
export interface Plan {
  t: number;
  who: string;
  what: "snap" | "pick" | "bobble" | "off" | "swat";
  clean: boolean;
  other: string | null;
}
/** A free ball this near his hands is his: the rules bring him the rest of the way, no faster than this (yards a second). */
const PULLS = 4;
const STEP = 0.25;
const LOOK = 1.3;
interface Trace {
  t: number;
  gap: number;
  ball: Contact["ball"];
  body: Contact["body"];
}

const copy = (w: Air): Air => ({
  ...w,
  men: w.men.map((m) => ({ ...m, stick: m.steer ?? m.stick, leap: m.leap && { ...m.leap }, ground: m.ground && { ...m.ground }, bumped: m.bumped && { ...m.bumped }, slide: m.slide && { ...m.slide }, wants: null })),
  ball: w.ball && { ...w.ball, aim: { ...w.ball.aim } },
  events: [],
  peek: true,
  plan: null,
});

/** Plays the next moment ahead and settles who gets the ball and how. Called by stepAir whenever something has changed that can change it. */
export function settle(w: Air) {
  const b0 = w.ball;
  w.stale = false;
  w.plan = null;
  if (!b0 || w.held || w.dead) return;
  const air = w.men.some((m) => m.leap);
  const c = copy(w), trace = new Map<string, Trace[]>(w.men.map((m) => [m.id, []]));
  let plan: Plan | null = null;
  for (const end = w.t + (air ? LOOK : AHEAD); c.t < end && !plan && !c.dead && !c.held; ) {
    const n = c.events.length;
    stepAir(c);
    for (const m of c.men) {
      const gap = reach({ ...m, spent: 0 }, c.ball!, c.t);
      if (gap !== null) trace.get(m.id)!.push({ t: c.t, gap, ball: { x: c.ball!.x, y: c.ball!.y, z: c.ball!.z, vx: c.ball!.vx, vy: c.ball!.vy, vz: c.ball!.vz }, body: { x: m.x, y: m.y, up: m.up, dir: m.dir, speed: Math.hypot(m.vx, m.vy) } });
    }
    for (const e of c.events.slice(n)) {
      const [, who, what, how] = /^hands:(.+):(snap|pick|bobble|off|swat)(?::(\d))?$/.exec(e) ?? [];
      if (who) plan = { t: c.t, who, what: what as Plan["what"], clean: how === "2", other: c.popped ?? null };
    }
  }
  // What came of it is what the touch itself did to the ball: the numbers of the step before are the ones he meets it with.
  const near = (id: string) => trace.get(id)!.reduce<Trace | null>((p, q) => (!p || q.gap < p.gap ? q : p), null);
  if (!plan) plan = pulled(w, trace);
  // On his feet he is only told when it is near; in the air from the press on.
  w.plan = plan;
  const old = w.men.map((m) => m.contact);
  for (const m of w.men) {
    const own = trace.get(m.id)!, mine = plan?.who === m.id, both = plan?.other === m.id;
    const x = mine || both ? (own.find((q) => q.t >= plan!.t - 1e-6) ?? own[own.length - 1] ?? null) : near(m.id);
    // Nobody touches it, and he is on his feet, or it is nowhere near him: it isn't his.
    if (!x || (!mine && !both && (!m.leap || x.gap > 3.5))) {
      m.contact = m.steer = null;
      continue;
    }
    const foe = [...w.men].filter((o) => o.side !== m.side).map((o) => ({ o, at: trace.get(o.id)!.find((q) => q.t >= x.t - 1e-6), n: near(o.id) })).sort((p, q) => Math.hypot(p.o.x - m.x, p.o.y - m.y) - Math.hypot(q.o.x - m.x, q.o.y - m.y))[0];
    const taker = plan && plan.who !== m.id ? w.men.find((o) => o.id === plan!.who)! : null, snaps = snapOf(m);
    const ends: Ends = mine ? (plan!.what === "snap" || plan!.what === "pick" ? "caught" : plan!.what === "swat" ? "knocked" : "bobbled") : both ? "bobbled" : taker && taker.side !== m.side && x.gap <= snaps + 0.15 ? "robbed" : "short";
    m.contact = describe(w, m, x, ends, Math.max(0, x.gap), !!plan?.clean && mine, foe && { id: foe.o.id, far: foe.at ? Math.hypot(foe.at.body.x - x.body.x, foe.at.body.y - x.body.y) : Math.hypot(foe.o.x - x.body.x, foe.o.y - x.body.y), hands: !!foe.n && foe.n.gap <= snapOf(foe.o) && Math.abs(foe.n.t - x.t) < 0.12, up: !!foe.at && foe.at.body.up > 0.05 }, taker && ends === "robbed" ? taker.id : ends === "bobbled" ? (mine ? (plan!.other ?? foe?.o.id ?? null) : plan!.who) : null);
    m.steer = [...m.stick];
  }
  // (The same as it was: the same number, so that the picture keeps its move.)
  w.men.forEach((m, i) => {
    const [a, b] = [old[i], m.contact];
    if (a && b && a.ends === b.ends && a.press === b.press && a.hands === b.hands && a.height === b.height && a.side === b.side && Math.abs(a.t - b.t) < 0.03) m.contact = { ...b, n: a.n };
  });
}

/** Nobody would touch it, but it passes a man so near that a short step gets his hands there, and nobody else is at it: then he takes that step. */
function pulled(w: Air, trace: Map<string, Trace[]>): Plan | null {
  let best: { m: Man; x: Trace; far: number; dx: number; dy: number } | null = null;
  for (const m of w.men) {
    // (Not the computer's man, and not a ball that is off somebody's hands already: that one he has to get by himself.)
    if (m.plain || w.ball!.loose || (m.bumped && m.bumped.hard > 0 && w.t - m.bumped.at < 0.3)) continue;
    for (const x of trace.get(m.id)!) {
      // (On his feet a small one, and not to a ball over his head: that one is what JUMP is for.)
      if (x.gap > BRING + 0.2 || (!m.leap && x.ball.z > BODY.chest.hi * m.tall)) continue;
      const time = x.t - w.t, dx = x.ball.x - x.body.x, dy = x.ball.y - x.body.y, flat = Math.hypot(dx, dy) || 1, most = Math.min(m.leap ? BRING : STEP, time * PULLS, flat);
      const at = (far: number) => reach({ ...m, spent: 0, dir: x.body.dir }, x.ball, x.t, x.body.up, x.body.x + (dx / flat) * far, x.body.y + (dy / flat) * far);
      let far = 0.1;
      while (far < most && (at(far) ?? 9) > 0) far += 0.1;
      far = Math.min(far, most);
      if ((at(far) ?? 9) > snapOf(m) * 0.5 || (best && far >= best.far)) continue;
      if (w.men.some((o) => o.side !== m.side && trace.get(o.id)!.some((q) => Math.abs(q.t - x.t) < 0.12 && q.gap <= snapOf(o)))) continue;
      best = { m, x, far, dx: dx / flat, dy: dy / flat };
    }
  }
  if (!best) return null;
  slide(w, best.m, best.dx * best.far, best.dy * best.far, best.x.t);
  return { t: best.x.t, who: best.m.id, what: best.m.side === "o" ? "snap" : "pick", clean: false, other: null };
}
const slide = (w: Air, m: Man, dx: number, dy: number, t: number) => {
  const time = Math.max(1 / 60, t - w.t);
  m.slide = { vx: dx / time, vy: dy / time, until: t };
  m.brought = Math.hypot(dx, dy);
};

/** The drawing asks for him to be so much farther at `t`. Gives back how much of it he gets. */
export function bring(w: Air, m: Man, dx: number, dy: number): [number, number] {
  const c = m.contact, time = c ? c.t - w.t : 0, far = Math.hypot(dx, dy);
  if (!c || time < 1 / 60 || far < 0.01) return [0, 0];
  const k = Math.min(1, Math.max(0, BRING - m.brought) / far), had = m.slide && m.slide.until > w.t ? m.slide : { vx: 0, vy: 0 };
  m.slide = { vx: had.vx + (dx * k) / time, vy: had.vy + (dy * k) / time, until: c.t };
  m.brought += far * k;
  return [dx * k, dy * k];
}

let count = 0;
function describe(w: Air, m: Man, x: Trace, ends: Ends, gap: number, clean: boolean, foe: Contact["foe"] | undefined, by: string | null): Contact {
  const { ball: b, body } = x, T = m.tall, dx = b.x - body.x, dy = b.y - body.y, [fx, fy] = [Math.sin(body.dir), Math.cos(body.dir)];
  const ahead = (dx * fx + dy * fy) / T, right = (dx * fy - dy * fx) / T, high = (b.z - body.up) / T, l = m.leap;
  const flat = Math.hypot(b.vx, b.vy) || 1, along = body.speed < 1.5 ? null : (b.vx * fx + b.vy * fy) / flat, reachy = Math.hypot(right, l?.kind === "dive" ? 0 : Math.max(0, ahead));
  return {
    n: ++count, who: m.id, at: w.t, t: x.t, ball: b, body,
    stance: l ? (l.kind === "jump" ? "jump" : l.from > 0 ? "stretch" : "dive") : body.speed < 1.5 ? "stand" : "run",
    press: l ? l.at : null,
    way: along === null ? "still" : along > 0.5 ? "away" : along < -0.5 ? "toward" : "across",
    height: high < 0.18 ? "ankles" : high < 0.38 ? "knees" : high < 0.72 ? "chest" : high < 1.02 ? "head" : "high",
    side: ahead < -0.12 && Math.abs(right) < -ahead * 2 ? "behind" : right < -0.13 ? "left" : right > 0.13 ? "right" : "middle",
    at3: { ahead, right, high },
    hands: reachy > 0.33 && Math.abs(right) > 0.15 ? (right < 0 ? "left" : "right") : "both",
    ends, gap: ends === "short" ? gap : 0, clean, foe: foe ?? null, by,
    after: l ? (l.kind === "dive" || m.bumped?.hard === 2 ? "down" : "feet") : "run",
    lands: l ? l.at + l.len : null,
  };
}
