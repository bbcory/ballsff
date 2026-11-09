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

import { clamp, marginFrom, moments, phi, rawMargin, soften, type Moments } from "./math";
import { HOCKEY_FEATURES, hockeyAvailability, hockeyPlayerValue, hockeyRosterFeatures, hockeyTeamFeatures } from "./strength-hockey";
import { BASEBALL_FEATURES, baseballAvailability, baseballPlayerValue, baseballRosterFeatures, baseballTeamFeatures } from "./strength-baseball";

export { marginFrom, phi, rawMargin, soften, HOCKEY_FEATURES, BASEBALL_FEATURES };

// ---------- basketball (NBA, WNBA) ----------

/**
 * Scoring counts points above what a replacement-level player would score on
 * the same possessions (shots, free-throw trips and turnovers), so carrying an
 * offense at a good clip is worth a lot and empty volume isn't. Fouls and raw
 * turnovers are not separate features: low counts mostly mean a player rarely
 * has the ball or rarely defends anyone.
 *
 * A drafted player brings his real minutes per game, not per-36 numbers
 * stretched to starter minutes, so a 20-minute specialist can't pass for a
 * 37-minute star; the rest of the game goes to replacement-level bench.
 */
export const HOOPS_FEATURES = ["scoring", "tpm", "ast", "orb", "drb", "stl", "blk"] as const;
const HOOPS_DIMS = HOOPS_FEATURES.length;

/** Possessions a player used: shots, trips to the line, turnovers. */
const usedOf = (r: PackRow) => rowStat(r, "fga") + 0.44 * rowStat(r, "fta") + rowStat(r, "tov");

/** Per-36 rates for one row (before norming). */
function hoopsRates(r: PackRow, lgPpp: number, pace: number): number[] {
  const min = Math.max(1, rowStat(r, "min"));
  const per = (36 / min) * pace;
  return [
    (rowStat(r, "pts") - REPLACEMENT_PPP * lgPpp * usedOf(r)) * per,
    rowStat(r, "tpm") * per,
    rowStat(r, "ast") * per,
    rowStat(r, "orb") * per,
    rowStat(r, "drb") * per,
    rowStat(r, "stl") * per,
    rowStat(r, "blk") * per,
  ];
}

/** A replacement-level scorer gets this share of the league's points per possession used. */
const REPLACEMENT_PPP = 0.88;

interface HoopsNorms {
  /** Per season: league points per possession used, moments of qualified rates. */
  season: Map<number, { lgPpp: number; m: Moments }>;
  /** Profile (z vector) per row. */
  z: number[][];
  /** Season games played per row's player-season (all teams). */
  seasonGp: number[];
  /** Max regular-season games per season. */
  seasonLen: Map<number, number>;
}

const hoopsCache = new WeakMap<PackIndex, HoopsNorms>();

function hoopsShape(sport: GameSport) {
  // College and the WNBA play 40-minute games.
  const wnba = sport === "wnba" || sport === "ncaam" || sport === "ncaaw";
  return { gameMin: wnba ? 200 : 240, qualify: wnba ? 250 : 500, shrink: wnba ? 150 : 300, starter: wnba ? 34 : 38, sixth: wnba ? 26 : 30, period: wnba ? 40 : 48 };
}

