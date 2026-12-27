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
 *    new `n`. A thumb does NOT change it in the air. On his feet it does only if it points
 *    clearly away from the ball and from the way he goes, and not in the last LEAP.hands seconds: then he turns off, and it is settled anew, mostly as `short`.
 *  - After a bobble the ball is a new ball: a new contact follows for whoever can get it.
 *
 * THE DRAWING ASKS FOR NOTHING. As a contact is settled the rules bring the MAN himself (so shadow, camera and the other man agree with the picture) to where hands can be on it
 * (brought.ts), and the contact says where he ends up: `body` and `at3` are after it. At most BRING yards in all and PULLS yards a second, spread over the time that is left, for
 * both men of a pair. The picture takes the move that fits that place (`spot` says which kind in a jump), and arms and trunk do what is left.
 */

import { GRABS, TIMED } from "./feel";
import { BODY, LEAP, lifted, reach, snapOf, stepAir, type Air, type Man } from "./air";
import { canOver, type Spot, SPOTS, together, wanted } from "./brought";

/** Seconds before the ball is at a man on his feet when it is settled; and how far he is brought at most, yards. */
export const AHEAD = 0.35;
export const BRING = 0.6;
/** Taken over him: he is this high (yards) at the touch, and it is at most this far from his hands (shares of his height). */
const OVER_HIM = { up: 0.3, near: 0.08 };
/** In B and C less of it, or nothing (feel.ts). */
const most0 = (w: Air) => (w.feel && w.feel !== "A" ? GRABS[w.feel].push : BRING);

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
  /** He at `t`, before any `bring`: his feet on the map, how high they are off the grass, which way he FACES (in a dive: as at the press), which way he GOES, how fast. */
  readonly body: { readonly x: number; readonly y: number; readonly up: number; readonly dir: number; readonly way: number; readonly speed: number };
  readonly stance: Stance;
  /** World seconds of the press he is in (null: on his feet). */
  readonly press: number | null;
  readonly way: Way;
  readonly height: Height;
  readonly side: Side;
  /** The same as numbers, in shares of his height, from his feet as he faces: ahead of him, to his right, up from his soles. */
  readonly at3: { readonly ahead: number; readonly right: number; readonly high: number };
  readonly hands: Hands;
  /** In a jump of his own: over his head, a little behind it, or in front of his forehead. The rules say which, he is brought there. */
  readonly spot: Spot;
  readonly ends: Ends;
  /** B and C, `short` only: his jump came too early or too late, or he never got there. Null: not said. */
  readonly why?: "early" | "late" | "far" | null;
  /** Yards his hands are short of it (0 when they are on it). */
  readonly gap: number;
  /** He met it at the very top of his jump, or at the best moment: a clean, sure one. */
  readonly clean: boolean;
  /**
   * The man of the other side who is nearest to it with him, at `t`: how far his feet are (yards), where that is as this man faces (in his heights, and in a word), whether his
   * hands are at the ball too, whether he is off the grass and how high (yards), when he pressed (null: on his feet), and how it ends for HIM (null: he isn't in it).
   */
  readonly foe: { readonly id: string; readonly far: number; readonly ahead: number; readonly right: number; readonly side: "left" | "right" | "front" | "behind"; readonly hands: boolean; readonly up: boolean; readonly feet: number; readonly press: number | null; readonly ends: Ends | null } | null;
  /** From his feet at `t` to the nearest line or fence: yards, and on which side of him. */
  readonly room: { readonly yards: number; readonly side: "left" | "right" | "front" | "behind" };
  /** Whose doing it is when it is bobbled or robbed. */
  readonly by: string | null;
  /** What comes after, and it is kept: he runs on, lands on his feet, lands and stumbles, goes down (after a dive always). World seconds he is back on the grass (null: he never leaves it). */
  readonly after: "run" | "feet" | "stumble" | "down";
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

