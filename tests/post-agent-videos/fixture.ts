/**
 * A fake but realistic Lab snapshot for the TikTok video builders: 32 teams, 14 played weeks, Week 15 next.
 * Everything is seeded, so the same fixture comes back every run.
 */
import type { LabPlayer, LabPool } from "../../src/lib/lab";
import type { LabIntel, UsageWeek } from "../../src/lib/lab-boards";
import { seeded } from "../../src/lib/post-agent";
import type { BuildInput, ReplayPlay, VideoExtra } from "../../src/lib/post-agent-videos/shared";

const TEAMS = ["ARI", "ATL", "BAL", "BUF", "CAR", "CHI", "CIN", "CLE", "DAL", "DEN", "DET", "GB", "HOU", "IND", "JAX", "KC", "LV", "LAC", "LA", "MIA", "MIN", "NE", "NO", "NYG", "NYJ", "PHI", "PIT", "SF", "SEA", "TB", "TEN", "WAS"];
const FIRST = ["Jalen", "Marcus", "Tyler", "Deon", "Chris", "Malik", "Bryce", "Drake", "Jordan", "Kyle", "Zach", "Trey", "Isaiah", "Cole", "Devin", "Andre"];
const LAST = ["Harris", "Brooks", "Walker", "Coleman", "Reed", "Price", "Hayes", "Ford", "Banks", "Greene", "Mills", "Shaw", "Wade", "Lowe", "Fields", "Knox", "Pierce", "Rhodes", "Sims", "Tate"];
const ROOM: Record<string, number[]> = { QB: [19, 9], RB: [15, 9, 4], WR: [16, 11, 7, 4, 2], TE: [10, 4] };
const COLLEGES = ["Alabama", "Ohio State", "Georgia", "LSU", "Michigan", "USC", "Oregon", "Clemson", "Texas", "Iowa"];

export const PLAYED = 14;

