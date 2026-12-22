/**
 * Builds the Rebuild NHL starting-league pack from the files nhl-fetch.sh downloaded.
 *   bun scripts/rebuild-data/nhl-build.ts <raw-dir> public/rebuild-data/nhl.v1.json
 *
 * Nothing here is typed in by hand: every rating is the result of the formula below, run on
 * real stats. To change a rating, change the formula and rebuild. Players are joined across
 * sources by league id (contract pages by team + birth date; see nhl-ids.py), never by name.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fitAttrs, groupOf, hashId, overallOf, pctToRating, rankToOvr, roleOf, tendFor } from "../../src/lib/rebuild/nhl/ratings";
import { NHL_PACK_VERSION, type HPack, type HTargets, type RawProspect } from "../../src/lib/rebuild/nhl/pack";
import { waiverExemption } from "../../src/lib/rebuild/nhl/rules";
import { clamp, isF, type Clause, type HAttrs, type HCoach, type HContract, type HGame, type HPick, type HPlayer, type HPos, type HStat, type HStatus, type HTeam, type HTend, type HYear } from "../../src/lib/rebuild/nhl/types";

const RAW = process.argv[2] ?? "";
const OUT = process.argv[3] ?? "";
if (!RAW || !OUT) throw new Error("usage: nhl-build.ts <raw-dir> <out.json>");
const SEASON = 2027;
const SID = 20262027;
const START = "2026-09-29";
const TODAY = new Date().toISOString().slice(0, 10);

const J = <T,>(path: string): T => JSON.parse(readFileSync(path, "utf8")) as T;
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const dayOf = (date: string) => Math.round((Date.parse(date + "T00:00:00Z") - Date.parse(START + "T00:00:00Z")) / 86400000);
const dollars = (s: unknown) => (typeof s === "number" ? s : Number(String(s ?? "").replace(/[^0-9.-]/g, "")) || 0);
const K = (s: unknown) => Math.round(dollars(s) / 1000);
const MONTHS: Record<string, number> = { Jan: 1, Feb: 2, Mar: 3, Apr: 4, May: 5, Jun: 6, Jul: 7, Aug: 8, Sep: 9, Oct: 10, Nov: 11, Dec: 12 };
function bornNum(text: string): number {
  const m = /^([A-Za-z]{3})[a-z]*\.?\s+(\d+),\s*(\d{4})$/.exec((text ?? "").trim());
  if (!m) return 0;
  return Number(m[3]) * 10000 + (MONTHS[m[1] as string] ?? 1) * 100 + Number(m[2]);
}
const isoNum = (iso: string) => Number((iso ?? "").replace(/-/g, "")) || 0;
/** Age on Sept 15 before the season (the league's own reference date). */
const ageOf = (bd: number, season = SEASON) => (bd ? Math.floor(((season - 1) * 10000 + 915 - bd) / 10000) : 25);
const mmss = (t: string) => {
  const [m, s] = String(t ?? "0:0").split(":");
  return Number(m) * 60 + Number(s || 0);
};

// ---------------------------------------------------------------- teams

const standings = J<Any>(join(RAW, "standings.json")).standings as Any[];
const COLORS: Record<string, [string, string]> = {};
const cw: Record<string, Any> = {};
for (const row of standings) {
  const ab = row.teamAbbrev.default as string;
  cw[ab] = J<Any>(join(RAW, "cw", `${ab}.json`));
  const m = cw[ab].teamMetadata;
  COLORS[ab] = [m.primary_color, m.secondary_color];
}
const teams: HTeam[] = standings
  .map((row) => {
    const ab = row.teamAbbrev.default as string;
    const full = row.teamName.default as string;
    const nick = row.teamCommonName.default as string;
    const city = (row.placeName?.default as string) ?? full.replace(new RegExp(`\\s*${nick}$`), "");
    return {
      ab,
      n: full,
      city,
      nick,
      conf: row.conferenceName === "Eastern" ? "East" : "West",
      div: row.divisionName,
      c: (COLORS[ab] as [string, string])[0],
      c2: (COLORS[ab] as [string, string])[1],
      ahl: cw[ab].ahlClub?.name ?? `${city} affiliate`,
    } as HTeam;
  })
  .sort((a, b) => a.n.localeCompare(b.n));
const TI: Record<string, number> = {};
teams.forEach((t, i) => (TI[t.ab] = i));
const TI_NAME: Record<string, number> = {};
teams.forEach((t, i) => (TI_NAME[t.n] = i));

// ---------------------------------------------------------------- box scores (three seasons)

interface Agg {
  gp: number;
  toi: number;
  g: number;
  a: number;
  sog: number;
  hit: number;
  blk: number;
  gv: number;
  tk: number;
  pim: number;
  ppg: number;
  pm: number;
  foN: number;
  foW: number;
  pos: Record<string, number>;
}
const zeroAgg = (): Agg => ({ gp: 0, toi: 0, g: 0, a: 0, sog: 0, hit: 0, blk: 0, gv: 0, tk: 0, pim: 0, ppg: 0, pm: 0, foN: 0, foW: 0, pos: {} });
function csv(path: string): Record<string, string>[] {
  if (!existsSync(path)) return [];
  const lines = readFileSync(path, "utf8").split("\n");
  const head = (lines[0] ?? "").split(",");
  const out: Record<string, string>[] = [];
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i] as string;
    if (!line) continue;
    const cells = line.split(",");
    const row: Record<string, string> = {};
    for (let c = 0; c < head.length; c++) row[head[c] as string] = cells[c] ?? "";
    out.push(row);
  }
  return out;
}
const isRegular = (gameId: string) => gameId.slice(4, 6) === "02";
const YEARS = [SEASON - 2, SEASON - 1, SEASON];
const sk: Record<number, Record<string, Agg>> = {};
const gl: Record<number, Record<string, { gp: number; gs: number; sa: number; sv: number; evSa: number; evSv: number; ppSa: number; ppSv: number; q: number; w: number; l: number; otl: number; so: number; toi: number }>> = {};
const teamGames: Record<number, Record<string, Set<string>>> = {};
for (const y of YEARS) {
  sk[y] = {};
  gl[y] = {};
  teamGames[y] = {};
  for (const r of csv(join(RAW, `skater_${y}.csv`))) {
    if (!isRegular(r.game_id as string)) continue;
    const a = ((sk[y] as Record<string, Agg>)[r.player_id as string] ??= zeroAgg());
    const toi = mmss(r.toi as string);
    if (toi <= 0) continue;
    a.gp++;
    a.toi += toi;
    a.g += +(r.goals as string) || 0;
    a.a += +(r.assists as string) || 0;
    a.sog += +(r.shots_on_goal as string) || 0;
    a.hit += +(r.hits as string) || 0;
    a.blk += +(r.blocked_shots as string) || 0;
    a.gv += +(r.giveaways as string) || 0;
    a.tk += +(r.takeaways as string) || 0;
    a.pim += +(r.pim as string) || 0;
    a.ppg += +(r.power_play_goals as string) || 0;
    a.pm += +(r.plus_minus as string) || 0;
    const fo = +(r.faceoff_winning_pctg as string) || 0;
    if (r.position === "C") {
      // No faceoff counts in the file: weight each game's rate by ice time.
      a.foN += toi;
      a.foW += toi * fo;
    }
    a.pos[r.position as string] = (a.pos[r.position as string] ?? 0) + 1;
    ((teamGames[y] as Record<string, Set<string>>)[r.team_abbrev as string] ??= new Set()).add(r.game_id as string);
  }
  for (const r of csv(join(RAW, `goalie_${y}.csv`))) {
    if (!isRegular(r.game_id as string)) continue;
    const toi = mmss(r.toi as string);
    if (toi <= 0) continue;
    const a = ((gl[y] as Any)[r.player_id as string] ??= { gp: 0, gs: 0, sa: 0, sv: 0, evSa: 0, evSv: 0, ppSa: 0, ppSv: 0, q: 0, w: 0, l: 0, otl: 0, so: 0, toi: 0 });
    const frac = (s: string) => (s ?? "0/0").split("/").map(Number) as [number, number];
    const sa = +(r.shots_against as string) || 0;
    const sv = +(r.saves as string) || 0;
    a.gp++;
    a.toi += toi;
    a.sa += sa;
    a.sv += sv;
    const [evS, evA] = frac(r.even_strength_shots_against as string);
    const [ppS, ppA] = frac(r.power_play_shots_against as string);
    a.evSa += evA || 0;
    a.evSv += evS || 0;
    a.ppSa += ppA || 0;
    a.ppSv += ppS || 0;
    if (r.starter === "true") {
      a.gs++;
      if (sa > 0 && sv / sa >= 0.9) a.q++;
    }
    if (r.decision === "W") a.w++;
    if (r.decision === "L") a.l++;
    if (r.decision === "O") a.otl++;
    if (r.decision === "W" && sa === sv && toi >= 3500) a.so++;
  }
}
const gamesSoFar = Math.max(1, ...Object.values(teamGames[SEASON] as Record<string, Set<string>>).map((s) => s.size));
/** This season counts as a whole season even though it's part played (football's lesson). */
const CUR_W = Math.min(2.6, (1.5 * 84) / gamesSoFar);
const W: Record<number, number> = { [SEASON - 2]: 0.5, [SEASON - 1]: 1, [SEASON]: CUR_W };

