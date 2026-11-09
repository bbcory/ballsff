/**
 * Hockey team strength (NHL). Skaters get a per-60 profile against the league
 * that season, forwards and defensemen each against their own group; goalies
 * are measured in goals saved above an average goalie on the same shots. A
 * team's features are its skaters' profiles weighted by their share of the
 * team's skater minutes, plus its goalies weighted by their share of the net.
 * The weights that turn features into a goal margin are fitted offline on
 * every real team-season (scripts/games-data).
 */
import { row, rowStat, teamSeason, type PackIndex, type PackRow, type StrengthModel } from "./pack";
import { clamp, marginFrom, moments, type Moments } from "./math";

export const HOCKEY_FEATURES = ["goals", "assists", "shots", "blocks", "puck", "hits", "goalie"] as const;
const DIMS = HOCKEY_FEATURES.length;
const SKATER_DIMS = DIMS - 1;
const GOALIE = DIMS - 1;

/** Skater minutes in a game (five skaters × 60). */
const SKATER_MIN = 300;
/** A drafted skater plays his own ice time, capped at a heavy load. */
const CAP: Record<"F" | "D", number> = { F: 21, D: 25 };
/** Small samples shrink toward depth level with this many minutes of weight. */
const SHRINK_MIN = 300;
const GOALIE_SHRINK = 900;

export type HockeyGroup = "F" | "D" | "G" | "";

export function hockeyGroup(pos: string): HockeyGroup {
  const p = pos.toUpperCase();
  if (p === "G") return "G";
  if (p === "D") return "D";
  if (p === "C" || p === "L" || p === "R" || p === "LW" || p === "RW" || p === "F") return "F";
  return "";
}

const groupOfRow = (index: PackIndex, r: PackRow): HockeyGroup => hockeyGroup(index.pack.players[r.p]?.p ?? "");

function skaterRates(r: PackRow): number[] {
  const per = 60 / Math.max(1, rowStat(r, "toi"));
  return [rowStat(r, "g") * per, rowStat(r, "a") * per, rowStat(r, "sog") * per, rowStat(r, "blk") * per, (rowStat(r, "tk") - rowStat(r, "gv")) * per, rowStat(r, "hit") * per];
}

interface HockeyNorms {
  /** Per row: skater z profile (zeros for goalies). */
  z: number[][];
  /** Per row: goals saved above average per 60 (0 for skaters). */
  gsaa: number[];
  /** Per row: share of the season available (games, or starts for goalies). */
  avail: number[];
  /** Per row: skater minutes per game. */
  mpg: number[];
  season: Map<number, { lgSv: number; f: Moments; d: Moments }>;
}

const cache = new WeakMap<PackIndex, HockeyNorms>();

export function hockeyNorms(index: PackIndex): HockeyNorms {
  const hit = cache.get(index);
  if (hit) return hit;
  const season = new Map<number, { lgSv: number; f: Moments; d: Moments }>();
  for (const s of index.seasons) {
    const rows = (index.tsBySeason.get(s) ?? []).flatMap((t) => (index.byTeamSeason[t] ?? []).map((i) => row(index, i)));
    let sv = 0;
    let sa = 0;
    for (const r of rows) {
      sv += rowStat(r, "sv");
      sa += rowStat(r, "sa");
    }
    const mom = (g: HockeyGroup) => {
      const list = rows.filter((r) => groupOfRow(index, r) === g && rowStat(r, "toi") >= 400);
      return moments(list.map(skaterRates), list.map((r) => rowStat(r, "toi")), SKATER_DIMS);
    };
    season.set(s, { lgSv: sa > 0 ? sv / sa : 0.905, f: mom("F"), d: mom("D") });
  }
  const gpBy = new Map<string, number>();
  for (const r of index.rows) {
    const key = `${r.p}-${teamSeason(index, r.ts).s}`;
    gpBy.set(key, (gpBy.get(key) ?? 0) + (groupOfRow(index, r) === "G" ? rowStat(r, "gs") : rowStat(r, "gp")));
  }
  const z: number[][] = [];
  const gsaa: number[] = [];
  const avail: number[] = [];
  const mpg: number[] = [];
  for (const r of index.rows) {
    const t = teamSeason(index, r.ts);
    const ns = season.get(t.s);
    const g = groupOfRow(index, r);
    const seasonGames = gpBy.get(`${r.p}-${t.s}`) ?? 0;
    if (g === "G") {
      const min = rowStat(r, "gtoi");
      const raw = min > 0 ? ((rowStat(r, "sv") - (ns?.lgSv ?? 0.905) * rowStat(r, "sa")) / min) * 60 : 0;
      gsaa.push((raw * min + -0.25 * GOALIE_SHRINK) / (min + GOALIE_SHRINK));
      z.push(new Array<number>(SKATER_DIMS).fill(0));
      avail.push(clamp(seasonGames / Math.max(1, t.g), 0.3, 0.85));
      mpg.push(0);
      continue;
    }
    const m = g === "D" ? ns?.d : ns?.f;
    const min = rowStat(r, "toi");
    const rates = skaterRates(r);
    const zr: number[] = [];
    for (let k = 0; k < SKATER_DIMS; k++) {
      const mean = m?.mean[k] ?? 0;
      const sd = m?.sd[k] ?? 1;
      const prior = mean - 0.6 * sd;
      const shrunk = min > 0 ? ((rates[k] ?? 0) * min + prior * SHRINK_MIN) / (min + SHRINK_MIN) : prior;
      zr.push((shrunk - mean) / sd);
    }
    z.push(zr);
    gsaa.push(0);
    avail.push(clamp(seasonGames / Math.max(1, t.g), 0.35, 1));
    mpg.push(min / Math.max(1, rowStat(r, "gp")));
  }
  const out = { z, gsaa, avail, mpg, season };
  cache.set(index, out);
  return out;
}

