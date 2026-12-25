/**
 * Arcade football's knockout hits, drawn (pack nfl-knockouts, scripts/athlete/football/pk_knockouts.py). Which one it is comes with the
 * `ko:` event (play/ko.ts); here is only how it lies on the field: turned to where the hitter really came from, and cut short where the
 * man hit would land somewhere the rules did not put him. Pictures of a play that is over: nothing here goes back to the game.
 */
import { likeOf, has } from "@/components/rebuild/athlete/packs";

interface Ko {
  /** Where the hitter comes from as it is drawn: radians from straight ahead of the man hit, to his left. */
  from: number;
  /** Where the man hit ends up: to his left and ahead, in his own heights. */
  go: readonly [number, number];
  /** The hitter stays on his feet. */
  stands: boolean;
}
export const KNOCKOUTS: Readonly<Record<string, Ko>> = {
  koFlat: { from: 0, go: [0, -0.52], stands: true },
  koBlast: { from: 0, go: [0, -0.68], stands: true },
  koFold: { from: 0, go: [0, -0.72], stands: true },
  koSpin: { from: 1.48, go: [-0.52, -0.37], stands: true },
  koWheel: { from: 1.78, go: [0.7, -0.07], stands: false },
  koPinch: { from: 1.52, go: [0, -0.25], stands: false },
  koCatch: { from: 0.67, go: [-0.52, -0.42], stands: true },
  koBlind: { from: 1.39, go: [-0.66, 0], stands: true },
};
export interface KoEvent {
  name: string;
  by: string;
  on: string;
  second: string | null;
}
/** `ko:<name>:<hitter>:<man hit>:<second or ->:<low or high>` */
export function readKo(ev: string): KoEvent | null {
  const [k, name, by, on, second] = ev.split(":");
  return k === "ko" && name && by && on ? { name, by, on, second: second && second !== "-" ? second : null } : null;
}
/** The one to draw: it, or being flattened if it isn't here (or good enough) yet, or what that is like. */
export const koMove = (name: string) => (has(name, "nfl") && likeOf(name, "nfl") !== name ? name : has("koFlat", "nfl") ? "koFlat" : likeOf("koFlat", "nfl"));

/** How it lies. `from` = where the hitter is as the man hit sees it (0 ahead, + to his right), `x` and `y` = where he was hit (yards;
 *  y from the line, up the field), `los` = the line, yards from the offense's own goal, `tall` = his height in yards. */
export function koGround(name: string, at: { going: number; from: number; x: number; y: number; los: number; tall: number }): { flip: boolean; face: number; far: number } {
  const k = KNOCKOUTS[name];
  const flip = at.from > 0;
  if (!k) return { flip, face: at.going, far: 1 };
  const s = flip ? 1 : -1;
  const face = at.going + at.from - s * k.from;
  // (Made with the hitter on his left; the other way round everything to his left is to his right.)
  const left = k.go[0] * -s;
  const [sn, cs] = [Math.sin(face), Math.cos(face)];
  const dx = (-cs * left + sn * k.go[1]) * at.tall;
  const dy = (sn * left + cs * k.go[1]) * at.tall;
  // Never on past the spot, over a goal line, or out of bounds if he was in.
  let far = 1;
  const most = (from: number, by: number, low: number, high: number) => {
    const [lo, hi] = [Math.min(low, from), Math.max(high, from)];
    if (from + by > hi) far = Math.min(far, (hi - from) / by);
    if (from + by < lo) far = Math.min(far, (lo - from) / by);
  };
  most(at.x, dx, 0.8, 52.5);
  most(at.y, dy, -999, at.y + 0.35);
  most(at.y + at.los, dy, 0.8, 99.2);
  return { flip, face, far };
}
/** How a hitter who is still on his feet feels about it: one or the other, by who he is. */
export const koPride = (seed: number, when: number) => ((seed * 7 + when) % 5 < 3 ? "koFlex" : "koStare");
