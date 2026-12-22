/**
 * Rebuild NBA — build the starting-league pack.
 *   bash scripts/rebuild-data/nba-fetch.sh /tmp/nba-raw
 *   bun scripts/rebuild-data/nba-build.ts /tmp/nba-raw
 * Writes public/rebuild-data/nba.v<N>.json and nba-bios.v<N>.json. Ratings come from
 * src/lib/rebuild/nba/ratings.ts (box-score rates → skills; impact rank → overall). Never hand-set a rating.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { hashString } from "../../src/lib/games/rng";
import { BASE, minSalary, rookieScale, salaryRun, twoWaySalary } from "../../src/lib/rebuild/nba/cba";
import { NBA_PACK_VERSION, type NbaBios, type NbaPack, type PackGame, type PackPlayer, type PackProspect } from "../../src/lib/rebuild/nba/pack";
import { attrsFromRates, ENV_NOW, fitOverall, impactOf, overallOf, ovrForRank, positionOf, ratesOf, rookieOvr, tendFromRates, weighted } from "../../src/lib/rebuild/nba/ratings";
import { addStat, clamp, DIV_NAME, zeroStat, type NContract, type NPos, type NStat, type NTeam, type NYear } from "../../src/lib/rebuild/nba/types";

const RAW = process.argv[2] ?? "/tmp/nba-raw";
const ROOT = join(import.meta.dir, "..", "..");
const SEASON = 2027;
/** Salary caps of recent seasons ($K), for rookie deals signed then. */
const CAPS: Record<number, number> = { 2023: 123_655, 2024: 136_021, 2025: 140_588, 2026: 154_647, 2027: BASE.cap };
/** Season weights for ratings: this season counts most (and as a full season even though it's part-way through). */
const W: Record<number, number> = { 2027: 3, 2026: 2, 2025: 1, 2024: 0.5 };

const readJson = <T>(p: string): T => JSON.parse(readFileSync(p, "utf8")) as T;

function splitCsv(line: string): string[] {
  if (!line.includes('"')) return line.split(",");
  const out: string[] = [];
  let cur = "";
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (q) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          cur += '"';
          i++;
        } else q = false;
      } else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === ",") {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out;
}
function* csvRows(path: string): Generator<Record<string, string>> {
  const lines = readFileSync(path, "utf8").split("\n");
  const head = splitCsv(lines[0]!.trim());
  for (let i = 1; i < lines.length; i++) {
    const ln = lines[i]!;
    if (!ln) continue;
    const cells = splitCsv(ln.trimEnd());
    const row: Record<string, string> = {};
    for (let c = 0; c < head.length; c++) row[head[c]!] = cells[c] ?? "";
    yield row;
  }
}
const num = (s: string | undefined) => {
  const v = Number(s);
  return Number.isFinite(v) ? v : 0;
};

// ---------------------------------------------------------------- teams

