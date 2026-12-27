/**
 * Free football as it is seen (rules: rebuild/play/air.ts): one man of it. He is told what the rules say, step by step, and has his body do that: which jump, how high he
 * is, his hands to the ball wherever it is, in to his chest when it is his, how he comes down. It decides nothing. Draw the ball where `ball()` says while it does.
 */
import { type Air, ballIn, BODY, feetAt, type Man, reach } from "@/lib/rebuild/play/air";
import type { Contact } from "@/lib/rebuild/play/contact";
import { FIELD_W } from "@/lib/rebuild/play/design";
import { highFor, HighShow } from "./air-highs";
import { DiveShow, diveFor, handsOf, stretches } from "./air-dives";
import { PairMan } from "./air-pair";
import { type Chosen, chooseCatch, goesOn, tightCatch } from "./catch-choice";
import { HIGHS } from "./highs";
import { atHand, broughtIn, from, type Hands, helps, IN, IN_LOW, letGo, type Man3, shortOf, sideOf, SNAP, SOON, type ToBall, type V3 } from "./in-the-air";
import { beside, follow, type Rival, type Struck } from "./up-together";

/** What it needs of a man in the picture (Rig). */
export interface Shown {
  up: number;
  toBall: ToBall | null;
  heading: number;
  readonly tall: number;
  readonly doing: string;
  /** Where the ball is when he has it tucked away (scene). */
  readonly hand: { x: number; y: number; z: number };
  show(id: string, o: { flip?: boolean; in?: number; out?: number; far?: number; speed?: number; from?: number; hold?: boolean; /** Only from the waist up: his legs go on with what they do. */ top?: boolean; secs?: number; ground?: { x: number; y: number; face: number } | null }): boolean;
  /** Where in a held move he is (0 to 1). */
  seek?(u: number): void;
  /** Which foot is down: 1 the left, 2 the right, 3 both, 0 none. */
  footing?(): number;
  /** Which arm he has it in from now on (0 left, 1 right). */
  tuck?(s: 0 | 1): void;
  /** Out of whatever he is doing, on his way again. */
  quit(out?: number): void;
  /** His legs are his own from here on, his arms go on with what he does. */
  waist?(): void;
  /** What he is doing, put at this frame of it; true = its end (air-pair.ts). */
  frame(f: number): boolean;
  /** A catch made whole (football-moves.ts): it is held to the ball's own clock, `grab.t` = seconds since it is in his hands (before: less than 0). */
  grab: { kind: string; t: number } | null;
  readonly taking: { id: string } | null;
  take(id: string, look: string, flip: boolean, bob: boolean): void;
  /** Shoulders (left, right) and chest, as they were drawn last. */
  joints(): { shoulders: [V3, V3]; chest: V3 };
  /** Where a ball is that he has in his hands (or in that one), as they are drawn now; `aim` = which of them is nearer to it counts when they are far apart. */
  inPalms?(one: 0 | 1 | null, aim: V3): V3;
  /** Where the ball is in his hands or on its way from them to his arm. */
  ballAt?(): V3;
}
const HALF = FIELD_W / 2;
const scene = (x: number, y: number, z: number): V3 => [x - HALF, z, -y];
const turned = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** All jumps are drawn on one clock: this many seconds from the press to their end. */
const DRAWN = 35 / 30, DOWN = 0.75;
/** Out of its way a ball goes no quicker than this (yards a second), and to a hand that only knocks it away no farther than this (yards). */
const ASIDE_AT = 13, KNOCKED = 0.5;
/** So long after he has it his eyes are still on it (seconds). */
const WATCHES = 0.5;
/** Back to his place (yards a second). */
const HOME = 4;
/** What his arm is short of a ball he is drawn nearer to it: so fast (yards a second), and no farther from his place than this (yards). */
const GOES = 7, FARTHEST = 1.1;
/** So far apart two are drawn who are laid out side by side (yards, middle to middle). */
const APART = 1.3;
/** And one laid out from one on his feet. */
const PAST = 1.15;
/** From his chest to where he carries it. */
const AWAY = 0.2;

/** When and where he has it, or comes nearest to it, by the rules' own reach: how long until then, where the ball is (field), and is it his? Null: nowhere near. */
export function coming(m: Man, w: Air, ahead = 0.5): { left: number; at: { x: number; y: number; z: number }; his: boolean } | null {
  const b = w.ball;
  if (!b || w.held || w.dead || m.down > 0) return null;
  // (The rules' word for how far past his fingertips it still snaps in; on his feet he has only what comes to his chest.)
  const most = m.leap ? m.tall * (BODY.snap[0] + (BODY.snap[1] - BODY.snap[0]) * m.hands) : 0, me = { ...m, spent: 0 };
  let best: { left: number; at: { x: number; y: number; z: number }; gap: number } | null = null;
  for (let t = 0; t <= ahead; t += 1 / 60) {
    if (m.leap && w.t + t - m.leap.at > m.leap.len) break;
    // (Hands that have just had their try are not on it again yet: it is leaving them.)
    if (t < m.spent) continue;
    const at = ballIn(b, t), gap = reach(me, at, w.t + t, m.leap ? feetAt(m.leap, w.t + t - m.leap.at) : 0, m.x + m.vx * t, m.y + m.vy * t);
    if (gap === null) continue;
    if (gap <= most) return { left: t, at, his: true };
    if (!best || gap < best.gap) best = { left: t, at, gap };
  }
  return best && best.gap < 0.3 * m.tall ? { left: best.left, at: best.at, his: false } : null;
}
/** The last bit of its way the ball goes to his hands and not a hand's breadth past them: from this long before. Seen, it is one flight. */
const BENDS = 0.15;
/** A flick back to the thrower takes this long (air-practice.ts FLICK, and it is thrown again). */
const THROWN = 0.3;
/** His hands come up this long before a ball he has to leave his feet for. */
const EARLY = 0.42;

