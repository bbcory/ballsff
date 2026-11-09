/**
 * Fitting and calibration for the Games packs (offline only). Shared by
 * build.ts (fresh packs from raw data) and refit.ts (new model on a built pack).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { indexPack, rowStat, type GamesPack, type StrengthModel } from "../../src/lib/games/pack";
import { HOOPS_FEATURES, NFL_FEATURES, actualMargin, hoopsNorms, nflCore, nflNorms, nflSlotFeatures, phi, rawMargin, teamFeatures } from "../../src/lib/games/strength";
import { hockeyReplacement } from "../../src/lib/games/strength-hockey";
import { baseballReplacement } from "../../src/lib/games/strength-baseball";
import { botRun, finishRun } from "../../src/lib/games/perfect";
import { SPORT_GAMES, type GameSport } from "../../src/lib/games/sports";

/** Perfect-season rate a sharp drafter should hit (Classic, regular season). */
export const TARGETS: Record<GameSport, number> = { nba: 1 / 150, wnba: 1 / 120, nfl: 1 / 25, ncaaf: 1 / 20, ncaam: 1 / 60, ncaaw: 1 / 40, nhl: 1 / 150, mlb: 1 / 200 };

const log = (...a: unknown[]) => console.log(...a);
const round = (x: number, d = 4) => Math.round(x * 10 ** d) / 10 ** d;

/** Solve (XᵀX + λI) w = Xᵀy by Gaussian elimination (first column is the intercept, not penalised). */
export function ridge(X: number[][], y: number[], lambda: number): number[] {
  const d = (X[0] ?? []).length;
  const A = Array.from({ length: d }, () => new Array<number>(d).fill(0));
  const b = new Array<number>(d).fill(0);
  X.forEach((row, i) => {
    for (let a = 0; a < d; a++) {
      b[a]! += row[a]! * y[i]!;
      for (let c = 0; c < d; c++) A[a]![c]! += row[a]! * row[c]!;
    }
  });
  for (let a = 1; a < d; a++) A[a]![a]! += lambda;
  // Gaussian elimination with partial pivoting.
  for (let c = 0; c < d; c++) {
    let p = c;
    for (let r = c + 1; r < d; r++) if (Math.abs(A[r]![c]!) > Math.abs(A[p]![c]!)) p = r;
    [A[c], A[p]] = [A[p]!, A[c]!];
    [b[c], b[p]] = [b[p]!, b[c]!];
    for (let r = c + 1; r < d; r++) {
      const f = A[r]![c]! / A[c]![c]!;
      for (let k = c; k < d; k++) A[r]![k]! -= f * A[c]![k]!;
      b[r]! -= f * b[c]!;
    }
  }
  const w = new Array<number>(d).fill(0);
  for (let r = d - 1; r >= 0; r--) {
    let s = b[r]!;
    for (let k = r + 1; k < d; k++) s -= A[r]![k]! * w[k]!;
    w[r] = s / A[r]![r]!;
  }
  return w;
}

export function quantile(values: number[], q: number) {
  const s = [...values].sort((a, b) => a - b);
  if (!s.length) return 0;
  const pos = (s.length - 1) * q;
  const i = Math.floor(pos);
  return s[i]! + ((s[Math.min(s.length - 1, i + 1)] ?? s[i]!) - s[i]!) * (pos - i);
}


export function emptyModel(dims: number, features: string[]): StrengthModel {
  return {
    features,
    b0: 0,
    w: new Array(dims).fill(0),
    tau: new Array(dims).fill(0),
    soft: 0.3,
    boost: 1,
    heldOutMaeWins: 0,
    heldOutMaeMargin: 0,
    replacement: {},
    coaches: {},
    calibration: { botPerfect: 0, target: 0, runs: 0 },
  };
}

/** Expected wins of a margin against a pool of opponent margins (same mapping the game uses). */
function expectedWins(margin: number, opp: number[], sigma: number, games: number) {
  let p = 0;
  for (const o of opp) p += phi((margin - o) / sigma);
  return (p / opp.length) * games;
}

/**
 * Basketball player impact: box-score profile → on/off plus-minus per 48
 * (seasons where the feed has plus-minus). Credit then follows what a player
 * does to the scoreboard, not just to the box score (rebounds alone don't win).
 * Returns null when there isn't enough plus-minus data.
 */
