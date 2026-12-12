/**
 * Fantasy Stats (Dec 12, 2026, Cory): how each manager has actually played the season.
 * Start/sit accuracy, points left on the bench, gut calls against the projections, luck,
 * scoring, position groups and the players behind it all. Pure: every number here is
 * computed from saved lineups, final scores and stored pre-game projections.
 *
 * Words used on screen and what they mean:
 *  - Start/sit accuracy: of the lineup spots you filled, how many held a player who belonged
 *    in your best possible lineup that week (hindsight, from starters + bench; IR and taxi
 *    never count). Ties go to the player you started.
 *  - Left on bench: best possible lineup minus what your starters scored.
 *  - Gut calls: weeks where your lineup differed from the one the projections would have set,
 *    and whether your version scored more.
 *  - All-play: your record if you had played every team every week. Luck = real wins minus
 *    the wins that record says you earned.
 */
import { nflSlotAccepts, nflSlotBreadth } from "./nfl-slots";

export interface StatsPlayer {
  id: string;
  name: string;
  position: string;
  headshot: string | null;
  /** Actual points per week (only weeks he played). */
  pts: Record<number, number>;
  /** Stored pre-game projection per week. */
  proj: Record<number, number>;
}

export interface StatsInput {
  teams: { id: string; name: string; logo?: string | null }[];
  /** Finished regular-season weeks the league has played (scores, record, luck). */
  weeks: number[];
  /** The weeks whose saved lineups can be trusted (start/sit, bench, players). A subset of `weeks`. */
  lineupWeeks: number[];
  games: { week: number; home: string; away: string }[];
  score: (teamId: string, week: number) => { actual: number; projected: number } | null;
  lineup: (teamId: string, week: number) => { starters: string[]; bench: string[] } | null;
  players: Map<string, StatsPlayer>;
  slots: { slot: string; count: number }[];
}

const r1 = (n: number) => Math.round(n * 10) / 10;
const r3 = (n: number) => Math.round(n * 1000) / 1000;
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);

/** Starting slots, pickiest first (a QB spot before a superflex), bench/IR/taxi dropped. */
export function starterSlots(slots: { slot: string; count: number }[]): string[] {
  const out: string[] = [];
  for (const s of slots) {
    const key = s.slot.toUpperCase();
    if (key === "BN" || key === "IR" || key === "TAXI" || key === "BENCH") continue;
    for (let i = 0; i < s.count; i += 1) out.push(key);
  }
  return out.sort((a, b) => nflSlotBreadth(a) - nflSlotBreadth(b));
}

/**
 * The best lineup from a pool by `value`. `prefer` ids win ties, so a manager is never marked
 * wrong for starting one of two players who scored the same.
 */
export function bestLineup(
  pool: { id: string; position: string; value: number }[],
  slots: string[],
  prefer: Set<string> = new Set(),
): { ids: string[]; total: number } {
  const ranked = [...pool].sort((a, b) => b.value - a.value || Number(prefer.has(b.id)) - Number(prefer.has(a.id)));
  const used = new Set<string>();
  let total = 0;
  for (const slot of slots) {
    const pick = ranked.find((p) => !used.has(p.id) && nflSlotAccepts(slot, p.position));
    if (!pick) continue;
    used.add(pick.id);
    total += pick.value;
  }
  return { ids: [...used], total: r1(total) };
}

export interface WeekLine {
  week: number;
  /** Final score and the opponent's, when the week had a game. */
  points: number;
  projected: number | null;
  opp: string | null;
  oppPoints: number | null;
  result: "W" | "L" | "T" | null;
  /** Teams outscored / teams in the league that week, minus one. */
  allPlayWins: number;
  allPlayGames: number;
  /** Lineup numbers; null when that week's lineup isn't on record. */
  lineup: null | {
    spots: number;
    right: number;
    started: number;
    best: number;
    left: number;
    /** Lineup differed from the projections' pick, and by how much it beat (or lost to) it. */
    gut: null | { net: number; swaps: number };
    perfect: boolean;
    /** Lost, but the best lineup would have beaten what the opponent scored. */
    lineupLoss: boolean;
  };
}

export interface PlayerNote { id: string; name: string; position: string; headshot: string | null; value: number; week?: number; detail?: string }

