/**
 * Free football as it is seen (rules: rebuild/play/air.ts): one man of it. He is told what the rules say, step by step, and has his body do that: which jump, how high he
 * is, his hands to the ball wherever it is, in to his chest when it is his, how he comes down. It decides nothing. Draw the ball where `ball()` says while it does.
 */
import { type Air, ballIn, BODY, feetAt, type Man, reach } from "@/lib/rebuild/play/air";
import { FIELD_W } from "@/lib/rebuild/play/design";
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
  show(id: string, o: { flip?: boolean; in?: number; out?: number; far?: number; speed?: number; from?: number; hold?: boolean; ground?: { x: number; y: number; face: number } | null }): boolean;
  /** Shoulders (left, right) and chest, as they were drawn last. */
  joints(): { shoulders: [V3, V3]; chest: V3 };
}
const HALF = FIELD_W / 2;
const scene = (x: number, y: number, z: number): V3 => [x - HALF, z, -y];
const turned = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** All jumps are drawn on one clock: this many seconds from the press to their end. */
const DRAWN = 35 / 30;
/** From his chest to where he carries it. */
const AWAY = 0.2;
/** Frames of the dive from the press to his chest on the grass. */
const DIVE = 25;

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

/** Which jump: by how fast he was going when he pressed, and that way against the way he faces (+ = to his right). Two of a kind take turns. */
export function jumpFor(speed: number, off: number, nth: number): { id: string; flip: boolean } {
  if (speed < 1.8) return { id: nth % 2 ? "auUp2" : "auUp", flip: (nth >> 1) % 2 === 1 };
  const a = Math.abs(off);
  if (a > 2.2) return { id: "auBack", flip: nth % 2 === 1 };
  // (Drawn to his left.)
  if (a > 0.75) return { id: "auSide", flip: off > 0 };
  return { id: nth % 2 ? "auRun2" : "auRun", flip: (nth >> 1) % 2 === 1 };
}

export class AirMan {
  private was: Hands | null = null;
  /** The last he reached for, and when. */
  private went: { h: Hands; t: number } | null = null;
  /** It is his: where it was as it snapped in (from his chest), when, with which hand, over his shoulders or not. `hand` = where his hands really had it. */
  private met: { at: V3; hand: V3 | null; t: number; one: 0 | 1 | null; high: boolean } | null = null;
  private struck: { h: Struck; t: number } | null = null;
  private jump: { id: string; flip: boolean } | null = null;
  private shown: V3 | null = null;
  private upWas = 0;
  /** The jump he is in. */
  private left: Man["leap"] = null;
  private world: Air | null = null;
  /** `nth` = how many times he has gone up before: which of two jumps comes next. */
  constructor(readonly id: string, private nth = 0) {}

  /** Once a picture, after the rules have gone on and before he is drawn. `events` = the words since the last one (up, hands, land); a landing another drawing has taken
   *  is left out. `other` = the man who is up there with him, if there is one. */
  step(r: Shown, m: Man, w: Air, events: readonly string[], dt = 1 / 60, other: Rival | null = null) {
    // (Another ball, another world: nothing of the last one.)
    if (w !== this.world) (this.world = w), (this.upWas = m.up), (this.was = this.went = this.met = this.struck = this.jump = this.left = null);
    const rising = (m.up - this.upWas) / Math.max(dt, 1e-3);
    r.up = this.upWas = m.up;
    // (Seen in him, not heard: a press between two steps has no word that gets this far.)
    if (m.leap && m.leap !== this.left) this.leaves(r, m, m.leap.kind);
    this.left = m.leap;
    for (const ev of events) {
      const [what, who, how] = ev.split(":");
      if (who !== this.id) continue;
      if (what === "land") {
        // (Clean: the jump he is in comes down by itself.)
        this.jump = null;
        if (how === "stumble") r.show("ldTrip", { flip: this.nth % 2 === 1, in: 0.08, out: 0.25 });
        else if (r.doing === "auDive") r.show("ldChest", { in: 0.05, out: 0.3 });
        else if (how === "fall") r.show("ldBack", { in: 0.1, out: 0.3, speed: 1.52, ground: { x: m.x, y: m.y, face: r.heading } });
      } else if (what === "hands" && w.ball) this.touches(r, w, how!);
    }
    if (w.held !== this.id) this.met = null;
    // Out of a bump and still up there: on with the jump where it is by now.
    if (this.jump && m.leap?.kind === "jump" && !r.doing && w.t - m.leap.at < 0.68) r.show(this.jump.id, { flip: this.jump.flip, in: 0.1, out: 0.22, from: (w.t - m.leap.at) / DRAWN });
    this.hands(r, m, w, rising, other, dt);
  }
  /** Where the ball is drawn while his hands bring it in (scene). Null: it is where the rules have it, or tucked away as ever. */
  ball(): V3 | null {
    return this.shown;
  }
  /** It is coming to him: how far it goes out of its way to his hands (yards), all of it as they have it; and how sure he is of it (0 to 1). */
  pull: { by: V3; k: number } | null = null;

