/**
 * What a post may say depends on WHEN it goes out (Dec 20, 2026). Pure, tested in tests/post-agent-timing.test.ts.
 *
 * Posts used to be written a day ahead. Monday's "Weekend winners" was written Sunday morning (and showed the
 * week before), a "breakout" take went out the day after the player's game with numbers from before it, and
 * "projected this week" was printed for games already played. Posts are now written a few hours ahead, and
 * every player in one is checked against two times: when the data was built and when the post goes out.
 *
 *  - upcoming:  his game kicks off well after the post goes out (45 minutes or more). Anything may be said,
 *               this week's game included.
 *  - done:      his game was over before the data was built, so his line is in it. His stats are current;
 *               nothing about "this week" (projection, matchup, start or sit) may be said.
 *  - unsettled: his game is on, or kicks off before the post goes out. His numbers will have changed by the
 *               time anyone reads it, so he is left out of anything about current form or value.
 *  - idle:      no game this week (a bye).
 */
import type { LabPlayer } from "./lab";

/** A game counts as over, with its stats in, this long after kickoff (overtime and the stat feed included). */
export const GAME_MS = 4.5 * 3_600_000;
/** A post can go out this late (post-agent lateWindowMs), and one landing minutes before a kickoff is about a game already on. */
export const POST_MARGIN_MS = 45 * 60_000;

export type GameState = "upcoming" | "done" | "unsettled" | "idle";
export interface Timing { /** When the snapshot's data was built. */ dataAt: number; /** When the post goes out. */ postAt: number }

/** A kickoff with a real time. The schedule feed parks unscheduled games at midnight Eastern. */
export function knownKickoff(iso: string | null | undefined): boolean {
  if (!iso) return false;
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(new Date(iso));
  const h = Number(parts.find((p) => p.type === "hour")?.value) % 24, m = Number(parts.find((p) => p.type === "minute")?.value);
  return !(h === 0 && m === 0);
}

/** When a game can be on: kickoff to kickoff + GAME_MS; a game with no time yet could be any time that day. */
export function gameWindow(kickoff: string | null | undefined): [number, number] | null {
  const k = kickoff ? Date.parse(kickoff) : NaN;
  if (!Number.isFinite(k)) return null;
  return knownKickoff(kickoff) ? [k, k + GAME_MS] : [k, k + 24 * 3_600_000 + GAME_MS];
}

export function gameState(p: Pick<LabPlayer, "kickoff">, t: Timing): GameState {
  const w = gameWindow(p.kickoff);
  if (!w) return "idle";
  if (w[0] > t.postAt + POST_MARGIN_MS) return "upcoming";
  if (w[1] <= t.dataAt) return "done";
  return "unsettled";
}

/** Players whose numbers will still be true when the post goes out. */
export const settledAt = <T extends Pick<LabPlayer, "kickoff">>(players: T[], t: Timing) => players.filter((p) => gameState(p, t) !== "unsettled");
/** Players whose game this week is still to come when the post goes out. */
export const upcomingAt = <T extends Pick<LabPlayer, "kickoff">>(players: T[], t: Timing) => players.filter((p) => gameState(p, t) === "upcoming");

const TEAM_ALIAS: Record<string, string> = { LAR: "LA", WSH: "WAS", JAC: "JAX" };
const key = (t: string | null | undefined) => { const u = (t ?? "").toUpperCase(); return TEAM_ALIAS[u] ?? u; };

interface WeekData { week: number; builtAt?: string; players: Array<Pick<LabPlayer, "team" | "kickoff">> }
interface WeekIntel { lastWeek?: number | null; games?: Array<{ week: number; home: string; away: string }> | null }

/** How much of the pool's week has been played in this data: games on the schedule, and games over. */
export function weekProgress(pool: WeekData, intel: WeekIntel, dataAt = Date.parse(pool.builtAt ?? "")): { games: number; done: number } {
  const kick = new Map<string, string>();
  for (const p of pool.players) if (p.kickoff) kick.set(key(p.team), p.kickoff);
  const games = (intel.games ?? []).filter((g) => g.week === pool.week);
  let done = 0;
  for (const g of games) {
    const w = gameWindow(kick.get(key(g.home)) ?? kick.get(key(g.away)));
    if (w && Number.isFinite(dataAt) && w[1] <= dataAt) done++;
  }
  return { games: games.length, done };
}

const before = (pool: WeekData, intel: WeekIntel) => Math.min(intel.lastWeek ?? pool.week - 1, pool.week - 1);

/**
 * The last week that is completely played in this data: the pool's own week once its last game is over and
 * its stats are in (Monday night until the Tuesday rollover), else the week before. Season-long numbers
 * ("through Week N") use this, so a week is never counted after one Thursday game.
 */
export function finishedWeek(pool: WeekData, intel: WeekIntel): number {
  const p = weekProgress(pool, intel);
  return p.games > 0 && p.done === p.games && (intel.lastWeek ?? 0) >= pool.week ? pool.week : before(pool, intel);
}

/**
 * The week a "this weekend" recap is about: the pool's week once most of its games are over (Sunday night on),
 * last week while nothing of this week has been played (Tuesday to Thursday), and null in between: Friday
 * and Saturday, last weekend is old news and this one hasn't happened.
 */
export function recapWeek(pool: WeekData, intel: WeekIntel): number | null {
  const p = weekProgress(pool, intel);
  if (p.games > 0 && p.done >= Math.ceil(p.games * 0.6) && (intel.lastWeek ?? 0) >= pool.week) return pool.week;
  return p.done === 0 ? before(pool, intel) : null;
}

/**
 * The week a full-week recap (the perfect lineup) is about: a week with every game played, and still the
 * latest one. Null while the next week is under way.
 */
export function fullRecapWeek(pool: WeekData, intel: WeekIntel): number | null {
  const p = weekProgress(pool, intel);
  const w = finishedWeek(pool, intel);
  return w === pool.week || p.done === 0 ? w : null;
}

/**
 * Players for a post that prints season numbers under a "through Week N" label. Mid-week some players have
 * this week's game in their numbers and some don't, so the post takes one group or the other and labels it
 * truthfully: whoever hasn't played yet (through last week), or, once most have, whoever has (through this week).
 */
export function seasonCohort<T extends Pick<LabPlayer, "kickoff">>(players: T[], pool: WeekData, intel: WeekIntel, t: Timing): { players: T[]; through: number } {
  const fin = finishedWeek(pool, intel);
  if (fin >= pool.week) return { players, through: fin };
  const state = new Map(players.map((p) => [p, gameState(p, t)] as const));
  const notYet = players.filter((p) => state.get(p) === "upcoming" || state.get(p) === "idle");
  const played = players.filter((p) => state.get(p) === "done" || state.get(p) === "idle");
  const best = played.length > notYet.length ? { players: played, through: pool.week } : { players: notYet, through: fin };
  // Mid-slate (Sunday evening, Thursday night) neither group is most of the league: a "top 8" drawn from a
  // handful of teams isn't one, so the post gets nobody and a different format runs.
  return best.players.length >= players.length * COHORT_SHARE ? best : { players: [], through: best.through };
}
/** A season-numbers post needs at least this share of the players in one group. */
export const COHORT_SHARE = 0.6;