/** Real team-season features: skaters by share of skater minutes, goalies by share of the net. */
export function hockeyTeamFeatures(index: PackIndex, tsIdx: number): number[] {
  const n = hockeyNorms(index);
  const t = teamSeason(index, tsIdx);
  const games = Math.max(1, t.g);
  const x = new Array<number>(DIMS).fill(0);
  for (const ri of index.byTeamSeason[tsIdx] ?? []) {
    const r = row(index, ri);
    if (groupOfRow(index, r) === "G") {
      x[GOALIE] = (x[GOALIE] ?? 0) + (rowStat(r, "gtoi") / (games * 60)) * (n.gsaa[ri] ?? 0);
      continue;
    }
    const share = rowStat(r, "toi") / (games * SKATER_MIN);
    const z = n.z[ri] ?? [];
    for (let k = 0; k < SKATER_DIMS; k++) x[k] = (x[k] ?? 0) + share * (z[k] ?? 0);
  }
  return x;
}

export function hockeyAvailability(index: PackIndex, rowIdx: number): number {
  return hockeyNorms(index).avail[rowIdx] ?? 1;
}

/** Minutes per game a drafted skater gets: his real average, capped. */
export function hockeyMinutes(index: PackIndex, rowIdx: number): number {
  const g = groupOfRow(index, row(index, rowIdx));
  return Math.min(hockeyNorms(index).mpg[rowIdx] ?? 0, g === "D" ? CAP.D : CAP.F);
}

/**
 * Drafted roster features. Each skater plays his own minutes; the rest of the
 * 300 skater-minutes go to depth-level replacement. The drafted goalie plays
 * the games he's in; a replacement goalie plays the rest.
 */
export function hockeyRosterFeatures(index: PackIndex, model: StrengthModel, rowIdxs: readonly number[], present: readonly number[]): number[] {
  const n = hockeyNorms(index);
  const skaterRepl = model.replacement["skater"] ?? new Array<number>(DIMS).fill(-0.6);
  const goalieRepl = model.replacement["goalie"]?.[GOALIE] ?? -0.3;
  const x = new Array<number>(DIMS).fill(0);
  let used = 0;
  let net = 0;
  rowIdxs.forEach((ri, i) => {
    const r = row(index, ri);
    const a = present[i] ?? 1;
    if (groupOfRow(index, r) === "G") {
      const share = Math.min(1 - net, a);
      net += share;
      x[GOALIE] = (x[GOALIE] ?? 0) + share * (n.gsaa[ri] ?? 0);
      return;
    }
    const share = (hockeyMinutes(index, ri) / SKATER_MIN) * a;
    used += share;
    const z = n.z[ri] ?? [];
    for (let k = 0; k < SKATER_DIMS; k++) x[k] = (x[k] ?? 0) + share * (z[k] ?? 0);
  });
  const rest = Math.max(0, 1 - used);
  for (let k = 0; k < SKATER_DIMS; k++) x[k] = (x[k] ?? 0) + rest * (skaterRepl[k] ?? 0);
  x[GOALIE] = (x[GOALIE] ?? 0) + Math.max(0, 1 - net) * goalieRepl;
  return x;
}

/** Margin a player adds to an empty (all-replacement) roster. */
export function hockeyPlayerValue(index: PackIndex, rowIdx: number, healthy: boolean): number {
  const model = index.pack.model;
  const empty = marginFrom(model, hockeyRosterFeatures(index, model, [], []));
  const one = marginFrom(model, hockeyRosterFeatures(index, model, [rowIdx], [healthy ? (groupOfRow(index, row(index, rowIdx)) === "G" ? 0.85 : 1) : hockeyAvailability(index, rowIdx)]));
  return one - empty;
}

/**
 * Fill-in levels. Six drafted players cover only about a third of a game's
 * skater minutes, so the rest is a real team's supporting cast: every skater
 * outside each team's top six in ice time, weighted by minutes. The fill-in
 * goalie is a backup (under 25 starts).
 */
export function hockeyReplacement(index: PackIndex): Record<string, number[]> {
  const n = hockeyNorms(index);
  const sk = new Array<number>(DIMS).fill(0);
  let cnt = 0;
  let gs = 0;
  let gw = 0;
  for (let t = 0; t < index.pack.ts.length; t++) {
    if (index.pack.ts[t]!.s === index.live) continue;
    const rows = (index.byTeamSeason[t] ?? []).map((i) => row(index, i));
    const skaters = rows.filter((r) => groupOfRow(index, r) !== "G").sort((a, b) => rowStat(b, "toi") - rowStat(a, "toi"));
    for (const r of skaters.slice(6)) {
      const z = n.z[r.i] ?? [];
      const w = rowStat(r, "toi");
      for (let k = 0; k < SKATER_DIMS; k++) sk[k] = (sk[k] ?? 0) + w * (z[k] ?? 0);
      cnt += w;
    }
    for (const r of rows) {
      if (groupOfRow(index, r) !== "G" || rowStat(r, "gs") >= 25) continue;
      const w = rowStat(r, "gtoi");
      gs += w * (n.gsaa[r.i] ?? 0);
      gw += w;
    }
  }
  const skater = sk.map((v) => Math.round((v / Math.max(1, cnt)) * 10000) / 10000);
  const goalie = new Array<number>(DIMS).fill(0);
  goalie[GOALIE] = Math.round((gw > 0 ? gs / gw : -0.3) * 10000) / 10000;
  return { skater, goalie };
}