interface GamesPack {
  cols: string[];
  teams: { k: string; a: string; n: string; c: string; c2: string; conf: string; div: string }[];
  ts: { t: number; s: number; a: string }[];
  players: { id: string; n: string; p: string; j: string }[];
  rows: number[][];
}
const gp = readJson<GamesPack>(join(ROOT, "public/games-data/nba.v1.json"));
const MARKET: Record<string, number> = { NY: 5, LAL: 5, LAC: 5, CHI: 5, GS: 5, BKN: 5, PHI: 4, DAL: 4, HOU: 4, BOS: 4, MIA: 4, ATL: 4, WSH: 4, PHX: 4, TOR: 4, DEN: 3, MIN: 3, DET: 3, ORL: 3, CLE: 3, SAC: 3, POR: 3, CHA: 2, IND: 2, SA: 2, UTAH: 2, MIL: 2, OKC: 2, NO: 1, MEM: 1 };
const GLEAGUE: Record<string, string> = {
  ATL: "College Park Skyhawks", BOS: "Maine Celtics", BKN: "Long Island Nets", CHA: "Greensboro Swarm", CHI: "Windy City Bulls", CLE: "Cleveland Charge", DAL: "Texas Legends", DEN: "Grand Rapids Gold",
  DET: "Motor City Cruise", GS: "Santa Cruz Warriors", HOU: "Rio Grande Valley Vipers", IND: "Noblesville Boom", LAC: "San Diego Clippers", LAL: "South Bay Lakers", MEM: "Memphis Hustle", MIA: "Sioux Falls Skyforce",
  MIL: "Wisconsin Herd", MIN: "Iowa Wolves", NO: "Birmingham Squadron", NY: "Westchester Knicks", OKC: "Oklahoma City Blue", ORL: "Osceola Magic", PHI: "Delaware Blue Coats", PHX: "Valley Suns", POR: "Rip City Remix",
  SAC: "Stockton Kings", SA: "Austin Spurs", TOR: "Raptors 905", UTAH: "Salt Lake City Stars", WSH: "Capital City Go-Go",
};
interface RosterFile {
  team: { location: string; name: string };
  coach?: { firstName: string; lastName: string; experience?: number }[];
  athletes: RAth[];
}
interface RAth {
  id: string;
  displayName: string;
  jersey?: string;
  height?: number;
  weight?: number;
  dateOfBirth?: string;
  position?: { abbreviation?: string };
  college?: { shortName?: string; name?: string };
  birthPlace?: { city?: string; state?: string; country?: string };
  injuries?: { status?: string }[];
  contract?: { salary?: number; yearsRemaining?: number };
  contracts?: { season?: { year?: number }; salary?: number }[];
}
const rosters = gp.teams.map((t) => readJson<RosterFile>(join(RAW, "rosters", `${t.k}.json`)));
const teams: NTeam[] = gp.teams.map((t, i) => ({
  k: Number(t.k),
  ab: t.a,
  city: rosters[i]!.team.location,
  n: rosters[i]!.team.name,
  c: t.c,
  c2: t.c2,
  conf: t.conf === "East" ? 0 : 1,
  div: DIV_NAME.indexOf(t.div),
  mk: MARKET[t.a] ?? 3,
  gl: GLEAGUE[t.a] ?? `${rosters[i]!.team.location} G League`,
}));
const teamByK = new Map(teams.map((t, i) => [String(t.k), i]));
const teamByAb = new Map(teams.map((t, i) => [t.ab, i]));

// ---------------------------------------------------------------- box scores → season lines

interface Line extends NStat {
  team: string;
  lastDate: string;
}
const seasons = new Map<string, Map<number, Line>>();
const lineOf = (id: string, y: number): Line => {
  let m = seasons.get(id);
  if (!m) seasons.set(id, (m = new Map()));
  let l = m.get(y);
  if (!l) m.set(y, (l = { ...zeroStat(), team: "", lastDate: "" }));
  return l;
};
let lastPlayed = "";
for (const y of [2024, 2025, 2026, 2027]) {
  for (const r of csvRows(join(RAW, `box_${y}.csv`))) {
    if (r["season_type"] !== "2") continue;
    const min = num(r["minutes"]);
    if (!(min > 0)) continue;
    const l = lineOf(r["athlete_id"]!, y);
    l.gp++;
    if (r["starter"] === "true") l.gs++;
    l.min += min;
    l.pts += num(r["points"]);
    l.fgm += num(r["field_goals_made"]);
    l.fga += num(r["field_goals_attempted"]);
    l.tpm += num(r["three_point_field_goals_made"]);
    l.tpa += num(r["three_point_field_goals_attempted"]);
    l.ftm += num(r["free_throws_made"]);
    l.fta += num(r["free_throws_attempted"]);
    l.orb += num(r["offensive_rebounds"]);
    l.drb += num(r["defensive_rebounds"]);
    l.ast += num(r["assists"]);
    l.stl += num(r["steals"]);
    l.blk += num(r["blocks"]);
    l.tov += num(r["turnovers"]);
    l.pf += num(r["fouls"]);
    l.pm += num(r["plus_minus"]);
    const date = r["game_date"]!;
    if (date >= l.lastDate) {
      l.lastDate = date;
      l.team = r["team_abbreviation"]!;
    }
    if (y === SEASON && date > lastPlayed) lastPlayed = date;
  }
}
const teamGames2027 = Math.max(1, ...[...seasons.values()].map((m) => m.get(SEASON)?.gp ?? 0));
const CUR_BOOST = clamp(82 / teamGames2027, 1, 2.2);

