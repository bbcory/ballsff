/**
 * Rebuild NBA — the overalls made over (OVERALLS.md), from every game of the last four seasons (the SportsDataverse box
 * score files, NBA_RAW or BB Players/raw-nba-dec31; never committed). Nobody is hand-set.
 *   bun scripts/rebuild-data/nba-rate.ts            prints before and after
 *   bun scripts/rebuild-data/nba-rate.ts --write    also writes public/rebuild-data/nba.v2.json
 *
 * The rule: a man is every season he has had of late, each read as what it would be worth at his age now, weighed by
 * minutes and by how recent. Missed games only make that season weigh less. Few minutes are pulled toward what was
 * known of him beforehand (draft, pay). The league is then ranked and each level holds as many as it should.
 */
import { readFileSync, writeFileSync } from "node:fs";
import type { NbaPack, PackPlayer } from "../../src/lib/rebuild/nba/pack";
import { attrsFromRates, ENV_NOW, overallOf, POS_WEIGHTS, ratesOf, rookieOvr, tendFromRates, weighted } from "../../src/lib/rebuild/nba/ratings";
import { clamp, NATTRS, type NAttrs, type NPos, type NStat } from "../../src/lib/rebuild/nba/types";

const pack = JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")) as NbaPack;
const SEASON = pack.season;
/** The numbers of the rule, chosen so the stars come out right and the teams still line up with their point difference. */
const P = { now: 3.2, young: 0.4, mpg: 0.2, pm: 0.9, k: 900, pay: 1.6, team: 0.2, swing: 0.3, hold: 0.45 };
// (To try one number: NBA_P='{"team":0}'.)
Object.assign(P, JSON.parse(process.env.NBA_P ?? "{}"));
/** How much a minute of each season counts: this one a little over a full one, three before it less and less. */
const RECENT: Record<number, number> = { [SEASON]: P.now, [SEASON - 1]: 1, [SEASON - 2]: 0.6, [SEASON - 3]: 0.35 };
/** What a player gains or loses in a year, in impact, by the age he was. */
const yearly = (age: number) => (age < 22 ? 1.8 * P.young : age < 25 ? 0.9 * P.young : age < 29 ? 0 : age < 32 ? -0.5 : age < 35 ? -1.1 : -1.8);
/** Rank → overall: as many at each level as the scale says (95+ the best few, 90–94 All-League, 85–89 star, and so on). */
const LEVELS: [number, number][] = [[1, 98], [5, 95], [6, 94.4], [18, 90], [19, 89.4], [52, 85], [53, 84.4], [115, 80], [116, 79.4], [215, 74], [216, 73.4], [390, 67], [391, 66.4], [510, 61], [578, 52]];
const curve = (rank: number) => {
  let a = LEVELS[0]!;
  for (const b of LEVELS) {
    if (rank <= b[0]) return a[1] + ((rank - a[0]) / (b[0] - a[0] || 1)) * (b[1] - a[1]);
    a = b;
  }
  return a[1];
};

/** His skills brought to the number: a step up goes mostly into what he is already good at (so a slow passer never turns into an athlete), a step down comes off evenly. */
function toNumber(a: NAttrs, p: NPos, want: number): NAttrs {
  const out = { ...a }, w = POS_WEIGHTS[p];
  for (let pass = 0; pass < 30; pass++) {
    // (overallOf is the position's average times 1.12 less 1.6)
    const gap = want - (weighted(out, p) * 1.12 - 1.6);
    if (Math.abs(gap) < 0.3) break;
    const lean = Object.fromEntries(NATTRS.map((k) => [k, gap > 0 ? (Math.max(0, a[k] - 30) / 60) ** 1 * (k === "ft" || k === "tp" ? (pass < 12 ? 0 : 0.3) : k === "mid" ? 0.4 : k === "ath" || k === "pdf" ? 0.5 : 1) * (out[k] < (pass < 12 ? 97 : 99) ? 1 : 0) : out[k] > 25 ? 1 : 0])) as NAttrs;
    const sum = NATTRS.reduce((t, k) => t + lean[k] * w[k], 0);
    if (sum <= 0) break;
    for (const k of NATTRS) out[k] = clamp(out[k] + clamp((gap / (1.12 * sum)) * lean[k], -8, 8), 25, 99);
  }
  for (const k of NATTRS) out[k] = Math.round(out[k]);
  return out;
}
const zero = (): NStat => ({ gp: 0, gs: 0, min: 0, pts: 0, fgm: 0, fga: 0, tpm: 0, tpa: 0, ftm: 0, fta: 0, orb: 0, drb: 0, ast: 0, stl: 0, blk: 0, tov: 0, pf: 0, pm: 0 });
const age = (p: PackPlayer) => SEASON - Math.floor(p.bd / 10_000) - (p.bd % 10_000 > 201 ? 1 : 0);

