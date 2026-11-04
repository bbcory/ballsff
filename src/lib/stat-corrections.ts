/**
 * Stat corrections can change last week's totals for a few days. When a week
 * is finalized, this compares the results saved on Tuesday with the corrected
 * ones and lists every matchup whose winner changed.
 */

export interface MatchupPair {
  home_team_id: string;
  away_team_id: string;
}

export type Outcome = "home" | "away" | "tie";

function outcome(home: number, away: number): Outcome {
  if (Math.abs(home - away) < 0.005) return "tie";
  return home > away ? "home" : "away";
}

export interface FlippedMatchup extends MatchupPair {
  before: Outcome;
  after: Outcome;
  homeBefore: number;
  awayBefore: number;
  homeAfter: number;
  awayAfter: number;
}

/** Matchups whose result changed between two sets of team totals. Teams missing from `before` are skipped. */
export function flippedMatchups(
  matchups: MatchupPair[],
  before: Map<string, number>,
  after: Map<string, number>,
): FlippedMatchup[] {
  const out: FlippedMatchup[] = [];
  for (const m of matchups) {
    const hb = before.get(m.home_team_id);
    const ab = before.get(m.away_team_id);
    const ha = after.get(m.home_team_id);
    const aa = after.get(m.away_team_id);
    if (hb === undefined || ab === undefined || ha === undefined || aa === undefined) continue;
    const was = outcome(hb, ab);
    const now = outcome(ha, aa);
    if (was !== now) {
      out.push({ ...m, before: was, after: now, homeBefore: hb, awayBefore: ab, homeAfter: ha, awayAfter: aa });
    }
  }
  return out;
}

/**
 * Stat corrections settle by Thursday; weeks are finalized from Friday 6 AM ET
 * until the next Tuesday rollover. `weekday` is 0 = Sunday … 6 = Saturday, in ET.
 */
export function isFinalizeWindow(weekday: number, hour: number): boolean {
  if (weekday === 5) return hour >= 6;
  return weekday === 6 || weekday === 0 || weekday === 1;
}
