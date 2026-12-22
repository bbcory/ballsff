/**
 * Rebuild NBA — past eras. Builds a starting league for any season from 2002-03 on out of the
 * real season stats the Games section already ships (public/games-data/nba.v1.json) and the
 * past-player bios. Players are rated with the same functions as today's league, against the
 * season they were in; later draft classes are the real ones, with each man's real peak as his
 * likely ceiling. Money is today's cap, and contracts are made up to fit it.
 */
import { makeRng, mixSeed } from "../../games/rng";
import { levels, maxSalary, minSalary, rookieScale } from "./cba";
import { genClass } from "./draft";
import { makeSchedule, newSave } from "./league";
import type { NbaBios, NbaPack, PackPlayer } from "./pack";
import { attrsFromRates, fitOverall, impactOf, overallOf, ovrForRank, positionOf, ratesOf, rookieOvr, tendFromRates, weighted, type Env } from "./ratings";
import type { FutureMan, NbaSave } from "./save";
import { addStat, clamp, NATTRS, zeroStat, type NPos, type NStat, type NTeam, type NYear } from "./types";
import { askOf } from "./value";

/** The Games section's NBA history file (only what's read here). */
export interface GamesData {
  first: number;
  last: number;
  teams: { k: string; a: string; n: string; c: string; c2: string }[];
  ts: { t: number; s: number; n: string; a: string; w: number; l: number; po: number }[];
  players: { id: string; n: string; p: string; j: string }[];
  /** [player, team season, gp, gs, min, pts, orb, drb, ast, stl, blk, tov, pf, fgm, fga, tpm, tpa, ftm, fta, pos, +/-, minutes with +/-] */
  rows: number[][];
}

export const ERA_FIRST = 2003;
export const ERA_LAST = 2026;
export const ERAS: { y: number; t: string; x: string }[] = [
  { y: 2003, t: "Before the kid from Akron", x: "Shaq, Kobe, Duncan and McGrady at their best. The 2003 draft is waiting at the end of the season." },
  { y: 2008, t: "The new big three", x: "Garnett, Pierce and Allen in Boston. Durant's rookie year in Seattle." },
  { y: 2011, t: "The Heat arrive", x: "James, Wade and Bosh together, and everyone else trying to stop them." },
  { y: 2016, t: "Seventy-three wins", x: "Curry's greatest season, San Antonio right behind, Cleveland in the way." },
  { y: 2019, t: "Wide open", x: "Leonard in Toronto, Doncic's first year, Zion on his way." },
];

/** Colors and names for clubs that have since moved or changed. */
const OLD: Record<string, { c: string; c2: string }> = {
  "Seattle SuperSonics": { c: "#00573f", c2: "#f7b52c" },
  "New Jersey Nets": { c: "#0c2c56", c2: "#c8102e" },
  "Charlotte Bobcats": { c: "#e35205", c2: "#1b365d" },
  "New Orleans Hornets": { c: "#00788c", c2: "#f3a712" },
  "New Orleans/Oklahoma City Hornets": { c: "#00788c", c2: "#f3a712" },
};

const stat = (r: number[]): NStat => ({ ...zeroStat(), gp: r[2]!, gs: r[3]!, min: r[4]!, pts: r[5]!, orb: r[6]!, drb: r[7]!, ast: r[8]!, stl: r[9]!, blk: r[10]!, tov: r[11]!, pf: r[12]!, fgm: r[13]!, fga: r[14]!, tpm: r[15]!, tpa: r[16]!, ftm: r[17]!, fta: r[18]!, pm: r[20] ?? 0 });

function splitName(full: string): [string, string] {
  if (full.endsWith("Trail Blazers")) return ["Portland", "Trail Blazers"];
  const i = full.lastIndexOf(" ");
  return [full.slice(0, i), full.slice(i + 1)];
}

/** League shooting in a season, so a 45% shooter in 2004 reads the way he did then. */
function envOf(list: NStat[]): Env {
  const t = list.reduce((a, s) => addStat(a, s), zeroStat());
  const real = { fg2: (t.fgm - t.tpm) / (t.fga - t.tpa), fg3: t.tpm / t.tpa, ftp: t.ftm / t.fta };
  return { ...real, possPerMin: ((t.fga + 0.44 * t.fta + t.tov) / t.min) * 5 };
}