// ---------------------------------------------------------------- every game
const RAW = process.env.NBA_RAW ?? "../../raw-nba-dec31";
function csvRows(file: string, each: (r: Record<string, string>) => void) {
  let head: string[] | null = null;
  for (const line of readFileSync(file, "utf8").split("\n")) {
    if (!line) continue;
    const out: string[] = [];
    let cur = "", q = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i]!;
      if (c === '"') q = !q;
      else if (c === "," && !q) (out.push(cur), (cur = ""));
      else if (c !== "\r") cur += c;
    }
    out.push(cur);
    if (!head) head = out;
    else each(Object.fromEntries(head.map((h, i) => [h, out[i] ?? ""])));
  }
}
/** A playoff minute on top of the regular season: it counts, a little. */
const PLAYOFF = 0.5;
const CUT = process.env.NBA_CUT;
const early = new Map<string, number>(), late = new Map<string, number>();
const perGame = (m: Map<string, number>) => pack.teams.map((t) => { const l = [...m].filter(([k]) => k.startsWith(`${t.ab}|`)).map(([, v]) => v); return l.reduce((a, b) => a + b, 0) / Math.max(1, l.length); });
const COLS: [keyof NStat, string][] = [["min", "minutes"], ["pts", "points"], ["fgm", "field_goals_made"], ["fga", "field_goals_attempted"], ["tpm", "three_point_field_goals_made"], ["tpa", "three_point_field_goals_attempted"], ["ftm", "free_throws_made"], ["fta", "free_throws_attempted"], ["orb", "offensive_rebounds"], ["drb", "defensive_rebounds"], ["ast", "assists"], ["stl", "steals"], ["blk", "blocks"], ["tov", "turnovers"], ["pf", "fouls"], ["pm", "plus_minus"]];
const teamsNow = new Set(pack.teams.map((t) => t.ab));
const lines = new Map<string, Map<number, NStat>>();
/** With him and without him, on his own team: how much the margin and the points allowed move when he plays. */
const swing = new Map<string, { n: number; margin: number; kept: number }>();
for (const year of Object.keys(RECENT).map(Number)) {
  const games = new Map<string, Map<string, { date: string; margin: number; allowed: number }>>();
  const stints = new Map<string, { id: string; team: string; first: string; last: string; played: Set<string> }>();
  csvRows(`${RAW}/player_box_${year}.csv`, (r) => {
    const team = r["team_abbreviation"]!, id = r["athlete_id"]!;
    if (!teamsNow.has(team) || !id) return;
    // A fair test (NBA_CUT=2026-12-01): rate on what was known before that day, then see how the teams did after it.
    if (CUT && year === SEASON) {
      const side = r["game_date"]! < CUT ? early : late;
      side.set(`${team}|${r["game_id"]}`, Number(r["team_score"]) - Number(r["opponent_team_score"]));
      if (r["game_date"]! >= CUT) return;
    }
    const reg = r["season_type"] === "2", game = r["game_id"]!, date = r["game_date"]!;
    if (reg) {
      let g = games.get(team);
      if (!g) games.set(team, (g = new Map()));
      g.set(game, { date, margin: Number(r["team_score"]) - Number(r["opponent_team_score"]), allowed: Number(r["opponent_team_score"]) });
      let st = stints.get(`${id}|${team}`);
      if (!st) stints.set(`${id}|${team}`, (st = { id, team, first: date, last: date, played: new Set() }));
      if (date < st.first) st.first = date;
      if (date > st.last) st.last = date;
      if (Number(r["minutes"]) > 0) st.played.add(game);
    }
    if (!(Number(r["minutes"]) > 0)) return;
    const w = reg ? 1 : PLAYOFF;
    let years = lines.get(id);
    if (!years) lines.set(id, (years = new Map()));
    let l = years.get(year);
    if (!l) years.set(year, (l = zero()));
    l.gp += w;
    if (r["starter"] === "true") l.gs += w;
    for (const [k, col] of COLS) l[k] += (Number(r[col]) || 0) * w;
  });
  for (const st of stints.values()) {
    const a = [0, 0, 0], b = [0, 0, 0];
    for (const [game, g] of games.get(st.team)!) {
      if (g.date < st.first || g.date > st.last) continue;
      const side = st.played.has(game) ? a : b;
      side[0]!++;
      side[1]! += g.margin;
      side[2]! += g.allowed;
    }
    if (!a[0] || !b[0]) continue;
    const n = ((a[0]! * b[0]!) / (a[0]! + b[0]!)) * RECENT[year]!;
    const cur = swing.get(st.id) ?? { n: 0, margin: 0, kept: 0 };
    cur.n += n;
    cur.margin += (a[1]! / a[0]! - b[1]! / b[0]!) * n;
    cur.kept += (b[2]! / b[0]! - a[2]! / a[0]!) * n;
    swing.set(st.id, cur);
  }
}
/** Pulled hard to nothing: a few games missed say very little. */
const swingOf = (id: string) => {
  const s = swing.get(id);
  return s ? { margin: clamp(s.margin / (s.n + 25), -8, 8), kept: clamp(s.kept / (s.n + 25), -8, 8) } : { margin: 0, kept: 0 };
};
const seasonsOf = (p: PackPlayer): [number, NStat][] => [...(lines.get(p.id) ?? [])].sort((a, b) => b[0] - a[0]);

