/**
 * Prediction engine — pure, client-safe forecast for NFL skill players.
 * Blends production, recent trend, usage, efficiency vs expected, advanced
 * feeds, role/injury context, upcoming game script and schedule into
 * breakout / buy-low / sell-high scores. Every signal is a within-position
 * percentile; missing signals are skipped and weights renormalised, so a
 * gap in the feed never becomes an invented number. It never changes
 * projections — it explains and ranks around them.
 */
import type { LabPlayer } from "./lab";
import { isOut } from "./lab";
import { expectedFromVolume, upcomingScheduleRanks, type LabIntel, type UsageWeek } from "./lab-boards";
import { availability, depthChart } from "./player-context";
import { playerForecastContext, type ForecastContext } from "./prediction-context";

export type ForecastCall = "breakout" | "buy_low" | "sell_high" | "hold";
export type EvidenceGroup = "Production" | "Trend" | "Usage" | "Efficiency" | "Advanced" | "Context" | "Game script" | "Schedule";
export type SignalKey = "usageLevel" | "usageTrend" | "snapTrend" | "due" | "overperf" | "tdLuck" | "talent" | "explosive" | "script" | "schedule" | "role" | "projTrend" | "form" | "room" | "quarterback" | "weapons";

export interface Evidence {
  key: SignalKey;
  group: EvidenceGroup;
  label: string;
  /** Short readable value, e.g. "24% → 29%". */
  value: string;
  /** 0–100 percentile within position. */
  score: number;
  /** Plain explanation of the number. */
  detail: string;
  /** Context scores are directional, not position percentiles. */
  scale?: "context";
}

export interface ScriptWeek { week: number; opp: string; home: boolean; ease: number | null; implied: number | null; spread: number | null; total: number | null; script: "shootout" | "leading" | "trailing" | "neutral" | null }

export interface Forecast {
  player: LabPlayer;
  id: string;
  pos: string;
  scores: Record<Exclude<ForecastCall, "hold">, number>;
  call: ForecastCall;
  /** Score of the chosen call. */
  strength: number;
  /** 0–100: signal coverage × sample size × agreement. */
  confidence: number;
  evidence: Evidence[];
  /** Evidence for the call, strongest first. */
  support: Evidence[];
  /** Evidence against the call, strongest first. */
  against: Evidence[];
  risks: string[];
  script: ScriptWeek[];
  metrics: {
    recent: number | null; season: number; expected: number | null; shareNow: number | null; shareBefore: number | null;
    snapNow: number | null; snapBefore: number | null; wopr: number | null; adot: number | null; epa: number | null;
    rz: number | null; tdShare: number | null; games: number; trendPts: number | null; scheduleRank: number | null; teams: number;
  };
  role: string | null;
  context?: ForecastContext;
}

/** Weights per call. Positive = signal high supports the call; negative = signal low supports it. */
export const CALL_WEIGHTS: Record<Exclude<ForecastCall, "hold">, Partial<Record<SignalKey, number>>> = {
  // Tuned by replaying 2025 weeks 5-14 and 2026 weeks 5-6: top picks per position vs the pool over the next 4 games (scripts/backtest notes in AGENTS.md).
  breakout: { usageTrend: 0.28, snapTrend: 0.1, usageLevel: 0.12, due: 0.11, talent: 0.05, explosive: 0.04, role: 0.1, script: 0.07, schedule: 0.05, projTrend: 0.04 },
  buy_low: { due: 0.5, usageLevel: 0.18, usageTrend: 0.06, talent: 0.06, tdLuck: -0.08, schedule: 0.12, script: 0.06, role: 0.08 },
  sell_high: { overperf: 0.13, tdLuck: 0.13, usageTrend: -0.1, schedule: -0.19, talent: -0.1, script: -0.06, role: -0.09, form: 0.1 },
};

export const CALL_LABEL: Record<ForecastCall, string> = { breakout: "Breakout", buy_low: "Buy low", sell_high: "Sell high", hold: "Hold" };
const GROUP: Record<SignalKey, EvidenceGroup> = { usageLevel: "Usage", usageTrend: "Trend", snapTrend: "Trend", due: "Efficiency", overperf: "Efficiency", tdLuck: "Efficiency", talent: "Advanced", explosive: "Advanced", script: "Game script", schedule: "Schedule", role: "Context", projTrend: "Trend", form: "Production", room: "Context", quarterback: "Context", weapons: "Context" };

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const mean = (xs: (number | null | undefined)[]) => { const v = xs.filter(isNum); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
const r1 = (n: number) => Math.round(n * 10) / 10;
const clamp = (n: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, n));

