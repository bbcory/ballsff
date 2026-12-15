/**
 * Race to the first pick: where every team stands right now for next year's rookie draft, under the league's own
 * order rule, with this week's live scores folded in. Pure and tested (pick-race.test.ts).
 *
 * The order itself is rookie-order.ts `rookieOrder` — never a second copy of the rule. This module adds what a
 * tracker needs around it: the number each team is being judged on, the gap to the lead, what this week has
 * added so far, how the order moved since the week started, and (for teams holding a playoff spot) where they
 * would land in the race if they dropped out.
 */
import { medianResults, wildcardOrder } from "./standings-rules";
import { lotteryWeights, type RookieOrderRule } from "./dynasty";
import { rookieOrder, toiletBowlFinish, type TeamTotals } from "./rookie-order";

export interface RaceTeam { id: string; name: string; logo: string | null; wins: number; losses: number; ties: number; pointsFor: number }
export interface RaceNumbers { pf: number; maxPf: number; adjustedPf: number }
/**
 * One team's current week so far. `best` = the most its roster could have scored so far. The rest feeds the odds:
 * where the week is projected to end (`projPf` for the lineup, `projBest` for the best possible lineup) and how
 * many starters still have to play or are playing (`left`).
 */
export interface RaceLive {
  pf: number; best: number; projPf?: number; projBest?: number; left?: number;
  /**
   * Waiver-level points this week will add when it is final, for starting spots nobody on the roster
   * can fill (rookie-order liveWeekEstimate). Not in `best` yet; counted by the odds and shown on the row
   * (Dec 14, 2026: the odds read 100% / 0% while one team had 9.3 and the other 6.4 still to come).
   */
  fill?: number;
}

export interface PickRaceInput {
  /** League median game and points wildcards (standings-rules.ts), so the live record and the field match the standings. */
  median?: boolean;
  wildcards?: number;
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
  /** Simulated finish for each team (simulatePickRace); left out once the order is decided. */
  sim?: Record<string, RaceOdds> | null;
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
  /** Lottery leagues: his chance at the first pick if the season ended now, 0–100. */
  odds: number | null;
  /** From the simulation, 0–100: chance to end up with the first pick, with a top-three pick, and to miss the playoffs. */
  first: number | null;
  top3: number | null;
  miss: number | null;
  /** Average finishing pick across the simulations. */
  avgPick: number | null;
  /** Starters still to play or playing this week; null when no week is in progress. */
  left: number | null;
  /** Max potential points only: waiver-level points this week adds when it is final (not in `value` yet). */
  fillDue: number | null;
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
  max_pf: ["Max potential points", "Of the teams that miss the playoffs, the one with the fewest max potential points gets the 1.01. Max potential points is the best lineup a team could have set each week from everyone on its roster, starters and bench, added up for the season. Who a manager actually starts doesn't change it, so benching good players can't help a team tank."],
  points: ["Total points", "Of the teams that miss the playoffs, the one with the fewest points scored gets the 1.01. Any week a team starts a player who didn't play or leaves a spot empty counts as that team's best possible score instead, so tanking with a bad lineup doesn't work."],
  reverse: ["Record", "Worst record leads. Ties go to fewer points scored."],
  lottery: ["Lottery odds", "Teams that miss the playoffs are drawn. The worse the record, the better the odds."],
  toilet_bowl: ["Consolation bracket", "Teams that miss the playoffs play a bracket in the playoff weeks and the winner gets the first pick. Until then this is the seeding: worst record first."],
  manual: ["Record", "Your commissioner sets the final order. This shows worst record first."],
};

