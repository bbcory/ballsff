/**
 * League expansion (dynasty) — pure rules shared by the server engine and UI.
 * Existing teams protect a core, expansion teams draft from the rest, and no
 * existing team can lose more than `maxLoss` players.
 */

export type RookieEntry = "lottery" | "reverse";
export type ExpansionStatus = "protect" | "draft" | "complete" | "cancelled";

export const ROOKIE_ENTRY_LABELS: Record<RookieEntry, string> = {
  lottery: "Lottery with non-playoff teams",
  reverse: "Middle of the non-playoff picks",
};

/**
 * Default protection list. 8 for a standard 16-player roster in a 12-team
 * league; deeper rosters protect one more per 4 extra spots and small leagues
 * (10 or fewer teams, so deeper real benches) protect one more. Range 7–12.
 */
export function defaultProtectCount(teamCount: number, rosterSize: number): number {
  let n = 8 + Math.floor(Math.max(0, rosterSize - 16) / 4);
  if (rosterSize < 15) n -= 1;
  if (teamCount <= 10) n += 1;
  return Math.max(7, Math.min(12, n));
}

/** Rounds so each expansion team can field a full starting lineup and some depth. */
export function defaultExpansionRounds(existingTeams: number, newTeams: number, maxLoss = 1): number {
  // Every existing team can give up at most maxLoss players in total.
  const supply = existingTeams * maxLoss;
  return Math.max(1, Math.min(12, Math.floor(supply / Math.max(1, newTeams))));
}

/** Snake order across expansion teams. */
export function expansionPickOrder(newTeamIds: string[], rounds: number): string[] {
  const out: string[] = [];
  for (let r = 0; r < rounds; r++) {
    const row = r % 2 === 0 ? newTeamIds : [...newTeamIds].reverse();
    out.push(...row);
  }
  return out;
}

/** Can an expansion team still take a player from this team? */
export function teamCanLose(lostSoFar: number, maxLoss: number): boolean {
  return lostSoFar < maxLoss;
}

/**
 * Place expansion teams into the rookie draft order.
 * `order` is worst-first (pick 1 first) of existing teams; the last
 * `playoffTeams` made the playoffs.
 * - reverse: expansion teams slot into the middle of the non-playoff picks.
 * - lottery: handled by the lottery (see expansionLotteryWeight); here they
 *   are placed at the front of the non-playoff group before the draw.
 */
export function insertExpansionTeams(
  order: string[],
  expansionIds: string[],
  playoffTeams: number,
  entry: RookieEntry,
): string[] {
  const base = order.filter((id) => !expansionIds.includes(id));
  if (!expansionIds.length) return base;
  const missed = Math.max(0, base.length - playoffTeams);
  const at = entry === "lottery" ? 0 : Math.floor(missed / 2);
  return [...base.slice(0, at), ...expansionIds, ...base.slice(at)];
}

/** Expansion teams get the same top odds as the worst team in the lottery. */
export function expansionLotteryWeight(worstTeamWeight: number): number {
  return worstTeamWeight;
}