function hoopsImpactFit(index: ReturnType<typeof indexPack>, keep: (season: number) => boolean): number[] | null {
  const n = hoopsNorms(index);
  const rowsX: number[][] = [];
  const rowsY: number[] = [];
  const weights: number[] = [];
  const period = index.pack.sport === "wnba" ? 40 : 48;
  for (const r of index.rows) {
    const t = index.pack.ts[r.ts]!;
    if (!keep(t.s)) continue;
    const min = rowStat(r, "min");
    const pmMin = rowStat(r, "pmMin");
    if (min < 250 || pmMin < 0.9 * min) continue;
    const teamMin = t.g * period;
    const offMin = teamMin - pmMin;
    if (offMin < 200) continue;
    const pm = rowStat(r, "pm");
    const on = (pm / pmMin) * period;
    const off = ((t.pf - t.pa - pm) / offMin) * period;
    const wgt = (pmMin * offMin) / teamMin;
    rowsX.push(n.z[r.i]!);
    rowsY.push(on - off);
    weights.push(wgt);
  }
  if (rowsX.length < 800) return null;
  // Weighted ridge: scale rows by sqrt(weight).
  const sw = weights.map((w) => Math.sqrt(w / 1000));
  const c = ridge(rowsX.map((x, i) => [sw[i]!, ...x.map((v) => v * sw[i]!)]), rowsY.map((y, i) => y * sw[i]!), 30);
  log(`  impact fit on ${rowsX.length} player-seasons: ${HOOPS_FEATURES.map((f, k) => `${f}=${c[k + 1]!.toFixed(2)}`).join(" ")}`);
  return c.slice(1);
}

/** A built pro pack's fitted player weights (same features), for leagues without plus-minus data. */
function proWeights(sport: "nba" | "wnba"): number[] {
  const file = join(process.cwd(), "public", "games-data", `${sport}.v1.json`);
  const pro = JSON.parse(readFileSync(file, "utf8")) as GamesPack;
  if (pro.model.features.join() !== HOOPS_FEATURES.join()) throw new Error(`${sport} pack has an older model; refit it first.`);
  log(`  borrowing ${sport} player weights`);
  return pro.model.w;
}

/**
 * Marks the newest season as live when it's still being played (the typical
 * team has played under 85% of a season), so drafts and the fit skip it.
 */
export function markLive(pack: GamesPack): void {
  const last = Math.max(...pack.ts.map((t) => t.s));
  const games = pack.ts.filter((t) => t.s === last).map((t) => t.g).sort((a, b) => a - b);
  const median = games[Math.floor(games.length / 2)] ?? 0;
  if (median < SPORT_GAMES[pack.sport].seasonGames * 0.85) {
    pack.live = last;
    log(`${pack.sport}: ${last} is in progress (median ${median} games) — marked live`);
  } else delete pack.live;
}