export interface TeamStats {
  teamId: string;
  name: string;
  logo: string | null;
  weeks: WeekLine[];
  record: { w: number; l: number; t: number };
  lineup: {
    weeks: number;
    spots: number;
    right: number;
    /** right / spots, 0–1. Null with no lineup on record. */
    accuracy: number | null;
    /** starters' points / best possible points, 0–1. */
    efficiency: number | null;
    left: number;
    leftPerWeek: number;
    perfectWeeks: number;
    lineupLosses: number;
    gut: { weeks: number; ahead: number; behind: number; net: number };
    bestCall: PlayerNote | null;
    worstSit: PlayerNote | null;
  };
  scoring: {
    pf: number; pa: number; avg: number; high: { week: number; points: number } | null; low: { week: number; points: number } | null;
    /** Standard deviation of weekly scores: lower = steadier. */
    swing: number;
    topWeeks: number; bottomWeeks: number;
    beatProjection: number; projectionWeeks: number; vsProjection: number;
  };
  luck: {
    allPlay: { w: number; l: number; t: number }; allPlayPct: number;
    expectedWins: number; luck: number;
    close: { w: number; l: number }; biggestWin: { week: number; margin: number; opp: string } | null; worstLoss: { week: number; margin: number; opp: string } | null;
    longestWin: number; longestLoss: number;
  };
  /** Starter points a week by position, with this team's rank in the league (1 = most). */
  positions: { position: string; perWeek: number; rank: number; of: number; leagueAvg: number }[];
  players: {
    mvp: PlayerNote | null; bestGame: PlayerNote | null; benchMvp: PlayerNote | null; ironMan: PlayerNote | null;
    booms: number; busts: number;
  };
  /** League rank (1 = best) for the headline numbers. */
  ranks: Record<"accuracy" | "left" | "pf" | "luck" | "allPlay" | "swing" | "gut", number | null>;
}

export interface Leaderboard { key: string; label: string; hint: string; rows: { teamId: string; name: string; value: number; display: string }[] }

export interface LeagueStats {
  teams: TeamStats[];
  weeks: number[];
  lineupWeeks: number[];
  leaders: Leaderboard[];
  /** League-wide notes worth a line: the best and worst lineup weeks of the season. */
  notes: { best: { teamId: string; name: string; week: number; text: string } | null; worst: { teamId: string; name: string; week: number; text: string } | null };
}

export const CLOSE_GAME = 10;
export const BOOM = 25;
export const BUST = 5;

const stdev = (a: number[]) => {
  if (a.length < 2) return 0;
  const m = sum(a) / a.length;
  return Math.sqrt(sum(a.map((x) => (x - m) ** 2)) / (a.length - 1));
};

function rankOf(values: (number | null)[], higherIsBetter: boolean): (number | null)[] {
  return values.map((v) => (v == null ? null : 1 + values.filter((o) => o != null && (higherIsBetter ? o > v : o < v)).length));
}