/** Least-squares slope over values in chronological order (per week). */
export function slope(ys: number[]) {
  if (ys.length < 3) return null;
  const n = ys.length, mx = (n - 1) / 2, my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0, den = 0;
  ys.forEach((y, i) => { num += (i - mx) * (y - my); den += (i - mx) ** 2; });
  return den ? num / den : 0;
}

/** Percentile of v among values (0–100); null when v is null or too few peers. */
export function percentile(v: number | null, values: number[]) {
  if (v === null || values.length < 5) return null;
  let below = 0, equal = 0;
  for (const x of values) { if (x < v) below++; else if (x === v) equal++; }
  return clamp(((below + equal / 2) / values.length) * 100);
}

function shareOf(pos: string, x: UsageWeek) {
  if (pos === "RB") return (x.carShare ?? 0) * 0.65 + (x.tgtShare ?? 0) * 0.35;
  if (pos === "QB") return null;
  return x.tgtShare;
}
const expected = (pos: string, x: UsageWeek) => { const value = x.x?.["xfp"]; return isNum(value) ? value : pos === "QB" ? null : expectedFromVolume(pos, x); };
const epaPerPlay = (pos: string, x: UsageWeek) => {
  if (pos === "QB") return isNum(x.passEpa) && isNum(x.att) && x.att > 0 ? x.passEpa / x.att : null;
  const plays = x.car + (x.tgt ?? 0);
  const e = (x.recEpa ?? 0) + (x.rushEpa ?? 0);
  return plays > 0 && (isNum(x.recEpa) || isNum(x.rushEpa)) ? e / plays : null;
};

interface Raw {
  p: LabPlayer; u: UsageWeek[]; recent: number | null; expected: number | null; shareNow: number | null; shareBefore: number | null; shareSlope: number | null;
  snapNow: number | null; snapBefore: number | null; snapSlope: number | null; wopr: number | null; adot: number | null; epa: number | null; explosive: number | null;
  rz: number | null; tdShare: number | null; trendPts: number | null;
}

function rawFor(p: LabPlayer, intel: LabIntel): Raw | null {
  const u = [...(intel.usage[p.id] ?? [])].sort((a, b) => b.w - a.w).slice(0, 6);
  if (u.length < 3) return null;
  const last3 = u.slice(0, 3), chrono = [...u].reverse();
  const shares = chrono.map((x) => shareOf(p.pos, x)).filter(isNum).map((s) => s * 100);
  const snapFor = (w: number) => { const v = intel.extra?.[p.id]?.snap?.[String(w)]; return isNum(v) ? (v <= 1 ? v * 100 : v) : null; };
  const snaps = chrono.map((x) => snapFor(x.w)).filter(isNum);
  const shareNow = mean(u.slice(0, 2).map((x) => shareOf(p.pos, x)));
  const shareBefore = mean(u.slice(2).map((x) => shareOf(p.pos, x)));
  const tdRows = last3.filter((x) => isNum(x.tds));
  const ppr3 = last3.reduce((s, x) => s + x.ppr, 0);
  const rzs = last3.map((x) => intel.extra?.[p.id]?.rz?.[String(x.w)]).filter(isNum);
  const exp3 = last3.map((x) => expected(p.pos, x)).filter(isNum);
  const plays = last3.reduce((s, x) => s + x.car + (x.tgt ?? 0), 0);
  return {
    p, u,
    recent: mean(last3.map((x) => x.ppr)),
    expected: exp3.length >= 2 ? mean(exp3) : null,
    shareNow: shareNow === null ? null : shareNow * 100,
    shareBefore: shareBefore === null ? null : shareBefore * 100,
    shareSlope: slope(shares),
    snapNow: mean(u.slice(0, 2).map((x) => snapFor(x.w))),
    snapBefore: mean(u.slice(2).map((x) => snapFor(x.w))),
    snapSlope: slope(snaps),
    wopr: mean(last3.map((x) => x.wopr)),
    adot: mean(last3.map((x) => x.x?.["adot"])),
    epa: mean(last3.map((x) => epaPerPlay(p.pos, x))),
    explosive: plays > 0 && last3.some((x) => isNum(x.explosive)) ? last3.reduce((s, x) => s + (x.explosive ?? 0), 0) / plays : null,
    rz: rzs.length ? mean(rzs) : null,
    tdShare: tdRows.length === last3.length && ppr3 > 0 ? (tdRows.reduce((s, x) => s + (x.tds ?? 0), 0) * 6) / ppr3 : null,
    trendPts: slope(chrono.map((x) => x.ppr)),
  };
}