// History pack rows → career lines and past seasons by player.
const histIdx = new Map(gp.players.map((p, i) => [p.id, i]));
const histRows = new Map<number, number[][]>();
for (const row of gp.rows) {
  const list = histRows.get(row[0]!) ?? [];
  list.push(row);
  histRows.set(row[0]!, list);
}
function historyOf(id: string): { cs: NStat; yrs: NYear[] } {
  const cs = zeroStat();
  const byYear = new Map<number, { st: NStat; ab: string; n: number }>();
  const i = histIdx.get(id);
  const rows = i === undefined ? [] : (histRows.get(i) ?? []);
  if (rows.length) {
    for (const r of rows) {
      const ts = gp.ts[r[1]!]!;
      if (ts.s >= SEASON) continue;
      const st: NStat = { gp: r[2]!, gs: r[3]!, min: r[4]!, pts: r[5]!, orb: r[6]!, drb: r[7]!, ast: r[8]!, stl: r[9]!, blk: r[10]!, tov: r[11]!, pf: r[12]!, fgm: r[13]!, fga: r[14]!, tpm: r[15]!, tpa: r[16]!, ftm: r[17]!, fta: r[18]!, pm: r[20] ?? 0 };
      const cur = byYear.get(ts.s);
      if (cur) {
        addStat(cur.st, st);
        cur.n++;
        cur.ab = `${cur.n} teams`;
      } else byYear.set(ts.s, { st, ab: ts.a, n: 1 });
    }
  } else {
    for (const [y, l] of seasons.get(id) ?? []) if (y < SEASON) byYear.set(y, { st: { ...l }, ab: l.team, n: 1 });
  }
  const yrs: NYear[] = [];
  for (const [y, v] of [...byYear].sort((a, b) => b[0] - a[0])) {
    addStat(cs, v.st);
    const s = v.st;
    yrs.push([y, v.ab, s.gp, Math.round(s.min), s.pts, s.orb + s.drb, s.ast, s.stl, s.blk, s.fgm, s.fga, s.tpm, s.tpa, s.ftm, s.fta]);
  }
  cs.min = Math.round(cs.min);
  return { cs, yrs };
}

// ---------------------------------------------------------------- bios

interface Bio {
  id: string;
  n?: string;
  dob?: string;
  ht?: string;
  wt?: string;
  draft?: string;
  exp?: string;
  bp?: string;
  col?: string;
  pos?: string;
  debut?: number;
  jersey?: string;
  err?: string;
}
const ath = readJson<{ fa: string[]; rows: Bio[] }>(join(RAW, "athletes.json"));
const bios = new Map(ath.rows.filter((b) => !b.err).map((b) => [b.id, b]));
const parseHt = (s: string | undefined) => {
  const m = /(\d+)'\s*(\d+)/.exec(s ?? "");
  return m ? Number(m[1]) * 12 + Number(m[2]) : 78;
};
const parseDob = (s: string | undefined) => {
  const m = /(\d+)\/(\d+)\/(\d{4})/.exec(s ?? "");
  return m ? Number(m[3]) * 10_000 + Number(m[2]) * 100 + Number(m[1]) : 19_990_101;
};
const parseDraft = (s: string | undefined): [number, number, number] | undefined => {
  const m = /(\d{4}): Rd (\d+), Pk (\d+)/.exec(s ?? "");
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : undefined;
};
const parseExp = (b: Bio) => {
  const m = /(\d+)/.exec(b.exp ?? "");
  if (m) return Math.max(0, Number(m[1]) - 1);
  return b.debut ? Math.max(0, SEASON - 1 - b.debut) : 0;
};
/** Age on February 1 of the season. */
const ageOn = (bd: number, season: number) => {
  const y = Math.floor(bd / 10_000);
  const md = bd % 10_000;
  return season - y - (md > 201 ? 1 : 0);
};

// ---------------------------------------------------------------- players

interface Draft extends PackPlayer {
  impact: number;
  wmin: number;
  age: number;
  raw?: RAth;
}
function blended(id: string): { st: NStat; wmin: number; mpg: number } {
  const st = zeroStat();
  let wmin = 0;
  for (const [y, l] of seasons.get(id) ?? []) {
    const w = (W[y] ?? 0) * (y === SEASON ? CUR_BOOST : 1);
    if (!w) continue;
    for (const k of Object.keys(st) as (keyof NStat)[]) st[k] += l[k] * w;
    wmin += l.min * w;
  }
  const cur = seasons.get(id)?.get(SEASON);
  const mpg = cur && cur.min >= 150 ? cur.min / cur.gp : st.gp ? st.min / st.gp : 0;
  return { st, wmin, mpg };
}
const hash01 = (s: string) => (hashString(s) % 10_000) / 10_000;

