/**
 * Who actually holds each job on an NFL team, for the mock draft's team needs and landing
 * reads (Dec 8, 2026). Pure, tested in tests/job-holder.test.ts.
 *
 * The mock used to judge a team's needs by player VALUE alone. This adds ROLE (share of the
 * team's recent work, the same idea as the Lab's depth charts) and HEALTH, with one rule that
 * matters most: an injured player keeps his job. Cory's case: Lamar Jackson missing weeks must
 * not make Baltimore look like it needs a quarterback. So role can only change the picture for
 * players who are healthy:
 *   - healthy, valuable, but not playing lately  → he is buried; his value counts for less
 *   - healthy and carrying the job on a low value → the job is filled by an ordinary starter
 * A hurt player, or a team with no usage read, is judged on value exactly as before.
 */
import type { Incumbent } from "./pro-draft";

/** A share of the team's work at which the job is plainly his. */
const OWNS: Record<string, number> = { QB: 0.7, RB: 0.5, WR: 0.2, TE: 0.16 };
/** A share at or under which a healthy player has no real role. */
const BURIED: Record<string, number> = { QB: 0.05, RB: 0.08, WR: 0.05, TE: 0.04 };
/** The position rank a plain job-holder is treated as (an ordinary starter, not a star). */
const HOLDER_RANK: Record<string, number> = { QB: 20, RB: 20, WR: 30, TE: 16 };
/** How far a buried player's rank is pushed back. */
const BURIED_PUSH = 30;

export const isHurt = (r: Incumbent) => r.status === "out" || r.status === "long";

/**
 * The roster with each player's position rank adjusted for the job he really has. Only ranks
 * change; nobody is added or removed. `why` records each change for the mock's notes.
 */
export function byRole(roster: Incumbent[]): { roster: Incumbent[]; why: string[] } {
  const why: string[] = [];
  // Positions where this team has a usage read at all; without one, leave value alone.
  const read = new Set(roster.filter((r) => r.share != null).map((r) => r.pos));
  const out = roster.map((r) => {
    if (r.posRank == null || !read.has(r.pos) || !(r.pos in OWNS)) return r;
    if (isHurt(r)) return r; // hurt players keep their job at their value
    const share = r.share ?? 0;
    if (share >= OWNS[r.pos]! && r.posRank > HOLDER_RANK[r.pos]!) {
      why.push(`${r.name} is carrying the ${r.pos} job (${Math.round(share * 100)}% of the work)`);
      return { ...r, posRank: HOLDER_RANK[r.pos]! };
    }
    // Buried only counts when a teammate at the position is getting the work instead.
    const someoneElse = roster.some((o) => o.id !== r.id && o.pos === r.pos && (o.share ?? 0) >= OWNS[r.pos]! * 0.6);
    if (share <= BURIED[r.pos]! && someoneElse && r.posRank <= 40) {
      why.push(`${r.name} is healthy but not playing`);
      return { ...r, posRank: r.posRank + BURIED_PUSH };
    }
    return r;
  });
  return { roster: out, why };
}

/** Recent share of the team's work from a player's usage weeks (newest few games with this team). */
export function recentShare(pos: string, weeks: { w: number; team?: string | undefined; carShare: number | null; tgtShare: number | null; att?: number | null | undefined }[], team: string, lastWeek: number, sameTeam: (a: string, b: string) => boolean = (a, b) => a === b): number | null {
  const mine = weeks.filter((u) => (!u.team || sameTeam(u.team, team)) && u.w > lastWeek - 4 && u.w <= lastWeek).sort((a, b) => b.w - a.w).slice(0, 3);
  if (!mine.length) return null;
  const vals = mine.map((u) => (pos === "RB" ? u.carShare : pos === "QB" ? (u.att != null ? Math.min(1, u.att / 28) : null) : u.tgtShare)).filter((x): x is number => x != null);
  return vals.length ? Math.round((vals.reduce((s, x) => s + x, 0) / vals.length) * 1000) / 1000 : null;
}
