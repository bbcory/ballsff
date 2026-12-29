/**
 * Big men: what the rules say about two of them (`stance` on a man in sim.ts) into how each is drawn (clips from
 * scripts/athlete/anim/arcade_post.py, pack nba-post). Only the drawing. Where the second man stands and his arms: post-contact.ts.
 */
import type { Move } from "@/components/rebuild/athlete/athlete-data";
import { has, ready } from "@/components/rebuild/athlete/packs";
import type { Ent } from "@/lib/rebuild/nba/play/sim";

/** The names Basketball gameplay gives them. "boxout", "boxed" and "wall" are drawn elsewhere. */
export type Stance = "screen" | "roll" | "pop" | "seal" | "boxout" | "boxed" | "wall" | "back" | "backed";
export const stanceOf = (e: Ent): Stance | null => (e as Ent & { stance?: Stance | null }).stance ?? null;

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

/**
 * Going up at a man whose ball is on the far side of him (a hook): how far he is carried (`x`, `z`, from where he stands) with the part that
 * would take him into the man left out. To either side he goes as before. `room`: how near their middles may come, or as near as they were. Feet.
 */
export function ownSide(ox: number, oz: number, x: number, z: number, mx: number, mz: number, bx: number, bz: number, room: number): [number, number] {
  const [ux, uz] = [ox - mx, oz - mz];
  const d = Math.hypot(ux, uz);
  // (Right on top of him there is no side; and a ball this side of the man, or level with him, has nobody in the way.)
  if (d < 0.3 || ((bx - mx) * ux + (bz - mz) * uz) / d > -0.2) return [x, z];
  const in_ = (x * ux + z * uz) / d;
  const short = Math.min(d, room) - (d + in_);
  return short > 0 ? [x + (ux / d) * short, z + (uz / d) * short] : [x, z];
}