/** Which jump: by how fast he was going when he pressed, and that way against the way he faces (+ = to his right). Two of a kind take turns. */
export function jumpFor(speed: number, off: number, nth: number, /** Where the ball will be, as he faces (heights). */ at: { ahead: number; right: number } | null = null, was = ""): { id: string; flip: boolean } {
  if (speed < 1.8) {
    const up = nth % 2 ? "auUp2" : "auUp";
    // (Never the one he has just made.)
    return { id: up === was ? (up === "auUp" ? "auUp2" : "auUp") : up, flip: (nth >> 1) % 2 === 1 };
  }
  const a = Math.abs(off);
  if (a > 2.2) return { id: "auBack", flip: nth % 2 === 1 };
  // (Drawn to his left.)
  if (a > 0.75) return { id: "auSide", flip: off > 0 };
  // Straight on: turned to one that comes from behind him, over to one beside him; the rest take turns. Never the same twice running.
  // (He is brought a good way to it: only one that is still behind him then needs the turn.)
  const any = ["auRun2", "auRun", "auHang"], turn = [0, 1, 2].map((i) => any[(nth + i) % 3]!);
  const behind = !!at && at.ahead < -0.04, beside = !!at && Math.abs(at.right) > 0.2;
  // (A ball to one side has two drawings, one behind him two: they take turns, so that neither is the only thing ever seen.)
  const two = (a: string, b: string) => (nth % 2 ? [b, a] : [a, b]);
  const id = [...(behind ? two("auTurn", "auBack") : []), ...(beside ? two("auLean", "auSide") : []), ...turn].find((x) => x !== was)!;
  return { id, flip: at && Math.abs(at.right) > 0.05 && /Turn|Lean|Side|Back/.test(id) ? at.right > 0 : (nth >> 1) % 2 === 1 };
}

export class AirMan {
  private was: Hands | null = null;
  /** The last he reached for, and when. */
  private went: { h: Hands; t: number } | null = null;
  /** It is his: where it was as it snapped in (from his chest), when, with which hand, over his shoulders or not. `hand` = where his hands really had it. */
  private met: { at: V3; hand: V3 | null; t: number; one: 0 | 1 | null; high: boolean; /** The side he carries it on (+ = right): it comes down along there. */ side: number } | null = null;
  private struck: { h: Struck; t: number } | null = null;
  private jump: { id: string; flip: boolean } | null = null;
  private shown: V3 | null = null;
  private upWas = 0;
  /** The jump he is in. */
  private left: Man["leap"] = null;
  private world: Air | null = null;
  private wasUp = false;
  private had: string | null = null;
  private spent = 0;
  private into = 0.2;
  private word = 0;
  private tripped = 0;
  private leapt = "";
  /** The last ball, flicked back to the thrower: out of which hand, from where (scene), how long ago. */
  flick: { s: 0 | 1; from: V3; t: number } | null = null;
  /** The catch he makes for the contact he is in: which decision it is for, and whether he has begun. */
  private plan: { n: number; c: Chosen | null; on: boolean } | null = null;
  /** A defender's moves, and two men up for one ball: those drawings have him first. */
  private pair = new PairMan();
  /** His last few catches, newest first. */
  private last: string[] = [];
  /** `nth` = how many times he has gone up before: which of two jumps comes next. */
  constructor(readonly id: string, private nth = 0) {}