// ---------------------------------------------------------------- real league numbers (targets)

function measureTargets(): HTargets {
  let gms = 0;
  let goals = 0;
  let sogs = 0;
  let pim = 0;
  let hits = 0;
  let blks = 0;
  let ppg = 0;
  let asts = 0;
  let skGoals = 0;
  let so = 0;
  let fifty = 0;
  let hundred = 0;
  let forty = 0;
  let leader = 0;
  let goalLeader = 0;
  const sds: number[] = [];
  let best = 0;
  let worst = 0;
  let topF = 0;
  let topD = 0;
  let seasons = 0;
  for (const y of [SEASON - 2, SEASON - 1]) {
    const rows = csv(join(RAW, `teambox_${y}.csv`)).filter((r) => isRegular(r.game_id as string));
    if (!rows.length) continue;
    seasons++;
    for (const r of rows) {
      gms++;
      sogs += +(r.shots_on_goal as string) || 0;
      pim += +(r.pim as string) || 0;
      hits += +(r.hits as string) || 0;
      blks += +(r.blocked_shots as string) || 0;
      ppg += +(r.power_play_goals as string) || 0;
    }
    const perTeamGames = rows.length / 32;
    const scale = 82 / perTeamGames;
    let lead = 0;
    let gLead = 0;
    for (const a of Object.values(sk[y] as Record<string, Agg>)) {
      skGoals += a.g;
      asts += a.a;
      goals += a.g;
      if (a.g * scale >= 50) fifty++;
      if (a.g * scale >= 40) forty++;
      if ((a.g + a.a) * scale >= 100) hundred++;
      lead = Math.max(lead, (a.g + a.a) * scale);
      gLead = Math.max(gLead, a.g * scale);
    }
    leader += lead;
    goalLeader += gLead;
    // Team points from goalie decisions.
    const tp: Record<string, number> = {};
    for (const r of csv(join(RAW, `goalie_${y}.csv`))) {
      if (!isRegular(r.game_id as string)) continue;
      const t = r.team_abbrev as string;
      tp[t] = (tp[t] ?? 0) + (r.decision === "W" ? 2 : r.decision === "O" ? 1 : 0);
    }
    const ptsList = Object.values(tp);
    const mean = ptsList.reduce((s, x) => s + x, 0) / ptsList.length;
    sds.push(Math.sqrt(ptsList.reduce((s, x) => s + (x - mean) ** 2, 0) / ptsList.length));
    best += Math.max(...ptsList);
    worst += Math.min(...ptsList);
    for (const g of Object.values(gl[y] as Any) as Any[]) so += g.so;
    const fwd = Object.entries(sk[y] as Record<string, Agg>).filter(([, a]) => a.gp >= 50 && !a.pos.D);
    const dmen = Object.entries(sk[y] as Record<string, Agg>).filter(([, a]) => a.gp >= 50 && a.pos.D);
    const avg = (list: [string, Agg][], n: number) =>
      list
        .map(([, a]) => a.toi / a.gp / 60)
        .sort((a, b) => b - a)
        .slice(0, n)
        .reduce((s, x) => s + x, 0) / n;
    topF += avg(fwd, 30);
    topD += avg(dmen, 30);
  }
  // Power plays, overtime share and shots this season, from each game's team totals.
  let ppG = 0;
  let ppN = 0;
  let railGames = 0;
  for (const f of existsSync(join(RAW, "rail")) ? readdirSync(join(RAW, "rail")) : []) {
    if (!/^\d+\.json$/.test(f)) continue;
    try {
      const d = J<Any>(join(RAW, "rail", f));
      for (const s of d.teamGameStats ?? [])
        if (s.category === "powerPlay")
          for (const key of ["awayValue", "homeValue"]) {
            const [g, n] = String(s[key]).split("/").map(Number);
            ppG += g || 0;
            ppN += n || 0;
          }
      railGames++;
    } catch {
      /* a game that didn't download */
    }
  }
  const n = Math.max(1, seasons);
  return {
    gpg: goals / gms,
    spg: sogs / gms,
    sv: 1 - goals / sogs,
    ppPct: ppN ? ppG / ppN : 0.21,
    ppOpp: railGames ? ppN / (railGames * 2) : 3,
    pim: pim / gms,
    hits: hits / gms,
    blocks: blks / gms,
    apg: asts / skGoals,
    fifty: fifty / n,
    forty: forty / n,
    hundred: hundred / n,
    leader: leader / n,
    goalLeader: goalLeader / n,
    ptsSd: sds.reduce((s, x) => s + x, 0) / n,
    best: best / n,
    worst: worst / n,
    otShare: 0, // filled from this season's results below
    shutouts: so / n,
    topF: topF / n,
    topD: topD / n,
    ppGoals: ppg / gms,
  };
}
const targets = measureTargets();

// ---------------------------------------------------------------- schedule and results

const gamesById = new Map<number, HGame>();
let otGames = 0;
let played = 0;
let day = 9999;
for (const t of teams) {
  const sched = J<Any>(join(RAW, "team", `sched_${t.ab}.json`));
  for (const g of sched.games ?? []) {
    if (g.gameType !== 2 || gamesById.has(g.id)) continue;
    const h = TI[g.homeTeam.abbrev];
    const a = TI[g.awayTeam.abbrev];
    if (h == null || a == null) continue;
    const row: HGame = { id: String(g.id), d: dayOf(g.gameDate), h, a };
    const done = g.gameState === "OFF" || g.gameState === "FINAL";
    if (done) {
      row.hs = g.homeTeam.score;
      row.as = g.awayTeam.score;
      const last = g.gameOutcome?.lastPeriodType;
      if (last === "OT") row.ot = 1;
      if (last === "SO") row.ot = 2;
      row.real = 1;
      played++;
      if (row.ot) otGames++;
    } else day = Math.min(day, row.d);
    gamesById.set(g.id, row);
  }
}
const schedule = [...gamesById.values()].sort((a, b) => a.d - b.d || a.id.localeCompare(b.id));
targets.otShare = played ? otGames / played : 0.22;
const lastDay = Math.max(...schedule.map((g) => g.d));

// ---------------------------------------------------------------- people: ids, pages, contracts

const ids = J<Record<string, string>>(join(RAW, "ids.json"));
const pageCache = new Map<string, Any>();
function page(id: string): Any | null {
  if (pageCache.has(id)) return pageCache.get(id);
  const path = join(RAW, "player", `${id}.json`);
  let d: Any = null;
  if (existsSync(path)) {
    try {
      d = J<Any>(path);
    } catch {
      d = null;
    }
  }
  pageCache.set(id, d);
  return d;
}

/** League strength against the NHL (share of scoring that carries over), by the league name on a player page. */
function leagueFactor(lg: string): number {
  const L = lg.toUpperCase();
  if (L === "NHL") return 1;
  if (L === "KHL") return 0.74;
  if (L === "SHL") return 0.57;
  if (L === "NL") return 0.46;
  if (L === "LIIGA") return 0.44;
  if (L === "CZECHIA") return 0.44;
  if (L === "AHL") return 0.39;
  if (L === "DEL") return 0.35;
  if (L === "HOCKEYALLSVENSKAN") return 0.32;
  if (L === "NCAA") return 0.3;
  if (L === "VHL") return 0.26;
  if (L === "SLOVAKIA" || L === "ICEHL") return 0.25;
  if (L === "MESTIS" || L === "SL") return 0.2;
  if (L === "ECHL") return 0.15;
  if (L === "OHL" || L === "WHL") return 0.14;
  if (L === "USHL" || L === "NTDP") return 0.13;
  if (L === "QMJHL") return 0.115;
  if (L === "U20 NATIONELL" || L === "U20 SM-SARJA") return 0.085;
  if (L === "MHL") return 0.07;
  if (L === "BCHL" || L === "CZECHIA U20") return 0.06;
  return 0;
}
const PRO_LEAGUES = new Set(["NHL", "AHL", "KHL", "SHL", "NL", "Liiga", "Czechia", "DEL", "ECHL", "HockeyAllsvenskan", "VHL", "Slovakia", "ICEHL"]);
/** Leagues that are real seasons (tournaments and all-star events are left off a player's card). */
const isSeasonLeague = (lg: string) => leagueFactor(lg) > 0;

