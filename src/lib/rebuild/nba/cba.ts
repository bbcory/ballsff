/**
 * Rebuild NBA — the league's money rules (salary cap, tax, aprons, exceptions, contract limits).
 * Real 2026-27 numbers (checked Dec 2026); every other season scales with that season's cap.
 * Pure numbers and small functions; who is over what is worked out in office.ts.
 * All money in $K.
 */
import { clamp } from "./types";

/** 2026-27 league numbers. */
export const BASE_SEASON = 2027;
export const BASE = {
  cap: 164_961,
  tax: 200_428,
  apron1: 209_015,
  apron2: 221_686,
  floor: 148_465,
  /** Mid-level exceptions: full (non-taxpayer), room, taxpayer. Bi-annual exception. */
  mle: 15_044,
  roomMle: 9_366,
  taxMle: 6_064,
  bae: 5_477,
} as const;

export interface Levels {
  cap: number;
  tax: number;
  apron1: number;
  apron2: number;
  floor: number;
  mle: number;
  roomMle: number;
  taxMle: number;
  bae: number;
}

/** Every line for a season, from that season's cap. */
export function levels(cap: number): Levels {
  const k = cap / BASE.cap;
  const r = (v: number) => Math.round(v * k);
  return { cap, tax: r(BASE.tax), apron1: r(BASE.apron1), apron2: r(BASE.apron2), floor: r(BASE.floor), mle: r(BASE.mle), roomMle: r(BASE.roomMle), taxMle: r(BASE.taxMle), bae: r(BASE.bae) };
}

/** The cap can't rise more than 10% a year; the app's league grows it 4–9%. */
export function nextCap(cap: number, roll: number): number {
  return Math.round((cap * (1.04 + clamp(roll, 0, 1) * 0.05)) / 10) * 10;
}

// ---------------------------------------------------------------- contract limits

/** Minimum salary by seasons of experience, as a share of the cap (from the 2025-26 scale). */
const MIN_SHARE = [0.00823, 0.01325, 0.01485, 0.01538, 0.01592, 0.01725, 0.01859, 0.01992, 0.02126, 0.02136, 0.0235];
export function minSalary(cap: number, exp: number): number {
  return Math.round(cap * MIN_SHARE[clamp(Math.floor(exp), 0, 10)]!);
}
/** A one-year minimum deal for a veteran only counts as a two-year veteran's minimum on the team's books (the league pays the rest). */
export function minCapHit(cap: number, exp: number, years: number): number {
  return years <= 1 && exp > 2 ? minSalary(cap, 2) : minSalary(cap, exp);
}

/** The most a player can sign for in year one: 25% of the cap (0–6 seasons), 30% (7–9), 35% (10+). */
export function maxShare(exp: number): number {
  return exp >= 10 ? 0.35 : exp >= 7 ? 0.3 : 0.25;
}
export function maxSalary(cap: number, exp: number): number {
  return Math.round(cap * maxShare(exp));
}
/** Supermax: a 7–9 year star who earned it (All-League, MVP or top defender) can get 35% from his own team. */
export const SUPERMAX_SHARE = 0.35;

/** Yearly raises: 8% of the first-year salary re-signing with full or early Bird rights, 5% otherwise. */
export const RAISE_BIRD = 0.08;
export const RAISE_OTHER = 0.05;
/** Longest deal: 5 seasons re-signing with full Bird rights, 4 otherwise. */
export const YEARS_BIRD = 5;
export const YEARS_OTHER = 4;

/** Salaries by season for a deal: first-year amount, length, flat raise as a share of year one. */
export function salaryRun(first: number, years: number, raise: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < years; i++) out.push(Math.round(first * (1 + raise * i)));
  return out;
}

/** First-round rookie scale: first-year salary as a share of the cap by pick (teams pay the usual 120% of scale). */
const ROOKIE_SHARE = [
  0.0891, 0.0797, 0.0716, 0.0646, 0.0585, 0.0531, 0.0485, 0.0444, 0.0408, 0.0388, 0.0368, 0.035, 0.0333, 0.0316, 0.03, 0.0285, 0.0271, 0.0257, 0.0246, 0.0236, 0.0227, 0.0217, 0.0209, 0.02, 0.0192,
  0.0186, 0.0181, 0.018, 0.0178, 0.0177,
];
/** Four seasons: two guaranteed, then two team options. The fourth-year jump is bigger for later picks. */
export function rookieScale(cap: number, pick: number): number[] {
  const i = clamp(pick, 1, 30) - 1;
  const y1 = Math.round(cap * ROOKIE_SHARE[i]!);
  const y2 = Math.round(y1 * 1.05);
  const y3 = Math.round(y2 * 1.048);
  const y4 = Math.round(y3 * (1.26 + (i / 29) * 0.54));
  return [y1, y2, y3, y4];
}
/** Second-round picks and undrafted rookies sign near the minimum. */
export const TWO_WAY_SHARE = 0.5;
export const twoWaySalary = (cap: number) => Math.round(minSalary(cap, 0) * TWO_WAY_SHARE);
/** A two-way player can be active for 50 NBA games; he doesn't count against the cap. */
export const TWO_WAY_GAMES = 50;
export const TWO_WAY_SLOTS = 3;
export const ROSTER_MAX = 15;
export const ROSTER_MIN = 14;
export const OFFSEASON_MAX = 21;

