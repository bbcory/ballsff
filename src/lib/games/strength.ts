/**
 * Team strength: turns a roster into an expected point margin per game.
 *
 * Every player-season gets a profile measured against the league that same
 * season (so 2004 and 2024 compare fairly). A team's features are its players'
 * profiles weighted by playing time; the weights that turn features into a
 * margin are fitted offline on every real team-season (scripts/games-data),
 * never hand-tuned. Past what real teams ever reached, each feature gives
 * diminishing returns, so five scorers can't buy an unbeaten season.
 *
 * Only +, −, ×, ÷ and sqrt run on the replayed path, so a phone and the server
 * get the exact same numbers for the same run.
 */
import { SPORT_GAMES, type GameSport } from "./sports";
import { row, rowStat, teamSeason, type PackIndex, type PackRow, type StrengthModel } from "./pack";

// ---------- shared math ----------

/** Normal CDF table at 0.05 steps from 0 to 5 (deterministic everywhere). */
const PHI = [
  0.5, 0.519939, 0.539828, 0.559618, 0.57926, 0.598706, 0.617911, 0.636831, 0.655422, 0.673645, 0.691462, 0.70884, 0.725747, 0.742154, 0.758036, 0.773373,
  0.788145, 0.802337, 0.81594, 0.828944, 0.841345, 0.853141, 0.864334, 0.874928, 0.88493, 0.89435, 0.9032, 0.911492, 0.919243, 0.926471, 0.933193, 0.939429,
  0.945201, 0.950529, 0.955435, 0.959941, 0.96407, 0.967843, 0.971283, 0.974412, 0.97725, 0.979818, 0.982136, 0.984222, 0.986097, 0.987776, 0.989276, 0.990613,
  0.991802, 0.992857, 0.99379, 0.994614, 0.995339, 0.995975, 0.996533, 0.99702, 0.997445, 0.997814, 0.998134, 0.998411, 0.99865, 0.998856, 0.999032, 0.999184,
  0.999313, 0.999423, 0.999517, 0.999596, 0.999663, 0.99972, 0.999767, 0.999807, 0.999841, 0.999869, 0.999892, 0.999912, 0.999928, 0.999941, 0.999952,
  0.999961, 0.999968, 0.999974, 0.999979, 0.999983, 0.999987, 0.999989, 0.999991, 0.999993, 0.999995, 0.999996, 0.999997, 0.999997, 0.999998, 0.999998,
  0.999999, 0.999999, 0.999999, 0.999999, 1, 1, 1,
];

/** P(standard normal ≤ x), by table lookup with linear interpolation. */
export function phi(x: number): number {
  const ax = x < 0 ? -x : x;
  const pos = ax / 0.05;
  const i = Math.floor(pos);
  let p: number;
  if (i >= PHI.length - 1) p = 1;
  else {
    const a = PHI[i] ?? 1;
    const b = PHI[i + 1] ?? 1;
    p = a + (b - a) * (pos - i);
  }
  return x < 0 ? 1 - p : p;
}

/** Diminishing returns past tau: the part beyond it counts at `soft`. */
export function soften(x: number, tau: number, soft: number): number {
  if (tau <= 0) return x;
  if (x > tau) return tau + (x - tau) * soft;
  if (x < -tau) return -tau + (x + tau) * soft;
  return x;
}

export function marginFrom(model: StrengthModel, features: readonly number[]): number {
  let m = model.b0;
  for (let k = 0; k < model.w.length; k++) m += (model.w[k] ?? 0) * soften(features[k] ?? 0, model.tau[k] ?? 0, model.soft);
  return m;
}

/** Linear margin without softening (used only when fitting). */
export function rawMargin(b0: number, w: readonly number[], features: readonly number[]): number {
  let m = b0;
  for (let k = 0; k < w.length; k++) m += (w[k] ?? 0) * (features[k] ?? 0);
  return m;
}

const clamp = (x: number, lo: number, hi: number) => (x < lo ? lo : x > hi ? hi : x);

interface Moments {
  mean: number[];
  sd: number[];
}