interface Line {
  season: number;
  lg: string;
  team: string;
  gp: number;
  g: number;
  a: number;
  row: Any;
}
function seasonLines(pg: Any): Line[] {
  const out: Line[] = [];
  for (const s of pg?.seasonTotals ?? []) {
    if (s.gameTypeId !== 2 || !isSeasonLeague(s.leagueAbbrev ?? "")) continue;
    out.push({ season: Math.floor(s.season / 10000) + 1, lg: s.leagueAbbrev, team: s.teamName?.default ?? "", gp: s.gamesPlayed ?? 0, g: s.goals ?? 0, a: s.assists ?? 0, row: s });
  }
  return out;
}

interface Src {
  id: string;
  team: number;
  st: HStatus;
  cw?: Any;
  roster?: Any;
  reserve?: Any;
  seir?: boolean;
}
const srcs = new Map<string, Src>();
let noId = 0;
const statusOf = (row: Any, group: string): { st: HStatus; seir?: boolean } => {
  const s = String(row.status ?? "");
  if (group === "roster") {
    if (s === "IR" || s === "SOIR") return { st: "ir" };
    if (s === "LTIR") return { st: "ltir" };
    if (s === "SEIR") return { st: "ltir", seir: true };
    return { st: "nhl" };
  }
  if (s === "Minor") return { st: "ahl" };
  return { st: "out" };
};
for (const t of teams) {
  const pp = cw[t.ab];
  for (const group of ["roster", "non-roster"]) {
    for (const [key, rows] of Object.entries((pp.data?.[group] ?? {}) as Record<string, Any[]>)) {
      if (key === "pto") continue;
      for (const row of rows ?? []) {
        const id = ids[`${t.ab}|${row.slug}`];
        if (!id) {
          noId++;
          continue;
        }
        if (srcs.has(id)) continue;
        const { st, seir } = statusOf(row, group);
        srcs.set(id, { id, team: TI[t.ab] as number, st, cw: row, ...(seir ? { seir } : {}) });
      }
    }
  }
  for (const row of pp.reserves ?? []) {
    const id = ids[`${t.ab}|${row.slug}`];
    if (!id) {
      noId++;
      continue;
    }
    if (!srcs.has(id)) srcs.set(id, { id, team: TI[t.ab] as number, st: "out", reserve: row });
  }
  // Anyone on the league's roster with no contract page entry.
  const roster = J<Any>(join(RAW, "team", `roster_${t.ab}.json`));
  for (const grp of ["forwards", "defensemen", "goalies"]) for (const r of roster[grp] ?? []) if (!srcs.has(String(r.id))) srcs.set(String(r.id), { id: String(r.id), team: TI[t.ab] as number, st: "nhl", roster: r });
}

function posOf(src: Src, pg: Any): { p: HPos; p2?: HPos } {
  const map = (s: string): HPos | null => (s === "C" ? "C" : s === "LW" || s === "L" ? "L" : s === "RW" || s === "R" ? "R" : s === "LD" || s === "RD" || s === "D" ? "D" : s === "G" ? "G" : null);
  const counts: Partial<Record<HPos, number>> = {};
  for (const [k, n] of Object.entries((src.cw?.positions ?? {}) as Record<string, number>)) {
    const p = map(k);
    if (p) counts[p] = (counts[p] ?? 0) + n;
  }
  const ranked = (Object.entries(counts) as [HPos, number][]).sort((a, b) => b[1] - a[1]);
  const total = ranked.reduce((s, [, n]) => s + n, 0);
  let p: HPos | null = ranked[0]?.[0] ?? null;
  if (!p) p = map(String(src.cw?.officialPosition ?? "")) ?? map(String(src.cw?.pos ?? src.reserve?.pos ?? "").split(",")[0]?.trim() ?? "") ?? map(String(pg?.position ?? src.roster?.positionCode ?? "")) ?? "C";
  const second = ranked[1];
  const p2 = second && total > 0 && second[1] / total >= 0.2 && isF(second[0]) && isF(p) ? second[0] : undefined;
  return p2 ? { p, p2 } : { p };
}

function contractOf(src: Src, teamName: string): HContract | undefined {
  const row = src.cw;
  if (!row) return undefined;
  const bySeason = new Map<number, { cap: number; sal: number; cl: Clause; tw: number; elc: boolean; o35: boolean; ex: "U" | "R" }>();
  for (const c of row.contracts ?? []) {
    const type = String(c.type ?? "");
    const ex: "U" | "R" = String(c.expiryStatus ?? "").startsWith("RFA") || String(c.expiryStatus ?? "").startsWith("10.2") ? "R" : "U";
    for (const d of c.details ?? []) {
      const m = /^(\d{4})-(\d{2})$/.exec(String(d.season ?? ""));
      if (!m) continue;
      const season = Number(m[1]) + 1;
      if (season < SEASON || bySeason.has(season)) continue;
      let cap = K(d.capHit);
      const mine = d.retention?.["*"] ?? d.retention?.[teamName];
      if (d.retention && mine) cap = K(mine.capHit);
      if (cap <= 0) continue;
      const clause = String(d.clause ?? "");
      const cl: Clause = clause.includes("NMC") ? "NMC" : clause.startsWith("M-") || /\d+-team/.test(clause) ? "M" : clause.includes("NTC") ? "NTC" : "";
      const sal = K(d.totalSalary) || cap;
      const minors = K(d.minorsSalary);
      bySeason.set(season, { cap, sal, cl, tw: minors > 0 && minors < sal * 0.9 ? minors : 0, elc: type.startsWith("Entry"), o35: type.startsWith("35+"), ex });
    }
  }
  if (!bySeason.has(SEASON)) return undefined;
  const cap: number[] = [];
  const sal: number[] = [];
  const cl: Clause[] = [];
  let last = bySeason.get(SEASON) as NonNullable<ReturnType<typeof bySeason.get>>;
  for (let s = SEASON; bySeason.has(s); s++) {
    last = bySeason.get(s) as typeof last;
    cap.push(last.cap);
    sal.push(last.sal);
    cl.push(last.cl);
  }
  const first = bySeason.get(SEASON) as typeof last;
  const k: HContract = { s: SEASON, cap, sal, ex: last.ex, real: 1 };
  if (cl.some((c) => c)) k.cl = cl;
  if (first.elc) k.k = "elc";
  if (first.tw) k.tw = first.tw;
  if (first.o35) k.o35 = 1;
  if (row.termsSlideCandidate) k.slide = 1;
  return k;
}

// ---------------------------------------------------------------- skater samples and attributes