/** Qualifying offer that makes a player a restricted free agent (his team can match any offer). */
export function qualifyingOffer(lastSalary: number, cap: number, exp: number): number {
  return Math.max(Math.round(lastSalary * 1.25), minSalary(cap, exp) + 200);
}

// ---------------------------------------------------------------- tax

/**
 * Luxury tax bill for a payroll over the tax line. Brackets are 3.45% of the cap wide.
 * First-time payers: $1.00, $1.25, $3.50, $4.75 per dollar over, then +$0.50 a bracket.
 * Repeat payers (tax in three of the last four seasons): $3.00, $3.25, $5.50, $6.75, then +$0.50.
 */
export function taxBill(payroll: number, cap: number, repeater: boolean): number {
  const lv = levels(cap);
  let over = payroll - lv.tax;
  if (over <= 0) return 0;
  const width = Math.round(cap * 0.0345);
  const rates = repeater ? [3, 3.25, 5.5, 6.75] : [1, 1.25, 3.5, 4.75];
  let bill = 0;
  let i = 0;
  while (over > 0) {
    const rate = i < 4 ? rates[i]! : rates[3]! + 0.5 * (i - 3);
    const part = Math.min(over, width);
    bill += part * rate;
    over -= part;
    i++;
  }
  return Math.round(bill);
}

// ---------------------------------------------------------------- trades

/** Where a team's payroll sits after a move. Each step up takes tools away. */
export type CapZone = "room" | "over" | "tax" | "apron1" | "apron2";
export function zoneOf(payroll: number, lv: Levels): CapZone {
  if (payroll > lv.apron2) return "apron2";
  if (payroll > lv.apron1) return "apron1";
  if (payroll > lv.tax) return "tax";
  if (payroll > lv.cap) return "over";
  return "room";
}
export const ZONE_NAME: Record<CapZone, string> = { room: "Under the cap", over: "Over the cap", tax: "In the tax", apron1: "Over the first apron", apron2: "Over the second apron" };

/**
 * The most salary a team over the cap can take back in a trade for what it sends out.
 * Under the first apron: 200% + $250K of small outgoing salary, outgoing + a fixed step in the
 * middle, 125% + $250K of large outgoing salary. Over the first apron: no more than it sends out.
 */
export function incomingLimit(outgoing: number, cap: number, overApron1: boolean): number {
  if (overApron1) return outgoing;
  const k = cap / BASE.cap;
  const low = Math.round(8_277 * k);
  const high = Math.round(33_108 * k);
  if (outgoing <= low) return Math.round(outgoing * 2 + 250);
  if (outgoing <= high) return outgoing + low;
  return Math.round(outgoing * 1.25 + 250);
}

/** Cash, picks and timing limits. */
export const PICK_YEARS_OUT = 7;
/** Waived players can be paid over twice the years left plus one (the stretch), spreading the cap hit. */
export const stretchYears = (left: number) => left * 2 + 1;
/** A player signed as a free agent can't be traded for a while (about three months, or December 15). */
export const NEW_SIGNING_DAYS = 90;
/** Games a player must play to be up for the major awards. */
export const AWARD_GAMES = 65;

// ---------------------------------------------------------------- calendar (day 0 = October 1)

export const DAY = {
  /** Usual opening night and last day of the regular season in a generated schedule. */
  open: 20,
  close: 194,
  /** Trade restrictions lift for most offseason signings (December 15). */
  dec15: 75,
  /** 10-day contracts open (January 5), all contracts guarantee (January 10). */
  tenDay: 96,
  guarantee: 101,
  /** Trade deadline (first Thursday of February, about February 4). */
  deadline: 126,
  /** All-Star break (mid-February). */
  asgFrom: 134,
  asgTo: 139,
  /** Waived by March 1 = can play in the playoffs for a new team. */
  buyout: 151,
  playIn: 196,
  playoffs: 200,
} as const;

