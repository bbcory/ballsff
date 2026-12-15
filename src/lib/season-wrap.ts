/**
 * Season Wrapped (pure): one story per team built from the finished season —
 * record and finish, playoff run, best and worst weeks, the players who carried
 * it, the bench, the draft, moves and trades, luck, the rival, awards and the
 * manager type. Every number comes from the same inputs superlatives use.
 */
import { optimalPoints, type Award, type SuperlativesInput } from "./superlatives";
import type { CeremonyEntry, PlayoffOutcome } from "./season-finale";

const r1 = (n: number) => Math.round(n * 10) / 10;
const f1 = (n: number) => r1(n).toFixed(1);

export interface WrapPlayer { id: string; name: string; position: string; headshot: string | null; pts: number; starts: number; best: { week: number; pts: number } | null }
export interface WrapWeek { week: number; pts: number; opp: string | null; oppPts: number | null; won: boolean | null }

export interface TeamWrap {
  teamId: string;
  teamName: string;
  logo: string | null;
  season: number;
  leagueName: string;
  sport: string;
  teams: number;
  record: { w: number; l: number; t: number };
  rank: number;
  pf: number;
  pfRank: number;
  pa: number;
  ppg: number;
  leagueAvgPpg: number;
  outcome: PlayoffOutcome;
  bestWeek: WrapWeek | null;
  worstWeek: WrapWeek | null;
  /** Top started players (football only). */
  players: WrapPlayer[];
  /** Share of all started points that came from the top player, 0–1. */
  mvpShare: number;
  bench: { left: number; costlyLosses: number; worst: { week: number; left: number; lostBy: number | null } | null } | null;
  draft: { best: { name: string; detail: string } | null; worst: { name: string; detail: string } | null; firstPick: { name: string; pts: number } | null } | null;
  moves: { adds: number; drops: number; trades: number; bestAdd: { name: string; pts: number } | null; worstDrop: { name: string; pts: number } | null };
  luck: { allPlayW: number; allPlayL: number; expectedWins: number; diff: number; toughLosses: number; luckyWins: number };
  rival: { teamId: string; name: string; w: number; l: number; pf: number; pa: number } | null;
  biggestWin: { week: number; margin: number; opp: string; pts: number; oppPts: number } | null;
  worstLoss: { week: number; margin: number; opp: string; pts: number; oppPts: number } | null;
  closeGames: { w: number; l: number };
  streak: { win: number; lose: number };
  awards: { key: string; title: string; display: string; negative: boolean }[];
  archetype: { key: string; title: string; line: string };
  headline: string;
  /** Short lines for the final summary card. */
  highlights: string[];
}

export interface LeagueWrap {
  /** Consolation ladder result, when it was played (Dec 15, 2026). */
  consolation?: { championId: string; runnerUpId: string | null } | null | undefined;
  season: number;
  leagueName: string;
  sport: string;
  champion: { teamId: string; name: string } | null;
  runnerUp: { teamId: string; name: string } | null;
  standings: { teamId: string; name: string; w: number; l: number; t: number; pf: number; label: string }[];
  totals: { points: number; games: number; trades: number; adds: number };
  highestWeek: { teamId: string; name: string; week: number; pts: number } | null;
  closestGame: { week: number; winner: string; loser: string; margin: number } | null;
  biggestBlowout: { week: number; winner: string; loser: string; margin: number } | null;
  topPlayer: { name: string; teamName: string; pts: number } | null;
}

/** What the Awards Night / Wrapped screens get for one league. */
export interface FinaleView {
  leagueId: string;
  /** early: the season isn't over, but the viewer's team is out, so his own Wrapped is ready (Dec 14, 2026). */
  state: "final" | "preview" | "waiting" | "early";
  season: number;
  leagueName: string;
  sport: string;
  championTeamId: string | null;
  teams: { id: string; name: string; logo: string | null }[];
  ceremony: CeremonyEntry[];
  league: LeagueWrap | null;
  myWrap: TeamWrap | null;
  myTeamId: string | null;
  waitingNote: string | null;
}