export function fitModel(pack: GamesPack) {
  const sport = pack.sport;
  const cfg = SPORT_GAMES[sport];
  let index = indexPack(pack);
  // 1. Replacement levels (don't depend on weights).
  const family = cfg.family;
  if (family === "hockey") pack.model.replacement = hockeyReplacement(index);
  else if (family === "baseball") pack.model.replacement = baseballReplacement(index);
  else if (family === "football") {
    const n = nflNorms(index);
    const slotVals: Record<string, number[][]> = {};
    for (let t = 0; t < pack.ts.length; t++) {
      if (pack.ts[t]!.s === pack.live) continue;
      const core = nflCore(index, t);
      for (const [slot, ri] of Object.entries(core)) {
        if (ri < 0) continue;
        (slotVals[slot] ??= []).push(nflSlotFeatures(n, ri, slot));
      }
    }
    const repl: Record<string, number[]> = {};
    for (const [slot, list] of Object.entries(slotVals)) repl[slot] = new Array(NFL_FEATURES.length).fill(0).map((_, k) => round(quantile(list.map((f) => f[k]!), 0.12), 4));
    pack.model.replacement = repl;
  } else {
    const n = hoopsNorms(index);
    const bench: number[][] = [];
    for (let t = 0; t < pack.ts.length; t++) {
      if (pack.ts[t]!.s === pack.live) continue;
      const list = [...(index.byTeamSeason[t] ?? [])].sort((a, b) => rowStat(index.rows[b]!, "min") - rowStat(index.rows[a]!, "min"));
      for (const ri of list.slice(7, 12)) bench.push(n.z[ri]!);
    }
    pack.model.replacement = { bench: new Array(HOOPS_FEATURES.length).fill(0).map((_, k) => round(bench.reduce((s, z) => s + z[k]!, 0) / Math.max(1, bench.length), 4)) };
  }
  index = indexPack(pack);
  // 2. Features and targets for every real team-season.
  // Finished seasons only: a season still being played would pull the fit toward partial records.
  const teamsUsed = pack.ts.map((t, i) => ({ i, t })).filter(({ t }) => t.g >= cfg.seasonGames * 0.5 && t.s !== pack.live);
  const X = teamsUsed.map(({ i }) => teamFeatures(index, i));
  const y = teamsUsed.map(({ i }) => actualMargin(index, i));
  const oppMargins = teamsUsed.map(({ i }) => actualMargin(index, i));
  const dims = X[0]!.length;
  const even = teamsUsed.map((x, k) => (x.t.s % 2 === 0 ? k : -1)).filter((k) => k >= 0);
  const odd = teamsUsed.map((x, k) => (x.t.s % 2 === 1 ? k : -1)).filter((k) => k >= 0);
  /** Fit on a set of seasons; returns intercept + weights in margin units. */
  // College feeds have no plus-minus: borrow the pro league's player weights (fitted on on/off data) and fit only their scale here.
  const borrowed = sport === "ncaam" || sport === "ncaaw" ? proWeights(sport === "ncaam" ? "nba" : "wnba") : null;
  const fitOn = (keep: (season: number) => boolean): number[] => {
    if (borrowed) {
      const ks = teamsUsed.map((_, k) => k).filter((k) => keep(teamsUsed[k]!.t.s));
      const lin = ks.map((k) => rawMargin(0, borrowed, X[k]!));
      const sosAt = borrowed.length;
      const ab = ridge(lin.map((v, j) => [1, v, X[ks[j]!]![sosAt] ?? 0]), ks.map((k) => y[k]!), 0);
      return [ab[0]!, ...borrowed.map((c) => c * ab[1]!), ab[2]!];
    }
    if (family === "hoops") {
      const fromImpact = hoopsImpactFit(index, keep);
      if (fromImpact) {
        // Team level: margin = b0 + s × Σ c_k X_k (two numbers fitted on real teams).
        const ks = teamsUsed.map((_, k) => k).filter((k) => keep(teamsUsed[k]!.t.s));
        const lin = ks.map((k) => rawMargin(0, fromImpact, X[k]!));
        const ab = ridge(lin.map((v) => [1, v]), ks.map((k) => y[k]!), 0);
        return [ab[0]!, ...fromImpact.map((c) => c * ab[1]!)];
      }
    }
    const ks = teamsUsed.map((_, k) => k).filter((k) => keep(teamsUsed[k]!.t.s));
    if (sport === "nfl") {
      // Receiving EPA largely repeats the QB's passing EPA, so a free fit can leave a
      // position at ~0 or below — which would turn its ratings upside down. Every slot
      // adds something: weights under the floor are pinned there and the rest refit.
      const FLOOR = 0.1;
      let c = ridge(ks.map((k) => [1, ...X[k]!]), ks.map((k) => y[k]!), 8);
      const pinned = c.slice(1).map((v, j) => (v < FLOOR ? j : -1)).filter((j) => j >= 0);
      if (pinned.length) {
        const free = new Array(dims).fill(0).map((_, j) => j).filter((j) => !pinned.includes(j));
        const yr = ks.map((k) => y[k]! - pinned.reduce((acc, j) => acc + FLOOR * X[k]![j]!, 0));
        const f = ridge(ks.map((k) => [1, ...free.map((j) => X[k]![j]!)]), yr, 8);
        c = [f[0]!, ...new Array(dims).fill(FLOOR)];
        free.forEach((j, n) => (c[j + 1] = f[n + 1]!));
      }
      return c;
    }
    if (family === "hoops") return ridge(ks.map((k) => [1, ...X[k]!]), ks.map((k) => y[k]!), 4);
    // Standardized ridge: features on very different scales (goals saved vs shot rates) get the same pull.
    const sd = new Array(dims).fill(0).map((_, j) => {
      const m = ks.reduce((a, k) => a + X[k]![j]!, 0) / ks.length;
      return Math.sqrt(ks.reduce((a, k) => a + (X[k]![j]! - m) ** 2, 0) / ks.length) || 1;
    });
    const c = ridge(ks.map((k) => [1, ...X[k]!.map((v, j) => v / sd[j]!)]), ks.map((k) => y[k]!), 2);
    return [c[0]!, ...c.slice(1).map((v, j) => v / sd[j]!)];
  };
  const wEven = fitOn((s) => s % 2 === 0);
  let maeM = 0;
  let maeW = 0;
  for (const k of odd) {
    const pred = rawMargin(wEven[0]!, wEven.slice(1), X[k]!);
    const t = teamsUsed[k]!.t;
    maeM += Math.abs(pred - y[k]!);
    maeW += Math.abs(expectedWins(pred, oppMargins, cfg.sigma, t.g) - (t.w + 0.5 * t.d));
  }
  maeM /= Math.max(1, odd.length);
  maeW /= Math.max(1, odd.length);
  void even;
  const w = fitOn(() => true);
  pack.model.b0 = round(w[0]!);
  pack.model.w = w.slice(1).map((v) => round(v));
  pack.model.tau = new Array(dims).fill(0).map((_, k) => round(quantile(X.map((f) => Math.abs(f[k]!)), 0.98)));
  pack.model.heldOutMaeMargin = round(maeM, 2);
  pack.model.heldOutMaeWins = round(maeW, 2);
  let maeAll = 0;
  X.forEach((f, k) => (maeAll += Math.abs(rawMargin(w[0]!, w.slice(1), f) - y[k]!)));
  log(`${sport} model: ${teamsUsed.length} team-seasons, in-sample MAE ${(maeAll / X.length).toFixed(2)} pts, held-out MAE ${maeM.toFixed(2)} pts / ${maeW.toFixed(2)} wins`);
  log(`  weights ${pack.model.features.map((f, k) => `${f}=${pack.model.w[k]}`).join(" ")} b0=${pack.model.b0}`);
  // 3. NFL coach effects from what the roster model can't explain.
  if (sport === "nfl") {
    const res = new Map<string, number[]>();
    teamsUsed.forEach(({ t }, k) => {
      if (!t.coach) return;
      const pred = rawMargin(w[0]!, w.slice(1), X[k]!);
      res.set(t.coach, [...(res.get(t.coach) ?? []), y[k]! - pred]);
    });
    const coaches: Record<string, number> = {};
    for (const [c, list] of res) if (list.length >= 2) coaches[c] = round(list.reduce((a, b) => a + b, 0) / (list.length + 4), 2);
    pack.model.coaches = coaches;
    const top = Object.entries(coaches).sort((a, b) => b[1] - a[1]).slice(0, 5);
    log(`  coaches: ${Object.keys(coaches).length}, best ${top.map(([c, v]) => `${c} +${v}`).join(", ")}`);
  }
}

