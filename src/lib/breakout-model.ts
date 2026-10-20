/**
 * Breakout model — pure, client-safe. Each candidate gets 0–100 signals
 * (percentiles within his position); missing signals are skipped and the
 * remaining weights renormalised. Never invents a value.
 */
import type { LabPlayer } from "./lab";
import { isOut } from "./lab";
import type { LabIntel, UsageWeek } from "./lab-boards";
import { depthChart, availability } from "./player-context";
import type { LabDailyPlayer } from "./lab-daily";
import { isHurtOut } from "./lab-daily";

export type BreakoutMode = "next" | "ros";
export type BreakoutTier = "safe" | "bold" | "long";
export type SignalKey = "growth" | "volume" | "efficiency" | "xgap" | "path" | "environment" | "ceiling" | "gap" | "profile";

export interface Signal { key: SignalKey; label: string; score: number | null; detail: string | null }

export interface BreakoutPick<P> {
  player: P;
  id: string;
  pos: string;
  score: number;
  confidence: number;
  tier: BreakoutTier;
  nowRank: number;
  ceilingRank: number;
  nowRate: number;
  ceilingRate: number;
  signals: Signal[];
  reasons: string[];
  risks: string[];
  /** Usage trend for the sparkline (oldest → newest), 0–100. */
  trend: number[];
  dependent: boolean;
}

export const SIGNAL_LABEL: Record<SignalKey, string> = {
  growth: "Role growth", volume: "Volume", efficiency: "Efficiency", xgap: "Due for points",
  path: "Path to work", environment: "Environment", ceiling: "Ceiling", gap: "Rank gap", profile: "Profile",
};

/**
 * Weights per mode. Next 3 weeks leans on recent role and matchups;
 * rest of season on underlying talent and the gap to his rank.
 */
export const WEIGHTS: Record<BreakoutMode, Record<SignalKey, number>> = {
  // Fit on 2021–2024 NFL seasons (random search, top-10% precision), checked on held-out 2025.
  // Path capped and environment set by hand: the replay has no injury or betting-line history.
  next: { growth: 0.089, volume: 0.271, efficiency: 0.04, xgap: 0.217, path: 0.153, environment: 0.057, ceiling: 0.018, gap: 0.122, profile: 0.034 },
  ros: { growth: 0.015, volume: 0.272, efficiency: 0.11, xgap: 0.14, path: 0.331, environment: 0.09, ceiling: 0.021, gap: 0.012, profile: 0.009 },
};

/**
 * Football backtest (2021–2025 regular seasons, calls after weeks 4/6/8/10).
 * A hit = finished as a solid starter (top 80% of startable) AND climbed at
 * least 6 spots / 30% from his rank at the call. `calib` maps score decile → real hit rate.
 */
export const BACKTEST = {
  seasons: "2021–2025",
  ros: { samples: 4675, base: 16.5, top: 37.6, calib: [0, 0, 2.5, 5.4, 11, 21.6, 30.8, 37.1, 40, 42] },
  next: { samples: 4236, base: 19.8, top: 34.9, calib: [0, 1.7, 6.3, 10.7, 21, 24.8, 29.1, 38.4, 45.8, 48] },
} as const;

/** Real breakout chance for a football score, interpolated between deciles. */
export function calibrated(score: number, mode: BreakoutMode) {
  const c = BACKTEST[mode].calib;
  const x = Math.max(0, Math.min(94.99, score)) / 10 - 0.5;
  const i = Math.max(0, Math.floor(x)), t = Math.max(0, x - i);
  return c[i]! + (c[Math.min(9, i + 1)]! - c[i]!) * t;
}

/** Already-elite cutoffs: a top-N player at his spot can't "break out". */
export const ELITE: Record<string, number> = { QB: 6, RB: 10, WR: 12, TE: 4, G: 25, F: 25, C: 15, PG: 15, SG: 15, SF: 15, PF: 15, SP: 20, RP: 10, D: 12, LW: 12, RW: 12, OF: 25, "1B": 8, "2B": 8, "3B": 8, SS: 8 };

const r1 = (n: number) => Math.round(n * 10) / 10;
const clamp = (n: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, n));
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

