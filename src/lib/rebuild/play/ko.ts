/**
 * Arcade football: which knockout a hard hit looks like. Picture only. It is picked after the result of the down is set, from how the
 * two men met, with no dice, so it can't change a yard, a fumble or a tackle. The phone that runs the down picks it and the other
 * one is told (the `ko:` event), so both show the same one.
 *
 *   ko:<name>:<hitter>:<man hit>:<second tackler or ->:<low or high>
 *
 * A perfectly timed HIT with any speed in it is one, so is a clean, hard truck by the runner. Of the other tackles, only the hardest few.
 * How many a game: scripts/gameday/ko-count.ts.
 */
export type KoName = "koFlat" | "koBlast" | "koFold" | "koSpin" | "koWheel" | "koPinch" | "koCatch" | "koBlind" | "koTruck";
export interface KoMan {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Pounds. */
  wt: number;
}
export interface KoHit {
  by: KoMan;
  on: KoMan;
  /** Another tackler right there, if there is one. */
  second?: KoMan | undefined;
  /** He went in low (a dive). */
  low: boolean;
  /** A perfectly timed HIT, or a man flipped going over a tackler who stood up: a low bar. */
  big: boolean;
  /** The quarterback, with the ball still in his hand. */
  sack: boolean;
  /** Seconds since he caught it, if he did. */
  caught?: number | undefined;
}

/** How hard a hit has to be, by kind: how fast they came together (yards a second), and a little for weight. */
export const KO = { hard: 16.8, sack: 7, timed: 3, truck: 8, caught: 0.4, pound: 0.015 };

/** How fast the two came together (yards a second). */
export function closing(a: KoMan, b: KoMan): number {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const d = Math.hypot(dx, dy) || 1;
  return Math.max(0, ((a.vx - b.vx) * dx + (a.vy - b.vy) * dy) / d);
}
export const force = (by: KoMan, on: KoMan) => closing(by, on) + (by.wt - on.wt) * KO.pound;
/** The runner went clean through him: hard enough to send him flying? */
export const trucked = (runner: KoMan, tackler: KoMan) => force(runner, tackler) >= KO.truck;
export function koOf(h: KoHit): KoName | null {
  const { by, on } = h;
  if (force(by, on) < (h.big ? KO.timed : h.sack ? KO.sack : KO.hard)) return null;
  const [dx, dy] = [by.x - on.x, by.y - on.y];
  const d = Math.hypot(dx, dy) || 1;
  const speed = Math.hypot(on.vx, on.vy);
  // Where the hit comes from, as the man hit is facing: 1 = straight in front, -1 = from behind. (A passer faces the defense.)
  const front = h.sack ? dy / d : speed > 1 ? (dx * on.vx + dy * on.vy) / (d * speed) : 1;
  // (Passers throw right-handed here: a rusher from his left, or from the side or behind, is one he never saw.)
  if (h.sack && (front < 0.6 || dx / d < -0.34)) return "koBlind";
  if (h.caught !== undefined && h.caught <= KO.caught) return "koCatch";
  const s = h.second;
  if (s && ((s.x - on.x) * dx + (s.y - on.y) * dy) / d < -0.2) return "koPinch";
  if (front < 0.5) return h.low && speed > 5 ? "koWheel" : on.wt < 215 ? "koSpin" : by.wt - on.wt > 40 ? "koFold" : "koFlat";
  if (by.wt - on.wt > 40 && speed < 5) return "koFold";
  return closing(by, on) > 10 ? "koBlast" : "koFlat";
}
export const koWord = (name: KoName, id: string, on: string, second: string | undefined, low: boolean) => `ko:${name}:${id}:${on}:${second ?? "-"}:${low ? "low" : "high"}`;
/** The words over it, by knockout. Never about being hurt. */
export const KO_WORDS: Record<KoName, readonly string[]> = {
  koFlat: ["LEVELED!", "FLATTENED!"],
  koBlast: ["LIGHTS OUT!", "BOOM!"],
  koFold: ["FOLDED!", "TIMBER!"],
  koSpin: ["SPIN CYCLE!", "WHIRLED!"],
  koWheel: ["CARTWHEEL!", "UPENDED!"],
  koPinch: ["SANDWICHED!"],
  koCatch: ["NOT TODAY!", "LEVELED!"],
  koBlind: ["BLINDSIDED!", "SPECIAL DELIVERY!"],
  koTruck: ["TRUCKED!", "RUN OVER!"],
};
/** One of the words, the same on both phones: from who is in it, not from dice. */
export function koText(name: KoName, by: string, on: string): string {
  const w = KO_WORDS[name];
  let n = 0;
  for (const c of by + on) n = (n * 31 + c.charCodeAt(0)) >>> 0;
  return w[n % w.length]!;
}