function makePlayer(id: string, t: number, raw: RAth | undefined): Draft | null {
  const b = bios.get(id);
  if (!b && !raw) return null;
  const name = raw?.displayName ?? b?.n ?? "";
  if (!name) return null;
  const ht = raw?.height ? Math.round(raw.height) : parseHt(b?.ht);
  const wt = raw?.weight ? Math.round(raw.weight) : num((b?.wt ?? "").replace(/\D/g, "")) || 215;
  const bd = raw?.dateOfBirth ? Number(raw.dateOfBirth.slice(0, 10).replace(/-/g, "")) : parseDob(b?.dob);
  const exp = b ? parseExp(b) : 0;
  const age = ageOn(bd, SEASON);
  const { st, wmin, mpg } = blended(id);
  const r = ratesOf(st, ENV_NOW);
  r.mpg = mpg;
  const group = raw?.position?.abbreviation ?? b?.pos ?? "F";
  const pos = positionOf(group, ht, r);
  const a = attrsFromRates(r, pos.p, ht, age, exp);
  const td = tendFromRates(r, pos.p);
  const cur = seasons.get(id)?.get(SEASON);
  const s: NStat = cur ? { gp: cur.gp, gs: cur.gs, min: Math.round(cur.min), pts: cur.pts, fgm: cur.fgm, fga: cur.fga, tpm: cur.tpm, tpa: cur.tpa, ftm: cur.ftm, fta: cur.fta, orb: cur.orb, drb: cur.drb, ast: cur.ast, stl: cur.stl, blk: cur.blk, tov: cur.tov, pf: cur.pf, pm: cur.pm } : zeroStat();
  const { cs, yrs } = historyOf(id);
  // Bird rights: seasons in a row with this team before this one.
  let bird = 0;
  if (t >= 0) {
    const ab = teams[t]!.ab;
    for (const y of [2026, 2025, 2024]) {
      if (seasons.get(id)?.get(y)?.team === ab) bird++;
      else break;
    }
  }
  const bp = raw?.birthPlace ? [raw.birthPlace.city, raw.birthPlace.state ?? raw.birthPlace.country].filter(Boolean).join(", ") : (b?.bp ?? undefined);
  const out: Draft = {
    id,
    n: name,
    p: pos.p,
    t,
    j: raw?.jersey ?? b?.jersey ?? "",
    bd,
    ht,
    wt,
    exp,
    col: raw?.college?.shortName ?? raw?.college?.name ?? b?.col ?? "",
    ovr: 60,
    a: a as PackPlayer["a"],
    td,
    s,
    cs,
    bird,
    mpg: Math.round(mpg * 10) / 10,
    impact: impactOf(r),
    wmin,
    age,
  };
  if (pos.p2) out.p2 = pos.p2;
  if (bp) out.from = bp;
  const dr = parseDraft(b?.draft);
  if (dr) out.dr = dr;
  if (yrs.length) out.yrs = yrs;
  if (raw?.injuries?.some((x) => x.status === "Out")) out.out = 1;
  if (raw) out.raw = raw;
  return out;
}

const drafts: Draft[] = [];
rosters.forEach((rf, t) => {
  for (const a of rf.athletes) {
    const p = makePlayer(a.id, t, a);
    if (p) drafts.push(p);
  }
});
const onRoster = new Set(drafts.map((d) => d.id));
for (const id of ath.fa) {
  if (onRoster.has(id)) continue;
  const p = makePlayer(id, -1, undefined);
  if (p) drafts.push(p);
}

// Overall: rank by impact (small samples pulled toward a replacement-level player), then onto the rating curve.
const solid = drafts.filter((d) => d.wmin >= 1500).map((d) => d.impact).sort((a, b) => a - b);
const replacement = solid[Math.floor(solid.length * 0.12)] ?? 6;
for (const d of drafts) d.impact = (d.impact * d.wmin + replacement * 900) / (d.wmin + 900);
const ranked = [...drafts].sort((a, b) => b.impact - a.impact);
const target = new Map<string, number>();
ranked.forEach((d, i) => {
  let ovr = ovrForRank(i + 1);
  // Young players who haven't played enough to judge lean on where they were drafted.
  if (d.exp <= 2) {
    const prior = rookieOvr(d.dr ? (d.dr[1] - 1) * 30 + d.dr[2] : 0) + d.exp * 1.8;
    const trust = d.wmin / (d.wmin + 2600);
    ovr = ovr * trust + Math.max(prior, ovr) * (1 - trust);
  }
  target.set(d.id, ovr);
});
// How the skill average lines up with impact across the league (printed so STRETCH/SHIFT in ratings.ts can be checked).
{
  const pts = drafts.filter((d) => d.wmin >= 1500).map((d) => [weighted(d.a, d.p), target.get(d.id)!] as const);
  const mx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
  const my = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  const slope = pts.reduce((s, p) => s + (p[0] - mx) * (p[1] - my), 0) / pts.reduce((s, p) => s + (p[0] - mx) ** 2, 0);
  const icpt = my - slope * mx;
  const sd = Math.sqrt(pts.reduce((s, p) => s + (p[1] - (slope * p[0] + icpt)) ** 2, 0) / pts.length);
  console.log(`skill average → overall fit: slope ${slope.toFixed(3)} intercept ${icpt.toFixed(1)} · spread ${sd.toFixed(2)} (n ${pts.length})`);
}
for (const d of drafts) {
  // Impact sets the number; his skills get a small vote (up to 3 points), because a box score misses defense.
  const skill = clamp(overallOf(d.a, d.p), 45, 99);
  const base = target.get(d.id)!;
  const want = d.wmin >= 600 ? base + clamp((skill - base) * 0.3, -3, 3) : base;
  const fitted = fitOverall(d.a, d.p, want);
  d.a = fitted;
  d.ovr = overallOf(fitted, d.p);
}

