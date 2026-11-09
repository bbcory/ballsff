/**
 * Build-a-Player: spin a real player-season, take one of his skills into an
 * open slot, repeat, then play a season (or a career) as the player you built.
 * Skills are percentiles inside that player's own season, so a 2005 skill and
 * a 2025 skill mean the same thing. Seeded and replayable like Perfect Season.
 */
import { makeRng, mixSeed } from "./rng";
import { SPORT_GAMES, type GameSport } from "./sports";
import { player, row, rowStat, teamSeason, type PackIndex, type PackRow } from "./pack";
import { phi } from "./strength";
import { opponentPool } from "./season";
import { overall } from "./ratings";
import { actualMargin } from "./strength";

export interface SkillDef {
  key: string;
  label: string;
  /** Short unit shown with the raw number ("PTS/36", "YPA"). */
  unit: string;
  raw: (r: PackRow) => number;
  /** Lower raw is better (turnovers, interceptions). */
  low?: boolean;
  /** Decimals for the raw number. */
  dp: number;
}

export interface BuilderVersion {
  sport: GameSport;
  key: string;
  label: string;
  /** Who can be spun: real samples only, so every skill rating means something. */
  qualifies: (index: PackIndex, r: PackRow) => boolean;
  skills: SkillDef[];
}

const per36 = (stat: string) => (r: PackRow) => (rowStat(r, stat) * 36) / Math.max(1, rowStat(r, "min"));
const pergame = (stat: string) => (r: PackRow) => rowStat(r, stat) / Math.max(1, rowStat(r, "gp"));
const ratio = (a: string | ((r: PackRow) => number), b: string | ((r: PackRow) => number)) => (r: PackRow) => {
  const top = typeof a === "string" ? rowStat(r, a) : a(r);
  const bot = typeof b === "string" ? rowStat(r, b) : b(r);
  return bot > 0 ? top / bot : 0;
};

const BALLER_SKILLS: SkillDef[] = [
  { key: "scoring", label: "Scoring", unit: "PTS/36", raw: per36("pts"), dp: 1 },
  { key: "efficiency", label: "Efficiency", unit: "TS%", raw: (r) => rowStat(r, "pts") / Math.max(1, 2 * (rowStat(r, "fga") + 0.44 * rowStat(r, "fta"))) * 100, dp: 1 },
  { key: "three", label: "Three-Point", unit: "3PM/36", raw: per36("tpm"), dp: 1 },
  { key: "ft", label: "Free Throw", unit: "FT%", raw: (r) => (rowStat(r, "fta") >= 40 ? (rowStat(r, "ftm") / rowStat(r, "fta")) * 100 : 70), dp: 1 },
  { key: "playmaking", label: "Playmaking", unit: "AST/36", raw: per36("ast"), dp: 1 },
  { key: "security", label: "Ball Security", unit: "TOV/36", raw: per36("tov"), low: true, dp: 1 },
  { key: "boards", label: "Rebounding", unit: "REB/36", raw: (r) => ((rowStat(r, "orb") + rowStat(r, "drb")) * 36) / Math.max(1, rowStat(r, "min")), dp: 1 },
  { key: "steals", label: "Steals", unit: "STL/36", raw: per36("stl"), dp: 1 },
  { key: "blocks", label: "Blocks", unit: "BLK/36", raw: per36("blk"), dp: 1 },
  { key: "motor", label: "Motor", unit: "MPG", raw: ratio("min", "gp"), dp: 1 },
];