const MONTHS = ["Oct", "Nov", "Dec", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep"];
/** Calendar date for a day of a season (season = the year it ends). */
export function dateOf(season: number, day: number): Date {
  return new Date(Date.UTC(season - 1, 9, 1 + day));
}
export function dayOf(season: number, iso: string): number {
  return Math.round((Date.parse(iso.slice(0, 10) + "T00:00:00Z") - Date.UTC(season - 1, 9, 1)) / 86_400_000);
}
export function dateText(season: number, day: number, withDow = false): string {
  const d = dateOf(season, day);
  const m = MONTHS[(d.getUTCMonth() + 3) % 12]!;
  const dow = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d.getUTCDay()]!;
  return `${withDow ? dow + ", " : ""}${m} ${d.getUTCDate()}`;
}
export const seasonText = (season: number) => `${season - 1}-${String(season % 100).padStart(2, "0")}`;

// ---------------------------------------------------------------- plain-language rule cards

export interface RuleCard {
  k: string;
  title: string;
  body: string;
}
/** Shown on the cap desk: what each line means, in plain words, with this season's numbers filled in by the screen. */
export const RULES: RuleCard[] = [
  { k: "cap", title: "Salary cap", body: "A soft cap. You can go over it to keep your own players (Bird rights), to sign rookies and minimum deals, and with exceptions. Under it, you can sign anyone into the room you have." },
  { k: "floor", title: "Salary floor", body: "Payroll has to reach 90% of the cap by opening night. A team short of it pays the gap to the league." },
  { k: "tax", title: "Luxury tax line", body: "Every dollar over this line costs extra, and the rate climbs the further over you go. Pay it three years out of four and the rates jump (the repeater tax)." },
  { k: "apron1", title: "First apron", body: "Above it you can't take back more salary than you send out in a trade, can't sign a player bought out of a big contract, and can't acquire a player in a sign-and-trade. Using the full mid-level or bi-annual exception locks you under it for the season." },
  { k: "apron2", title: "Second apron", body: "Above it you lose the mid-level exception, can't combine contracts in a trade, can't send cash, and your first-round pick seven years out is frozen. Stay there and that pick drops to the end of the round." },
  { k: "bird", title: "Bird rights", body: "Three seasons with a team without clearing waivers or changing teams as a free agent gives full Bird rights: his team can go over the cap to re-sign him, up to his maximum, for five years with 8% raises. Two seasons = early Bird (up to 175% of his salary or the average salary). One = a 20% raise at most." },
  { k: "mle", title: "Mid-level exception", body: "The main way an over-the-cap team adds a free agent. Full: up to four years. Taxpayer: smaller, two years, and it locks you under the second apron. Room: for teams that used cap space, three years." },
  { k: "bae", title: "Bi-annual exception", body: "A smaller exception a team can use every other season, for deals up to two years. It locks you under the first apron." },
  { k: "min", title: "Minimum deals", body: "Any team can always sign a player for the minimum. A veteran on a one-year minimum only counts as a two-year veteran's salary on your books." },
  { k: "rookie", title: "Rookie scale", body: "First-round picks sign for a set amount by pick: two guaranteed seasons, then two team options. After year four he's a restricted free agent if you make the qualifying offer, which lets you match any offer." },
  { k: "twoway", title: "Two-way players", body: "Three extra slots for players who split time with your G League team. They can be active for 50 NBA games, don't count against the cap, and can't play in the playoffs unless you convert them to a standard deal." },
  { k: "trade", title: "Matching salaries", body: "Over the cap, the salary you take back in a trade is limited by what you send out: up to double for small deals, 125% for big ones. Over the first apron it can't be a dollar more." },
  { k: "stepien", title: "First-round picks", body: "You can trade picks up to seven drafts out, but you can't leave yourself without a first-round pick in back-to-back future drafts." },
  { k: "hardcap", title: "Hard cap", body: "Some moves lock your payroll under an apron for the rest of the season: taking back extra salary in a trade, using the full mid-level or bi-annual exception (first apron), using the taxpayer mid-level or combining salaries in a trade (second apron)." },
  { k: "stretch", title: "Waiving and stretching", body: "A waived player's guaranteed money stays on your books. Stretching spreads it over twice the years left plus one. Money that isn't guaranteed comes off the day you waive him." },
  { k: "max", title: "Maximum salary", body: "A player's first-year maximum depends on his service: 25% of the cap with 0–6 seasons, 30% with 7–9, 35% with 10 or more. A 7–9 year star who made All-League, MVP or top defender can get 35% from his own team (the supermax)." },
];