function moments(vectors: number[][], weights: number[], dims: number): Moments {
  const mean = new Array<number>(dims).fill(0);
  const sd = new Array<number>(dims).fill(0);
  let wsum = 0;
  vectors.forEach((v, i) => {
    const w = weights[i] ?? 0;
    wsum += w;
    for (let k = 0; k < dims; k++) mean[k] = (mean[k] ?? 0) + w * (v[k] ?? 0);
  });
  if (wsum <= 0) return { mean, sd: sd.map(() => 1) };
  for (let k = 0; k < dims; k++) mean[k] = (mean[k] ?? 0) / wsum;
  vectors.forEach((v, i) => {
    const w = weights[i] ?? 0;
    for (let k = 0; k < dims; k++) {
      const d = (v[k] ?? 0) - (mean[k] ?? 0);
      sd[k] = (sd[k] ?? 0) + w * d * d;
    }
  });
  for (let k = 0; k < dims; k++) sd[k] = Math.sqrt((sd[k] ?? 0) / wsum) || 1;
  return { mean, sd };
}

// ---------- basketball (NBA, WNBA) ----------

/**
 * Scoring counts points above what a replacement-level shooter (5 points of
 * true shooting under the league) would score on the same shots, so volume at
 * a good clip is worth something and empty volume isn't.
 */
export const HOOPS_FEATURES = ["scoring", "tpm", "ast", "tov", "orb", "drb", "stl", "blk", "pf"] as const;
const HOOPS_DIMS = HOOPS_FEATURES.length;

/** Per-36 rates for one row (before norming). */
function hoopsRates(r: PackRow, lgTs: number, pace: number): number[] {
  const min = Math.max(1, rowStat(r, "min"));
  const per = (36 / min) * pace;
  const tsa = 2 * (rowStat(r, "fga") + 0.44 * rowStat(r, "fta"));
  return [
    (rowStat(r, "pts") - (lgTs - 0.05) * tsa) * per,
    rowStat(r, "tpm") * per,
    rowStat(r, "ast") * per,
    rowStat(r, "tov") * per,
    rowStat(r, "orb") * per,
    rowStat(r, "drb") * per,
    rowStat(r, "stl") * per,
    rowStat(r, "blk") * per,
    rowStat(r, "pf") * per,
  ];
}

interface HoopsNorms {
  /** Per season: league true shooting, moments of qualified rates. */
  season: Map<number, { lgTs: number; m: Moments }>;
  /** Profile (z vector) per row. */
  z: number[][];
  /** Season games played per row's player-season (all teams). */
  seasonGp: number[];
  /** Max regular-season games per season. */
  seasonLen: Map<number, number>;
}

const hoopsCache = new WeakMap<PackIndex, HoopsNorms>();

function hoopsShape(sport: GameSport) {
  const wnba = sport === "wnba";
  return { gameMin: wnba ? 200 : 240, qualify: wnba ? 250 : 500, shrink: wnba ? 150 : 300, starter: wnba ? 30 : 34, sixth: wnba ? 22 : 26, period: wnba ? 40 : 48 };
}

