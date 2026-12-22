/**
 * Rebuild MLB — builds the starting-league pack from the raw files mlb-fetch.sh downloaded.
 *   bun scripts/rebuild-data/mlb-build.ts /tmp/mlb-raw [public/rebuild-data/mlb.v1.json]
 *
 * Every rating comes out of the formula below from real stats; nothing is set by hand. Players are matched
 * by MLB's own player id everywhere (stats feed, Savant, RosterResource). To change a rating, change the
 * formula and rebuild.
 *
 * How a rating is made:
 *   1. Each stat line (2024-26, majors and four minor levels) is turned into the rates a player controls.
 *   2. Minor-league rates are translated to big-league terms with level steps MEASURED here from players
 *      who played at two neighbouring levels close together (shrunk for the selection of who gets promoted).
 *   3. Seasons are weighted newest first and pulled toward the average for the levels he played at, harder
 *      for small samples.
 *   4. The result is placed on the 20-99 scale in ratings.ts (60 = average big-league regular).
 */
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { ageIn, expit, logit, ovrOf, staFromCap, toRating, velFromMph, warOf } from "../../src/lib/rebuild/mlb/ratings";
import type { BatLine, COption, HitAttrs, Level, MCoach, MContract, MEnv, MPlayer, MPos, MTeam, PackGame, PitAttrs, PitLine } from "../../src/lib/rebuild/mlb/types";

const RAW = process.argv[2] ?? "/tmp/mlb-raw";
const OUT = process.argv[3] ?? "public/rebuild-data/mlb.v1.json";
const S = 2026;
const NEXT = S + 1;
const YEARS = [S - 2, S - 1, S];
const J = (f: string) => JSON.parse(readFileSync(join(RAW, f), "utf8"));
const has = (f: string) => existsSync(join(RAW, f));
const num = (x: unknown) => (x == null || x === "" ? 0 : Number(x) || 0);
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));

function csv(f: string): Record<string, string>[] {
  if (!has(f)) return [];
  const text = readFileSync(join(RAW, f), "utf8").replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let cur = "";
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i] as string;
    if (q) {
      if (ch === '"' && text[i + 1] === '"') (cur += '"'), i++;
      else if (ch === '"') q = false;
      else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === ",") (row.push(cur), (cur = ""));
    else if (ch === "\n") (row.push(cur), rows.push(row), (row = []), (cur = ""));
    else if (ch !== "\r") cur += ch;
  }
  if (cur || row.length) (row.push(cur), rows.push(row));
  const head = rows.shift() ?? [];
  return rows.filter((r) => r.length > 1).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""])));
}

// ---------------------------------------------------------------- teams

/** ESPN's team number for each MLB team id (colors come from ESPN's feed). A table of ids, never names. */
const ESPN_ID: Record<number, number> = { 110: 1, 111: 2, 108: 3, 145: 4, 114: 5, 116: 6, 118: 7, 158: 8, 142: 9, 147: 10, 133: 11, 136: 12, 140: 13, 141: 14, 144: 15, 112: 16, 113: 17, 117: 18, 119: 19, 120: 20, 121: 21, 143: 22, 134: 23, 138: 24, 135: 25, 137: 26, 115: 27, 146: 28, 109: 29, 139: 30 };
const DIV: Record<number, [0 | 1, 0 | 1 | 2]> = { 201: [0, 0], 202: [0, 1], 200: [0, 2], 204: [1, 0], 205: [1, 1], 203: [1, 2] };

const rawTeams: any[] = J("teams.json").teams.sort((a: any, b: any) => a.abbreviation.localeCompare(b.abbreviation));
const tIdx = new Map<number, number>(rawTeams.map((t, i) => [t.id, i]));
const espnTeams = new Map<number, any>();
for (const lg of J("espn-teams.json").sports[0].leagues) for (const t of lg.teams) espnTeams.set(Number(t.team.id), t.team);
const minorTeams: any[] = J("minor-teams.json").teams;
const orgOf = new Map<number, { org: number; sport: number }>();
for (const t of minorTeams) if (t.parentOrgId) orgOf.set(t.id, { org: t.parentOrgId, sport: t.sport.id });
const SPORT_LV: Record<number, Level> = { 1: 0, 11: 1, 12: 2, 13: 3, 14: 4, 16: 5 };

// ---------------------------------------------------------------- stat rows

interface HRow { y: number; lv: number; g: number; pa: number; ab: number; h: number; d: number; t: number; hr: number; r: number; rbi: number; bb: number; ibb: number; k: number; hbp: number; sf: number; sb: number; cs: number; gdp: number; go: number; ao: number; tm: string }
interface PRow { y: number; lv: number; g: number; gs: number; outs: number; bf: number; h: number; r: number; er: number; hr: number; bb: number; ibb: number; k: number; hbp: number; go: number; ao: number; np: number; w: number; l: number; sv: number; hld: number; cg: number; tm: string }
const hitRows = new Map<number, HRow[]>();
const pitRows = new Map<number, PRow[]>();
const push = <T,>(m: Map<number, T[]>, k: number, v: T) => (m.get(k) ?? m.set(k, []).get(k)!).push(v);
const teamAb = new Map<number, string>(rawTeams.map((t) => [t.id, t.abbreviation]));
for (const y of YEARS)
  for (const sp of [1, 11, 12, 13, 14]) {
    const lv = SPORT_LV[sp] as number;
    if (has(`hitting_${sp}_${y}.json`))
      for (const s of J(`hitting_${sp}_${y}.json`).stats[0].splits) {
        const a = s.stat;
        push(hitRows, s.player.id, { y, lv, g: num(a.gamesPlayed), pa: num(a.plateAppearances), ab: num(a.atBats), h: num(a.hits), d: num(a.doubles), t: num(a.triples), hr: num(a.homeRuns), r: num(a.runs), rbi: num(a.rbi), bb: num(a.baseOnBalls), ibb: num(a.intentionalWalks), k: num(a.strikeOuts), hbp: num(a.hitByPitch), sf: num(a.sacFlies), sb: num(a.stolenBases), cs: num(a.caughtStealing), gdp: num(a.groundIntoDoublePlay), go: num(a.groundOuts), ao: num(a.airOuts), tm: s.numTeams > 1 ? `${s.numTeams} teams` : (teamAb.get(s.team?.id) ?? "") });
      }
    if (has(`pitching_${sp}_${y}.json`))
      for (const s of J(`pitching_${sp}_${y}.json`).stats[0].splits) {
        const a = s.stat;
        push(pitRows, s.player.id, { y, lv, g: num(a.gamesPlayed), gs: num(a.gamesStarted), outs: num(a.outs), bf: num(a.battersFaced), h: num(a.hits), r: num(a.runs), er: num(a.earnedRuns), hr: num(a.homeRuns), bb: num(a.baseOnBalls), ibb: num(a.intentionalWalks), k: num(a.strikeOuts), hbp: num(a.hitBatsmen), go: num(a.groundOuts), ao: num(a.airOuts), np: num(a.numberOfPitches), w: num(a.wins), l: num(a.losses), sv: num(a.saves), hld: num(a.holds), cg: num(a.completeGames), tm: s.numTeams > 1 ? `${s.numTeams} teams` : (teamAb.get(s.team?.id) ?? "") });
      }
  }

// ---------------------------------------------------------------- the league's real levels (env)

const sumH = (f: (r: HRow) => number, y: number, lv: number) => { let t = 0; for (const rows of hitRows.values()) for (const r of rows) if (r.y === y && r.lv === lv) t += f(r); return t; };
const sumP = (f: (r: PRow) => number, y: number, lv: number) => { let t = 0; for (const rows of pitRows.values()) for (const r of rows) if (r.y === y && r.lv === lv) t += f(r); return t; };
type HStat = "k" | "bb" | "hrc" | "babip" | "xbh";
const H_STATS: HStat[] = ["k", "bb", "hrc", "babip", "xbh"];
const hNum: Record<HStat, (r: HRow) => number> = { k: (r) => r.k, bb: (r) => r.bb - r.ibb, hrc: (r) => r.hr, babip: (r) => r.h - r.hr, xbh: (r) => r.d + r.t };
const hDen: Record<HStat, (r: HRow) => number> = { k: (r) => r.pa, bb: (r) => r.pa, hrc: (r) => r.pa - r.k - r.bb - r.hbp, babip: (r) => r.ab - r.k - r.hr + r.sf, xbh: (r) => r.h - r.hr };
const H_LOGIT: Record<HStat, boolean> = { k: true, bb: true, hrc: true, babip: false, xbh: false };
type PStat = "k" | "bb" | "hrc" | "gb";
const P_STATS: PStat[] = ["k", "bb", "hrc", "gb"];
const pNum: Record<PStat, (r: PRow) => number> = { k: (r) => r.k, bb: (r) => r.bb - r.ibb, hrc: (r) => r.hr, gb: (r) => r.go };
const pDen: Record<PStat, (r: PRow) => number> = { k: (r) => r.bf, bb: (r) => r.bf, hrc: (r) => r.bf - r.k - r.bb - r.hbp, gb: (r) => r.go + r.ao };
const P_LOGIT: Record<PStat, boolean> = { k: true, bb: true, hrc: true, gb: false };