export function computeFantasyStats(input: StatsInput): LeagueStats {
  const slots = starterSlots(input.slots);
  const lineupSet = new Set(input.lineupWeeks);
  const name = new Map(input.teams.map((t) => [t.id, t.name]));
  const scoreOf = (t: string, w: number) => input.score(t, w);
  const oppOf = (t: string, w: number) => {
    const g = input.games.find((x) => x.week === w && (x.home === t || x.away === t));
    return g ? (g.home === t ? g.away : g.home) : null;
  };
  const note = (id: string, value: number, extra: Partial<PlayerNote> = {}): PlayerNote | null => {
    const p = input.players.get(id);
    return p ? { id, name: p.name, position: p.position, headshot: p.headshot, value: r1(value), ...extra } : null;
  };

  // Every team's score per week, for all-play and top/bottom weeks.
  const weekScores = new Map<number, { teamId: string; points: number }[]>();
  for (const w of input.weeks) {
    weekScores.set(w, input.teams.map((t) => ({ teamId: t.id, s: scoreOf(t.id, w) })).filter((x) => x.s).map((x) => ({ teamId: x.teamId, points: x.s!.actual })));
  }

  const posPoints = new Map<string, Map<string, number>>(); // teamId -> position -> starter points
  const teams: TeamStats[] = input.teams.map((team) => {
    const lines: WeekLine[] = [];
    const starterPts = new Map<string, number>();
    const benchPts = new Map<string, number>();
    const starts = new Map<string, number>();
    let bestGame: PlayerNote | null = null;
    let bestCall: PlayerNote | null = null;
    let worstSit: PlayerNote | null = null;
    let booms = 0, busts = 0, allPlayTies = 0;
    const byPos = new Map<string, number>();

    for (const w of input.weeks) {
      const s = scoreOf(team.id, w);
      if (!s) continue;
      const oppId = oppOf(team.id, w);
      const o = oppId ? scoreOf(oppId, w) : null;
      const all = weekScores.get(w) ?? [];
      const others = all.filter((x) => x.teamId !== team.id);
      const line: WeekLine = {
        week: w, points: r1(s.actual), projected: s.projected > 0 ? r1(s.projected) : null,
        opp: oppId ? name.get(oppId) ?? null : null, oppPoints: o ? r1(o.actual) : null,
        result: o ? (s.actual > o.actual ? "W" : s.actual < o.actual ? "L" : "T") : null,
        allPlayWins: others.filter((x) => s.actual > x.points).length + others.filter((x) => s.actual === x.points).length * 0.5,
        allPlayGames: others.length,
        lineup: null,
      };
      allPlayTies += others.filter((x) => s.actual === x.points).length;
      const lu = lineupSet.has(w) ? input.lineup(team.id, w) : null;
      if (lu && lu.starters.length) {
        const row = (id: string) => {
          const p = input.players.get(id);
          return p ? { id, position: p.position, pts: p.pts[w] ?? 0, proj: p.proj[w] ?? 0 } : null;
        };
        const starters = lu.starters.map(row).filter((x): x is NonNullable<ReturnType<typeof row>> => !!x);
        const bench = lu.bench.map(row).filter((x): x is NonNullable<ReturnType<typeof row>> => !!x);
        const pool = [...starters, ...bench];
        const startedIds = new Set(starters.map((p) => p.id));
        const started = r1(sum(starters.map((p) => p.pts)));
        const best = bestLineup(pool.map((p) => ({ id: p.id, position: p.position, value: p.pts })), slots, startedIds);
        const bestIds = new Set(best.ids);
        const right = starters.filter((p) => bestIds.has(p.id)).length;
        const left = Math.max(0, r1(best.total - started));

        // The lineup the projections would have set, when projections are on record for this week.
        let gut: NonNullable<WeekLine["lineup"]>["gut"] = null;
        const haveProj = starters.filter((p) => p.proj > 0).length >= Math.ceil(starters.length * 0.6);
        if (haveProj) {
          const byProj = bestLineup(pool.map((p) => ({ id: p.id, position: p.position, value: p.proj })), slots, startedIds);
          const projIds = new Set(byProj.ids);
          const mine = starters.filter((p) => !projIds.has(p.id));
          if (mine.length) {
            const theirs = r1(sum(pool.filter((p) => projIds.has(p.id)).map((p) => p.pts)));
            gut = { net: r1(started - theirs), swaps: mine.length };
            // Best gut call: the player you started against the projections who scored the most.
            const benched = pool.filter((p) => projIds.has(p.id) && !startedIds.has(p.id));
            for (const p of mine) {
              const over = benched.filter((b) => b.position === p.position).sort((a, b) => b.proj - a.proj)[0] ?? [...benched].sort((a, b) => b.proj - a.proj)[0];
              if (!over || p.pts <= over.pts) continue;
              if (!bestCall || p.pts - over.pts > (bestCall.value ?? 0)) {
                const ov = input.players.get(over.id);
                bestCall = note(p.id, p.pts - over.pts, { week: w, detail: `Started over ${ov?.name ?? "the projected starter"} (projected ${r1(p.proj).toFixed(1)} to ${r1(over.proj).toFixed(1)}), scored ${r1(p.pts).toFixed(1)} to ${r1(over.pts).toFixed(1)}` });
              }
            }
          }
        }
        // Worst sit: the benched player who belonged in the lineup, against the starter he should have replaced.
        for (const b of bench.filter((p) => bestIds.has(p.id))) {
          const outs = starters.filter((p) => !bestIds.has(p.id));
          const swap = outs.filter((p) => p.position === b.position).sort((a, c) => a.pts - c.pts)[0] ?? [...outs].sort((a, c) => a.pts - c.pts)[0];
          if (!swap) continue;
          const cost = b.pts - swap.pts;
          if (cost > 0 && (!worstSit || cost > worstSit.value)) {
            const sw = input.players.get(swap.id);
            worstSit = note(b.id, cost, { week: w, detail: `Sat with ${r1(b.pts).toFixed(1)} while ${sw?.name ?? "a starter"} scored ${r1(swap.pts).toFixed(1)}` });
          }
        }
        line.lineup = {
          spots: starters.length, right, started, best: best.total, left, gut,
          perfect: left < 0.05,
          lineupLoss: Boolean(o && line.result === "L" && s.actual + left > o.actual),
        };
        for (const p of starters) {
          starterPts.set(p.id, (starterPts.get(p.id) ?? 0) + p.pts);
          starts.set(p.id, (starts.get(p.id) ?? 0) + 1);
          byPos.set(p.position, (byPos.get(p.position) ?? 0) + p.pts);
          if (p.pts >= BOOM) booms += 1;
          if (p.pts < BUST) busts += 1;
          if (!bestGame || p.pts > bestGame.value) bestGame = note(p.id, p.pts, { week: w });
        }
        for (const p of bench) benchPts.set(p.id, (benchPts.get(p.id) ?? 0) + p.pts);
      }
      lines.push(line);
    }
    posPoints.set(team.id, byPos);

    const played = lines.filter((l) => l.result);
    const withLu = lines.filter((l) => l.lineup);
    const spots = sum(withLu.map((l) => l.lineup!.spots));
    const right = sum(withLu.map((l) => l.lineup!.right));
    const startedTotal = sum(withLu.map((l) => l.lineup!.started));
    const bestTotal = sum(withLu.map((l) => l.lineup!.best));
    const left = r1(sum(withLu.map((l) => l.lineup!.left)));
    const guts = withLu.map((l) => l.lineup!.gut).filter((g): g is { net: number; swaps: number } => !!g);
    const points = lines.map((l) => l.points);
    const proj = lines.filter((l) => l.projected != null);
    const allW = sum(lines.map((l) => l.allPlayWins));
    const allG = sum(lines.map((l) => l.allPlayGames));
    const expectedWins = r1(sum(played.map((l) => (l.allPlayGames ? l.allPlayWins / l.allPlayGames : 0.5))));
    const wins = played.filter((l) => l.result === "W").length;
    const margins = played.map((l) => ({ week: l.week, margin: r1(l.points - (l.oppPoints ?? 0)), opp: l.opp ?? "" }));
    let run = 0, lastRes: string | null = null, longestWin = 0, longestLoss = 0;
    for (const l of played) {
      run = l.result === lastRes ? run + 1 : 1;
      lastRes = l.result;
      if (l.result === "W") longestWin = Math.max(longestWin, run);
      if (l.result === "L") longestLoss = Math.max(longestLoss, run);
    }
    const top = (m: Map<string, number>) => [...m.entries()].sort((a, b) => b[1] - a[1])[0];
    const mvp = top(starterPts), bench = top(benchPts), iron = top(starts);
    const hi = lines.length ? lines.reduce((a, b) => (b.points > a.points ? b : a)) : null;
    const lo = lines.length ? lines.reduce((a, b) => (b.points < a.points ? b : a)) : null;

    return {
      teamId: team.id, name: team.name, logo: team.logo ?? null, weeks: lines,
      record: { w: wins, l: played.filter((l) => l.result === "L").length, t: played.filter((l) => l.result === "T").length },
      lineup: {
        weeks: withLu.length, spots, right,
        accuracy: spots ? r3(right / spots) : null,
        efficiency: bestTotal > 0 ? r3(startedTotal / bestTotal) : null,
        left, leftPerWeek: withLu.length ? r1(left / withLu.length) : 0,
        perfectWeeks: withLu.filter((l) => l.lineup!.perfect).length,
        lineupLosses: withLu.filter((l) => l.lineup!.lineupLoss).length,
        gut: { weeks: guts.length, ahead: guts.filter((g) => g.net > 0).length, behind: guts.filter((g) => g.net < 0).length, net: r1(sum(guts.map((g) => g.net))) },
        bestCall, worstSit,
      },
      scoring: {
        pf: r1(sum(points)), pa: r1(sum(played.map((l) => l.oppPoints ?? 0))), avg: lines.length ? r1(sum(points) / lines.length) : 0,
        high: hi ? { week: hi.week, points: hi.points } : null, low: lo ? { week: lo.week, points: lo.points } : null,
        swing: r1(stdev(points)),
        topWeeks: lines.filter((l) => l.allPlayGames > 0 && l.allPlayWins === l.allPlayGames).length,
        bottomWeeks: lines.filter((l) => l.allPlayGames > 0 && l.allPlayWins === 0).length,
        beatProjection: proj.filter((l) => l.points > (l.projected ?? 0)).length, projectionWeeks: proj.length,
        vsProjection: proj.length ? r1(sum(proj.map((l) => l.points - (l.projected ?? 0))) / proj.length) : 0,
      },
      luck: {
        allPlay: { w: Math.round(allW - allPlayTies * 0.5), l: Math.round(allG - allW - allPlayTies * 0.5), t: allPlayTies }, allPlayPct: allG ? r3(allW / allG) : 0,
        expectedWins, luck: r1(wins + played.filter((l) => l.result === "T").length * 0.5 - expectedWins),
        close: {
          w: played.filter((l) => l.result === "W" && Math.abs(l.points - (l.oppPoints ?? 0)) <= CLOSE_GAME).length,
          l: played.filter((l) => l.result === "L" && Math.abs(l.points - (l.oppPoints ?? 0)) <= CLOSE_GAME).length,
        },
        biggestWin: margins.filter((m) => m.margin > 0).sort((a, b) => b.margin - a.margin)[0] ?? null,
        worstLoss: margins.filter((m) => m.margin < 0).sort((a, b) => a.margin - b.margin)[0] ?? null,
        longestWin, longestLoss,
      },
      positions: [],
      players: {
        mvp: mvp ? note(mvp[0], mvp[1], { detail: `${starts.get(mvp[0]) ?? 0} starts` }) : null,
        bestGame,
        benchMvp: bench && bench[1] > 0 ? note(bench[0], bench[1], { detail: "scored on your bench" }) : null,
        ironMan: iron ? note(iron[0], iron[1], { detail: "weeks in your lineup" }) : null,
        booms, busts,
      },
      ranks: { accuracy: null, left: null, pf: null, luck: null, allPlay: null, swing: null, gut: null },
    };
  });

  // League ranks.
  const put = (key: keyof TeamStats["ranks"], values: (number | null)[], higher: boolean) => {
    const ranks = rankOf(values, higher);
    teams.forEach((t, i) => { t.ranks[key] = ranks[i] ?? null; });
  };
  put("accuracy", teams.map((t) => t.lineup.accuracy), true);
  put("left", teams.map((t) => (t.lineup.weeks ? t.lineup.leftPerWeek : null)), false);
  put("pf", teams.map((t) => (t.weeks.length ? t.scoring.pf : null)), true);
  put("luck", teams.map((t) => (t.weeks.length ? t.luck.luck : null)), true);
  put("allPlay", teams.map((t) => (t.weeks.length ? t.luck.allPlayPct : null)), true);
  put("swing", teams.map((t) => (t.weeks.length > 1 ? t.scoring.swing : null)), false);
  put("gut", teams.map((t) => (t.lineup.gut.weeks ? t.lineup.gut.net : null)), true);

  // Position groups: starter points a week, ranked across the league.
  const positions = [...new Set([...posPoints.values()].flatMap((m) => [...m.keys()]))].filter((p) => ["QB", "RB", "WR", "TE", "K", "DEF"].includes(p));
  for (const pos of ["QB", "RB", "WR", "TE", "K", "DEF"].filter((p) => positions.includes(p))) {
    const per = teams.map((t) => (t.lineup.weeks ? (posPoints.get(t.teamId)?.get(pos) ?? 0) / t.lineup.weeks : null));
    const ranks = rankOf(per, true);
    const have = per.filter((v): v is number => v != null);
    const avg = have.length ? sum(have) / have.length : 0;
    teams.forEach((t, i) => {
      if (per[i] != null) t.positions.push({ position: pos, perWeek: r1(per[i]!), rank: ranks[i] ?? 0, of: have.length, leagueAvg: r1(avg) });
    });
  }

  const board = (key: string, label: string, hint: string, value: (t: TeamStats) => number | null, display: (v: number, t: TeamStats) => string, higher = true): Leaderboard => ({
    key, label, hint,
    rows: teams.map((t) => ({ t, v: value(t) })).filter((x): x is { t: TeamStats; v: number } => x.v != null)
      .sort((a, b) => (higher ? b.v - a.v : a.v - b.v))
      .map(({ t, v }) => ({ teamId: t.teamId, name: t.name, value: v, display: display(v, t) })),
  });
  const pct = (v: number) => `${Math.round(v * 100)}%`;
  const signed = (v: number) => `${v > 0 ? "+" : ""}${v.toFixed(1)}`;
  const leaders: Leaderboard[] = [
    board("accuracy", "Start/sit accuracy", "Lineup spots filled with the right player", (t) => t.lineup.accuracy, (v, t) => `${pct(v)} · ${t.lineup.right}/${t.lineup.spots}`),
    board("left", "Fewest points left on the bench", "Per week, against the best possible lineup", (t) => (t.lineup.weeks ? t.lineup.leftPerWeek : null), (v) => `${v.toFixed(1)} a week`, false),
    board("gut", "Best gut", "Points gained by going against the projections", (t) => (t.lineup.gut.weeks ? t.lineup.gut.net : null), (v, t) => `${signed(v)} · ${t.lineup.gut.ahead}-${t.lineup.gut.behind}`),
    board("pf", "Most points", "Total points scored", (t) => (t.weeks.length ? t.scoring.pf : null), (v, t) => `${v.toFixed(1)} · ${t.scoring.avg.toFixed(1)} a week`),
    board("allPlay", "Best all-play record", "Record if everyone played everyone each week", (t) => (t.weeks.length ? t.luck.allPlayPct : null), (_v, t) => `${t.luck.allPlay.w}-${t.luck.allPlay.l}${t.luck.allPlay.t ? `-${t.luck.allPlay.t}` : ""}`),
    board("luck", "Luckiest", "Real wins minus the wins the all-play record earned", (t) => (t.weeks.length ? t.luck.luck : null), (v) => `${signed(v)} wins`),
    board("swing", "Steadiest", "Smallest week-to-week swing in scoring", (t) => (t.weeks.length > 1 ? t.scoring.swing : null), (v) => `±${v.toFixed(1)}`, false),
    board("booms", "Most boom games", `Starters with ${BOOM}+ points`, (t) => (t.lineup.weeks ? t.players.booms : null), (v) => `${v}`),
  ].filter((b) => b.rows.length > 0);

  // Best and worst lineup weeks of the season, league-wide.
  let best: LeagueStats["notes"]["best"] = null, worst: LeagueStats["notes"]["worst"] = null;
  let worstLeft = 0, bestPts = -1;
  for (const t of teams) {
    for (const l of t.weeks) {
      if (!l.lineup) continue;
      if (l.lineup.perfect && l.points > bestPts) { bestPts = l.points; best = { teamId: t.teamId, name: t.name, week: l.week, text: `A perfect lineup: every starter belonged, ${l.points.toFixed(1)} points` }; }
      if (l.lineup.left > worstLeft) { worstLeft = l.lineup.left; worst = { teamId: t.teamId, name: t.name, week: l.week, text: `Left ${l.lineup.left.toFixed(1)} on the bench${l.lineup.lineupLoss ? " and it cost the game" : ""}` }; }
    }
  }
  return { teams, weeks: input.weeks, lineupWeeks: input.lineupWeeks, leaders, notes: { best, worst } };
}