/** One season in one number: what he did a game, at the minutes his coach gave him. */
function impact(s: NStat): number {
  const r = ratesOf(s, ENV_NOW);
  const mpg = s.gp ? s.min / s.gp : 0;
  const role = 0.55 + 0.45 * Math.min(1, mpg / 32);
  return r.gs36 * role + P.mpg * (mpg - 20) + r.pm36 * P.pm * (s.min / (s.min + 1400));
}

interface Read {
  p: PackPlayer;
  value: number;
  mins: number;
  blend: NStat;
  mpg: number;
  why: string;
}
const point = pack.teams.map(() => [0, 0]);
for (const g of pack.games) if (g[4] !== undefined) (point[g[2]]![0]! += g[4] - g[5]!, point[g[2]]![1]!++, point[g[3]]![0]! += g[5]! - g[4], point[g[3]]![1]!++);
const diff = point.map(([d, n]) => d! / Math.max(1, n!));
if (CUT) perGame(early).forEach((v, i) => (diff[i] = v));
/** Games a man could have played this season (the most anyone has). */
const gamesNow = Math.max(1, ...[...lines.values()].map((m) => m.get(SEASON)?.gp ?? 0));
const read = (): Read[] => {
RECENT[SEASON] = P.now;
const reads: Read[] = pack.players.map((p) => {
  const now = age(p), seasons = seasonsOf(p);
  const blend = zero();
  let [sum, mins, min, mpgSum] = [0, 0, 0, 0];
  // What a season would be worth today: the years since, at the ages he went through them.
  const today = (y: number, l: NStat) => {
    let v = impact(l);
    for (let a = now - (SEASON - y); a < now; a++) v += yearly(a);
    return v;
  };
  const old = seasons.filter(([y]) => y !== SEASON);
  const past = old.reduce((t, [y, l]) => t + l.min * RECENT[y]!, 0);
  const pastValue = old.reduce((t, [y, l]) => t + today(y, l) * l.min * RECENT[y]!, 0) / (past || 1);
  const pastMpg = old.reduce((t, [y, l]) => t + (l.gp ? l.min / l.gp : 0) * l.min * RECENT[y]!, 0) / (past || 1);
  for (const [y, s] of seasons) {
    const v = today(y, s);
    let w = s.min * RECENT[y]!;
    if (y === SEASON && p.exp > 0 && past > 0) {
      // Hurt is not the same as playing badly: a man who has been there night after night and done little has told us
      // something, even off the bench, so his games count as full ones. Games he missed count for nothing either way.
      const there = Math.min(1, s.gp / gamesNow);
      if (v < pastValue) w = (s.min + Math.max(0, pastMpg - s.min / s.gp) * s.gp) * RECENT[y]! * (1 + there * there) * there + w * (1 - there);
      // And a hot month is held by what he was: it can't count for much more than his past does.
      else w = Math.min(w, P.hold * past + 500);
    }
    sum += v * w;
    mins += w;
    min += s.min;
    mpgSum += (s.gp ? s.min / s.gp : 0) * w;
    for (const k of Object.keys(blend) as (keyof NStat)[]) blend[k] += s[k] * RECENT[y]!;
  }
  return { p, value: mins ? sum / mins : 0, mins, blend, mpg: mins ? mpgSum / mins : 0, why: `${seasons.length} seasons, ${Math.round(min)} min` };
});
// What was known of him before the minutes: a replacement player, lifted by where he was drafted and what he is paid.
const solid = reads.filter((r) => r.mins >= 2000).map((r) => r.value).sort((a, b) => a - b);
const replacement = solid[Math.floor(solid.length * 0.12)] ?? 8;
for (const r of reads) {
  const pick = r.p.dr ? (r.p.dr[1] - 1) * 30 + r.p.dr[2] : 70;
  const drafted = r.p.exp <= 3 ? Math.max(0, 7 - Math.log2(pick)) * (1 - r.p.exp * 0.2) : 0;
  // (An old contract says less the further he is past thirty.)
  const pay = ((r.p.c?.real ? r.p.c.y[0]! : 0) / pack.cap) * 18 * clamp(1 - (age(r.p) - 30) * 0.25, 0, 1);
  const prior = replacement + Math.max(drafted, pay);
  const k = P.k;
  r.value = (r.value * r.mins + prior * k) / (r.mins + k);
  // (Pay also counts a little for those with all the minutes: a box score does not see defense.)
  r.value += Math.min(P.pay, pay * P.pay * 0.14);
  r.value += P.swing * swingOf(r.p.id).margin;
  // (And a little for winning: who is on the floor when his team outscores people.)
  if (r.p.t >= 0) r.value += P.team * diff[r.p.t]! * Math.min(1, (r.p.mpg ?? 0) / 30);
}
return reads.sort((a, b) => b.value - a.value);
};
let reads = read();