// ---------------------------------------------------------------- contracts

const k$ = (dollars: number) => Math.round(dollars / 1000);
/** What a player of this rating earns on a new deal, as a share of the cap (used only where public salary data is missing). */
function marketShare(ovr: number): number {
  if (ovr >= 90) return 0.3;
  if (ovr >= 84) return 0.16 + (ovr - 84) * 0.022;
  if (ovr >= 78) return 0.06 + (ovr - 78) * 0.0165;
  if (ovr >= 73) return 0.018 + (ovr - 73) * 0.0084;
  return 0.012;
}
for (const d of drafts) {
  if (d.t < 0) continue;
  const raw = d.raw;
  const con = raw?.contract;
  const firstRound = d.dr && d.dr[1] === 1 && d.dr[0] >= 2023;
  if (con?.salary && con.salary > 0) {
    const sal = k$(con.salary);
    const left = clamp(con.yearsRemaining ?? 1, 1, 5);
    const prev = raw!.contracts?.find((c) => c.season?.year === SEASON - 1)?.salary;
    let step = sal * 0.05;
    if (prev && prev > 0) {
      const ratio = sal / k$(prev);
      if (ratio > 0.9 && ratio < 1.09) step = sal - k$(prev);
    }
    const y: number[] = [];
    for (let i = 0; i < left; i++) y.push(Math.max(minSalary(BASE.cap, d.exp), Math.round(sal + step * i)));
    const c: NContract = { s: SEASON, y, real: 1 };
    const scale = firstRound ? rookieScale(CAPS[d.dr![0] + 1] ?? BASE.cap, d.dr![2]) : null;
    const yearIn = firstRound ? SEASON - (d.dr![0] + 1) : -1;
    if (scale && yearIn >= 0 && yearIn <= 3 && Math.abs(sal - scale[yearIn]!) / scale[yearIn]! < 0.12) {
      c.k = "rk";
      c.y = scale.slice(yearIn);
      c.y[0] = sal;
      // The fourth-year option for the class two drafts back is still to be decided.
      if (yearIn <= 1) c.to = yearIn === 0 ? [SEASON + 2, SEASON + 3] : [SEASON + 2];
    } else if (sal >= BASE.cap * 0.245 && left >= 3) c.k = "max";
    else if (sal <= minSalary(BASE.cap, 10) * 1.03) c.k = "min";
    // Options aren't in the public data: a seeded share of long deals end in one, as in the real league.
    if (!c.k || c.k === "max") {
      const roll = hash01(`opt:${d.id}`);
      if (left >= 2 && roll < (d.ovr >= 88 ? 0.55 : d.ovr >= 80 ? 0.35 : 0.18)) c.opt = "P";
      else if (left >= 2 && sal < BASE.cap * 0.06 && roll > 0.85) c.opt = "T";
    }
    if (d.exp >= 8 && d.bird >= 3 && d.ovr >= 90 && hash01(`ntc:${d.id}`) < 0.3) c.ntc = 1;
    d.c = c;
    d.r = "nba";
  } else if (firstRound && SEASON - (d.dr![0] + 1) <= 3) {
    const yearIn = SEASON - (d.dr![0] + 1);
    const scale = rookieScale(CAPS[d.dr![0] + 1] ?? BASE.cap, d.dr![2]);
    const c: NContract = { s: SEASON, y: scale.slice(yearIn), k: "rk" };
    if (yearIn <= 1) c.to = yearIn === 0 ? [SEASON + 2, SEASON + 3] : [SEASON + 2];
    d.c = c;
    d.r = "nba";
  }
}
// Everyone else on a roster: the lowest-rated young players fill the three two-way slots, the rest get app-made deals.
teams.forEach((_, t) => {
  const mine = drafts.filter((d) => d.t === t);
  const open = mine.filter((d) => !d.c).sort((a, b) => a.ovr - b.ovr);
  let standard = mine.length - open.length;
  let twoWay = 0;
  const made: Draft[] = [];
  // Fill from the bottom: two-ways first while the standard roster would overflow or the player is a fringe young player.
  for (const d of open) {
    const young = d.exp <= 3;
    const needTwo = mine.length - twoWay > 15;
    if (young && twoWay < 3 && (needTwo || d.ovr < 67)) {
      d.c = { s: SEASON, y: [twoWaySalary(BASE.cap)], k: "tw" };
      d.r = "tw";
      twoWay++;
      continue;
    }
    standard++;
    d.r = "nba";
    if (d.ovr < 73 || d.exp === 0) {
      const years = d.exp <= 1 ? 2 + (hash01(`yrs:${d.id}`) < 0.4 ? 1 : 0) : 1;
      const first = minSalary(BASE.cap, d.exp);
      const y = Array.from({ length: years }, (_, i) => minSalary(Math.round(BASE.cap * 1.07 ** i), d.exp + i));
      y[0] = first;
      d.c = { s: SEASON, y, k: "min" };
      if (years > 1) d.c.ng = [years - 1];
    } else {
      const years = 1 + Math.floor(hash01(`yrs:${d.id}`) * 3);
      d.c = { s: SEASON, y: salaryRun(Math.round(BASE.cap * marketShare(d.ovr)), years, 0.05) };
      made.push(d);
    }
  }
  // More than 15 standard deals: the lowest-rated players without public contracts go to a two-way slot or the free-agent pool.
  for (const d of open) {
    if (standard <= 15) break;
    if (d.r !== "nba" || d.c?.real) continue;
    standard--;
    if (d.exp <= 3 && twoWay < 3) {
      d.c = { s: SEASON, y: [twoWaySalary(BASE.cap)], k: "tw" };
      d.r = "tw";
      twoWay++;
    } else {
      d.t = -1;
      delete d.c;
      delete d.r;
    }
  }
  // App-made salaries are guesses: keep a team's guesses from pushing it past the first apron on their own.
  const pay = () => drafts.filter((d) => d.t === t && d.r === "nba").reduce((s, d) => s + (d.c?.y[0] ?? 0), 0);
  const live = made.filter((d) => d.t === t);
  const guess = live.reduce((s, d) => s + d.c!.y[0]!, 0);
  const over = pay() - (BASE.apron1 - 1500);
  if (over > 0 && guess > 0) {
    const k = clamp((guess - over) / guess, 0.25, 1);
    for (const d of live) d.c!.y = d.c!.y.map((v) => Math.max(minSalary(BASE.cap, d.exp), Math.round(v * k)));
  }
  // ...or from leaving it under the salary floor.
  const short = Math.round(BASE.floor * 1.01) - pay();
  if (short > 0 && guess > 0) {
    const k = clamp((guess + short) / guess, 1, 2.2);
    for (const d of live) d.c!.y = d.c!.y.map((v) => Math.round(v * k));
  }
});