interface Sample {
  id: string;
  group: "F" | "D";
  gp: number;
  toiPg: number;
  g60: number;
  a60: number;
  p60: number;
  s60: number;
  shp: number;
  hit60: number;
  blk60: number;
  tk60: number;
  gv60: number;
  pim60: number;
  pm60: number;
  ppgShare: number;
  fo: number;
  gs: number;
  value: number;
  edge: { spd: number; burst: number; shot: number; oz: number; dz: number } | null;
  wt: number;
  ht: number;
  age: number;
}
function edgeOf(id: string): Sample["edge"] {
  for (const s of [SID, SID - 10001]) {
    const path = join(RAW, "edge", `${id}_${s}.json`);
    if (!existsSync(path)) continue;
    try {
      const d = J<Any>(path);
      const spd = d?.skatingSpeed?.speedMax?.percentile;
      if (spd == null) continue;
      return { spd, burst: d.skatingSpeed?.burstsOver20?.percentile ?? spd, shot: d.topShotSpeed?.percentile ?? 0.5, oz: d.zoneTimeDetails?.offensiveZoneEvPercentile ?? 0.5, dz: d.zoneTimeDetails?.defensiveZonePercentile ?? 0.5 };
    } catch {
      /* no tracking summary for him */
    }
  }
  return null;
}
function buildSamples(): Map<string, Sample> {
  const raw = new Map<string, { w: Agg; gp: number; isD: boolean }>();
  for (const y of YEARS)
    for (const [id, a] of Object.entries(sk[y] as Record<string, Agg>)) {
      const cur = raw.get(id) ?? { w: zeroAgg(), gp: 0, isD: false };
      const w = W[y] as number;
      for (const k of ["gp", "toi", "g", "a", "sog", "hit", "blk", "gv", "tk", "pim", "ppg", "pm", "foN", "foW"] as const) cur.w[k] += a[k] * w;
      cur.gp += a.gp;
      const dGames = a.pos.D ?? 0;
      if (y === SEASON || !raw.has(id)) cur.isD = dGames > a.gp / 2;
      raw.set(id, cur);
    }
  // Group means for pulling small samples toward the average.
  const mean: Record<"F" | "D", Record<string, number>> = { F: {}, D: {} };
  for (const g of ["F", "D"] as const) {
    const tot = zeroAgg();
    for (const r of raw.values()) if (r.isD === (g === "D")) for (const k of ["toi", "g", "a", "sog", "hit", "blk", "gv", "tk", "pim", "pm", "gp"] as const) tot[k] += r.w[k];
    for (const k of ["g", "a", "sog", "hit", "blk", "gv", "tk", "pim", "pm"] as const) (mean[g] as Record<string, number>)[k] = (tot[k] / tot.toi) * 3600;
    (mean[g] as Record<string, number>).shp = tot.g / tot.sog;
    (mean[g] as Record<string, number>).toiPg = tot.toi / tot.gp / 60;
  }
  const out = new Map<string, Sample>();
  for (const [id, r] of raw) {
    if (r.gp < 12) continue;
    const g = r.isD ? "D" : "F";
    const m = mean[g] as Record<string, number>;
    const mins = r.w.toi / 60;
    const rate = (k: "g" | "a" | "sog" | "hit" | "blk" | "gv" | "tk" | "pim" | "pm", prior: number) => ((r.w[k] + ((m[k] as number) * prior) / 60) / (mins + prior)) * 60;
    const g60 = rate("g", 500);
    const a60 = rate("a", 500);
    const s60 = rate("sog", 250);
    const shp = (r.w.g + (m.shp as number) * 110) / (r.w.sog + 110);
    const pg = page(id);
    const toiPg = r.w.toi / r.w.gp / 60;
    const hit60 = rate("hit", 250);
    const blk60 = rate("blk", 250);
    const tk60 = rate("tk", 300);
    const gv60 = rate("gv", 300);
    const pim60 = rate("pim", 300);
    const pm60 = ((r.w.pm + 0) / (mins + 900)) * 60;
    // A game-score style value per game, with ice time as the coach's verdict.
    const perGame = (x60: number) => (x60 * toiPg) / 60;
    const gs = 0.75 * perGame(g60) + 0.7 * perGame(a60) + 0.075 * perGame(s60) + (g === "D" ? 0.06 : 0.04) * perGame(blk60) + 0.06 * perGame(tk60) - 0.045 * perGame(gv60) - 0.035 * perGame(pim60) + 0.012 * perGame(hit60) + 0.1 * perGame(pm60);
    const toiCredit = (g === "D" ? 0.05 : 0.024) * (toiPg - (m.toiPg as number));
    // Pull thin samples toward a replacement-level line.
    const repl = g === "D" ? 0.18 : 0.22;
    const wgp = r.w.gp;
    const value = ((gs + toiCredit) * wgp + repl * 30) / (wgp + 30);
    out.set(id, {
      id,
      group: g,
      gp: r.gp,
      toiPg,
      g60,
      a60,
      p60: g60 + a60,
      s60,
      shp,
      hit60,
      blk60,
      tk60,
      gv60,
      pim60,
      pm60,
      ppgShare: r.w.g > 0 ? r.w.ppg / r.w.g : 0,
      fo: r.w.foN > r.w.toi * 0.25 ? r.w.foW / r.w.foN : 0,
      gs,
      value,
      edge: edgeOf(id),
      wt: pg?.weightInPounds ?? 195,
      ht: pg?.heightInInches ?? 73,
      age: ageOf(isoNum(pg?.birthDate ?? "")),
    });
  }
  return out;
}
const samples = buildSamples();

/** Percentile of each player's score within a list (0 worst … 1 best). */
function percentiles<T>(list: T[], score: (x: T) => number): Map<T, number> {
  const sorted = [...list].sort((a, b) => score(a) - score(b));
  const out = new Map<T, number>();
  sorted.forEach((x, i) => out.set(x, sorted.length > 1 ? i / (sorted.length - 1) : 0.5));
  return out;
}
/** Standard score of a field within a list. */
function zscores<T>(list: T[], score: (x: T) => number): Map<T, number> {
  const vals = list.map(score);
  const mean = vals.reduce((s, x) => s + x, 0) / (vals.length || 1);
  const sd = Math.sqrt(vals.reduce((s, x) => s + (x - mean) ** 2, 0) / (vals.length || 1)) || 1;
  const out = new Map<T, number>();
  list.forEach((x, i) => out.set(x, ((vals[i] as number) - mean) / sd));
  return out;
}

/** Track record: his best three NHL seasons of the last eight, as points a game (lifts a rating, never lowers it). */
function trackPpg(id: string): number {
  const pg = page(id);
  const bySeason = new Map<number, { gp: number; p: number }>();
  for (const l of seasonLines(pg)) {
    if (l.lg !== "NHL" || l.season >= SEASON || l.season < SEASON - 8) continue;
    const cur = bySeason.get(l.season) ?? { gp: 0, p: 0 };
    cur.gp += l.gp;
    cur.p += l.g + l.a;
    bySeason.set(l.season, cur);
  }
  const good = [...bySeason.entries()].filter(([, v]) => v.gp >= 40).map(([s, v]) => (v.p / v.gp) * Math.pow(0.94, SEASON - 1 - s));
  if (good.length < 2) return 0;
  good.sort((a, b) => b - a);
  const top = good.slice(0, 3);
  return top.reduce((s, x) => s + x, 0) / top.length;
}