const copy = (w: Air, how: "peek" | "replay"): Air => ({
  ...w,
  men: w.men.map((m) => ({ ...m, stick: m.steer ?? m.stick, leap: m.leap && { ...m.leap }, ground: m.ground && { ...m.ground }, bumped: m.bumped && { ...m.bumped }, slide: m.slide && { ...m.slide }, lift: how === "peek" ? null : m.lift, contact: null, wants: null })),
  ball: w.ball && { ...w.ball, aim: { ...w.ball.aim } },
  events: [],
  peek: how === "peek",
  replay: how === "replay",
  plan: how === "peek" ? null : w.plan && { ...w.plan },
  hold: how === "peek" ? null : w.hold,
});
const mark = (c: Air, trace: Map<string, Trace[]>, flying: Set<string>) => {
  const b = c.ball!;
  for (const m of c.men) {
    // (A jump only says what happens in it: what comes after his landing is settled when he is on his feet and his thumb counts again.)
    if (flying.has(m.id) && !m.leap) continue;
    const gap = reach({ ...m, spent: 0 }, b, c.t), v = Math.hypot(m.vx, m.vy);
    trace.get(m.id)!.push({ t: c.t, gap: gap ?? 9, ball: { x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz }, body: { x: m.x, y: m.y, up: m.up, dir: m.dir, way: v > 0.5 ? Math.atan2(m.vx, m.vy) : m.dir, speed: v } });
  }
};
const traces = (w: Air) => new Map<string, Trace[]>(w.men.map((m) => [m.id, []]));
/** Two men up for it: the one who gets it is this much higher (shares of a height), each of them moved by at most so much. */
const EDGE = 0.1;
const LIFT = 0.16;
/** Yards a second. */
const RISE = 2.4;

/**
 * Plays the next moment ahead and settles who gets the ball and how. Called by stepAir whenever something has changed that can change it.
 *
 * ONLINE. Two phones' arithmetic differs in the last digit, and this hangs on small margins. So the phone that runs the game sends its `w.plan` (five fields) after every new
 * one, and the other one hands it in: `settle(w, plan)` (null: nobody gets it). THAT is then carried out, whatever this phone would have said, also through a bump; only the
 * rest (contacts, lifts, landings) is worked out here. It holds until it has happened or somebody presses. A plan that comes after its moment is done in the next step.
 */