  private leaves(r: Shown, m: Man, kind: string) {
    this.nth++;
    [this.was, this.went, this.met, this.struck, this.jump] = [null, null, null, null, null];
    const v = Math.hypot(m.vx, m.vy), l = m.leap!;
    if (kind === "dive") {
      // (Set to his own time in the air, held until he is down. Out of a jump he only tips over: no push off the grass.)
      const over = l.from > 0 ? 2 / DIVE : 0;
      r.show("auDive", { in: over ? 0.12 : 0.05, out: 0.25, hold: true, from: over, speed: Math.max(0.7, Math.min(2, ((DIVE / 30) * (1 - over)) / Math.max(0.2, l.len))) });
      return;
    }
    this.jump = jumpFor(m.leap?.speed ?? v, turned(Math.atan2(m.vx, m.vy) - m.dir), this.nth);
    r.show(this.jump.id, { flip: this.jump.flip, in: 0.05, out: 0.22 });
  }
  private touches(r: Shown, w: Air, how: string) {
    const j = r.joints(), c = j.chest, ball = w.ball!, me: Man3 = { shoulders: j.shoulders, v: [0, 0, 0], ahead: [Math.sin(r.heading), -Math.cos(r.heading)], H: r.tall };
    // (Where it was seen, which is in his hands, and not where the rules had it.)
    const p = scene(ball.x, ball.y, ball.z), b: V3 = this.pull ? [p[0] + this.pull.by[0] * this.pull.k, p[1] + this.pull.by[1] * this.pull.k, p[2] + this.pull.by[2] * this.pull.k] : p;
    if (/^(snap|pick)/.test(how)) this.met = { at: [b[0] - c[0], b[1] - c[1], b[2] - c[2]], hand: null, t: w.t, one: this.was?.one ?? null, high: b[1] > j.shoulders[0][1] };
    // The hand that was after it; with both, the one on that side.
    else if (how === "swat") this.struck = { h: { s: this.was?.one ?? (from(me, b).right > 0 ? 1 : 0), met: b, v: [ball.vx, ball.vz, -ball.vy] }, t: w.t };
  }