export function hoopsNorms(index: PackIndex): HoopsNorms {
  const hit = hoopsCache.get(index);
  if (hit) return hit;
  const shape = hoopsShape(index.pack.sport);
  const season = new Map<number, { lgPpp: number; m: Moments }>();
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
    let used = 0;
    for (const r of rows) {
      pts += rowStat(r, "pts");
      used += usedOf(r);
    }
    const lgPpp = used > 0 ? pts / used : 1;
    const qualified = rows.filter((r) => rowStat(r, "min") >= shape.qualify);
    const use = qualified.length >= 40 ? qualified : rows.filter((r) => rowStat(r, "min") > 0);
    const m = moments(use.map((r) => hoopsRates(r, lgPpp, paceFactor.get(r.ts) ?? 1)), use.map((r) => rowStat(r, "min")), HOOPS_DIMS);
    season.set(s, { lgPpp, m });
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
    const rates = hoopsRates(r, ns?.lgPpp ?? 1, paceFactor.get(r.ts) ?? 1);
    const zr: number[] = [];
    for (let k = 0; k < HOOPS_DIMS; k++) {
      const mean = ns?.m.mean[k] ?? 0;
      const sd = ns?.m.sd[k] ?? 1;
      // Small samples shrink toward a bench-level prior (0.6 sd below average).
      const prior = mean - 0.6 * sd;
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

/**
 * College packs add one feature: schedule strength. A player's box score
 * against a weak schedule overstates him, so every player carries his team's
 * schedule strength (opponents' average rating), weighted like his box score.
 */
const usesSos = (index: PackIndex) => index.pack.model.features.length > HOOPS_DIMS;

/** Real team-season features: every player's profile weighted by his share of the team's minutes. */
export function hoopsTeamFeatures(index: PackIndex, tsIdx: number): number[] {
  const n = hoopsNorms(index);
  const shape = hoopsShape(index.pack.sport);
  const t = teamSeason(index, tsIdx);
  const total = Math.max(1, t.g * shape.gameMin);
  const x = new Array<number>(HOOPS_DIMS).fill(0);
  let used = 0;
  for (const ri of index.byTeamSeason[tsIdx] ?? []) {
    const share = (5 * rowStat(row(index, ri), "min")) / total;
    used += share;
    const z = n.z[ri] ?? [];
    for (let k = 0; k < HOOPS_DIMS; k++) x[k] = (x[k] ?? 0) + share * (z[k] ?? 0);
  }
  if (usesSos(index)) x.push(used * (t.sos ?? 0));
  return x;
}

/** Share of a season a player was available (all teams), floored so one injury doesn't zero him. */
export function hoopsAvailability(index: PackIndex, rowIdx: number): number {
  const n = hoopsNorms(index);
  const s = teamSeason(index, row(index, rowIdx).ts).s;
  return clamp((n.seasonGp[rowIdx] ?? 0) / (n.seasonLen.get(s) ?? 82), 0.35, 1);
}

/** Minutes per game a drafted player gets: his real average, capped at a heavy starter's load (sixth man: a heavy bench load). */
export function hoopsMinutes(index: PackIndex, rowIdx: number, starter: boolean): number {
  const shape = hoopsShape(index.pack.sport);
  const r = row(index, rowIdx);
  const mpg = rowStat(r, "min") / Math.max(1, rowStat(r, "gp"));
  return Math.min(mpg, starter ? shape.starter : shape.sixth);
}

/**
 * Drafted roster features. Each drafted player plays his own minutes per game
 * (see hoopsMinutes), the rest of the 5 × game minutes go to replacement-level
 * bench. `present[i]` is 1/0 for a sim game or the availability for the expectation.
 */
export function hoopsRosterFeatures(index: PackIndex, model: StrengthModel, rowIdxs: readonly number[], present: readonly number[]): number[] {
  const n = hoopsNorms(index);
  const shape = hoopsShape(index.pack.sport);
  const bench = model.replacement["bench"] ?? new Array<number>(HOOPS_DIMS).fill(-0.6);
  const x = new Array<number>(HOOPS_DIMS).fill(0);
  let used = 0;
  rowIdxs.forEach((ri, i) => {
    const mins = hoopsMinutes(index, ri, i < 5);
    const share = (mins / shape.period) * (present[i] ?? 1);
    used += share;
    const z = n.z[ri] ?? [];
    for (let k = 0; k < HOOPS_DIMS; k++) x[k] = (x[k] ?? 0) + share * (z[k] ?? 0);
  });
  const rest = Math.max(0, 5 - used);
  for (let k = 0; k < HOOPS_DIMS; k++) x[k] = (x[k] ?? 0) + rest * (bench[k] ?? 0);
  if (usesSos(index)) {
    // Drafted players bring their own team's schedule; the bench is an average one.
    let sos = 0;
    rowIdxs.forEach((ri, i) => {
      const mins = hoopsMinutes(index, ri, i < 5);
      sos += (mins / shape.period) * (present[i] ?? 1) * (teamSeason(index, row(index, ri).ts).sos ?? 0);
    });
    x.push(sos);
  }
  return x;
}

// ---------- football (NFL, college) ----------

export const NFL_FEATURES = ["qbPass", "qbRush", "rb", "wr", "teFlex", "defense"] as const;
const NFL_DIMS = NFL_FEATURES.length;

/** Position group of a pack position code ("DEF" is a college team's defense as one unit). */
export function nflGroup(pos: string): "QB" | "RB" | "WR" | "TE" | "EDGE" | "DB" | "DEF" | "" {
  const p = pos.toUpperCase();
  if (p === "DEF") return "DEF";
  if (p === "QB") return "QB";
  if (p === "RB" || p === "FB" || p === "HB") return "RB";
  if (p === "WR") return "WR";
  if (p === "TE") return "TE";
  if (["DE", "DT", "LB", "OLB", "ILB", "MLB", "DL", "NT", "EDGE"].includes(p)) return "EDGE";
  if (["CB", "S", "SS", "FS", "DB", "SAF"].includes(p)) return "DB";
  return "";
}

interface NflNorms {
  /** Per row: per-game rates [passEpa, rushEpa, recEpa, pressure, coverage, defense unit] after shrinking. */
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
      rowStat(r, "dunit") / g,
    ]);
    const seasonGp = gpByPlayerSeason.get(`${r.p}-${t.s}`) ?? gp;
    avail.push(clamp(seasonGp / Math.max(1, t.g), 0.25, 1));
  }
  const out = { rate, avail, def };
  nflCache.set(index, out);
  return out;
}

