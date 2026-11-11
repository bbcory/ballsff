/**
 * Who goes on each planned post (pure, tested). Starts from the same
 * candidate lists the Creator Studio builder uses, then applies context so
 * every pick is defensible on its own:
 *  - forward-looking posts (start/sit, waivers, matchups) drop players who are
 *    out, doubtful, on bye, or whose game already kicked off; "questionable"
 *    players are left off start calls;
 *  - fill-in starters (only starting because the lead is hurt short-term)
 *    don't headline waiver or rest-of-season posts;
 *  - buy-low / sell-high come from the Lab prediction engine (the same calls
 *    the Lab's track record grades), starters only;
 *  - nobody featured in the last three days repeats, at most one player per
 *    NFL team, and no more than two at one position on a mixed post;
 *  - trade posts use the shared trade engine (packageValue / verdict), the
 *    same numbers as the public trade calculator.
 */
import { graphicCandidates, type GraphicTemplate } from "@/components/creator/graphic-model";
import { isOut, packageValue, tradeVerdict, type LabPlayer } from "./lab";
import type { LabIntel } from "./lab-boards";
import { depthChart, type RoleInfo } from "./player-context";
import { buildForecasts, forecastBoard, type Forecast } from "./prediction-engine";
import { isTradeKind, type SlotKind, type TradeKind } from "./content-plan";
import { buildSlate, capSlate, maxPlayersFor, slateProblems } from "@/components/creator/post-brief";

const FORWARD: GraphicTemplate[] = ["waiver", "waiver_tiers", "smash", "tough", "plays", "start_sit", "matchup_tiers", "playoffs", "risers"];
const START_CALLS: GraphicTemplate[] = ["smash", "plays", "start_sit", "matchup_tiers"];
const ROS: GraphicTemplate[] = ["waiver", "waiver_tiers", "risers", "buy_low", "sell_high", "playoffs", "outlook", "spotlight"];

/** How many players each kind of post shows. */
export function slotSize(kind: GraphicTemplate) {
  if (kind === "start_sit") return 2;
  if (kind === "spotlight" || kind === "outlook" || kind === "shock" || kind === "stat_sheet") return 1;
  if (kind === "waiver_tiers" || kind === "matchup_tiers") return 5;
  return 4;
}

export interface PickContext {
  /** Now, in ms (games that started are left out of forward-looking posts). */
  now: number;
  /** Players featured in the last three days of posts. */
  recent: Set<string>;
  /** Recorded week for recaps. */
  week: number;
}

const questionable = (p: LabPlayer) => /questionable|^q$/i.test(p.injury ?? "");
const started = (p: LabPlayer, now: number) => Boolean(p.kickoff && Date.parse(p.kickoff) <= now);

/** Context filter for one post's candidates. */
export function contextOk(p: LabPlayer, kind: GraphicTemplate, ctx: PickContext, roles: Map<string, RoleInfo>) {
  if (ctx.recent.has(p.id)) return false;
  if (FORWARD.includes(kind)) {
    if (isOut(p.injury) || !p.opp || p.week <= 0 || started(p, ctx.now)) return false;
    if (START_CALLS.includes(kind) && questionable(p)) return false;
  }
  if (ROS.includes(kind) && roles.get(p.id)?.fillIn) return false;
  return true;
}

/** Keep variety: one player per NFL team; on mixed-position posts at most two per position. */
export function diversify(list: LabPlayer[], n: number, mixed: boolean) {
  const out: LabPlayer[] = [];
  const teams = new Set<string>(), pos: Record<string, number> = {};
  for (const p of list) {
    if (out.length >= n) break;
    if (p.team && teams.has(p.team)) continue;
    if (mixed && (pos[p.pos] ?? 0) >= 2) continue;
    out.push(p);
    if (p.team) teams.add(p.team);
    pos[p.pos] = (pos[p.pos] ?? 0) + 1;
  }
  return out;
}

/** Start/sit needs two players a manager could really be choosing between: same position, close projections. */
export function startSitPair(list: LabPlayer[]) {
  for (const a of list) {
    const b = list.find((o) => o.id !== a.id && o.pos === a.pos && o.team !== a.team && Math.abs(o.week - a.week) <= Math.max(1.5, a.week * 0.12));
    if (b) return [a, b];
  }
  return list.slice(0, 2);
}

function fromForecasts(forecasts: Forecast[], call: "buy_low" | "sell_high"): LabPlayer[] {
  return forecastBoard(forecasts, call, "ALL", 20, "starter").map((f) => f.player);
}

/** Player ids for a graphic post (legacy path; the calendar uses pickSlate). */
export function pickGraphic(kind: GraphicTemplate, players: LabPlayer[], intel: LabIntel | null, ctx: PickContext, forecasts?: Forecast[]) {
  const roles = depthChart(players, intel?.usage);
  const base = kind === "buy_low" || kind === "sell_high"
    ? fromForecasts(forecasts ?? buildForecasts(players, intel), kind)
    : graphicCandidates(players, intel, kind, ctx.week, "ALL");
  const filtered = base.filter((p) => contextOk(p, kind, ctx, roles));
  const n = slotSize(kind);
  if (kind === "start_sit") return startSitPair(filtered).map((p) => p.id);
  return diversify(filtered, n, true).map((p) => p.id);
}

