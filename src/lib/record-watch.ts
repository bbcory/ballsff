/**
 * Record Watch (pure): while games are on, spot league history about to be
 * made — the all-time high score, a team's personal best, and long
 * head-to-head losing streaks about to end. Uses past games only (lore games
 * exclude the week in progress) plus this week's live totals.
 */
import type { LoreGame } from "./league-lore";

export interface LiveTeam {
  id: string;
  name: string;
  actual: number;
  liveProjected: number;
  /** Starters still to play or playing right now. */
  remaining: number;
  oppId: string | null;
}

export type WatchKind = "league_high_broken" | "league_high_near" | "personal_best" | "streak_end";

export interface WatchItem {
  /** Stable per team per week, used to send each alert once. */
  key: string;
  kind: WatchKind;
  teamId: string;
  /** Teams whose owners get the alert; empty means the whole league. */
  notify: string[];
  title: string;
  body: string;
}

/** Records only mean something once a league has some history. */
export const MIN_LEAGUE_GAMES = 10;
export const MIN_TEAM_GAMES = 5;
/** "In reach" needs real progress, not just a big pregame projection. */
export const NEAR_SHARE = 0.6;

const r1 = (n: number) => Math.round(n * 10) / 10;

interface Side { team: string; opp: string; pts: number; season: number; week: number }

function sides(games: LoreGame[]): Side[] {
  return games
    .filter((g) => g.homePts > 0 || g.awayPts > 0)
    .flatMap((g) => [
      { team: g.homeId, opp: g.awayId, pts: g.homePts, season: g.season, week: g.week },
      { team: g.awayId, opp: g.homeId, pts: g.awayPts, season: g.season, week: g.week },
    ]);
}

/** How many straight head-to-head games `winner` has won against `loser`, most recent first. */
export function currentH2HStreak(games: LoreGame[], winner: string, loser: string): number {
  const meetings = games
    .filter((g) => (g.homeId === winner && g.awayId === loser) || (g.homeId === loser && g.awayId === winner))
    .sort((a, b) => b.season - a.season || b.week - a.week);
  let n = 0;
  for (const g of meetings) {
    const w = g.homeId === winner ? g.homePts : g.awayPts;
    const l = g.homeId === winner ? g.awayPts : g.homePts;
    if (w > l) n++;
    else break;
  }
  return n;
}

export function recordWatch(games: LoreGame[], teams: LiveTeam[], nameOf: (id: string) => string): WatchItem[] {
  const all = sides(games);
  const out: WatchItem[] = [];
  const byId = new Map(teams.map((t) => [t.id, t]));
  const high = all.length >= MIN_LEAGUE_GAMES * 2 ? all.reduce((best, s) => (s.pts > best.pts ? s : best), all[0]!) : null;

  for (const t of teams) {
    const playing = t.remaining > 0;
    const leagueItem = (() => {
      if (!high) return null;
      const holder = `${nameOf(high.team)}, ${high.season} week ${high.week}`;
      if (t.actual > high.pts) {
        return {
          key: `league_high_broken:${t.id}`, kind: "league_high_broken" as const, teamId: t.id, notify: [],
          title: `League record: ${t.name}`,
          body: `${t.name} has ${r1(t.actual)}, the most points in league history. The old record was ${r1(high.pts)} (${holder}).`,
        };
      }
      if (playing && t.liveProjected >= high.pts && t.actual >= high.pts * NEAR_SHARE) {
        return {
          key: `league_high_near:${t.id}`, kind: "league_high_near" as const, teamId: t.id, notify: [],
          title: `Record Watch: ${t.name}`,
          body: `${t.name} has ${r1(t.actual)} and is projected for ${r1(t.liveProjected)}. The league record is ${r1(high.pts)} (${holder}).`,
        };
      }
      return null;
    })();
    if (leagueItem) out.push(leagueItem);

    // Personal best — only when it isn't already a league record.
    const own = all.filter((s) => s.team === t.id);
    if (!leagueItem && playing && own.length >= MIN_TEAM_GAMES) {
      const best = Math.max(...own.map((s) => s.pts));
      if (t.liveProjected > best && t.actual >= best * NEAR_SHARE) {
        out.push({
          key: `personal_best:${t.id}`, kind: "personal_best", teamId: t.id, notify: [t.id],
          title: "On pace for your best score ever",
          body: `${t.name} has ${r1(t.actual)}, projected ${r1(t.liveProjected)}. Your best is ${r1(best)}.`,
        });
      }
    }

    // A losing streak against this week's opponent that's about to end.
    const opp = t.oppId ? byId.get(t.oppId) : null;
    if (opp && (playing || opp.remaining > 0) && t.actual + opp.actual > 0 && t.liveProjected > opp.liveProjected) {
      const streak = currentH2HStreak(games, opp.id, t.id);
      if (streak >= 3) {
        out.push({
          key: `streak_end:${t.id}`, kind: "streak_end", teamId: t.id, notify: [t.id, opp.id],
          title: `Streak in danger: ${opp.name}`,
          body: `${opp.name} has beaten ${t.name} ${streak} straight. ${t.name} is projected to end it, ${r1(t.liveProjected)}–${r1(opp.liveProjected)}.`,
        });
      }
    }
  }
  const order: Record<WatchKind, number> = { league_high_broken: 0, league_high_near: 1, streak_end: 2, personal_best: 3 };
  return out.sort((a, b) => order[a.kind] - order[b.kind]);
}