/** Percentile (0–100) of v among values; null when v is null or too few peers. */
export function percentile(v: number | null, values: (number | null)[]) {
  if (v === null || !Number.isFinite(v)) return null;
  const xs = values.filter((x): x is number => x !== null && Number.isFinite(x));
  if (xs.length < 4) return null;
  let below = 0, eq = 0;
  for (const x of xs) { if (x < v) below++; else if (x === v) eq++; }
  return Math.round(((below + eq / 2) / xs.length) * 100);
}

/** Weighted score from present signals; null when fewer than 3 signals exist. */
export function combine(signals: Signal[], mode: BreakoutMode) {
  const w = WEIGHTS[mode];
  let sw = 0, s = 0, n = 0;
  for (const g of signals) if (g.score !== null) { sw += w[g.key]; s += g.score * w[g.key]; n++; }
  if (n < 3 || sw === 0) return null;
  return Math.round(s / sw);
}

/** Tier map. A pick that needs someone else to get hurt or benched is always a long shot. */
export function tierFor(score: number, volume: number | null, dependent: boolean, cal?: BreakoutMode): { tier: BreakoutTier; confidence: number } {
  if (cal) {
    // Backtested: confidence is the real hit rate for this score. Base rate is ~17–20%.
    const pct = Math.round(calibrated(score, cal) * (dependent ? 0.7 : 1));
    return { confidence: pct, tier: dependent || pct < 18 ? "long" : pct >= 30 ? "safe" : "bold" };
  }
  const base = score * 0.75 + (volume ?? 40) * 0.25;
  const confidence = Math.round(clamp(dependent ? Math.min(base - 15, 34) : base - 8, 5, 85));
  const tier: BreakoutTier = dependent || confidence < 35 ? "long" : confidence >= 60 ? "safe" : "bold";
  return { tier, confidence };
}

/** Rank of `rate` among a position's current rates (1 = best). */
export function rankOf(rate: number, rates: number[]) {
  return 1 + rates.filter((r) => r > rate).length;
}

/**
 * Expected PPR points per game from opportunity alone (league-average
 * conversion), so a player whose usage outruns his points shows as "due".
 */
export function expectedPpr(pos: string, tgt: number | null, car: number, rz: number | null) {
  const perTgt = pos === "RB" ? 1.35 : pos === "TE" ? 1.5 : 1.7;
  const perCar = pos === "QB" ? 0.75 : 0.62;
  return (tgt ?? 0) * perTgt + car * perCar + (rz ?? 0) * 0.85;
}

export function finish<P>(p: P, id: string, pos: string, signals: Signal[], mode: BreakoutMode, nowRank: number, ceilingRank: number, nowRate: number, ceilingRate: number, dependent: boolean, trend: number[], risks: string[], cal = false): BreakoutPick<P> | null {
  const score = combine(signals, mode);
  if (score === null) return null;
  const vol = signals.find((s) => s.key === "volume")?.score ?? null;
  const { tier, confidence } = tierFor(score, vol, dependent, cal ? mode : undefined);
  const reasons = signals
    .filter((s) => s.score !== null && s.score >= 65 && s.detail)
    .sort((a, b) => b.score! * WEIGHTS[mode][b.key] - a.score! * WEIGHTS[mode][a.key])
    .slice(0, 3)
    .map((s) => s.detail!);
  const weak = signals.filter((s) => s.score !== null && s.score < 35).sort((a, b) => a.score! - b.score!).map((s) => riskLine(s));
  return { player: p, id, pos, score, confidence, tier, nowRank, ceilingRank: Math.min(nowRank, ceilingRank), nowRate: r1(nowRate), ceilingRate: r1(Math.max(nowRate, ceilingRate)), signals, reasons, risks: [...risks, ...weak].slice(0, 3), trend, dependent };
}

/** A weak signal stated with its own evidence and how it ranks among peers. */
function riskLine(s: Signal) {
  const pct = Math.round(s.score ?? 0);
  const tail = s.detail ? ` — ${s.detail}` : "";
  return `${RISK[s.key]}${tail} (bottom ${Math.max(1, pct)}% of peers)`;
}