// Level averages by stat (two newest seasons pooled).
const lvMeanH: Record<HStat, number[]> = { k: [], bb: [], hrc: [], babip: [], xbh: [] };
const lvMeanP: Record<PStat, number[]> = { k: [], bb: [], hrc: [], gb: [] };
for (let lv = 0; lv <= 4; lv++) {
  for (const s of H_STATS) lvMeanH[s][lv] = (sumH(hNum[s], S, lv) + sumH(hNum[s], S - 1, lv)) / (sumH(hDen[s], S, lv) + sumH(hDen[s], S - 1, lv));
  for (const s of P_STATS) lvMeanP[s][lv] = (sumP(pNum[s], S, lv) + sumP(pNum[s], S - 1, lv)) / (sumP(pDen[s], S, lv) + sumP(pDen[s], S - 1, lv));
}
const mlb = (f: (r: HRow) => number) => sumH(f, S, 0);
const PAs = mlb((r) => r.pa);
const games = J(`schedule_${S}.json`).dates.reduce((n: number, d: any) => n + d.games.filter((g: any) => g.status?.codedGameState === "F").length, 0);
const env: MEnv = {
  k: lvMeanH.k[0] as number,
  bb: lvMeanH.bb[0] as number,
  hbp: mlb((r) => r.hbp) / PAs,
  hrc: lvMeanH.hrc[0] as number,
  babip: lvMeanH.babip[0] as number,
  xbh: lvMeanH.xbh[0] as number,
  tri: mlb((r) => r.t) / mlb((r) => r.d + r.t),
  gb: lvMeanP.gb[0] as number,
  sba: mlb((r) => r.sb + r.cs) / mlb((r) => r.h - r.d - r.t - r.hr + r.bb + r.hbp),
  sbp: mlb((r) => r.sb) / mlb((r) => r.sb + r.cs),
  sd: { k: 0, bb: 0, hrc: 0, babip: 0, xbh: 0, pk: 0, pbb: 0, phrc: 0, pgb: 0 },
  rpg: mlb((r) => r.r) / (games * 2),
};

// ---------------------------------------------------------------- level steps, measured

/**
 * A step measured on players who were promoted is too kind: they were promoted because they were hot,
 * and they kept maturing. DIFFICULTY scales each measured step so that an average player at each level
 * lands where average players from that level really land in the majors (checked in the report below:
 * an average Triple-A regular should rate a little under a replacement big leaguer, lower levels well under).
 */
const SELECTION_SHRINK = 1;
const DIFFICULTY = 1.25;
function stepsFor<R extends { y: number; lv: number }>(rows: Map<number, R[]>, numF: (r: R) => number, denF: (r: R) => number, useLogit: boolean, minDen: number, scale: number): number[] {
  const step: number[] = [0];
  for (let lv = 1; lv <= 4; lv++) {
    let hiN = 0, hiD = 0, loN = 0, loD = 0;
    for (const list of rows.values())
      for (const lo of list) {
        if (lo.lv !== lv || denF(lo) < minDen) continue;
        for (const hi of list) {
          if (hi.lv !== lv - 1 || denF(hi) < minDen || (hi.y !== lo.y && hi.y !== lo.y + 1)) continue;
          const w = Math.min(denF(lo), denF(hi));
          hiN += (numF(hi) / denF(hi)) * w; hiD += w;
          loN += (numF(lo) / denF(lo)) * w; loD += w;
        }
      }
    const hi = hiN / hiD, lo = loN / loD;
    step[lv] = (useLogit ? logit(hi) - logit(lo) : hi - lo) * SELECTION_SHRINK;
  }
  // Cumulative: a rate at level L moves by the sum of the steps from L up to the majors.
  const cum = [0];
  for (let lv = 1; lv <= 4; lv++) cum[lv] = (cum[lv - 1] as number) + (step[lv] as number);
  cum[5] = (cum[4] as number) + (step[4] as number);
  return cum.map((x) => x * scale);
}
const cumH = Object.fromEntries(H_STATS.map((s) => [s, stepsFor(hitRows, hNum[s], hDen[s], H_LOGIT[s], s === "xbh" ? 25 : s === "babip" ? 70 : 100, DIFFICULTY)])) as Record<HStat, number[]>;
// Home runs are never easier to hit in the majors than a level below: low-minors parks hide power, so the
// measured step can point the wrong way. Each level costs at least a tenth of a logit.
for (let lv = 1; lv <= 5; lv++) cumH.hrc[lv] = Math.min(cumH.hrc[lv] as number, (cumH.hrc[lv - 1] as number) - 0.1);
const cumP = Object.fromEntries(P_STATS.map((s) => [s, stepsFor(pitRows, pNum[s], pDen[s], P_LOGIT[s], s === "gb" ? 60 : 100, s === "hrc" ? 0.8 : s === "gb" ? 1 : DIFFICULTY)])) as Record<PStat, number[]>;
const translate = (rate: number, shift: number, useLogit: boolean) => (useLogit ? expit(logit(clamp(rate, 0.002, 0.95)) + shift) : rate + shift);

// ---------------------------------------------------------------- true-talent estimates

const YW: Record<number, number> = { [S]: 1, [S - 1]: 0.7, [S - 2]: 0.45 };
const LW = [1, 0.85, 0.7, 0.55, 0.45];
/** How much real playing time it takes before a stat is believed over the average (same units as its denominator). */
const H_PRIOR: Record<HStat, number> = { k: 80, bb: 150, hrc: 180, babip: 550, xbh: 110 };
const P_PRIOR: Record<PStat, number> = { k: 150, bb: 300, hrc: 650, gb: 150 };
/** Small-sample big leaguers are mostly fringe players, so their average is a little below the league's. */
const FRINGE = 0.3;

interface Est { v: number; n: number }
function estimate<R extends { y: number; lv: number }>(rows: R[], numF: (r: R) => number, denF: (r: R) => number, useLogit: boolean, cum: number[], lvMean: number[], prior: number, worse: 1 | -1, sdGuess: number, fallbackLv: number): Est {
  let wsum = 0, vsum = 0, psum = 0;
  for (const r of rows) {
    const den = denF(r);
    if (den <= 0) continue;
    const w = den * (YW[r.y] ?? 0) * (LW[r.lv] ?? 0.4);
    const lm = lvMean[r.lv] as number;
    const raw = (numF(r) + lm * 6) / (den + 6);
    vsum += translate(raw, cum[r.lv] as number, useLogit) * w;
    // The average this line is pulled toward: his level's average in big-league terms.
    const base = translate(lm, cum[r.lv] as number, useLogit);
    psum += (r.lv === 0 ? (useLogit ? expit(logit(base) + worse * FRINGE * sdGuess) : base + worse * FRINGE * sdGuess) : base) * w;
    wsum += w;
  }
  if (wsum <= 0) {
    const lv = Math.min(4, fallbackLv);
    const base = translate(lvMean[lv] as number, cum[fallbackLv] as number, useLogit);
    return { v: base, n: 0 };
  }
  const pm = psum / wsum;
  return { v: (vsum + prior * pm) / (wsum + prior), n: wsum };
}

// ---------------------------------------------------------------- people