export function hoopsNorms(index: PackIndex): HoopsNorms {
  const hit = hoopsCache.get(index);
  if (hit) return hit;
  const shape = hoopsShape(index.pack.sport);
  const season = new Map<number, { lgTs: number; m: Moments }>();
  const seasonLen = new Map<number, number>();
  // Pace: a fast team piles up more of everything per minute. Rates are scaled
  // to the league's pace that season so run-and-gun stats don't inflate value.
  const paceFactor = new Map<number, number>();
  for (const s of index.seasons) {
    const tsList = index.tsBySeason.get(s) ?? [];
    const poss = tsList.map((t) => {
      let p = 0;
      for (const ri of index.byTeamSeason[t] ?? []) {
        const r = row(index, ri);
        p += rowStat(r, "fga") + 0.44 * rowStat(r, "fta") - rowStat(r, "orb") + rowStat(r, "tov");
      }
      return p / Math.max(1, teamSeason(index, t).g);
    });
    const lg = poss.reduce((a, b) => a + b, 0) / Math.max(1, poss.length);
    tsList.forEach((t, k) => paceFactor.set(t, (poss[k] ?? 0) > 0 ? lg / (poss[k] ?? lg) : 1));
  }
  for (const s of index.seasons) {
    const tsList = index.tsBySeason.get(s) ?? [];
    seasonLen.set(s, Math.max(1, ...tsList.map((t) => teamSeason(index, t).g)));
    const rows = tsList.flatMap((t) => (index.byTeamSeason[t] ?? []).map((i) => row(index, i)));
    let pts = 0;
    let tsa = 0;
    for (const r of rows) {
      pts += rowStat(r, "pts");
      tsa += 2 * (rowStat(r, "fga") + 0.44 * rowStat(r, "fta"));
    }
    const lgTs = tsa > 0 ? pts / tsa : 0.53;
    const qualified = rows.filter((r) => rowStat(r, "min") >= shape.qualify);
    const use = qualified.length >= 40 ? qualified : rows.filter((r) => rowStat(r, "min") > 0);
    const m = moments(use.map((r) => hoopsRates(r, lgTs, paceFactor.get(r.ts) ?? 1)), use.map((r) => rowStat(r, "min")), HOOPS_DIMS);
    season.set(s, { lgTs, m });
  }
  const gpByPlayerSeason = new Map<string, number>();
  for (const r of index.rows) {
    const key = `${r.p}-${teamSeason(index, r.ts).s}`;
    gpByPlayerSeason.set(key, (gpByPlayerSeason.get(key) ?? 0) + rowStat(r, "gp"));
  }
  const z: number[][] = [];
  const seasonGp: number[] = [];
  for (const r of index.rows) {
    const s = teamSeason(index, r.ts).s;
    const ns = season.get(s);
    const min = rowStat(r, "min");
    const rates = hoopsRates(r, ns?.lgTs ?? 0.53, paceFactor.get(r.ts) ?? 1);
    const zr: number[] = [];
    for (let k = 0; k < HOOPS_DIMS; k++) {
      const mean = ns?.m.mean[k] ?? 0;
      const sd = ns?.m.sd[k] ?? 1;
      // Small samples shrink toward a bench-level prior (0.6 sd below average for good stats, above for bad ones).
      const bad = k === 3 || k === 8;
      const prior = bad ? mean + 0.6 * sd : mean - 0.6 * sd;
      const shrunk = min > 0 ? ((rates[k] ?? 0) * min + prior * shape.shrink) / (min + shape.shrink) : prior;
      zr.push((shrunk - mean) / sd);
    }
    z.push(zr);
    seasonGp.push(gpByPlayerSeason.get(`${r.p}-${s}`) ?? rowStat(r, "gp"));
  }
  const out = { season, z, seasonGp, seasonLen };
  hoopsCache.set(index, out);
  return out;
}

/** Real team-season features: every player's profile weighted by his share of the team's minutes. */
export function hoopsTeamFeatures(index: PackIndex, tsIdx: number): number[] {
  const n = hoopsNorms(index);
  const shape = hoopsShape(index.pack.sport);
  const t = teamSeason(index, tsIdx);
  const total = Math.max(1, t.g * shape.gameMin);
  const x = new Array<number>(HOOPS_DIMS).fill(0);
  for (const ri of index.byTeamSeason[tsIdx] ?? []) {
    const share = (5 * rowStat(row(index, ri), "min")) / total;
    const z = n.z[ri] ?? [];
    for (let k = 0; k < HOOPS_DIMS; k++) x[k] = (x[k] ?? 0) + share * (z[k] ?? 0);
  }
  return x;
}

/** Share of a season a player was available (all teams), floored so one injury doesn't zero him. */
export function hoopsAvailability(index: PackIndex, rowIdx: number): number {
  const n = hoopsNorms(index);
  const s = teamSeason(index, row(index, rowIdx).ts).s;
  return clamp((n.seasonGp[rowIdx] ?? 0) / (n.seasonLen.get(s) ?? 82), 0.35, 1);
}

/**
 * Drafted roster features. Starters play `starter` minutes, the sixth man
 * `sixth`, the rest of the 5 × game minutes go to replacement-level bench.
 * `present[i]` is 1/0 for a sim game or the availability for the expectation.
 */
