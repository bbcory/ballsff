/**
 * Gameday ranked (pure): tiers and divisions, placement games, what a result is worth, who gets
 * matched with whom, and who won when the two phones don't both say so. The server uses these to
 * decide; the screens use them to explain. Seasons are calendar months in Eastern time, the same
 * months as the Games 1v1 ladder.
 */
export { seasonDaysLeft, seasonKey, seasonLabel } from "@/lib/games/ladder";

export type RankedSport = "nfl" | "nba";
export const RANKED_SPORTS: RankedSport[] = ["nfl", "nba"];

export const START = 1000;
export const FLOOR = 600;
/** Games before you get a rank: your first season, and every one after. */
export const PLACE_NEW = 5;
export const PLACE_BACK = 3;
/** Ranked games in a season before it pays anything. */
export const SEASON_MIN = 10;

export type TierKey = "bronze" | "silver" | "gold" | "platinum" | "diamond" | "elite";
export interface Tier {
  key: TierKey;
  label: string;
  /** Rating where it starts. */
  min: number;
  /** BB Points when a season ends here. */
  pay: number;
}
export const TIERS: readonly Tier[] = [
  { key: "bronze", label: "Bronze", min: 0, pay: 50 },
  { key: "silver", label: "Silver", min: 950, pay: 100 },
  { key: "gold", label: "Gold", min: 1100, pay: 200 },
  { key: "platinum", label: "Platinum", min: 1250, pay: 400 },
  { key: "diamond", label: "Diamond", min: 1400, pay: 700 },
  { key: "elite", label: "Elite", min: 1550, pay: 1000 },
];
export const CHAMPION_PAY = 1000;
/** A division is this much rating, shown as 0 to 100 points. */
const DIV = 50;
export const POINTS_PER = 100 / DIV;

export interface Rank {
  tier: TierKey;
  label: string;
  /** 3 is the lowest, 1 the highest. 0 in Elite, which has none. */
  div: 0 | 1 | 2 | 3;
  /** "Gold II" */
  name: string;
  /** Points into this division (Elite: points past where it starts, no ceiling). */
  points: number;
}
const ROMAN = ["", "I", "II", "III"];
export function rankOf(rating: number): Rank {
  let t = TIERS[0]!;
  for (const x of TIERS) if (rating >= x.min) t = x;
  if (t.key === "elite") return { tier: t.key, label: t.label, div: 0, name: t.label, points: Math.round((rating - t.min) * POINTS_PER) };
  // Bronze has no floor of its own, so its divisions count down from Silver.
  const base = t.key === "bronze" ? 800 : t.min;
  const step = Math.max(0, Math.min(2, Math.floor((rating - base) / DIV)));
  const div = (3 - step) as 1 | 2 | 3;
  return { tier: t.key, label: t.label, div, name: `${t.label} ${ROMAN[div]}`, points: Math.max(0, Math.min(99, Math.round((rating - base - step * DIV) * POINTS_PER))) };
}
/** Order of two ranks, for "you moved up". */
export const rankStep = (r: Rank) => TIERS.findIndex((t) => t.key === r.tier) * 3 + (r.div ? 3 - r.div : 0);

/** Where a new season starts you: halfway back to the middle. */
export const softReset = (rating: number) => Math.round(START + (rating - START) / 2);

// ---------------------------------------------------------------- what a result is worth

/** One point of team overall is worth this much rating when working out who should win. */
const PER_POINT = 12;
const MOST = 150;
/** How far a team gap tilts the game, as rating, for the side with `mine`. */
export const teamTilt = (mine: number, theirs: number) => Math.max(-MOST, Math.min(MOST, (mine - theirs) * PER_POINT));
/** Chance of winning, by the players' ratings and the teams they picked. */
export function winChance(me: { rating: number; power: number }, them: { rating: number; power: number }): number {
  return 1 / (1 + 10 ** ((them.rating - me.rating - teamTilt(me.power, them.power)) / 400));
}
/**
 * Rating gained or lost. A win you weren't expected to get (a tougher opponent, or a weaker team)
 * pays more; a loss with a stacked team costs more. Placement games move you further.
 */
export function ratingMove(me: { rating: number; power: number }, them: { rating: number; power: number }, outcome: 1 | 0 | 0.5, placing: boolean): number {
  const k = placing ? 72 : 32;
  const d = Math.round(k * (outcome - winChance(me, them)));
  if (outcome === 1) return Math.max(placing ? 10 : 4, d);
  if (outcome === 0) return Math.max(FLOOR - me.rating, Math.min(placing ? -10 : -4, d));
  return Math.max(FLOOR - me.rating, d);
}

// ---------------------------------------------------------------- finding someone

/** How far apart two ratings can be after waiting this many seconds. Past 45 seconds, anyone. */
export const windowAt = (seconds: number) => (seconds >= 45 ? Infinity : 75 + Math.max(0, seconds) * 8);
/** The longer wait of the two decides, so nobody sits forever next to someone who just arrived. */
export const canMeet = (a: { rating: number; waited: number }, b: { rating: number; waited: number }) => Math.abs(a.rating - b.rating) <= windowAt(Math.max(a.waited, b.waited));
/** Ranked games against the same person in one day before the queue stops pairing you. */
export const SAME_FOE_A_DAY = 5;