export interface WrapInput {
  season: number;
  leagueName: string;
  sport: string;
  teams: { id: string; name: string; logo: string | null }[];
  /** All finished weeks (regular season + playoffs). */
  input: SuperlativesInput;
  regularWeeks: number;
  outcomes: Map<string, PlayoffOutcome>;
  awards: Award[];
  ceremony: CeremonyEntry[];
  /** Ordered regular-season standings. */
  standings: { teamId: string; w: number; l: number; t: number; pf: number }[];
}

type Res = { week: number; opp: string; pts: number; oppPts: number; c: number };

export function buildSeasonWraps(x: WrapInput): { teams: Record<string, TeamWrap>; league: LeagueWrap } {
  const { input } = x;
  const name = new Map(x.teams.map((t) => [t.id, t.name]));
  const nm = (id: string | null | undefined) => (id ? name.get(id) ?? "Team" : "Team");
  const regWeeks = input.weeks.filter((w) => w <= x.regularWeeks);
  const regGames = input.games.filter((g) => g.week <= x.regularWeeks && regWeeks.includes(g.week));
  const pts = (id: string, w: number) => input.facts.get(id)?.pts[w] ?? 0;

  // Head-to-head results per team (regular season).
  const results = new Map<string, Res[]>();
  for (const g of regGames) {
    const a = input.score(g.home, g.week), b = input.score(g.away, g.week);
    if (!a || !b) continue;
    const c = a.actual > b.actual ? 1 : a.actual < b.actual ? -1 : 0;
    (results.get(g.home) ?? results.set(g.home, []).get(g.home)!).push({ week: g.week, opp: g.away, pts: a.actual, oppPts: b.actual, c });
    (results.get(g.away) ?? results.set(g.away, []).get(g.away)!).push({ week: g.week, opp: g.home, pts: b.actual, oppPts: a.actual, c: -c });
  }
  for (const r of results.values()) r.sort((p, q) => p.week - q.week);

  // League-wide context.
  const allScores: { teamId: string; week: number; pts: number }[] = [];
  for (const t of x.teams) for (const w of regWeeks) { const s = input.score(t.id, w); if (s && s.actual > 0) allScores.push({ teamId: t.id, week: w, pts: s.actual }); }
  const leagueAvgPpg = allScores.length ? allScores.reduce((a, s) => a + s.pts, 0) / allScores.length : 0;
  const pfOf = new Map(x.standings.map((s) => [s.teamId, s.pf]));
  const pfRank = new Map([...x.standings].sort((a, b) => b.pf - a.pf).map((s, i) => [s.teamId, i + 1]));
  const rankOf = new Map(x.standings.map((s, i) => [s.teamId, i + 1]));

  // All-play per team.
  const allPlay = new Map<string, { w: number; l: number }>();
  for (const w of regWeeks) {
    const wk = x.teams.map((t) => ({ t: t.id, s: input.score(t.id, w)?.actual })).filter((e): e is { t: string; s: number } => typeof e.s === "number" && e.s > 0);
    for (const a of wk) {
      const ap = allPlay.get(a.t) ?? { w: 0, l: 0 };
      for (const b of wk) if (b.t !== a.t) { if (a.s > b.s) ap.w++; else if (a.s < b.s) ap.l++; }
      allPlay.set(a.t, ap);
    }
  }
  const medianOf = new Map<number, number>();
  for (const w of regWeeks) {
    const xs = allScores.filter((s) => s.week === w).map((s) => s.pts).sort((a, b) => a - b);
    medianOf.set(w, xs[Math.floor(xs.length / 2)] ?? 0);
  }

  // Moves.
  const addsBy = new Map<string, number>(), dropsBy = new Map<string, number>();
  for (const a of input.acquisitions) if (a.how === "pickup") addsBy.set(a.teamId, (addsBy.get(a.teamId) ?? 0) + 1);
  for (const d of input.drops ?? []) dropsBy.set(d.teamId, (dropsBy.get(d.teamId) ?? 0) + 1);
  const tradeBy = new Map(input.trades.map((t) => [t.teamId, t.count]));
  const awardWins = new Map<string, Award[]>();
  for (const a of x.awards) { const t = a.rows[0]?.teamId; if (t) (awardWins.get(t) ?? awardWins.set(t, []).get(t)!).push(a); }
  const momentFor = (key: string, teamId: string) => x.awards.find((a) => a.key === key)?.rows.find((r) => r.teamId === teamId) ?? null;

  // League-wide top player (started points, all weeks).
  let topPlayer: LeagueWrap["topPlayer"] = null;
  const wraps: Record<string, TeamWrap> = {};
  const medianMoves = median(x.teams.map((t) => (addsBy.get(t.id) ?? 0) + (tradeBy.get(t.id) ?? 0)));

  for (const t of x.teams) {
    const res = results.get(t.id) ?? [];
    const w = res.filter((r) => r.c > 0).length, l = res.filter((r) => r.c < 0).length, ti = res.filter((r) => r.c === 0).length;
    const myScores = regWeeks.map((wk) => ({ week: wk, s: input.score(t.id, wk) })).filter((e) => e.s && e.s.actual > 0) as { week: number; s: { actual: number; projected: number } }[];
    const pf = pfOf.get(t.id) ?? myScores.reduce((a, e) => a + e.s.actual, 0);
    const pa = res.reduce((a, r) => a + r.oppPts, 0);
    const weekOf = (e: { week: number; s: { actual: number } }): WrapWeek => {
      const r = res.find((q) => q.week === e.week);
      return { week: e.week, pts: r1(e.s.actual), opp: r ? nm(r.opp) : null, oppPts: r ? r1(r.oppPts) : null, won: r ? r.c > 0 : null };
    };
    const byPts = [...myScores].sort((a, b) => b.s.actual - a.s.actual);
    const bestWeek = byPts[0] ? weekOf(byPts[0]) : null;
    const worstWeek = byPts.at(-1) ? weekOf(byPts.at(-1)!) : null;

    // Players and bench (football: saved lineups + player facts).
    const tally = new Map<string, WrapPlayer>();
    let left = 0, costly = 0, startedTotal = 0;
    let worstBench: { week: number; left: number; lostBy: number | null } | null = null;
    let hasLineups = false;
    for (const wk of input.weeks) {
      const lu = input.lineup(t.id, wk);
      if (!lu) continue;
      hasLineups = true;
      for (const id of lu.starters) {
        const f = input.facts.get(id);
        if (!f) continue;
        const v = pts(id, wk);
        startedTotal += v;
        const e = tally.get(id) ?? { id, name: f.name, position: f.position, headshot: f.headshot, pts: 0, starts: 0, best: null };
        e.pts = r1(e.pts + v); e.starts++;
        if (!e.best || v > e.best.pts) e.best = { week: wk, pts: r1(v) };
        tally.set(id, e);
      }
      if (wk > x.regularWeeks) continue;
      const roster = [...lu.starters, ...lu.bench];
      const startPts = lu.starters.reduce((a, id) => a + pts(id, wk), 0);
      const best = optimalPoints(roster.map((id) => ({ position: input.facts.get(id)?.position ?? "", pts: pts(id, wk) })), input.slots);
      const gone = Math.max(0, best - startPts);
      left += gone;
      const r = res.find((q) => q.week === wk);
      const lostBy = r && r.c < 0 ? r.oppPts - r.pts : null;
      if (lostBy !== null && gone > lostBy) costly++;
      if (gone > 0 && (!worstBench || gone > worstBench.left)) worstBench = { week: wk, left: r1(gone), lostBy: lostBy === null ? null : r1(lostBy) };
    }
    const players = [...tally.values()].sort((a, b) => b.pts - a.pts).slice(0, 5);
    if (players[0] && (!topPlayer || players[0].pts > topPlayer.pts)) topPlayer = { name: players[0].name, teamName: t.name, pts: players[0].pts };

    // Draft (from the season awards' moment rows, which already rank every pick).
    const steal = momentFor("steal", t.id), bust = momentFor("bust", t.id);
    const firstPickRow = input.draft.filter((p) => p.teamId === t.id).sort((a, b) => a.overall - b.overall)[0];
    const firstPick = firstPickRow ? { name: firstPickRow.name, pts: r1(input.weeks.reduce((a, wk) => a + (firstPickRow.playerId ? pts(firstPickRow.playerId, wk) : 0), 0)) } : null;
    const draft = input.draft.length ? {
      best: steal ? { name: (steal.detail ?? "").split(" · ")[0] ?? "", detail: steal.detail ?? "" } : null,
      worst: bust ? { name: (bust.detail ?? "").split(" · ")[0] ?? "", detail: bust.detail ?? "" } : null,
      firstPick,
    } : null;

    const bestAddRow = momentFor("best-add", t.id), worstDropRow = momentFor("worst-drop", t.id);
    const moves = {
      adds: addsBy.get(t.id) ?? 0, drops: dropsBy.get(t.id) ?? 0, trades: tradeBy.get(t.id) ?? 0,
      bestAdd: bestAddRow ? { name: (bestAddRow.detail ?? "").split(" · ")[0] ?? "", pts: bestAddRow.value } : null,
      worstDrop: worstDropRow ? { name: (worstDropRow.detail ?? "").split(" · ")[0] ?? "", pts: worstDropRow.value } : null,
    };

    const ap = allPlay.get(t.id) ?? { w: 0, l: 0 };
    const games = w + l + ti;
    const expectedWins = r1((ap.w / Math.max(1, ap.w + ap.l)) * games);
    const luck = {
      allPlayW: ap.w, allPlayL: ap.l, expectedWins, diff: r1(w - expectedWins),
      toughLosses: res.filter((r) => r.c < 0 && r.pts >= (medianOf.get(r.week) ?? 0)).length,
      luckyWins: res.filter((r) => r.c > 0 && r.pts < (medianOf.get(r.week) ?? 0)).length,
    };

    // Rival: most meetings (playoffs count), then the closest series.
    const series = new Map<string, { w: number; l: number; pf: number; pa: number }>();
    const playoffRes = x.outcomes.get(t.id)?.games ?? [];
    for (const r of [...res.map((q) => ({ opp: q.opp, pts: q.pts, oppPts: q.oppPts, won: q.c > 0, lost: q.c < 0 })), ...playoffRes.map((g) => ({ opp: g.opp, pts: g.pts, oppPts: g.oppPts, won: g.won, lost: !g.won }))]) {
      const s = series.get(r.opp) ?? { w: 0, l: 0, pf: 0, pa: 0 };
      if (r.won) s.w++; else if (r.lost) s.l++;
      s.pf += r.pts; s.pa += r.oppPts;
      series.set(r.opp, s);
    }
    const rivalE = [...series.entries()].sort((a, b) => (b[1].w + b[1].l) - (a[1].w + a[1].l) || Math.abs(a[1].pf - a[1].pa) - Math.abs(b[1].pf - b[1].pa))[0];
    const rival = rivalE ? { teamId: rivalE[0], name: nm(rivalE[0]), w: rivalE[1].w, l: rivalE[1].l, pf: r1(rivalE[1].pf), pa: r1(rivalE[1].pa) } : null;

    const wins = res.filter((r) => r.c > 0).sort((a, b) => (b.pts - b.oppPts) - (a.pts - a.oppPts));
    const losses = res.filter((r) => r.c < 0).sort((a, b) => (b.oppPts - b.pts) - (a.oppPts - a.pts));
    const biggestWin = wins[0] ? { week: wins[0].week, margin: r1(wins[0].pts - wins[0].oppPts), opp: nm(wins[0].opp), pts: r1(wins[0].pts), oppPts: r1(wins[0].oppPts) } : null;
    const worstLoss = losses[0] ? { week: losses[0].week, margin: r1(losses[0].oppPts - losses[0].pts), opp: nm(losses[0].opp), pts: r1(losses[0].pts), oppPts: r1(losses[0].oppPts) } : null;
    const closeGames = { w: res.filter((r) => r.c > 0 && r.pts - r.oppPts < 10).length, l: res.filter((r) => r.c < 0 && r.oppPts - r.pts < 10).length };
    let cur = 0, bestW = 0, worstL = 0;
    for (const r of res) { cur = r.c > 0 ? (cur > 0 ? cur + 1 : 1) : r.c < 0 ? (cur < 0 ? cur - 1 : -1) : 0; bestW = Math.max(bestW, cur); worstL = Math.min(worstL, cur); }

    const won = [...(awardWins.get(t.id) ?? []).map((a) => ({ key: a.key, title: a.title, display: a.rows[0]?.display ?? "", negative: !!a.negative }))];
    for (const c of x.ceremony) if (c.teamId === t.id && !won.some((a) => a.key === c.key)) won.push({ key: c.key, title: c.title, display: c.display, negative: c.tier === "shame" });

    const outcome = x.outcomes.get(t.id) ?? { teamId: t.id, seed: null, status: "missed", label: "Missed the playoffs", wins: 0, losses: 0, eliminatedBy: null, eliminatedRound: null, games: [] };
    const scoresSd = sd(myScores.map((e) => e.s.actual));
    const archetype = pickArchetype({
      moves: (addsBy.get(t.id) ?? 0) + (tradeBy.get(t.id) ?? 0), medianMoves, trades: tradeBy.get(t.id) ?? 0,
      luck: luck.diff, pfRank: pfRank.get(t.id) ?? 99, teams: x.teams.length, sd: scoresSd, avgSd: median(x.teams.map((o) => sd(regWeeks.map((wk) => input.score(o.id, wk)?.actual ?? 0).filter((v) => v > 0)))),
      benchShare: hasLineups && startedTotal > 0 ? left / (startedTotal + left) : null, champion: outcome.status === "champion", closeW: closeGames.w, closeL: closeGames.l,
    });

    const wrap: TeamWrap = {
      teamId: t.id, teamName: t.name, logo: t.logo, season: x.season, leagueName: x.leagueName, sport: x.sport, teams: x.teams.length,
      record: { w, l, t: ti }, rank: rankOf.get(t.id) ?? x.teams.length, pf: r1(pf), pfRank: pfRank.get(t.id) ?? x.teams.length, pa: r1(pa),
      ppg: r1(myScores.length ? pf / myScores.length : 0), leagueAvgPpg: r1(leagueAvgPpg), outcome,
      bestWeek, worstWeek, players, mvpShare: players[0] && startedTotal > 0 ? Math.round((players[0].pts / startedTotal) * 100) / 100 : 0,
      bench: hasLineups ? { left: r1(left), costlyLosses: costly, worst: worstBench } : null,
      draft, moves, luck, rival, biggestWin, worstLoss, closeGames, streak: { win: bestW, lose: -worstL },
      awards: won, archetype, headline: "", highlights: [],
    };
    wrap.headline = headlineFor(wrap);
    wrap.highlights = highlightsFor(wrap);
    wraps[t.id] = wrap;
  }

  // League story.
  const all = [...results.entries()].flatMap(([teamId, rs]) => rs.filter((r) => r.c > 0).map((r) => ({ teamId, ...r })));
  const closest = [...all].sort((a, b) => (a.pts - a.oppPts) - (b.pts - b.oppPts))[0];
  const blow = [...all].sort((a, b) => (b.pts - b.oppPts) - (a.pts - a.oppPts))[0];
  const high = [...allScores].sort((a, b) => b.pts - a.pts)[0];
  const champ = [...x.outcomes.values()].find((o) => o.status === "champion");
  const ru = [...x.outcomes.values()].find((o) => o.status === "runner-up");
  const league: LeagueWrap = {
    season: x.season, leagueName: x.leagueName, sport: x.sport,
    champion: champ ? { teamId: champ.teamId, name: nm(champ.teamId) } : null,
    runnerUp: ru ? { teamId: ru.teamId, name: nm(ru.teamId) } : null,
    standings: x.standings.map((s) => ({ teamId: s.teamId, name: nm(s.teamId), w: s.w, l: s.l, t: s.t, pf: r1(s.pf), label: x.outcomes.get(s.teamId)?.label ?? "" })),
    totals: {
      points: r1(allScores.reduce((a, s) => a + s.pts, 0)), games: regGames.length,
      trades: Math.round(input.trades.reduce((a, t) => a + t.count, 0) / 2), adds: input.acquisitions.filter((a) => a.how === "pickup").length,
    },
    highestWeek: high ? { teamId: high.teamId, name: nm(high.teamId), week: high.week, pts: r1(high.pts) } : null,
    closestGame: closest ? { week: closest.week, winner: nm(closest.teamId), loser: nm(closest.opp), margin: r1(closest.pts - closest.oppPts) } : null,
    biggestBlowout: blow ? { week: blow.week, winner: nm(blow.teamId), loser: nm(blow.opp), margin: r1(blow.pts - blow.oppPts) } : null,
    topPlayer,
  };
  return { teams: wraps, league };
}