const skaterRating = new Map<string, { ovr: number; a: HAttrs; td: HTend }>();
for (const group of ["F", "D"] as const) {
  const list = [...samples.values()].filter((s) => s.group === group);
  const z = (f: (s: Sample) => number) => zscores(list, f);
  const zG = z((s) => s.g60);
  const zA = z((s) => s.a60);
  const zP = z((s) => s.p60);
  const zS = z((s) => s.s60);
  const zSh = z((s) => s.shp);
  const zHit = z((s) => s.hit60);
  const zBlk = z((s) => s.blk60);
  const zTk = z((s) => s.tk60);
  const zGv = z((s) => s.gv60);
  const zPim = z((s) => s.pim60);
  const zPm = z((s) => s.pm60);
  const zToi = z((s) => s.toiPg);
  const zWt = z((s) => s.wt);
  const zHt = z((s) => s.ht);
  const zAge = z((s) => -s.age);
  const e = (s: Sample, k: "spd" | "burst" | "shot" | "oz" | "dz", fallback: number) => (s.edge ? (s.edge[k] - 0.5) * 3.2 : fallback);
  const blend: Record<string, (s: Sample) => number> = {
    sht: (s) => 0.5 * (zG.get(s) as number) + 0.22 * (zSh.get(s) as number) + 0.16 * (zS.get(s) as number) + 0.12 * e(s, "shot", 0),
    pas: (s) => 0.8 * (zA.get(s) as number) + 0.2 * e(s, "oz", (zP.get(s) as number) * 0.5),
    skt: (s) => 0.45 * e(s, "spd", (zAge.get(s) as number) * 0.5) + 0.3 * e(s, "burst", (zTk.get(s) as number) * 0.4) + 0.15 * (zAge.get(s) as number) + 0.1 * (zP.get(s) as number),
    hnd: (s) => 0.5 * (zP.get(s) as number) + 0.2 * (zTk.get(s) as number) + 0.1 * (zSh.get(s) as number) + 0.2 * e(s, "oz", 0),
    ofs: (s) => 0.65 * (zP.get(s) as number) + 0.2 * e(s, "oz", 0) + 0.15 * (zS.get(s) as number),
    dfs: (s) => 0.38 * (zToi.get(s) as number) + (group === "D" ? 0.16 : 0.1) * (zBlk.get(s) as number) + 0.2 * (zTk.get(s) as number) + 0.18 * (zPm.get(s) as number) - 0.08 * (zGv.get(s) as number) + 0.1 * -e(s, "dz", 0),
    phy: (s) => 0.6 * (zHit.get(s) as number) + 0.25 * (zWt.get(s) as number) + 0.15 * (zHt.get(s) as number),
    dis: (s) => -(zPim.get(s) as number),
    end: (s) => zToi.get(s) as number,
  };
  const pct: Record<string, Map<Sample, number>> = {};
  for (const k of Object.keys(blend)) pct[k] = percentiles(list, blend[k] as (s: Sample) => number);
  const pS = percentiles(list, (s) => s.s60);
  const pH = percentiles(list, (s) => s.hit60);
  const pB = percentiles(list, (s) => s.blk60);
  const pPn = percentiles(list, (s) => s.pim60);
  // Value rank → overall, with the track-record floor.
  const tracks = list.map((s) => ({ s, t: trackPpg(s.id) }));
  const trackSorted = tracks.filter((x) => x.t > 0).sort((a, b) => b.t - a.t);
  const trackRank = new Map<Sample, number>();
  trackSorted.forEach((x, i) => trackRank.set(x.s, i + 1));
  const ranked = [...list].sort((a, b) => b.value - a.value);
  ranked.forEach((s, i) => {
    let ovr = rankToOvr(i + 1, group);
    const tr = trackRank.get(s);
    if (tr) {
      // The floor sits a little below what the track record alone would earn, and fades with age.
      const floor = rankToOvr(Math.round(tr * (group === "D" ? 1.9 : 1.35)) + 4, group) - (group === "D" ? 3 : 2) - Math.max(0, s.age - 32) * 1.2;
      if (floor > ovr) ovr = Math.round(floor);
    }
    const a: HAttrs = {};
    for (const k of Object.keys(blend)) a[k as keyof HAttrs] = pctToRating((pct[k] as Map<Sample, number>).get(s) as number);
    // Faceoffs: his win rate where he takes draws, a low number where he doesn't.
    a.fo = s.fo > 0.2 && group === "F" ? clamp(Math.round(70 + (s.fo - 0.5) * 275), 40, 95) : group === "F" ? 42 + Math.round((hashId(s.id) % 9)) : 35;
    const fitted = fitAttrs(group === "D" ? "D" : "C", a, ovr);
    skaterRating.set(s.id, { ovr, a: fitted, td: { s: Math.round((pS.get(s) as number) * 99), h: Math.round((pH.get(s) as number) * 99), b: Math.round((pB.get(s) as number) * 99), pn: Math.round((pPn.get(s) as number) * 99) } });
  });
}

// ---------------------------------------------------------------- goalies

const goalieRating = new Map<string, { ovr: number; a: HAttrs }>();
{
  interface GS {
    id: string;
    sv: number;
    ev: number;
    pk: number;
    q: number;
    starts: number;
    shots: number;
    age: number;
    value: number;
  }
  const tot = { sa: 0, sv: 0, evSa: 0, evSv: 0, ppSa: 0, ppSv: 0 };
  const agg = new Map<string, { sa: number; sv: number; evSa: number; evSv: number; ppSa: number; ppSv: number; gs: number; q: number; gp: number; starts: number }>();
  for (const y of YEARS)
    for (const [id, g] of Object.entries(gl[y] as Any) as [string, Any][]) {
      // Goalies swing more from month to month than skaters: this season counts for less, and the pull to average is harder.
      const w = y === SEASON ? Math.min(1.5, W[y] as number) : y === SEASON - 1 ? 1 : 0.7;
      const a = agg.get(id) ?? { sa: 0, sv: 0, evSa: 0, evSv: 0, ppSa: 0, ppSv: 0, gs: 0, q: 0, gp: 0, starts: 0 };
      for (const k of ["sa", "sv", "evSa", "evSv", "ppSa", "ppSv", "gs", "q"] as const) a[k] += g[k] * w;
      a.gp += g.gp;
      // Starts a season, with this season scaled up to a full one.
      a.starts = Math.max(a.starts, y === SEASON ? (g.gs * 84) / gamesSoFar : g.gs);
      agg.set(id, a);
      tot.sa += g.sa * w;
      tot.sv += g.sv * w;
      tot.evSa += g.evSa * w;
      tot.evSv += g.evSv * w;
      tot.ppSa += g.ppSa * w;
      tot.ppSv += g.ppSv * w;
    }
  const lg = tot.sv / tot.sa;
  const lgEv = tot.evSv / tot.evSa;
  const lgPk = tot.ppSv / tot.ppSa;
  const list: GS[] = [];
  for (const [id, a] of agg) {
    if (a.gp < 6) continue;
    const pg = page(id);
    const sv = (a.sv + lg * 1500) / (a.sa + 1500);
    // Career record counts for a third when he has one.
    const car = pg?.careerTotals?.regularSeason;
    const carSv = car?.shotsAgainst > 3000 ? (car.shotsAgainst * (car.savePctg ?? lg) + lg * 1500) / (car.shotsAgainst + 1500) : sv;
    const blended = 0.68 * sv + 0.32 * (carSv - (lg - 0.905) * 0); // careers were played in slightly different scoring eras; kept simple
    const starts = a.starts;
    list.push({ id, sv: blended, ev: (a.evSv + lgEv * 900) / (a.evSa + 900), pk: (a.ppSv + lgPk * 250) / (a.ppSa + 250), q: (a.q + 0.55 * 15) / (a.gs + 15), starts, shots: a.sa, age: ageOf(isoNum(pg?.birthDate ?? "")), value: blended + 0.0035 * Math.min(1, starts / 50) });
  }
  const pEv = percentiles(list, (g) => g.ev);
  const pPk = percentiles(list, (g) => g.pk);
  const pSv = percentiles(list, (g) => g.sv);
  const pQ = percentiles(list, (g) => g.q);
  const pSt = percentiles(list, (g) => g.starts);
  [...list]
    .sort((a, b) => b.value - a.value)
    .forEach((g, i) => {
      const ovr = rankToOvr(i + 1, "G");
      const a: HAttrs = { gpo: pctToRating(pEv.get(g) as number), gre: pctToRating(pPk.get(g) as number), grb: pctToRating(pSv.get(g) as number), gco: pctToRating(pQ.get(g) as number), gst: pctToRating(pSt.get(g) as number) };
      goalieRating.set(g.id, { ovr, a: fitAttrs("G", a, ovr) });
    });
}

// ---------------------------------------------------------------- players outside the NHL sample

/** Expected ceiling by draft slot. */
function slotCeiling(overall: number): number {
  const pts: [number, number][] = [[1, 93], [3, 90], [10, 86], [32, 81], [64, 77], [100, 74], [160, 71], [224, 69], [400, 66]];
  for (let i = 1; i < pts.length; i++) {
    const [x1, y1] = pts[i] as [number, number];
    const [x0, y0] = pts[i - 1] as [number, number];
    if (overall <= x1) return y0 + ((y1 - y0) * (overall - x0)) / (x1 - x0);
  }
  return 66;
}
/** A seeded number in [-1, 1) that is fixed for a player. */
const wobble = (id: string, salt: string) => ((hashId(`${id}:${salt}`) % 2000) / 1000) - 1;

