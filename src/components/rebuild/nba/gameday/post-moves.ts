/**
 * Big men: what the rules say about two of them (`stance` on a man in sim.ts) into how each is drawn (clips from
 * scripts/athlete/anim/arcade_post.py, pack nba-post). Only the drawing. Where the second man stands and his arms: post-contact.ts.
 */
import type { Move } from "@/components/rebuild/athlete/athlete-data";
import { has, ready } from "@/components/rebuild/athlete/packs";
import type { Ent } from "@/lib/rebuild/nba/play/sim";

/** The names Basketball gameplay gives them. "boxout", "boxed" and "wall" are drawn elsewhere. */
export type Stance = "screen" | "roll" | "pop" | "seal" | "boxout" | "boxed" | "wall" | "back" | "backed";
export const stanceOf = (e: Ent): Stance | null => e.stance || null;

/** The loops he goes about in for as long as it lasts (arcade-walk.ts knows which strides go with them), or null. `left`: the ball is in the
 *  left hand of the man he leans on. */
export function postLoops(e: Ent, ball: boolean, left: boolean): { handle?: string; guard?: string; stand?: Move; low?: boolean; hoops?: boolean } | null {
  const s = stanceOf(e);
  if (!s || e.shot || e.jump > 0 || !has("ps_back", "nba")) return null;
  if (s === "back" && ball) return { handle: "ps_set" };
  // (`hoops` off: a guard's busy hands would go over the two he has on his man, one of them up at his own forehead.)
  if (s === "backed") return { guard: left ? "ps_lean-" : "ps_lean", low: true, hoops: false };
  if (s === "screen" && !ball) return { stand: ready<Move>("ps_screen", "nba"), low: false };
  if (s === "seal" && !ball) return { stand: ready<Move>("ps_seal", "nba"), low: false };
  return null;
}

export const HOOKS: ReadonlySet<string> = new Set(["j_hookjump", "j_hooksweep"]);
/** Which of the two hooks, in a career game: the quick one off both feet or the big sweep. `u`: 0…1, the same on every phone. */
export const hookOf = (u: number): Move => (u < 0.5 ? "j_hookjump" : "j_hooksweep") as Move;

/** The ball is on the far side of the man (`m`) for somebody at `o`. */
export const beyond = (ox: number, oz: number, mx: number, mz: number, bx: number, bz: number) => (bx - mx) * (ox - mx) + (bz - mz) * (oz - mz) < -0.2 * Math.hypot(ox - mx, oz - mz);
/**
 * Going up at a man whose ball is on the far side of him (a hook): how far he is carried (`x`, `z`, from where he stands) with the part that
 * would take him into the man left out. To either side he goes as before. `room`: how near their middles may come, or as near as they were. Feet.
 */
export function ownSide(ox: number, oz: number, x: number, z: number, mx: number, mz: number, room: number): [number, number] {
  const [ux, uz] = [ox - mx, oz - mz];
  const d = Math.hypot(ux, uz);
  // (Right on top of him there is no side.)
  if (d < 0.3) return [x, z];
  const in_ = (x * ux + z * uz) / d;
  const short = Math.min(d, room) - (d + in_);
  return short > 0 ? [x + (ux / d) * short, z + (uz / d) * short] : [x, z];
}

/**
 * What one man has been in, frame by frame, and what comes out of it: the hop into a screen, the roll, and round the man on his back.
 * One for each man (player3d.ts).
 */
export class PostActs {
  private was: Stance | null = null;
  /** Seconds since he last had his back to the basket with a man on it. */
  private since = 9;
  private at: [number, number] | null = null;
  private readonly v: [number, number] = [0, 0];
  /** Which way round he goes till he faces where he is going (1 to his left, -1 to his right), or 0: the short way. */
  wheel = 0;

  /** Once a frame. What he begins now, from the waist up, or null. */
  step(e: Ent, dt: number): "ps_plant" | "ps_roll" | null {
    const s = stanceOf(e);
    this.since = s === "back" ? 0 : this.since + dt;
    if (this.since > 0.7) this.wheel = 0;
    const was = this.was;
    this.was = s;
    if (s === was || e.shot || e.jump > 0) return null;
    return s === "screen" ? "ps_plant" : s === "roll" ? "ps_roll" : null;
  }
  /** Just out of a post up: a shot or a move now is one off the man on his back. */
  get fresh() {
    return this.since < 0.25;
  }
  /** Off his man, the way the rules say (`post`). `hand`: the one the ball is in (1 right, -1 left). A drop step goes over the shoulder away from the
   *  ball, a spin over the other. */
  round(e: Ent, hand: number): "ps_drop" | "ps_spin" {
    const drop = e.post === "dropstep";
    this.wheel = drop ? hand : -hand;
    return drop ? "ps_drop" : "ps_spin";
  }
  /** Leaning on each other the rules move the two of them without a speed: how fast he really goes over the floor (feet a second), or null: as ever. */
  drift(e: Ent, dt: number): readonly [number, number] | null {
    const s = stanceOf(e), at = this.at;
    this.at = s === "back" || s === "backed" ? [e.x, e.y] : null;
    if (!this.at) return (this.v[0] = this.v[1] = 0), null;
    if (at && dt > 0) {
      const k = 1 - Math.exp(-dt * 9);
      const go = [(e.x - at[0]) / dt, (e.y - at[1]) / dt];
      // (Put somewhere else, by a whistle or a phone catching up, is not a step.)
      if (Math.hypot(go[0]!, go[1]!) < 20) for (const i of [0, 1] as const) this.v[i] += (go[i]! - this.v[i]) * k;
    }
    return this.v;
  }
}
/** How much higher he has to be for his hand to be on a ball `far` from him along the floor and `up` over his feet. `H`: how tall. */
export function across(far: number, up: number, H: number): number {
  const [arm, shoulder] = [0.45 * H, 0.8 * H];
  return up - 0.25 - shoulder - Math.sqrt(Math.max(0, arm * arm - far * far));
}