// ---------------------------------------------------------------- schedule

interface SchedFile {
  events: { id: string; date: string; competitions: { competitors: { team: { id: string }; homeAway: string; score?: { value?: number } }[]; status: { type: { name: string; completed?: boolean }; period?: number } }[] }[];
}
const etDay = (iso: string) => {
  const d = new Date(iso);
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  return Math.round((Date.parse(`${parts}T00:00:00Z`) - Date.UTC(SEASON - 1, 9, 1)) / 86_400_000);
};
const games = new Map<number, PackGame>();
for (const t of gp.teams) {
  const sf = readJson<SchedFile>(join(RAW, "sched", `${t.k}.json`));
  for (const e of sf.events) {
    const id = Number(e.id);
    if (games.has(id)) continue;
    const c = e.competitions[0]!;
    const home = c.competitors.find((x) => x.homeAway === "home")!;
    const away = c.competitors.find((x) => x.homeAway === "away")!;
    const h = teamByK.get(home.team.id);
    const a = teamByK.get(away.team.id);
    if (h === undefined || a === undefined) continue;
    const g: PackGame = [id, etDay(e.date), h, a];
    if (c.status.type.name === "STATUS_FINAL") {
      g.push(Math.round(home.score?.value ?? 0), Math.round(away.score?.value ?? 0));
      const ot = Math.max(0, (c.status.period ?? 4) - 4);
      if (ot) g.push(ot);
    }
    games.set(id, g);
  }
}
// The in-season tournament final is listed with the regular season but doesn't count: the two teams it gives an 83rd game lose that one.
{
  const count = new Map<number, number>();
  for (const g of games.values()) {
    count.set(g[2], (count.get(g[2]) ?? 0) + 1);
    count.set(g[3], (count.get(g[3]) ?? 0) + 1);
  }
  const extra = [...count].filter(([, n]) => n > 82).map(([t]) => t);
  if (extra.length === 2) {
    const final = [...games.values()].filter((g) => extra.includes(g[2]) && extra.includes(g[3]) && g[1] >= 61 && g[1] <= 92).sort((a, b) => b[1] - a[1])[0];
    if (final) games.delete(final[0]);
  }
}
const gameList = [...games.values()].sort((a, b) => a[1] - b[1] || a[0] - b[0]);
const played = gameList.filter((g) => g[4] !== undefined);
const firstOpen = gameList.find((g) => g[4] === undefined)?.[1] ?? 0;

