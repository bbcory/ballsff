/**
 * Race to the first pick: where every team stands right now for next year's rookie draft, under the league's own
 * order rule, with this week's live scores folded in. Pure and tested (pick-race.test.ts).
 *
 * The order itself is rookie-order.ts `rookieOrder` — never a second copy of the rule. This module adds what a
 * tracker needs around it: the number each team is being judged on, the gap to the lead, what this week has
 * added so far, how the order moved since the week started, and (for teams holding a playoff spot) where they
 * would land in the race if they dropped out.
 */
import { lotteryWeights, type RookieOrderRule } from "./dynasty";
import { rookieOrder, type TeamTotals } from "./rookie-order";

export interface RaceTeam { id: string; name: string; logo: string | null; wins: number; losses: number; ties: number; pointsFor: number }
export interface RaceNumbers { pf: number; maxPf: number; adjustedPf: number }
/** One team's current week so far. `best` = the most its roster could have scored so far. */
export interface RaceLive { pf: number; best: number }

export interface PickRaceInput {
  rule: RookieOrderRule;
  /** Standings from finished weeks, best team first. */
  teams: RaceTeam[];
  playoffTeams: number;
  /** Season totals over finished weeks. */
  totals: Record<string, RaceNumbers>;
  /** This week so far; null when no regular-season week is in progress. */
  live: Record<string, RaceLive> | null;
  /** This week's regular-season matchups (for the provisional record). */
  liveGames: { home: string; away: string }[];
  lotteryWeight: number;
  /** Order already decided by something else (playoff seeds set, toilet bowl finish, offseason): used as is. */
  fixedOrder?: string[] | null;
  fixedPlayoffIds?: string[] | null;
}

export interface PickRaceRow {
  teamId: string;
  name: string;
  logo: string | null;
  /** Projected pick in round 1 (1 = first pick). */
  pick: number;
  record: string;
  /** The number the rule judges him on, as text ("1,412.6" or "3-9"). */
  value: string;
  /** How far behind the leader of the race, as text ("+38.4", "2 games"); "" for the leader. */
  gap: string;
  /** What this week has added to his number so far (points rules only). */
  liveAdd: number | null;
  /** Picks moved since the week started: positive = moved toward the first pick. */
  move: number;
  inPlayoffSpot: boolean;
  /** Lottery leagues: his chance at the first pick, 0–100. */
  odds: number | null;
  /** Playoff-spot teams: the pick they'd hold if they dropped out of the playoffs today. */
  ifOut: number | null;
}

export interface PickRace {
  rule: RookieOrderRule;
  /** What is being compared, in a few words. */
  basis: string;
  /** One line on how the leader is decided. */
  how: string;
  live: boolean;
  /** Teams outside the playoff spots: the race itself, leader first. */
  race: PickRaceRow[];
  /** Teams holding a playoff spot right now, in the order they'd pick. */
  playoff: PickRaceRow[];
}

const r1 = (n: number) => Math.round(n * 10) / 10;
const fmt = (n: number) => r1(n).toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const pct = (t: { wins: number; losses: number; ties: number }) => {
  const g = t.wins + t.losses + t.ties;
  return g ? (t.wins + t.ties / 2) / g : 0;
};

const BASIS: Record<RookieOrderRule, [string, string]> = {
  max_pf: ["Max potential points", "Fewest max potential points (the best lineup each roster could have set, every week) leads. Benching players can't change it."],
  points: ["Total points", "Fewest points scored leads. A week with an empty spot or a starter who didn't play counts as that team's best possible score once the week is final."],
  reverse: ["Record", "Worst record leads. Ties go to fewer points scored."],
  lottery: ["Lottery odds", "Teams that miss the playoffs are drawn. The worse the record, the better the odds."],
  toilet_bowl: ["Consolation bracket", "Teams that miss the playoffs play a bracket in the playoff weeks and the winner gets the first pick. Until then this is the seeding: worst record first."],
  manual: ["Record", "Your commissioner sets the final order. This shows worst record first."],
};

/** Standings with this week's games counted as they stand right now, best team first. */
export function provisionalStandings(teams: RaceTeam[], live: Record<string, RaceLive> | null, games: { home: string; away: string }[]): RaceTeam[] {
  if (!live) return teams;
  const rows = new Map(teams.map((t) => [t.id, { ...t }]));
  for (const g of games) {
    const h = rows.get(g.home), a = rows.get(g.away);
    if (!h || !a) continue;
    const hs = live[g.home]?.pf ?? 0, as = live[g.away]?.pf ?? 0;
    // Nobody has played yet: the game says nothing so far.
    if (hs === 0 && as === 0) continue;
    h.pointsFor = r1(h.pointsFor + hs);
    a.pointsFor = r1(a.pointsFor + as);
    if (hs > as) { h.wins++; a.losses++; } else if (as > hs) { a.wins++; h.losses++; } else { h.ties++; a.ties++; }
  }
  const before = new Map(teams.map((t, i) => [t.id, i]));
  return [...rows.values()].sort((x, y) => pct(y) - pct(x) || y.pointsFor - x.pointsFor || before.get(x.id)! - before.get(y.id)!);
}

