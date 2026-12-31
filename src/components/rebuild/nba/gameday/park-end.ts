/**
 * The end of a game at the Park, new look (Shore, Old Gym, Cage): the same moment as inside (night-end.ts), the winners round the man who decided it. What is different out
 * here: there may be one winner or three of them, and the card after it is as wide as its words.
 */
import type { Man, NightEnd } from "./night-end";

/** How far the picture stays off them (1 = a career game's): so many winners. Far enough that arms thrown up in a jump stay in it. */
export const backFor = (winners: number): number => (winners <= 1 ? 1 : winners <= 3 ? 1.15 : 1.3);
/** How far the picture moves over (of its width) so that they stand in the middle of what the card leaves free. */
export const besideCard = (card: number, wide: number): number => Math.min(0.225, Math.max(0, card) / Math.max(1, wide) / 2);

/** Seconds of them walking that are looked at before the picture is chosen, and how near to the line of sight nobody may come (feet). */
const [LOOK, CLEAR] = [4, 3.6];
/**
 * Where the picture goes at the Park: as inside, but outside there are few men and one of the losers may stand right between it and the winner, or walk by before it. So
 * the whole walk is gone through once beforehand (`walks`: the same scene again, which nobody sees), and it looks from where nobody gets in the way; never from behind the basket.
 */
export function parkEye(night: NightEnd, walks: NightEnd, men: readonly Man[], from: readonly [number, number]): ReturnType<NightEnd["seen"]> {
  const s = night.seen(from, backFor(men.filter((m) => m.won).length)), [x, , z] = s.look, far = Math.hypot(s.at[0] - x, s.at[2] - z), a0 = Math.atan2(from[0] - x, from[1] - z);
  const seen: [number, number][] = [];
  for (let i = 0; i < LOOK * 30; i++) {
    const d = walks.step(men, 1 / 30);
    if (i % 5 === 0) men.forEach((m, k) => !m.won && seen.push([m.x + d[k]!.x - x, m.z + d[k]!.z - z]));
  }
  let [best, least] = [a0, 1e9];
  for (let k = -1.2; k <= 1.21; k += 0.1) {
    const a = a0 + k, [ux, uz] = [Math.sin(a), Math.cos(a)];
    if (uz < 0.3) continue;
    let cost = Math.abs(k) * 1.5;
    for (const [px, pz] of seen) {
      const along = px * ux + pz * uz, off = Math.abs(px * uz - pz * ux);
      if (along > 1 && along < far + 3) cost += Math.max(0, 1 - off / CLEAR) * (1 + (2 * along) / far);
    }
    if (cost < least) [least, best] = [cost, a];
  }
  return { at: [x + Math.sin(best) * far, s.at[1], z + Math.cos(best) * far], look: s.look };
}