export function settle(w: Air, given?: Plan | null) {
  if (given !== undefined) w.given = given && { ...given };
  w.stale = false;
  w.plan = w.hold = null;
  if (!w.ball || w.held || w.dead) return;
  // First: who gets it, by the rules of the game.
  const until = w.t + (w.men.some((m) => m.leap) ? LOOK : AHEAD), c = copy(w, "peek"), first = traces(w), flying = new Set(w.men.filter((m) => m.leap).map((m) => m.id));
  let plan: Plan | null = null;
  while (c.t < until && !plan && !c.dead && !c.held && w.given === undefined) {
    const n = c.events.length;
    stepAir(c);
    mark(c, first, flying);
    for (const e of c.events.slice(n)) {
      const [, who, what, how] = /^hands:(.+):(snap|pick|bobble|off|swat)(?::(\d))?$/.exec(e) ?? [];
      if (who) plan = { t: c.t, who, what: what as Plan["what"], clean: how === "2", other: c.popped ?? null };
    }
  }
  const told0 = w.given && w.men.some((m) => m.id === w.given!.who) ? { ...w.given, t: Math.max(w.given.t, w.t + 1 / 60) } : null;
  if (told0) plan = told0;
  // (A ball from behind he doesn't snatch behind his ear: he lets it come over him and takes it in front, in a jump at the top of his reach, while nobody else can get at it.)
  if (!told0 && plan && (plan.what === "snap" || plan.what === "pick")) plan = inFront(w, plan);
  if (!told0 && plan && flying.has(plan.who) && plan.t > w.men.find((m) => m.id === plan!.who)!.leap!.at + w.men.find((m) => m.id === plan!.who)!.leap!.len) plan = null;
  w.plan = plan ??= w.given === undefined ? pulled(w, first) : null;
  // Two men up for it: he is the higher one, and they keep their distance around it.
  // (A lift from before fades out by his landing, unless he gets a new one.)
  const lands = (m: Man) => (m.leap ? m.leap.at + m.leap.len : w.t);
  for (const m of w.men) if (m.lift) m.lift = m.leap && lands(m) > w.t + 0.02 ? { at: w.t, was: lifted(m, w.t), by: 0, t: lands(m), until: lands(m) } : null;
  const at = (tr: Map<string, Trace[]>, id: string, t: number) => tr.get(id)!.find((q) => q.t >= t - 1e-6) ?? tr.get(id)![tr.get(id)!.length - 1] ?? null;
  if (plan) {
    const m = w.men.find((x) => x.id === plan!.who)!, a = at(first, m.id, plan.t);
    const o = w.men.filter((x) => x.side !== m.side && x.leap?.kind === "jump" && lands(x) > plan!.t + 0.04).map((x) => ({ x, b: at(first, x.id, plan!.t) })).filter(({ b }) => a && b && b.body.up > 0.05 && Math.hypot(b.body.x - a.body.x, b.body.y - a.body.y) < 2)[0];
    if (m.leap?.kind === "jump" && lands(m) > plan.t + 0.04 && a && o?.b && a.body.up > 0.05) {
      const need = Math.max(0, EDGE * m.tall - (a.body.up - o.b.body.up)), most = LIFT * m.tall, up = Math.min(most, need * 0.6), down = Math.min(most, need - up, o.b.body.up * 0.7);
      // (Never so fast that it would be seen as a jerk: decided late, the difference stays smaller.)
      const lift = (x: Man, by: number) => {
        const was = lifted(x, w.t), until = x.leap!.at + x.leap!.len, up = RISE * (plan!.t - w.t), back = RISE * (until - plan!.t);
        x.lift = { at: w.t, was, by: Math.max(-back, Math.min(back, Math.max(was - up, Math.min(was + up, by)))), t: plan!.t, until };
      };
      lift(m, Math.min(most, need - down)), lift(o.x, -down);
      w.hold = { a: m.id, b: o.x.id, from: plan.t - 0.1, until: plan.t + 0.1 };
    }
  }
  // B and C: taken over a man who was up for this ball himself, his hands at it as it was taken. That one comes down on his back (not a person's corner), and he lands clean whatever happened up there. (Known before the touch: the fall
  // begins in the air.)
  if (w.feel && w.feel !== "A") {
    const win = plan?.what === "snap" ? w.men.find((x) => x.id === plan!.who) : null;
    w.over = null;
    for (const m of w.men) {
      m.mossed = m.clean = null;
      if (!win || m.side === win.side || m.slaps || m.leap?.kind !== "jump" || lands(m) <= plan!.t) continue;
      const q = at(first, m.id, plan!.t);
      if (!q || Math.abs(q.t - plan!.t) > 0.02 || q.body.up < OVER_HIM.up || q.gap > OVER_HIM.near * m.tall) continue;
      w.over = m.id;
      if (win.leap?.kind === "jump") (m.mossed = m.leap.at), (win.clean = win.leap.at);
    }
  }
  // Then: how all of it looks when it is carried out, to the landing. That is what the pictures are told.
  const d = copy(w, "replay"), told = traces(w), how = new Map<string, string>();
  while (d.t < until + 0.7 && (d.t < (plan?.t ?? until) + 0.02 || d.men.some((m) => m.leap)) && !(d.dead && !d.men.some((m) => m.leap))) {
    const n = d.events.length, over = !!d.held || d.dead;
    stepAir(d);
    if (!over) mark(d, told, flying);
    for (const e of d.events.slice(n)) {
      const [, who, what] = /^land:(.+):(clean|stumble|fall)$/.exec(e) ?? [];
      if (who && !how.has(who)) how.set(who, what!);
    }
  }
  const near = (id: string) => told.get(id)!.reduce<Trace | null>((p, q) => (q.gap < 9 && (!p || q.gap < p.gap) ? q : p), null);
  const parts = w.men.map((m) => {
    const mine = plan?.who === m.id, both = plan?.other === m.id, n = near(m.id), taker = plan && !mine ? w.men.find((o) => o.id === plan!.who)! : null;
    // (Two at one ball have one moment.)
    const x = mine || both ? at(told, m.id, plan!.t) : n && plan && Math.abs(n.t - plan.t) < 0.15 ? at(told, m.id, plan.t) : n;
    // Nobody touches it, and he is on his feet, or it is nowhere near him: it isn't his. (Unless it was, and he has turned off.)
    if (!x || (!mine && !both && ((!m.leap && !m.had) || (n?.gap ?? 9) > 3.5))) return null;
    const gap = Math.min(x.gap, n?.gap ?? 9);
    const ends: Ends = mine ? (plan!.what === "snap" || plan!.what === "pick" ? "caught" : plan!.what === "swat" ? "knocked" : "bobbled") : both ? "bobbled" : taker && taker.side !== m.side && gap <= snapOf(m) + 0.15 ? "robbed" : "short";
    return { m, x, gap, ends, mine, taker };
  });
  w.men.forEach((m, i) => {
    const p = parts[i], old = m.contact;
    // (His part in it is over, but he is still up there from it: he keeps it to his landing, or the picture would forget in mid-air that he was robbed.)
    // (And whoever has just had his hand on it: what becomes of the ball next is another matter, unless he gets it after all.)
    const past = !!old && old.t <= w.t + 0.02 && (m.leap ? old.press === m.leap.at : old.press === null && w.t - old.t < 0.3);
    if (past && (!p || (old.ends !== "short" && (p.ends === "short" || p.ends === "robbed")))) {
      // (But if he is taken over after all, he goes down by it.)
      if (m.leap && m.mossed === m.leap.at && old.after !== "down") m.contact = { ...old, after: "down" };
      return void (m.steer = null);
    }
    if (!p) return void (m.contact = m.steer = null);
    const { x, ends, gap, mine, taker } = p, o = w.men.filter((q) => q.side !== m.side).map((q) => ({ q, b: at(told, q.id, x.t) })).filter((q) => q.b).sort((q, r) => Math.hypot(q.b!.body.x - x.body.x, q.b!.body.y - x.body.y) - Math.hypot(r.b!.body.x - x.body.x, r.b!.body.y - x.body.y))[0];
    let foe: Contact["foe"] = null;
    if (o?.b) {
      const [ahead, right] = seen(m, x, o.b.body.x, o.b.body.y), nq = near(o.q.id);
      foe = { id: o.q.id, far: Math.hypot(ahead, right) * m.tall, ahead, right, side: word(ahead, right), hands: !!nq && nq.gap <= snapOf(o.q) && Math.abs(nq.t - x.t) < 0.12, up: o.b.body.up > 0.05, feet: o.b.body.up, press: o.q.leap?.at ?? null, ends: parts[w.men.indexOf(o.q)]?.ends ?? null };
    }
    const by = ends === "robbed" ? taker!.id : ends === "bobbled" ? (mine ? (plan!.other ?? foe?.id ?? null) : plan!.who) : null;
    const land = how.get(m.id), after: Contact["after"] = !m.leap ? "run" : m.mossed === m.leap.at ? "down" : m.clean === m.leap.at ? "feet" : land === "fall" || m.leap.kind === "dive" ? "down" : land === "stumble" ? "stumble" : "feet";
    const now = describe(w, m, x, ends, gap, !!plan?.clean && mine, foe, by, after);
    // (The same as it was: the same number, so that the picture keeps its move.)
    m.contact = old && old.ends === now.ends && old.press === now.press && old.hands === now.hands && old.height === now.height && old.side === now.side && old.after === now.after && Math.abs(old.t - now.t) < 0.03 ? { ...now, n: old.n } : now;
    if (!m.leap) m.had = true;
    m.steer = ends === "short" && !m.leap ? null : [...m.stick];
  });
  // And both are brought to it: once for every decision, from what both of them were told.
  const fresh = w.men.filter((m) => m.contact && m.contact.n !== m.placed && m.contact.t > w.t), was = new Map(w.men.map((m) => [m.id, m.contact]));
  for (const m of fresh) {
    const c = was.get(m.id)!, f = c.foe ? (was.get(c.foe.id) ?? null) : null, pair = !!f && !!together(c, f, m.tall, BRING), spot = spotOf(m, c, pair, most0(w) >= BRING), [x, y] = bring(w, m, ...wanted(c, f, spot, m.tall, BRING, m.side === "d")), { body, ball } = c;
    const [ahead, right] = seen(m, { t: c.t, gap: 0, ball, body: { ...body, x: body.x + x, y: body.y + y } }, ball.x, ball.y);
    m.placed = c.n;
    m.contact = { ...c, spot, body: { ...body, x: body.x + x, y: body.y + y }, at3: { ahead, right, high: c.at3.high } };
  }
}
/** One jump in so many he takes it over his head, if he can at all; and always if he can't be brought so far that it is in front of him. Counted for each man, a part of the game like his place on the field; one jump keeps what it has. */
const OVERS = 3;
function spotOf(m: Man, c: Contact, pair: boolean, brought: boolean): Spot {
  if (c.stance !== "jump") return null;
  if (pair || m.side === "d") return "front";
  // (B and C bring him hardly or not at all: then it is where the ball comes that says it.)
  if (!brought) return canOver(c, m.tall, BRING) && c.at3.ahead < (SPOTS.over.ahead + SPOTS.front.ahead[0]) / 2 ? "over" : "front";
  if (m.jumps?.at !== c.press) m.jumps = { at: c.press, n: m.jumps?.n ?? 0, over: null };
  const j = m.jumps!;
  if (j.over === null && c.ends === "caught") (j.over = canOver(c, m.tall, BRING) && (j.n % OVERS === 0 || (SPOTS.front.ahead[0] - c.at3.ahead) * m.tall > BRING)), canOver(c, m.tall, BRING) && j.n++;
  return j.over && c.ends === "caught" ? "over" : "front";
}
/** How far ahead of him he likes to take it (shares of his height), and how much longer he waits for that at most. */
const FRONT = 0.24;
const WAITS = 0.16;
/** In a jump: how high over his soles, and how far ahead of him (shares of his height). */
const TOP = [1.1, 1.22] as const;
const OVER = [0, 0.25] as const;
function inFront(w: Air, plan: Plan): Plan {
  const c = { ...copy(w, "replay"), plan: null, hold: null }, id = plan.who;
  let best = plan, most = -9, off = 99;
  while (c.t < plan.t + WAITS && !c.dead) {
    stepAir(c);
    if (c.t < plan.t - 1e-6) continue;
    const m = c.men.find((x) => x.id === id)!, b = c.ball!, v = Math.hypot(m.vx, m.vy), flat = Math.hypot(b.vx, b.vy), gap = reach({ ...m, spent: 0 }, b, c.t);
    // Only on his feet or in a jump, running the way it flies; as long as his hands reach it well and nobody of the other side has his there.
    if (m.leap?.kind === "dive" || (!m.leap && v < 1.5) || (!m.leap && (b.vx * m.vx + b.vy * m.vy) / (v * flat || 1) < 0.5)) break;
    if (m.leap && c.t > m.leap.at + m.leap.len - 0.06) break;
    if (c.t > plan.t + 1e-6 && c.men.some((o) => o.side !== m.side && (reach(o, b, c.t) ?? 9) <= snapOf(o))) break;
    // (Out of reach for a step as it passes over his head: it comes back into them in front.)
    if (gap === null || gap > snapOf(m) * (m.leap ? 0.6 : 0)) continue;
    const ahead = ((b.x - m.x) * Math.sin(m.dir) + (b.y - m.y) * Math.cos(m.dir)) / m.tall;
    if (m.leap) {
      // In a jump at the top of his reach, arms up, as straight over him as may be: that is what a jump is for, and it is seen from behind him.
      const high = (b.z - m.up) / m.tall, miss = Math.max(0, TOP[0] - high) * 2 + Math.max(0, high - TOP[1]) + Math.max(0, OVER[0] - ahead) * 2.5 + Math.max(0, ahead - OVER[1]);
      if (miss < off - 1e-3) (off = miss), (best = { ...plan, t: c.t });
      if (miss <= 0) break;
      continue;
    }
    if (ahead > most) (most = ahead), (best = { ...plan, t: c.t });
    if (ahead >= FRONT) break;
  }
  return best;
}
/** A spot as he sees it: ahead of him and to his right, in his heights. */
const seen = (m: Man, x: Trace, px: number, py: number): [number, number] => {
  const [dx, dy, fx, fy] = [px - x.body.x, py - x.body.y, Math.sin(x.body.dir), Math.cos(x.body.dir)];
  return [(dx * fx + dy * fy) / m.tall, (dx * fy - dy * fx) / m.tall];
};
const word = (ahead: number, right: number) => (Math.abs(right) > Math.abs(ahead) ? (right > 0 ? "right" : "left") : ahead > 0 ? "front" : "behind");