  private hands(r: Shown, m: Man, w: Air, rising: number, other: Rival | null, dt: number) {
    this.shown = this.pull = null;
    // (As he was drawn last, and as far on as he has gone since: at a full run a picture is a hand's breadth.)
    const on = (p: V3): V3 => [p[0] + m.vx * dt, p[1] + rising * dt, p[2] - m.vy * dt];
    const old = r.joints(), j = { shoulders: [on(old.shoulders[0]), on(old.shoulders[1])] as [V3, V3], chest: on(old.chest) }, c = j.chest, H = r.tall, b = w.ball, inAir = !!m.leap;
    const ahead = [Math.sin(r.heading), -Math.cos(r.heading)] as const;
    const me: Man3 = { shoulders: j.shoulders, v: [m.vx, inAir ? rising : 0, -m.vy], ahead, H };
    if (this.met) {
      const { t: since, one, high } = this.met, t = w.t - since - SNAP, all = high ? IN : IN_LOW;
      // (In, and then his arms are the game's again: he has it tucked away.)
      const k = t < all ? 1 : 1 - (t - all) / AWAY;
      if (k > 0) {
        const hand = (this.met.hand ??= atHand(me, [this.met.at[0] + c[0], this.met.at[1] + c[1], this.met.at[2] + c[2]], one).map((x, i) => x - c[i]!) as unknown as V3);
        // Into his hands first, and with them to his chest.
        const u = Math.min(1, Math.max(0, 1 + t / SNAP)), p = hand.map((x, i) => x * u + this.met!.at[i]! * (1 - u) + c[i]!) as unknown as V3;
        // (Never farther out than he reaches as he is now: he may be turning round up there.)
        const at = atHand(me, broughtIn(p, [c[0] + ahead[0] * 0.17 * H, c[1] - 0.12 * H, c[2] + ahead[1] * 0.17 * H], t, high), one);
        // (The other hand comes to it on the way in.)
        const two = Math.min(1, Math.max(0, (t - (high ? 0.1 : 0)) / 0.14)) * k;
        r.toBall = { at, k: one === null ? [k, k] : one === 1 ? [two, k] : [k, two], palm: 1, trunk: [0, 0], look: at, eyes: Math.max(0, Math.min(1, 1.6 - t / 0.2)) };
        const e = k * k * (3 - 2 * k), h = r.hand;
        this.shown = [at[0] * e + h.x * (1 - e), at[1] * e + h.y * (1 - e), at[2] * e + h.z * (1 - e)];
        return;
      }
      this.met = null;
    }
    const ball = b && !w.held && !w.dead ? scene(b.x, b.y, b.z) : null, soon = coming(m, w);
    let near: Hands | null = null;
    // (On his feet: one that won't be his he doesn't reach for at all. It is his legs that are short of it.)
    if (soon && soon.left < SOON && (soon.his || inAir)) {
      // Where it will be then, from him as he is now: he takes his shoulders along.
      const t = soon.left, up = inAir ? feetAt(m.leap!, w.t + t - m.leap!.at) - m.up : 0, p = scene(soon.at.x - m.vx * t, soon.at.y - m.vy * t, soon.at.z - up);
      const one = sideOf(me, p, this.was), at = soon.his ? atHand(me, p, one) : shortOf(me, p, one);
      near = { at, k: [one === 1 ? 0 : 1, one === 0 ? 0 : 1], one, left: t };
      if (soon.his) {
        const u = 1 - t / BENDS;
        if (u > 0) this.pull = { by: [at[0] - p[0], at[1] - p[1], at[2] - p[2]], k: u * u * (3 - 2 * u) };
      }
    }
    this.was = near;
    if (near) this.went = { h: near, t: w.t };
    // His eyes: on it all the way while he is up, more and more as it comes when he is not.
    const eyes = !ball ? 0 : inAir ? 1 : Math.max(0, Math.min(0.8, 1.6 - Math.hypot(ball[0] - c[0], ball[2] - c[2]) / 14));
    // Gone by: his hands close where it was and fall away.
    const g = !near && this.went && w.t - this.went.t < 0.27 ? this.went : null, gone = g ? letGo(w.t - g.t) : 0;
    const k: [number, number] = near ? [near.k[0], near.k[1]] : g ? [g.h.k[0] * gone, g.h.k[1] * gone] : [0, 0];
    // The stroke of a hand that knocked it away; and the man beside him, for the arm that has nothing to do.
    const hit = this.struck && follow(me, this.struck.h, w.t - this.struck.t), by = inAir && other ? beside(me, m.up, other, k) : null;
    const more = hit ? { s: this.struck!.h.s, ...hit } : by?.arm ? { ...by.arm, palm: 0.4 } : null;
    if (this.struck && !hit) this.struck = null;
    const trunk: [number, number] = near ? helps(me, near) : [0, 0];
    if (by) (trunk[0] += by.trunk[0]), (trunk[1] += by.trunk[1]);
    const at = near?.at ?? g?.h.at ?? ball ?? more?.at;
    r.toBall = at && (near || g || more || by || eyes > 0.01) ? { at, k, palm: near && near.left >= 0.12 ? 0.5 : 1, other: more, trunk, look: ball ?? at, eyes } : null;
  }
}

/** The ball between them all: where it is seen (scene). It goes to the hands that will have it, and away from them the way it leaves them. */
export class AirBall {
  private off: [number, number, number] = [0, 0, 0];
  private of: object | null = null;
  step(w: Air, men: Iterable<AirMan>, dt: number): V3 | null {
    const b = w.ball;
    if (!b || w.held) return null;
    // (Another ball: nothing of the last one.)
    if (b !== this.of) (this.of = b), (this.off = [0, 0, 0]);
    let best: { by: V3; k: number } | null = null;
    for (const m of men) if (m.pull && (!best || m.pull.k > best.k)) best = m.pull;
    // On its way in as far as he says; what is left of it afterwards is gone in a moment.
    const f = Math.exp(-dt * 14);
    for (const i of [0, 1, 2] as const) this.off[i] = best ? best.by[i] * best.k : this.off[i] * f;
    return [b.x - HALF + this.off[0], Math.max(0.12, b.z + this.off[1]), -b.y + this.off[2]];
  }
}
