/**
 * Kicking by hand, the rules only (no screen yet): pull back like the throw, let go as the foot meets the ball.
 * A pull and a release become the same two numbers the meter gave (kick.ts KickInput), so a field goal is still decided by
 * fgGood, with no dice, and can be checked on another phone. Punt and kickoff add what kind of kick it is.
 *
 * Behind a switch that is off. Ranked and online keep the meter.
 */
import type { KickInput } from "./kick";

export const KICK_HAND = { on: false };

export interface Pull {
  /** The thumb from where it went down, in full pulls: right is positive. */
  x: number;
  /** The same, down the screen: 1 = pulled all the way back. */
  y: number;
  /** Let go this many seconds after the foot met the ball (below nothing: before). */
  late: number;
}

export const FEEL = {
  /** This near the moment is clean (seconds, either side). */
  clean: 0.03,
  /** From there to nothing clean at all. */
  worst: 0.15,
  /** A pull this far back is a full one: nobody pulls to the very end every time. */
  full: 0.94,
  /** Sideways thumb to aim: a touch off the middle is not a miss. */
  aim: 1.5,
  /** What a fully mistimed kick loses of its power, and how far it drifts (early to one side, late to the other). */
  power: 0.12,
  drift: 0.3,
} as const;

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));

/** 0 = clean contact, 1 = as bad as it gets. */
export const mistimed = (late: number) => clamp((Math.abs(late) - FEEL.clean) / (FEEL.worst - FEEL.clean), 0, 1);

/** Slingshot, as the throw: the ball goes opposite to the pull. */
export function strike(p: Pull): KickInput {
  const off = mistimed(p.late);
  return {
    power: clamp(p.y / FEEL.full, 0, 1) * (1 - FEEL.power * off),
    aim: clamp(-p.x * FEEL.aim + Math.sign(p.late) * FEEL.drift * off, -1, 1) || 0,
  };
}

export type PuntKind = "far" | "high" | "pin";
export interface Punt {
  /** Yards from the line of scrimmage to where it comes down. */
  gross: number;
  /** Seconds in the air. */
  hang: number;
  /** Yards brought back. */
  back: number;
  net: number;
  touchback: boolean;
  /** Where the other team starts, in yards from their own goal. */
  theirs: number;
}

/** `toGoal`: yards from the line of scrimmage to the goal line he is kicking toward. */
export function punt(kind: PuntKind, kpw: number, toGoal: number, k: KickInput): Punt {
  const best = 50 + (kpw - 80) * 0.3, off = Math.abs(clamp(k.aim, -1, 1)), shank = 1 - Math.max(0, off - 0.25) * 0.6;
  const power = clamp(k.power, 0, 1);
  const full = (24 + power * (best - 24)) * shank;
  const gross = Math.round(kind === "far" ? full : kind === "high" ? full - 9 : power * best * shank);
  const hang = Math.round((kind === "far" ? 3.8 : kind === "high" ? 4.8 : 4.3) * 10 + power * 4) / 10;
  if (gross >= toGoal) return { gross: toGoal, hang, back: 0, net: toGoal - 20, touchback: true, theirs: 20 };
  // The longer it outruns its own hang, the further it comes back. A pin is downed or fair caught.
  const back = kind === "pin" ? 0 : clamp(Math.round(gross * 0.55 - hang * 4.5), 0, toGoal - gross > 0 ? gross : 0);
  return { gross, hang, back, net: gross - back, touchback: false, theirs: toGoal - gross + back };
}

export type KickoffKind = "deep" | "squib";
export interface Kickoff {
  /** Yards it carries from the kicking team's 35, the roll of a squib included. */
  carry: number;
  hang: number;
  /** "short": it did not reach the landing zone (their 20) or went wide out of bounds. */
  end: "return" | "touchback" | "short";
  /** Where the other team starts, in yards from their own goal. */
  theirs: number;
}

/**
 * Today's NFL kickoff (2026 rulebook 6-1): into the end zone on the fly is a touchback to the 35; down in the landing zone and then
 * into the end zone, to the 20; short of the landing zone or out of bounds, 25 yards from the kick (their 40). A kickoff from the
 * 35 has 65 yards to the goal line. The onside kick is kick.ts's `onsideGood`.
 */
export function kickoff(kind: KickoffKind, kpw: number, k: KickInput): Kickoff {
  const power = clamp(k.power, 0, 1), leg = (kpw - 80) * 0.3;
  const hang = Math.round((kind === "squib" ? 2 : 3.4) * 10 + power * 8) / 10;
  if (Math.abs(k.aim) > 0.7) return { carry: Math.round(40 + power * 20), hang, end: "short", theirs: 40 };
  // A squib lands short and runs on.
  const air = (kind === "squib" ? 30 : 36) + power * (kind === "squib" ? 24 : 32) + leg, roll = kind === "squib" ? 8 : 2;
  const carry = Math.round(air + roll);
  if (air >= 65) return { carry: Math.round(air), hang, end: "touchback", theirs: 35 };
  if (carry < 45) return { carry, hang, end: "short", theirs: 40 };
  if (carry >= 65) return { carry, hang, end: "touchback", theirs: 20 };
  // Brought back: further for a long hang-less line drive, less for a squib nobody gets a run at.
  const back = Math.round(kind === "squib" ? 16 : 30 - hang * 1.2);
  return { carry, hang, end: "return", theirs: 65 - carry + back };
}