/** Nobody would touch it, but it passes a man so near that a short step gets his hands there, and nobody else is at it: then he takes that step. */
function pulled(w: Air, trace: Map<string, Trace[]>): Plan | null {
  let best: { m: Man; x: Trace; far: number; dx: number; dy: number } | null = null;
  const cap = most0(w);
  if (cap <= 0) return null;
  for (const m of w.men) {
    // (Not the computer's man, and not a ball that is off somebody's hands already: that one he has to get by himself.)
    if (m.plain || w.ball!.loose || (m.bumped && m.bumped.hard > 0 && w.t - m.bumped.at < 0.3)) continue;
    for (const x of trace.get(m.id)!) {
      // (On his feet a small one, and not to a ball over his head: that one is what JUMP is for.)
      if (x.gap > cap + 0.2 || x.t > w.t + LOOK || (!m.leap && x.ball.z > BODY.chest.hi * m.tall)) continue;
      const time = x.t - w.t, dx = x.ball.x - x.body.x, dy = x.ball.y - x.body.y, flat = Math.hypot(dx, dy) || 1, most = Math.min(m.leap ? cap : Math.min(cap, STEP), time * PULLS, flat);
      const at = (far: number) => reach({ ...m, spent: 0, dir: x.body.dir }, x.ball, x.t, x.body.up, x.body.x + (dx / flat) * far, x.body.y + (dy / flat) * far);
      let far = 0.1;
      while (far < most && (at(far) ?? 9) > 0) far += 0.1;
      far = Math.min(far, most);
      if ((at(far) ?? 9) > snapOf(m) * (m.leap ? 1 : 0.5) || (best && far >= best.far)) continue;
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

/** He is to be so much farther at `t`. Gives back how much of it he gets. */
export function bring(w: Air, m: Man, dx: number, dy: number): [number, number] {
  const c = m.contact, time = c ? c.t - w.t : 0, far = Math.hypot(dx, dy);
  if (!c || time < 1 / 60 || far < 0.01) return [0, 0];
  // (No faster than PULLS in all: asked for at the last moment he gets less of it, never a jerk.)
  const had = m.slide && m.slide.until > w.t ? m.slide : { vx: 0, vy: 0 }, spare = Math.max(0, PULLS - Math.hypot(had.vx, had.vy)) * time;
  const k = Math.min(1, Math.max(0, most0(w) - m.brought) / far, spare / far);
  m.slide = { vx: had.vx + (dx * k) / time, vy: had.vy + (dy * k) / time, until: c.t };
  m.brought += far * k;
  return [dx * k, dy * k];
}

let count = 0;
/** He missed it: his jump was too early, too late, or he never got to where it came down. */
function whyShort(m: Man, x: Trace): NonNullable<Contact["why"]> {
  const l = m.leap, flat = Math.hypot(x.ball.x - x.body.x, x.ball.y - x.body.y);
  if (l?.kind !== "jump") return !l && flat < 1.2 && x.ball.z > BODY.chest.hi * m.tall ? "late" : "far";
  const off = x.t - l.at - LEAP.jump.peak;
  return Math.abs(off) <= TIMED.good ? "far" : off > 0 ? "early" : "late";
}
function describe(w: Air, m: Man, x: Trace, ends: Ends, gap: number, clean: boolean, foe: Contact["foe"], by: string | null, after: Contact["after"]): Contact {
  const { ball: b, body } = x, T = m.tall, dx = b.x - body.x, dy = b.y - body.y, [fx, fy] = [Math.sin(body.dir), Math.cos(body.dir)];
  const ahead = (dx * fx + dy * fy) / T, right = (dx * fy - dy * fx) / T, high = (b.z - body.up) / T, l = m.leap;
  const flat = Math.hypot(b.vx, b.vy) || 1, along = body.speed < 1.5 ? null : (b.vx * Math.sin(body.way) + b.vy * Math.cos(body.way)) / flat, dive = l?.kind === "dive", lean = dive ? (dx * Math.cos(l!.way) - dy * Math.sin(l!.way)) / T : right, reachy = Math.hypot(lean, dive ? 0 : Math.max(0, ahead));
  const lines: [number, number, number][] = [[body.x - w.left, w.left, body.y], [w.right - body.x, w.right, body.y], [body.y - w.near, body.x, w.near], [w.far - body.y, body.x, w.far]], edge = lines.sort((p, q) => p[0] - q[0])[0]!;
  return {
    n: ++count, who: m.id, at: w.t, t: x.t, ball: b, body,
    stance: l ? (l.kind === "jump" ? "jump" : l.from > 0 ? "stretch" : "dive") : body.speed < 1.5 ? "stand" : "run",
    press: l ? l.at : null,
    way: along === null ? "still" : along > 0.5 ? "away" : along < -0.5 ? "toward" : "across",
    height: high < 0.18 ? "ankles" : high < 0.38 ? "knees" : high < 0.72 ? "chest" : high < 1.02 ? "head" : "high",
    side: ahead < -0.12 && Math.abs(right) < -ahead * 2 ? "behind" : right < -0.13 ? "left" : right > 0.13 ? "right" : "middle",
    at3: { ahead, right, high },
    hands: reachy > 0.33 && Math.abs(lean) > 0.15 ? (lean < 0 ? "left" : "right") : "both",
    spot: null,
    ends, why: w.feel && w.feel !== "A" && ends === "short" ? whyShort(m, x) : null, gap: ends === "short" ? gap : 0, clean, foe, by, after,
    room: { yards: Math.max(0, edge[0]), side: word(...seen(m, x, edge[1], edge[2])) },
    lands: l ? l.at + l.len : null,
  };
}