/** Upcoming opponents with matchup ease (vs league average allowed) and, when posted, the betting-line script. */
export function scriptOutlook(p: LabPlayer, intel: LabIntel, n = 4): ScriptWeek[] {
  const allowed = intel.allowed.filter((a) => a.pos === p.pos && isNum(a.season));
  const lg = mean(allowed.map((a) => a.season));
  const out: ScriptWeek[] = [];
  for (let w = intel.week; w < intel.week + n; w++) {
    const g = intel.games.find((x) => x.week === w && (x.home === p.team || x.away === p.team));
    if (!g) continue;
    const home = g.home === p.team, opp = home ? g.away : g.home;
    const a = allowed.find((x) => x.team === opp)?.season ?? null;
    const ease = a !== null && lg ? r1(((a - lg) / lg) * 100) : null;
    const o = w === intel.week ? intel.odds.find((x) => x.home === g.home && x.away === g.away) : undefined;
    const implied = o ? (home ? o.impliedHome : o.impliedAway) : null;
    const spread = o && isNum(o.spreadHome) ? (home ? o.spreadHome : -o.spreadHome) : null;
    const total = o?.total ?? null;
    const script = !o ? null : isNum(total) && total >= 48 ? "shootout" : isNum(spread) && spread <= -4 ? "leading" : isNum(spread) && spread >= 4 ? "trailing" : "neutral";
    out.push({ week: w, opp, home, ease, implied: isNum(implied) ? r1(implied) : null, spread: isNum(spread) ? r1(spread) : null, total: isNum(total) ? total : null, script });
  }
  return out;
}

/** Position-aware script fit 0–100: favored RBs and trailing/high-total pass catchers gain. */
export function scriptFit(pos: string, s: ScriptWeek | undefined) {
  if (!s || s.script === null) return null;
  let v = 50;
  if (isNum(s.implied)) v += (s.implied - 22) * 2.2;
  if (isNum(s.spread)) {
    if (pos === "RB") v += -s.spread * 1.8;
    else if (pos === "WR" || pos === "TE") v += s.spread * 1.1;
    else v += -Math.abs(s.spread) * 0.5;
  }
  return clamp(Math.round(v));
}

function scoreCall(sig: Partial<Record<SignalKey, number>>, weights: Partial<Record<SignalKey, number>>) {
  let total = 0, used = 0, all = 0;
  for (const [k, w] of Object.entries(weights) as [SignalKey, number][]) {
    all += Math.abs(w);
    const s = sig[k];
    if (!isNum(s)) continue;
    total += Math.abs(w) * (w > 0 ? s : 100 - s);
    used += Math.abs(w);
  }
  return { score: used ? total / used : 0, coverage: all ? used / all : 0 };
}

/** Weekly points a player must already average to carry trade value. */
export const STARTER_FLOOR: Record<string, number> = { QB: 15, RB: 9, WR: 9, TE: 7 };
/**
 * Sell-high needs something to sell: a real weekly starter at his position, not a backup/handcuff whose value is
 * only "in case the starter gets hurt". Fill-ins count only while they're producing like a starter.
 */
export function hasStarterValue(p: { pos: string; perWeek: number }, role: { role?: string; fillIn?: boolean } | undefined, rank: number, startable: number) {
  if (role && role.role !== "lead" && !role.fillIn) return false;
  return rank <= startable && p.perWeek >= (STARTER_FLOOR[p.pos] ?? 9);
}