function median(xs: number[]) {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)]! : 0;
}
function sd(xs: number[]) {
  if (xs.length < 2) return 0;
  const m = xs.reduce((a, b) => a + b, 0) / xs.length;
  return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length);
}

export const ARCHETYPES = {
  closer: { title: "The Closer", line: "Saved your best for the playoffs and walked out with the trophy." },
  tinkerer: { title: "The Tinkerer", line: "If there was a move to make, you'd already made it." },
  dealer: { title: "The Dealmaker", line: "Your trade button got more use than anyone's." },
  autopilot: { title: "Set It and Forget It", line: "You trusted your draft and barely touched the roster." },
  juggernaut: { title: "The Juggernaut", line: "Nobody put up points like you." },
  charmed: { title: "The Lucky Charm", line: "Your record says more than your scores did. Take the wins." },
  snakebit: { title: "Snakebit", line: "You scored enough to win a lot more than you did." },
  rollercoaster: { title: "The Rollercoaster", line: "Huge weeks, rough weeks, never boring." },
  benchwarmer: { title: "Bench Regret", line: "Some of your best weeks happened on your bench." },
  clutch: { title: "Ice in the Veins", line: "Close games went your way." },
  grinder: { title: "The Grinder", line: "Steady, week after week. No shortcuts." },
} as const;
export type ArchetypeKey = keyof typeof ARCHETYPES;

