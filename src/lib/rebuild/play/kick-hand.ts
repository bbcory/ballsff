/**
 * Kicking by hand, the rules only (no screen yet): pull back like the throw, let go as the foot meets the ball.
 * A pull and a release become the same two numbers the meter gave (kick.ts KickInput), so a field goal is still decided by
 * handFg, with no dice, and can be checked on another phone. Punt and kickoff add what kind of kick it is.
 *
 * On since Dec 30, 2026, new look only ("let me kick"). Ranked and online keep the meter.
 */
import { fgGood, type KickInput } from "./kick";

export const KICK_HAND = { on: true };
/** Every kickoff of his own team by hand in Gameday against the computer (kickoff-by-hand.tsx). On since Dec 31, 2026, new look only. Games begun before go on without. */
export const KICKOFF_HAND = { on: true };

/*
 * The words everybody uses for a kick by hand (screen, career, games, sound, the line of result).
 * A kick is asked for (KickAsk), made or handed to the coach's kicker (KickPlayed) and comes to a result (KickResult).
 */
export type KickKind = "fg" | "xp" | "punt" | "kickoff" | "onside";
export type KickChoice = PuntKind | KickoffKind;
/** An extra point is a field goal from here. */
export const XP_YARDS = 33;

export interface KickAsk {
  kind: KickKind;
  /** Field goal and extra point: the length of the kick. */
  dist: number;
  /** Punt: yards from the line to the goal he kicks toward. */
  toGoal: number;
  kpw: number;
  kac: number;
}

export interface KickPlayed {
  kind: KickKind;
  choice?: KickChoice;
  /** Pull and release as the thumb made them; null = "Sim it" or out of time: the coach's kicker, as before. */
  pull: Pull | null;
  /** What the pull came to; null with `pull`. */
  k: KickInput | null;
}

export interface KickResult {
  kind: KickKind;
  /** Field goal, extra point: through. Onside: the kickers got it back. */
  good: boolean;
  why: "good" | "short" | "wide left" | "wide right" | "punt" | "return" | "touchback" | "lost";
  /** Punt and kickoff: where the other team starts, in yards from their own goal. */
  theirs?: number;
  /** Punt: yards brought back (0 and no touchback: a fair catch, or downed). */
  back?: number;
  /** One line for the screen. */
  line: string;
}

/** What a kick made by hand comes to. No dice: the same on every phone. */
export function resultOf(ask: KickAsk, k: KickInput, choice?: KickChoice): KickResult {
  const { kind } = ask;
  if (kind === "fg" || kind === "xp") {
    const r = handFg(kind === "xp" ? XP_YARDS : ask.dist, ask.kpw, ask.kac, k);
    const line = r.good
      ? "IT'S GOOD"
      : r.why === "short"
        ? "SHORT"
        : r.why === "wide left"
          ? "WIDE LEFT"
          : "WIDE RIGHT";
    return { kind, good: r.good, why: r.why, line };
  }
  if (kind === "onside") {
    const good = handOnside(k);
    return { kind, good, why: good ? "good" : "lost", line: good ? "GOT IT BACK" : "THEIR BALL" };
  }
  if (kind === "punt") {
    const r = punt((choice ?? "far") as PuntKind, ask.kpw, ask.toGoal, k);
    return {
      kind,
      good: true,
      why: r.touchback ? "touchback" : "punt",
      theirs: r.theirs,
      back: r.back,
      line: r.touchback ? "TOUCHBACK" : `${r.gross}-YARD PUNT`,
    };
  }
  const r = kickoff((choice ?? "deep") as KickoffKind, ask.kpw, k);
  const line =
    r.end === "touchback"
      ? "TOUCHBACK"
      : r.end === "short"
        ? "TOO SHORT: THEIR 40"
        : `RETURNED TO THE ${r.theirs}`;
  return {
    kind,
    good: true,
    why: r.end,
    theirs: r.theirs,
    line,
  };
}

/** The screen's gesture: the ring closes on the ball in this many seconds, counted from when the pull is real. */
export const RING = { time: 1.1, start: 0.25, over: 0.15 } as const;

/** A thumb `dx`, `dy` from where it came down, `full` points being a full pull, let go `held` seconds after the pull was real. */
export function pullOf(dx: number, dy: number, full: number, held: number, ring: number = RING.time): Pull {
  return { x: clamp(dx / full, -1, 1), y: clamp(dy / full, 0, 1), late: held - ring };
}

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
export const mistimed = (late: number) =>
  clamp((Math.abs(late) - FEEL.clean) / (FEEL.worst - FEEL.clean), 0, 1);

/** Slingshot, as the throw: the ball goes opposite to the pull. */
export function strike(p: Pull): KickInput {
  const off = mistimed(p.late);
  return {
    power: clamp(p.y / FEEL.full, 0, 1) * (1 - FEEL.power * off),
    aim: clamp(-p.x * FEEL.aim + Math.sign(p.late) * FEEL.drift * off, -1, 1) || 0,
  };
}