export function makeFixture(seed = 7) {
  const rand = seeded(seed);
  const gauss = () => { let u = 0; while (!u) u = rand(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand()); };
  const players: LabPlayer[] = [];
  const usage: Record<string, UsageWeek[]> = {};
  const jerseys: Record<string, string> = {};
  const bios: NonNullable<VideoExtra["bios"]> = {};
  const profile: NonNullable<LabIntel["profile"]> = {};
  const projByWeek: Record<string, Record<string, number>> = {};
  const plays: NonNullable<VideoExtra["plays"]> = {};
  const dynasty = { players: {} as Record<string, number>, picks: { "2027 1st": 3200, "2027 2nd": 1300, "2028 1st": 2900, "2028 2nd": 1150, "2027 3rd": 500 } };
  let n = 0;
  TEAMS.forEach((team, ti) => {
    const tq = 0.7 + rand() * 0.6;
    for (const [pos, means] of Object.entries(ROOM)) means.forEach((base, depth) => {
      const id = `p${++n}`;
      const name = `${FIRST[(n * 7) % FIRST.length]} ${LAST[(n * 11 + ti) % LAST.length]}`;
      const ppgTrue = Math.max(0.5, base * tq * (0.75 + rand() * 0.5));
      const w: UsageWeek[] = [];
      for (let wk = 1; wk <= PLAYED; wk++) {
        if (rand() < 0.06) continue; // missed game
        const ppr = Math.max(0, Math.round((ppgTrue + gauss() * ppgTrue * 0.5 + (wk > 11 && depth === 1 ? ppgTrue * 0.6 : 0)) * 10) / 10);
        const tgt = pos === "QB" ? 0 : Math.round(ppr / (pos === "RB" ? 4 : 2.2));
        w.push({ w: wk, team, tgt, tgtShare: null, air: null, car: pos === "RB" ? Math.round(ppr / 1.1) : pos === "QB" ? Math.round(rand() * 6) : 0, carShare: null, ppr,
          rec: pos === "QB" ? 0 : Math.round(tgt * 0.66), recYd: pos === "QB" ? 0 : Math.round(ppr * 5), rushYd: pos === "RB" ? Math.round(ppr * 4) : pos === "QB" ? Math.round(rand() * 30) : 0, tds: Math.floor(ppr / 12) });
        projByWeek[id] = { ...(projByWeek[id] ?? {}), [String(wk)]: Math.round(ppgTrue * 10) / 10 };
      }
      usage[id] = w;
      const ppg = w.length ? w.reduce((s, x) => s + x.ppr, 0) / w.length : 0;
      const xs = w.map((x) => x.ppr).sort((a, b) => a - b);
      const value = Math.max(1, Math.min(99, Math.round(ppgTrue * 4.2 + (depth === 0 ? 10 : 0))));
      const weeksLeft = 3;
      players.push({
        id, name, pos, team, headshot: null, injury: "", sleeperId: null, espnId: `${9000 + n}`,
        week: Math.round(ppgTrue * 10) / 10, next: Math.round(ppgTrue * 10) / 10, trend: 0, ppg: Math.round(ppg * 10) / 10, games: w.length,
        floor: xs[Math.floor(xs.length * 0.2)] ?? 0, ceiling: xs[Math.floor(xs.length * 0.9)] ?? 0,
        boom: Math.round((100 * w.filter((x) => x.ppr >= 1.5 * ppg && x.ppr >= 10).length) / Math.max(1, w.length)),
        perWeek: Math.round(ppgTrue * 10) / 10, ros: Math.round(ppgTrue * weeksLeft * 10) / 10, vor: 0, value,
        opp: null, kickoff: null, matchup: null, playoff: [], playoffTotal: 0, schedule: 50,
      });
      jerseys[id] = String(pos === "QB" ? 1 + (n % 19) : pos === "RB" ? 20 + (n % 19) : pos === "WR" ? (n % 2 ? 10 + (n % 9) : 80 + (n % 9)) : 80 + (n % 9));
      bios[id] = { college: COLLEGES[n % COLLEGES.length]!, year: 2018 + (n % 9), round: 1 + (n % 7), pick: 1 + ((n * 13) % 250) };
      profile[id] = { age: 21 + (n % 13), exp: n % 9 };
      dynasty.players[id] = Math.round(value * 60 * (1.4 - ((n % 13) / 20)));
    });
  });
  // Ranks at each position by this week's projection.
  for (const pos of Object.keys(ROOM)) players.filter((p) => p.pos === pos).sort((a, b) => b.week - a.week).forEach((p, i) => { p.posRank = i + 1; });
  // Week 15 schedule: pairs in order; kickoffs on Thursday night for the first game, Sunday for the rest.
  const games: LabIntel["games"] = [];
  for (let i = 0; i < TEAMS.length; i += 2) games.push({ week: 15, home: TEAMS[i + 1]!, away: TEAMS[i]! });
  for (const g of games) for (const p of players) {
    if (p.team === g.home) { p.opp = g.away; p.kickoff = g === games[0] ? "2026-12-18T01:15:00Z" : "2026-12-20T18:00:00Z"; }
    if (p.team === g.away) { p.opp = `@${g.home}`; p.kickoff = g === games[0] ? "2026-12-18T01:15:00Z" : "2026-12-20T18:00:00Z"; }
  }
  const allowed: LabIntel["allowed"] = [];
  for (const team of TEAMS) for (const [pos, m] of Object.entries({ QB: 18, RB: 24, WR: 36, TE: 10 })) {
    allowed.push({ team, pos, season: Math.round(m * (0.75 + rand() * 0.5) * 10) / 10, last3: Math.round(m * (0.6 + rand() * 0.8) * 10) / 10, games: 13 });
  }
  // Play logs for last week's top 10 scorers, adding up to their PPR total.
  const top = players.map((p) => ({ p, pts: usage[p.id]!.find((x) => x.w === PLAYED)?.ppr ?? 0 })).sort((a, b) => b.pts - a.pts).slice(0, 10);
  for (const { p, pts } of top) {
    const list: ReplayPlay[] = [];
    let left = pts, i = 0, from = 25;
    while (left > 0.05 && i < 18) {
      const td = i % 5 === 3 && left > 8;
      const yards = td ? 100 - from : 4 + Math.floor(rand() * 14);
      const pp = Math.min(left, Math.round(((p.pos === "RB" && i % 2 ? 0 : 1) + yards / 10 + (td ? 6 : 0)) * 10) / 10);
      list.push({ q: `Q${1 + Math.floor(i / 5)}`, clock: `${10 - (i % 5) * 2}:30`, kind: p.pos === "RB" && i % 2 ? "rush" : "rec", yards, td, from, pts: pp });
      left = Math.round((left - pp) * 10) / 10;
      from = td ? 25 : Math.min(95, from + yards);
      i++;
    }
    plays[p.id] = { opp: "NYG", home: true, plays: list };
  }
  const pool: LabPool = { season: 2026, week: 15, weeksLeft: 3, playoffWeeks: [15, 16, 17], scoring: "ppr" as unknown as LabPool["scoring"], players, builtAt: "2026-12-16T12:00:00Z" };
  const intel = { season: 2026, week: 15, lastWeek: PLAYED, usage, allowed, games, odds: [], weather: [], rostered: {}, rosPrev: {}, profile, projByWeek } as unknown as LabIntel;
  // Average draft position: about the order of talent, with some noise, and a few low scorers who went early (the busts).
  const total = (p: LabPlayer) => usage[p.id]!.reduce((a, x) => a + x.ppr, 0);
  const noise = seeded(seed + 1);
  const adp: Record<string, number> = {};
  [...players].filter((p) => p.pos !== "QB").sort((a, b) => b.value - a.value || total(b) - total(a)).forEach((p, i) => { adp[p.id] = Math.max(1, Math.round((i + 1 + (noise() - 0.5) * 8) * 10) / 10); });
  players.filter((p) => p.pos === "QB").sort((a, b) => b.value - a.value).forEach((p, i) => { adp[p.id] = 40 + i * 6; });
  for (const pos of ["RB", "WR", "QB", "TE"]) players.filter((p) => p.pos === pos).sort((a, b) => total(a) - total(b)).slice(4, 14).forEach((p, i) => { adp[p.id] = 3 + i * 5; });
  const extra: VideoExtra = { jerseys, bios, plays, dynasty, adp };
  return { pool, intel, extra };
}

export function input(seed: number, opts: { extra?: boolean; recent?: string[] } = {}): BuildInput {
  const { pool, intel, extra } = makeFixture();
  return { day: "2026-12-16", seed, episode: 3, pool, intel, recent: new Set(opts.recent ?? []), ...(opts.extra === false ? {} : { extra }) };
}