  /** Once a picture, after the rules have gone on and before he is drawn. `other` = the man who is up there with him, if there is one. `bring` = has the rules move him
   *  this much farther until the ball is there (contact.ts). */
  step(r: Shown, m: Man, w: Air, dt = 1 / 60, other: Rival | null = null, bring?: (dx: number, dy: number) => void, foe: Man | null = null) {
    // (Another ball, another world: nothing of the last one.)
    if (w !== this.world) (this.world = w), (this.upWas = m.up), (this.was = this.went = this.met = this.struck = this.jump = this.left = this.plan = null), (this.dive = this.flick = this.high = null), (this.less = [0, 0]), (this.beside = [0, 0]), (this.gap = this.late = null), (this.has = 0), (this.wasUp = false), (this.had = null), (this.spent = 0), this.pair.clear();
    const rising = (m.up - this.upWas) / Math.max(dt, 1e-3);
    r.up = this.upWas = m.up;
    // (Seen in him, not heard: a press between two steps has no word that gets this far.)
    if (m.leap && m.leap !== this.left) {
      // (Off his feet: the catch he was going to make on them is none any more. Left standing, nobody brought the ball in.)
      if ((w.feel ?? "A") !== "A" && this.plan) (this.plan = null), (r.grab = null);
      this.leaves(r, m, m.leap.kind);
    }
    this.left = m.leap;
    this.pair.avoid = this.caught.slice(0, 2);
    this.pair.falls = (w.feel ?? "A") !== "A";
    const paired = this.pair.step(r, m, foe, w.t, bring);
    // What has become of him, seen in him and in the ball: no word can get lost on its way here. (A landing after a bump is another drawing's.)
    if (this.wasUp && !m.leap) this.lands(r, m, (w.feel ?? "A") !== "A" && w.held === this.id);
    // (Down and free to run: his legs are his own at once. Only one who stands there comes down as it is drawn, until his thumb wants something.)
    if (!m.leap && /^(au|hi)/.test(r.doing) && (Math.hypot(m.vx, m.vy) > 1.8 || Math.hypot(...m.stick) > 0.15)) r.quit(0.12);
    // (One of the pair's or the defender's that nobody plays any more: settled anew as he came down, it would hold him for good.)
    if (!paired && !m.leap && /^(tw|df|lnUnder)/.test(r.doing)) r.quit(0.14);
    // (Out of a stumble as soon as he has caught himself and his thumb wants to go on.)
    if (r.doing === "ldTrip" && !m.leap && (this.tripped += dt) > 0.2 && (Math.hypot(m.vx, m.vy) > 1.8 || Math.hypot(...m.stick) > 0.15 || this.tripped > 0.5)) r.quit(0.14);
    else if (r.doing !== "ldTrip") this.tripped = 0;
    if (w.held === this.id && this.had !== this.id && w.ball) {
      this.touches(r, w, "snap");
      this.caught.unshift(r.doing);
      this.caught.length = Math.min(this.caught.length, 3);
    }
    if (m.side === "d" && m.spent > this.spent + 0.2 && w.ball?.loose) this.touches(r, w, "swat");
    // (Seen in the ball: it was his, and now it is with the thrower.)
    if (this.flick && (this.flick.t += dt) > THROWN) this.flick = null;
    if (this.had === this.id && !w.held && !w.dead && w.ball && !w.ball.loose && Math.hypot(w.ball.x - m.x, w.ball.y - m.y) > 5) {
      const h = r.hand, j = r.joints(), me: Man3 = { shoulders: j.shoulders, v: [0, 0, 0], ahead: [Math.sin(r.heading), -Math.cos(r.heading)], H: r.tall }, from3: V3 = [h.x, h.y, h.z];
      this.flick = { s: from(me, from3).right > 0 ? 1 : 0, from: from3, t: 0 };
    }
    [this.wasUp, this.had, this.spent] = [!!m.leap, w.held, m.spent];
    if (w.held !== this.id) this.met = null;
    // Out of a bump and still up there: on with the jump where it is by now.
    if (!paired && this.jump && m.leap?.kind === "jump" && !r.doing && w.t - m.leap.at < m.leap.len * 0.9) r.show(this.jump.id, { flip: this.jump.flip, in: 0.1, out: 0.22, from: ((w.t - m.leap.at) * (DOWN / m.leap.len)) / DRAWN, speed: DOWN / m.leap.len });
    if (this.dive) {
      if ((w.feel ?? "A") !== "A") this.dive.falls(m, w.t, dt);
      if (!this.dive.step(r, m, w.t, dt)) (this.less = this.dive.short), (this.dive = null);
      else this.less = this.dive.short;
    } else if (!this.aside(m, w, dt) && (this.less[0] || this.less[1])) {
      // (Up again with something of it left: he makes it up as he runs.)
      const far = Math.hypot(...this.less), q = Math.max(0, 1 - (4 * dt) / Math.max(1e-3, far));
      this.less = q < 0.01 ? [0, 0] : [this.less[0] * q, this.less[1] * q];
    }
    if ((w.feel ?? "A") !== "A") this.parts(m, foe, dt, r.doing);
    // One at the top of his jump, nobody up there with him: it has a drawing of its own.
    const top = !paired && !this.high && m.leap?.kind === "jump" && m.contact && m.contact.t - w.t > 0.07 ? highFor(m.contact, this.side) : null;
    // (Not one of his last two: then it is one of his other jumps.)
    if (top && !this.caught.slice(0, 2).includes(top.id)) (this.side = top.flip), (this.high = new HighShow(top.id, top.flip, m.leap!.at, m.leap!.len, m.contact!, w.t)), this.high.begin(r), (this.leapt = top.id);
    if (this.high && !this.high.step(r, m, w.t, w.held === this.id)) this.high = null;
    this.has = w.held === this.id ? this.has + dt : 0;
    if (bring && !paired) this.into3(m, bring);
    const c = (m as Man & { contact?: Contact | null }).contact ?? null, whole = !paired && this.catches(r, m, w, c, bring);
    // Whatever catch he is in on his feet, by this plan or by one that has been settled anew since: he has it and wants on, and his legs are his at once, his arms bring it
    // in; and it ends with the ball's clock, or when it isn't his. Nothing else would end it.
    if (r.taking) {
      const his = w.held === this.id;
      if (his && (this.has > 0.3 || Math.hypot(m.vx, m.vy) > 1.8 || Math.hypot(...m.stick) > 0.15)) r.waist?.();
      if (his ? this.has > 0.9 || (this.has > 0.1 && !r.grab) : !this.plan?.on) (r.grab = null), (this.plan = null), r.quit();
    }
    this.hands(r, m, w, rising, other, dt, c, whole);
  }
  /** The way he is to be turned (map): two men up for one ball fit together only like that. */
  get faces(): number | null {
    return this.pair.face;
  }
  /** The rules have done with him: he waits at the side, or runs to where he is wanted next. */
  away(r: Shown, now: number, dt = 1 / 60) {
    // (Still drawn a little beside his place: he makes it up on his way, not in one picture.)
    const far = Math.hypot(...this.owes), q = far < 0.02 ? 0 : Math.max(0, 1 - (HOME * dt) / far);
    [this.less, this.beside] = [[this.less[0] * q, this.less[1] * q], [this.beside[0] * q, this.beside[1] * q]];
    this.owes = [this.owes[0] * q, this.owes[1] * q];
    this.pair.away(r, now);
    // (What he was about to catch is nothing to him any more: left standing, the next ball was drawn towards him, yards from where it is.)
    this.pull = this.holds = this.shown = this.was = this.went = this.met = null;
    // (A stumble or a jump of his doesn't hold him either.)
    if (/^(ldTrip|au|hi)/.test(r.doing)) r.quit(0.16);
    [r.up, r.toBall, this.world, this.jump] = [0, null, null, null];
  }
  /** Where the ball is drawn while his hands bring it in (scene). Null: it is where the rules have it, or tucked away as ever. */
  ball(): V3 | null {
    return this.shown;
  }
  /** It is coming to him: how far it goes out of its way to his hands (yards), all of it as they have it; and how sure he is of it (0 to 1). */
  pull: { by: V3; k: number } | null = null;