/**
 * A field goal by hand: the farther, the less room to the side and in time (being late or early drifts it), a slope and no edge.
 * No dice: the same pull is the same kick, and a perfect one is good as far as his leg goes. The two-tap meter keeps its own rule (kick.ts).
 * Counted with thumbs that scatter: scripts/gameday/fg-hand-count.ts.
 */
export const LONG = { reach: 57, perRating: 0.5, from: 33, narrows: 0.05, rating: 0.012, full: 1.08 } as const;
/** As far as his leg goes, in yards of field goal. */
export const handRange = (kpw: number) => LONG.reach + (kpw - 80) * LONG.perRating;
export const handNeed = (dist: number, kpw: number) => clamp((dist - 15) / (handRange(kpw) - 15), 0.12, 1.5);
export const handWindow = (dist: number, kac: number) =>
  clamp((0.5 - (Math.min(dist, LONG.from) - 20) * 0.0085) * Math.exp(-Math.max(0, dist - LONG.from) * LONG.narrows) * (1 + (kac - 80) * LONG.rating), 0.03, 0.6);
export function handFg(dist: number, kpw: number, kac: number, k: KickInput): { good: boolean; why: "good" | "short" | "wide left" | "wide right" } {
  if (!(Math.min(1, k.power * LONG.full) >= handNeed(dist, kpw))) return { good: false, why: "short" };
  if (Math.abs(k.aim) > handWindow(dist, kac)) return { good: false, why: k.aim < 0 ? "wide left" : "wide right" };
  return { good: true, why: "good" };
}
/** Good or not: by hand his own rule, on the meter the meter's. The picture and the points both ask here, or it says "It's good" and there are none. */
export const fieldGoal = (byHand: boolean) => (byHand ? handFg : fgGood);
/** Before the pull, only where it says something: he can just get there, or he can't. */
export const rangeWord = (dist: number, kpw: number): string | undefined => {
  const need = handNeed(dist, kpw);
  return need > 1 ? "Too far for his leg" : need > 0.75 ? "Long, but he can get there" : undefined;
};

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
  const best = 50 + (kpw - 80) * 0.3,
    off = Math.abs(clamp(k.aim, -1, 1)),
    shank = 1 - Math.max(0, off - 0.25) * 0.6;
  const power = clamp(k.power, 0, 1);
  const full = (24 + power * (best - 24)) * shank;
  const gross = Math.round(
    kind === "far" ? full : kind === "high" ? full - 9 : power * best * shank,
  );
  const hang =
    Math.round((kind === "far" ? 3.8 : kind === "high" ? 4.8 : 4.3) * 10 + power * 4) / 10;
  if (gross >= toGoal)
    return { gross: toGoal, hang, back: 0, net: toGoal - 20, touchback: true, theirs: 20 };
  // The longer it outruns its own hang, the further it comes back. A pin is downed or fair caught.
  const back =
    kind === "pin"
      ? 0
      : clamp(Math.round(gross * 0.55 - hang * 4.5), 0, toGoal - gross > 0 ? gross : 0);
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
 * 35 has 65 yards to the goal line.
 *
 * Weighed against the kicker doing it (their start about the 31; scripts/gameday/kickoff-hand-count.ts): all the way is safe and gives
 * them the 35. Just short of that he has to run it out, a yard or two better if it is straight; the 20 is there for one that dies at
 * the goal line, and nobody hits that every time. A squib is no secret weapon either.
 */
export function kickoff(kind: KickoffKind, kpw: number, k: KickInput): Kickoff {
  const power = clamp(k.power, 0, 1),
    leg = (kpw - 80) * 0.3;
  const hang = Math.round((kind === "squib" ? 2 : 3.4) * 10 + power * 8) / 10;
  if (Math.abs(k.aim) > 0.7)
    return { carry: Math.round(40 + power * 20), hang, end: "short", theirs: 40 };
  // A squib lands short and runs on.
  const air = (kind === "squib" ? 30 : 36) + power * (kind === "squib" ? 24 : 32) + leg,
    roll = kind === "squib" ? 8 : 0.8;
  // (A squib dies before the end zone, however strong the leg.)
  const carry = kind === "squib" ? Math.min(62, Math.round(air + roll)) : Math.floor(air + roll);
  if (air >= 65) return { carry: Math.round(air), hang, end: "touchback", theirs: 35 };
  if (carry < 45) return { carry, hang, end: "short", theirs: 40 };
  if (carry >= 65) return { carry, hang, end: "touchback", theirs: 20 };
  // Brought back: further the longer it was in the air for nothing, and up the side it was kicked to when it wasn't straight.
  const back = Math.round((kind === "squib" ? 27 : 30.5 - hang * 1.2) + Math.max(0, Math.abs(k.aim) - 0.08) * 16);
  return { carry, hang, end: "return", theirs: 65 - carry + back };
}

/** The short one by hand: half a pull and dead straight. A good thumb gets about one in five back, an ordinary one about one in ten, as the kicker does. (The two-tap meter keeps kick.ts's `onsideGood`.) */
export const SHORT = { lo: 0.525, hi: 0.575, aim: 0.06 } as const;
export const handOnside = (k: KickInput) => k.power >= SHORT.lo && k.power <= SHORT.hi && Math.abs(k.aim) <= SHORT.aim;