export const BUILDERS: BuilderVersion[] = [
  {
    sport: "nba",
    key: "baller",
    label: "Build a Baller",
    qualifies: (_i, r) => rowStat(r, "min") >= 600 && rowStat(r, "gp") >= 25,
    skills: BALLER_SKILLS,
  },
  {
    sport: "wnba",
    key: "baller",
    label: "Build a Baller",
    qualifies: (_i, r) => rowStat(r, "min") >= 300 && rowStat(r, "gp") >= 12,
    skills: BALLER_SKILLS,
  },
  {
    sport: "nfl",
    key: "qb",
    label: "Build a QB",
    qualifies: (i, r) => player(i, r.p).p === "QB" && rowStat(r, "att") >= 200,
    skills: [
      { key: "arm", label: "Arm", unit: "YDS/ATT", raw: ratio("pyd", "att"), dp: 2 },
      { key: "accuracy", label: "Accuracy", unit: "CMP%", raw: (r) => ratio("cmp", "att")(r) * 100, dp: 1 },
      { key: "deep", label: "Deep Ball", unit: "20+ /100 ATT", raw: (r) => ratio("p20", "att")(r) * 100, dp: 1 },
      { key: "touch", label: "TD Maker", unit: "TD%", raw: (r) => ratio("ptd", "att")(r) * 100, dp: 1 },
      { key: "decisions", label: "Decisions", unit: "INT%", raw: (r) => ratio("int", "att")(r) * 100, low: true, dp: 1 },
      { key: "pocket", label: "Pocket", unit: "SACK%", raw: (r) => (rowStat(r, "sk") / Math.max(1, rowStat(r, "att") + rowStat(r, "sk"))) * 100, low: true, dp: 1 },
      { key: "legs", label: "Legs", unit: "RUSH YDS/G", raw: pergame("ryd"), dp: 1 },
      { key: "iron", label: "Durability", unit: "GAMES", raw: (r) => rowStat(r, "gp"), dp: 0 },
    ],
  },
  {
    sport: "nfl",
    key: "rb",
    label: "Build a Back",
    qualifies: (i, r) => ["RB", "FB", "HB"].includes(player(i, r.p).p) && rowStat(r, "car") >= 100,
    skills: [
      { key: "vision", label: "Vision", unit: "YDS/CAR", raw: ratio("ryd", "car"), dp: 2 },
      { key: "power", label: "Power", unit: "TD/100 CAR", raw: (r) => ratio("rtd", "car")(r) * 100, dp: 1 },
      { key: "burst", label: "Burst", unit: "10+ RUNS%", raw: (r) => ratio("r10", "car")(r) * 100, dp: 1 },
      { key: "workhorse", label: "Workhorse", unit: "CAR/G", raw: pergame("car"), dp: 1 },
      { key: "hands", label: "Hands", unit: "REC/G", raw: pergame("rec"), dp: 1 },
      { key: "receiving", label: "Receiving", unit: "REC YDS/G", raw: pergame("wyd"), dp: 1 },
      { key: "security", label: "Ball Security", unit: "FUM/100 TCH", raw: (r) => (rowStat(r, "fl") / Math.max(1, rowStat(r, "car") + rowStat(r, "rec"))) * 100, low: true, dp: 2 },
      { key: "iron", label: "Durability", unit: "GAMES", raw: (r) => rowStat(r, "gp"), dp: 0 },
    ],
  },
  {
    sport: "nfl",
    key: "wr",
    label: "Build a Wideout",
    qualifies: (i, r) => ["WR", "TE"].includes(player(i, r.p).p) && rowStat(r, "tgt") >= 50,
    skills: [
      { key: "volume", label: "Route Volume", unit: "TGT/G", raw: pergame("tgt"), dp: 1 },
      { key: "hands", label: "Hands", unit: "CATCH%", raw: (r) => ratio("rec", "tgt")(r) * 100, dp: 1 },
      { key: "bigplay", label: "Big Play", unit: "20+ CATCH/G", raw: pergame("w20"), dp: 2 },
      { key: "ypc", label: "Speed", unit: "YDS/REC", raw: ratio("wyd", "rec"), dp: 1 },
      { key: "yac", label: "After the Catch", unit: "YAC/REC", raw: ratio("yac", "rec"), dp: 1 },
      { key: "scoring", label: "Red Zone", unit: "TD/100 TGT", raw: (r) => ratio("wtd", "tgt")(r) * 100, dp: 1 },
      { key: "security", label: "Ball Security", unit: "FUM/100 REC", raw: (r) => ratio("fl", "rec")(r) * 100, low: true, dp: 2 },
      { key: "iron", label: "Durability", unit: "GAMES", raw: (r) => rowStat(r, "gp"), dp: 0 },
    ],
  },
];

export function builderVersion(sport: GameSport, key: string): BuilderVersion | undefined {
  return BUILDERS.find((b) => b.sport === sport && b.key === key);
}