  /** What `pull` and `ball()` go by: which hands, and where he was told to have them. */
  private holds: { one: 0 | 1 | null; to: V3; e: number; rest: V3 | null } | null = null;
  /** Once he is drawn, before the ball is: it goes to where his hands really are. An arm that is still on its way has it there, never beside it. */
  settle(r: Shown) {
    const h = this.holds;
    if (!h || !r.inPalms || !(this.pull || this.shown)) return;
    const c = r.inPalms(h.one, h.to);
    if (this.pull) this.pull.by = [c[0] - h.to[0], c[1] - h.to[1], c[2] - h.to[2]];
    // (Where his arm has it as he is drawn now: where it was a picture ago is half a foot behind him at a run.)
    const rest: V3 | null = h.rest && (this.world?.feel ?? "A") !== "A" ? [r.hand.x, r.hand.y, r.hand.z] : h.rest;
    if (this.shown && rest) this.shown = c.map((x, i) => x * h.e + rest[i]! * (1 - h.e)) as unknown as V3;
  }

  /** The dive he is in, from the press until he runs. */
  private dive: DiveShow | null = null;
  /** Where he is drawn against where the game has him (yards, map), in a dive and until he has made it up (air-dives.ts `short`). */
  owes: [number, number] = [0, 0];
  private less: [number, number] = [0, 0];
  /** How far his hand is short of the ball (yards, map), and how long until it is there. */
  private gap: { by: [number, number]; left: number } | null = null;
  /** When he began to go for this ball: seconds before it is there. */
  private late: { n: number; left: number } | null = null;
  /** The way he has to be turned for it (radians, as `dir`); null: as the rules have him. */
  get face(): number | null {
    return this.dive?.face ?? null;
  }
  /** Seconds since it is his. */
  private has = 0;
  /** How new it is in his hands (1: this moment, 0: he has it): seen big as it came, it isn't gone the moment he has it. */
  get fresh(): number {
    return this.has > 0 ? Math.max(0, 1 - this.has / 0.35) : 0;
  }
  private brought = 0;
  /** The high one he is catching, and on which side the last one was. */
  private high: HighShow | null = null;
  private side = false;
  /** What he caught his last balls with, newest first. */
  private caught: string[] = [];
  /** Off his feet: his body to where his hands will be on it. In a jump the ball should be in front of his forehead, not behind his ear; two men up are placed as a pair. */
  private into3(m: Man, bring: (dx: number, dy: number) => void) {
    const c = m.contact;
    if (!c || !m.leap || c.n === this.brought || c.ends === "short") return;
    this.brought = c.n;
    const { ahead, right } = c.at3, [s, k] = [Math.sin(c.body.dir), Math.cos(c.body.dir)];
    let [a, b] = [0, 0];
    if (c.stance === "jump") {
      if (c.foe && c.foe.up && c.foe.far < 1.6 && !this.high) return;
      if (this.high) {
        // (To where the hands of that drawing are.)
        const h = HIGHS[this.high.id]!, out = ((h.left[0] + h.right[0]) / 2) * (this.high.flip ? 1 : -1), on = (h.left[2] + h.right[2]) / 2 - 0.05;
        return bring((s * (ahead - on) + k * (right - out)) * m.tall, (k * (ahead - on) - s * (right - out)) * m.tall);
      }
      [a, b] = [ahead < 0.16 ? ahead - 0.16 : ahead > 0.34 ? ahead - 0.34 : 0, Math.abs(right) > 0.16 ? right - Math.sign(right) * 0.16 : 0];
    } else if (this.dive) {
      const h = handsOf(this.dive.d, this.dive.flip), [fs, fk] = [Math.sin(this.dive.face), Math.cos(this.dive.face)];
      const [dx, dy] = [c.ball.x - c.body.x - (fs * h.ahead + fk * h.right) * m.tall, c.ball.y - c.body.y - (fk * h.ahead - fs * h.right) * m.tall];
      return bring(dx, dy);
    }
    if (a || b) bring((s * a + k * b) * m.tall, (k * a - s * b) * m.tall);
  }