export function hoopsRosterFeatures(index: PackIndex, model: StrengthModel, rowIdxs: readonly number[], present: readonly number[]): number[] {
  const n = hoopsNorms(index);
  const shape = hoopsShape(index.pack.sport);
  const bench = model.replacement["bench"] ?? new Array<number>(HOOPS_DIMS).fill(-0.6);
  const x = new Array<number>(HOOPS_DIMS).fill(0);
  let used = 0;
  rowIdxs.forEach((ri, i) => {
    const mins = i < 5 ? shape.starter : shape.sixth;
    const share = ((5 * mins) / shape.period / 5) * (present[i] ?? 1);
    used += share;
    const z = n.z[ri] ?? [];
    for (let k = 0; k < HOOPS_DIMS; k++) x[k] = (x[k] ?? 0) + share * (z[k] ?? 0);
  });
  const rest = Math.max(0, 5 - used);
  for (let k = 0; k < HOOPS_DIMS; k++) x[k] = (x[k] ?? 0) + rest * (bench[k] ?? 0);
  return x;
}

// ---------- football (NFL) ----------

export const NFL_FEATURES = ["qbPass", "qbRush", "rb", "wr", "teFlex", "defense"] as const;
const NFL_DIMS = NFL_FEATURES.length;

/** Position group of a pack position code. */
export function nflGroup(pos: string): "QB" | "RB" | "WR" | "TE" | "EDGE" | "DB" | "" {
  const p = pos.toUpperCase();
  if (p === "QB") return "QB";
  if (p === "RB" || p === "FB" || p === "HB") return "RB";
  if (p === "WR") return "WR";
  if (p === "TE") return "TE";
  if (["DE", "DT", "LB", "OLB", "ILB", "MLB", "DL", "NT", "EDGE"].includes(p)) return "EDGE";
  if (["CB", "S", "SS", "FS", "DB", "SAF"].includes(p)) return "DB";
  return "";
}

interface NflNorms {
  /** Per row: per-game rates [passEpa, rushEpa, recEpa, pressure, coverage] after shrinking. */
  rate: number[][];
  /** Per row: season availability. */
  avail: number[];
  /** Per season and group: moments of pressure / coverage for z-scores. */
  def: Map<string, { mean: number; sd: number }>;
}

const nflCache = new WeakMap<PackIndex, NflNorms>();

const pressureOf = (r: PackRow) => rowStat(r, "sacks") + 0.5 * rowStat(r, "qbh") + 0.5 * rowStat(r, "tfl") + rowStat(r, "ff");
const coverageOf = (r: PackRow) => 2 * rowStat(r, "dint") + rowStat(r, "pd") + rowStat(r, "dtd");

export function nflNorms(index: PackIndex): NflNorms {
  const hit = nflCache.get(index);
  if (hit) return hit;
  const def = new Map<string, { mean: number; sd: number }>();
  for (const s of index.seasons) {
    const rows = (index.tsBySeason.get(s) ?? []).flatMap((t) => (index.byTeamSeason[t] ?? []).map((i) => row(index, i)));
    for (const [group, fn] of [["EDGE", pressureOf], ["DB", coverageOf]] as const) {
      const vals = rows
        .filter((r) => nflGroup(index.pack.players[r.p]?.p ?? "") === group && rowStat(r, "gp") >= 8)
        .map((r) => fn(r) / Math.max(1, rowStat(r, "gp")));
      const mean = vals.reduce((a, b) => a + b, 0) / Math.max(1, vals.length);
      const sd = Math.sqrt(vals.reduce((a, b) => a + (b - mean) * (b - mean), 0) / Math.max(1, vals.length)) || 1;
      def.set(`${s}-${group}`, { mean, sd });
    }
  }
  const gpByPlayerSeason = new Map<string, number>();
  for (const r of index.rows) {
    const key = `${r.p}-${teamSeason(index, r.ts).s}`;
    gpByPlayerSeason.set(key, (gpByPlayerSeason.get(key) ?? 0) + rowStat(r, "gp"));
  }
  const G0 = 3;
  const rate: number[][] = [];
  const avail: number[] = [];
  for (const r of index.rows) {
    const t = teamSeason(index, r.ts);
    const gp = Math.max(0, rowStat(r, "gp"));
    const g = Math.max(1, gp);
    const shrink = (v: number, prior: number) => (v * gp + prior * G0) / (gp + G0);
    const d1 = def.get(`${t.s}-EDGE`) ?? { mean: 0, sd: 1 };
    const d2 = def.get(`${t.s}-DB`) ?? { mean: 0, sd: 1 };
    rate.push([
      shrink(rowStat(r, "pepa") / g, -2),
      shrink(rowStat(r, "repa") / g, -0.3),
      shrink(rowStat(r, "wepa") / g, -0.2),
      shrink((pressureOf(r) / g - d1.mean) / d1.sd, -0.8),
      shrink((coverageOf(r) / g - d2.mean) / d2.sd, -0.8),
    ]);
    const seasonGp = gpByPlayerSeason.get(`${r.p}-${t.s}`) ?? gp;
    avail.push(clamp(seasonGp / Math.max(1, t.g), 0.25, 1));
  }
  const out = { rate, avail, def };
  nflCache.set(index, out);
  return out;
}