const RISK: Record<SignalKey, string> = {
  growth: "Role hasn't grown lately — needs the trend to start",
  volume: "Still a small share of the work",
  efficiency: "Hasn't done much with his chances",
  xgap: "Already scoring at or above his usage",
  path: "Crowded depth chart ahead of him",
  environment: "Tough schedule or low-scoring offense ahead",
  ceiling: "Hasn't shown a big game yet",
  gap: "Already ranked close to this level",
  profile: "Older or late-round — less room to grow",
};

/** Deepest rank that still makes a typical 12-team lineup, by position. */
export const STARTABLE: Record<string, number> = { QB: 15, RB: 30, WR: 40, TE: 14, PG: 40, SG: 40, SF: 40, PF: 40, C: 30, G: 60, F: 60, SP: 60, RP: 25, OF: 50, "1B": 18, "2B": 18, "3B": 18, SS: 18, D: 36, LW: 30, RW: 30 };

/** Keep the best calls: spread across tiers, highest score first. */
export function pickBoard<P>(picks: BreakoutPick<P>[], perTier = 12) {
  const sorted = [...picks].sort((a, b) => b.score - a.score);
  // Only calls that land him in a weekly lineup matter; deep guys don't count.
  const ok = (x: BreakoutPick<P>) => x.nowRank - x.ceilingRank >= 3 && x.ceilingRank <= (STARTABLE[x.pos] ?? 30) * (x.tier === "long" ? 1.25 : 1);
  const by = (t: BreakoutTier) => sorted.filter((x) => x.tier === t && ok(x)).slice(0, perTier);
  return { safe: by("safe"), bold: by("bold"), long: by("long") };
}

/* -------------------------------- Football -------------------------------- */

export const FB_POS = ["QB", "RB", "WR", "TE"];

/** Which features feed each signal; "-" prefix means lower is better. Per-position lists skip what doesn't apply. */
export const FEATURES: Record<string, Partial<Record<SignalKey, string[]>>> = {
  WR: {
    growth: ["dShare", "dSnap", "dXfp", "dAir"],
    volume: ["share", "snap", "xfp", "airShare", "rz", "fd"],
    efficiency: ["ypt", "epaT", "sep", "yacoe", "racr", "fdPerT", "-dropRate", "btkRate"],
    xgap: ["xgap"], ceiling: ["peak", "big"], profile: ["young", "-dpick", "-age"],
  },
  TE: {
    growth: ["dShare", "dSnap", "dXfp"],
    volume: ["share", "snap", "xfp", "airShare", "rz"],
    efficiency: ["ypt", "epaT", "sep", "yacoe", "fdPerT", "-dropRate"],
    xgap: ["xgap"], ceiling: ["peak", "big"], profile: ["young", "-dpick", "-age"],
  },
  RB: {
    growth: ["dShare", "dSnap", "dXfp", "dTgt"],
    volume: ["share", "snap", "xfp", "tgtShare", "rz", "fd"],
    efficiency: ["ypo", "epaR", "ryoe", "yacoAtt", "btkRate", "fdPerT", "explo"],
    xgap: ["xgap"], ceiling: ["peak", "big"], profile: ["young", "-dpick", "-age"],
  },
  QB: {
    growth: ["dShare", "dXfp"],
    volume: ["xfp", "share", "att"],
    efficiency: ["epaP", "cpoe", "rushYpg"],
    xgap: ["xgap"], ceiling: ["peak"], profile: ["young", "-dpick", "-age"],
  },
};

const sum = (u: UsageWeek[], f: (x: UsageWeek) => number | null | undefined) => u.reduce((s, x) => s + (f(x) ?? 0), 0);
const has = (u: UsageWeek[], k: string) => u.some((x) => x.x?.[k] !== undefined);
const avgX = (u: UsageWeek[], k: string) => { const v = u.map((x) => x.x?.[k]).filter((n): n is number => n !== undefined); return v.length ? mean(v) : null; };

function shareOf(pos: string, x: UsageWeek) {
  return pos === "RB" ? Math.max(x.carShare ?? 0, (x.tgtShare ?? 0) * 0.8) : pos === "QB" ? (x.carShare ?? 0) : (x.tgtShare ?? 0);
}

interface FbRaw {
  p: LabPlayer; f: Record<string, number | null>; path: number | null; env: number | null;
  nowRate: number; ceilingRate: number; dependent: boolean; trend: number[]; details: Partial<Record<SignalKey, string>>; risks: string[];
}