export function buildersFor(sport: GameSport): BuilderVersion[] {
  return BUILDERS.filter((b) => b.sport === sport);
}

// ---------- skill ratings ----------

interface SkillCache {
  pool: number[];
  /** Per pool row: percentile per skill (0–1) inside its season. */
  pct: Map<number, number[]>;
  /** Pooled raw values per skill, sorted ascending. */
  pooled: number[][];
}

const skillCaches = new WeakMap<PackIndex, Map<string, SkillCache>>();

export function skillCache(index: PackIndex, v: BuilderVersion): SkillCache {
  let byVersion = skillCaches.get(index);
  if (!byVersion) {
    byVersion = new Map();
    skillCaches.set(index, byVersion);
  }
  const hit = byVersion.get(v.key);
  if (hit) return hit;
  const pool = index.rows.filter((r) => v.qualifies(index, r)).map((r) => r.i);
  const bySeason = new Map<number, number[]>();
  for (const i of pool) {
    const s = teamSeason(index, row(index, i).ts).s;
    const list = bySeason.get(s) ?? [];
    list.push(i);
    bySeason.set(s, list);
  }
  const pct = new Map<number, number[]>();
  for (const i of pool) pct.set(i, []);
  v.skills.forEach((skill) => {
    for (const list of bySeason.values()) {
      const vals = list.map((i) => ({ i, x: skill.raw(row(index, i)) })).sort((a, b) => (skill.low ? b.x - a.x : a.x - b.x));
      vals.forEach((e, k) => {
        pct.get(e.i)?.push(vals.length > 1 ? k / (vals.length - 1) : 0.5);
      });
    }
  });
  const pooled = v.skills.map((skill) => pool.map((i) => skill.raw(row(index, i))).sort((a, b) => a - b));
  const out = { pool, pct, pooled };
  byVersion.set(v.key, out);
  return out;
}

/** 1–99 skill rating from a percentile. */
export const skillRating = (p: number) => Math.max(1, Math.min(99, Math.round(1 + 98 * p)));

export function rowSkills(index: PackIndex, v: BuilderVersion, rowIdx: number): number[] {
  return skillCache(index, v).pct.get(rowIdx) ?? v.skills.map(() => 0.5);
}

// ---------- the run ----------

/** Who the wheel can land on: "now" (the last five seasons), "classic" (before that), "all". */
export type BuilderPool = "now" | "classic" | "all";

export const BUILDER_POOLS: Array<{ key: BuilderPool; label: string }> = [
  { key: "now", label: "Now" },
  { key: "classic", label: "Classic" },
  { key: "all", label: "All-time" },
];

export interface BuilderConfig {
  sport: GameSport;
  version: string;
  seed: number;
  career: boolean;
  /** Player pool (missing on runs saved before pools existed: every qualifying season). */
  pool?: BuilderPool;
  /** Daily: same spins for everyone. */
  daily?: boolean;
}

export type BuilderAction = { t: "take"; skill: string } | { t: "pass" };

export interface BuilderState {
  config: BuilderConfig;
  spins: number;
  /** Row on the wheel (−1 when done). */
  board: number;
  /** skill key → { row, pct } */
  taken: Record<string, { row: number; pct: number }>;
  passes: number;
  dealt: number[];
  done: boolean;
}

export const BUILDER_PASSES = 3;

export class BuilderError extends Error {}

/** First season of the "now" builder pool (the last five seasons on record). */
export function builderNowFrom(index: PackIndex): number {
  return (index.seasons[index.seasons.length - 1] ?? 0) - 4;
}

const dealCaches = new WeakMap<PackIndex, Map<string, number[]>>();

/**
 * Seasons the wheel deals: qualifying seasons in the chosen era from players
 * people know (a starter-level season, 75+ OVR). Skill ratings still come from
 * every qualifying season, so a 60 is still a 60.
 */