function outsideRating(id: string, p: HPos, age: number, overall: number, st: HStatus): { ovr: number; a: HAttrs; td: HTend } {
  const pg = page(id);
  const lines = seasonLines(pg).filter((l) => l.season >= SEASON - 1 && l.gp >= 5);
  if (p === "G") {
    // Save percentage against his league's level, scaled by how strong the league is.
    let score = 0;
    let wsum = 0;
    for (const l of lines) {
      const sv = l.row.savePctg;
      if (!sv) continue;
      const f = leagueFactor(l.lg);
      const w = l.gp * (l.season === SEASON ? 1.6 : 1);
      score += w * ((sv - 0.905) * 260 + (f - 0.39) * 22);
      wsum += w;
    }
    const base = st === "ahl" ? 66 : 58;
    let ovr = base + (wsum ? (score / (wsum + 12)) : 0) + Math.min(4, Math.max(0, age - 21) * 0.8) + wobble(id, "g") * 1.5;
    ovr = Math.round(clamp(ovr, 45, 78));
    const a: HAttrs = { gre: ovr + Math.round(wobble(id, "re") * 3), gpo: ovr + Math.round(wobble(id, "po") * 3), grb: ovr - 1, gco: ovr - 2 + Math.round(wobble(id, "co") * 3), gst: 62 };
    return { ovr, a: fitAttrs("G", a, ovr), td: { s: 0, h: 0, b: 0, pn: 30 } };
  }
  let nhle = 0;
  let wsum = 0;
  let gShare = 0.4;
  let pimPg = 0.5;
  let best = 0;
  for (const l of lines) {
    const f = leagueFactor(l.lg);
    const w = l.gp * (l.season === SEASON ? 1.7 : 1);
    nhle += w * ((l.g + l.a) / l.gp) * f * 82;
    wsum += w;
    best = Math.max(best, f);
    if (l.g + l.a > 0) gShare = 0.5 * gShare + 0.5 * (l.g / (l.g + l.a));
    pimPg = 0.5 * pimPg + 0.5 * ((l.row.pim ?? 0) / l.gp);
  }
  // Pulled toward a modest line when there is little to go on.
  const prior = p === "D" ? 9 : 16;
  const est = (nhle + prior * 25) / (wsum + 25);
  const isD = p === "D";
  let ovr = (isD ? 55.5 : 52.5) + est * (isD ? 0.62 : 0.5);
  // A pro league is harder to stay in than to score in: small credit for holding a job at a high level.
  ovr += best >= 0.39 ? 1.5 : best >= 0.3 ? 0.5 : 0;
  // Teenagers are judged on what they are now; a first-round pedigree adds a little.
  ovr += overall <= 10 ? 2 : overall <= 32 ? 1 : 0;
  ovr += wobble(id, "o") * 1.2;
  ovr = Math.round(clamp(ovr, 42, st === "ahl" ? 76 : 80));
  const pgHt = pg?.heightInInches ?? 73;
  const pgWt = pg?.weightInPounds ?? 195;
  const phy = clamp(Math.round(58 + (pgWt - 195) * 0.35 + (pgHt - 73) * 1.2 + pimPg * 9), 40, 92);
  const tilt = Math.round((gShare - 0.4) * 40);
  const a: HAttrs = isD
    ? { dfs: ovr + 2, skt: ovr + Math.round(wobble(id, "sk") * 4), pas: ovr + Math.round((est - 14) * 0.25), ofs: ovr - 3 + Math.round((est - 14) * 0.3), hnd: ovr - 3, sht: ovr - 6 + tilt, phy, fo: 35, dis: clamp(Math.round(78 - pimPg * 14), 40, 95), end: 68 }
    : { sht: ovr + tilt, pas: ovr - tilt, skt: ovr + Math.round(wobble(id, "sk") * 4), hnd: ovr, ofs: ovr + 1, dfs: ovr - 4 + Math.round(wobble(id, "df") * 4), phy, fo: p === "C" ? 55 + Math.round(wobble(id, "fo") * 8) : 42, dis: clamp(Math.round(78 - pimPg * 14), 40, 95), end: 66 };
  const fitted = fitAttrs(p, a, ovr);
  return { ovr, a: fitted, td: tendFor(p, roleOf(p, fitted, ovr), fitted) };
}

/** The public view of a young player's ceiling: room to grow by age and draft slot, less as he nears his prime. */
function potentialOf(id: string, ovr: number, age: number, overall: number, p: HPos, established: boolean): number {
  const lateBloom = p === "G" ? 2 : p === "D" ? 1 : 0;
  const a = age - lateBloom;
  const room = a <= 18 ? 16 : a === 19 ? 14 : a === 20 ? 12 : a === 21 ? 9.5 : a === 22 ? 7 : a === 23 ? 5 : a === 24 ? 3 : a === 25 ? 1.5 : 0;
  const pedigree = overall <= 5 ? 1.25 : overall <= 32 ? 1.1 : overall <= 64 ? 1 : overall <= 128 ? 0.85 : 0.7;
  let pot = ovr + room * pedigree * (1 - Math.max(0, ovr - 76) / 38) + wobble(id, "pot") * 2.5;
  // A drafted teenager is still worth what his slot said, fading each year he doesn't arrive.
  if (!established && a <= 23) pot = Math.max(pot, slotCeiling(overall) - Math.max(0, a - 19) * 2.2 + wobble(id, "slot") * 2);
  return Math.round(clamp(pot, ovr, 99));
}

// ---------------------------------------------------------------- assemble players

const players: HPlayer[] = [];
const stats: Record<string, HStat> = {};
const career: Record<string, HStat> = {};
let appContracts = 0;
const seedInjury = (id: string, st: HStatus, seir: boolean | undefined) => {
  if (st !== "ir" && st !== "ltir") return undefined;
  const u = (hashId(`${id}:inj`) % 1000) / 1000;
  const body = hashId(`${id}:injt`) % 2 === 0 ? "Lower body" : "Upper body";
  if (seir) return { t: body, d: 999 };
  return { t: body, d: st === "ir" ? 7 + Math.round(u * 24) : 30 + Math.round(u * 75) };
};
function statLine(pg: Any, id: string, isGoalie: boolean): { cur: HStat; car: HStat; yrs: HYear[]; exp: number; pro: number; gpn: number } {
  const cur: HStat = {};
  const yrsMap = new Map<string, HYear>();
  const accrued = new Set<number>();
  const proSeasons = new Set<number>();
  for (const s of pg?.seasonTotals ?? []) {
    if (s.gameTypeId !== 2 || !isSeasonLeague(s.leagueAbbrev ?? "")) continue;
    const season = Math.floor(s.season / 10000) + 1;
    const lg = s.leagueAbbrev as string;
    if (lg === "NHL" && season === SEASON) {
      cur.gp = (cur.gp ?? 0) + (s.gamesPlayed ?? 0);
      if (isGoalie) {
        cur.gs = (cur.gs ?? 0) + (s.gamesStarted ?? 0);
        cur.w = (cur.w ?? 0) + (s.wins ?? 0);
        cur.l = (cur.l ?? 0) + (s.losses ?? 0);
        cur.otl = (cur.otl ?? 0) + (s.otLosses ?? 0);
        cur.sa = (cur.sa ?? 0) + (s.shotsAgainst ?? 0);
        cur.ga = (cur.ga ?? 0) + (s.goalsAgainst ?? 0);
        cur.so = (cur.so ?? 0) + (s.shutouts ?? 0);
        cur.toi = (cur.toi ?? 0) + mmss(s.timeOnIce ?? "0:00");
      } else {
        cur.g = (cur.g ?? 0) + (s.goals ?? 0);
        cur.a = (cur.a ?? 0) + (s.assists ?? 0);
        cur.pm = (cur.pm ?? 0) + (s.plusMinus ?? 0);
        cur.pim = (cur.pim ?? 0) + (s.pim ?? 0);
        cur.sog = (cur.sog ?? 0) + (s.shots ?? 0);
        cur.ppg = (cur.ppg ?? 0) + (s.powerPlayGoals ?? 0);
        cur.ppp = (cur.ppp ?? 0) + (s.powerPlayPoints ?? 0);
        cur.shg = (cur.shg ?? 0) + (s.shorthandedGoals ?? 0);
        cur.gwg = (cur.gwg ?? 0) + (s.gameWinningGoals ?? 0);
        cur.otg = (cur.otg ?? 0) + (s.otGoals ?? 0);
        cur.toi = (cur.toi ?? 0) + mmss(s.avgToi ?? "0:00") * (s.gamesPlayed ?? 0);
      }
    }
    if (season < SEASON) {
      if (lg === "NHL" && (s.gamesPlayed ?? 0) >= (isGoalie ? 20 : 40)) accrued.add(season);
      if (PRO_LEAGUES.has(lg) && (s.gamesPlayed ?? 0) >= 10) proSeasons.add(season);
    }
    if (season >= SEASON - 5) {
      const key = `${season}|${lg}|${s.teamName?.default ?? ""}`;
      const y = yrsMap.get(key) ?? [season, lg, (s.teamName?.default ?? "") as string, 0, 0, 0];
      y[3] += s.gamesPlayed ?? 0;
      if (isGoalie) {
        y[4] += s.wins ?? 0;
        y[5] = Math.round((s.savePctg ?? 0) * 1000);
      } else {
        y[4] += s.goals ?? 0;
        y[5] += s.assists ?? 0;
      }
      yrsMap.set(key, y);
    }
  }
  // Hits, blocks, takeaways and giveaways this season come from the box-score files (the player page doesn't carry them).
  const box = (sk[SEASON] as Record<string, Agg>)[id];
  if (box && !isGoalie) {
    cur.hit = box.hit;
    cur.blk = box.blk;
    cur.tk = box.tk;
    cur.gv = box.gv;
  }
  const c = pg?.careerTotals?.regularSeason ?? {};
  const car: HStat = {};
  const sub = (k: keyof HStat, total: number | undefined) => {
    const v = (total ?? 0) - (cur[k] ?? 0);
    if (v > 0) car[k] = v;
  };
  sub("gp", c.gamesPlayed);
  if (isGoalie) {
    sub("gs", c.gamesStarted);
    sub("w", c.wins);
    sub("l", c.losses);
    sub("otl", c.otLosses);
    sub("sa", c.shotsAgainst);
    sub("ga", c.goalsAgainst);
    sub("so", c.shutouts);
  } else {
    sub("g", c.goals);
    sub("a", c.assists);
    sub("pim", c.pim);
    sub("sog", c.shots);
    sub("ppg", c.powerPlayGoals);
    sub("ppp", c.powerPlayPoints);
    sub("gwg", c.gameWinningGoals);
    const pm = (c.plusMinus ?? 0) - (cur.pm ?? 0);
    if (pm) car.pm = pm;
  }
  const yrs = [...yrsMap.values()].filter((y) => y[3] > 0).sort((a, b) => a[0] - b[0]).slice(-6);
  return { cur, car, yrs, exp: accrued.size, pro: proSeasons.size, gpn: c.gamesPlayed ?? 0 };
}

