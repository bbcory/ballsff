/**
 * Free football as it is seen (rules: rebuild/play/air.ts): one man of it. He is told what the rules say, step by step, and has his body do that: which jump, how high he
 * is, his hands to the ball wherever it is, in to his chest when it is his, how he comes down. It decides nothing. Draw the ball where `ball()` says while it does.
 */
import type { Air, Man } from "@/lib/rebuild/play/air";
import { FIELD_W } from "@/lib/rebuild/play/design";
import { atHand, broughtIn, type Flying, type Hands, handsTo, helps, IN, letGo, type Man3, SNAP, type ToBall, type V3 } from "./in-the-air";

/** What it needs of a man in the picture (Rig). */
export interface Shown {
  up: number;
  toBall: ToBall | null;
  heading: number;
  readonly tall: number;
  readonly doing: string;
  show(id: string, o: { flip?: boolean; in?: number; out?: number; far?: number; speed?: number; ground?: { x: number; y: number; face: number } | null }): boolean;
  /** Shoulders (left, right) and chest, as they were drawn last. */
  joints(): { shoulders: [V3, V3]; chest: V3 };
}
const HALF = FIELD_W / 2;
const scene = (x: number, y: number, z: number): V3 => [x - HALF, z, -y];
const turned = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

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
  private nth = 0;
  private was: Hands | null = null;
  /** The last he reached for, and when. */
  private went: { h: Hands; t: number } | null = null;
  /** It is his: where it met his hands (from his chest), when, and with which hand. */
  private met: { at: V3; hand: V3 | null; t: number; one: 0 | 1 | null } | null = null;
  private shown: V3 | null = null;
  private upWas = 0;
  constructor(readonly id: string) {}

  /** Once a step, after the rules have gone on and before he is drawn. `events` = the words of this step. */
  step(r: Shown, m: Man, w: Air, events: readonly string[], dt = 1 / 60) {
    const rising = (m.up - this.upWas) / dt;
    r.up = this.upWas = m.up;
    for (const ev of events) {
      const [what, who, how] = ev.split(":");
      if (who !== this.id) continue;
      if (what === "up") this.leaves(r, m, how!);
      else if (what === "land") {
        // (Clean: the jump he is in comes down by itself. A dive is drawn to its end.)
        if (how === "stumble") r.show("ldTrip", { flip: this.nth % 2 === 1, in: 0.08, out: 0.25 });
        else if (how === "fall" && r.doing !== "auDive") r.show("ldBack", { in: 0.1, out: 0.3, speed: 1.35, ground: { x: m.x, y: m.y, face: r.heading } });
      } else if (what === "hands" && (how === "snap" || how === "pick") && w.ball) {
        const c = r.joints().chest, b = scene(w.ball.x, w.ball.y, w.ball.z);
        this.met = { at: [b[0] - c[0], b[1] - c[1], b[2] - c[2]], hand: null, t: w.t, one: this.was?.one ?? null };
      }
    }
    if (w.held !== this.id) this.met = null;
    this.hands(r, m, w, rising);
  }
  /** Where the ball is drawn while his hands bring it in (scene). Null: it is where the rules have it, or tucked away as ever. */
  ball(): V3 | null {
    return this.shown;
  }

  private leaves(r: Shown, m: Man, kind: string) {
    this.nth++;
    [this.was, this.went, this.met] = [null, null, null];
    const v = Math.hypot(m.vx, m.vy);
    if (kind === "dive") {
      // (Laid out on ground of his own, stretched to as far as the rules carry him.)
      const far = Math.max(0.8, Math.min(1.5, v / (2.6 * m.tall)));
      r.show("auDive", { in: 0.04, out: 0.3, far, ground: { x: m.x, y: m.y, face: m.dir } });
      return;
    }
    const j = jumpFor(m.leap?.speed ?? v, turned(Math.atan2(m.vx, m.vy) - m.dir), this.nth);
    r.show(j.id, { flip: j.flip, in: 0.05, out: 0.22 });
  }

  private hands(r: Shown, m: Man, w: Air, rising: number) {
    this.shown = null;
    const j = r.joints(), c = j.chest, H = r.tall, b = w.ball;
    const ahead = [Math.sin(r.heading), -Math.cos(r.heading)] as const;
    if (this.met) {
      const { t: since, one } = this.met, t = w.t - since - SNAP;
      // (In, and then his arms are the game's again: he has it tucked away.)
      const k = t < IN ? 1 : 1 - (t - IN) / 0.12;
      if (k > 0) {
        const his: Man3 = { shoulders: j.shoulders, v: [0, 0, 0], ahead, H };
        const hand = (this.met.hand ??= atHand(his, [this.met.at[0] + c[0], this.met.at[1] + c[1], this.met.at[2] + c[2]], one).map((x, i) => x - c[i]!) as unknown as V3);
        // Into his hands first, and with them to his chest.
        const u = Math.min(1, Math.max(0, 1 + t / SNAP)), from = hand.map((x, i) => x * u + this.met!.at[i]! * (1 - u)) as unknown as V3;
        const at = broughtIn([from[0] + c[0], from[1] + c[1], from[2] + c[2]], [0, 0, 0], [c[0] + ahead[0] * 0.17 * H, c[1] - 0.12 * H, c[2] + ahead[1] * 0.17 * H], t);
        // (The other hand comes to it on the way in.)
        const two = Math.min(1, Math.max(0, t / 0.14)) * k;
        r.toBall = { at, k: one === null ? [k, k] : one === 1 ? [two, k] : [k, two], palm: 1, trunk: [0, 0], look: at, eyes: Math.max(0, Math.min(1, 1 - t / 0.2)) };
        this.shown = at;
        return;
      }
      this.met = null;
    }
    const inAir = !!m.leap;
    const me: Man3 = { shoulders: j.shoulders, v: [m.vx, inAir ? rising : 0, -m.vy], ahead, H };
    const flying: Flying | null = b && !w.held && !w.dead ? { at: scene(b.x, b.y, b.z), v: [b.vx, b.vz, -b.vy], falls: true } : null;
    // On his feet he only reaches for what comes to his chest.
    const near = flying && m.down <= 0 && (inAir || flying.at[1] < 0.95 * H) ? handsTo(me, flying, this.was) : null;
    this.was = near;
    if (near) this.went = { h: near, t: w.t };
    // His eyes: on it all the way while he is up, more and more as it comes when he is not.
    const eyes = !flying ? 0 : inAir ? 1 : Math.max(0, Math.min(0.8, 1.6 - Math.hypot(flying.at[0] - c[0], flying.at[2] - c[2]) / 14));
    if (near && flying) {
      r.toBall = { at: near.at, k: near.k, palm: near.left < 0.12 ? 1 : 0.5, trunk: helps(me, near), look: flying.at, eyes };
      return;
    }
    // Gone by: his hands close where it was and fall away.
    const g = this.went && w.t - this.went.t < 0.27 ? this.went : null;
    if (g) {
      const k = letGo(w.t - g.t);
      r.toBall = { at: g.h.at, k: [g.h.k[0] * k, g.h.k[1] * k], palm: 1, trunk: [0, 0], look: flying?.at ?? g.h.at, eyes };
    } else r.toBall = flying && eyes > 0.01 ? { at: flying.at, k: [0, 0], palm: 0, trunk: [0, 0], look: flying.at, eyes } : null;
  }
}
