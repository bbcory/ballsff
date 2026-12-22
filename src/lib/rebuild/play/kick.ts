/**
 * Jump In — kicking by hand. Two taps on a meter: one stops the aim needle,
 * one stops the power bar. What happens next is pure arithmetic on those two
 * numbers and the kicker's ratings (no dice), so a kick made on one phone can
 * be checked on another and a good kicker simply has more room for error.
 */

export interface KickInput {
  /** 0–1: where the power bar was stopped. */
  power: number;
  /** −1 to 1: where the aim needle was stopped (0 = dead center). */
  aim: number;
}

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));

/** The longest field goal this leg can make with a full bar. */
export const fgRange = (kpw: number) => clamp(56 + (kpw - 80) * 0.45, 46, 66);
/** How full the power bar has to be from this distance (over 1 = out of range). */
export const fgNeed = (dist: number, kpw: number) => clamp((dist - 15) / (fgRange(kpw) - 15), 0.12, 1.5);
/** How far off center the needle can be and still go through: shrinks with distance, grows with accuracy. */
export const fgWindow = (dist: number, kac: number) => clamp(0.5 - (dist - 20) * 0.0085 + (kac - 80) * 0.006, 0.07, 0.6);

export function fgGood(dist: number, kpw: number, kac: number, k: KickInput): { good: boolean; why: "good" | "short" | "wide left" | "wide right" } {
  if (!(k.power >= fgNeed(dist, kpw))) return { good: false, why: "short" };
  if (Math.abs(k.aim) > fgWindow(dist, kac)) return { good: false, why: k.aim < 0 ? "wide left" : "wide right" };
  return { good: true, why: "good" };
}

/**
 * A punt: gross yards from the bar (a full bar is the leg's best), minus what a needle off to the side costs
 * (a shank). The return is a flat few yards so the result is the same everywhere.
 */
export function puntNet(kpw: number, k: KickInput): number {
  const best = 50 + (kpw - 80) * 0.3;
  const gross = 24 + clamp(k.power, 0, 1) * (best - 24);
  const off = Math.abs(clamp(k.aim, -1, 1));
  return Math.round(gross * (1 - Math.max(0, off - 0.25) * 0.6) - 5);
}

/**
 * An onside kick by hand: the bar has to stop inside a narrow band (hard enough to hop, soft enough to stay close)
 * with the needle near the middle. Pure arithmetic like the rest; it is meant to be hard.
 */
export const ONSIDE = { lo: 0.49, hi: 0.61, aim: 0.14 } as const;
export const onsideGood = (k: KickInput) => k.power >= ONSIDE.lo && k.power <= ONSIDE.hi && Math.abs(k.aim) <= ONSIDE.aim;

/** The computer's kick (also what you get if the clock runs out on the meter): a decent, not perfect, strike. */
export function autoKick(roll: number, roll2: number): KickInput {
  return { power: 0.72 + roll * 0.28, aim: (roll2 - 0.5) * 0.7 };
}
