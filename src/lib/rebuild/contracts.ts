/**
 * Rebuild — contracts and the salary cap. Pure.
 *
 * Money is stored in thousands of dollars ($K) so the numbers stay whole.
 * A contract is a few per-season arrays starting at season `s`:
 *   base[i] = base salary, pro[i] = signing-bonus proration, gtd[i] = guaranteed base.
 * Cap hit = base + proration. Proration and guaranteed base stay on the books
 * when a player is cut or traded away (that's "dead money").
 *
 * Real NFL rules kept: bonus proration over at most 5 years, acceleration on
 * release, the June 1 split (two a year), restructures, the rookie wage scale,
 * minimum salaries by experience, a hard cap that grows each year.
 * Simplified: no void years, no incentives, no offset language, an in-season
 * release frees the rest of this year's non-guaranteed base by weeks left.
 */
import type { Contract, Player, Pos } from "./types";

/** Real 2026 cap ($301.2M). */
export const CAP_2026 = 301_200;

export const REGULAR_WEEKS = 18;

/** Minimum base salary by accrued seasons, 2026 ($K). */
export function minSalary(exp: number): number {
  if (exp <= 0) return 885;
  if (exp === 1) return 1_030;
  if (exp === 2) return 1_105;
  if (exp === 3) return 1_180;
  if (exp <= 6) return 1_255;
  return 1_300;
}

/** Practice squad pay for a season ($K, counts against the cap). */
export const PS_PAY = 260;

export const fmtMoney = (k: number): string => {
  const m = k / 1000;
  const a = Math.abs(m);
  const s = a >= 100 ? a.toFixed(0) : a >= 10 ? a.toFixed(1) : a.toFixed(2);
  return `${m < 0 ? "−" : ""}$${s.includes(".") ? s.replace(/\.?0+$/, "") : s}M`;
};

export const idx = (c: Contract, season: number) => season - c.s;

export function yearsLeft(c: Contract | undefined, season: number): number {
  if (!c) return 0;
  return Math.max(0, c.base.length - idx(c, season));
}

/** Last season the deal covers. */
export const lastSeason = (c: Contract) => c.s + c.base.length - 1;

export function capHit(c: Contract | undefined, season: number): number {
  if (!c) return 0;
  const i = idx(c, season);
  if (i < 0 || i >= c.base.length) return 0;
  return (c.base[i] ?? 0) + (c.pro[i] ?? 0);
}

/** What a player costs against a team's cap this season (practice squad pay flat). */
export function playerCap(p: Player, season: number): number {
  if (p.st === "ps" && !p.k) return PS_PAY;
  return capHit(p.k, season);
}

export interface CutCost {
  /** Charged to this season after the release / next season (includes salary already paid this year). */
  now: number;
  /** Of `now`, salary he was already paid this season (spent either way — not real "dead" money). */
  paid: number;
  next: number;
  /** Cap space freed this season. */
  saved: number;
}

/**
 * What releasing a player costs. `weeksPlayed` = regular-season weeks already
 * paid (0 in the offseason); that share of base salary stays on the books.
 * `june1` splits the bonus acceleration: only this year's share counts now.
 */
export function cutCost(c: Contract | undefined, season: number, weeksPlayed = 0, june1 = false): CutCost {
  if (!c) return { now: 0, paid: 0, next: 0, saved: 0 };
  const i = Math.max(0, idx(c, season));
  const n = c.base.length;
  const paid = Math.min(1, weeksPlayed / REGULAR_WEEKS);
  const baseNow = c.base[i] ?? 0;
  const gtdNow = Math.min(baseNow, c.gtd[i] ?? 0);
  // This season: proration, guaranteed base, and base already paid stay.
  const keptBase = gtdNow + (baseNow - gtdNow) * paid;
  let futurePro = 0;
  let futureGtd = 0;
  for (let j = i + 1; j < n; j++) {
    futurePro += c.pro[j] ?? 0;
    futureGtd += c.gtd[j] ?? 0;
  }
  const proNow = c.pro[i] ?? 0;
  const now = proNow + keptBase + (june1 ? 0 : futurePro + futureGtd);
  const next = june1 ? futurePro + futureGtd : 0;
  const saved = Math.max(0, capHit(c, season) - now);
  const paidBase = (baseNow - gtdNow) * paid + gtdNow * paid;
  return { now: Math.round(now), paid: Math.round(Math.min(now, paidBase)), next: Math.round(next), saved: Math.round(saved) };
}