interface Rated {
  i: number;
  st: NStat;
  cur: NStat;
  ts: number;
  impact: number;
  p: NPos;
  p2?: NPos;
  a: PackPlayer["a"];
  td: PackPlayer["td"];
  ovr: number;
  age: number;
  exp: number;
}

/** The season's shooting and tempo, measured against how this engine plays with that many threes. */
export function eraStyle(data: GamesData, year: number): { off: number; slow: number } {
  const ts = new Set(data.ts.map((t, i) => (t.s === year ? i : -1)).filter((i) => i >= 0));
  const t = data.rows.filter((r) => ts.has(r[1]!)).map(stat).reduce((a, s) => addStat(a, s), zeroStat());
  const games = data.ts.filter((x) => x.s === year).reduce((n, x) => n + x.w + x.l, 0);
  const three = t.tpa / games;
  const poss = (t.fga + 0.44 * t.fta + t.tov - t.orb) / games;
  return { off: Math.round((t.fgm / t.fga - (0.521 - 0.0013 * three)) * 10_000) / 10_000, slow: Math.round(clamp(99.4 / poss, 0.95, 1.15) * 1000) / 1000 };
}

export function eraPack(data: GamesData, bios: NbaBios, now: NbaPack, year: number): { pack: NbaPack; future: FutureMan[] } {
  const tsYear = data.ts.map((t) => t.s);
  const byPlayer = new Map<number, number[][]>();
  for (const r of data.rows) {
    const l = byPlayer.get(r[0]!);
    if (l) l.push(r);
    else byPlayer.set(r[0]!, [r]);
  }
  // This season's clubs, in today's order where they still exist.
  const clubs = data.ts.map((t, i) => ({ ...t, i })).filter((t) => t.s === year);
  const teams: NTeam[] = clubs.map((c) => {
    const base = data.teams[c.t]!;
    const today = now.teams.find((t) => String(t.k) === base.k)!;
    const [city, n] = splitName(c.n);
    const col = OLD[c.n] ?? { c: today.c, c2: today.c2 };
    return { ...today, ab: c.a, city, n, ...col };
  });
  const teamOfTs = new Map(clubs.map((c, i) => [c.i, i]));

  const bioOf = (i: number) => bios[data.players[i]!.id] ?? [year - 26, 79, 215, 0, 0];
  const rate = (i: number, y: number, env: Env, withPast: boolean): Rated | null => {
    const rows = byPlayer.get(i) ?? [];
    const cur = zeroStat();
    let ts = -1;
    let most = 0;
    const st = zeroStat();
    for (const r of rows) {
      const s = tsYear[r[1]!]!;
      if (s === y) {
        addStat(cur, stat(r));
        if (r[4]! > most) {
          most = r[4]!;
          ts = r[1]!;
        }
      }
      const w = s === y ? 1 : withPast && s === y - 1 ? 0.35 : withPast && s === y - 2 ? 0.15 : 0;
      if (!w) continue;
      const x = stat(r);
      for (const k of Object.keys(st) as (keyof NStat)[]) st[k] += x[k] * w;
    }
    if (ts < 0 || cur.min < 40) return null;
    const [by, ht, , dy] = bioOf(i);
    const age = clamp(y - by, 18, 44);
    const exp = dy ? clamp(y - 1 - dy, 0, 22) : clamp(age - 23, 0, 18);
    const r = ratesOf(st, env);
    r.mpg = cur.min / Math.max(1, cur.gp);
    // Read his shooting against his own time: move the era's averages onto today's.
    r.fg2 += 0.545 - env.fg2;
    r.fg3 += 0.36 - env.fg3;
    r.ftp += 0.782 - env.ftp;
    const pos = positionOf(data.players[i]!.p ?? (ht >= 82 ? "C" : ht >= 78 ? "F" : "G"), ht, r);
    const a = attrsFromRates(r, pos.p, ht, age, exp);
    return { i, st, cur, ts, impact: impactOf(r), ...pos, a, td: tendFromRates(r, pos.p), ovr: 60, age, exp };
  };
  const settle = (list: Rated[]) => {
    list.sort((a, b) => b.impact - a.impact);
    const w = list.map((d) => weighted(d.a, d.p));
    const mean = w.reduce((s, v) => s + v, 0) / Math.max(1, w.length);
    list.forEach((d, k) => {
      let want = ovrForRank(k + 1);
      const pick = bioOf(d.i)[4];
      if (d.exp <= 2) {
        const trust = d.st.min / (d.st.min + 2200);
        want = want * trust + Math.max(want, rookieOvr(pick) + d.exp * 1.8) * (1 - trust);
      }
      want += clamp((w[k]! - mean - (want - 74) * 0.5) * 0.12, -2, 2);
      d.a = fitOverall(d.a, d.p, clamp(Math.round(want), 40, 98));
      d.ovr = overallOf(d.a, d.p);
    });
    return list;
  };
  const season = (y: number, withPast: boolean) => {
    const ids = [...new Set(data.rows.filter((r) => tsYear[r[1]!] === y).map((r) => r[0]!))];
    const env = envOf(data.rows.filter((r) => tsYear[r[1]!] === y).map(stat));
    return settle(ids.map((i) => rate(i, y, env, withPast)).filter((x): x is Rated => !!x));
  };

  const rated = season(year, true);
  const cap = now.cap;
  const rng = makeRng(mixSeed(year, "era-contracts"));
  const players: PackPlayer[] = rated.map((d) => {
    const who = data.players[d.i]!;
    const [by, ht, wt, dy, pick] = bioOf(d.i);
    const cs = zeroStat();
    const yrs: NYear[] = [];
    let bird = 0;
    const past = new Map<number, { st: NStat; ab: string; k: string }>();
    for (const r of byPlayer.get(d.i) ?? []) {
      const t = data.ts[r[1]!]!;
      if (t.s >= year) continue;
      const x = past.get(t.s);
      if (x) addStat(x.st, stat(r));
      else past.set(t.s, { st: stat(r), ab: t.a, k: String(t.t) });
    }
    for (const [y, v] of [...past].sort((a, b) => b[0] - a[0])) {
      addStat(cs, v.st);
      const s = v.st;
      yrs.push([y, v.ab, s.gp, Math.round(s.min), s.pts, s.orb + s.drb, s.ast, s.stl, s.blk, s.fgm, s.fga, s.tpm, s.tpa, s.ftm, s.fta]);
      if (bird === year - 1 - y && v.k === String(data.ts[d.ts]!.t)) bird++;
    }
    const out: PackPlayer = { id: who.id, n: who.n, p: d.p, t: teamOfTs.get(d.ts) ?? -1, j: who.j, bd: by * 10_000 + 701, ht, wt, exp: d.exp, col: "", ovr: d.ovr, a: d.a, td: d.td, s: d.cur, cs, bird: Math.min(3, bird), mpg: d.cur.min / Math.max(1, d.cur.gp), r: "nba" };
    if (d.p2) out.p2 = d.p2;
    if (dy && pick) out.dr = [dy, pick > 30 ? 2 : 1, pick > 30 ? pick - 30 : pick];
    if (yrs.length) out.yrs = yrs;
    return out;
  });
  // Fifteen a team, best first; everyone else is a free agent.
  teams.forEach((_, t) => {
    const list = players.filter((p) => p.t === t).sort((a, b) => b.ovr - a.ovr);
    for (const p of list.slice(15)) p.t = -1;
    const lv = levels(cap);
    const deals = list.slice(0, 15).map((p) => {
      const rookie = p.dr && p.dr[1] === 1 && p.exp <= 3;
      if (rookie) {
        const y = rookieScale(cap, p.dr![2]);
        return { p, y: y.slice(p.exp), k: "rk" as const, fixed: true };
      }
      const ask = askOf({ cap }, { ovr: p.ovr, pot: p.ovr, age: year - Math.floor(p.bd / 10_000), exp: p.exp } as never);
      const n = clamp(1 + rng.int(ask.years), 1, 4);
      return { p, y: Array.from({ length: n }, (_, i) => Math.round(ask.sal * (0.82 + rng.next() * 0.3) * 1.05 ** i)), k: undefined, fixed: false };
    });
    // Fit each payroll between the floor and the first apron.
    const total = deals.reduce((s, d) => s + d.y[0]!, 0);
    const loose = deals.filter((d) => !d.fixed).reduce((s, d) => s + d.y[0]!, 0);
    const want = clamp(total, lv.floor * 0.95, lv.tax * 1.0);
    const f = loose > 0 ? clamp((want - (total - loose)) / loose, 0.45, 1.5) : 1;
    for (const d of deals) {
      const lo = minSalary(cap, d.p.exp);
      const hi = maxSalary(cap, d.p.exp);
      d.p.c = { s: year, y: d.fixed ? d.y : d.y.map((v) => Math.round(clamp(v * f, lo, hi * 1.1))), ...(d.k ? { k: d.k } : {}) };
      if (!d.fixed && d.p.c.y[0]! <= lo * 1.02) d.p.c.k = "min";
    }
  });
  for (const p of players) if (p.t === -1) delete p.r;

  // Everyone drafted after this: his best season's rating, found by rating every later year the same way.
  const best = new Map<number, Rated>();
  for (let y = year; y <= Math.min(data.last - 1, 2026); y++)
    for (const d of season(y, false)) {
      const cur = best.get(d.i);
      if (d.cur.min >= 500 && (!cur || d.ovr > cur.ovr)) best.set(d.i, d);
      else if (!cur) best.set(d.i, d);
    }
  const here = new Set(rated.map((d) => d.i));
  const firstYear = (i: number) => Math.min(...(byPlayer.get(i) ?? []).map((r) => tsYear[r[1]!]!));
  const future: FutureMan[] = [];
  data.players.forEach((who, i) => {
    if (here.has(i)) return;
    const [by, ht, wt, dy, pick] = bioOf(i);
    const y = dy || firstYear(i) - 1;
    if (y < year || y > 2026) return;
    const d = best.get(i);
    if (!d) return;
    future.push([who.id, who.n, d.p, d.p2 ?? 0, who.j, by, ht, wt, y, pick, d.ovr, NATTRS.map((k) => d.a[k]), [d.td.us, d.td.t3, d.td.rim, d.td.fd]]);
  });

  const pack: NbaPack = { v: now.v, built: now.built, season: year, day: 20, credit: now.credit, cap, teams, players, games: [], coaches: [], picks: [], prospects: [] };
  return { pack, future };
}

