/**
 * Knockout (guillotine) league rules. Pure, client-safe — tested.
 *
 * No head-to-head: every week the lowest-scoring surviving team is knocked
 * out and its whole roster is released to waivers. The last teams standing
 * play a final week; the highest score wins the title.
 */

export interface KnockoutRules {
  /** Opening weeks with no cut, so early injuries don't end anyone's season. */
  graceWeeks: number;
  /** NFL week the finalists play for the title. */
  finalWeek: number;
  /** Teams left standing for the final week. */
  finalists: number;
  /** Trades are off by default — every pickup is earned on waivers. */
  tradesAllowed: boolean;
  /** Allow $0 waiver bids so broke survivors can still stream. */
  zeroBids: boolean;
}

export const DEFAULT_KNOCKOUT: KnockoutRules = {
  graceWeeks: 0,
  finalWeek: 17,
  finalists: 2,
  tradesAllowed: false,
  zeroBids: true,
};

export const KNOCKOUT_FAAB = 1000;
export const KNOCKOUT_BENCH = 3;

export function normalizeKnockout(json: unknown): KnockoutRules {
  const raw = (typeof json === "object" && json ? json : {}) as Partial<KnockoutRules>;
  const int = (n: unknown, lo: number, hi: number, d: number) => Math.min(hi, Math.max(lo, Math.floor(Number(n)) || d));
  return {
    graceWeeks: Math.min(4, Math.max(0, Math.floor(Number(raw.graceWeeks ?? 0)) || 0)),
    finalWeek: int(raw.finalWeek, 4, 18, DEFAULT_KNOCKOUT.finalWeek),
    finalists: int(raw.finalists, 1, 4, DEFAULT_KNOCKOUT.finalists),
    tradesAllowed: raw.tradesAllowed === true,
    zeroBids: raw.zeroBids !== false,
  };
}

/**
 * How many teams get cut each week. Cuts run from the first non-grace week to
 * the week before the final. Spare weeks become extra grace at the start;
 * too few weeks double up the earliest cuts.
 */
export function chopPlan(teamCount: number, rules: KnockoutRules): Map<number, number> {
  const plan = new Map<number, number>();
  const finalists = Math.min(rules.finalists, Math.max(1, teamCount));
  const cuts = Math.max(0, teamCount - finalists);
  const first = 1 + rules.graceWeeks;
  const weeks: number[] = [];
  for (let w = first; w < rules.finalWeek; w++) weeks.push(w);
  for (let w = 1; w <= rules.finalWeek; w++) plan.set(w, 0);
  if (!weeks.length || !cuts) return plan;
  if (cuts <= weeks.length) {
    for (const w of weeks.slice(weeks.length - cuts)) plan.set(w, 1);
  } else {
    const base = Math.floor(cuts / weeks.length);
    let extra = cuts - base * weeks.length;
    for (const w of weeks) plan.set(w, base + (extra-- > 0 ? 1 : 0));
  }
  return plan;
}

export interface ChopEntry {
  teamId: string;
  points: number;
  /** Highest single starter score this week. */
  bestStarter: number;
  bench: number;
  seasonPoints: number;
}

/**
 * Safest first, most endangered last. Ties for points fall to: highest-scoring
 * starter, then bench points, then season points (higher survives).
 */
export function rankForChop<T extends ChopEntry>(entries: T[]): T[] {
  const r = (n: number) => Math.round(n * 100);
  return [...entries].sort(
    (a, b) =>
      r(b.points) - r(a.points) ||
      r(b.bestStarter) - r(a.bestStarter) ||
      r(b.bench) - r(a.bench) ||
      r(b.seasonPoints) - r(a.seasonPoints) ||
      a.teamId.localeCompare(b.teamId),
  );
}

/** The teams the axe falls on, plus how far each was below the last survivor. */
export function pickEliminated<T extends ChopEntry>(entries: T[], cuts: number): Array<T & { margin: number }> {
  if (cuts <= 0 || entries.length <= 1) return [];
  const ranked = rankForChop(entries);
  const n = Math.min(cuts, ranked.length - 1);
  const safe = ranked[ranked.length - n - 1]!;
  return ranked.slice(ranked.length - n).map((t) => ({ ...t, margin: Math.round((safe.points - t.points) * 100) / 100 }));
}

export type ChopZone = "safe" | "danger" | "cut";

/** Live board zones: the projected cut and the next teams above it. */
export function chopZones(count: number, cuts: number, dangerSize = 3): ChopZone[] {
  return Array.from({ length: count }, (_, i) => {
    const fromBottom = count - i;
    if (cuts > 0 && fromBottom <= cuts) return "cut";
    if (cuts > 0 && fromBottom <= cuts + dangerSize) return "danger";
    return "safe";
  });
}

/** Bids allowed under knockout rules. */
export function knockoutBidOk(bid: number, balance: number, rules: KnockoutRules) {
  if (!Number.isFinite(bid) || bid < 0 || bid > balance) return false;
  return rules.zeroBids || bid >= 1;
}
