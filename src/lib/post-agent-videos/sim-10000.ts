/**
 * We Simmed It 10,000 Times (social/templates/sim-10000): the week's biggest upcoming game played 10,000 times
 * from this season's real scoring. Each team's points come from drives (TD / FG / nothing) around its expected
 * score; the fantasy players' points ride on their team's score around their Lab projection. Seeded, so the
 * same day gives the same episode. A simulation, never a prediction: no odds or lines anywhere.
 */
import type { LabPlayer } from "@/lib/lab";
import type { BuildInput, BuildResult } from "./shared";
import { eyebrow, gauss, mean, round1, seeded, SKILL, sum, teamName, weeks } from "./shared";

export const id = "sim-10000";
export const offseason = false;
export const RUNS = 10_000;

/** One team's score for one run: about 11 drives, each a TD, a field goal or nothing. */
function teamScore(expected: number, pace: number, rand: () => number) {
  const drives = Math.max(8, Math.round(11 * pace));
  const ptd = Math.max(0.05, Math.min(0.5, expected / (drives * (7 + 3 * 0.65))));
  const pfg = 0.65 * ptd;
  let s = 0;
  for (let i = 0; i < drives; i++) {
    const u = rand();
    s += u < ptd ? 7 : u < ptd + pfg ? 3 : 0;
  }
  return s;
}

export function simulateGame(expA: number, expH: number, players: Array<{ proj: number; ceiling: number; home: boolean }>, seed: number, runs = RUNS) {
  const rand = seeded(seed);
  const scores: Array<[number, number]> = [];
  const pp: number[][] = players.map(() => []);
  for (let i = 0; i < runs; i++) {
    const pace = 1 + 0.12 * gauss(rand);
    let a = teamScore(expA, pace, rand), h = teamScore(expH, pace, rand);
    while (a === h) { if (rand() < 0.5) a += 3; else h += 3; }   // overtime: someone kicks it
    scores.push([a, h]);
    players.forEach((p, j) => {
      const team = p.home ? h : a, exp = p.home ? expH : expA;
      const sigma = Math.min(0.7, Math.max(0.3, Math.log(Math.max(p.ceiling, p.proj * 1.3) / Math.max(1, p.proj)) / 1.28));
      pp[j]!.push(Math.max(0, p.proj * (0.55 + 0.45 * team / Math.max(1, exp)) * Math.exp(sigma * gauss(rand) - sigma * sigma / 2)));
    });
  }
  return { scores, pp };
}

const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s[Math.floor(s.length / 2)] ?? 0; };

