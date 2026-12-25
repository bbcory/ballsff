/**
 * Career · Football: when he is on the field and why he isn't, for a man who doesn't play every snap. Pure and seeded.
 *
 * The coach has a share of the snaps in mind for him (`role.share`), and the total stays close to it. WHICH snaps is football: a
 * third-down back comes in on third down, a big one at the goal line, a pass rusher when they have to throw, and anybody sits for a
 * snap or two after a long run. A starter (95% and up) plays them all, until the game is long out of reach.
 * On only where the screen asks for it (`CareerSession` options): without it he is in or out for whole drives, as before.
 */
import type { FootballPos } from "@/lib/career/contract";
import { mixSeed } from "@/lib/games/rng";

export type Why = "turn" | "breather" | "third" | "early" | "short" | "passing" | "running" | "fumble" | "starter" | "blowout" | "depth";
export interface Spot {
  /** Which drive this is, and his side's margin. */
  drive: number;
  q: number;
  clock: number;
  down: number;
  togo: number;
  /** From the offense's own goal. */
  yl: number;
  margin: number;
}
/** What the coaches use him for, when it isn't everything. */
export type Use = "every" | "split" | "third" | "short" | "passrush" | "rundown" | "nickel" | "relief";

export function useOf(pos: FootballPos, share: number, seed: number): Use {
  if (share >= 0.95) return "every";
  if (pos === "QB") return "relief";
  const odd = mixSeed(seed, "use") % 2 === 1;
  if (pos === "RB") return share >= 0.45 ? "split" : odd ? "third" : "short";
  if (pos === "TE") return share >= 0.6 ? "split" : "short";
  if (pos === "WR") return share >= 0.6 ? "split" : "third";
  if (pos === "EDGE") return share >= 0.7 ? "split" : "passrush";
  if (pos === "LB") return share >= 0.7 ? "split" : "rundown";
  return share >= 0.7 ? "split" : "nickel";
}

const passing = (s: Spot) => (s.down === 3 && s.togo >= 4) || (s.down === 2 && s.togo >= 9) || ((s.q === 2 || s.q >= 4) && s.clock <= 120);
const short = (s: Spot) => (s.togo <= 2 && s.down >= 2) || s.yl >= 95;
/** How much this snap is his kind (above zero) or somebody else's (below). */
export function suits(use: Use, s: Spot): number {
  if (use === "third" || use === "passrush" || use === "nickel") return passing(s) ? 0.55 : -0.2;
  if (use === "short") return short(s) ? 0.6 : passing(s) ? -0.35 : -0.05;
  if (use === "rundown") return passing(s) ? -0.5 : 0.1;
  return 0;
}
/** Out of reach: the men who start sit, everybody else plays. */
const over = (s: Spot) => s.q >= 4 && ((Math.abs(s.margin) >= 28 && s.clock <= 480) || (Math.abs(s.margin) >= 21 && s.clock <= 240));

export class Rotation {
  readonly use: Use;
  /** His side's snaps so far, and the ones he was on for. */
  snaps = 0;
  on = 0;
  private in = false;
  private rest = 0;
  private benched = -1;
  private relief = -1;
  private reliefOn = false;
  constructor(
    private readonly pos: FootballPos,
    private readonly share: number,
    private readonly seed: number,
    private readonly trust: number,
  ) {
    this.use = useOf(pos, share, seed);
  }

  /** The next snap for his side of the ball: is he on for it, and if not, why? */
  next(s: Spot): Why | null {
    const why = this.pick(s);
    this.snaps++;
    if (!why) this.on++;
    this.in = !why;
    return why;
  }
  private pick(s: Spot): Why | null {
    if (this.share <= 0) return "depth";
    if (over(s)) return this.use === "every" ? "blowout" : null;
    if (this.benched === s.drive) return "fumble";
    this.benched = -1;
    if (this.rest > 0) return this.rest--, "breather";
    if (this.use === "every") return null;
    const owed = this.share * (this.snaps + 1) - this.on;
    if (this.use === "relief") {
      // A quarterback comes in for a whole drive or not at all.
      if (this.relief !== s.drive) [this.relief, this.reliefOn] = [s.drive, owed + (mixSeed(this.seed, `drive:${s.drive}`) % 100) / 50 > 2.4];
      return this.reliefOn ? null : "starter";
    }
    const fit = suits(this.use, s);
    // His kind of snap, what he is owed so far, and a little for staying as he is: nobody runs on and off every play.
    if (fit + owed * 0.24 + (this.in ? 0.2 : -0.2) > 0) return null;
    if (fit < 0) return this.use === "rundown" ? "passing" : this.use === "short" ? (passing(s) ? "passing" : "short") : this.use === "third" ? (this.pos === "RB" ? "third" : "early") : "running";
    return "turn";
  }

  /** What he just did, for the snaps after it. */
  did(r: { drive: number; /** Yards he ran with it. */ carried: number; lost: boolean }) {
    if (r.lost && this.pos !== "QB" && this.trust < 70) this.benched = r.drive;
    else if (r.carried >= 25 && this.pos !== "QB") this.rest = r.carried >= 45 ? 2 : 1;
  }
}

/** Why he sat, in the coach's words. */
export const WHY: Record<Why, string> = {
  turn: "The other man's turn. Yours is coming.",
  breather: "Catch your breath after that one.",
  third: "You're the third-down back. They're on early downs.",
  early: "You come in when they have to throw.",
  short: "You come in short of the sticks and at the goal line.",
  passing: "Passing down. They want another man out there.",
  running: "You come in when they have to throw.",
  fumble: "Coach sat you down for the rest of that drive. Hold on to the ball.",
  starter: "It's the starter's drive. Stay warm.",
  blowout: "It's over. Coach is resting his starters.",
  depth: "You're not in the plan today.",
};