/** Standings with this week's games counted as they stand right now, best team first. */
export function provisionalStandings(teams: RaceTeam[], live: Record<string, RaceLive> | null, games: { home: string; away: string }[], opts: { median?: boolean | undefined } = {}): RaceTeam[] {
  if (!live) return teams;
  const rows = new Map(teams.map((t) => [t.id, { ...t }]));
  // League median: this week's scores so far against this week's median so far.
  if (opts.median) {
    const played = games.flatMap((g) => ((live[g.home]?.pf ?? 0) === 0 && (live[g.away]?.pf ?? 0) === 0 ? [] : [{ id: g.home, pts: live[g.home]?.pf ?? 0 }, { id: g.away, pts: live[g.away]?.pf ?? 0 }]));
    for (const [id, res] of medianResults(played)) {
      const r = rows.get(id);
      if (!r) continue;
      if (res === 1) r.wins++; else if (res === -1) r.losses++; else r.ties++;
    }
  }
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

function orderFor(rule: RookieOrderRule, standings0: RaceTeam[], playoffTeams: number, totals: Record<string, RaceNumbers>, fixedPlayoffIds?: string[] | null, wildcards = 0) {
  const standings = wildcardOrder(standings0, playoffTeams, wildcards, (t) => t.pointsFor).order;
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
  // Max potential points counts this week's waiver-level points due straight away (Dec 14, 2026, Cory: "can we
  // see what the points will be beforehand"), so the number and order already match what the week-end build
  // will write; the row still says how much of it is waiver level.
  const now: Record<string, RaceNumbers> = {};
  for (const t of input.teams) {
    const f = input.totals[t.id] ?? { pf: 0, maxPf: 0, adjustedPf: 0 };
    const l = live?.[t.id];
    now[t.id] = l ? { pf: r1(f.pf + l.pf), maxPf: r1(f.maxPf + Math.max(l.best, l.pf) + Math.max(0, l.fill ?? 0)), adjustedPf: r1(f.adjustedPf + l.pf) } : f;
  }
  const standingsNow = provisionalStandings(input.teams, live, input.liveGames, { median: input.median });
  const before = orderFor(rule, input.teams, input.playoffTeams, input.totals, input.fixedPlayoffIds, input.wildcards ?? 0);
  const cur = input.fixedOrder?.length
    ? { order: input.fixedOrder, playoffIds: input.fixedPlayoffIds ?? [] }
    : orderFor(rule, standingsNow, input.playoffTeams, now, input.fixedPlayoffIds, input.wildcards ?? 0);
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
      first: input.sim?.[id]?.first ?? null,
      top3: input.sim?.[id]?.top3 ?? null,
      miss: input.sim?.[id]?.miss ?? null,
      avgPick: input.sim?.[id]?.avgPick ?? null,
      left: l?.left ?? null,
      fillDue: rule === "max_pf" && l?.fill ? r1(l.fill) : null,
      ifOut: inPlayoffs.has(id) ? ifOut(id) : null,
    };
  };
  const rows = cur.order.map(row).filter((x): x is PickRaceRow => x !== null);
  return { rule, basis: BASIS[rule][0], how: BASIS[rule][1], live: Boolean(live), race: rows.filter((x) => !x.inPlayoffSpot), playoff: rows.filter((x) => x.inPlayoffSpot) };
}

/* ---------------- Odds: play the rest of the season out many times ---------------- */

export interface RaceOdds { first: number; top3: number; miss: number; avgPick: number }

export interface RaceOddsInput {
  /** League median game and points wildcards (standings-rules.ts), so the live record and the field match the standings. */
  median?: boolean;
  wildcards?: number;
  rule: RookieOrderRule;
  /** Standings from finished weeks, best first. */
  teams: RaceTeam[];
  playoffTeams: number;
  totals: Record<string, RaceNumbers>;
  /** The week in progress (with its projections), or null between weeks. */
  live: Record<string, RaceLive> | null;
  liveGames: { home: string; away: string }[];
  /** Regular-season weeks still to come after the one in progress: each week's matchups. */
  futureWeeks: { home: string; away: string }[][];
  /** What each team's roster is expected to score in a week from here on: its lineup and its best possible lineup. */
  mu: Record<string, { pf: number; best: number }>;
  lotteryWeight: number;
  /** Rounds the consolation bracket will play (toilet bowl leagues). */
  playoffRounds: number;
  /** Fixed seed so the odds only move when the inputs do. */
  seed: number;
  sims?: number;
}

/** Week-to-week swing of a fantasy team's score, as a share of its expected score. */
const SWING = 0.2;

function rng(seed: number) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Chance of every finish, by playing out the rest of the regular season `sims` times.
 *
 * Each run finishes the week in progress from where it stands (what's scored is locked in; the players still to
 * play are worth their projection, give or take), then plays every remaining week from the schedule with each
 * roster scoring around its expected week. The playoff field is the top of that run's standings; everyone else
 * is ordered by the league's rule with the season totals that run produced. A lottery adds each missed team's
 * draw odds instead of one random draw, and a toilet bowl plays its bracket.
 */