interface Bio { id: number; n: string; bd: number; b: "L" | "R" | "S"; th: "L" | "R"; ht: number; wt: number; pos: string; j: string; debut?: string; team?: number; country?: string }
const bios = new Map<number, Bio>();
function addBio(p: any, j?: string) {
  if (!p?.id || bios.has(p.id)) { if (p?.id && j) (bios.get(p.id) as Bio).j ||= j; return; }
  const m = /(\d+)'\s*(\d+)/.exec(p.height ?? "");
  bios.set(p.id, { id: p.id, n: p.fullName ?? p.nameFirstLast ?? "", bd: p.birthDate ? Number(String(p.birthDate).replace(/-/g, "")) : 20000101, b: (p.batSide?.code ?? "R") as Bio["b"], th: (p.pitchHand?.code === "L" ? "L" : "R") as Bio["th"], ht: m ? Number(m[1]) * 12 + Number(m[2]) : 73, wt: num(p.weight) || 200, pos: p.primaryPosition?.abbreviation ?? "", j: j ?? p.primaryNumber ?? "", debut: p.mlbDebutDate, team: p.currentTeam?.id, country: p.birthCountry });
}
const on40 = new Map<number, number>();
for (const f of readdirSync(join(RAW, "roster40"))) {
  const tid = Number(f.replace(".json", ""));
  for (const r of J(`roster40/${f}`).roster) { addBio(r.person, r.jerseyNumber); on40.set(r.person.id, tid); }
}
const mlbPlayed = new Set<number>();
for (const sp of [1, 11, 12, 13, 14, 16]) for (const p of J(`players_${sp}.json`).people) { addBio(p); if (sp === 1) mlbPlayed.add(p.id); }