/** The roster slots a real team's core fills, by row index (−1 when nobody fits). */
export function nflCore(index: PackIndex, tsIdx: number): Record<"QB" | "RB" | "WR1" | "WR2" | "TE" | "FLEX" | "EDGE" | "DB", number> {
  const rows = (index.byTeamSeason[tsIdx] ?? []).map((i) => row(index, i));
  const grp = (r: PackRow) => nflGroup(index.pack.players[r.p]?.p ?? "");
  const top = (list: PackRow[], key: (r: PackRow) => number, skip: Set<number>) => {
    let best = -1;
    let bestV = -Infinity;
    for (const r of list) {
      if (skip.has(r.i)) continue;
      const v = key(r);
      if (v > bestV) {
        bestV = v;
        best = r.i;
      }
    }
    return best;
  };
  const used = new Set<number>();
  const take = (i: number) => {
    if (i >= 0) used.add(i);
    return i;
  };
  const QB = take(top(rows.filter((r) => grp(r) === "QB"), (r) => rowStat(r, "att"), used));
  const RB = take(top(rows.filter((r) => grp(r) === "RB"), (r) => rowStat(r, "car") + rowStat(r, "tgt"), used));
  const WR1 = take(top(rows.filter((r) => grp(r) === "WR"), (r) => rowStat(r, "tgt"), used));
  const WR2 = take(top(rows.filter((r) => grp(r) === "WR"), (r) => rowStat(r, "tgt"), used));
  const TE = take(top(rows.filter((r) => grp(r) === "TE"), (r) => rowStat(r, "tgt"), used));
  const FLEX = take(top(rows.filter((r) => ["RB", "WR", "TE"].includes(grp(r))), (r) => rowStat(r, "car") + rowStat(r, "tgt"), used));
  const EDGE = take(top(rows.filter((r) => grp(r) === "EDGE"), (r) => pressureOf(r), used));
  const DB = take(top(rows.filter((r) => grp(r) === "DB"), (r) => coverageOf(r), used));
  return { QB, RB, WR1, WR2, TE, FLEX, EDGE, DB };
}

const NFL_SLOT_ORDER = ["QB", "RB", "WR1", "WR2", "TE", "FLEX", "EDGE", "DB"] as const;

/** Per-game feature contribution of one row in one slot (no availability). */
function nflSlotFeatures(n: NflNorms, rowIdx: number, slot: string): number[] {
  const x = new Array<number>(NFL_DIMS).fill(0);
  const r = n.rate[rowIdx];
  if (!r) return x;
  if (slot === "QB") {
    x[0] = r[0] ?? 0;
    x[1] = r[1] ?? 0;
  } else if (slot === "RB") x[2] = (r[1] ?? 0) + (r[2] ?? 0);
  else if (slot === "WR1" || slot === "WR2") x[3] = (r[1] ?? 0) + (r[2] ?? 0);
  else if (slot === "TE" || slot === "FLEX") x[4] = (r[1] ?? 0) + (r[2] ?? 0);
  else if (slot === "EDGE") x[5] = r[3] ?? 0;
  else if (slot === "DB") x[5] = r[4] ?? 0;
  return x;
}

/** Features from slot → row (missing slots and absences use the replacement level). */
export function nflSlotsFeatures(index: PackIndex, model: StrengthModel, slots: Record<string, number>, present: Record<string, number>): number[] {
  const n = nflNorms(index);
  const x = new Array<number>(NFL_DIMS).fill(0);
  for (const slot of NFL_SLOT_ORDER) {
    const ri = slots[slot] ?? -1;
    const a = ri >= 0 ? (present[slot] ?? 1) : 0;
    const own = ri >= 0 ? nflSlotFeatures(n, ri, slot) : new Array<number>(NFL_DIMS).fill(0);
    const repl = model.replacement[slot] ?? new Array<number>(NFL_DIMS).fill(0);
    for (let k = 0; k < NFL_DIMS; k++) x[k] = (x[k] ?? 0) + a * (own[k] ?? 0) + (1 - a) * (repl[k] ?? 0);
  }
  return x;
}