export function build(input: BuildInput): BuildResult {
  const { pool, intel, recent, extra } = input;
  const games = intel.games.filter((g) => g.week === pool.week);
  if (!games.length) return { fail: "No games on the schedule this week." };
  const byTeam = new Map<string, LabPlayer[]>();
  for (const p of pool.players) if ((SKILL as readonly string[]).includes(p.pos)) byTeam.set(p.team, [...(byTeam.get(p.team) ?? []), p]);
  const kickoff = (t: string) => (byTeam.get(t) ?? []).map((p) => p.kickoff).find(Boolean) ?? null;
  const dayStart = Date.parse(`${input.day}T05:00:00Z`);
  const upcoming = games.filter((g) => { const k = kickoff(g.home); return !k || Date.parse(k) >= dayStart; });
  if (!upcoming.length) return { fail: "Every game this week has already kicked off." };
  // Prime time first (8 PM ET or later, or not a Sunday), then the most fantasy points on the field.
  const prime = (g: { home: string }) => { const k = kickoff(g.home); if (!k) return 0; const d = new Date(Date.parse(k) - 5 * 3_600_000); return d.getUTCHours() >= 20 || d.getUTCDay() !== 0 ? 1 : 0; };
  const proj = (t: string) => sum((byTeam.get(t) ?? []).map((p) => p.week));
  const game = [...upcoming].sort((a, b) => prime(b) - prime(a) || proj(b.home) + proj(b.away) - proj(a.home) - proj(a.away))[0]!;
  const A = game.away, H = game.home;
  // Expected points: the team's own scoring pace from its players' recorded weeks, nudged by its opponent's allowed points.
  const offPace = (t: string) => {
    const per = new Map<number, number>();
    for (const p of byTeam.get(t) ?? []) for (const w of weeks(intel, p.id)) if ((w.team ?? p.team) === t) per.set(w.w, (per.get(w.w) ?? 0) + w.ppr);
    return per.size ? mean([...per.values()]) : 90;
  };
  const leagueOff = mean([...new Set(pool.players.map((p) => p.team))].map(offPace));
  const allowedBy = (t: string) => sum(intel.allowed.filter((a) => a.team === t).map((a) => a.season ?? 0)) || leagueOff;
  const leagueDef = mean([...new Set(intel.allowed.map((a) => a.team))].map(allowedBy)) || leagueOff;
  const exp = (off: string, def: string, home: boolean) => round1(Math.max(10, Math.min(36, 22.5 * (offPace(off) / leagueOff) ** 0.7 * (allowedBy(def) / leagueDef) ** 0.5 + (home ? 0.8 : -0.8))));
  const expA = exp(A, H, false), expH = exp(H, A, true);
  const stars = [...(byTeam.get(A) ?? []), ...(byTeam.get(H) ?? [])].filter((p) => p.week > 0 && !recent.has(p.id)).sort((a, b) => b.week - a.week).slice(0, 5);
  if (stars.length < 3) return { fail: `Not enough fresh projected players in ${A} at ${H}.` };
  const { scores, pp } = simulateGame(expA, expH, stars.map((p) => ({ proj: p.week, ceiling: p.ceiling, home: p.team === H })), input.seed);
  const homeWins = scores.filter(([a, h]) => h > a).length;
  const hp = round1((100 * homeWins) / RUNS);
  const winPct = { home: hp, away: round1(100 - hp) };
  // Most common final among the runs the more-often winner won, so the score on screen agrees with the win share
  // (Dec 16: Bills 54% but "typical final" Bears 27-24 read as a contradiction).
  const favHome = homeWins * 2 >= RUNS;
  const counts = new Map<string, number>();
  for (const [a, h] of scores) if (favHome ? h > a : a > h) counts.set(`${a}-${h}`, (counts.get(`${a}-${h}`) ?? 0) + 1);
  const [ta, th] = [...counts.entries()].sort((x, y) => y[1] - x[1])[0]![0].split("-").map(Number) as [number, number];
  const players = stars.map((p, j) => {
    const xs = pp[j]!;
    const n = Number((extra?.jerseys?.[p.id] ?? "").replace(/\D/g, "")) || undefined;
    return { id: p.id, name: p.name, team: p.team, pos: p.pos, ...(n !== undefined ? { number: n } : {}), median: round1(median(xs)), p20: Math.round((100 * xs.filter((x) => x >= 20).length) / RUNS), proj: round1(p.week) };
  });
  const k = kickoff(H);
  const when = k ? new Date(Date.parse(k) - 5 * 3_600_000).toUTCString().slice(0, 3).toUpperCase() : "";
  const data = {
    episode: input.episode, eyebrow: eyebrow(`WEEK ${pool.week}`, when), sub: "We played it 10,000 times.",
    away: { team: A, name: teamName(A) }, home: { team: H, name: teamName(H) }, runs: RUNS,
    dots: scores.filter((_, i) => i % 25 === 0).map(([a, h]) => [a, h]),
    winPct, typical: { away: ta, home: th },
    players: players.map(({ id: _i, proj: _p, ...rest }) => rest), p_label: "HIT 20+",
    cta: "Who you got? Comment the score.", footnote: "A simulation. Not a guarantee.",
  };
  const facts = {
    ids: stars.map((p) => p.id), week: pool.week, runs: RUNS, away: teamName(A), home: teamName(H),
    awayWinPct: winPct.away, homeWinPct: winPct.home, mostTypicalFinal: { [teamName(A)]: ta, [teamName(H)]: th },
    players: players.map((p) => ({ name: p.name, team: p.team, pos: p.pos, medianPoints: p.median, pctOfRunsWith20Plus: p.p20, projection: p.proj })),
  };
  return {
    data, facts,
    ask: `This is "We Simmed It 10,000 Times", a TikTok: ${teamName(A)} at ${teamName(H)} played 10,000 times from this season's real scoring. ${teamName(A)} won ${winPct.away}% of the runs. The most typical final was ${ta}-${th}. It is a simulation, not a prediction: never say lock, odds or anything about wagering.
caption: the TikTok caption, max 300 characters, sets up the matchup without giving the win percentages or the typical score (they're the reveal), asks viewers for their final score, up to three hashtags at the end.`,
  };
}

export function onScreen(data: Record<string, unknown>): string[] {
  const d = data as { winPct: { away: number; home: number }; typical: { away: number; home: number }; players: Array<{ name: string; median: number; p20: number }>; runs: number };
  return [`${Math.round(d.winPct.away)}% ${Math.round(d.winPct.home)}%`, `${d.typical.away} ${d.typical.home}`, `${d.runs}`, ...d.players.map((p) => `${p.median} ${p.p20}%`)];
}