export function pickArchetype(s: {
  moves: number; medianMoves: number; trades: number; luck: number; pfRank: number; teams: number; sd: number; avgSd: number;
  benchShare: number | null; champion: boolean; closeW: number; closeL: number;
}): { key: ArchetypeKey; title: string; line: string } {
  const pick = (key: ArchetypeKey) => ({ key, ...ARCHETYPES[key] });
  if (s.champion) return pick("closer");
  if (s.pfRank === 1) return pick("juggernaut");
  if (s.luck >= 2) return pick("charmed");
  if (s.luck <= -2) return pick("snakebit");
  if (s.trades >= 3) return pick("dealer");
  if (s.closeW >= 3 && s.closeW >= s.closeL + 2) return pick("clutch");
  if (s.benchShare !== null && s.benchShare >= 0.12) return pick("benchwarmer");
  if (s.medianMoves > 0 && s.moves >= s.medianMoves * 1.6 && s.moves >= 8) return pick("tinkerer");
  if (s.moves <= Math.max(1, s.medianMoves * 0.4)) return pick("autopilot");
  if (s.avgSd > 0 && s.sd >= s.avgSd * 1.2) return pick("rollercoaster");
  return pick("grinder");
}

const ord = (n: number) => `${n}${n % 10 === 1 && n % 100 !== 11 ? "st" : n % 10 === 2 && n % 100 !== 12 ? "nd" : n % 10 === 3 && n % 100 !== 13 ? "rd" : "th"}`;

