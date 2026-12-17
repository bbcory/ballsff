/**
 * Fantasy common sense for the Post Agent (Cory, Dec 17 2026: posts featured a player on IR since week 6, a
 * "breakout" averaging 6 points and 4 over his last 3, and a trade built on a player who was hurt). Every post
 * picks from `postPool` (only players who are healthy and actually playing), and each kind of post adds its own
 * bar below. Pure; tested in tests/post-agent-sense.test.ts. Change a number only with a reason a fantasy
 * player would agree with.
 */
import type { LabPlayer } from "./lab";
import type { LabIntel } from "./lab-boards";

/** Any injury tag at all keeps a player out of posts: a "questionable" star in a trade or hype post reads badly the moment he's ruled out. */
export function cleanTag(injury: string | null | undefined) {
  const s = (injury ?? "").trim().toLowerCase();
  return s === "" || s === "healthy" || s === "active" || s === "act";
}

/** The weeks a player actually played (has a scored game), oldest first. */
export function playedWeeks(intel: LabIntel, id: string): number[] {
  return (intel.usage?.[id] ?? []).filter((w) => typeof w.ppr === "number").map((w) => w.w).sort((a, b) => a - b);
}

/**
 * Playing right now: no injury tag, and a game in one of the last two finished weeks (one can be a bye).
 * The second test catches players whose IR tag never made it into the feed.
 */
export function isActive(p: LabPlayer, intel: LabIntel): boolean {
  if (!cleanTag(p.injury)) return false;
  const last = intel.lastWeek;
  if (!last) return true;
  const w = playedWeeks(intel, p.id);
  return w.some((x) => x >= last - 1);
}

/** The pool every post picks from: healthy, playing, skill positions with a real sample. */
export function postPool(players: LabPlayer[], intel: LabIntel): LabPlayer[] {
  return players.filter((p) => ["QB", "RB", "WR", "TE"].includes(p.pos) && p.games >= 3 && isActive(p, intel));
}

/** Average PPR points over the last `n` games played. */
export function recentPpg(intel: LabIntel, id: string, n = 3): number | null {
  const pts = (intel.usage?.[id] ?? []).filter((w) => typeof w.ppr === "number").sort((a, b) => a.w - b.w).slice(-n).map((w) => w.ppr as number);
  return pts.length ? pts.reduce((a, b) => a + b, 0) / pts.length : null;
}

/** Roughly where a weekly fantasy starter begins in a 12-team PPR league (points per game). */
export const STARTER_PPG: Record<string, number> = { QB: 16, RB: 11, WR: 11, TE: 8 };
/** Position ranks a fantasy player would call "relevant" (startable or close to it in 12-team leagues). */
export const RELEVANT_RANK: Record<string, number> = { QB: 20, RB: 36, WR: 48, TE: 16 };

/** Every-week starters you never bench for a matchup (a "sit" list naming one reads as a joke). */
export const ELITE_RANK: Record<string, number> = { QB: 6, RB: 10, WR: 12, TE: 5 };
export const isElite = (p: LabPlayer) => p.posRank != null && p.posRank <= (ELITE_RANK[p.pos] ?? 0);

/** Someone fantasy players care about this week: a startable rank, or startable production lately. */
export function isRelevant(p: LabPlayer, intel: LabIntel): boolean {
  const cap = RELEVANT_RANK[p.pos] ?? 0, floor = STARTER_PPG[p.pos] ?? 99;
  const l3 = recentPpg(intel, p.id) ?? 0;
  return (p.posRank != null && p.posRank <= cap) || p.ppg >= floor || l3 >= floor;
}

/**
 * Bar for each kind of call. A breakout has to be happening now (the last three games beat his season and
 * reach starter level); a buy-low has to be a real starter having a rough patch; a sell-high has to be
 * producing right now. Returns why not, or null when the call makes sense.
 */
export function callProblem(call: string, p: LabPlayer, intel: LabIntel): string | null {
  const floor = STARTER_PPG[p.pos] ?? 99, l3 = recentPpg(intel, p.id), cap = RELEVANT_RANK[p.pos] ?? 0;
  if (l3 == null) return "no recent games";
  if (call === "breakout") {
    if (l3 < p.ppg + 1.5) return "his last 3 games aren't better than his season";
    if (l3 < floor) return "he isn't scoring like a starter yet";
    return null;
  }
  if (call === "buy_low") {
    if (p.ppg < floor) return "he hasn't been a starter this season";
    if (p.posRank == null || p.posRank > cap) return "not a startable rank";
    return null;
  }
  if (call === "sell_high") {
    if (l3 < floor || p.ppg < floor * 0.9) return "he isn't producing enough to sell high";
    return null;
  }
  return "not a call posts make";
}