export const eraLabel = (y: number) => `${y - 1}-${String(y % 100).padStart(2, "0")}`;

/** A franchise that starts on opening night of a past season. */
export function eraSave(data: GamesData, bios: NbaBios, now: NbaPack, o: { slot: number; team: number; seed: number; year: number }): NbaSave {
  const { pack, future } = eraPack(data, bios, now, o.year);
  return eraFrom(pack, future, { ...o, style: eraStyle(data, o.year) });
}
export function eraFrom(pack: NbaPack, future: FutureMan[], o: { slot: number; team: number; seed: number; year: number; style?: { off: number; slow: number } }): NbaSave {
  const save = newSave(pack, { slot: o.slot, team: o.team, seed: o.seed, start: "opening" });
  save.games = makeSchedule(save, o.year, 82, [], save.nid);
  save.nid += save.games.length + 10;
  save.day = Math.min(...save.games.map((g) => g.d));
  for (const fo of save.fo) fo.last = -9;
  save.era = eraLabel(o.year);
  save.future = future;
  if (o.style) save.eraK = o.style;
  // The rules of the time: no play-in, no Cup, the old lottery. The owners can vote to change them.
  save.lg.playIn = false;
  save.lg.cupOn = false;
  save.lg.lottery = "classic";
  genClass(save, o.year);
  return save;
}

export const gamesDataUrl = "/games-data/nba.v1.json";
let dataPromise: Promise<GamesData> | null = null;
export function loadGamesData(): Promise<GamesData> {
  dataPromise ??= fetch(gamesDataUrl)
    .then((r) => {
      if (!r.ok) throw new Error("The history data didn't load. Check your connection and try again.");
      return r.json() as Promise<GamesData>;
    })
    .catch((e) => {
      dataPromise = null;
      throw e;
    });
  return dataPromise;
}