/** Tune `boost` so the sharp-drafter bot's perfect rate lands on the target. */
export function calibrate(pack: GamesPack, target: number, runs: number) {
  const cfg = SPORT_GAMES[pack.sport];
  let index = indexPack(pack);
  // The bot's rosters don't depend on boost; draft once.
  const finished = [] as Array<{ seed: number; state: ReturnType<typeof botRun> }>;
  for (let i = 1; i <= runs; i++) {
    const state = botRun(index, { sport: pack.sport, seed: i * 7919, mode: "classic", era: "all", playoffs: false });
    if (state.phase === "done") finished.push({ seed: i * 7919, state });
  }
  const rateAt = (boost: number) => {
    pack.model.boost = boost;
    index = indexPack(pack);
    let perfect = 0;
    let wins = 0;
    for (const f of finished) {
      const r = finishRun(index, { ...f.state, config: { ...f.state.config } });
      if (r.perfect) perfect++;
      wins += r.season.wins;
    }
    return { rate: perfect / finished.length, avgWins: wins / finished.length };
  };
  let lo = 0.6;
  // Low-scoring sports need a bigger knob: one game is mostly luck there.
  let hi = cfg.family === "hockey" || cfg.family === "baseball" ? 14 : 4;
  let best = 1;
  for (let step = 0; step < 9; step++) {
    const mid = (lo + hi) / 2;
    const { rate } = rateAt(mid);
    best = mid;
    if (rate < target) lo = mid;
    else hi = mid;
  }
  const final = rateAt(round(best, 3));
  pack.model.boost = round(best, 3);
  pack.model.calibration = { botPerfect: round(final.rate, 5), target, runs: finished.length };
  log(`${pack.sport} calibration: boost ${pack.model.boost}, bot perfect ${(final.rate * 100).toFixed(2)}% (target ${(target * 100).toFixed(2)}%), bot avg wins ${final.avgWins.toFixed(1)} of ${cfg.seasonGames}`);
}

