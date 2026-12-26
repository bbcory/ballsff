/**
 * Free football as it is seen (rules: rebuild/play/air.ts): one man of it. He is told what the rules say, step by step, and has his body do that: which jump, how high he
 * is, his hands to the ball wherever it is, in to his chest when it is his, how he comes down. It decides nothing. Draw the ball where `ball()` says while it does.
 */
import type { Air, Man } from "@/lib/rebuild/play/air";
import { FIELD_W } from "@/lib/rebuild/play/design";
import { atHand, broughtIn, type Flying, from, type Hands, handsTo, helps, IN, IN_LOW, letGo, type Man3, SNAP, type ToBall, type V3 } from "./in-the-air";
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
  /** When he pressed for the jump he is in, or was in last. */
  private left = -1;
  /** `nth` = how many times he has gone up before: which of two jumps comes next. */
  constructor(readonly id: string, private nth = 0) {}

  /** Once a picture, after the rules have gone on and before he is drawn. `events` = the words since the last one (up, hands, land); a landing another drawing has taken
   *  is left out. `other` = the man who is up there with him, if there is one. */
  step(r: Shown, m: Man, w: Air, events: readonly string[], dt = 1 / 60, other: Rival | null = null) {
    const rising = (m.up - this.upWas) / Math.max(dt, 1e-3);
    r.up = this.upWas = m.up;
    // (Seen in him, not heard: a press between two steps has no word that gets this far.)
    if (m.leap && m.leap.at !== this.left) (this.left = m.leap.at), this.leaves(r, m, m.leap.kind);
    for (const ev of events) {
      const [what, who, how] = ev.split(":");
      if (who !== this.id) continue;
      if (what === "land") {
        // (Clean: the jump he is in comes down by itself.)
        this.jump = null;
        if (how === "stumble") r.show("ldTrip", { flip: this.nth % 2 === 1, in: 0.08, out: 0.25 });
        else if (r.doing === "auDive") r.show("ldChest", { in: 0.05, out: 0.3 });
        else if (how === "fall") r.show("ldBack", { in: 0.1, out: 0.3, speed: 1.35, ground: { x: m.x, y: m.y, face: r.heading } });
      } else if (what === "hands" && w.ball) this.touches(r, w, how!);
    }
    if (w.held !== this.id) this.met = null;
    // Out of a bump and still up there: on with the jump where it is by now.
    if (this.jump && m.leap?.kind === "jump" && !r.doing && w.t - m.leap.at < 0.68) r.show(this.jump.id, { flip: this.jump.flip, in: 0.1, out: 0.22, from: (w.t - m.leap.at) / DRAWN });
    this.hands(r, m, w, rising, other);
  }
  /** Where the ball is drawn while his hands bring it in (scene). Null: it is where the rules have it, or tucked away as ever. */
  ball(): V3 | null {
    return this.shown;
  }

  private leaves(r: Shown, m: Man, kind: string) {
    this.nth++;
    [this.was, this.went, this.met, this.struck, this.jump] = [null, null, null, null, null];
    const v = Math.hypot(m.vx, m.vy), l = m.leap!;
    if (kind === "dive") {
      // (Set to his own time in the air, held until he is down. Out of a jump he only tips over: no push off the grass.)
      const over = ((l as { from?: number }).from ?? 0) > 0 ? 2 / DIVE : 0;
      r.show("auDive", { in: over ? 0.12 : 0.05, out: 0.25, hold: true, from: over, speed: Math.max(0.7, Math.min(2, ((DIVE / 30) * (1 - over)) / Math.max(0.2, l.len))) });
      return;
    }
    this.jump = jumpFor(m.leap?.speed ?? v, turned(Math.atan2(m.vx, m.vy) - m.dir), this.nth);
    r.show(this.jump.id, { flip: this.jump.flip, in: 0.05, out: 0.22 });
  }
  private touches(r: Shown, w: Air, how: string) {
    const j = r.joints(), c = j.chest, ball = w.ball!, b = scene(ball.x, ball.y, ball.z);
    if (how === "snap" || how === "pick") this.met = { at: [b[0] - c[0], b[1] - c[1], b[2] - c[2]], hand: null, t: w.t, one: this.was?.one ?? null, high: b[1] > j.shoulders[0][1] };
    else if (how === "swat") {
      // The hand that was after it; with both, the one on that side.
      const me: Man3 = { shoulders: j.shoulders, v: [0, 0, 0], ahead: [Math.sin(r.heading), -Math.cos(r.heading)], H: r.tall };
      this.struck = { h: { s: this.was?.one ?? (from(me, b).right > 0 ? 1 : 0), met: b, v: [ball.vx, ball.vz, -ball.vy] }, t: w.t };
    }
  }

  private hands(r: Shown, m: Man, w: Air, rising: number, other: Rival | null) {
    this.shown = null;
    const j = r.joints(), c = j.chest, H = r.tall, b = w.ball, inAir = !!m.leap;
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
        const at = broughtIn(p, [c[0] + ahead[0] * 0.17 * H, c[1] - 0.12 * H, c[2] + ahead[1] * 0.17 * H], t, high);
        // (The other hand comes to it on the way in.)
        const two = Math.min(1, Math.max(0, (t - (high ? 0.1 : 0)) / 0.14)) * k;
        r.toBall = { at, k: one === null ? [k, k] : one === 1 ? [two, k] : [k, two], palm: 1, trunk: [0, 0], look: at, eyes: Math.max(0, Math.min(1, 1.6 - t / 0.2)) };
        const e = k * k * (3 - 2 * k), h = r.hand;
        this.shown = [at[0] * e + h.x * (1 - e), at[1] * e + h.y * (1 - e), at[2] * e + h.z * (1 - e)];
        return;
      }
      this.met = null;
    }
    const flying: Flying | null = b && !w.held && !w.dead ? { at: scene(b.x, b.y, b.z), v: [b.vx, b.vz, -b.vy], falls: true } : null;
    // On his feet he only reaches for what comes to his chest.
    const near = flying && m.down <= 0 && (inAir || flying.at[1] < 0.95 * H) ? handsTo(me, flying, this.was) : null;
    this.was = near;
    if (near) this.went = { h: near, t: w.t };
    // His eyes: on it all the way while he is up, more and more as it comes when he is not.
    const eyes = !flying ? 0 : inAir ? 1 : Math.max(0, Math.min(0.8, 1.6 - Math.hypot(flying.at[0] - c[0], flying.at[2] - c[2]) / 14));
    // Gone by: his hands close where it was and fall away.
    const g = !near && this.went && w.t - this.went.t < 0.27 ? this.went : null, gone = g ? letGo(w.t - g.t) : 0;
    const k: [number, number] = near ? [near.k[0], near.k[1]] : g ? [g.h.k[0] * gone, g.h.k[1] * gone] : [0, 0];
    // The stroke of a hand that knocked it away; and the man beside him, for the arm that has nothing to do.
    const hit = this.struck && follow(me, this.struck.h, w.t - this.struck.t), by = inAir && other ? beside(me, m.up, other, k) : null;
    const more = hit ? { s: this.struck!.h.s, ...hit } : by?.arm ? { ...by.arm, palm: 0.4 } : null;
    if (this.struck && !hit) this.struck = null;
    const trunk: [number, number] = near ? helps(me, near) : [0, 0];
    if (by) (trunk[0] += by.trunk[0]), (trunk[1] += by.trunk[1]);
    const at = near?.at ?? g?.h.at ?? flying?.at ?? more?.at;
    r.toBall = at && (near || g || more || by || eyes > 0.01) ? { at, k, palm: near && near.left >= 0.12 ? 0.5 : 1, other: more, trunk, look: flying?.at ?? at, eyes } : null;
  }
}