// ---------------------------------------------------------------- picks and prospects

const STD: Record<string, string> = { GSW: "GS", NYK: "NY", SAS: "SA", NOP: "NO", UTA: "UTAH", WAS: "WSH" };
const tIdx = (ab: string) => teamByAb.get(STD[ab] ?? ab) ?? -1;
const picks: NbaPack["picks"] = [];
for (const ln of readFileSync(join(ROOT, "scripts/rebuild-data/nba-picks.txt"), "utf8").split("\n")) {
  if (!ln || ln.startsWith("#")) continue;
  const [y, o, t, pr] = ln.split("|");
  const oi = tIdx(o!);
  const ti = tIdx(t!);
  if (oi < 0 || ti < 0) continue;
  const m = /top-(\d+)/.exec(pr ?? "");
  picks.push([Number(y), oi, ti, m ? Number(m[1]) : 0, pr === "swap" ? 1 : 0]);
}

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[^a-z ]/g, "").replace(/\b(jr|sr|ii|iii|iv)\b/g, "").replace(/\s+/g, " ").trim();
const college = new Map<string, { id: string; team: string; st: NStat }[]>();
{
  const byId = new Map<string, { id: string; name: string; team: string; st: NStat }>();
  for (const r of csvRows(join(RAW, "cbb_2027.csv"))) {
    const min = num(r["minutes"]);
    if (!(min > 0)) continue;
    const id = r["athlete_id"]!;
    let e = byId.get(id);
    if (!e) byId.set(id, (e = { id, name: r["athlete_display_name"]!, team: r["team_short_display_name"] || r["team_location"] || "", st: zeroStat() }));
    const s = e.st;
    s.gp++;
    if (r["starter"] === "true") s.gs++;
    s.min += min;
    s.pts += num(r["points"]);
    s.fgm += num(r["field_goals_made"]);
    s.fga += num(r["field_goals_attempted"]);
    s.tpm += num(r["three_point_field_goals_made"]);
    s.tpa += num(r["three_point_field_goals_attempted"]);
    s.ftm += num(r["free_throws_made"]);
    s.fta += num(r["free_throws_attempted"]);
    s.orb += num(r["offensive_rebounds"]);
    s.drb += num(r["defensive_rebounds"]);
    s.ast += num(r["assists"]);
    s.stl += num(r["steals"]);
    s.blk += num(r["blocks"]);
    s.tov += num(r["turnovers"]);
    s.pf += num(r["fouls"]);
  }
  for (const e of byId.values()) {
    const k = norm(e.name);
    const list = college.get(k) ?? [];
    list.push(e);
    college.set(k, list);
  }
}
const POSMAP: Record<string, NPos> = { PG: "PG", SG: "SG", SF: "SF", PF: "PF", C: "C" };
const prospects: PackProspect[] = [];
let matched = 0;
for (const ln of readFileSync(join(ROOT, "scripts/rebuild-data/nba-prospects-2027.txt"), "utf8").split("\n")) {
  if (!ln || ln.startsWith("#")) continue;
  const [rk, n, ht, wt, pos, col, cl] = ln.split("|");
  const [p1, p2] = pos!.split("/");
  const hm = /(\d+)-(\d+)/.exec(ht!);
  const pr: PackProspect = { rk: Number(rk), n: n!, p: POSMAP[p1!] ?? "SF", ht: hm ? Number(hm[1]) * 12 + Number(hm[2]) : 78, wt: Number(wt) || 205, col: col!, cl: cl! };
  if (p2 && POSMAP[p2]) pr.p2 = POSMAP[p2];
  // The board lists names, not ids: find him once here in this season's college box scores (same name, most minutes), then carry the id.
  const hits = (college.get(norm(n!)) ?? []).sort((a, b) => b.st.min - a.st.min);
  const hit = hits[0];
  if (hit && !/^\d{4}$/.test(cl!)) {
    pr.id = hit.id;
    pr.line = { ...hit.st, min: Math.round(hit.st.min) };
    matched++;
  }
  prospects.push(pr);
}

