/**
 * Two optional taxi squad rules a dynasty commissioner can turn on (Dec 10, 2026, Cory: "some
 * leagues make it where you have a limited number of taxi changes in season"). Pure, tested in
 * tests/taxi-moves.test.ts. Storage and the checks at each move: taxi-moves.server.ts.
 *
 *   Move limit   Each team gets N taxi moves during the season. A move is one player going on
 *                or coming off taxi; promoting one player and stashing another in the same swap
 *                is ONE move. The offseason is free. The count restarts every season.
 *   No return    A player a team moved up from its taxi squad can't go back on that team's taxi.
 *                Another team that gets him later starts clean.
 *
 * Counting only happens while a rule is on, so turning a rule on mid-season never reaches back
 * and charges teams for moves they made under the old rules.
 */
import type { DynastyRules } from "./dynasty";

export interface TaxiLog {
  /** season -> team id -> moves used in season. */
  moves: Record<string, Record<string, number>>;
  /** "teamId:playerId" -> the day he was moved up (YYYY-MM-DD). */
  promoted: Record<string, string>;
}
export const emptyTaxiLog = (): TaxiLog => ({ moves: {}, promoted: {} });

export function normalizeTaxiLog(raw: unknown): TaxiLog {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<TaxiLog>;
  return { moves: r.moves && typeof r.moves === "object" ? r.moves : {}, promoted: r.promoted && typeof r.promoted === "object" ? r.promoted : {} };
}

type MoveRules = Pick<DynastyRules, "taxiMovesPerSeason" | "taxiNoReturn">;
export interface TaxiMove { season: number; teamId: string; inSeason: boolean; /** Players going onto taxi. */ stash: string[]; /** Players coming off taxi. */ promote: string[] }

/** How many moves a set of changes costs: a promote paired with a stash is one swap. */
export const moveCost = (m: Pick<TaxiMove, "stash" | "promote">) => Math.max(m.stash.length, m.promote.length);
export const movesUsed = (log: TaxiLog, season: number, teamId: string) => Math.max(0, Math.floor(Number(log.moves[String(season)]?.[teamId]) || 0));
/** Moves a team has left this season; null when the league has no limit. */
export const movesLeft = (rules: MoveRules, log: TaxiLog, season: number, teamId: string): number | null =>
  rules.taxiMovesPerSeason > 0 ? Math.max(0, rules.taxiMovesPerSeason - movesUsed(log, season, teamId)) : null;
export const wasPromoted = (log: TaxiLog, teamId: string, playerId: string) => Boolean(log.promoted[`${teamId}:${playerId}`]);

/** Why this move isn't allowed, in words for the manager; null when it is. `nameOf` turns a player id into his name. */
export function checkTaxiMove(rules: MoveRules, log: TaxiLog, m: TaxiMove, nameOf: (playerId: string) => string = () => "He"): string | null {
  if (rules.taxiNoReturn) {
    const back = m.stash.find((id) => wasPromoted(log, m.teamId, id));
    if (back) return `${nameOf(back)} was already moved up from your taxi squad. In this league a player who comes off taxi can't go back on it.`;
  }
  if (rules.taxiMovesPerSeason > 0 && m.inSeason) {
    const left = movesLeft(rules, log, m.season, m.teamId)!;
    const cost = moveCost(m);
    if (cost > left) {
      const n = rules.taxiMovesPerSeason;
      return left === 0
        ? `Your team has used all ${n} of its taxi move${n === 1 ? "" : "s"} for this season. Taxi moves are free again in the offseason.`
        : `That takes ${cost} taxi moves and your team has ${left} left this season (the league allows ${n}).`;
    }
  }
  return null;
}

/** The log after a move that went through. Only writes what the league's current rules need. */
export function recordTaxiMove(rules: MoveRules, log: TaxiLog, m: TaxiMove, day: string): TaxiLog {
  const next: TaxiLog = { moves: { ...log.moves }, promoted: { ...log.promoted } };
  if (rules.taxiMovesPerSeason > 0 && m.inSeason && moveCost(m) > 0) {
    const s = String(m.season);
    next.moves[s] = { ...(next.moves[s] ?? {}), [m.teamId]: movesUsed(log, m.season, m.teamId) + moveCost(m) };
  }
  if (rules.taxiNoReturn) for (const id of m.promote) next.promoted[`${m.teamId}:${id}`] = day;
  // Keep the file small: only the two most recent seasons of counts, and the newest 800 promotions.
  const seasons = Object.keys(next.moves).sort();
  for (const old of seasons.slice(0, Math.max(0, seasons.length - 2))) delete next.moves[old];
  const keys = Object.keys(next.promoted);
  if (keys.length > 800) for (const k of keys.sort((a, b) => next.promoted[a]!.localeCompare(next.promoted[b]!)).slice(0, keys.length - 800)) delete next.promoted[k];
  return next;
}

/** One line for the taxi screen: how many moves are left, or null when there is no limit to show. */
export function movesLine(rules: MoveRules, log: TaxiLog, season: number, teamId: string, inSeason: boolean): string | null {
  if (!(rules.taxiMovesPerSeason > 0)) return null;
  const n = rules.taxiMovesPerSeason;
  if (!inSeason) return `Offseason: taxi moves are free. In season each team gets ${n}.`;
  const left = movesLeft(rules, log, season, teamId)!;
  return left === 0 ? `No taxi moves left this season (${n} of ${n} used). Promoting and stashing open again in the offseason.` : `${left} of ${n} taxi move${n === 1 ? "" : "s"} left this season. A swap counts as one.`;
}

export type TaxiSeasonMode = "open" | "limited" | "locked";
/** The one in-season choice the settings screen shows, from the two stored fields. */
export const taxiSeasonMode = (r: Pick<DynastyRules, "taxiLocksInSeason" | "taxiMovesPerSeason">): TaxiSeasonMode => (r.taxiLocksInSeason ? "locked" : r.taxiMovesPerSeason > 0 ? "limited" : "open");
/** The stored fields for a choice; "limited" keeps the league's number or starts at 3. */
export function withTaxiSeasonMode<T extends Pick<DynastyRules, "taxiLocksInSeason" | "taxiMovesPerSeason">>(r: T, mode: TaxiSeasonMode): T {
  return { ...r, taxiLocksInSeason: mode === "locked", taxiMovesPerSeason: mode === "limited" ? (r.taxiMovesPerSeason > 0 ? r.taxiMovesPerSeason : 3) : 0 };
}
