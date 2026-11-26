/**
 * Taxi Grade: how good a taxi-squad stash a player is. Pure, tested (taxi-grade.test.ts).
 *
 * This is NOT his dynasty value. A taxi spot is a free extra roster spot for someone who can't help you yet,
 * so the grade asks three things:
 *
 *   Upside (55%)        what he could be worth, on the same scale as rookie picks (dynasty.ts pickValue)
 *   Runway (25%)        how much time the spot buys: taxi seasons he has left, how long his position takes
 *                       to develop (QB and TE longest, RB shortest), and how young he is
 *   Free to hold (20%)  how little he would help your lineup today. A player who would start for you is a
 *                       poor use of a taxi spot however good he is: he gets a Promote verdict.
 *
 * Never fold in anything a league could not explain to a manager: every input is shown on the sheet.
 */
import { pickValue } from "./dynasty";

export interface TaxiInput {
  position: string;
  age: number | null;
  /** NFL seasons already played: 0 = rookie. */
  yearsExp: number | null;
  /** Dynasty trade-market value (superflex value in superflex leagues); null when the market has none for him. */
  value: number | null;
  /** His projection, and the lowest projection among this team's current starters in a spot he could fill (same unit). */
  proj: number | null;
  startBar: number | null;
  /** League rule: players may sit on the taxi squad through this many seasons of experience. */
  taxiMaxYears: number;
}

export type TaxiVerdict = "stash" | "promote" | "clock" | "cut";

export interface TaxiGrade {
  /** 0–100. */
  score: number;
  letter: string;
  upside: number;
  runway: number;
  free: number;
  verdict: TaxiVerdict;
  /** One plain line for the manager. */
  note: string;
  /** "a 2nd-round rookie pick" — his market value in pick terms; null when the market has no value for him. */
  pickLike: string | null;
  /** Seasons after this one he can still sit on the taxi squad. */
  seasonsLeft: number;
}

export const TAXI_WEIGHTS = { upside: 0.55, runway: 0.25, free: 0.2 } as const;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
/** A mid first-round rookie pick this spring: the top of the upside scale. */
const TOP = pickValue(1, 0.5, 0);
/** How long the position usually takes to pay off: patience is worth the most where development is slowest. */
const DEVELOP: Record<string, number> = { QB: 1, TE: 0.95, WR: 0.8, RB: 0.55 };
const ORD = ["1st", "2nd", "3rd", "4th", "5th"];

/** Upside 0–100 from market value, bent so a 2nd-round value still reads as strong (a straight line would bury everyone below a 1st). */
export function taxiUpside(value: number | null): number {
  if (value === null || !Number.isFinite(value)) return 20;
  return Math.round(100 * clamp(Math.pow(Math.max(0, value) / TOP, 0.42), 0, 1));
}

/** His value as the nearest mid-round rookie pick. */
export function pickLike(value: number | null): string | null {
  if (value === null || !Number.isFinite(value) || value <= 0) return null;
  if (value >= pickValue(1, 0.15, 0)) return "an early 1st-round rookie pick";
  for (let round = 1; round <= 5; round++) {
    // Halfway (in value) between this round's middle and the next round's middle.
    const floor = (pickValue(round, 0.5, 0) + pickValue(round + 1, 0.5, 0)) / 2;
    if (value >= floor) return `a ${ORD[round - 1]}-round rookie pick`;
  }
  return "less than a 5th-round rookie pick";
}

export function taxiLetter(score: number): string {
  const steps: [number, string][] = [[90, "A+"], [84, "A"], [79, "A-"], [74, "B+"], [68, "B"], [62, "B-"], [56, "C+"], [50, "C"], [44, "C-"], [35, "D"]];
  return steps.find(([min]) => score >= min)?.[1] ?? "F";
}

export function taxiGrade(p: TaxiInput): TaxiGrade {
  const max = Math.max(1, p.taxiMaxYears);
  const exp = p.yearsExp ?? max;
  const seasonsLeft = Math.max(0, max - exp);

  const upside = taxiUpside(p.value);

  const time = (seasonsLeft + 1) / (max + 1);
  const develop = DEVELOP[p.position] ?? 0.6;
  const youth = p.age === null ? 0.8 : p.age <= 21 ? 1 : p.age <= 22 ? 0.95 : p.age <= 23 ? 0.85 : p.age <= 24 ? 0.7 : 0.5;
  const runway = Math.round(100 * (0.45 * time + 0.35 * develop + 0.2 * youth));

  // How close he is to starting for this team today: 1 = as good as the weakest starter he could replace.
  const ready = p.proj !== null && p.startBar !== null && p.startBar > 0 ? Math.max(0, p.proj) / p.startBar : null;
  const free = ready === null ? 70 : Math.round(100 * clamp(1 - (ready - 0.45) / 0.55, 0, 1));

  const score = Math.round(TAXI_WEIGHTS.upside * upside + TAXI_WEIGHTS.runway * runway + TAXI_WEIGHTS.free * free);

  let verdict: TaxiVerdict = "stash";
  let note = "Keep him stashed.";
  if (ready !== null && ready >= 1) {
    verdict = "promote";
    note = "He'd start for you now. Promote him.";
  } else if (seasonsLeft === 0 && upside < 45) {
    verdict = "cut";
    note = "Last season he can sit here and the market isn't buying. Cut candidate.";
  } else if (upside < 30) {
    verdict = "cut";
    note = "Little value. This spot could hold someone better.";
  } else if (seasonsLeft === 0) {
    verdict = "clock";
    note = "Last season he can sit here. Decide on him before next year.";
  } else if (upside >= 75) note = "Top stash. Let him develop.";

  return { score, letter: taxiLetter(score), upside, runway, free, verdict, note, pickLike: pickLike(p.value), seasonsLeft };
}