export function dealPool(index: PackIndex, v: BuilderVersion, pool: BuilderPool | undefined): number[] {
  let m = dealCaches.get(index);
  if (!m) {
    m = new Map();
    dealCaches.set(index, m);
  }
  const key = `${v.key}:${pool ?? "legacy"}`;
  const hit = m.get(key);
  if (hit) return hit;
  const base = skillCache(index, v).pool;
  let out = base;
  if (pool) {
    const from = builderNowFrom(index);
    out = base.filter((i) => {
      const s = teamSeason(index, row(index, i).ts).s;
      if (pool === "now" && s < from) return false;
      if (pool === "classic" && s >= from) return false;
      return overall(index, i) >= 75;
    });
    if (out.length < 40) out = base;
  }
  m.set(key, out);
  return out;
}

function dealRow(index: PackIndex, v: BuilderVersion, state: BuilderState): number {
  const list = dealPool(index, v, state.config.pool);
  const rng = makeRng(mixSeed(state.config.seed, `bspin-${state.spins}`));
  const seenPlayers = new Set(state.dealt.map((i) => row(index, i).p));
  for (let tries = 0; tries < 60; tries++) {
    const pick = list[rng.int(list.length)] ?? -1;
    if (pick >= 0 && !seenPlayers.has(row(index, pick).p)) return pick;
  }
  return list[rng.int(list.length)] ?? -1;
}

export function startBuild(index: PackIndex, config: BuilderConfig): BuilderState {
  const v = builderVersion(config.sport, config.version);
  if (!v) throw new BuilderError("Unknown builder.");
  const s: BuilderState = { config, spins: 0, board: -1, taken: {}, passes: BUILDER_PASSES, dealt: [], done: false };
  return spinBuild(index, v, s);
}

function spinBuild(index: PackIndex, v: BuilderVersion, s: BuilderState): BuilderState {
  const board = dealRow(index, v, s);
  return { ...s, spins: s.spins + 1, board, dealt: [...s.dealt, board] };
}

export function applyBuild(index: PackIndex, state: BuilderState, action: BuilderAction): BuilderState {
  const v = builderVersion(state.config.sport, state.config.version);
  if (!v) throw new BuilderError("Unknown builder.");
  if (state.done) throw new BuilderError("This build is finished.");
  if (action.t === "pass") {
    if (state.passes <= 0) throw new BuilderError("No passes left.");
    return spinBuild(index, v, { ...state, passes: state.passes - 1 });
  }
  const k = v.skills.findIndex((sk) => sk.key === action.skill);
  if (k < 0) throw new BuilderError("Unknown skill.");
  if (state.taken[action.skill]) throw new BuilderError("That slot is already filled.");
  const pct = rowSkills(index, v, state.board)[k] ?? 0.5;
  const taken = { ...state.taken, [action.skill]: { row: state.board, pct } };
  if (Object.keys(taken).length >= v.skills.length) return { ...state, taken, board: -1, done: true };
  return spinBuild(index, v, { ...state, taken });
}

export function replayBuild(index: PackIndex, config: BuilderConfig, actions: readonly BuilderAction[]): BuilderState {
  let s = startBuild(index, config);
  for (const a of actions) s = applyBuild(index, s, a);
  return s;
}

// ---------- the result ----------

export interface BuiltSeason {
  year: number;
  /** Stat line label → value. */
  line: Array<{ label: string; value: string }>;
  rating: number;
  wins: number;
  losses: number;
  awards: string[];
}

export interface BuildResult {
  overall: number;
  skills: Array<{ key: string; label: string; rating: number; from: number }>;
  season: BuiltSeason;
  career: BuiltSeason[] | null;
  /** Closest real player-season. */
  comp: number;
  compScore: number;
  verdict: string;
}

function quant(sorted: readonly number[], p: number): number {
  if (!sorted.length) return 0;
  const pos = (sorted.length - 1) * Math.max(0, Math.min(1, p));
  const i = Math.floor(pos);
  const a = sorted[i] ?? 0;
  const b = sorted[Math.min(sorted.length - 1, i + 1)] ?? a;
  return a + (b - a) * (pos - i);
}

/** Raw stat for a built skill at a percentile (pooled across seasons, so it reads era-neutral). */
function rawAt(cache: SkillCache, v: BuilderVersion, k: number, p: number): number {
  const skill = v.skills[k];
  const sorted = cache.pooled[k] ?? [];
  return quant(sorted, skill?.low ? 1 - p : p);
}