/** Dead money this team keeps if the player is traded away (only the bonus proration follows the old team). */
export function tradeDead(c: Contract | undefined, season: number): number {
  if (!c) return 0;
  const i = Math.max(0, idx(c, season));
  let t = 0;
  for (let j = i; j < c.base.length; j++) t += c.pro[j] ?? 0;
  return Math.round(t);
}

/**
 * Contract that moves with a traded or claimed player: proration is wiped (it
 * stayed with the old team) and this season's salary is cut to the weeks left
 * (`paidShare` = share of the season already paid by the old team).
 */
export function afterTrade(c: Contract, season: number, paidShare = 0): Contract {
  const i = Math.max(0, idx(c, season));
  const left = 1 - Math.max(0, Math.min(1, paidShare));
  const base = c.base.slice(i);
  const gtd = c.gtd.slice(i);
  if (base.length) {
    base[0] = Math.round((base[0] ?? 0) * left);
    gtd[0] = Math.round(Math.min(base[0] ?? 0, (gtd[0] ?? 0) * left));
  }
  const out: Contract = { s: season, base, pro: base.map(() => 0), gtd };
  if (c.rk) out.rk = 1;
  if (c.real) out.real = 1;
  return out;
}

/** This season's salary already paid when `paidShare` of the season is gone. */
export function paidSoFar(c: Contract | undefined, season: number, paidShare: number): number {
  if (!c) return 0;
  return Math.round((c.base[season - c.s] ?? 0) * Math.max(0, Math.min(1, paidShare)));
}

export interface Restructure {
  /** Base converted to bonus this season. */
  amount: number;
  /** Cap space freed this season. */
  saved: number;
  /** Extra cap charged in each later season. */
  later: number[];
}

/**
 * Turn this season's base salary (above the minimum) into a signing bonus
 * spread over the years left (max 5). Frees space now, costs it later.
 * Null when there's nothing worth converting or only one year is left.
 */
export function restructurePlan(p: Player, season: number, share = 1): Restructure | null {
  const c = p.k;
  if (!c) return null;
  const i = idx(c, season);
  const left = c.base.length - i;
  if (i < 0 || left < 2) return null;
  const amount = ((c.base[i] ?? 0) - minSalary(p.exp)) * share;
  if (amount < 2_000) return null;
  const n = Math.min(5, left);
  const per = amount / n;
  return { amount: Math.round(amount), saved: Math.round(amount - per), later: Array.from({ length: n - 1 }, () => Math.round(per)) };
}

export function applyRestructure(p: Player, season: number, share = 1): boolean {
  const plan = restructurePlan(p, season, share);
  const c = p.k;
  if (!plan || !c) return false;
  const i = idx(c, season);
  const n = Math.min(5, c.base.length - i);
  const per = plan.amount / n;
  const base = [...c.base];
  const pro = [...c.pro];
  const gtd = [...c.gtd];
  base[i] = (base[i] ?? 0) - plan.amount;
  gtd[i] = Math.min(gtd[i] ?? 0, base[i] ?? 0);
  for (let j = 0; j < n; j++) pro[i + j] = Math.round((pro[i + j] ?? 0) + per);
  p.k = { ...c, base, pro, gtd };
  return true;
}

// ---------------------------------------------------------------- building contracts

/** Rookie wage scale: average per year ($K) by overall pick, fitted to 2026 rookie deals. */
export function rookieApy(pick: number): number {
  if (pick <= 0) return 885;
  return Math.round(950 + 10_000 * Math.exp(-(pick - 1) / 9) + 3_400 * Math.exp(-(pick - 1) / 60));
}