export function buildForecasts(players: LabPlayer[], intel: LabIntel | null, opts: { teams?: number } = {}): Forecast[] {
  if (!intel?.lastWeek) return [];
  const roles = depthChart(players, intel.usage);
  const pool = players.filter((p) => ["QB", "RB", "WR", "TE"].includes(p.pos) && availability(p.injury) !== "long" && p.perWeek >= 3);
  const raws = pool.map((p) => rawFor(p, intel)).filter((r): r is Raw => r !== null);
  const byPos = new Map<string, Raw[]>();
  for (const r of raws) { const list = byPos.get(r.p.pos) ?? []; list.push(r); byPos.set(r.p.pos, list); }
  const sched = new Map(["QB", "RB", "WR", "TE"].map((pos) => [pos, upcomingScheduleRanks(intel, pos, intel.week)]));
  const out: Forecast[] = [];
  const teamsN = opts.teams ?? 12;

  for (const [pos, list] of byPos) {
    const vals = (f: (r: Raw) => number | null) => list.map(f).filter(isNum);
    const due = (r: Raw) => (r.expected !== null && r.recent !== null ? r.expected - r.recent : null);
    const form = (r: Raw) => (r.recent !== null ? r.recent - r.p.perWeek : null);
    const talent = (r: Raw) => { const e = r.epa, w = r.wopr; return e === null && w === null ? null : (e ?? 0) * 10 + (w ?? 0) * 10; };
    const pools = {
      usageLevel: vals((r) => r.shareNow), usageTrend: vals((r) => r.shareSlope), snapTrend: vals((r) => r.snapSlope), due: vals(due),
      tdLuck: vals((r) => r.tdShare), talent: vals(talent), explosive: vals((r) => r.explosive), projTrend: vals((r) => r.p.trend), form: vals(form),
    };
    const ranked = [...list].sort((a, b) => b.p.perWeek - a.p.perWeek);
    const rankOf = new Map(ranked.map((r, i) => [r.p.id, i + 1]));
    const startable = Math.round((pos === "QB" ? 14 : pos === "TE" ? 14 : 40) * teamsN / 12);

    for (const r of list) {
      const p = r.p, role = roles.get(p.id), av = availability(p.injury);
      const context = playerForecastContext(p, players, intel);
      const sw = scriptOutlook(p, intel);
      const sr = sched.get(pos)?.get(p.team) ?? null, teams = sched.get(pos)?.size ?? 32;
      const sig: Partial<Record<SignalKey, number>> = {};
      const put = (k: SignalKey, v: number | null) => { if (isNum(v)) sig[k] = Math.round(v); };
      put("usageLevel", percentile(r.shareNow, pools.usageLevel));
      put("usageTrend", percentile(r.shareSlope, pools.usageTrend));
      put("snapTrend", percentile(r.snapSlope, pools.snapTrend));
      const d = due(r);
      put("due", percentile(d, pools.due));
      if (isNum(sig.due)) sig.overperf = 100 - sig.due;
      put("tdLuck", percentile(r.tdShare, pools.tdLuck));
      put("talent", percentile(talent(r), pools.talent));
      put("explosive", percentile(r.explosive, pools.explosive));
      put("projTrend", percentile(p.trend, pools.projTrend));
      put("form", percentile(form(r), pools.form));
      put("script", scriptFit(pos, sw[0]));
      if (sr !== null && teams > 1) put("schedule", 100 - ((sr - 1) / (teams - 1)) * 100);
      const roleScore = role?.fillIn ? 30 : role?.leadOnIr ? 72 : role?.role === "lead" ? 78 : role?.role === "backup" ? 40 : role ? 25 : null;
      put("role", roleScore === null ? null : roleScore - (av === "questionable" ? 12 : 0));

      const calls = {
        breakout: scoreCall(sig, CALL_WEIGHTS.breakout),
        buy_low: scoreCall(sig, CALL_WEIGHTS.buy_low),
        sell_high: scoreCall(sig, CALL_WEIGHTS.sell_high),
      };
      // Context is an independently capped overlay; replay-tuned base weights remain unchanged.
      // No fitted-accuracy claim: paired splits are observational, shrunk toward neutral.
      const contextDelta = Math.max(-12, Math.min(12, context.observations.reduce((s,x) => s + x.direction * 12, 0)));
      calls.breakout.score = clamp(calls.breakout.score + contextDelta);
      calls.buy_low.score = clamp(calls.buy_low.score + contextDelta);
      calls.sell_high.score = clamp(calls.sell_high.score - contextDelta);
      const rank = rankOf.get(p.id) ?? 99;
      const elite = rank <= (({ QB: 4, RB: 6, WR: 8, TE: 3 } as Record<string, number>)[pos] ?? 0);
      // Gates keep calls meaningful: breakouts need room to climb, buys need a cheaper price, sells need a hot stretch on a relevant player.
      const eligible = {
        breakout: !elite && !role?.fillIn && !isOut(p.injury) && !context.squeeze,
        buy_low: r.recent !== null && r.recent < p.perWeek * 1.02 && rank <= startable * 1.3 && !role?.fillIn && !context.squeeze && !isOut(p.injury),
        sell_high: r.recent !== null && r.recent > p.perWeek * 1.05 && hasStarterValue(p, role, rank, startable) && !isOut(p.injury),
      };
      let call: ForecastCall = "hold", strength = 0;
      for (const k of ["buy_low", "sell_high", "breakout"] as const) {
        const s = calls[k].score;
        if (eligible[k] && s >= 60 && s > strength) { call = k; strength = s; }
      }
      if (role?.fillIn && r.recent !== null && r.recent >= 10 && hasStarterValue(p, role, rank, startable)) { call = "sell_high"; strength = Math.max(strength, 75); }

      const games = r.u.length;
      const coverage = call === "hold" ? 0.5 : calls[call].coverage;
      const evidence = buildEvidence(sig, r, sw, sr, teams, role?.note ?? null, p);
      for (const x of context.observations) evidence.push({ key:x.kind, group:"Context", label:x.label, value:`${x.games} paired games`, score:Math.round(50+x.direction*50), detail:x.detail, scale:"context" });
      const w = call === "hold" ? {} : CALL_WEIGHTS[call];
      const dir = (e: Evidence) => { if(e.scale === "context") return (call === "sell_high" ? 50-e.score : e.score-50)*.3; const wt = w[e.key]; return isNum(wt) ? (wt > 0 ? e.score - 50 : 50 - e.score) * Math.abs(wt) : 0; };
      const support = evidence.filter((e) => dir(e) > 1.2).sort((a, b) => dir(b) - dir(a));
      const against = evidence.filter((e) => dir(e) < -1.2).sort((a, b) => dir(a) - dir(b));
      const agree = support.length + against.length ? support.length / (support.length + against.length) : 0.5;
      const confidence = Math.round(clamp(coverage * 45 + Math.min(1, games / 5) * 25 + agree * 30));
      const risks: string[] = [];
      if (av === "questionable") risks.push(`Listed ${p.injury} — check the final status.`);
      if (role?.fillIn) risks.push(role.note ?? "Fill-in role: the starter takes work back when healthy.");
      if (role?.leadOnIr) risks.push(role.note ?? "The usual lead is out; his return changes this.");
      if (isNum(r.tdShare) && r.tdShare >= 0.4) risks.push(`${Math.round(r.tdShare * 100)}% of recent points came on touchdowns.`);
      if (games < 4) risks.push(`Only ${games} games of usage in the sample.`);
      if (isNum(sig.schedule) && sig.schedule <= 20) risks.push("One of the tougher next-four schedules at his spot.");
      risks.push(...context.gaps);

      out.push({
        player: p, id: p.id, pos,
        scores: { breakout: Math.round(eligible.breakout ? calls.breakout.score : 0), buy_low: Math.round(eligible.buy_low ? calls.buy_low.score : 0), sell_high: Math.round(eligible.sell_high ? calls.sell_high.score : 0) },
        call, strength: Math.round(strength), confidence, evidence, support, against, risks, script: sw,
        metrics: {
          recent: r.recent === null ? null : r1(r.recent), season: r1(p.ppg), expected: r.expected === null ? null : r1(r.expected),
          shareNow: r.shareNow === null ? null : r1(r.shareNow), shareBefore: r.shareBefore === null ? null : r1(r.shareBefore),
          snapNow: r.snapNow === null ? null : Math.round(r.snapNow), snapBefore: r.snapBefore === null ? null : Math.round(r.snapBefore),
          wopr: r.wopr === null ? null : Math.round(r.wopr * 100) / 100, adot: r.adot === null ? null : r1(r.adot), epa: r.epa === null ? null : Math.round(r.epa * 100) / 100,
          rz: r.rz === null ? null : r1(r.rz), tdShare: r.tdShare === null ? null : Math.round(r.tdShare * 100), games,
          trendPts: r.trendPts === null ? null : r1(r.trendPts), scheduleRank: sr, teams,
        },
        role: role?.note ?? null,
        context,
      });
    }
  }
  return out.sort((a, b) => b.strength - a.strength || b.confidence - a.confidence);
}