/** Overall 40–99 from skill percentiles: weighted by how much each skill separates good seasons (fitted from the pool). */
function overallFrom(weights: readonly number[], p: readonly number[]): number {
  let s = 0;
  let w = 0;
  weights.forEach((wk, k) => {
    s += wk * (p[k] ?? 0.5);
    w += wk;
  });
  const avg = w > 0 ? s / w : 0.5;
  return Math.max(40, Math.min(99, Math.round(40 + 59 * Math.pow(avg, 0.9))));
}

const weightCache = new WeakMap<PackIndex, Map<string, number[]>>();

/** How strongly each skill tracks the player's real value (correlation, floored), computed from the pool. */
export function skillWeights(index: PackIndex, v: BuilderVersion, values: readonly number[]): number[] {
  let m = weightCache.get(index);
  if (!m) {
    m = new Map();
    weightCache.set(index, m);
  }
  const hit = m.get(v.key);
  if (hit) return hit;
  const cache = skillCache(index, v);
  const ys = cache.pool.map((i) => values[i] ?? 0);
  const my = ys.reduce((a, b) => a + b, 0) / Math.max(1, ys.length);
  const out = v.skills.map((_, k) => {
    const xs = cache.pool.map((i) => cache.pct.get(i)?.[k] ?? 0.5);
    const mx = xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
    let sxy = 0;
    let sxx = 0;
    let syy = 0;
    xs.forEach((x, j) => {
      const dx = x - mx;
      const dy = (ys[j] ?? 0) - my;
      sxy += dx * dy;
      sxx += dx * dx;
      syy += dy * dy;
    });
    const r = sxx > 0 && syy > 0 ? sxy / Math.sqrt(sxx * syy) : 0;
    return Math.max(0.15, r);
  });
  m.set(v.key, out);
  return out;
}