for (const src of srcs.values()) {
  const pg = page(src.id);
  if (!pg) continue;
  const { p, p2 } = posOf(src, pg);
  const bd = isoNum(pg.birthDate ?? "") || bornNum(src.cw?.born ?? src.reserve?.born ?? "");
  const age = ageOf(bd);
  const dd = pg.draftDetails;
  const dr: [number, number, number] | undefined = dd?.year ? [dd.year, dd.round, dd.overallPick] : src.reserve?.draftYear ? [src.reserve.draftYear, src.reserve.round, src.reserve.overall] : undefined;
  const overall = dr ? dr[2] : 300;
  const isGoalie = p === "G";
  const lines = statLine(pg, src.id, isGoalie);
  const rated = isGoalie ? goalieRating.get(src.id) : skaterRating.get(src.id);
  let ovr: number;
  let a: HAttrs;
  let td: HTend;
  if (rated) {
    ovr = rated.ovr;
    a = isGoalie ? rated.a : fitAttrs(p, rated.a, rated.ovr);
    td = isGoalie ? { s: 0, h: 0, b: 0, pn: 30 } : (rated as { td: HTend }).td;
  } else {
    const o = outsideRating(src.id, p, age, overall, src.st);
    ovr = o.ovr;
    a = o.a;
    td = o.td;
  }
  ovr = overallOf(p, a);
  const pot = potentialOf(src.id, ovr, age, overall, p, !!rated && lines.gpn >= 82);
  const team = teams[src.team] as HTeam;
  const k = contractOf(src, team.n);
  const row: HPlayer = {
    id: src.id,
    n: `${pg.firstName?.default ?? ""} ${pg.lastName?.default ?? ""}`.trim(),
    p,
    sh: pg.shootsCatches === "R" ? "R" : "L",
    t: src.team,
    st: src.st,
    j: pg.sweaterNumber != null ? String(pg.sweaterNumber) : src.cw?.sweaterNumber != null ? String(src.cw.sweaterNumber) : "",
    bd,
    age,
    ht: pg.heightInInches ?? 73,
    wt: pg.weightInPounds ?? 195,
    nat: pg.birthCountry ?? "",
    exp: lines.exp,
    pro: lines.pro,
    gpn: lines.gpn,
    ovr,
    pot,
    a,
    td,
    role: roleOf(p, a, ovr),
    h: pg.headshot ?? "",
    real: 1,
  };
  if (p2) row.p2 = p2;
  if (dr) row.dr = dr;
  if (lines.yrs.length) row.yrs = lines.yrs;
  const inj = seedInjury(src.id, src.st, src.seir);
  if (inj) row.inj = inj;
  if (k) row.k = k;
  else if (src.st === "nhl" || src.st === "ir" || src.st === "ltir" || src.st === "ahl") {
    // On a roster with no contract we could read: an app-made one-year deal sized by his rating.
    const cap = Math.round(clamp(850 + Math.max(0, ovr - 70) ** 2 * 28, 850, 9000) / 25) * 25;
    row.k = { s: SEASON, cap: [cap], sal: [cap], ex: age >= 27 || lines.exp >= 7 ? "U" : "R" };
    appContracts++;
  }
  // Waiver exemption: the contract page's own count where it has one, the rule table otherwise.
  const wd = src.cw?.waiversDetail;
  if (wd && src.cw?.termsWaiversExempt) {
    row.wy = SEASON + Math.max(0, (wd.exemptionYears ?? 1) - (wd.professionalSeasons ?? 0) - 1);
    row.wg = wd.exemptionGames ?? 160;
  } else if (!src.cw && row.k?.k === "elc") {
    const [yrsEx, gms] = waiverExemption(Math.max(18, age - lines.pro), isGoalie);
    row.wy = SEASON + Math.max(0, yrsEx - lines.pro - 1);
    row.wg = gms;
  }
  if (src.st === "out") {
    // Where he is playing now: the newest season line that isn't the NHL.
    const now = seasonLines(pg).filter((l) => l.season === SEASON && l.lg !== "NHL").sort((x, y) => y.gp - x.gp)[0] ?? seasonLines(pg).filter((l) => l.lg !== "NHL").sort((x, y) => y.season - x.season)[0];
    if (now) {
      row.lg = now.lg;
      row.club = now.team;
    }
    if (!k) {
      const by = String(src.reserve?.mustSignBy ?? "");
      const m = /(\d{4})/.exec(by);
      row.rt = m ? Number(m[1]) : 9999;
    }
  }
  if (Object.keys(lines.cur).length && (lines.cur.gp ?? 0) > 0) stats[src.id] = lines.cur;
  if (Object.keys(lines.car).length) career[src.id] = lines.car;
  players.push(row);
}

// ---------------------------------------------------------------- picks, dead money, coaches

const picks: HPick[] = [];
const seenPick = new Set<string>();
for (const t of teams) {
  for (const pk of cw[t.ab].draftPicks ?? []) {
    const y = Number(pk.year);
    if (!(y >= SEASON && y <= SEASON + 2)) continue;
    const o = TI_NAME[pk.team as string];
    if (o == null) continue;
    const own = o === TI[t.ab];
    if (own && pk.isTradedAway) continue;
    const key = `${y}:${pk.round}:${o}`;
    if (seenPick.has(key)) continue;
    seenPick.add(key);
    picks.push({ y, r: pk.round, o, t: TI[t.ab] as number });
  }
}
// Any pick nobody's page claims stays with its original team.
for (let y = SEASON; y <= SEASON + 2; y++) for (let r = 1; r <= 7; r++) for (let o = 0; o < teams.length; o++) if (!seenPick.has(`${y}:${r}:${o}`)) picks.push({ y, r, o, t: o });
picks.sort((a, b) => a.y - b.y || a.r - b.r || a.o - b.o);

const dead: { t: number; n: string; amt: number[] }[] = [];
for (const t of teams) {
  for (const [group, rows] of Object.entries((cw[t.ab].data?.["dead cap"] ?? {}) as Record<string, Any[]>)) {
    if (group === "buried penalty" || group === "LTIR overage") continue; // worked out live in the app
    for (const row of rows ?? []) {
      const amt: number[] = [];
      const by = new Map<number, number>();
      for (const c of row.contracts ?? [])
        for (const d of c.details ?? []) {
          const m = /^(\d{4})-/.exec(String(d.season ?? ""));
          if (!m) continue;
          const season = Number(m[1]) + 1;
          let v = 0;
          if (d.buyout) v = d.buyout.teamName === t.n ? K(d.buyout.capHit) : 0;
          else if (d.retention?.[t.n]) v = K(d.retention[t.n].capHit);
          else if (!d.retention) v = K(d.capHit);
          if (v > 0 && season >= SEASON) by.set(season, Math.max(by.get(season) ?? 0, v));
        }
      for (let s = SEASON; by.has(s); s++) amt.push(by.get(s) as number);
      if (amt.length) {
        const [last, first] = String(row.name ?? "").split(", ");
        dead.push({ t: TI[t.ab] as number, n: `${first ?? ""} ${last ?? ""}`.trim() + (group.startsWith("buyout") ? " (buyout)" : group.startsWith("retained") ? " (kept salary)" : ""), amt });
      }
    }
  }
}

