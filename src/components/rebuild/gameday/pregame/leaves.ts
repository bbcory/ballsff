/**
 * Career, after his last home game (GameAsk `lastHome`; new look only): him alone, from behind, on his way to the tunnel, everybody in the stands on their feet; he turns round
 * once, a hand up, and goes. Only a picture: the game is over and in the books. Drawn like the scene before a game (opening.tsx): a stand-in with the same men. Here is what both
 * sports share: when he walks, stops and turns, and a runner that shows it once and leaves its last picture standing.
 */
import { Opening, type Cue, type Shot } from "./opening";

/** Seconds: all of it; he stops; he has turned round; he turns back; he goes on. */
export const LEAVES = { all: 5.9, stop: 1.9, round: 2.45, back: 3.9, on: 4.35 } as const;
/** A tap this soon after it began (ms) was still meant for what was there before. */
export const STILL = 600;
/** No picture of it by then (a phone that can't draw the field, or one still loading it): the last card comes all the same. Seconds, not counting a pause. */
export const PATIENCE = 14;
/** Does he walk off now? Once, after his last home game, new look; and only with a field of his to walk on. */
export const walksOff = (o: { lastHome?: true | undefined; arcade: boolean; seen: boolean; stood: boolean }): boolean => !!o.lastHome && o.arcade && !o.seen && o.stood;
const smooth = (u: number) => {
  const k = Math.max(0, Math.min(1, u));
  return k * k * (3 - 2 * k);
};
/** Seconds he needs to come to a stop, and to be walking again. */
const EASE = 0.4;
const pace = (t: number) => (t < LEAVES.on ? 1 - smooth((t - LEAVES.stop + EASE) / EASE) : smooth((t - LEAVES.on) / EASE));
/** How far he has walked (in walking seconds), how fast he goes (1 = his walk), and how far he has turned round (0 to 1, and on to 2 as he turns back the same way). */
export function leavesAt(t: number): { gone: number; pace: number; turned: number } {
  let gone = 0;
  for (let s = 0; s < t; s += 1 / 120) gone += pace(s) / 120;
  return { gone, pace: pace(t), turned: smooth((t - LEAVES.stop) / (LEAVES.round - LEAVES.stop)) + smooth((t - LEAVES.back) / (LEAVES.on - LEAVES.back)) };
}

/** How near the camera has come (0 = where it began, 1 = he fills more than half the picture's height), slowly, as he turns round; it stays there as he goes. */
export const nearAt = (t: number) => smooth((t - LEAVES.stop + 0.3) / (LEAVES.back - LEAVES.stop));
/** His part of the picture's height at the nearest, and how high it looks (parts of him). */
export const FILLS = 0.6;
export const LOOKS = 0.68;
/** The light goes out on him: he is inside by then. */
export const darkAt = (t: number) => 0.97 * smooth((t - LEAVES.all + 0.95) / 0.8);

/** Shows one scene once, for as long as `of` is the same; after it (or if it can't be made) says so once, and draws its last picture on. */
export class Leaving<V, C> {
  private of: unknown = null;
  private show: Opening<V, C> | null = null;
  private shot: Shot<V, C> | null = null;
  /** True when it has drawn this picture. */
  frame(of: object | null | undefined, stage: { cue: (id: string, move: string, c: Cue) => void }, dt: number, make: () => Shot<V, C> | null, draw: (shot: Shot<V, C>, cam: C, cut: boolean, t: number) => void, done: () => void): boolean {
    if (!of) return ((this.of = this.show = this.shot = null), false);
    if (this.of !== of) {
      this.of = of;
      this.show = new Opening<V, C>(true);
      this.shot = make();
      const shot = this.shot;
      if (!this.show.begin(dt, true, () => (shot ? [shot] : null))) return (done(), false);
    }
    const { show, shot } = this;
    if (!shot || !show) return false;
    if (show.state === "on") {
      const p = show.next(dt);
      if (p) {
        draw(shot, shot.cam(p.t)!, p.cut, p.t);
        for (const c of p.cues) stage.cue(c.id, c.move, c);
        return true;
      }
      done();
    }
    shot.step(shot.T);
    draw(shot, shot.cam(shot.T)!, false, shot.T);
    return true;
  }
}