function nearest(index: PackIndex, v: BuilderVersion, p: readonly number[]): { row: number; score: number } {
  const cache = skillCache(index, v);
  let best = -1;
  let bestD = Infinity;
  for (const i of cache.pool) {
    const q = cache.pct.get(i) ?? [];
    let d = 0;
    for (let k = 0; k < p.length; k++) {
      const x = (p[k] ?? 0) - (q[k] ?? 0);
      d += x * x;
    }
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  const score = Math.max(0, Math.round(100 - Math.sqrt(bestD / Math.max(1, p.length)) * 200));
  return { row: best, score };
}

/** Stat line for a sport from built percentiles (scaled by a career-year factor). */
function seasonLine(index: PackIndex, v: BuilderVersion, p: readonly number[], factor: number, rng: ReturnType<typeof makeRng>): { line: Array<{ label: string; value: string }>; headline: number; games: number } {
  const cache = skillCache(index, v);
  const at = (key: string) => {
    const k = v.skills.findIndex((s) => s.key === key);
    const base = k >= 0 ? (p[k] ?? 0.5) : 0.5;
    const shift = (factor - 1) * 0.5 + (rng.next() - 0.5) * 0.06;
    const skill = v.skills[k];
    const pp = Math.max(0, Math.min(1, base + (skill?.low ? -shift : shift)));
    return k >= 0 ? rawAt(cache, v, k, pp) : 0;
  };
  const f1 = (x: number) => x.toFixed(1);
  if (v.sport !== "nfl") {
    const seasonGames = SPORT_GAMES[v.sport].seasonGames;
    const mpg = Math.min(40, at("motor"));
    const scale = mpg / 36;
    const games = Math.max(10, Math.round(seasonGames * Math.min(1, 0.72 + 0.28 * (p[9] ?? 0.5)) * Math.min(1, factor + 0.1)));
    const ppg = at("scoring") * scale;
    return {
      games,
      headline: ppg,
      line: [
        { label: "PPG", value: f1(ppg) },
        { label: "RPG", value: f1(at("boards") * scale) },
        { label: "APG", value: f1(at("playmaking") * scale) },
        { label: "SPG", value: f1(at("steals") * scale) },
        { label: "BPG", value: f1(at("blocks") * scale) },
        { label: "3PM", value: f1(at("three") * scale) },
        { label: "TS%", value: f1(at("efficiency")) },
        { label: "FT%", value: f1(at("ft")) },
        { label: "MPG", value: f1(mpg) },
        { label: "GP", value: String(games) },
      ],
    };
  }
  const games = Math.max(4, Math.min(17, Math.round(at("iron") * Math.min(1, factor + 0.15))));
  if (v.key === "qb") {
    const att = 34 * games;
    const yds = Math.round(att * at("arm"));
    const td = Math.round((att * at("touch")) / 100);
    const ints = Math.round((att * at("decisions")) / 100);
    const cmp = (att * at("accuracy")) / 100;
    const rush = Math.round(at("legs") * games);
    return {
      games,
      headline: yds,
      line: [
        { label: "YDS", value: yds.toLocaleString("en-US") },
        { label: "TD", value: String(td) },
        { label: "INT", value: String(ints) },
        { label: "CMP%", value: f1((cmp / att) * 100) },
        { label: "Y/A", value: (yds / att).toFixed(1) },
        { label: "RUSH", value: String(rush) },
        { label: "GP", value: String(games) },
      ],
    };
  }
  if (v.key === "rb") {
    const car = Math.round(at("workhorse") * games);
    const yds = Math.round(car * at("vision"));
    const td = Math.round((car * at("power")) / 100);
    const rec = Math.round(at("hands") * games);
    const ryds = Math.round(at("receiving") * games);
    return {
      games,
      headline: yds,
      line: [
        { label: "RUSH YDS", value: yds.toLocaleString("en-US") },
        { label: "Y/C", value: (yds / Math.max(1, car)).toFixed(1) },
        { label: "TD", value: String(td) },
        { label: "REC", value: String(rec) },
        { label: "REC YDS", value: String(ryds) },
        { label: "GP", value: String(games) },
      ],
    };
  }
  const tgt = Math.round(at("volume") * games);
  const rec = Math.round((tgt * at("hands")) / 100);
  const yds = Math.round(rec * at("ypc"));
  const td = Math.round((tgt * at("scoring")) / 100);
  return {
    games,
    headline: yds,
    line: [
      { label: "REC", value: String(rec) },
      { label: "YDS", value: yds.toLocaleString("en-US") },
      { label: "TD", value: String(td) },
      { label: "Y/R", value: (yds / Math.max(1, rec)).toFixed(1) },
      { label: "TGT", value: String(tgt) },
      { label: "GP", value: String(games) },
    ],
  };
}

/** Typical league-leading headline number (average of each season's best), for titles. */
function leaderMark(index: PackIndex, v: BuilderVersion): number {
  const cache = skillCache(index, v);
  const bySeason = new Map<number, number>();
  for (const i of cache.pool) {
    const r = row(index, i);
    const s = teamSeason(index, r.ts).s;
    let h: number;
    if (v.sport !== "nfl") h = rowStat(r, "pts") / Math.max(1, rowStat(r, "gp"));
    else if (v.key === "qb") h = rowStat(r, "pyd");
    else if (v.key === "rb") h = rowStat(r, "ryd");
    else h = rowStat(r, "wyd");
    bySeason.set(s, Math.max(bySeason.get(s) ?? 0, h));
  }
  const list = [...bySeason.values()];
  return list.reduce((a, b) => a + b, 0) / Math.max(1, list.length);
}

/** Finish a build: season (and career), awards, closest comparison. */
export function finishBuild(index: PackIndex, state: BuilderState, values: readonly number[]): BuildResult {
  const v = builderVersion(state.config.sport, state.config.version);
  if (!v || !state.done) throw new BuilderError("The build isn't finished.");
  const p = v.skills.map((s) => state.taken[s.key]?.pct ?? 0.5);
  const weights = skillWeights(index, v, values);
  const ovr = overallFrom(weights, p);
  const rng = makeRng(mixSeed(state.config.seed, "build-result"));
  const cfg = SPORT_GAMES[v.sport];
  const pool = opponentPool(index);
  const leader = leaderMark(index, v);
  const season = (year: number, factor: number): BuiltSeason => {
    const sl = seasonLine(index, v, p, factor, rng);
    const rating = Math.max(40, Math.min(99, Math.round(ovr + (factor - 1) * 40)));
    // An average team with this player: margin grows with his rating above an average starter (70).
    const m = ((rating - 70) / 29) * (v.sport === "nfl" ? (v.key === "qb" ? 9 : 3.5) : 9);
    let wp = 0;
    for (const o of pool) wp += phi((m - actualMargin(index, o)) / cfg.sigma);
    const wins = Math.round((wp / Math.max(1, pool.length)) * cfg.seasonGames);
    const awards: string[] = [];
    const big = v.sport === "nfl" ? (v.key === "qb" ? "MVP" : "Offensive Player of the Year") : "MVP";
    if (rating >= 95 && wins >= cfg.seasonGames * 0.62) awards.push(big);
    if (rating >= 93) awards.push(v.sport === "nfl" ? "1st-team All-Pro" : "All-League 1st team");
    else if (rating >= 88) awards.push(v.sport === "nfl" ? "Pro Bowl" : "All-League 2nd team");
    else if (rating >= 84) awards.push(v.sport === "nfl" ? "Pro Bowl" : "All-Star");
    if (sl.headline >= leader * 0.97) awards.push(v.sport === "nfl" ? (v.key === "qb" ? "Passing title" : v.key === "rb" ? "Rushing title" : "Receiving title") : "Scoring title");
    return { year, line: sl.line, rating, wins, losses: cfg.seasonGames - wins, awards };
  };
  const prime = season(1, 1);
  let career: BuiltSeason[] | null = null;
  if (state.config.career) {
    career = [];
    // Rise to a prime around year 5–8, then decline; noise per season.
    for (let y = 1; y <= 15; y++) {
      const curve = y <= 6 ? 0.82 + 0.03 * y : y <= 9 ? 1 : 1 - 0.035 * (y - 9) - (y > 12 ? 0.03 * (y - 12) : 0);
      career.push(season(y, curve + (rng.next() - 0.5) * 0.04));
    }
  }
  const { row: comp, score } = nearest(index, v, p);
  const hofPoints = career ? career.reduce((n, s) => n + Math.max(0, s.rating - 80) + s.awards.length * 4, 0) : 0;
  const verdict = career
    ? hofPoints >= 140
      ? "First-ballot Hall of Famer"
      : hofPoints >= 90
        ? "Hall of Famer"
        : hofPoints >= 45
          ? "Hall of Very Good"
          : "Solid career"
    : ovr >= 95
      ? "Generational"
      : ovr >= 90
        ? "Superstar"
        : ovr >= 84
          ? "All-Star"
          : ovr >= 76
            ? "Starter"
            : "Role player";
  return {
    overall: ovr,
    skills: v.skills.map((s, k) => ({ key: s.key, label: s.label, rating: skillRating(p[k] ?? 0.5), from: state.taken[s.key]?.row ?? -1 })),
    season: prime,
    career,
    comp,
    compScore: score,
    verdict,
  };
}

export function rawSkillText(index: PackIndex, v: BuilderVersion, rowIdx: number, k: number): string {
  const skill = v.skills[k];
  if (!skill) return "";
  return skill.raw(row(index, rowIdx)).toFixed(skill.dp);
}

/** The seven-game series between two builds (1v1). */
export function duelSeries(seed: number, a: number, b: number): { games: Array<{ a: number; b: number }>; winsA: number; winsB: number } {
  const rng = makeRng(mixSeed(seed, "duel-series"));
  const games: Array<{ a: number; b: number }> = [];
  let wa = 0;
  let wb = 0;
  let g = 0;
  while (wa < 4 && wb < 4) {
    const edge = (a - b) * 0.9 + (g % 2 === 0 ? 1.5 : -1.5);
    let s = 0;
    for (let i = 0; i < 12; i++) s += rng.next();
    const margin = edge + 11 * (s - 6);
    const total = 210 + 14 * (rng.next() - 0.5);
    let pa = Math.round((total + margin) / 2);
    let pb = Math.round((total - margin) / 2);
    if (pa === pb) {
      if (margin >= 0) pa++;
      else pb++;
    }
    games.push({ a: pa, b: pb });
    if (pa > pb) wa++;
    else wb++;
    g++;
  }
  return { games, winsA: wa, winsB: wb };
}