const after: PackPlayer[] = reads.map((r, i) => {
  const p = r.p;
  // A man who has hardly played is what his draft slot says, until the minutes say otherwise.
  let n = curve(i + 1);
  if (p.exp <= 1) {
    const mine = seasonsOf(p).reduce((s, [, l]) => s + l.min, 0), trust = mine / (mine + 700);
    n = n * trust + rookieOvr(p.dr ? (p.dr[1] - 1) * 30 + p.dr[2] : 0) * (1 - trust);
  }
  // The scale says what 67–73 is: the rotation. A man who is in it, night after night, is at least that.
  const cur = lines.get(p.id)?.get(SEASON);
  if (p.t >= 0 && cur && cur.gp >= 15 && cur.min / cur.gp >= 14) n = Math.max(n, 67 + Math.min(2, Math.max(0, cur.min / cur.gp - 15) / 4));
  const ovr = Math.round(n);
  const rates = ratesOf(r.blend.min ? r.blend : p.s, ENV_NOW);
  rates.mpg = r.mpg;
  const measured = attrsFromRates(rates, p.p, p.ht, age(p), p.exp);
  // What the box score misses: fewer points against with him on the floor.
  const kept = swingOf(p.id).kept;
  measured.idf = clamp(measured.idf + kept * (p.p === "C" || p.p === "PF" ? 2 : 1), 25, 99);
  measured.pdf = clamp(measured.pdf + kept * (p.p === "PG" || p.p === "SG" ? 2 : 1), 25, 99);
  const a = toNumber(measured, p.p, ovr);
  return { ...p, ovr: overallOf(a, p.p), a, td: tendFromRates(rates, p.p) };
});

// ---------------------------------------------------------------- what came of it
const before = new Map(pack.players.map((p) => [p.id, p]));
const levels = (list: PackPlayer[]) => [[95, 99], [90, 94], [85, 89], [80, 84], [74, 79], [67, 73], [0, 66]].map(([lo, hi]) => `${lo || "≤66"}:${list.filter((p) => p.ovr >= lo! && p.ovr <= hi!).length}`).join("  ");
const median = (list: PackPlayer[]) => [...list].map((p) => p.ovr).sort((a, b) => a - b)[list.length >> 1];
console.log("levels before", levels(pack.players), "median", median(pack.players));
console.log("levels after ", levels(after), "median", median(after));

