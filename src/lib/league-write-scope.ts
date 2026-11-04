/**
 * Pure league-scoping rules for the legacy League HQ tables (teams, roster_players,
 * draft_picks, power rankings, trades, positional rankings).
 *
 * The server writes these tables with the service-role client, which skips RLS,
 * so every write must first prove the target rows belong to the caller's league.
 * These helpers hold the decisions; league.functions.ts does the I/O.
 */
import { MAX_TRADE_TEAMS } from "./trade-multi";

/** PostgREST returns at most this many rows per request by default. */
export const PAGE_ROWS = 1000;

/** Split a list into chunks of `size` (keeps `.in()` URLs short). */
export function chunk<T>(items: readonly T[], size: number): T[][] {
  if (size < 1) throw new Error("chunk size must be at least 1");
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

type PageFetch<T> = (
  ids: string[],
  from: number,
  to: number,
) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>;

/**
 * Read every row whose parent id is in `ids`, in id chunks and row pages, so a
 * large league never silently loses rows past the per-request row cap.
 */
export async function collectByIds<T>(
  ids: readonly string[],
  fetchPage: PageFetch<T>,
  idsPerRequest = 100,
  pageRows = PAGE_ROWS,
): Promise<T[]> {
  const unique = [...new Set(ids)];
  const rows: T[] = [];
  for (const part of chunk(unique, idsPerRequest)) {
    for (let from = 0; ; from += pageRows) {
      const { data, error } = await fetchPage(part, from, from + pageRows - 1);
      if (error) throw new Error(error.message);
      const page = data ?? [];
      rows.push(...page);
      if (page.length < pageRows) break;
    }
  }
  return rows;
}

/** Throws unless every id is one of the league's own ids. */
export function assertAllInLeague(
  ids: readonly (string | null | undefined)[],
  allowed: ReadonlySet<string>,
  message = "That isn't part of this league.",
): void {
  for (const id of ids) {
    if (!id || !allowed.has(id)) throw new Error(message);
  }
}

/** A draft pick belongs to the league when either its original or current team does. */
export function pickInLeague(
  pick: { original_team_id: string; current_team_id: string } | null | undefined,
  teamIds: ReadonlySet<string>,
): boolean {
  return Boolean(pick && (teamIds.has(pick.original_team_id) || teamIds.has(pick.current_team_id)));
}

export const MAX_PICK_ROUNDS = 30;

/** Draft pick rows for one new year, for this league's teams only. */
export function pickYearRows(teamIds: readonly string[], year: number, rounds: number) {
  if (!Number.isInteger(year) || year < 2000 || year > 2100) throw new Error("Pick a valid year.");
  if (!Number.isInteger(rounds) || rounds < 1 || rounds > MAX_PICK_ROUNDS) {
    throw new Error(`Rounds must be between 1 and ${MAX_PICK_ROUNDS}.`);
  }
  const rows: { year: number; round: number; original_team_id: string; current_team_id: string }[] = [];
  for (const id of new Set(teamIds)) {
    for (let round = 1; round <= rounds; round++) {
      rows.push({ year, round, original_team_id: id, current_team_id: id });
    }
  }
  return rows;
}

export interface TradeScopeInput {
  team_a_id: string;
  team_b_id: string;
  items: { kind: string; id: string; from_team_id: string; to_team_id: string }[];
}

export interface TradeScope {
  teamIds: ReadonlySet<string>;
  /** roster player ids on this league's teams */
  playerIds: ReadonlySet<string>;
  /** pick ids that belong to this league */
  pickIds: ReadonlySet<string>;
}

/**
 * Returns a reason the trade reaches outside the league, or null when every team
 * and asset in it belongs to the league. Multi-team deals (up to MAX_TRADE_TEAMS,
 * same limit as trade-multi.ts) are allowed: team_a/team_b are the headline teams,
 * and any other league team may appear on an item.
 */
export function tradeScopeProblem(trade: TradeScopeInput, scope: TradeScope): string | null {
  if (!scope.teamIds.has(trade.team_a_id) || !scope.teamIds.has(trade.team_b_id)) {
    return "Every team in the trade must be in this league.";
  }
  if (trade.team_a_id === trade.team_b_id) return "A trade needs at least two different teams.";
  const involved = new Set([trade.team_a_id, trade.team_b_id]);
  for (const item of trade.items) {
    if (!scope.teamIds.has(item.from_team_id) || !scope.teamIds.has(item.to_team_id)) {
      return "Every team in the trade must be in this league.";
    }
    if (item.from_team_id === item.to_team_id) return "A team cannot send a piece to itself.";
    involved.add(item.from_team_id);
    involved.add(item.to_team_id);
    if (involved.size > MAX_TRADE_TEAMS) return `A trade can include at most ${MAX_TRADE_TEAMS} teams.`;
    if (item.kind === "player") {
      if (!scope.playerIds.has(item.id)) return "That player isn't in this league.";
    } else if (item.kind === "pick") {
      if (!scope.pickIds.has(item.id)) return "That pick isn't in this league.";
    } else {
      return "Unknown trade asset.";
    }
  }
  return null;
}

/** Same check for stored trade_items rows (run again when a trade is accepted). */
export function storedTradeItemsProblem(
  trade: { team_a_id: string; team_b_id: string },
  items: { kind: string; player_id: string | null; pick_id: string | null; from_team_id: string; to_team_id: string }[],
  scope: TradeScope,
): string | null {
  return tradeScopeProblem(
    {
      team_a_id: trade.team_a_id,
      team_b_id: trade.team_b_id,
      items: items.map((i) => ({
        kind: i.kind,
        id: (i.kind === "player" ? i.player_id : i.pick_id) ?? "",
        from_team_id: i.from_team_id,
        to_team_id: i.to_team_id,
      })),
    },
    scope,
  );
}
