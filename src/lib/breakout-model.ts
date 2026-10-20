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
import type { LabAsset } from "./trade-lab";

export type BreakoutMode = "next" | "ros";
export type BreakoutTier = "safe" | "bold" | "long";
export type SignalKey = "growth" | "volume" | "efficiency" | "xgap" | "path" | "environment" | "ceiling" | "gap";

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
  path: "Path to work", environment: "Environment", ceiling: "Ceiling", gap: "Rank gap",
};

/**
 * Weights per mode. Next 3 weeks leans on recent role and matchups;
 * rest of season on underlying talent and the gap to his rank.
 */
export const WEIGHTS: Record<BreakoutMode, Record<SignalKey, number>> = {
  next: { growth: 0.24, volume: 0.14, efficiency: 0.08, xgap: 0.18, path: 0.14, environment: 0.14, ceiling: 0.04, gap: 0.04 },
  ros: { growth: 0.14, volume: 0.1, efficiency: 0.18, xgap: 0.14, path: 0.1, environment: 0.08, ceiling: 0.08, gap: 0.18 },
};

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
export function tierFor(score: number, volume: number | null, dependent: boolean): { tier: BreakoutTier; confidence: number } {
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

function finish<P>(p: P, id: string, pos: string, signals: Signal[], mode: BreakoutMode, nowRank: number, ceilingRank: number, nowRate: number, ceilingRate: number, dependent: boolean, trend: number[], risks: string[]): BreakoutPick<P> | null {
  const score = combine(signals, mode);
  if (score === null) return null;
  const vol = signals.find((s) => s.key === "volume")?.score ?? null;
  const { tier, confidence } = tierFor(score, vol, dependent);
  const reasons = signals
    .filter((s) => s.score !== null && s.score >= 65 && s.detail)
    .sort((a, b) => b.score! * WEIGHTS[mode][b.key] - a.score! * WEIGHTS[mode][a.key])
    .slice(0, 3)
    .map((s) => s.detail!);
  const weak = signals.filter((s) => s.score !== null && s.score < 35).map((s) => RISK[s.key]);
  return { player: p, id, pos, score, confidence, tier, nowRank, ceilingRank: Math.min(nowRank, ceilingRank), nowRate: r1(nowRate), ceilingRate: r1(Math.max(nowRate, ceilingRate)), signals, reasons, risks: [...risks, ...weak].slice(0, 3), trend, dependent };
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
};

/** Keep the best calls: spread across tiers, highest score first. */
export function pickBoard<P>(picks: BreakoutPick<P>[], perTier = 12) {
  const sorted = [...picks].sort((a, b) => b.score - a.score);
  const by = (t: BreakoutTier) => sorted.filter((x) => x.tier === t && x.ceilingRank < x.nowRank).slice(0, perTier);
  return { safe: by("safe"), bold: by("bold"), long: by("long") };
}

/* -------------------------------- Football -------------------------------- */

const FB_POS = ["QB", "RB", "WR", "TE"];

interface FbRaw {
  p: LabPlayer; growth: number | null; volume: number | null; eff: number | null; xgap: number | null;
  path: number | null; env: number | null; ceiling: number | null; nowRate: number; ceilingRate: number;
  dependent: boolean; trend: number[]; details: Partial<Record<SignalKey, string>>; risks: string[];
}

function shareOf(pos: string, x: UsageWeek) {
  return pos === "RB" ? Math.max(x.carShare ?? 0, (x.tgtShare ?? 0) * 0.8) : pos === "QB" ? (x.carShare ?? 0) : (x.tgtShare ?? 0);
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

    const last = u.slice(-3), before = u.slice(0, -3);
    const shNow = mean(last.map((x) => shareOf(p.pos, x)))!;
    const shBefore = before.length ? mean(before.map((x) => shareOf(p.pos, x)))! : null;
    const snapsNow = mean(last.map((x) => snap(p.id, x.w)).filter((v): v is number => v !== null));
    const snapsBefore = mean(before.map((x) => snap(p.id, x.w)).filter((v): v is number => v !== null));
    const growth = shBefore === null ? null : (shNow - shBefore) * 100 + (snapsNow !== null && snapsBefore !== null ? (snapsNow - snapsBefore) * 0.25 : 0);

    // Efficiency: EPA and yards per opportunity over all healthy games.
    const tgt = u.reduce((s, x) => s + (x.tgt ?? 0), 0), car = u.reduce((s, x) => s + x.car, 0);
    const recYd = u.reduce((s, x) => s + (x.recYd ?? 0), 0), rushYd = u.reduce((s, x) => s + (x.rushYd ?? 0), 0);
    const epaRec = u.some((x) => x.recEpa != null) ? u.reduce((s, x) => s + (x.recEpa ?? 0), 0) : null;
    const epaRush = u.some((x) => x.rushEpa != null) ? u.reduce((s, x) => s + (x.rushEpa ?? 0), 0) : null;
    const expl = u.some((x) => x.explosive != null) ? u.reduce((s, x) => s + (x.explosive ?? 0), 0) / u.length : null;
    let eff: number | null = null;
    if (p.pos === "QB") {
      const pe = u.filter((x) => x.passEpa != null), att = pe.reduce((s, x) => s + (x.att ?? 0), 0);
      eff = att >= 30 ? (pe.reduce((s, x) => s + (x.passEpa ?? 0), 0) / att) * 100 + rushYd / u.length * 0.05 : null;
    } else if (p.pos === "RB") {
      eff = car + tgt >= 15 ? (rushYd + recYd) / (car + tgt) + (epaRush !== null && car ? (epaRush / car) * 10 : 0) + (expl ?? 0) * 0.5 : null;
    } else {
      eff = tgt >= 8 ? recYd / tgt + (epaRec !== null ? (epaRec / tgt) * 10 : 0) + (expl ?? 0) * 0.5 : null;
    }

    const rzNow = mean(last.map((x) => rz(p.id, x.w)).filter((v): v is number => v !== null));
    const xp = mean(last.map((x) => expectedPpr(p.pos, x.tgt, x.car, rz(p.id, x.w))))!;
    const actual = mean(last.map((x) => x.ppr))!;
    const xgap = p.pos === "QB" ? null : xp - actual;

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

    const ceiling = u.length >= 3 ? Math.max(...u.map((x) => x.ppr)) / Math.max(4, rate) : null;
    const ceilingRate = Math.max(rate, actual, xgap !== null && xgap > 0 ? actual + xgap * 0.7 : actual, p.perWeek);

    if (growth !== null && growth >= 4) details.growth = `${p.pos === "RB" ? "Carry/target" : p.pos === "QB" ? "Rushing" : "Target"} share up ${r1(growth)} pts over his last 3 games${snapsNow !== null ? ` (${Math.round(snapsNow)}% snaps)` : ""}`;
    details.volume = `${Math.round(shNow * 100)}% ${p.pos === "RB" ? "of the backfield work" : p.pos === "QB" ? "of team carries" : "of team targets"} lately${rzNow ? ` · ${r1(rzNow)} red-zone looks/g` : ""}`;
    if (eff !== null) details.efficiency = p.pos === "QB" ? "Efficient passer by EPA per dropback" : p.pos === "RB" ? `${r1((rushYd + recYd) / Math.max(1, car + tgt))} yards per touch` : `${r1(recYd / Math.max(1, tgt))} yards per target${expl ? ` · ${r1(expl)} explosive plays/g` : ""}`;
    if (xgap !== null && xgap > 1.5) details.xgap = `Usage says ${r1(xp)} pts/g, he's scored ${r1(actual)} — points should catch up`;
    if (env !== null) details.environment = mode === "next" ? (impliedFor.has(p.team) ? `Team implied for ${r1(impliedFor.get(p.team)!)} pts this week` : "Soft matchups ahead") : "Easy rest-of-season schedule";
    if (ceiling !== null) details.ceiling = `Best game: ${r1(Math.max(...u.map((x) => x.ppr)))} pts`;
    if (snapsNow !== null && snapsNow < 55) risks.push(`Only ${Math.round(snapsNow)}% of snaps — role could vanish`);
    if (availability(p.injury) !== "healthy") risks.push(`Carrying an injury tag (${p.injury})`);

    raws.push({ p, growth, volume: shNow * 100, eff, xgap, path, env, ceiling, nowRate: rate, ceilingRate, dependent, trend: u.slice(-8).map((x) => Math.round(shareOf(p.pos, x) * 100)), details, risks });
  }

  const out: BreakoutPick<LabPlayer>[] = [];
  for (const pos of FB_POS) {
    const group = raws.filter((r) => r.p.pos === pos);
    const rates = (ratesByPos.get(pos) ?? []).sort((a, b) => b - a);
    const col = (f: (r: FbRaw) => number | null) => group.map(f);
    for (const r of group) {
      const nowRank = rankOf(r.nowRate, rates);
      if (nowRank <= (ELITE[pos] ?? 10)) continue;
      const ceilingRank = rankOf(r.ceilingRate, rates.filter((x) => x !== r.nowRate));
      const gapScore = clamp(((nowRank - ceilingRank) / Math.max(1, nowRank)) * 160);
      const sig = (key: SignalKey, v: number | null, all: (number | null)[]): Signal => ({ key, label: SIGNAL_LABEL[key], score: percentile(v, all), detail: r.details[key] ?? null });
      const signals: Signal[] = [
        sig("growth", r.growth, col((x) => x.growth)),
        sig("volume", r.volume, col((x) => x.volume)),
        sig("efficiency", r.eff, col((x) => x.eff)),
        sig("xgap", r.xgap, col((x) => x.xgap)),
        { key: "path", label: SIGNAL_LABEL.path, score: r.path, detail: r.details.path ?? null },
        sig("environment", r.env, col((x) => x.env)),
        sig("ceiling", r.ceiling, col((x) => x.ceiling)),
        { key: "gap", label: SIGNAL_LABEL.gap, score: Math.round(gapScore), detail: ceilingRank < nowRank ? `${pos}${nowRank} by points now, plays like a ${pos}${ceilingRank}` : null },
      ];
      const pick = finish(r.p, r.p.id, pos, signals, mode, nowRank, ceilingRank, r.nowRate, r.ceilingRate, r.dependent, r.trend, r.risks);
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
    const ceilingRate = Math.max(p.season, form ?? 0, eff !== null && use ? eff * use.now : 0, p.proj);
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

/* ------------------------- Private HQ (admin values) ------------------------ */


/**
 * Same scoring core on the private HQ asset list: weekly touches trend,
 * private projection vs production, private model rank vs market rank,
 * snaps/red zone from HQ extras and schedule ease.
 */
export function hqBreakouts(assets: LabAsset[], usage: Record<string, { snap: number | null; rz: number; rostered: number | null }> | undefined, mode: BreakoutMode): BreakoutPick<LabAsset>[] {
  const skill = assets.filter((a) => a.kind !== "pick" && FB_POS.includes(a.position));
  const out: BreakoutPick<LabAsset>[] = [];
  for (const pos of FB_POS) {
    const group = skill.filter((a) => a.position === pos);
    const rates = group.map((a) => a.ppg ?? 0).sort((a, b) => b - a);
    const raw = group.filter((a) => availability(a.injury) !== "long" && !(mode === "next" && isOut(a.injury)) && a.usage.length >= 2).map((a) => {
      const u = a.usage, last = u.slice(-3), before = u.slice(0, -3);
      const growth = before.length ? (mean(last)! - mean(before)!) : null;
      const xgap = a.ppg !== null ? a.weekly - a.ppg : null;
      const gap = a.marketRank !== null && a.modelRank !== null ? a.marketRank - a.modelRank : null;
      const ex = usage?.[a.id];
      return { a, growth, volume: mean(last), eff: a.ppg !== null && mean(u)! > 0 ? a.ppg / mean(u)! : null, xgap, gap, env: a.schedule, ceiling: a.ceiling != null && a.ppg ? a.ceiling / Math.max(4, a.ppg) : null, snap: ex?.snap ?? null, rz: ex?.rz ?? null };
    });
    const col = (f: (r: (typeof raw)[number]) => number | null) => raw.map(f);
    for (const r of raw) {
      const nowRate = r.a.ppg ?? 0;
      const nowRank = rankOf(nowRate, rates);
      if (nowRank <= (ELITE[pos] ?? 10)) continue;
      const ceilingRate = Math.max(nowRate, r.a.weekly, r.a.ceiling ? (nowRate + r.a.ceiling) / 2 * 0.85 : 0);
      const ceilingRank = rankOf(ceilingRate, rates.filter((x) => x !== nowRate));
      const sig = (key: SignalKey, v: number | null, all: (number | null)[], detail: string | null): Signal => ({ key, label: SIGNAL_LABEL[key], score: percentile(v, all), detail });
      const signals: Signal[] = [
        sig("growth", r.growth, col((x) => x.growth), r.growth !== null && r.growth > 1 ? `Touches up ${r1(r.growth)} a game over his last 3` : null),
        sig("volume", r.volume, col((x) => x.volume), r.volume !== null ? `${r1(r.volume)} touches a game lately${r.snap !== null ? ` · ${Math.round(r.snap)}% snaps` : ""}` : null),
        sig("efficiency", r.eff, col((x) => x.eff), r.eff !== null ? `${r1(r.eff)} pts per touch` : null),
        sig("xgap", r.xgap, col((x) => x.xgap), r.xgap !== null && r.xgap > 1 ? `Private projection ${r1(r.a.weekly)} vs ${r1(nowRate)} scored` : null),
        { key: "path", label: SIGNAL_LABEL.path, score: r.rz !== null ? Math.min(100, r.rz * 12) : null, detail: r.rz ? `${r.rz} red-zone touches this season` : null },
        sig("environment", r.env, col((x) => x.env), r.env >= 60 ? "Easy rest-of-season schedule" : null),
        sig("ceiling", r.ceiling, col((x) => x.ceiling), r.a.ceiling ? `Ceiling game ${r1(r.a.ceiling)} pts` : null),
        sig("gap", r.gap, col((x) => x.gap), r.gap !== null && r.gap > 5 ? `Your model ranks him ${r.gap} spots above the market` : null),
      ];
      const trend = r.a.usage.slice(-8);
      const pick = finish(r.a, r.a.id, pos, signals, mode, nowRank, ceilingRank, nowRate, ceilingRate, false, trend, availability(r.a.injury) !== "healthy" ? [`Carrying an injury tag (${r.a.injury})`] : []);
      if (pick) out.push(pick);
    }
  }
  return out;
}