export function headlineFor(w: TeamWrap) {
  const rec = `${w.record.w}-${w.record.l}${w.record.t ? `-${w.record.t}` : ""}`;
  switch (w.outcome.status) {
    case "champion": return `Champions. ${rec} and a title.`;
    case "runner-up": return `${rec}, all the way to the final.`;
    case "eliminated": return `${rec}, ${w.outcome.label.toLowerCase()}.`;
    default:
      if (w.outcome.consolation === "champion") return `${rec}. Missed the playoffs, won the consolation ladder.`;
      return w.rank === w.teams ? `${rec}. Last place, and next year starts now.` : `${rec}, ${ord(w.rank)} of ${w.teams}.`;
  }
}

export function highlightsFor(w: TeamWrap) {
  const out: string[] = [];
  out.push(`${f1(w.pf)} points · ${ord(w.pfRank)} in the league`);
  if (w.players[0]) out.push(`MVP: ${w.players[0].name} (${f1(w.players[0].pts)})`);
  if (w.bestWeek) out.push(`Best week: ${f1(w.bestWeek.pts)} in Week ${w.bestWeek.week}`);
  if (w.moves.bestAdd) out.push(`Best add: ${w.moves.bestAdd.name}`);
  if (w.rival) out.push(`Rival: ${w.rival.name} (${w.rival.w}-${w.rival.l})`);
  if (w.bench) out.push(`${f1(w.bench.left)} points left on the bench`);
  const pos = w.awards.filter((a) => !a.negative).length;
  if (pos) out.push(`${pos} award${pos === 1 ? "" : "s"} won`);
  return out.slice(0, 6);
}