/** Top of each position's market (average per year, $K) for an elite veteran, 2026. */
export const MARKET_TOP: Record<Pos, number> = {
  QB: 58_000,
  EDGE: 42_000,
  WR: 38_000,
  CB: 31_000,
  IDL: 32_000,
  OT: 28_000,
  IOL: 22_000,
  S: 21_000,
  LB: 21_000,
  TE: 19_000,
  RB: 19_000,
  K: 6_500,
  P: 4_200,
};

/**
 * What a veteran at this overall and age would sign for (average per year, $K).
 * Quarterbacks have a flat, expensive market (any starter gets paid); other
 * positions climb more steeply toward the top deal.
 */
/** Prices scale with the cap: a later league year's market is the 2026 one times cap growth. */
export const capScale = (cap: number) => cap / CAP_2026;

export function marketApy(pos: Pos, ovr: number, age: number, exp: number, scale = 1): number {
  const top = MARKET_TOP[pos];
  const floor = pos === "QB" ? 68 : 66;
  const x = Math.max(0, Math.min(1.05, (ovr - floor) / (95 - floor)));
  let v = top * Math.pow(x, pos === "QB" ? 0.9 : 1.3);
  if (age >= 31) v *= Math.max(0.55, 1 - 0.08 * (age - 30));
  return Math.max(minSalary(exp), Math.round(v * scale));
}

/** Spread a deal over `years` from `signedSeason`; returns the slice from `fromSeason` on. */
export function buildDeal(opts: { apy: number; years: number; guaranteed: number; signedSeason: number; fromSeason: number; minBase: number; bonusShare?: number; rookie?: boolean; real?: boolean }): Contract {
  const { apy, years, guaranteed, signedSeason, fromSeason, minBase } = opts;
  const total = apy * years;
  const bonus = Math.min(total * 0.45, guaranteed * (opts.bonusShare ?? 0.4));
  const proYears = Math.min(5, years);
  const per = bonus / proYears;
  const baseTotal = total - bonus;
  const base: number[] = [];
  const pro: number[] = [];
  const gtd: number[] = [];
  // Base rises about 5% a year (typical back-loading).
  const weights = Array.from({ length: years }, (_, k) => Math.pow(1.05, k));
  const wsum = weights.reduce((a, b) => a + b, 0);
  let gLeft = Math.max(0, guaranteed - bonus);
  for (let k = 0; k < years; k++) {
    const b = Math.max(minBase, (baseTotal * (weights[k] as number)) / wsum);
    base.push(Math.round(b));
    pro.push(Math.round(k < proYears ? per : 0));
    const g = Math.min(b, gLeft);
    gtd.push(Math.round(g));
    gLeft -= g;
  }
  const from = Math.max(0, fromSeason - signedSeason);
  const c: Contract = { s: fromSeason, base: base.slice(from), pro: pro.slice(from), gtd: gtd.slice(from) };
  if (!c.base.length) {
    c.base = [minBase];
    c.pro = [0];
    c.gtd = [0];
  }
  if (opts.rookie) c.rk = 1;
  if (opts.real) c.real = 1;
  return c;
}

/** One-year deal (in-season signings, street free agents). */
export function oneYear(season: number, base: number, guaranteed = 0): Contract {
  return { s: season, base: [Math.round(base)], pro: [0], gtd: [Math.round(guaranteed)] };
}

/** What a free agent asks for in-season: a one-year deal at a fraction of his market value. */
export function inSeasonAsk(p: Player, scale = 1): number {
  const m = marketApy(p.p, p.ovr, p.age, p.exp, scale);
  return Math.max(minSalary(p.exp), Math.round(m * 0.4));
}

/** Cap for a future season: grows 6–9% a year, seeded so a save always sees the same numbers. */
export function capFor(season: number, base = CAP_2026, baseSeason = 2026, seed = 0): number {
  let cap = base;
  for (let y = baseSeason + 1; y <= season; y++) {
    const r = (((seed ^ (y * 2654435761)) >>> 0) % 1000) / 1000;
    cap = Math.round(cap * (1.06 + 0.03 * r));
  }
  return cap;
}
