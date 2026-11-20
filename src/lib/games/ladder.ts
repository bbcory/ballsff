/**
 * The 1v1 ladder (pure). Every ranked 1v1 result moves both players' ratings.
 * Tiers use the Player Card materials, Bronze up to Eclipse. Seasons are calendar
 * months in Eastern time: when a new month starts, each rating is pulled halfway
 * back toward the start value and the tier reached last season pays once.
 *
 * Ghost matches (playing someone's finished run) count at half weight.
 */

export const LADDER_START = 1000;
export const LADDER_FLOOR = 100;
/** New players move faster for their first matches so they find their tier quickly. */
const K_NEW = 40;
const K_SETTLED = 24;
const NEW_MATCHES = 10;

export type LadderTier = "bronze" | "silver" | "gold" | "emerald" | "sapphire" | "amethyst" | "diamond" | "eclipse";

export const LADDER_TIERS: ReadonlyArray<{ key: LadderTier; label: string; min: number; pay: number }> = [
  { key: "bronze", label: "Bronze", min: 0, pay: 0 },
  { key: "silver", label: "Silver", min: 950, pay: 50 },
  { key: "gold", label: "Gold", min: 1050, pay: 100 },
  { key: "emerald", label: "Emerald", min: 1150, pay: 200 },
  { key: "sapphire", label: "Sapphire", min: 1250, pay: 350 },
  { key: "amethyst", label: "Amethyst", min: 1375, pay: 500 },
  { key: "diamond", label: "Diamond", min: 1500, pay: 750 },
  { key: "eclipse", label: "Eclipse", min: 1650, pay: 1000 },
];

/** Matches needed in a season before its tier pays. */
export const SEASON_MIN_MATCHES = 5;

export function tierFor(rating: number) {
  let t = LADDER_TIERS[0]!;
  for (const x of LADDER_TIERS) if (rating >= x.min) t = x;
  return t;
}

export interface TierProgress {
  tier: (typeof LADDER_TIERS)[number];
  next: (typeof LADDER_TIERS)[number] | null;
  /** 0–1 of the way through this tier. */
  pct: number;
  toNext: number;
}

export function tierProgress(rating: number): TierProgress {
  const tier = tierFor(rating);
  const next = LADDER_TIERS[LADDER_TIERS.indexOf(tier) + 1] ?? null;
  if (!next) return { tier, next, pct: 1, toNext: 0 };
  const lo = Math.max(tier.min, LADDER_FLOOR);
  const span = Math.max(1, next.min - lo);
  return { tier, next, pct: Math.max(0, Math.min(1, (rating - lo) / span)), toNext: Math.max(0, next.min - rating) };
}

/** Chance A beats B. */
export function expected(a: number, b: number): number {
  return 1 / (1 + Math.pow(10, (b - a) / 400));
}

export interface RatedSide {
  rating: number;
  played: number;
}

/**
 * New ratings after one match. `score` is A's result: 1 win, 0.5 tie, 0 loss.
 * `weight` 1 for a live match, 0.5 for a ghost match. A win always gains at
 * least 1 and a loss always costs at least 1 (before the floor).
 */
export function rate(a: RatedSide, b: RatedSide, score: 0 | 0.5 | 1, weight = 1): { a: number; b: number; deltaA: number; deltaB: number } {
  const ea = expected(a.rating, b.rating);
  const k = (p: number) => (p < NEW_MATCHES ? K_NEW : K_SETTLED) * weight;
  const step = (kk: number, s: number, e: number) => {
    const raw = Math.round(kk * (s - e));
    if (s === 1) return Math.max(1, raw);
    if (s === 0) return Math.min(-1, raw);
    return raw;
  };
  const da = step(k(a.played), score, ea);
  const db = step(k(b.played), 1 - score, 1 - ea);
  const na = Math.max(LADDER_FLOOR, a.rating + da);
  const nb = Math.max(LADDER_FLOOR, b.rating + db);
  return { a: na, b: nb, deltaA: na - a.rating, deltaB: nb - b.rating };
}

/** Season key for a moment: the Eastern calendar month, "2026-11". */
export function seasonKey(now = Date.now()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit" }).format(new Date(now)).slice(0, 7);
}

export function seasonLabel(key: string): string {
  const [y, m] = key.split("-").map(Number);
  const names = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  return `${names[(m ?? 1) - 1] ?? ""} ${y ?? ""}`.trim();
}

/** Whole days left in the season (Eastern), at least 1 on the last day. */
export function seasonDaysLeft(now = Date.now()): number {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(now)).split("-").map(Number);
  const [y, m, d] = [parts[0] ?? 2026, parts[1] ?? 1, parts[2] ?? 1];
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return Math.max(1, last - d + 1);
}

/** A rating carried into a new season: halfway back to the start. */
export function carryOver(rating: number): number {
  return Math.round(LADDER_START + (rating - LADDER_START) / 2);
}

export interface LadderRow {
  season: string;
  rating: number;
  played: number;
  wins: number;
  peak: number;
  /** Matches this season. */
  season_played: number;
}

export function freshRow(season: string): LadderRow {
  return { season, rating: LADDER_START, played: 0, wins: 0, peak: LADDER_START, season_played: 0 };
}

/**
 * Bring a stored row into the current season. Returns the row to use now and,
 * when a season just closed for this player, what it pays (tier reached at the
 * end, only with enough matches).
 */
export function rollSeason(row: LadderRow | null, season: string): { row: LadderRow; closed: { season: string; tier: LadderTier; pay: number } | null } {
  if (!row) return { row: freshRow(season), closed: null };
  if (row.season === season) return { row, closed: null };
  const tier = tierFor(row.rating);
  const closed = row.season_played >= SEASON_MIN_MATCHES ? { season: row.season, tier: tier.key, pay: tier.pay } : null;
  const rating = carryOver(row.rating);
  return { row: { ...row, season, rating, peak: rating, season_played: 0 }, closed };
}

/**
 * Winner points: a 1v1 win pays for the first `perDay` wins a day, and at most
 * `perRival` of those against the same person, so two people can't farm each other.
 */
export function winPays(paidToday: number, paidVsRivalToday: number, perDay: number, perRival: number): boolean {
  return paidToday < perDay && paidVsRivalToday < perRival;
}