function buildEvidence(sig: Partial<Record<SignalKey, number>>, r: Raw, sw: ScriptWeek[], sr: number | null, teams: number, roleNote: string | null, p: LabPlayer): Evidence[] {
  const out: Evidence[] = [];
  const add = (key: SignalKey, label: string, value: string, detail: string) => { const s = sig[key]; if (isNum(s)) out.push({ key, group: GROUP[key], label, value, score: s, detail }); };
  const shareWord = p.pos === "RB" ? "opportunity share" : "target share";
  if (r.shareNow !== null) add("usageLevel", p.pos === "RB" ? "Opportunity share" : "Target share", `${r1(r.shareNow)}%`, `Last two games he's drawn ${r1(r.shareNow)}% ${shareWord}${r.shareBefore !== null ? `, versus ${r1(r.shareBefore)}% before that` : ""}.`);
  if (r.shareSlope !== null) add("usageTrend", "Usage trend", `${r.shareSlope >= 0 ? "+" : ""}${r1(r.shareSlope)} pts/wk`, `His ${shareWord} has moved ${r.shareSlope >= 0 ? "up" : "down"} about ${r1(Math.abs(r.shareSlope))} points a week across the sample.`);
  if (r.snapSlope !== null && r.snapNow !== null) add("snapTrend", "Snap trend", `${Math.round(r.snapNow)}%${r.snapBefore !== null ? ` (was ${Math.round(r.snapBefore)}%)` : ""}`, `Playing time is ${r.snapSlope >= 0 ? "climbing" : "slipping"} — ${Math.round(r.snapNow)}% of snaps lately.`);
  if (r.expected !== null && r.recent !== null) {
    const gap = r1(r.expected - r.recent);
    add("due", "Points vs usage", `${r1(r.recent)} scored / ${r1(r.expected)} expected`, gap >= 0 ? `His usage is worth about ${r1(r.expected)} a game but he's scored ${r1(r.recent)} — ${gap} points of underperformance.` : `He's scoring ${r1(r.recent)} on usage worth about ${r1(r.expected)} — ${Math.abs(gap)} points above what the work usually returns.`);
    add("overperf", "Over expected", `${gap <= 0 ? "+" : "−"}${Math.abs(gap)}`, gap <= 0 ? `Running ${Math.abs(gap)} a game hot versus expected points.` : `Running ${gap} a game cold versus expected points.`);
  }
  if (r.tdShare !== null) add("tdLuck", "TD dependence", `${Math.round(r.tdShare * 100)}% of points`, `Touchdowns produced ${Math.round(r.tdShare * 100)}% of his last-three-game scoring.`);
  if (r.epa !== null || r.wopr !== null) add("talent", "Efficiency", [r.epa !== null ? `${r.epa >= 0 ? "+" : ""}${r.epa.toFixed(2)} EPA/play` : null, r.wopr !== null ? `${r.wopr.toFixed(2)} WOPR` : null].filter(Boolean).join(" · "), `His efficiency (${[r.epa !== null ? `${r.epa >= 0 ? "+" : ""}${r.epa.toFixed(2)} EPA per play` : null, r.wopr !== null ? `${r.wopr.toFixed(2)} weighted opportunity` : null].filter(Boolean).join(", ")}) sits in the ${ord(Math.round(sig.talent ?? 50))} percentile among ${p.pos}s.`);
  if (r.explosive !== null) add("explosive", "Explosive rate", `${Math.round(r.explosive * 100)}%`, `${Math.round(r.explosive * 100)}% of his touches lately went for chunk gains.`);
  const s0 = sw[0];
  if (s0) add("script", "Game script", s0.script === null ? "No line yet" : `${s0.home ? "vs" : "@"} ${s0.opp}${isNum(s0.implied) ? ` · ${s0.implied} implied` : ""}${isNum(s0.spread) ? ` · ${s0.spread > 0 ? "+" : ""}${s0.spread}` : ""}`, s0.script === "shootout" ? `A ${s0.total}-point total points to a shootout — more plays for everyone.` : s0.script === "leading" ? `His team is favored by ${Math.abs(s0.spread ?? 0)}; leads usually mean more running late.` : s0.script === "trailing" ? `His team is a ${s0.spread}-point underdog; trailing usually means more passing.` : "Lines point to a fairly even game.");
  if (sr !== null) add("schedule", "Next 4 schedule", `${ord(sr)} easiest of ${teams}`, `Across the next four weeks his matchups rank ${ord(sr)} easiest of ${teams} for ${p.pos}s.`);
  if (roleNote || isNum(sig.role)) add("role", "Role", roleNote ? "See note" : (sig.role ?? 0) >= 70 ? "Lead role" : "Shared/backup", roleNote ?? ((sig.role ?? 0) >= 70 ? "He's the lead option in his room." : "He shares work in his room."));
  add("projTrend", "Projection trend", `${p.trend >= 0 ? "+" : ""}${r1(p.trend)}`, `His weekly projection moved ${p.trend >= 0 ? "up" : "down"} ${r1(Math.abs(p.trend))} since last week.`);
  if (r.recent !== null) add("form", "Recent form", `${r1(r.recent)} vs ${r1(p.perWeek)} proj`, `He's averaged ${r1(r.recent)} the last three against a ${r1(p.perWeek)} rest-of-season projection.`);
  return out;
}