/** One manager's numbers across several leagues (profile page). */
export interface CareerLine { leagueId: string; league: string; team: string; stats: Pick<TeamStats, "record" | "lineup" | "scoring" | "luck" | "ranks"> ; teams: number }
export interface CareerStats {
  leagues: CareerLine[];
  record: { w: number; l: number; t: number };
  accuracy: number | null;
  spots: number; right: number;
  left: number; leftPerWeek: number;
  gut: { weeks: number; ahead: number; behind: number; net: number };
  pf: number; luck: number; perfectWeeks: number; lineupLosses: number;
}

export function careerStats(lines: CareerLine[]): CareerStats {
  const spots = sum(lines.map((l) => l.stats.lineup.spots));
  const right = sum(lines.map((l) => l.stats.lineup.right));
  const weeks = sum(lines.map((l) => l.stats.lineup.weeks));
  const left = r1(sum(lines.map((l) => l.stats.lineup.left)));
  return {
    leagues: lines,
    record: { w: sum(lines.map((l) => l.stats.record.w)), l: sum(lines.map((l) => l.stats.record.l)), t: sum(lines.map((l) => l.stats.record.t)) },
    accuracy: spots ? r3(right / spots) : null, spots, right,
    left, leftPerWeek: weeks ? r1(left / weeks) : 0,
    gut: {
      weeks: sum(lines.map((l) => l.stats.lineup.gut.weeks)), ahead: sum(lines.map((l) => l.stats.lineup.gut.ahead)),
      behind: sum(lines.map((l) => l.stats.lineup.gut.behind)), net: r1(sum(lines.map((l) => l.stats.lineup.gut.net))),
    },
    pf: r1(sum(lines.map((l) => l.stats.scoring.pf))), luck: r1(sum(lines.map((l) => l.stats.luck.luck))),
    perfectWeeks: sum(lines.map((l) => l.stats.lineup.perfectWeeks)), lineupLosses: sum(lines.map((l) => l.stats.lineup.lineupLosses)),
  };
}