// Coaches: the real head coach, with a system and grades read off his team's real numbers.
const coaches: HCoach[] = teams.map((t, ti) => {
  const tb: Record<string, { gf: number; ga: number; sf: number; sa: number; hit: number; ppg: number; n: number }> = {};
  for (const y of [SEASON - 1, SEASON]) {
    const rows = csv(join(RAW, `teambox_${y}.csv`)).filter((r) => isRegular(r.game_id as string));
    for (const r of rows) {
      const a = (tb[r.team_abbrev as string] ??= { gf: 0, ga: 0, sf: 0, sa: 0, hit: 0, ppg: 0, n: 0 });
      const w = y === SEASON ? 2 : 1;
      a.gf += w * (+(r.goals as string) || 0);
      a.ga += w * (+(r.goals_against as string) || 0);
      a.sf += w * (+(r.shots_on_goal as string) || 0);
      a.sa += w * ((+(r.saves as string) || 0) + (+(r.goals_against as string) || 0));
      a.hit += w * (+(r.hits as string) || 0);
      a.ppg += w * (+(r.power_play_goals as string) || 0);
      a.n += w;
    }
  }
  const all = Object.entries(tb).map(([ab, a]) => ({ ab, gf: a.gf / a.n, ga: a.ga / a.n, sf: a.sf / a.n, sa: a.sa / a.n, hit: a.hit / a.n, ppg: a.ppg / a.n }));
  const me = all.find((x) => x.ab === t.ab);
  const rankOf = (f: (x: (typeof all)[number]) => number, best: "hi" | "lo") => {
    if (!me) return 0.5;
    const sorted = [...all].sort((x, y) => (best === "hi" ? f(x) - f(y) : f(y) - f(x)));
    return sorted.findIndex((x) => x.ab === t.ab) / Math.max(1, sorted.length - 1);
  };
  const off = rankOf((x) => x.gf, "hi");
  const def = rankOf((x) => x.ga, "lo");
  const st = rankOf((x) => x.ppg, "hi");
  const hits = rankOf((x) => x.hit, "hi");
  const shotsFor = rankOf((x) => x.sf, "hi");
  const shotsAg = rankOf((x) => x.sa, "lo");
  const sys: HCoach["sys"] = hits >= 0.75 ? "heavy" : shotsAg >= 0.7 && shotsFor < 0.6 ? "structure" : shotsFor >= 0.6 ? "forecheck" : "speed";
  // How much he leans on veterans: the ice-time-weighted age of the skaters he plays.
  let ageSum = 0;
  let toiSum = 0;
  for (const p of players) {
    if (p.t !== ti || p.p === "G") continue;
    const toi = stats[p.id]?.toi ?? 0;
    ageSum += p.age * toi;
    toiSum += toi;
  }
  const meanAge = toiSum ? ageSum / toiSum : 28;
  const name = String(cw[t.ab].teamMetadata?.coach ?? "");
  const grade = (pct: number) => Math.round(58 + pct * 30);
  return { n: name, sys, vet: clamp(Math.round(50 + (meanAge - 28) * 14), 5, 95), off: grade(off), def: grade(def), st: grade(st), dev: 62 + (hashId(name) % 22), y: SEASON, real: 1 } satisfies HCoach;
});

// ---------------------------------------------------------------- the 2027 class and name pools

const prospects: RawProspect[] = [];
const prospectFile = join(import.meta.dir, "nhl-prospects-2027.txt");
if (existsSync(prospectFile))
  for (const line of readFileSync(prospectFile, "utf8").split("\n")) {
    if (!line || line.startsWith("#")) continue;
    const [rk, n, pos, club, lg] = line.split("|");
    const p: HPos = pos?.includes("D") ? "D" : pos === "G" ? "G" : pos?.startsWith("C") ? "C" : pos?.startsWith("RW") ? "R" : "L";
    prospects.push({ rk: Number(rk), n: n as string, p, club: club ?? "", lg: lg ?? "" });
  }
const names: Record<string, { f: string[]; l: string[] }> = {};
const clubs: Record<string, string[]> = {};
for (const pl of players) {
  const nat = ["CAN", "USA", "SWE", "FIN", "RUS", "CZE", "SVK", "DEU", "CHE"].includes(pl.nat) ? pl.nat : "OTH";
  const pool = (names[nat] ??= { f: [], l: [] });
  const parts = pl.n.split(" ");
  const first = parts[0] as string;
  const last = parts.slice(1).join(" ");
  if (first && !pool.f.includes(first)) pool.f.push(first);
  if (last && !pool.l.includes(last)) pool.l.push(last);
  for (const y of pl.yrs ?? []) {
    const lg = y[1];
    if (["OHL", "WHL", "QMJHL", "USHL", "NCAA", "SHL", "Liiga", "KHL", "MHL", "U20 Nationell", "U20 SM-sarja", "Czechia", "NL"].includes(lg) && y[2]) {
      const list = (clubs[lg] ??= []);
      if (!list.includes(y[2]) && list.length < 40) list.push(y[2]);
    }
  }
}

// ---------------------------------------------------------------- write

const pack: HPack = {
  v: NHL_PACK_VERSION,
  built: TODAY,
  season: SEASON,
  start: START,
  day: day === 9999 ? lastDay + 1 : day,
  end: lastDay,
  deadline: dayOf("2027-03-01"),
  allStar: [dayOf("2027-02-05"), dayOf("2027-02-06")],
  credit: "Rosters, schedule and results: NHL public feed. Stats: SportsDataverse. Contracts: CapWages.",
  letters: J<HPack["letters"]>(join(import.meta.dir, "nhl-letters.json")) ?? {},
  teams,
  players,
  schedule,
  stats,
  career,
  picks,
  dead,
  coaches,
  targets,
  prospects,
  names,
  clubs,
  report: { noId, appContracts, players: players.length },
};
/** Some feeds store "Djurgårdens" as UTF-8 bytes read as Windows-1252. Turn those back. */
const CP: Record<number, number> = {};
[0x20ac, 0, 0x201a, 0x192, 0x201e, 0x2026, 0x2020, 0x2021, 0x2c6, 0x2030, 0x160, 0x2039, 0x152, 0, 0x17d, 0, 0, 0x2018, 0x2019, 0x201c, 0x201d, 0x2022, 0x2013, 0x2014, 0x2dc, 0x2122, 0x161, 0x203a, 0x153, 0, 0x17e, 0x178].forEach((c, i) => c && (CP[c] = 0x80 + i));
function mend(s: string): string {
  if (!/[\u00c2-\u00c5][^\x00-\x7f]/.test(s)) return s;
  const bytes = [...s].map((c) => CP[c.codePointAt(0) as number] ?? (c.codePointAt(0) as number));
  if (bytes.some((b) => b > 255)) return s;
  const out = Buffer.from(bytes).toString("utf8");
  return out.includes("\ufffd") ? s : out;
}
writeFileSync(OUT, JSON.stringify(pack, (_k, v: unknown) => (typeof v === "string" ? mend(v) : v)));

// A short report for whoever ran the build.
const by = (st: HStatus) => players.filter((p) => p.st === st).length;
console.log(`pack v${pack.v}: ${teams.length} teams, ${players.length} players (nhl ${by("nhl")}, ir ${by("ir") + by("ltir")}, ahl ${by("ahl")}, elsewhere ${by("out")}), ${schedule.length} games (${played} played), day ${pack.day}, ${picks.length} picks`);
console.log(`no league id: ${noId}; app-made contracts: ${appContracts}; current-season weight ${CUR_W.toFixed(2)} (${gamesSoFar} games so far)`);
console.log("targets", Object.fromEntries(Object.entries(targets).map(([k, v]) => [k, Math.round((v as number) * 1000) / 1000])));
const top = (pos: (p: HPlayer) => boolean, n: number) =>
  players
    .filter((p) => pos(p) && (p.st === "nhl" || p.st === "ir" || p.st === "ltir"))
    .sort((a, b) => b.ovr - a.ovr)
    .slice(0, n)
    .map((p) => `${p.n} ${p.ovr}`)
    .join(", ");
console.log("F:", top((p) => isF(p.p), 25));
console.log("D:", top((p) => p.p === "D", 15));
console.log("G:", top((p) => p.p === "G", 15));
void groupOf;