  private lands(r: Shown, m: Man, /** He has it and is going on with it (tight feels). */ runs = false) {
    // (Clean: the jump he is in comes down by itself.)
    this.jump = null;
    // (Those drawings have a landing of their own, a stumble too; only a fall is not in them.)
    if (/^ad/.test(r.doing) || this.dive || (this.pair.on && (m.down <= 0 || this.pair.lies))) return;
    if (m.down > 0) r.show("ldBack", { in: 0.1, out: m.side === "d" ? 0.4 : 0.3, speed: 1.52, ground: { x: m.x, y: m.y, face: r.heading } });
    else if (m.slow > 0.3) r.show("ldTrip", { flip: this.nth % 2 === 1, in: 0.08, out: 0.25 });
    // (In stride: his chest takes the landing and his arms catch up. Only that: his legs are the thumb's the moment he is down.)
    else if (runs && Math.hypot(m.vx, m.vy) > 3.5) r.show("lnRun", { flip: this.nth % 2 === 1, in: 0.08, out: 0.22, top: true, speed: 1.25 });
  }
  /** On his feet: he is drawn that much beside his place that the ball comes into the hands of his catch, all of it as it is there. True: he is on his way to it. */
  private aside(m: Man, w: Air, dt: number): boolean {
    if (this.gap) {
      const { by, left } = this.gap, all = Math.hypot(...by), q = all < 0.04 ? 0 : Math.min(1, dt / Math.max(dt, left), (GOES * dt) / all), next: [number, number] = [this.less[0] + by[0] * q, this.less[1] + by[1] * q];
      if (Math.hypot(...next) < FARTHEST) this.less = next;
      return true;
    }
    const c = m.contact, p = this.plan;
    if ((w.feel ?? "A") === "A" || !c || !p?.c || p.n !== c.n || m.leap || c.ends === "short" || w.held || c.t <= w.t) return false;
    const [s, k] = [Math.sin(c.body.dir), Math.cos(c.body.dir)], { ahead, right } = p.c.left, to = [(s * ahead + k * right) * m.tall, (k * ahead - s * right) * m.tall] as const;
    const ox = to[0] - this.less[0], oy = to[1] - this.less[1], far = Math.hypot(ox, oy), q = Math.min(1, dt / Math.max(dt, c.t - w.t), (6 * dt) / Math.max(1e-6, far));
    this.less = [this.less[0] + ox * q, this.less[1] + oy * q];
    return true;
  }
  /** The corner, laid out for the same ball: the game may have the two in one place. He is drawn beside the other one, on the side he is on, until they get up. */
  private beside: [number, number] = [0, 0];
  private flew = 0;
  private parts(m: Man, foe: Man | null, dt: number, doing: string) {
    const laid = (x: Man) => x.leap?.kind === "dive" || (x.down > 0 && x.leap === null);
    let to: [number, number] = [0, 0];
    if (m.side === "d" && foe && laid(m) && laid(foe)) {
      const way = foe.leap?.way ?? foe.dir, s = Math.sin(way), k = Math.cos(way), dx = m.x - foe.x, dy = m.y - foe.y, on = dx * s + dy * k, off = dx * k - dy * s;
      // (Head to feet they are two yards long and more.)
      if (Math.abs(on) < 0.8 * m.tall && Math.abs(off) < APART) {
        const side = Math.abs(this.beside[0] * k - this.beside[1] * s) > 0.05 ? Math.sign(this.beside[0] * k - this.beside[1] * s) : off < 0 ? -1 : 1, by = side * APART - off;
        to = [k * by, -s * by];
      }
    } else if (m.side === "d" && foe && !foe.leap && foe.down <= 0 && laid(m) && !/^(tk|br)/.test(doing)) {
      // (He is on his feet: past him, not through his legs. Along the way he flew, for as long as he lies there.)
      if (m.leap) this.flew = m.leap.way;
      const s = Math.sin(this.flew), k = Math.cos(this.flew), dx = m.x - foe.x, dy = m.y - foe.y, on = dx * s + dy * k, off = dx * k - dy * s, now = this.beside[0] * k - this.beside[1] * s;
      const near = Math.max(0, Math.min(1, (1.3 * m.tall - Math.abs(on)) / (0.5 * m.tall))), side = Math.abs(now) > 0.05 ? Math.sign(now) : off < 0 ? -1 : 1, by = Math.max(0, Math.min(1.3, PAST - side * off)) * near * side;
      to = [k * by, -s * by];
    }
    const ox = to[0] - this.beside[0], oy = to[1] - this.beside[1], far = Math.hypot(ox, oy), most = (m.leap ? 8 : HOME) * dt, q = far > most ? most / far : 1;
    this.beside = [this.beside[0] + ox * q, this.beside[1] + oy * q];
    this.owes = [this.less[0] + this.beside[0], this.less[1] + this.beside[1]];
  }
  /** On his feet: the catch made for this ball, begun so that its hands are there as the ball is. True: it has him, hands and ball and all. */
  private catches(r: Shown, m: Man, w: Air, c: Contact | null, bring?: (dx: number, dy: number) => void): boolean {
    if (c && (c.stance === "stand" || c.stance === "run") && this.plan?.n !== c.n) {
      // Settled anew: another ball for him, or the same one otherwise. (What he has begun he goes on with, if it is still that one.)
      const his = this.pair.alone, tight = (w.feel ?? "A") !== "A", on = tight && this.plan?.on ? this.plan.c : null;
      const one = !his ? (c.ends === "short" ? null : (goesOn(c, on) ?? (tight ? tightCatch(c, this.last) : chooseCatch(c, this.last)))) : his.id.startsWith("ct") ? his : null;
      this.plan = { n: c.n, c: one, on: !!r.taking && !!one && r.taking.id === one.id };
      if (one && bring) {
        const [s, k] = [Math.sin(c.body.dir), Math.cos(c.body.dir)], { ahead, right } = one.left;
        bring((s * ahead + k * right) * m.tall, (k * ahead - s * right) * m.tall);
      }
    }
    const p = this.plan;
    if (!p?.c) return false;
    // (The rules have let go of it without a catch: his hands had it wrong, or somebody was there first.)
    if (!c && w.held !== this.id) {
      this.plan = null;
      if (r.taking) (r.grab = null), r.quit();
      return false;
    }
    if (c) {
      const left = c.t - w.t;
      if (!p.on && left <= p.c.frame / 30) {
        r.take(p.c.id, "hands", p.c.flip, false);
        this.last.unshift(p.c.id);
        this.last.length = Math.min(this.last.length, 8);
        p.on = true;
      }
      // (From the moment it is there this clock runs by itself.)
      if (p.on && left > 0) r.grab = { kind: "hands", t: -left };
      else if (p.on && r.grab && r.grab.t < 0) r.grab.t = 0.001 - left;
    }
    return p.on;
  }

  private leaves(r: Shown, m: Man, kind: string) {
    this.nth++;
    [this.was, this.went, this.met, this.struck, this.jump] = [null, null, null, null, null];
    const v = Math.hypot(m.vx, m.vy), l = m.leap!;
    if (kind === "dive") {
      // (Air-dives.ts: on the clock of the rules, until he runs again.)
      const to = stretches(l.way, m.contact), one = diveFor(turned(to - m.dir), l.from, m.contact, /^dv/.test(this.caught[0] ?? "") ? [this.caught[0]!, ...this.last] : this.last);
      this.last.unshift(one.id);
      this.last.length = Math.min(this.last.length, 8);
      this.dive = new DiveShow(one.id, one.flip, l.at, l.len, to);
      this.dive.begin(r, l.from > 0);
      return;
    }
    this.dive = null;
    this.jump = jumpFor(m.leap?.speed ?? v, turned(Math.atan2(m.vx, m.vy) - m.dir), this.nth, m.contact?.at3 ?? null, /^au/.test(this.caught[0] ?? "") ? this.caught[0] : this.leapt);
    this.leapt = this.jump.id;
    // (Drawn with 0.75 s from the press to the grass; the rules say how long it is, and its top moves along.)
    r.show(this.jump.id, { flip: this.jump.flip, in: m.side === "d" ? 0.07 : 0.04, out: 0.22, speed: DOWN / l.len });
  }
  private touches(r: Shown, w: Air, how: string) {
    const j = r.joints(), c = j.chest, ball = w.ball!, me: Man3 = { shoulders: j.shoulders, v: [0, 0, 0], ahead: [Math.sin(r.heading), -Math.cos(r.heading)], H: r.tall };
    // (Where it was seen, which is in his hands, and not where the rules had it.)
    const p = scene(ball.x, ball.y, ball.z), b: V3 = this.pull ? [p[0] + this.pull.by[0] * this.pull.k, p[1] + this.pull.by[1] * this.pull.k, p[2] + this.pull.by[2] * this.pull.k] : p;
    if (/^(snap|pick)/.test(how)) this.met = { at: [b[0] - c[0], b[1] - c[1], b[2] - c[2]], hand: null, t: w.t, one: this.was?.one ?? null, high: b[1] > j.shoulders[0][1], side: from(me, [r.hand.x, r.hand.y, r.hand.z]).right > 0 ? 1 : -1 };
    // The hand that was after it; with both, the one on that side.
    else if (how === "swat") this.struck = { h: { s: this.was?.one ?? (from(me, b).right > 0 ? 1 : 0), met: b, v: [ball.vx, ball.vz, -ball.vy] }, t: w.t };
  }