/** Turn one player's healthy weeks into raw features. Exported for the backtest. */
export function footballFeatures(p: LabPlayer, u: UsageWeek[], snap: (w: number) => number | null, rzAt: (w: number) => number | null, prof: { age: number | null; exp: number | null } | undefined) {
  const last = u.slice(-3), before = u.slice(0, -3);
  const m = (xs: UsageWeek[], f: (x: UsageWeek) => number | null | undefined) => mean(xs.map(f).filter((v): v is number => v !== null && v !== undefined));
  const shNow = m(last, (x) => shareOf(p.pos, x)) ?? 0;
  const shBefore = before.length ? m(before, (x) => shareOf(p.pos, x)) : null;
  const snapNow = m(last, (x) => snap(x.w)), snapBefore = m(before, (x) => snap(x.w));
  const xfpNow = m(last, (x) => x.x?.["xfp"]), xfpBefore = m(before, (x) => x.x?.["xfp"]);
  const actual = m(last, (x) => x.ppr) ?? 0;
  const tgt = sum(u, (x) => x.tgt), car = sum(u, (x) => x.car), rec = sum(u, (x) => x.rec);
  const recYd = sum(u, (x) => x.recYd), rushYd = sum(u, (x) => x.rushYd);
  const g = u.length;
  const fd = has(u, "rec_fd") || has(u, "rush_fd") ? sum(u, (x) => (x.x?.["rec_fd"] ?? 0) + (x.x?.["rush_fd"] ?? 0)) : null;
  const drops = has(u, "drops") ? sum(u, (x) => x.x?.["drops"]) : null;
  const btk = has(u, "rec_btk") || has(u, "rush_btk") ? sum(u, (x) => (x.x?.["rec_btk"] ?? 0) + (x.x?.["rush_btk"] ?? 0)) : null;
  const air = has(u, "air_yd") ? sum(u, (x) => x.x?.["air_yd"]) : null;
  const rzNow = m(last, (x) => rzAt(x.w));
  const heur = mean(last.map((x) => expectedPpr(p.pos, x.tgt, x.car, rzAt(x.w)))) ?? 0;
  const xNow = xfpNow ?? heur;
  const dpick = avgX(u, "dpick");
  const f: Record<string, number | null> = {
    share: shNow * 100,
    dShare: shBefore === null ? null : (shNow - shBefore) * 100,
    snap: snapNow, dSnap: snapNow !== null && snapBefore !== null ? snapNow - snapBefore : null,
    xfp: xNow, dXfp: xfpNow !== null && xfpBefore !== null ? xfpNow - xfpBefore : null,
    dAir: (() => { const a = m(last, (x) => x.air), b = m(before, (x) => x.air); return a !== null && b !== null && before.length ? (a - b) * 100 : null; })(),
    dTgt: (() => { const a = m(last, (x) => x.tgtShare), b = m(before, (x) => x.tgtShare); return a !== null && b !== null && before.length ? (a - b) * 100 : null; })(),
    airShare: (() => { const a = m(last, (x) => x.air); return a === null ? null : a * 100; })(),
    tgtShare: (() => { const a = m(last, (x) => x.tgtShare); return a === null ? null : a * 100; })(),
    rz: rzNow, fd: fd === null ? null : fd / g,
    ypt: tgt >= 8 ? recYd / tgt : null,
    ypo: car + tgt >= 15 ? (rushYd + recYd) / (car + tgt) : null,
    epaT: tgt >= 8 && u.some((x) => x.recEpa != null) ? sum(u, (x) => x.recEpa) / tgt : null,
    epaR: car >= 15 && u.some((x) => x.rushEpa != null) ? sum(u, (x) => x.rushEpa) / car : null,
    epaP: (() => { const att = sum(u, (x) => x.att); return att >= 40 ? sum(u, (x) => x.passEpa) / att : null; })(),
    cpoe: m(u, (x) => x.cpoe),
    rushYpg: p.pos === "QB" ? rushYd / g : null,
    att: p.pos === "QB" ? sum(u, (x) => x.att) / g : null,
    sep: avgX(u, "sep"), yacoe: avgX(u, "yacoe"), ryoe: avgX(u, "ryoe"),
    racr: air && air > 50 ? recYd / air : null,
    yacoAtt: has(u, "yaco") && car >= 15 ? sum(u, (x) => x.x?.["yaco"]) / car : null,
    btkRate: btk !== null && car + rec >= 10 ? btk / (car + rec) : null,
    fdPerT: fd !== null && car + tgt >= 10 ? fd / (car + tgt) : null,
    dropRate: drops !== null && tgt >= 10 ? drops / tgt : null,
    explo: u.some((x) => x.explosive != null) ? sum(u, (x) => x.explosive) / g : null,
    xgap: p.pos === "QB" && xfpNow === null ? null : xNow - actual,
    peak: g >= 3 ? Math.max(...u.map((x) => x.ppr)) : null,
    big: has(u, "rec_20") || has(u, "rush_20") ? sum(u, (x) => (x.x?.["rec_20"] ?? 0) + (x.x?.["rush_20"] ?? 0)) / g : null,
    young: prof?.exp != null ? (prof.exp >= 1 && prof.exp <= 2 ? 2 : prof.exp === 0 ? 1.5 : prof.exp <= 4 ? 1 : 0) : null,
    dpick, age: prof?.age ?? null,
  };
  return { f, shNow, snapNow, xNow, actual, xfpReal: xfpNow !== null, rzNow, recYd, rushYd, tgt, car };
}