export function simulatePickRace(input: RaceOddsInput): Record<string, RaceOdds> {
  const sims = Math.max(200, input.sims ?? 3000);
  const rand = rng(input.seed);
  const normal = () => {
    const u = Math.max(1e-9, rand()), v = rand();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
  const ids = input.teams.map((t) => t.id);
  const n = ids.length;
  const idx = new Map(ids.map((id, i) => [id, i]));
  const out = ids.map(() => ({ first: 0, top3: 0, miss: 0, pick: 0 }));
  const mu = ids.map((id) => ({ pf: Math.max(1, input.mu[id]?.pf ?? 100), best: Math.max(1, input.mu[id]?.best ?? input.mu[id]?.pf ?? 115) }));
  const live = input.live;
  const points = input.rule === "max_pf" || input.rule === "points";

  for (let s = 0; s < sims; s++) {
    const wins = input.teams.map((t) => t.wins + t.ties / 2);
    const games = input.teams.map((t) => t.wins + t.losses + t.ties);
    const pf = ids.map((id) => input.totals[id]?.pf ?? input.teams[idx.get(id)!]!.pointsFor);
    const maxPf = ids.map((id) => input.totals[id]?.maxPf ?? 0);
    const adj = ids.map((id) => input.totals[id]?.adjustedPf ?? 0);
    const playWeek = (matchups: { home: string; away: string }[], score: number[], best: number[]) => {
      for (let i = 0; i < n; i++) { pf[i]! += score[i]!; maxPf[i]! += Math.max(best[i]!, score[i]!); adj[i]! += score[i]!; }
      const inWeek: { id: string; pts: number }[] = [];
      for (const g of matchups) {
        const h = idx.get(g.home), a = idx.get(g.away);
        if (h === undefined || a === undefined) continue;
        games[h]!++; games[a]!++;
        if (score[h]! > score[a]!) wins[h]!++; else if (score[a]! > score[h]!) wins[a]!++; else { wins[h]! += 0.5; wins[a]! += 0.5; }
        if (input.median) inWeek.push({ id: g.home, pts: score[h]! }, { id: g.away, pts: score[a]! });
      }
      // League median: one more game for each team against the week's median.
      for (const [id, res] of input.median ? medianResults(inWeek) : []) {
        const i = idx.get(id)!;
        games[i]!++;
        wins[i]! += res === 1 ? 1 : res === 0 ? 0.5 : 0;
      }
    };
    if (live) {
      const score: number[] = [], best: number[] = [];
      for (let i = 0; i < n; i++) {
        const l = live[ids[i]!] ?? { pf: 0, best: 0 };
        const projPf = Math.max(l.pf, l.projPf ?? l.pf), projBest = Math.max(l.best, l.projBest ?? projPf);
        // Only what's left to play can still move.
        const z = normal();
        const leftPf = projPf - l.pf, leftBest = projBest - l.best;
        const f = l.pf + Math.max(0, leftPf + SWING * Math.sqrt(mu[i]!.pf * Math.max(0, leftPf)) * z);
        const b = l.best + Math.max(0, leftBest + SWING * Math.sqrt(mu[i]!.best * Math.max(0, leftBest)) * (0.85 * z + 0.53 * normal()));
        // Waiver-level points due at week's end are certain: added as they are, no swing.
        score.push(f); best.push(Math.max(f, b) + Math.max(0, l.fill ?? 0));
      }
      playWeek(input.liveGames, score, best);
    }
    for (const week of input.futureWeeks) {
      const score: number[] = [], best: number[] = [];
      for (let i = 0; i < n; i++) {
        const z = normal();
        const f = Math.max(0, mu[i]!.pf * (1 + SWING * z));
        const b = Math.max(f, mu[i]!.best * (1 + SWING * (0.85 * z + 0.53 * normal())));
        score.push(f); best.push(b);
      }
      playWeek(week, score, best);
    }
    // Final standings of this run, best first: win rate, then points.
    const pct = (i: number) => (games[i]! ? wins[i]! / games[i]! : 0);
    const order = wildcardOrder(ids.map((_, i) => ({ id: String(i), i })).sort((x, y) => pct(y.i) - pct(x.i) || pf[y.i]! - pf[x.i]! || x.i - y.i), Math.max(0, input.playoffTeams), input.wildcards ?? 0, (t) => pf[t.i]!).order.map((t) => t.i);
    const made = new Set(order.slice(0, Math.max(0, input.playoffTeams)));
    let missed = order.filter((i) => !made.has(i)).reverse(); // worst record first
    if (points) {
      const key = input.rule === "max_pf" ? maxPf : adj;
      const rec = new Map(missed.map((i, r) => [i, r]));
      missed = [...missed].sort((x, y) => key[x]! - key[y]! || rec.get(x)! - rec.get(y)!);
    } else if (input.rule === "toilet_bowl" && missed.length > 1) {
      const field = [...missed].reverse().map((i) => ids[i]!); // best record first
      const round = new Map<string, number>();
      const finish = toiletBowlFinish({
        fieldBestFirst: field,
        weeks: Array.from({ length: Math.max(1, input.playoffRounds) }, (_, r) => r),
        score: (teamId, r) => {
          const k = `${teamId}:${r}`;
          if (!round.has(k)) round.set(k, Math.max(0, mu[idx.get(teamId)!]!.pf * (1 + SWING * normal())));
          return round.get(k)!;
        },
      });
      missed = finish.map((id) => idx.get(id)!);
    }
    if (input.rule === "lottery" && missed.length) {
      // The draw decides the first pick: credit each missed team with its odds instead of drawing once.
      const w = lotteryWeights(missed.map((i) => ids[i]!), Math.max(1, input.lotteryWeight));
      const sum = w.reduce((a, x) => a + x.weight, 0) || 1;
      for (const x of w) out[idx.get(x.teamId)!]!.first += x.weight / sum;
    } else if (missed.length) out[missed[0]!]!.first += 1;
    missed.forEach((i, r) => { out[i]!.miss += 1; out[i]!.pick += r + 1; if (r < 3) out[i]!.top3 += 1; });
    // Playoff teams pick after the race, worst record first.
    [...made].sort((x, y) => order.indexOf(y) - order.indexOf(x)).forEach((i, r) => { out[i]!.pick += missed.length + r + 1; });
  }
  const pc = (v: number) => Math.round((v / sims) * 1000) / 10;
  return Object.fromEntries(ids.map((id, i) => [id, { first: pc(out[i]!.first), top3: pc(out[i]!.top3), miss: pc(out[i]!.miss), avgPick: Math.round((out[i]!.pick / sims) * 10) / 10 }]));
}

/** A stable seed from text (league id + week), so the same inputs always give the same odds. */
export function seedFrom(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