// ---------------------------------------------------------------- who won

/** The last a phone was heard from by the server, with the score it was showing. */
export interface Beat {
  at: number;
  s: [number, number];
}
/** What a phone said at the end: the final score, that the other phone left, or that this one is quitting. */
export interface Report {
  at: number;
  s: [number, number];
  /** "They left": only the server's own clock can make this a win. */
  left?: boolean | undefined;
  /** This player walked out. */
  quit?: boolean | undefined;
  /** This phone watched plays that don't add up to the score it was sent. */
  dispute?: boolean | undefined;
}
export type Verdict =
  | { done: false }
  /** Seat that won, or null for a tie. */
  | { done: true; winner: 0 | 1 | null; score: [number, number]; why: "final" | "forfeit" }
  /** Nobody's rank moves. */
  | { done: true; winner: null; score: null; why: "void" };

const VOID: Verdict = { done: true, winner: null, score: null, why: "void" };
/** Silent this long, a phone has left. */
export const GONE = 25_000;
/** How long one phone's word waits for the other's. */
export const ALONE = 45_000;
const lead = (s: [number, number]): 0 | 1 | null => (s[0] === s[1] ? null : s[0] > s[1] ? 0 : 1);

export function decide(m: { started: number; beats: [Beat | null, Beat | null]; reports: [Report | null, Report | null] }, now: number): Verdict {
  const [a, b] = m.reports;
  const seen = (i: 0 | 1) => m.beats[i]?.at ?? 0;
  // A phone's forfeit score keeps what was on the board.
  const forfeit = (winner: 0 | 1, s: [number, number]): Verdict => ({ done: true, winner, score: s, why: "forfeit" });
  if (a?.quit || b?.quit) {
    const out: 0 | 1 = a?.quit && (!b?.quit || a.at <= b.at) ? 0 : 1;
    const other = (1 - out) as 0 | 1;
    // Walking out after the other phone already has a final score doesn't rewrite the game.
    const fin = m.reports[other];
    if (fin && !fin.left && !fin.quit && !fin.dispute) return { done: true, winner: lead(fin.s), score: fin.s, why: "final" };
    return forfeit(other, m.reports[out]!.s);
  }
  if (a && b) {
    if (a.left && b.left) return VOID;
    if (a.dispute || b.dispute) return VOID;
    if (a.s[0] === b.s[0] && a.s[1] === b.s[1]) return { done: true, winner: lead(a.s), score: a.s, why: "final" };
    // One finished and the other gave up waiting: the finished score counts if they agree who was ahead.
    if (a.left !== b.left && lead(a.s) === lead(b.s)) return { done: true, winner: lead(a.s), score: a.left ? b.s : a.s, why: "final" };
    return VOID;
  }
  const one = a ?? b;
  if (one) {
    const i: 0 | 1 = a ? 0 : 1;
    const o = (1 - i) as 0 | 1;
    const quiet = now - Math.max(seen(o), 0);
    if (one.left) {
      // Never turned up at all: no game was played.
      if (!seen(o)) return now - m.started > GONE ? VOID : { done: false };
      if (quiet >= GONE) return forfeit(i, one.s);
      return { done: false };
    }
    if (now - one.at < ALONE) return { done: false };
    if (one.dispute) return VOID;
    const w = lead(one.s);
    // Saying you lost needs no second opinion.
    if (w === o) return { done: true, winner: w, score: one.s, why: "final" };
    const last = m.beats[o];
    if (!last) return VOID;
    // The other phone had it going the same way (or was gone well before the end).
    if (lead(last.s) !== o) return { done: true, winner: w, score: one.s, why: "final" };
    if (one.at - last.at >= GONE) return w === i ? forfeit(i, one.s) : VOID;
    return VOID;
  }
  // Nobody said anything: both phones have gone.
  const [x, y] = [seen(0), seen(1)];
  if (now - Math.max(x, y, m.started) > 5 * 60_000) {
    if (x && y && Math.abs(x - y) >= 45_000) return forfeit(x > y ? 0 : 1, m.beats[x > y ? 0 : 1]!.s);
    return VOID;
  }
  return { done: false };
}

// ---------------------------------------------------------------- seasons

/** The month Rebuild opens to everyone (and every one before it) is a preseason: ranked works, nothing is won. */
export const isPreseason = (season: string, launchMonth: string | null) => !launchMonth || season <= launchMonth;
export function monthBefore(season: string, back = 1): string {
  const [y, m] = season.split("-").map(Number) as [number, number];
  const n = y * 12 + (m - 1) - back;
  return `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, "0")}`;
}
export const seasonPay = (rating: number, champion: boolean) => TIERS.find((t) => t.key === rankOf(rating).tier)!.pay + (champion ? CHAMPION_PAY : 0);
export const CHAMPION_ITEM: Record<RankedSport, string> = { nfl: "title_gd_champ_nfl", nba: "title_gd_champ_nba" };