/** Signal score = mean of feature percentiles within the position. */
function signalScores(pos: string, group: Record<string, number | null>[], f: Record<string, number | null>) {
  const out: Partial<Record<SignalKey, number | null>> = {};
  for (const [key, feats] of Object.entries(FEATURES[pos] ?? {}) as [SignalKey, string[]][]) {
    const ps: number[] = [];
    for (const raw of feats) {
      const neg = raw.startsWith("-"), k = neg ? raw.slice(1) : raw;
      const pc = percentile(f[k] ?? null, group.map((g) => g[k] ?? null));
      if (pc !== null) ps.push(neg ? 100 - pc : pc);
    }
    out[key] = ps.length ? Math.round(mean(ps)!) : null;
  }
  return out;
}

export function footballBreakouts(players: LabPlayer[], intel: LabIntel | null, mode: BreakoutMode): BreakoutPick<LabPlayer>[] {
  if (!intel) return [];
  const roles = depthChart(players, intel.usage);
  const impliedFor = new Map<string, number>();
  for (const o of intel.odds) { if (o.impliedHome !== null) impliedFor.set(o.home, o.impliedHome); if (o.impliedAway !== null) impliedFor.set(o.away, o.impliedAway); }
  const snap = (id: string, w: number) => { const v = intel.extra?.[id]?.snap?.[String(w)]; return typeof v === "number" ? v : null; };
  const rz = (id: string, w: number) => { const v = intel.extra?.[id]?.rz?.[String(w)]; return typeof v === "number" ? v : null; };

  const raws: FbRaw[] = [];
  const ratesByPos = new Map<string, number[]>();
  for (const p of players) {
    if (!FB_POS.includes(p.pos)) continue;
    const u = [...(intel.usage[p.id] ?? [])].filter((x) => {
      const s = snap(p.id, x.w);
      return s === null ? x.car + (x.tgt ?? 0) > 0 || x.ppr > 0 : s >= 25;
    }).sort((a, b) => a.w - b.w);
    const rate = u.length ? mean(u.map((x) => x.ppr))! : p.ppg;
    (ratesByPos.get(p.pos) ?? ratesByPos.set(p.pos, []).get(p.pos)!).push(rate);
    if (availability(p.injury) === "long") continue;
    if (isOut(p.injury) && mode === "next") continue;
    if (u.length < 2) continue;

    const F = footballFeatures(p, u, (w) => snap(p.id, w), (w) => rz(p.id, w), intel.profile?.[p.id]);
    const f = F.f;
    const role = roles.get(p.id);
    let path: number | null = null, dependent = false;
    const risks: string[] = [];
    const details: Partial<Record<SignalKey, string>> = {};
    if (role) {
      if (role.leadOnIr) { path = 90; details.path = `Lead job is his with ${role.note?.replace(/^Lead role with /, "").replace(/ on IR$/, "") ?? "the starter"} on IR`; }
      else if (role.fillIn) { path = 75; dependent = true; details.path = `Filling in while ${role.lead?.name ?? "the starter"} is out`; risks.push(`Role shrinks when ${role.lead?.name ?? "the starter"} returns`); }
      else if (role.role === "lead") path = 60;
      else if (role.role === "backup") { path = 40; const ld = role.lead; if (ld && availability(ld.injury) !== "healthy") { path = 70; dependent = true; details.path = `${ld.name} is banged up (${ld.injury}) — next man up`; } }
      else path = 20;
    }
    const env = mode === "next"
      ? (impliedFor.has(p.team) ? impliedFor.get(p.team)! + (p.matchup !== null ? (16 - p.matchup) * 0.3 : 0) : p.matchup !== null ? 33 - p.matchup : null)
      : p.schedule;

    const ceilingRate = Math.max(rate, F.actual, f["xgap"] !== null && f["xgap"]! > 0 ? F.actual + f["xgap"]! * 0.7 : F.actual, p.perWeek);

    const word = p.pos === "RB" ? "Backfield" : p.pos === "QB" ? "Rushing" : "Target";
    if ((f["dShare"] ?? 0) >= 4) details.growth = `${word} share up ${r1(f["dShare"]!)} pts over his last 3 games${F.snapNow !== null ? ` (${Math.round(F.snapNow)}% snaps)` : ""}`;
    else if ((f["dXfp"] ?? 0) >= 2) details.growth = `Expected points up ${r1(f["dXfp"]!)} a game lately`;
    details.volume = `${Math.round(F.shNow * 100)}% ${p.pos === "RB" ? "of the backfield work" : p.pos === "QB" ? "of team carries" : "of team targets"}${f["airShare"] !== null && (p.pos === "WR" || p.pos === "TE") ? ` · ${Math.round(f["airShare"]!)}% of air yards` : ""}${F.rzNow && p.pos !== "QB" ? ` · ${r1(F.rzNow)} red-zone looks/g` : ""}`;
    const effBits: string[] = [];
    if (f["sep"] !== null) effBits.push(`${r1(f["sep"]!)} yds separation`);
    if (f["yacoe"] !== null && Math.abs(f["yacoe"]!) >= 0.5) effBits.push(`${f["yacoe"]! > 0 ? "+" : ""}${r1(f["yacoe"]!)} YAC over expected`);
    if (f["ryoe"] !== null && p.pos === "RB") effBits.push(`${f["ryoe"]! > 0 ? "+" : ""}${r1(f["ryoe"]!)} rush yds over expected/carry`);
    if (f["yacoAtt"] !== null && p.pos === "RB") effBits.push(`${r1(f["yacoAtt"]!)} yds after contact/carry`);
    if (f["ypt"] !== null && p.pos !== "RB") effBits.push(`${r1(f["ypt"]!)} yds/target`);
    if (f["ypo"] !== null && p.pos === "RB") effBits.push(`${r1(f["ypo"]!)} yds/touch`);
    if (p.pos === "QB" && f["epaP"] !== null) effBits.push(`${r1(f["epaP"]!)} EPA/dropback`);
    if (effBits.length) details.efficiency = effBits.slice(0, 2).join(" · ");
    if ((f["xgap"] ?? 0) > 1.5) details.xgap = `${F.xfpReal ? "Expected-points model" : "Usage"} says ${r1(F.xNow)} pts/g, he's scored ${r1(F.actual)} — points should catch up`;
    if (env !== null) details.environment = mode === "next"
      ? (impliedFor.has(p.team) ? `Team implied for ${r1(impliedFor.get(p.team)!)} pts this week${p.matchup !== null ? ` · opponent #${p.matchup} easiest vs ${p.pos}s` : ""}` : p.matchup !== null ? `Opponent ranks #${p.matchup} easiest vs ${p.pos}s this week` : "Matchup data pending")
      : p.schedule !== null && p.schedule !== undefined ? `Rest-of-season schedule ease ${Math.round(p.schedule)}/100 (50 = average)` : "Schedule data pending";
    if (f["peak"] !== null) details.ceiling = `Best game: ${r1(f["peak"]!)} pts${f["big"] ? ` · ${r1(f["big"]!)} 20+ yd plays/g` : ""}`;
    const prof = intel.profile?.[p.id];
    if (prof?.exp != null && prof.exp >= 1 && prof.exp <= 2) details.profile = `Year ${prof.exp + 1} — the classic breakout window${f["dpick"] !== null && f["dpick"]! <= 64 ? ` · top-${f["dpick"]! <= 32 ? 32 : 64} pick` : ""}`;
    if (F.snapNow !== null && F.snapNow < 55) risks.push(`Only ${Math.round(F.snapNow)}% of snaps — role could vanish`);
    if ((f["dropRate"] ?? 0) >= 0.08) risks.push(`Drops ${Math.round(f["dropRate"]! * 100)}% of targets`);
    if (availability(p.injury) !== "healthy") risks.push(`Carrying an injury tag (${p.injury})`);

    raws.push({ p, f, path, env, nowRate: rate, ceilingRate, dependent, trend: u.slice(-8).map((x) => Math.round(shareOf(p.pos, x) * 100)), details, risks });
  }

  const out: BreakoutPick<LabPlayer>[] = [];
  for (const pos of FB_POS) {
    const group = raws.filter((r) => r.p.pos === pos);
    const rates = (ratesByPos.get(pos) ?? []).sort((a, b) => b - a);
    const feats = group.map((r) => r.f);
    const envs = group.map((r) => r.env);
    for (const r of group) {
      const nowRank = rankOf(r.nowRate, rates);
      if (nowRank <= (ELITE[pos] ?? 10)) continue;
      const ceilingRank = rankOf(r.ceilingRate, rates.filter((x) => x !== r.nowRate));
      const sc = signalScores(pos, feats, r.f);
      const mk = (key: SignalKey, score: number | null | undefined): Signal => ({ key, label: SIGNAL_LABEL[key], score: score ?? null, detail: r.details[key] ?? null });
      const signals: Signal[] = [
        mk("growth", sc.growth), mk("volume", sc.volume), mk("efficiency", sc.efficiency), mk("xgap", sc.xgap),
        mk("path", r.path), mk("environment", percentile(r.env, envs)), mk("ceiling", sc.ceiling), mk("profile", sc.profile),
        { key: "gap", label: SIGNAL_LABEL.gap, score: Math.round(clamp(((nowRank - ceilingRank) / Math.max(1, nowRank)) * 160)), detail: ceilingRank < nowRank ? `${pos}${nowRank} by points now, plays like a ${pos}${ceilingRank}` : null },
      ];
      const pick = finish(r.p, r.p.id, pos, signals, mode, nowRank, ceilingRank, r.nowRate, r.ceilingRate, r.dependent, r.trend, r.risks, true);
      if (pick) out.push(pick);
    }
  }
  return out;
}

/* ------------------------------ Daily sports ------------------------------ */

export function dailyBreakouts(players: LabDailyPlayer[], mode: BreakoutMode, labelFor: (p: LabDailyPlayer) => string = () => "minutes"): BreakoutPick<LabDailyPlayer>[] {
  const main = (p: LabDailyPlayer) => p.pos[0] ?? "UTIL";
  const ratesByPos = new Map<string, number[]>();
  for (const p of players) (ratesByPos.get(main(p)) ?? ratesByPos.set(main(p), []).get(main(p))!).push(p.season || p.proj);
  // Teammates out at the same spot open up work.
  const outByTeamPos = new Map<string, LabDailyPlayer[]>();
  for (const p of players) if (isHurtOut(p.injury) && p.value > 0) (outByTeamPos.get(`${p.team}|${main(p)}`) ?? outByTeamPos.set(`${p.team}|${main(p)}`, []).get(`${p.team}|${main(p)}`)!).push(p);

  const raws = players.filter((p) => !isHurtOut(p.injury) && p.recent >= 3).map((p) => {
    const usageLabel = labelFor(p);
    const use = p.use ?? null;
    const growth = use && use.before !== null && use.before > 0 ? ((use.now - use.before) / use.before) * 100 : null;
    const volume = use ? use.now : null;
    const eff = p.rate ?? null;
    const form = p.last5 ?? null;
    const xgap = eff !== null && use ? eff * use.now - (form ?? p.season) : null;
    const opened = (outByTeamPos.get(`${p.team}|${main(p)}`) ?? []).filter((o) => o.id !== p.id && o.value > p.value);
    const path = opened.length ? 80 : null;
    const env = p.change ?? null;
    // Short hot streaks regress: credit half the jump, and only up to 60% above his season.
    const peak = Math.max(form ?? 0, eff !== null && use ? eff * use.now : 0, p.proj);
    const base = p.season || p.proj;
    const ceilingRate = Math.min(base * 1.6, base + Math.max(0, peak - base) * (p.recent >= 8 ? 0.5 : 0.35));
    const details: Partial<Record<SignalKey, string>> = {};
    if (growth !== null && growth >= 8 && use) details.growth = `${usageLabel[0]!.toUpperCase()}${usageLabel.slice(1)} up to ${r1(use.now)} a game from ${r1(use.before!)}`;
    if (use) details.volume = `${r1(use.now)} ${usageLabel} a game over his last 5`;
    if (eff !== null) details.efficiency = `${r1(eff)} pts per ${usageLabel.replace(/s$/, "")}`;
    if (xgap !== null && xgap > 1) details.xgap = `At his rate, this workload is worth ${r1(eff! * use!.now)} pts a game`;
    if (opened.length) details.path = `${opened.map((o) => o.name).slice(0, 2).join(" and ")} out — more work on the table`;
    if (env !== null && env > 0) details.environment = `Roster % climbing (+${r1(env)})`;
    if (form !== null && form > p.season) details.ceiling = `Last 5 games: ${r1(form)} pts a game vs ${r1(p.season)} season`;
    const risks: string[] = [];
    if (opened.length) risks.push(`Work shrinks when ${opened[0]!.name} returns`);
    if (p.injury) risks.push(`Listed ${p.injury}`);
    return { p, growth, volume, eff, xgap, path, env, ceiling: form !== null ? form - p.season : null, ceilingRate, dependent: opened.length > 0 && (growth ?? 0) < 5, details, risks };
  });

  const out: BreakoutPick<LabDailyPlayer>[] = [];
  const positions = [...new Set(raws.map((r) => main(r.p)))];
  for (const pos of positions) {
    const group = raws.filter((r) => main(r.p) === pos);
    const rates = (ratesByPos.get(pos) ?? []).sort((a, b) => b - a);
    const col = (f: (r: (typeof raws)[number]) => number | null) => group.map(f);
    for (const r of group) {
      const nowRate = r.p.season || r.p.proj;
      const nowRank = rankOf(nowRate, rates);
      if (nowRank <= (ELITE[pos] ?? 12)) continue;
      const ceilingRank = rankOf(r.ceilingRate, rates.filter((x) => x !== nowRate));
      const sig = (key: SignalKey, v: number | null, all: (number | null)[]): Signal => ({ key, label: SIGNAL_LABEL[key], score: percentile(v, all), detail: r.details[key] ?? null });
      const signals: Signal[] = [
        sig("growth", r.growth, col((x) => x.growth)),
        sig("volume", r.volume, col((x) => x.volume)),
        sig("efficiency", r.eff, col((x) => x.eff)),
        sig("xgap", r.xgap, col((x) => x.xgap)),
        { key: "path", label: SIGNAL_LABEL.path, score: r.path, detail: r.details.path ?? null },
        sig("environment", r.env, col((x) => x.env)),
        sig("ceiling", r.ceiling, col((x) => x.ceiling)),
        { key: "gap", label: SIGNAL_LABEL.gap, score: Math.round(clamp(((nowRank - ceilingRank) / Math.max(1, nowRank)) * 160)), detail: ceilingRank < nowRank ? `${pos}${nowRank} by points now, playing like a ${pos}${ceilingRank}` : null },
      ];
      const pick = finish(r.p, r.p.id, pos, signals, mode, nowRank, ceilingRank, nowRate, r.ceilingRate, r.dependent, r.p.use?.series ?? [], r.risks);
      if (pick) out.push(pick);
    }
  }
  return out;
}

/** Grade a saved call: hit if per-game points rose 20%+ or reached 90% of the ceiling. */
export function gradeCall(rateAtCall: number, ceilingRate: number, since: number | null): "hit" | "miss" | "pending" {
  if (since === null) return "pending";
  return since >= Math.min(rateAtCall * 1.2, ceilingRate * 0.9) || since >= ceilingRate * 0.9 ? "hit" : "miss";
}