function orderFor(rule: RookieOrderRule, standings: RaceTeam[], playoffTeams: number, totals: Record<string, RaceNumbers>, fixedPlayoffIds?: string[] | null) {
  const ids = standings.map((t) => t.id);
  const playoffIds = fixedPlayoffIds?.length ? fixedPlayoffIds : ids.slice(0, Math.max(0, playoffTeams));
  const map = new Map<string, TeamTotals>(Object.entries(totals).map(([id, t]) => [id, { ...t, shortWeeks: [], flags: [] }]));
  // Before the bracket is played the toilet bowl has no result: show its seeding (worst record first).
  const mode = rule === "toilet_bowl" ? "reverse" : rule;
  return { order: rookieOrder(mode, { standings: ids, playoffIds, totals: map }), playoffIds };
}

export function buildPickRace(input: PickRaceInput): PickRace {
  const { rule } = input;
  const live = input.live && Object.keys(input.live).length ? input.live : null;
  const points = rule === "max_pf" || rule === "points";
  const key: keyof RaceNumbers = rule === "max_pf" ? "maxPf" : "adjustedPf";

  // Totals with this week so far. Under "total points" a live week counts as scored; the short-lineup rule is
  // applied when the week is final (who "didn't play" isn't known until the games are over).
  const now: Record<string, RaceNumbers> = {};
  for (const t of input.teams) {
    const f = input.totals[t.id] ?? { pf: 0, maxPf: 0, adjustedPf: 0 };
    const l = live?.[t.id];
    now[t.id] = l ? { pf: r1(f.pf + l.pf), maxPf: r1(f.maxPf + Math.max(l.best, l.pf)), adjustedPf: r1(f.adjustedPf + l.pf) } : f;
  }
  const standingsNow = provisionalStandings(input.teams, live, input.liveGames);
  const before = orderFor(rule, input.teams, input.playoffTeams, input.totals, input.fixedPlayoffIds);
  const cur = input.fixedOrder?.length
    ? { order: input.fixedOrder, playoffIds: input.fixedPlayoffIds ?? [] }
    : orderFor(rule, standingsNow, input.playoffTeams, now, input.fixedPlayoffIds);
  const beforeAt = new Map(before.order.map((id, i) => [id, i]));
  const byId = new Map(standingsNow.map((t) => [t.id, t]));
  const settledById = new Map(input.teams.map((t) => [t.id, t]));
  const inPlayoffs = new Set(cur.playoffIds);
  const raceIds = cur.order.filter((id) => !inPlayoffs.has(id));

  const num = (id: string) => now[id]?.[key] ?? 0;
  const leader = raceIds[0];
  const leaderTeam = leader ? byId.get(leader) : undefined;
  const gamesBack = (t: RaceTeam) => (leaderTeam ? ((t.wins - leaderTeam.wins) + (leaderTeam.losses - t.losses)) / 2 : 0);
  const odds = new Map<string, number>();
  if (rule === "lottery" && raceIds.length) {
    const w = lotteryWeights(raceIds, Math.max(1, input.lotteryWeight));
    const sum = w.reduce((s, x) => s + x.weight, 0) || 1;
    for (const x of w) odds.set(x.teamId, Math.round((x.weight / sum) * 1000) / 10);
  }
  // Where a playoff-spot team would land if it fell out: counted against the teams already in the race.
  const ifOut = (id: string) => {
    const t = byId.get(id);
    if (!t) return null;
    const ahead = raceIds.filter((o) => {
      const ot = byId.get(o)!;
      return points ? num(o) < num(id) || (num(o) === num(id) && pct(ot) <= pct(t)) : pct(ot) < pct(t) || (pct(ot) === pct(t) && ot.pointsFor <= t.pointsFor);
    }).length;
    return ahead + 1;
  };

  const row = (id: string, i: number): PickRaceRow | null => {
    const t = byId.get(id);
    if (!t) return null;
    // Under the points rules the record is only context: show finished games, not a game still being played.
    const rec = points ? settledById.get(id) ?? t : t;
    const record = `${rec.wins}-${rec.losses}${rec.ties ? `-${rec.ties}` : ""}`;
    const isLeader = id === leader;
    const back = gamesBack(t);
    const l = live?.[id];
    return {
      teamId: id,
      name: t.name,
      logo: t.logo,
      pick: i + 1,
      record,
      value: points ? fmt(num(id)) : record,
      gap: isLeader || !leader ? "" : points ? `+${fmt(num(id) - num(leader))}` : back <= 0 ? "even" : `${back % 1 ? back.toFixed(1) : back} game${back === 1 ? "" : "s"}`,
      liveAdd: points && l ? r1(rule === "max_pf" ? Math.max(l.best, l.pf) : l.pf) : null,
      move: input.fixedOrder?.length ? 0 : (beforeAt.get(id) ?? i) - i,
      inPlayoffSpot: inPlayoffs.has(id),
      odds: odds.get(id) ?? null,
      ifOut: inPlayoffs.has(id) ? ifOut(id) : null,
    };
  };
  const rows = cur.order.map(row).filter((x): x is PickRaceRow => x !== null);
  return { rule, basis: BASIS[rule][0], how: BASIS[rule][1], live: Boolean(live), race: rows.filter((x) => !x.inPlayoffSpot), playoff: rows.filter((x) => x.inPlayoffSpot) };
}