export function nflAvailability(index: PackIndex, rowIdx: number): number {
  return nflNorms(index).avail[rowIdx] ?? 1;
}

/** Real team-season features: its core in each slot at real availability. */
export function nflTeamFeatures(index: PackIndex, model: StrengthModel, tsIdx: number): number[] {
  const core = nflCore(index, tsIdx);
  const present: Record<string, number> = {};
  for (const [slot, ri] of Object.entries(core)) present[slot] = ri >= 0 ? nflAvailability(index, ri) : 0;
  return nflSlotsFeatures(index, model, core, present);
}

// ---------- sport-neutral API ----------

/** Features of a real team-season. */
export function teamFeatures(index: PackIndex, tsIdx: number): number[] {
  return index.pack.sport === "nfl" ? nflTeamFeatures(index, index.pack.model, tsIdx) : hoopsTeamFeatures(index, tsIdx);
}

/** A real team-season's actual margin per game. */
export function actualMargin(index: PackIndex, tsIdx: number): number {
  const t = teamSeason(index, tsIdx);
  return t.g > 0 ? (t.pf - t.pa) / t.g : 0;
}

export function availability(index: PackIndex, rowIdx: number): number {
  return index.pack.sport === "nfl" ? nflAvailability(index, rowIdx) : hoopsAvailability(index, rowIdx);
}

export interface DraftedPlayer {
  slot: string;
  row: number;
}

/** Roster features with `present` per drafted player (1/0 for a game, availability for the expectation). */
export function rosterFeatures(index: PackIndex, roster: readonly DraftedPlayer[], present: readonly number[]): number[] {
  const model = index.pack.model;
  if (index.pack.sport === "nfl") {
    const slots: Record<string, number> = {};
    const pres: Record<string, number> = {};
    roster.forEach((d, i) => {
      slots[d.slot] = d.row;
      pres[d.slot] = present[i] ?? 1;
    });
    return nflSlotsFeatures(index, model, slots, pres);
  }
  // Basketball: starters first in slot order, sixth man last.
  const order = SPORT_GAMES[index.pack.sport].slots.map((s) => s.key);
  const sorted = roster
    .map((d, i) => ({ d, i }))
    .sort((a, b) => order.indexOf(a.d.slot) - order.indexOf(b.d.slot));
  return hoopsRosterFeatures(
    index,
    model,
    sorted.map((x) => x.d.row),
    sorted.map((x) => present[x.i] ?? 1),
  );
}

/** Expected margin per game of a drafted roster, coach included. */
export function rosterMargin(index: PackIndex, roster: readonly DraftedPlayer[], coach = ""): number {
  const present = roster.map((d) => availability(index, d.row));
  return marginFrom(index.pack.model, rosterFeatures(index, roster, present)) + (index.pack.model.coaches[coach] ?? 0);
}

/**
 * One player's standalone value: the margin he adds over replacement in his
 * best slot, at his availability. Drives OVR ratings, the chemistry meter and
 * the calibration bot.
 */
export function playerValue(index: PackIndex, rowIdx: number, slot?: string): number {
  const model = index.pack.model;
  if (index.pack.sport === "nfl") {
    const pos = nflGroup(index.pack.players[row(index, rowIdx).p]?.p ?? "");
    const s = slot ?? (pos === "WR" ? "WR1" : pos === "" ? "FLEX" : pos);
    const base = marginFrom(model, nflSlotsFeatures(index, model, {}, {}));
    const withHim = marginFrom(model, nflSlotsFeatures(index, model, { [s]: rowIdx }, { [s]: nflAvailability(index, rowIdx) }));
    return withHim - base;
  }
  const empty = marginFrom(model, hoopsRosterFeatures(index, model, [], []));
  const one = marginFrom(model, hoopsRosterFeatures(index, model, [rowIdx], [hoopsAvailability(index, rowIdx)]));
  return one - empty;
}

/** Linear (unsoftened) per-player value, used to rank seasons league-wide. */
export function seasonImpact(index: PackIndex, rowIdx: number): number {
  return playerValue(index, rowIdx);
}