/** The roster slots a real team's core fills, by row index (−1 when nobody fits). */
export function nflCore(index: PackIndex, tsIdx: number): Record<string, number> {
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
  // College box scores have no targets; catches stand in for them there.
  const looks = (r: PackRow) => (rowStat(r, "tgt") > 0 ? rowStat(r, "tgt") : rowStat(r, "rec"));
  const touches = (r: PackRow) => rowStat(r, "car") + looks(r);
  const out: Record<string, number> = {};
  for (const slot of footballSlots(index.pack.sport)) {
    if (slot === "QB") out[slot] = take(top(rows.filter((r) => grp(r) === "QB"), (r) => rowStat(r, "att"), used));
    else if (slot === "RB") out[slot] = take(top(rows.filter((r) => grp(r) === "RB"), touches, used));
    else if (slot.startsWith("WR")) out[slot] = take(top(rows.filter((r) => grp(r) === "WR"), looks, used));
    else if (slot === "TE") out[slot] = take(top(rows.filter((r) => grp(r) === "TE"), looks, used));
    else if (slot === "FLEX") out[slot] = take(top(rows.filter((r) => ["RB", "WR", "TE"].includes(grp(r))), touches, used));
    else if (slot === "EDGE") out[slot] = take(top(rows.filter((r) => grp(r) === "EDGE"), (r) => pressureOf(r), used));
    else if (slot === "DB") out[slot] = take(top(rows.filter((r) => grp(r) === "DB"), (r) => coverageOf(r), used));
    else if (slot === "DEF") out[slot] = take(top(rows.filter((r) => grp(r) === "DEF"), (r) => rowStat(r, "gp"), used));
  }
  return out;
}

/** Slot keys of a football sport, in order. */
export function footballSlots(sport: GameSport): string[] {
  return SPORT_GAMES[sport].slots.map((s) => s.key);
}

/** Per-game feature contribution of one row in one slot (no availability). */
export function nflSlotFeatures(n: NflNorms, rowIdx: number, slot: string): number[] {
  const x = new Array<number>(NFL_DIMS).fill(0);
  const r = n.rate[rowIdx];
  if (!r) return x;
  if (slot === "QB") {
    x[0] = r[0] ?? 0;
    x[1] = r[1] ?? 0;
  } else if (slot === "RB") x[2] = (r[1] ?? 0) + (r[2] ?? 0);
  else if (slot.startsWith("WR")) x[3] = (r[1] ?? 0) + (r[2] ?? 0);
  else if (slot === "TE" || slot === "FLEX") x[4] = (r[1] ?? 0) + (r[2] ?? 0);
  else if (slot === "EDGE") x[5] = r[3] ?? 0;
  else if (slot === "DB") x[5] = r[4] ?? 0;
  else if (slot === "DEF") x[5] = r[5] ?? 0;
  return x;
}