  private hands(r: Shown, m: Man, w: Air, rising: number, other: Rival | null, dt: number, c0: Contact | null, whole: boolean) {
    this.shown = this.pull = this.holds = this.gap = null;
    // (As he was drawn last, and as far on as he has gone since: at a full run a picture is a hand's breadth.)
    const on = (p: V3): V3 => [p[0] + m.vx * dt, p[1] + rising * dt, p[2] - m.vy * dt];
    const old = r.joints(), j = { shoulders: [on(old.shoulders[0]), on(old.shoulders[1])] as [V3, V3], chest: on(old.chest) }, c = j.chest, H = r.tall, b = w.ball, inAir = !!m.leap;
    const ahead = [Math.sin(r.heading), -Math.cos(r.heading)] as const;
    const me: Man3 = { shoulders: j.shoulders, v: [m.vx, inAir ? rising : 0, -m.vy], ahead, H };
    // (At the top of his jump: the arms are the drawing's, the ball is in its hands, and with them it comes down to his side.)
    if (this.high) {
      const eyes = Math.max(0, Math.min(1, 1.5 - this.has / 0.3)), bp: V3 | null = b ? scene(b.x, b.y, b.z) : null;
      if (w.held === this.id) {
        const h = r.hand, to: V3 = [c[0], c[1] + 0.5 * H, c[2]];
        this.met = null;
        this.shown = to;
        this.holds = { one: null, to, e: this.high.e, rest: [h.x, h.y, h.z] };
        r.toBall = { at: to, k: [0, 0], palm: 0, trunk: [0, 0], look: r.inPalms ? r.inPalms(null, to) : to, eyes };
        return;
      }
      if (c0 && b && !w.held && c0.t > w.t) {
        const t = c0.t - w.t, up = m.leap ? feetAt(m.leap, w.t + t - m.leap.at) - m.up : 0, p = scene(c0.ball.x - m.vx * t, c0.ball.y - m.vy * t, c0.ball.z - up), u = 1 - t / BENDS;
        if (u > 0) (this.pull = { by: [0, 0, 0], k: u * u * (3 - 2 * u) }), (this.holds = { one: null, to: p, e: 1, rest: null });
        this.was = null;
        r.toBall = { at: p, k: [0, 0], palm: 0, trunk: [0, 0], look: bp ?? p, eyes: 1 };
        return;
      }
    }
    // (A catch made whole brings it in by itself, from his hands to his arm.)
    if (this.met && whole) this.met = null;
    if (this.met) {
      const { t: since, one, high, side } = this.met, t = w.t - since - SNAP, all = high ? IN : IN_LOW;
      // (In, and then his arms are the game's again: he has it tucked away.)
      const k = t < all ? 1 : 1 - (t - all) / AWAY;
      if (k > 0) {
        const hand = (this.met.hand ??= atHand(me, [this.met.at[0] + c[0], this.met.at[1] + c[1], this.met.at[2] + c[2]], one).map((x, i) => x - c[i]!) as unknown as V3);
        // Into his hands first, and with them to his chest.
        const u = Math.min(1, Math.max(0, 1 + t / SNAP)), p = hand.map((x, i) => x * u + this.met!.at[i]! * (1 - u) + c[i]!) as unknown as V3;
        // (Never farther out than he reaches as he is now: he may be turning round up there.)
        // (A high one stays up there for a moment, and comes down past the side of his helmet that is seen from behind, never behind his neck.)
        const past = high ? Math.sin(Math.PI * Math.min(1, Math.max(0, (t - 0.13) / (all - 0.13)))) * 0.2 * H * side : 0;
        const at = atHand(me, broughtIn(p, [c[0] + ahead[0] * 0.17 * H, c[1] - 0.12 * H, c[2] + ahead[1] * 0.17 * H], t, high).map((x, i) => x + (i === 0 ? -ahead[1] * past : i === 2 ? ahead[0] * past : 0)) as unknown as V3, one);
        // (The other hand comes to it on the way in.)
        const two = Math.min(1, Math.max(0, (t - (high ? 0.1 : 0)) / 0.14)) * k;
        r.toBall = { at, k: one === null ? [k, k] : one === 1 ? [two, k] : [k, two], palm: 1, trunk: [0, 0], look: at, eyes: Math.max(0, Math.min(1, 2.4 - t / 0.2)) };
        const e = k * k * (3 - 2 * k), h = r.hand;
        this.shown = [at[0] * e + h.x * (1 - e), at[1] * e + h.y * (1 - e), at[2] * e + h.z * (1 - e)];
        this.holds = { one, to: at, e, rest: [h.x, h.y, h.z] };
        return;
      }
      this.met = null;
    }
    const ball = b && !w.held && !w.dead ? scene(b.x, b.y, b.z) : null, soon = c0 && !w.held ? { left: Math.max(0, c0.t - w.t), at: c0.ball, his: c0.ends !== "short" && c0.ends !== "robbed", both: c0.ends === "robbed" && c0.foe?.ends === "bobbled" } : coming(m, w);
    // (Somebody has it: that touch is over, though the rules leave it on him. He would run on with his hands up where it was.)
    // (`both`: it hops between the two of them. The other one is the one who has let it go, but this hand is on it as well.)
    const touches = !!soon && (soon.his || ("both" in soon && !!soon.both));
    let near: Hands | null = null;
    // (On his feet: one that won't be his he doesn't reach for at all. It is his legs that are short of it.)
    if (soon && soon.left < SOON && (soon.his || inAir)) {
      // Where it will be then, from him as he is now: he takes his shoulders along.
      const t = soon.left, up = inAir ? feetAt(m.leap!, w.t + t - m.leap!.at) - m.up : 0, p = scene(soon.at.x - m.vx * t, soon.at.y - m.vy * t, soon.at.z - up);
      // (With which hands is settled in the contact.)
      const one = this.pair.one !== undefined ? this.pair.one : c0 ? (c0.hands === "both" ? null : c0.hands === "right" ? 1 : 0) : sideOf(me, p, this.was);
      let at = touches ? atHand(me, p, one) : shortOf(me, p, one);
      // Up for a high one: at the top of his reach, over the helmet and a little to the side he will carry it on. From behind there is no other place where it is seen.
      if (soon.his && !this.pair.on && one === null && m.leap?.kind === "jump" && p[1] > j.shoulders[0][1] + 0.1 * H) {
        const side = from(me, [r.hand.x, r.hand.y, r.hand.z]).right > 0 ? 1 : -1, off = from(me, p), aside = Math.max(-0.1, Math.min(0.1, side * 0.08 - off.right)) * H;
        const to = Math.max(p[1], Math.min(j.shoulders[0][1] + 0.36 * H, p[1] + 0.12 * H));
        at = atHand(me, [p[0] - ahead[1] * aside, to, p[2] + ahead[0] * aside], null);
      }
      near = { at, k: [one === 1 ? 0 : 1, one === 0 ? 0 : 1], one, left: t };
      if (soon.his) {
        const u = 1 - t / BENDS;
        // (A touch that is over stays on him for a moment by the rules: the ball isn't coming to him any more, it is somebody else's to draw.)
        // (Settled at the last moment, or his hand goes late: from then on, all of it from nothing. It never leaps over to him.)
        const tight = (w.feel ?? "A") !== "A", ball9 = c0?.n ?? -1;
        if (!this.late || this.late.n !== ball9) this.late = { n: ball9, left: Math.max(0.05, Math.min(BENDS, t + dt)) };
        const v = tight ? Math.max(0, Math.min(1, 1 - t / this.late.left)) : u;
        if ((tight ? v : u) > 0 && (!c0 || c0.t > w.t - 0.03)) this.pull = { by: [at[0] - p[0], at[1] - p[1], at[2] - p[2]], k: v * v * (3 - 2 * v) };
        if (tight && this.pull && c0 && c0.ends !== "caught") {
          const off9 = Math.hypot(...this.pull.by), k9 = off9 > KNOCKED ? KNOCKED / off9 : 1;
          this.pull = { by: [this.pull.by[0] * k9, this.pull.by[1] * k9, this.pull.by[2] * k9], k: this.pull.k };
        }
        // (What his arm is short of it he goes himself.)
        if (tight && c0 && !this.dive && !this.pair.on && !this.plan?.c) this.gap = { by: [p[0] - at[0], at[2] - p[2]], left: t };
        if (this.pull) this.holds = { one, to: p, e: 1, rest: null };
      }
    }
    // One he'll have to go up or lay out for: his hands are on their way before his feet are. Pressed late, there would be no time left for an arm.
    let early = false;
    if (!near && !c0 && !inAir && b && !b.loose && !w.held && !w.dead && b.needs && b.needs !== "feet" && m.down <= 0) {
      const left = b.aim.t - w.t, [x, y] = [b.aim.x - m.x - m.vx * left, b.aim.y - m.y - m.vy * left];
      if (left > -0.1 && left < EARLY && Math.hypot(x, y) < m.tall * (b.needs === "dive" ? 1.3 : 0.6)) {
        const p = scene(b.aim.x - m.vx * Math.max(0, left), b.aim.y - m.vy * Math.max(0, left), b.aim.z), one = sideOf(me, p, this.was);
        near = { at: atHand(me, p, null), k: [one === 1 ? 0.4 : 0.6, one === 0 ? 0.4 : 0.6], one: null, left: Math.max(0.12, left) };
        early = true;
      }
    }
    // (In good time for it, and quicker when he has less of it.)
    const word = early ? -1 : (c0?.n ?? 0);
    if (near && (!this.was || word !== this.word)) this.into = Math.max(0.1, Math.min(0.28, near.left * (this.was ? 1.4 : 1)));
    this.word = word;
    this.was = near;
    if (near) this.went = { h: near, t: w.t };
    // His eyes: on it all the way while he is up, more and more as it comes when he is not.
    // (Up and back over his shoulder to a long one a good second before it is there.)
    const due = b && !b.loose && b.aim ? b.aim.t - w.t : 9, mine = b ? Math.hypot(b.aim.x - m.x - m.vx * due, b.aim.y - m.y - m.vy * due) < 3 : false;
    const eyes = !ball ? 0 : inAir ? 1 : Math.max(mine ? Math.min(1, (1.05 - due) / 0.2) : 0, 0, Math.min(0.8, 1.6 - Math.hypot(ball[0] - c[0], ball[2] - c[2]) / 14));
    // Gone by: his hands close where it was and fall away.
    const g = !near && this.went && w.t - this.went.t < 0.27 ? this.went : null, gone = g ? letGo(w.t - g.t) : 0;
    const k: [number, number] = near ? [near.k[0], near.k[1]] : g ? [g.h.k[0] * gone, g.h.k[1] * gone] : [0, 0];
    // The stroke of a hand that knocked it away; and the man beside him, for the arm that has nothing to do.
    const hit = this.struck && follow(me, this.struck.h, w.t - this.struck.t), by = inAir && other && !this.pair.two ? beside(me, m.up, other, k) : null;
    const more = hit ? { s: this.struck!.h.s, ...hit } : by?.arm ? { ...by.arm, palm: 0.4 } : null;
    if (this.struck && !hit) this.struck = null;
    const trunk: [number, number] = near ? helps(me, near) : [0, 0];
    if (by) (trunk[0] += by.trunk[0]), (trunk[1] += by.trunk[1]);
    const at = near?.at ?? g?.h.at ?? ball ?? more?.at;
    r.toBall = at && (near || g || more || by || eyes > 0.01) ? { at, k, palm: near && near.left >= 0.12 ? 0.5 : 1, into: this.into, other: more, trunk, look: ball ?? at, eyes } : null;
    // The last ball back to the thrower: his arm goes out after it.
    if (this.flick && w.ball && !near) {
      const { s, t } = this.flick, sh = j.shoulders[s], to = scene(w.ball.x, w.ball.y, w.ball.z), d = Math.hypot(to[0] - sh[0], to[2] - sh[2]) || 1, u = Math.min(1, t / 0.12);
      // (Underhand, out to his side.)
      const out = (s ? 1 : -1) * (0.14 + 0.1 * u) * H;
      const p: V3 = [sh[0] - ahead[1] * out + ((to[0] - sh[0]) / d) * 0.2 * H * u, sh[1] - (0.3 - 0.2 * u) * H, sh[2] + ahead[0] * out + ((to[2] - sh[2]) / d) * 0.2 * H * u], a = t < 0.22 ? 1 : Math.max(0, 1 - (t - 0.22) / 0.1);
      r.toBall = { at: p, k: s ? [0, a] : [a, 0], palm: 0, into: 0.1, trunk: [0, 0], look: to, eyes: 0.5 * a };
    }
    // He has it: he watches it all the way in, whatever else his hands are doing, and then looks up.
    if ((w.feel ?? "A") !== "A" && w.held === this.id && this.has > 0 && this.has < WATCHES) {
      const h = on(r.ballAt?.() ?? [r.hand.x, r.hand.y, r.hand.z]), up = Math.min(1, (WATCHES - this.has) / 0.2);
      r.toBall = r.toBall ? { ...r.toBall, look: h, eyes: Math.max(r.toBall.eyes, up) } : { at: h, k: [0, 0], palm: 1, trunk: [0, 0], look: h, eyes: up };
    } else if (!r.toBall && this.has > 0 && this.has < 0.5) {
      const h: V3 = [r.hand.x, r.hand.y, r.hand.z];
      r.toBall = { at: h, k: [0, 0], palm: 1, trunk: [0, 0], look: h, eyes: 0.9 };
    }
  }
}