/** The editorial slate for a post: players, their calls, the why-lines, the bands, and any reason it doesn't clear the bar. */
export function pickSlate(kind: GraphicTemplate, players: LabPlayer[], intel: LabIntel | null, ctx: PickContext & { exclude?: Set<string>; format?: string; market?: Map<string, import("./waiver-picks").MarketSignal> }, forecasts?: Forecast[]) {
  const slate = capSlate(buildSlate(kind, players, intel, { now: ctx.now, recent: ctx.recent, exclude: ctx.exclude, week: ctx.week, market: ctx.market }, forecasts ?? buildForecasts(players, intel)), maxPlayersFor(ctx.format ?? "story"));
  return { ...slate, issues: [...slate.issues, ...slateProblems(slate.ids, players, intel, kind)] };
}

/* ------------------------------------------------------------------ */
/* Trade posts                                                         */
/* ------------------------------------------------------------------ */

export interface TradePick { a: string[]; b: string[]; headline: string; verdict: string; shareA: number }

const relevant = (p: LabPlayer) => ["QB", "RB", "WR", "TE"].includes(p.pos) && !isOut(p.injury) && p.value >= 55 && p.vor > 0;

function read(a: LabPlayer[], b: LabPlayer[]) {
  const va = packageValue(a), vb = packageValue(b);
  const gap = va + vb > 0 ? (va - vb) / (va + vb) : 0;
  return { gap, verdict: tradeVerdict(gap), shareA: va + vb > 0 ? Math.round((100 * vb) / (va + vb)) : 50 };
}

/** Deterministic variety: the same day always builds the same post, different days differ. */
function rotate<T>(list: T[], seed: number) {
  if (!list.length) return list;
  const k = ((seed % list.length) + list.length) % list.length;
  return [...list.slice(k), ...list.slice(0, k)];
}

export function pickTrade(kind: TradeKind, players: LabPlayer[], intel: LabIntel | null, ctx: PickContext, seed: number, forecasts?: Forecast[]): TradePick | null {
  const pool = players.filter((p) => relevant(p) && !ctx.recent.has(p.id)).sort((x, y) => y.vor - x.vor).slice(0, 90);
  if (kind === "trade_idea") {
    const all = forecasts ?? buildForecasts(players, intel);
    const sells = rotate(fromForecasts(all, "sell_high").filter((p) => pool.includes(p)), seed);
    const buys = fromForecasts(all, "buy_low").filter((p) => pool.includes(p));
    for (const s of sells) {
      const b = buys.find((x) => x.team !== s.team && Math.abs(read([s], [x]).gap) <= 0.08);
      if (b) { const r = read([s], [b]); return { a: [s.id], b: [b.id], headline: "Trade idea: sell high, buy low", verdict: r.verdict, shareA: r.shareA }; }
    }
    return null;
  }
  if (kind === "trade_fair") {
    // 1-for-1 across positions, or a 2-for-1, landing inside the "fair" band.
    const tops = rotate(pool.slice(0, 40), seed);
    for (const star of tops) {
      const one = pool.find((x) => x.id !== star.id && x.pos !== star.pos && x.team !== star.team && Math.abs(read([star], [x]).gap) <= 0.04);
      if (one && seed % 2 === 0) { const r = read([star], [one]); return { a: [star.id], b: [one.id], headline: "Fair or fleece? You make the call", verdict: r.verdict, shareA: r.shareA }; }
      const rest = pool.filter((x) => x.id !== star.id && x.team !== star.team && x.vor < star.vor);
      for (let i = 0; i < rest.length; i++) for (let j = i + 1; j < rest.length; j++) {
        const pair = [rest[i]!, rest[j]!];
        if (pair[0]!.team === pair[1]!.team) continue;
        if (Math.abs(read([star], pair).gap) <= 0.04) { const r = read([star], pair); return { a: [star.id], b: pair.map((p) => p.id), headline: "Fair or fleece? You make the call", verdict: r.verdict, shareA: r.shareA }; }
      }
    }
    return null;
  }
  // trade_trap: same position, similar points per game, very different value.
  const tops = rotate(pool.slice(0, 60), seed);
  for (const a of tops) {
    const b = pool.find((x) => x.id !== a.id && x.pos === a.pos && x.team !== a.team && Math.abs(x.ppg - a.ppg) <= Math.max(1, a.ppg * 0.08) && Math.abs(read([a], [x]).gap) >= 0.12);
    if (b) { const r = read([a], [b]); return { a: [a.id], b: [b.id], headline: "Looks even. The calculator disagrees.", verdict: r.verdict, shareA: r.shareA }; }
  }
  return null;
}

export function isTrade(kind: SlotKind): kind is TradeKind {
  return isTradeKind(kind);
}