// ---------------------------------------------------------------- write

const players: PackPlayer[] = drafts.map((d) => {
  const { impact: _i, wmin: _w, age: _a, raw: _r, ...rest } = d;
  return rest;
});
const coaches = rosters.map((rf) => {
  const c = rf.coach?.[0];
  return { n: c ? `${c.firstName} ${c.lastName}` : "Head Coach", exp: c?.experience ?? 0 };
});
const pack: NbaPack = {
  v: NBA_PACK_VERSION,
  built: new Date().toISOString().slice(0, 10),
  season: SEASON,
  day: firstOpen,
  credit: "Box scores: ESPN via the SportsDataverse (hoopR) data releases. Rosters, salaries and schedule: ESPN public pages.",
  cap: BASE.cap,
  teams,
  players,
  games: gameList,
  coaches,
  picks,
  prospects,
};
const outPath = join(ROOT, `public/rebuild-data/nba.v${NBA_PACK_VERSION}.json`);
writeFileSync(outPath, JSON.stringify(pack));

// Past-player bios for eras.
const hist = readJson<Bio[]>(join(RAW, "bios_hist.json"));
const biosOut: NbaBios = {};
for (const b of [...hist, ...ath.rows]) {
  if (b.err || !histIdx.has(b.id)) continue;
  const dr = parseDraft(b.draft);
  biosOut[b.id] = [Math.floor(parseDob(b.dob) / 10_000), parseHt(b.ht), num((b.wt ?? "").replace(/\D/g, "")) || 215, dr?.[0] ?? 0, dr ? (dr[1] - 1) * 30 + dr[2] : 0];
}
writeFileSync(join(ROOT, `public/rebuild-data/nba-bios.v${NBA_PACK_VERSION}.json`), JSON.stringify(biosOut));

// ---------------------------------------------------------------- report

const size = (p: string) => `${(readFileSync(p).length / 1024).toFixed(0)} KB`;
console.log(`pack ${size(outPath)} · players ${players.length} (free agents ${players.filter((p) => p.t < 0).length}) · games ${gameList.length} (played ${played.length}, first open day ${firstOpen}, last box ${lastPlayed}) · prospects ${prospects.length} (${matched} with college stats) · picks ${picks.length} · bios ${Object.keys(biosOut).length}`);
console.log("top 30:", ranked.slice(0, 30).map((d) => `${d.n} ${d.ovr}`).join(", "));
const pay = teams.map((t, i) => ({ ab: t.ab, pay: drafts.filter((d) => d.t === i && d.r === "nba").reduce((s, d) => s + (d.c?.y[0] ?? 0), 0), n: drafts.filter((d) => d.t === i && d.r === "nba").length, tw: drafts.filter((d) => d.t === i && d.r === "tw").length, top: drafts.filter((d) => d.t === i).sort((a, b) => b.ovr - a.ovr).slice(0, 3).map((d) => `${d.n.split(" ").slice(-1)[0]} ${d.ovr}`).join("/") }));
console.log(pay.map((p) => `${p.ab} $${(p.pay / 1000).toFixed(0)}M ${p.n}+${p.tw} ${p.top}`).join("\n"));
const dist = [90, 85, 80, 75, 70, 65, 60, 0].map((lo) => `${lo}+:${drafts.filter((d) => d.ovr >= lo).length}`).join(" ");
console.log("ovr", dist, "· positions", ["PG", "SG", "SF", "PF", "C"].map((p) => `${p}:${drafts.filter((d) => d.p === p).length}`).join(" "));