const strength = (list: PackPlayer[], t: number) => {
  const top = list.filter((p) => p.t === t).map((p) => p.ovr).sort((a, b) => b - a).slice(0, 9);
  const w = [1.7, 1.5, 1.3, 1.15, 1, 0.75, 0.6, 0.45, 0.3];
  return top.reduce((s, v, i) => s + v * w[i]!, 0) / top.reduce((s, _, i) => s + w[i]!, 0);
};
const corr = (x: number[], y: number[]) => {
  const m = (v: number[]) => v.reduce((s, a) => s + a, 0) / v.length;
  const [mx, my] = [m(x), m(y)];
  const s = (v: number[], mv: number) => Math.sqrt(v.reduce((t, a) => t + (a - mv) ** 2, 0));
  return x.reduce((t, a, i) => t + (a - mx) * (y[i]! - my), 0) / (s(x, mx) * s(y, my));
};
if (process.argv.includes("--grid")) {
  const out: [number, string][] = [];
  for (const now of [2.5, 3.2, 4]) for (const young of [0, 0.4]) for (const team of [0, 0.15, 0.3, 0.45, 0.6]) for (const pm of [0.6, 0.9, 1.2]) for (const k of [700, 1100]) {
    Object.assign(P, { now, young, team, pm, k });
    const rs = read(), list = rs.map((r, i) => ({ ...r.p, ovr: Math.round(curve(i + 1)) }));
    const top = list.slice(0, 20).map((x) => x.n);
    const stars = ["Nikola Jokic", "Shai Gilgeous-Alexander", "Luka Doncic", "Giannis Antetokounmpo", "Victor Wembanyama", "Anthony Edwards", "Jayson Tatum", "Cade Cunningham", "Stephen Curry"].filter((n) => top.includes(n)).length;
    out.push([corr(pack.teams.map((_, t) => strength(list, t)), diff), `now ${now} young ${young} team ${team} pm ${pm} k ${k} known-in-top-20 ${stars}`]);
  }
  out.sort((a, b) => b[0] - a[0]);
  for (const [c, w] of out.slice(0, 14)) console.log(c.toFixed(3), w);
  process.exit(0);
}
const str = (list: PackPlayer[]) => pack.teams.map((_, t) => strength(list, t));
if (CUT) console.log("fair test, games from", CUT, "on:", corr(str(after), perGame(late)).toFixed(3), "· simply the point difference before it:", corr(perGame(early), perGame(late)).toFixed(3));
console.log("team strength against real point difference: before", corr(str(pack.players), diff).toFixed(3), "after", corr(str(after), diff).toFixed(3));
console.log("teams (strength before → after, point diff):", pack.teams.map((t, i) => [t.ab, str(pack.players)[i]!, str(after)[i]!, diff[i]!] as const).sort((a, b) => b[2] - a[2]).map(([ab, b, a, d]) => `${ab} ${b.toFixed(0)}→${a.toFixed(0)} (${d > 0 ? "+" : ""}${d.toFixed(1)})`).join(", "));
for (const pos of ["PG", "SG", "SF", "PF", "C"]) {
  const top = (list: PackPlayer[]) => list.filter((p) => p.p === pos).sort((a, b) => b.ovr - a.ovr).slice(0, 10).map((p) => `${p.n} ${p.ovr}`).join(", ");
  console.log(`\n${pos} before: ${top(pack.players)}\n${pos} after:  ${top(after)}`);
}
const rows = (list: PackPlayer[]) => [...list].sort((a, b) => b.ovr - a.ovr).slice(0, 60).map((p, i) => `${i + 1}. ${p.n} ${p.ovr}`).join("; ");
console.log("\ntop 60 before:", rows(pack.players), "\ntop 60 after:", rows(after));
const moved = reads.map((r, i) => ({ r, was: before.get(r.p.id)!.ovr, is: after[i]!.ovr }));
const reason = (x: (typeof moved)[number]) => {
  const p = x.r.p, g = p.s?.gp ?? 0;
  const last = (p.yrs ?? [])[0];
  const now = g ? (p.s.pts / g).toFixed(1) : "-";
  const then = last ? ((last[4] as number) / Math.max(1, last[2] as number)).toFixed(1) : "-";
  return `${g} games at ${now} points now; last season ${then}; ${x.r.why}; age ${age(p)}`;
};
for (const [title, list] of [["up", [...moved].sort((a, b) => b.is - b.was - (a.is - a.was)).slice(0, 10)], ["down", [...moved].sort((a, b) => a.is - a.was - (b.is - b.was)).slice(0, 10)]] as const) {
  console.log(`\nbiggest ${title}:`);
  for (const x of list) console.log(`  ${x.r.p.n} ${x.was} → ${x.is}: ${reason(x)}`);
}
// How far his skills had to be bent to make the number (a big bend means the parts don't tell the whole).
let bend = 0;
for (let i = 0; i < reads.length; i++) {
  const r = reads[i]!, rates = ratesOf(r.blend.min ? r.blend : r.p.s, ENV_NOW);
  rates.mpg = r.mpg;
  bend += Math.abs(overallOf(attrsFromRates(rates, r.p.p, r.p.ht, age(r.p), r.p.exp), r.p.p) - clamp(curve(i + 1), 40, 99));
}
console.log("\nskills as measured are on average", (bend / reads.length).toFixed(1), "from the number before they are fitted");
if (process.argv.includes("--write")) {
  const by = new Map(after.map((p) => [p.id, p]));
  writeFileSync("public/rebuild-data/nba.v2.json", JSON.stringify({ ...pack, v: 2, players: pack.players.map((p) => by.get(p.id)!) }));
}