/** The ball between them all: where it is seen (scene). It goes to the hands that will have it, and away from them the way it leaves them. */
export class AirBall {
  private off: [number, number, number] = [0, 0, 0];
  private of: object | null = null;
  /** How far it is on its way into his hands (0 to 1): drawn big so that it can be seen, it is a real ball by the time he has it. */
  k = 0;
  /** `ahead`: seconds of the game the clock is past the last whole step. In the air the ball is drawn that much farther along its own flight, so that it moves in every picture and not only in those with a step in them. */
  step(w: Air, of: Iterable<AirMan>, dt: number, ahead = 0, /** The thrower's hand: the last ball comes back into it. */ hand: V3 | null = null): V3 | null {
    const men = [...of];
    const b = w.ball;
    if (!b || w.held) return null;
    // (Another ball: nothing of the last one.)
    if (b !== this.of) (this.of = b), (this.off = [0, 0, 0]), (this.k = 0);
    // Flicked back: out of his hand and away, and it is where the thrower has it as he throws again. One ball, never gone.
    for (const m of men) if (m.flick) {
      const u = Math.min(1, Math.max(0, m.flick.t - 0.05) / (THROWN - 0.05)), e = u * u * (3 - 2 * u), to = hand ?? scene(b.x, b.y, b.z), a = m.flick.from;
      this.k = 1 - e;
      return [a[0] + (to[0] - a[0]) * e, a[1] + (to[1] - a[1]) * e + Math.sin(Math.PI * e) * 1.6, a[2] + (to[2] - a[2]) * e];
    }
    let best: { by: V3; k: number } | null = null;
    for (const m of men) if (m.pull && (!best || m.pull.k > best.k)) best = m.pull;
    this.k = best?.k ?? Math.max(0, this.k - dt * 5);
    // On its way in as far as he says; what is left of it afterwards is gone in a moment.
    const f = Math.exp(-dt * 14);
    const to = this.off.map((x, i) => (best ? best.by[i]! * best.k : x * f)), by = to.map((x, i) => x - this.off[i]!), far = Math.hypot(...by), most = (w.feel ?? "A") === "A" ? Infinity : ASIDE_AT * dt;
    // (Never quicker than a hand would take it there, whatever has been settled anew: what is left of it goes as he has it.)
    for (const i of [0, 1, 2] as const) this.off[i] += by[i]! * (far > most ? most / far : 1);
    // (Not once it lies dead, and less and less as it comes into his hands: there it is where his hands are.)
    const a = w.dead ? 0 : ahead * (1 - (best?.k ?? 0));
    return [b.x + b.vx * a - HALF + this.off[0], Math.max(0.12, b.z + b.vz * a - (b.pull * a * a) / 2 + this.off[1]), -(b.y + b.vy * a) + this.off[2]];
  }
}