function ord(n: number) { const s = ["th", "st", "nd", "rd"], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || "th"); }

/** Ranking value: the call's score weighted by how much evidence backs it, so thin samples don't top the list. */
export const pickRating = (f: Forecast, call: Exclude<ForecastCall, "hold">) => Math.round(f.scores[call] * 0.7 + f.confidence * 0.3);
export type PickTier = "Best of the best" | "Strong" | "Solid";
export const pickTier = (rating: number): PickTier => (rating >= 80 ? "Best of the best" : rating >= 70 ? "Strong" : "Solid");

/** Player depth is current projected relevance, separate from prediction strength. */
export type ForecastDepth = "starter" | "deeper" | "sleeper";
export const FORECAST_DEPTH_LABEL: Record<ForecastDepth, string> = {
  starter: "Starter-level", deeper: "Deeper picks", sleeper: "Deep sleepers",
};
export const RELEVANCE_FLOORS: Record<ForecastDepth, Record<string, number>> = {
  starter: { QB: 18, RB: 12, WR: 12, TE: 9 },
  deeper: { QB: 15, RB: 9, WR: 9, TE: 7 },
  sleeper: { QB: 12, RB: 6, WR: 6, TE: 4 },
};

export function forecastPullDepth(f: Pick<Forecast, "pos" | "player">): ForecastDepth | null {
  const starter = RELEVANCE_FLOORS.starter[f.pos], deeper = RELEVANCE_FLOORS.deeper[f.pos];
  if (starter === undefined || deeper === undefined || !Number.isFinite(f.player.perWeek)) return null;
  return f.player.perWeek >= starter ? "starter" : f.player.perWeek >= deeper ? "deeper" : "sleeper";
}

/** Exclusive depth bands; sleepers still need projected or recorded-workload relevance. */
export function clearsForecastDepth(f: Pick<Forecast, "pos" | "player" | "metrics">, call: Exclude<ForecastCall, "hold">, depth: ForecastDepth) {
  const floor = RELEVANCE_FLOORS[depth][f.pos];
  if (floor === undefined || forecastPullDepth(f) !== depth) return false;
  const relevantPoints = call === "breakout" ? Math.max(f.player.perWeek, f.metrics.expected ?? 0) : f.player.perWeek;
  return relevantPoints >= floor;
}

export function forecastBoard(all: Forecast[], call: Exclude<ForecastCall, "hold">, pos = "ALL", n = 40, depth?: ForecastDepth) {
  return all.filter((f) => (pos === "ALL" || f.pos === pos) && f.scores[call] >= 55 && (depth === undefined || clearsForecastDepth(f, call, depth))).sort((a, b) => pickRating(b, call) - pickRating(a, call) || b.scores[call] - a.scores[call]).slice(0, n);
}