/** Features from slot → row (missing slots and absences use the replacement level). */
export function nflSlotsFeatures(index: PackIndex, model: StrengthModel, slots: Record<string, number>, present: Record<string, number>): number[] {
  const n = nflNorms(index);
  const x = new Array<number>(NFL_DIMS).fill(0);
  for (const slot of footballSlots(index.pack.sport)) {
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

const familyOfIndex = (index: PackIndex) => SPORT_GAMES[index.pack.sport].family;

/** Feature names of a sport family. */
export function featuresOf(sport: GameSport): readonly string[] {
  const f = SPORT_GAMES[sport].family;
  if (sport === "ncaam" || sport === "ncaaw") return [...HOOPS_FEATURES, "sos"];
  return f === "football" ? NFL_FEATURES : f === "hockey" ? HOCKEY_FEATURES : f === "baseball" ? BASEBALL_FEATURES : HOOPS_FEATURES;
}

/** Features of a real team-season. */
export function teamFeatures(index: PackIndex, tsIdx: number): number[] {
  switch (familyOfIndex(index)) {
    case "football":
      return nflTeamFeatures(index, index.pack.model, tsIdx);
    case "hockey":
      return hockeyTeamFeatures(index, tsIdx);
    case "baseball":
      return baseballTeamFeatures(index, tsIdx);
    default:
      return hoopsTeamFeatures(index, tsIdx);
  }
}

/** A real team-season's margin per game (schedule-adjusted where the pack has a rating, as in college). */
export function actualMargin(index: PackIndex, tsIdx: number): number {
  const t = teamSeason(index, tsIdx);
  if (t.r !== undefined) return t.r;
  return t.g > 0 ? (t.pf - t.pa) / t.g : 0;
}

export function availability(index: PackIndex, rowIdx: number): number {
  switch (familyOfIndex(index)) {
    case "football":
      return nflAvailability(index, rowIdx);
    case "hockey":
      return hockeyAvailability(index, rowIdx);
    case "baseball":
      return baseballAvailability(index, rowIdx);
    default:
      return hoopsAvailability(index, rowIdx);
  }
}

export interface DraftedPlayer {
  slot: string;
  row: number;
}

/** Roster features with `present` per drafted player (1/0 for a game, availability for the expectation). */
export function rosterFeatures(index: PackIndex, roster: readonly DraftedPlayer[], present: readonly number[]): number[] {
  const model = index.pack.model;
  const family = familyOfIndex(index);
  if (family === "football") {
    const slots: Record<string, number> = {};
    const pres: Record<string, number> = {};
    roster.forEach((d, i) => {
      slots[d.slot] = d.row;
      pres[d.slot] = present[i] ?? 1;
    });
    return nflSlotsFeatures(index, model, slots, pres);
  }
  if (family === "baseball") return baseballRosterFeatures(index, model, roster, present);
  // Basketball and hockey: slot order (starters first, sixth man last; goalie last).
  const order = SPORT_GAMES[index.pack.sport].slots.map((s) => s.key);
  const sorted = roster
    .map((d, i) => ({ d, i }))
    .sort((a, b) => order.indexOf(a.d.slot) - order.indexOf(b.d.slot));
  const rows = sorted.map((x) => x.d.row);
  const pres = sorted.map((x) => present[x.i] ?? 1);
  return family === "hockey" ? hockeyRosterFeatures(index, model, rows, pres) : hoopsRosterFeatures(index, model, rows, pres);
}

/** Expected margin per game of a drafted roster, coach included. */
export function rosterMargin(index: PackIndex, roster: readonly DraftedPlayer[], coach = ""): number {
  const present = roster.map((d) => availability(index, d.row));
  return marginFrom(index.pack.model, rosterFeatures(index, roster, present)) + (index.pack.model.coaches[coach] ?? 0);
}

/**
 * One player's standalone value: the margin he adds over replacement in his
 * natural slot, at his availability (or fully healthy). Drives OVR ratings,
 * prices and the calibration bot.
 */
export function playerValue(index: PackIndex, rowIdx: number, slot?: string, healthy = false): number {
  const model = index.pack.model;
  const family = familyOfIndex(index);
  if (family === "football") {
    const pos = nflGroup(index.pack.players[row(index, rowIdx).p]?.p ?? "");
    const s = slot ?? (pos === "WR" ? "WR1" : pos === "" ? "FLEX" : pos);
    const base = marginFrom(model, nflSlotsFeatures(index, model, {}, {}));
    const withHim = marginFrom(model, nflSlotsFeatures(index, model, { [s]: rowIdx }, { [s]: healthy ? 1 : nflAvailability(index, rowIdx) }));
    return withHim - base;
  }
  if (family === "hockey") return hockeyPlayerValue(index, rowIdx, healthy);
  if (family === "baseball") return baseballPlayerValue(index, rowIdx, healthy, slot);
  const empty = marginFrom(model, hoopsRosterFeatures(index, model, [], []));
  const one = marginFrom(model, hoopsRosterFeatures(index, model, [rowIdx], [healthy ? 1 : hoopsAvailability(index, rowIdx)]));
  return one - empty;
}

/** How good a player-season was when he played (no availability discount): the number behind OVR. */
export function playerQuality(index: PackIndex, rowIdx: number): number {
  return playerValue(index, rowIdx, undefined, true);
}

/** Linear (unsoftened) per-player value, used to rank seasons league-wide. */
export function seasonImpact(index: PackIndex, rowIdx: number): number {
  return playerValue(index, rowIdx);
}