// RosterResource: organization, level, options left, service time, Rule 5 year.
interface RR { org: number; type: string; pos: string; opt: string; sv: string; r40: boolean; lvl: string; acquired: string; school: string; country: string; role: string; inj: string }
const rr = new Map<number, RR>();
const fgTeam = new Map<number, number>();
for (const f of readdirSync(join(RAW, "rr"))) {
  const rows: any[] = J(`rr/${f}`);
  // Which MLB club this file is: the club most of its 40-man players are on in MLB's own feed.
  const votes = new Map<number, number>();
  for (const x of rows) { const t = on40.get(x.mlbamid); if (t) votes.set(t, (votes.get(t) ?? 0) + 1); }
  const org = [...votes.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0;
  fgTeam.set(Number(f.replace(".json", "")), org);
  for (const x of rows) if (x.mlbamid) rr.set(x.mlbamid, { org, type: x.type ?? "", pos: x.position ?? "", opt: String(x.options ?? ""), sv: String(x.servicetime ?? ""), r40: String(x.roster40).trim() === "Y", lvl: x.mlevel ?? "", acquired: x.acquired ?? "", school: x.school ?? "", country: x.country ?? "", role: String(x.role ?? ""), inj: x.injurynotes ?? "" });
}

// Draft history: pick and bonus by player id.
const drafted = new Map<number, { y: number; pick: number; bonus: number; school: string }>();
for (let y = S - 5; y <= S; y++) if (has(`draft_${y}.json`)) for (const rd of J(`draft_${y}.json`).drafts.rounds) for (const pk of rd.picks) if (pk.person?.id) drafted.set(pk.person.id, { y, pick: num(pk.pickNumber), bonus: Math.round(num(pk.signingBonus) / 1000), school: pk.school?.name ?? "" });

// Contracts by player id.
const contracts = new Map<number, any>();
const payrollByFg = new Map<number, any[]>();
for (const f of readdirSync(join(RAW, "payroll"))) {
  const m = /<script id="__NEXT_DATA__"[^>]*>(.*?)<\/script>/s.exec(readFileSync(join(RAW, "payroll", f), "utf8"));
  if (!m) continue;
  const q = JSON.parse(m[1] as string).props.pageProps.dehydratedState.queries[0];
  const d = q.state.data;
  payrollByFg.set(q.queryKey[1].teamid, d.dataOverall ?? []);
  for (const c of d.dataContract ?? []) if (c.contractSummary?.MLBAMID) contracts.set(c.contractSummary.MLBAMID, c);
}

// Savant extras by player id.
const wavg = (m: Map<number, [number, number]>, id: number, v: number, w: number) => { const c = m.get(id) ?? [0, 0]; m.set(id, [c[0] + v * w, c[1] + w]); };
const sprint = new Map<number, [number, number]>();
const oaa = new Map<number, [number, number]>();
const velo = new Map<number, [number, number]>();
for (const y of YEARS) {
  const w = YW[y] as number;
  for (const r of csv(`sprint_${y}.csv`)) if (num(r.sprint_speed)) wavg(sprint, num(r.player_id), num(r.sprint_speed), w * Math.min(1, num(r.competitive_runs) / 40));
  for (const r of csv(`oaa_${y}.csv`)) wavg(oaa, num(r.player_id), num(r.outs_above_average), w);
  for (const r of csv(`speed_${y}.csv`)) { const v = num(r.ff_avg_speed) || num(r.si_avg_speed) || num(r.fc_avg_speed); if (v) wavg(velo, num(r.pitcher), v, w); }
}
const armIF = new Map<number, number>();
const armOF = new Map<number, number>();
for (const r of csv(`arm_${S}.csv`)) { if (num(r.arm_inf)) armIF.set(num(r.player_id), num(r.arm_inf)); if (num(r.arm_of)) armOF.set(num(r.player_id), num(r.arm_of)); }
const pop = new Map<number, number>();
for (const r of csv(`poptime_${S}.csv`)) if (num(r.pop_2b_sba)) pop.set(num(r.entity_id), num(r.pop_2b_sba));
const framing = new Map<number, [number, number]>();
for (const r of csv(`framing_${S}.csv`)) if (num(r.pitches)) framing.set(num(r.id), [num(r.rv_tot), num(r.pitches)]);

// Fielding: innings and errors by position.
interface FRow { pos: string; inn: number; g: number; ch: number; e: number; lv: number; y: number }
const fld = new Map<number, FRow[]>();
const innOf = (s: string) => { const [a, b] = String(s ?? "0").split("."); return num(a) + num(b) / 3; };
for (const y of YEARS) if (has(`fielding_1_${y}.json`)) for (const s of J(`fielding_1_${y}.json`).stats[0].splits) push(fld, s.player.id, { pos: s.position?.abbreviation ?? "", inn: innOf(s.stat.innings), g: num(s.stat.games), ch: num(s.stat.chances), e: num(s.stat.errors), lv: 0, y });
for (const sp of [11, 12, 13, 14]) if (has(`fielding_${sp}_${S}.json`)) for (const s of J(`fielding_${sp}_${S}.json`).stats[0].splits) push(fld, s.player.id, { pos: s.position?.abbreviation ?? "", inn: innOf(s.stat.innings), g: num(s.stat.games), ch: num(s.stat.chances), e: num(s.stat.errors), lv: SPORT_LV[sp] as number, y: S });

// ---------------------------------------------------------------- who is in the league

const FIELD = new Set(["C", "1B", "2B", "3B", "SS", "LF", "CF", "RF"]);
interface Cand { id: number; bio: Bio; org: number; lv: Level; r40: boolean; fa: boolean }
const cands: Cand[] = [];
const LVL: Record<string, Level> = { MLB: 0, AAA: 1, AA: 2, "A+": 3, A: 4 };
for (const [id, r] of rr) {
  const bio = bios.get(id);
  if (!bio || !tIdx.has(r.org)) continue;
  const cur = bio.team != null ? orgOf.get(bio.team) : undefined;
  const lv: Level = r.r40 && r.type.startsWith("mlb") ? 0 : (LVL[r.lvl] ?? (cur ? (SPORT_LV[cur.sport] ?? 5) : 5));
  cands.push({ id, bio, org: r.org, lv: r.r40 ? (lv === 0 ? 0 : lv) : lv === 0 ? 1 : lv, r40: r.r40, fa: false });
}
// Free agents: played in the majors in the last season and belong to no organization now.
for (const id of mlbPlayed) if (!rr.has(id) && !on40.has(id) && bios.has(id)) cands.push({ id, bio: bios.get(id) as Bio, org: -1, lv: 0, r40: false, fa: true });

// ---------------------------------------------------------------- hitters

const ageNext = (bd: number) => ageIn(bd, NEXT);
const hEst = new Map<number, Record<HStat, Est> & { pa: number; mlbPa: number; lvMain: number }>();
const pEst = new Map<number, Record<PStat, Est> & { bf: number; mlbBf: number; lvMain: number; sp: number; cap: number }>();
const SD_GUESS_H: Record<HStat, number> = { k: 0.3, bb: 0.3, hrc: 0.45, babip: 0.018, xbh: 0.04 };
const SD_GUESS_P: Record<PStat, number> = { k: 0.25, bb: 0.25, hrc: 0.2, gb: 0.05 };
const WORSE_H: Record<HStat, 1 | -1> = { k: 1, bb: -1, hrc: -1, babip: -1, xbh: -1 };
const WORSE_P: Record<PStat, 1 | -1> = { k: -1, bb: 1, hrc: 1, gb: -1 };
const mainLevel = <R extends { y: number; lv: number }>(rows: R[], den: (r: R) => number, fallback: number) => {
  const by = new Map<number, number>();
  for (const r of rows) if (r.y === S) by.set(r.lv, (by.get(r.lv) ?? 0) + den(r));
  if (!by.size) for (const r of rows) if (r.y === S - 1) by.set(r.lv, (by.get(r.lv) ?? 0) + den(r));
  return [...by.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? fallback;
};
for (const c of cands) {
  const hr = hitRows.get(c.id) ?? [];
  const pr = pitRows.get(c.id) ?? [];
  const fb = c.lv;
  const e = {} as Record<HStat, Est>;
  for (const s of H_STATS) e[s] = estimate(hr, hNum[s], hDen[s], H_LOGIT[s], cumH[s], lvMeanH[s], H_PRIOR[s], WORSE_H[s], SD_GUESS_H[s], fb);
  hEst.set(c.id, { ...e, pa: hr.reduce((n, r) => n + r.pa, 0), mlbPa: hr.filter((r) => r.lv === 0).reduce((n, r) => n + r.pa, 0), lvMain: mainLevel(hr, (r) => r.pa, fb) });
  const q = {} as Record<PStat, Est>;
  for (const s of P_STATS) q[s] = estimate(pr, pNum[s], pDen[s], P_LOGIT[s], cumP[s], lvMeanP[s], P_PRIOR[s], WORSE_P[s], SD_GUESS_P[s], fb);
  // Role and stamina from how he was used, newest season first.
  let gsW = 0, gW = 0, npS = 0, gsN = 0, npR = 0, gR = 0;
  for (const r of pr) {
    const w = YW[r.y] ?? 0;
    gsW += r.gs * w; gW += r.g * w;
    if (r.gs >= r.g * 0.8 && r.gs > 0) { npS += r.np * w; gsN += r.g * w; }
    else if (r.gs <= r.g * 0.2 && r.g > 0) { npR += r.np * w; gR += r.g * w; }
  }
  const spShare = gW > 0 ? gsW / gW : 0;
  const cap = spShare >= 0.45 ? clamp((gsN > 2 ? npS / gsN : 80) + 8, 76, 112) : clamp((gR > 3 ? npR / gR : 17) + 13, 24, 58);
  pEst.set(c.id, { ...q, bf: pr.reduce((n, r) => n + r.bf, 0), mlbBf: pr.filter((r) => r.lv === 0).reduce((n, r) => n + r.bf, 0), lvMain: mainLevel(pr, (r) => r.bf, fb), sp: spShare, cap });
}

// Spread of true talent among big-league regulars, in the space each stat lives in.
const sdOf = (xs: number[]) => { const m = xs.reduce((a, b) => a + b, 0) / xs.length; return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length); };
const regH = cands.filter((c) => (hitRows.get(c.id) ?? []).some((r) => r.y === S && r.lv === 0 && r.pa >= 350));
const regP = cands.filter((c) => (pitRows.get(c.id) ?? []).some((r) => r.y === S && r.lv === 0 && r.bf >= 220));
for (const s of H_STATS) env.sd[s] = sdOf(regH.map((c) => { const v = (hEst.get(c.id) as any)[s].v as number; return H_LOGIT[s] ? logit(v) : v; }));
env.sd.pk = sdOf(regP.map((c) => logit((pEst.get(c.id) as any).k.v)));
env.sd.pbb = sdOf(regP.map((c) => logit((pEst.get(c.id) as any).bb.v)));
env.sd.phrc = sdOf(regP.map((c) => logit((pEst.get(c.id) as any).hrc.v)));
env.sd.pgb = sdOf(regP.map((c) => (pEst.get(c.id) as any).gb.v));
// Estimates are pulled toward the middle, which makes them narrower than real talent. Ratings are placed with
// the spread of the estimates; the engine plays them back with the real, wider spread (env.sd), so the
// league's best and worst teams end up as far apart as real ones (checked by the win-spread target).
const WIDEN = 1.2;
for (const k of Object.keys(env.sd) as (keyof MEnv["sd"])[]) env.sd[k] *= WIDEN;

// From here on the league numbers are exactly what the pack stores (rounded), so a rating rebuilt in the app
// from the pack matches the one written here.
const r4 = (x: number) => Math.round(x * 10000) / 10000;
for (const k of ["k", "bb", "hbp", "hrc", "babip", "xbh", "tri", "gb", "sba", "sbp", "rpg"] as const) env[k] = r4(env[k]);
for (const k of Object.keys(env.sd) as (keyof MEnv["sd"])[]) env.sd[k] = r4(env.sd[k]);

// Speed: Savant sprint speed where it exists; otherwise from steals and triples, fitted on players who have both.
const spAll = [...sprint.entries()].filter(([, v]) => v[1] > 0.3).map(([id, v]) => [id, v[0] / v[1]] as const);
const spMean = spAll.reduce((a, b) => a + b[1], 0) / spAll.length;
const spSd = sdOf(spAll.map((x) => x[1]));
function legsOf(id: number) {
  let att = 0, opp = 0, tri = 0, xb = 0, sb = 0, cs = 0;
  for (const r of hitRows.get(id) ?? []) {
    const w = (YW[r.y] ?? 0) * (r.lv === 0 ? 1 : 0.6);
    att += (r.sb + r.cs) * w; opp += (r.h - r.d - r.t - r.hr + r.bb + r.hbp) * (YW[r.y] ?? 0);
    tri += r.t * (YW[r.y] ?? 0); xb += (r.d + r.t) * (YW[r.y] ?? 0); sb += r.sb * w; cs += r.cs * w;
  }
  return { att: (att + env.sba * 60) / (opp + 60), tri: (tri + env.tri * 25) / (xb + 25), succ: (sb + env.sbp * 12) / (sb + cs + 12), opp };
}
// Least squares: sprint z ~ a + b·attempt rate + c·triple share + d·age.
const fitRows = spAll.map(([id, v]) => { const b = bios.get(id); const l = legsOf(id); return b && l.opp > 60 ? [1, Math.log(l.att), l.tri, ageNext(b.bd), (v - spMean) / spSd] : null; }).filter(Boolean) as number[][];
function lstsq(rows: number[][]): number[] {
  const k = (rows[0] as number[]).length - 1;
  const A = Array.from({ length: k }, () => new Array(k + 1).fill(0) as number[]);
  for (const r of rows) for (let i = 0; i < k; i++) { for (let j = 0; j < k; j++) (A[i] as number[])[j] += (r[i] as number) * (r[j] as number); (A[i] as number[])[k] += (r[i] as number) * (r[k] as number); }
  for (let i = 0; i < k; i++) {
    let piv = i; for (let r2 = i + 1; r2 < k; r2++) if (Math.abs((A[r2] as number[])[i] as number) > Math.abs((A[piv] as number[])[i] as number)) piv = r2;
    [A[i], A[piv]] = [A[piv] as number[], A[i] as number[]];
    const d = (A[i] as number[])[i] as number;
    for (let j = i; j <= k; j++) (A[i] as number[])[j] /= d;
    for (let r2 = 0; r2 < k; r2++) if (r2 !== i) { const f = (A[r2] as number[])[i] as number; for (let j = i; j <= k; j++) (A[r2] as number[])[j] -= f * ((A[i] as number[])[j] as number); }
  }
  return A.map((r) => r[k] as number);
}
const spFit = lstsq(fitRows);
const attAll = regH.map((c) => Math.log(legsOf(c.id).att));
const attMean = attAll.reduce((a, b) => a + b, 0) / attAll.length, attSd = sdOf(attAll);
const succAll = regH.map((c) => legsOf(c.id).succ);
const succMean = succAll.reduce((a, b) => a + b, 0) / succAll.length, succSd = sdOf(succAll);

// Gloves: outs above average per 1,200 innings (majors), framing for catchers, errors per chance in the minors.
const innAt = (id: number, pred: (r: FRow) => boolean) => (fld.get(id) ?? []).filter(pred).reduce((n, r) => n + r.inn * (YW[r.y] ?? 0), 0);
/** Outs above average per 1,200 innings, pulled toward average as if he had 600 more average innings. */
const oaaRate = (id: number) => { const o = oaa.get(id); const inn = innAt(id, (r) => r.lv === 0 && FIELD.has(r.pos) && r.pos !== "C"); return o && inn > 150 ? (o[0] / (inn + 600)) * 1200 : null; };
const oaaVals = cands.map((c) => oaaRate(c.id)).filter((x): x is number => x != null);
const oaaSd = sdOf(oaaVals) || 1;
const frVals = [...framing.values()].map(([rv, n]) => (rv / (n + 2500)) * 6000);
const frSd = sdOf(frVals) || 1;
const errMean = new Map<string, [number, number]>();
for (const rows of fld.values()) for (const r of rows) if (FIELD.has(r.pos) && r.y === S) { const k = `${r.lv}:${r.pos}`; const c = errMean.get(k) ?? [0, 0]; errMean.set(k, [c[0] + r.e, c[1] + r.ch]); }
const armStats = (m: Map<number, number>) => { const v = [...m.values()]; const mean = v.reduce((a, b) => a + b, 0) / (v.length || 1); return { mean, sd: sdOf(v) || 1 }; };
const aIF = armStats(armIF), aOF = armStats(armOF), aPop = armStats(pop);

function positionsOf(c: Cand): { p: MPos; ps: MPos[]; pitcher: boolean; twoWay: boolean } {
  const r = rr.get(c.id);
  const pe = pEst.get(c.id)!;
  const he = hEst.get(c.id)!;
  const listed = (r?.pos || c.bio.pos || "").toUpperCase();
  const twoWay = c.bio.pos === "TWP" || (pe.bf >= 150 && he.pa >= 300 && he.mlbPa > 150);
  const pitcher = !twoWay && (/^(SP|RP|P)\b/.test(listed) || (pe.bf > he.pa * 1.5 && pe.bf > 0) || c.bio.pos === "P");
  if (pitcher) {
    const role: MPos = /^SP\/RP/.test(listed) ? (pe.sp >= 0.45 ? "SP" : "RP") : listed.startsWith("SP") ? "SP" : listed.startsWith("RP") ? "RP" : pe.sp >= 0.45 ? "SP" : "RP";
    return { p: role, ps: [], pitcher: true, twoWay: false };
  }
  // Field positions by innings played (newest seasons heavier), then whatever the listing says.
  const inn = new Map<string, number>();
  for (const f of fld.get(c.id) ?? []) if (FIELD.has(f.pos)) inn.set(f.pos, (inn.get(f.pos) ?? 0) + f.inn * (YW[f.y] ?? 0));
  const byInn = [...inn.entries()].sort((a, b) => b[1] - a[1]);
  const fromList = listed.split("/").map((x) => x.trim()).filter((x) => FIELD.has(x) || x === "DH") as MPos[];
  let p: MPos | undefined = fromList[0];
  if (!p || (p !== "DH" && !inn.has(p) && byInn.length)) p = (byInn[0]?.[0] as MPos | undefined) ?? p;
  if (!p) p = c.bio.pos === "OF" ? "LF" : c.bio.pos === "IF" ? "2B" : (FIELD.has(c.bio.pos) ? (c.bio.pos as MPos) : "DH");
  const total = byInn.reduce((n, x) => n + x[1], 0);
  if (p !== "DH" && twoWay) p = "DH";
  const ps = new Set<MPos>(fromList.filter((x) => x !== p && x !== "DH"));
  for (const [pos, v] of byInn) if (pos !== p && (v >= 90 || v >= total * 0.15)) ps.add(pos as MPos);
  return { p, ps: [...ps].slice(0, 4), pitcher: false, twoWay };
}

function hitterAttrs(c: Cand, p: MPos): HitAttrs {
  const e = hEst.get(c.id)!;
  const z = (s: HStat, sign: 1 | -1) => (sign * ((H_LOGIT[s] ? logit(e[s].v) : e[s].v) - (H_LOGIT[s] ? logit(env[s]) : env[s]))) / (env.sd[s] / WIDEN);
  const legs = legsOf(c.id);
  const sp = sprint.get(c.id);
  const age = ageNext(c.bio.bd);
  const spdZ = sp && sp[1] > 0.3 ? (sp[0] / sp[1] - spMean) / spSd : (spFit[0] as number) + (spFit[1] as number) * Math.log(legs.att) + (spFit[2] as number) * legs.tri + (spFit[3] as number) * age;
  const stlZ = 0.6 * ((Math.log(legs.att) - attMean) / attSd) + 0.4 * ((legs.succ - succMean) / succSd);
  // Glove.
  let fldZ: number;
  const o = oaaRate(c.id);
  if (p === "C" && framing.has(c.id)) { const [rv, n] = framing.get(c.id) as [number, number]; fldZ = ((rv / (n + 2500)) * 6000) / frSd; }
  else if (o != null && p !== "C") fldZ = o / oaaSd;
  else {
    // No tracking data: errors per chance against his level and position, on a base that drops with the level.
    let e2 = 0, ch = 0, exp = 0;
    for (const f of fld.get(c.id) ?? []) if (f.pos === p && f.y === S) { const m = errMean.get(`${f.lv}:${f.pos}`); if (m && m[1] > 0) { e2 += f.e; ch += f.ch; exp += (m[0] / m[1]) * f.ch; } }
    const lvGap = c.fa ? 0.4 : Math.min(5, e.lvMain);
    fldZ = -0.25 - 0.2 * lvGap + (ch > 0 ? clamp(((exp - e2) / Math.sqrt(exp + 4)) * 0.35, -0.8, 0.8) : 0);
  }
  let armZ: number;
  if (p === "C" && pop.has(c.id)) armZ = -((pop.get(c.id) as number) - aPop.mean) / aPop.sd;
  else if ((p === "LF" || p === "CF" || p === "RF") && armOF.has(c.id)) armZ = ((armOF.get(c.id) as number) - aOF.mean) / aOF.sd;
  else if (armIF.has(c.id)) armZ = ((armIF.get(c.id) as number) - aIF.mean) / aIF.sd;
  else armZ = -0.15 * Math.min(5, e.lvMain) + (p === "RF" || p === "3B" || p === "SS" || p === "C" ? 0.25 : p === "1B" || p === "LF" || p === "2B" ? -0.3 : 0);
  return [toRating(z("babip", 1)), toRating(z("xbh", 1)), toRating(z("hrc", 1)), toRating(z("bb", 1)), toRating(z("k", -1)), toRating(spdZ), toRating(stlZ), toRating(clamp(fldZ, -2.6, 2.6)), toRating(clamp(armZ, -2.6, 2.6))];
}

function pitcherAttrs(c: Cand): PitAttrs {
  const e = pEst.get(c.id)!;
  const stf = toRating((logit(e.k.v) - logit(env.k)) / (env.sd.pk / WIDEN));
  const v = velo.get(c.id);
  return [stf, toRating(-(logit(e.bb.v) - logit(env.bb)) / (env.sd.pbb / WIDEN)), toRating(-(logit(e.hrc.v) - logit(env.hrc)) / (env.sd.phrc / WIDEN)), toRating((e.gb.v - env.gb) / (env.sd.pgb / WIDEN)), staFromCap(e.cap), v && v[1] > 0 ? velFromMph(v[0] / v[1]) : Math.round(clamp(56 + (stf - 60) * 0.45, 35, 85))];
}

// ---------------------------------------------------------------- contracts

const K = (x: unknown) => Math.round(num(x) / 1000);
const MIN_SALARY = 800; // 2027: the 2026 minimum ($780K) grown the way it grew each year of the last agreement.
function contractOf(id: number, svDays: number, r40: boolean, war: number): MContract | undefined {
  const c = contracts.get(id);
  const yrs: any[] = (c?.contractYears ?? []).filter((y: any) => y.Season >= NEXT).sort((a: any, b: any) => a.Season - b.Season);
  if (c && yrs.length) {
    const first = yrs[0];
    const t0 = String(first.Type);
    if (t0.startsWith("ARB") || t0 === "NOT 40 MAN") return { s: NEXT, y: [K(first.ArbSalaryProjection) || K(first.Salary) || arbGuess(svDays, war)], aav: K(first.ArbSalaryProjection) || K(first.Salary) || arbGuess(svDays, war), k: "arb" };
    if (t0.toUpperCase().startsWith("PRE-ARB")) return { s: NEXT, y: [MIN_SALARY], aav: MIN_SALARY, k: "pre" };
    const y: number[] = [];
    const o: COption[] = [];
    let optOut = false;
    for (const yr of yrs) {
      const t = String(yr.Type).toUpperCase();
      if (t.startsWith("FREE AGENT") || t.startsWith("ARB") || t.startsWith("PRE")) break;
      if (t === "OPT OUT") optOut = true;
      if (optOut || t.startsWith("PLAYER")) o.push({ y: yr.Season, k: "player", sal: K(yr.Salary), buy: K(yr.OptionBuyout) });
      else if (t.startsWith("MUTUAL")) o.push({ y: yr.Season, k: "mutual", sal: K(yr.Salary), buy: K(yr.OptionBuyout) });
      else if (t.startsWith("CLUB") || t.startsWith("VESTING")) o.push({ y: yr.Season, k: "club", sal: K(yr.Salary), buy: K(yr.OptionBuyout) });
      else if (!o.length) y.push(K(yr.Salary));
    }
    if (y.length || o.length) {
      const nt = /full no-trade/i.test(c.contractSummary.NoTradeNotes ?? "") ? 1 : /no-trade/i.test(c.contractSummary.NoTradeNotes ?? "") ? 2 : undefined;
      const out: MContract = { s: NEXT, y: y.length ? y : [], aav: K(c.contractSummary.AAV) || (y[0] ?? o[0]?.sal ?? MIN_SALARY), k: "deal" };
      if (o.length) out.o = o;
      if (nt) out.nt = nt;
      if (!y.length && o.length) { out.y = []; }
      return out;
    }
  }
  if (!r40) return undefined;
  if (svDays >= 3 * 172) { const v = arbGuess(svDays, war); return { s: NEXT, y: [v], aav: v, k: "arb" }; }
  return { s: NEXT, y: [MIN_SALARY], aav: MIN_SALARY, k: "pre" };
}
/** An arbitration salary when the public page has no projection: a share of what his production is worth, rising each year. */
function arbGuess(svDays: number, war: number): number {
  const yr = clamp(Math.floor(svDays / 172) - 2, 1, 4);
  return Math.round(clamp(MIN_SALARY + Math.max(0, war) * 9000 * [0, 0.25, 0.4, 0.6, 0.7][yr]!, MIN_SALARY + 150, 32000));
}

// ---------------------------------------------------------------- build players

const svDaysOf = (s: string) => { const [y, d] = s.split("."); return num(y) * 172 + Math.min(171, num(d)); };
const built: MPlayer[] = [];
const meta = new Map<string, { c: Cand; war: number; lvMain: number; sample: number }>();
for (const c of cands) {
  const pos = positionsOf(c);
  const r = rr.get(c.id);
  const he = hEst.get(c.id)!, pe = pEst.get(c.id)!;
  const p: MPlayer = { id: String(c.id), n: c.bio.n, p: pos.p, t: c.fa ? -1 : (tIdx.get(c.org) as number), lv: c.lv, bd: c.bio.bd, b: c.bio.b, th: c.bio.th, ht: c.bio.ht, wt: c.bio.wt, ovr: 0, pot: 0, dev: 0, sv: 0, opt: 3 };
  if (pos.ps.length) p.ps = pos.ps;
  if (c.r40) p.r40 = 1;
  if (c.bio.j) p.j = c.bio.j;
  if (pos.pitcher) p.pt = pitcherAttrs(c);
  else { p.h = hitterAttrs(c, pos.p); if (pos.twoWay && pe.bf >= 100) { p.pt = pitcherAttrs(c); } }
  p.ovr = ovrOf(p, env);
  // Service, options, Rule 5.
  const debutY = c.bio.debut ? Number(c.bio.debut.slice(0, 4)) : 0;
  p.sv = r?.sv ? svDaysOf(r.sv) : debutY ? Math.round(clamp(NEXT - debutY - 0.4, 0, 16) * 172 * 0.8) : 0;
  if (c.r40) p.opt = /^[0-3]$/.test(r?.opt ?? "") ? Number(r?.opt) : p.sv >= 5 * 172 ? 0 : 3;
  else if (r) { const m = /Dec'(\d\d)/.exec(r.opt); p.r5 = r.opt === "R5" ? S : m ? 2000 + Number(m[1]) : S + 3; }
  if (p.sv === 0 && (he.mlbPa < 130 && pe.mlbBf < 200)) p.rk = 1;
  const d = drafted.get(c.id);
  if (d) { p.dy = d.y; p.dp = d.pick; if (d.bonus) p.bonus = d.bonus; if (d.school) p.from = d.school; }
  else if (r) { const m = /'(\d\d)/.exec(r.acquired); if (/Amateur FA/i.test(r.acquired) && m) { p.dy = 2000 + Number(m[1]); p.dp = 0; } if (r.school || r.country) p.from = r.school || r.country; }
  if (!p.from && c.bio.country && c.bio.country !== "USA") p.from = c.bio.country;
  const war = warOf(p, env);
  const c2 = contractOf(c.id, p.sv, c.r40, war);
  if (c2) p.c = c2;
  // Last season's real line (his top level).
  const hr = (hitRows.get(c.id) ?? []).filter((x) => x.y === S).sort((a, b) => a.lv - b.lv || b.pa - a.pa)[0];
  const pr = (pitRows.get(c.id) ?? []).filter((x) => x.y === S).sort((a, b) => a.lv - b.lv || b.bf - a.bf)[0];
  const yl: NonNullable<MPlayer["yrs"]>[number] = { y: S, tm: (pos.pitcher ? pr?.tm : hr?.tm) || "", lv: ((pos.pitcher ? pr?.lv : hr?.lv) ?? c.lv) as Level };
  if (hr && (!pos.pitcher || pos.twoWay) && hr.pa > 0) yl.b = [hr.g, hr.pa, hr.ab, hr.h, hr.d, hr.t, hr.hr, hr.r, hr.rbi, hr.bb, hr.k, hr.sb, hr.cs, hr.hbp, hr.sf, hr.gdp] as BatLine;
  if (pr && (pos.pitcher || pos.twoWay) && pr.bf > 0) yl.p = [pr.g, pr.gs, pr.outs, pr.h, pr.r, pr.er, pr.hr, pr.bb, pr.k, pr.w, pr.l, pr.sv, pr.hld, pr.bf, pr.cg, 0] as PitLine;
  if (yl.b || yl.p) p.yrs = [yl];
  built.push(p);
  meta.set(p.id, { c, war, lvMain: pos.pitcher ? pe.lvMain : he.lvMain, sample: pos.pitcher ? pe.bf : he.pa });
}

// ---------------------------------------------------------------- ceilings

const TYP_AGE = [27, 26.2, 24.4, 23, 21.6, 20];
const BASE = [0, 66, 64, 62, 60, 58];
const GROW = (age: number) => (age <= 21 ? 9 : age <= 22 ? 7 : age <= 23 ? 5.5 : age <= 24 ? 4 : age <= 25 ? 2.5 : age <= 26 ? 1.2 : 0);
const lvStats = new Map<string, { m: number; sd: number }>();
for (let lv = 1; lv <= 5; lv++) for (const kind of ["h", "p"]) {
  const xs = built.filter((p) => (meta.get(p.id) as any).lvMain === lv && (kind === "p") === !!(p.pt && !p.h) && (meta.get(p.id) as any).sample >= 60).map((p) => p.ovr);
  lvStats.set(`${lv}${kind}`, { m: xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 50, sd: xs.length > 5 ? sdOf(xs) : 5 });
}
const capitalPot = (p: MPlayer) => {
  if (p.dp && p.dp > 0) return 86 - 6.2 * Math.log10(p.dp);
  const b = p.bonus ?? 0;
  return b >= 4000 ? 80 : b >= 2000 ? 76 : b >= 1000 ? 73 : b >= 500 ? 70 : p.dy ? 65 : 62;
};
const capitalBonus = (p: MPlayer) => (p.dp && p.dp > 0 ? (p.dp <= 5 ? 6 : p.dp <= 15 ? 4.5 : p.dp <= 40 ? 3 : p.dp <= 100 ? 1.5 : 0) : (p.bonus ?? 0) >= 2000 ? 3.5 : (p.bonus ?? 0) >= 1000 ? 2 : 0);
for (const p of built) {
  const m = meta.get(p.id)!;
  const age = ageNext(p.bd);
  const lv = Math.max(1, Math.min(5, m.lvMain || p.lv || 1));
  const big = m.lvMain === 0 && m.sample >= 150;
  let pot: number;
  if (big) pot = p.ovr + GROW(age);
  else {
    const st = lvStats.get(`${lv}${p.pt && !p.h ? "p" : "h"}`)!;
    const z = clamp((p.ovr - st.m) / st.sd, -2, 3);
    const perf = (BASE[lv] as number) + 6.5 * z + (lv >= 3 ? 3.5 : 3) * clamp((TYP_AGE[lv] as number) - age, -4, 4) + capitalBonus(p);
    const w = m.sample / (m.sample + 300);
    pot = w * perf + (1 - w) * (capitalPot(p) - Math.max(0, age - 22) * 2.2);
    pot = Math.max(pot, p.ovr + GROW(age) * 0.8);
  }
  p.pot = Math.round(clamp(pot, p.ovr, 99));
}

// ---------------------------------------------------------------- who makes the pack

const FARM_KEEP = 46;
const keep = new Set<string>();
for (let t = 0; t < rawTeams.length; t++) {
  const org = built.filter((p) => p.t === t);
  for (const p of org) if (p.r40) keep.add(p.id);
  const farm = org.filter((p) => !p.r40).sort((a, b) => b.pot * 0.6 + b.ovr * 0.4 - (a.pot * 0.6 + a.ovr * 0.4));
  const need = (pred: (p: MPlayer) => boolean, n: number) => { let have = farm.slice(0, FARM_KEEP).filter(pred).length; for (const p of farm.slice(FARM_KEEP)) { if (have >= n) break; if (pred(p)) { keep.add(p.id); have++; } } };
  for (const p of farm.slice(0, FARM_KEEP)) keep.add(p.id);
  need((p) => p.p === "C", 3);
  need((p) => p.p === "SP", 9);
  need((p) => p.p === "RP", 8);
  need((p) => p.p === "SS" || p.p === "2B" || p.p === "3B", 5);
  need((p) => p.p === "CF" || p.p === "LF" || p.p === "RF", 5);
}
const fas = built.filter((p) => p.t === -1).sort((a, b) => b.ovr - a.ovr);
for (const p of fas) if (p.ovr >= 58 || ((meta.get(p.id) as any).sample >= 150 && p.ovr >= 52)) keep.add(p.id);
const players = built.filter((p) => keep.has(p.id));
// Free agents hold no roster rights.
for (const p of players) if (p.t === -1) { delete p.c; delete p.r5; p.lv = 0; p.opt = p.sv >= 5 * 172 ? 0 : p.opt; }

// ---------------------------------------------------------------- teams, parks, money

const finals = (y: number) => J(`schedule_${y}.json`).dates.flatMap((d: any) => d.games).filter((g: any) => g.status?.codedGameState === "F" && g.teams?.home?.score != null);
const parkRuns = new Map<number, { h: number; hg: number; r: number; rg: number }>();
for (const y of YEARS) for (const g of finals(y)) {
  const runs = num(g.teams.home.score) + num(g.teams.away.score);
  const h = parkRuns.get(g.teams.home.team.id) ?? { h: 0, hg: 0, r: 0, rg: 0 }; h.h += runs; h.hg++; parkRuns.set(g.teams.home.team.id, h);
  const a = parkRuns.get(g.teams.away.team.id) ?? { h: 0, hg: 0, r: 0, rg: 0 }; a.r += runs; a.rg++; parkRuns.set(g.teams.away.team.id, a);
}
const records = new Map<number, { w: number; l: number }>();
for (const rec of J("standings.json").records) for (const tr of rec.teamRecords) records.set(tr.team.id, { w: tr.wins, l: tr.losses });
// Playoff finish: 1 lost in the wild card round ... 4 lost the World Series, 5 champion.
const finish = new Map<number, number>();
const ROUND: Record<string, number> = { F: 1, D: 2, L: 3, W: 4 };
for (const s of J("postseason.json").series) {
  const rd = ROUND[s.series?.gameType ?? s.games?.[0]?.gameType];
  if (!rd) continue;
  const wins = new Map<number, number>();
  for (const g of s.games) for (const side of ["home", "away"] as const) { const t = g.teams[side]; if (!wins.has(t.team.id)) wins.set(t.team.id, 0); if (t.isWinner) wins.set(t.team.id, (wins.get(t.team.id) ?? 0) + 1); }
  const [a, b] = [...wins.entries()].sort((x, y) => y[1] - x[1]);
  if (!a || !b) continue;
  finish.set(b[0], Math.max(finish.get(b[0]) ?? 0, rd));
  finish.set(a[0], Math.max(finish.get(a[0]) ?? 0, rd === 4 ? 5 : rd));
}
const TAX_LINE: Record<number, number> = { 2022: 230000, 2023: 233000, 2024: 237000, 2025: 241000, 2026: 244000 };
const payrollOf = new Map<number, any[]>();
for (const [fg, rows] of payrollByFg) { const org = fgTeam.get(fg); if (org) payrollOf.set(org, rows); }
const avgPay = (id: number) => { const rows = (payrollOf.get(id) ?? []).filter((r: any) => r.Season >= S - 3 && r.Season <= S); return rows.length ? rows.reduce((n: number, r: any) => n + num(r.estPayroll || r.TotalPayroll), 0) / rows.length / 1000 : 120000; };
const payRank = rawTeams.map((t) => ({ id: t.id, pay: avgPay(t.id) })).sort((a, b) => b.pay - a.pay);
const hexOk = (s: string | undefined, d: string) => (s && /^[0-9a-f]{6}$/i.test(s) ? `#${s.toLowerCase()}` : d);
const teams: MTeam[] = rawTeams.map((t) => {
  const e = espnTeams.get(ESPN_ID[t.id] as number);
  const pr = parkRuns.get(t.id);
  const raw = pr && pr.hg && pr.rg ? pr.h / pr.hg / (pr.r / pr.rg) : 1;
  const rec = records.get(t.id) ?? { w: 81, l: 81 };
  const rank = payRank.findIndex((x) => x.id === t.id);
  const hist = payrollOf.get(t.id) ?? [];
  let taxYrs = 0;
  for (let y = S; y >= 2022; y--) { const row = hist.find((r: any) => r.Season === y); if (row && num(row.estLuxuryTaxPayroll) / 1000 > (TAX_LINE[y] as number)) taxYrs++; else break; }
  const next = hist.find((r: any) => r.Season === NEXT);
  const [lg, div] = DIV[t.division.id] as [0 | 1, 0 | 1 | 2];
  const aff = [11, 12, 13, 14].map((sp) => minorTeams.find((m) => m.parentOrgId === t.id && m.sport.id === sp)?.name ?? "");
  return {
    id: t.id, n: t.name, nick: t.teamName, ab: t.abbreviation, city: t.locationName, lg, div,
    c: hexOk(e?.color, "#333333"), c2: hexOk(e?.alternateColor, "#999999"), park: t.venue?.name ?? "",
    pf: Math.round(clamp(1 + (raw - 1) * 0.85, 0.88, 1.3) * 1000) / 1000, pfh: 1,
    mkt: 5 - Math.floor(rank / 6), rev: rank < 10 ? 1 : rank >= 16 ? -1 : 0,
    w: rec.w, l: rec.l, po: finish.get(t.id) ?? 0, taxYrs,
    budget: Math.round(Math.max(avgPay(t.id), num(next?.estPayroll) / 1000) * 1.06),
    aff,
  } satisfies MTeam;
});
for (const t of teams) t.pfh = Math.round((1 + (t.pf - 1) * 1.15) * 1000) / 1000;

// Managers and their habits, read from how their clubs actually played last season.
const teamUse = new Map<number, { sbAtt: number; opp: number; np: number; gs: number }>();
for (const p of players) {
  if (p.t < 0) continue;
  const u = teamUse.get(p.t) ?? { sbAtt: 0, opp: 0, np: 0, gs: 0 };
  for (const r of hitRows.get(Number(p.id)) ?? []) if (r.y === S && r.lv === 0) { u.sbAtt += r.sb + r.cs; u.opp += r.h - r.d - r.t - r.hr + r.bb + r.hbp; }
  for (const r of pitRows.get(Number(p.id)) ?? []) if (r.y === S && r.lv === 0 && r.gs >= r.g * 0.8) { u.np += r.np; u.gs += r.gs; }
  teamUse.set(p.t, u);
}
const pctRank = (vals: number[], v: number) => Math.round((vals.filter((x) => x < v).length / Math.max(1, vals.length - 1)) * 100);
const runVals = teams.map((_, i) => { const u = teamUse.get(i); return u && u.opp ? u.sbAtt / u.opp : env.sba; });
const hookVals = teams.map((_, i) => { const u = teamUse.get(i); return u && u.gs ? -(u.np / u.gs) : -86; });
const coaches: MCoach[] = rawTeams.map((t, i) => {
  const list: any[] = has(`coaches/${t.id}.json`) ? J(`coaches/${t.id}.json`).roster : [];
  const mgr = list.find((x) => x.job === "Manager");
  return { n: mgr?.person?.fullName ?? "Manager", id: String(mgr?.person?.id ?? `mgr${t.id}`), exp: 0, hook: clamp(pctRank(hookVals, hookVals[i] as number), 5, 95), pen: 50, run: clamp(pctRank(runVals, runVals[i] as number), 5, 95), plat: 50, kids: 50 };
});

// ---------------------------------------------------------------- schedule

const sched = J(`schedule_${NEXT}.json`).dates.flatMap((d: any) => d.games.map((g: any) => ({ ...g, date: g.officialDate ?? d.date })));
const day0 = sched.reduce((m: string, g: any) => (g.date < m ? g.date : m), "9999");
const dayOf = (d: string) => Math.round((Date.parse(d) - Date.parse(day0)) / 864e5);
const gamesOut: PackGame[] = sched.filter((g: any) => tIdx.has(g.teams.home.team.id) && tIdx.has(g.teams.away.team.id)).map((g: any) => [g.gamePk, dayOf(g.date), tIdx.get(g.teams.home.team.id) as number, tIdx.get(g.teams.away.team.id) as number, num(g.gameNumber) || 1] as PackGame).sort((a: PackGame, b: PackGame) => a[1] - b[1] || a[4] - b[4] || a[0] - b[0]);
// The All-Star break: the longest stretch of days with no games.
const playDays = [...new Set(gamesOut.map((g) => g[1]))].sort((a, b) => a - b);
let asb: [number, number] = [0, 0];
for (let i = 1; i < playDays.length; i++) if ((playDays[i] as number) - (playDays[i - 1] as number) > asb[1] - asb[0] + 1) asb = [(playDays[i - 1] as number) + 1, (playDays[i] as number) - 1];

// Name pools for generated players (first and last names are mixed, never a real full name).
const count = (xs: string[]) => { const m = new Map<string, number>(); for (const x of xs) if (x && x.length > 1 && !/[.]/.test(x)) m.set(x, (m.get(x) ?? 0) + 1); return [...m.entries()].sort((a, b) => b[1] - a[1]); };
const firsts = count(built.map((p) => p.n.split(" ")[0] as string)).slice(0, 260).map((x) => x[0]);
const lasts = count(built.map((p) => p.n.split(" ").slice(1).join(" ").replace(/ (Jr|Sr|II|III|IV)\.?$/, ""))).slice(0, 420).map((x) => x[0]);

// ---------------------------------------------------------------- write

const envOut: MEnv = { ...env, k: r4(env.k), bb: r4(env.bb), hbp: r4(env.hbp), hrc: r4(env.hrc), babip: r4(env.babip), xbh: r4(env.xbh), tri: r4(env.tri), gb: r4(env.gb), sba: r4(env.sba), sbp: r4(env.sbp), rpg: r4(env.rpg), sd: Object.fromEntries(Object.entries(env.sd).map(([k, v]) => [k, r4(v)])) as MEnv["sd"] };
const levelSteps = { h: Object.fromEntries(H_STATS.map((s) => [s, cumH[s].map(r4)])), p: Object.fromEntries(P_STATS.map((s) => [s, cumP[s].map(r4)])) };
const pack = {
  v: 1,
  built: new Date().toISOString().slice(0, 10),
  season: NEXT,
  day0,
  asb,
  credit: "Rosters, stats and schedule: MLB's public stats feed. Speed and fielding: Baseball Savant. Contracts and service time: FanGraphs RosterResource (unofficial figures).",
  env: envOut,
  steps: levelSteps,
  minSalary: MIN_SALARY,
  teams,
  coaches,
  players,
  games: gamesOut,
  names: { f: firsts, l: lasts },
};
writeFileSync(OUT, JSON.stringify(pack));

// ---------------------------------------------------------------- report

const size = readFileSync(OUT).length;
console.log(`pack ${OUT}: ${(size / 1e6).toFixed(2)} MB, ${players.length} players (${players.filter((p) => p.r40).length} on 40-man, ${players.filter((p) => p.t >= 0 && !p.r40).length} farm, ${players.filter((p) => p.t === -1).length} free agents), ${gamesOut.length} games from ${day0}, break days ${asb}`);
console.log("env", JSON.stringify(envOut));
console.log("level steps (hitters)", JSON.stringify(levelSteps.h));
console.log("level steps (pitchers)", JSON.stringify(levelSteps.p));
console.log("speed fit", spFit.map(r4), "rows", fitRows.length);
const show = (label: string, list: MPlayer[]) => console.log(label + "\n" + list.map((p) => `  ${String(p.ovr).padStart(2)}/${p.pot} ${p.p.padEnd(2)} ${p.n.padEnd(24)} ${p.t >= 0 ? (teams[p.t] as MTeam).ab : "FA "} age ${Math.floor(ageNext(p.bd))} ${p.h ? "H[" + p.h.join(",") + "]" : ""}${p.pt ? " P[" + p.pt.join(",") + "]" : ""} sv ${(p.sv / 172).toFixed(1)} ${p.c ? "$" + (p.c.y[0] ?? 0) / 1000 + "M×" + p.c.y.length : ""}`).join("\n"));
show("TOP HITTERS", players.filter((p) => p.h).sort((a, b) => b.ovr - a.ovr).slice(0, 25));
show("TOP STARTERS", players.filter((p) => p.p === "SP").sort((a, b) => b.ovr - a.ovr).slice(0, 15));
show("TOP RELIEVERS", players.filter((p) => p.p === "RP").sort((a, b) => b.ovr - a.ovr).slice(0, 8));
show("TOP PROSPECTS (not yet regulars)", players.filter((p) => p.rk && p.t >= 0).sort((a, b) => b.pot - a.pot || b.ovr - a.ovr).slice(0, 25));
show("TOP FREE AGENTS", players.filter((p) => p.t === -1).sort((a, b) => b.ovr - a.ovr).slice(0, 15));
const tier = (lo: number, hi: number) => players.filter((p) => p.t >= 0 && p.lv === 0 && p.ovr >= lo && p.ovr <= hi).length;
for (let lv = 0; lv <= 5; lv++) { const xs = built.filter((p) => (meta.get(p.id) as any).lvMain === lv && (meta.get(p.id) as any).sample >= 200); const avg = (f: (p: MPlayer) => boolean) => { const v = xs.filter(f).map((p) => p.ovr); return v.length ? (v.reduce((a, b) => a + b, 0) / v.length).toFixed(1) + " (" + v.length + ")" : "-"; }; console.log("level", lv, "avg overall hitters", avg((p) => !!p.h), "starters", avg((p) => p.p === "SP"), "relievers", avg((p) => p.p === "RP")); }
show("CHECK", players.filter((p) => /Ohtani|Judge|Soto|Skenes|Skubal|Chourio|Witt|Raleigh|Acu|Tatis|Guerrero|Henderson|Carroll/.test(p.n)));
console.log("26-man-type players by overall: 90+", tier(90, 99), "82-89", tier(82, 89), "74-81", tier(74, 81), "66-73", tier(66, 73), "<66", tier(0, 65));
console.log("payroll 2027 ($M) by club:", teams.map((t, i) => `${t.ab} ${Math.round(players.filter((p) => p.t === i && p.c).reduce((n, p) => n + (p.c!.y[0] ?? 0), 0) / 1000)}/${Math.round(t.budget / 1000)}`).join("  "));
console.log("clubs:", teams.map((t, i) => `${t.ab} ${t.w}-${t.l} po${t.po} pf${t.pf} mkt${t.mkt} ${coaches[i]!.n} org${players.filter((p) => p.t === i).length}`).join(" | "));
