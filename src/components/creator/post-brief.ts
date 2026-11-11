/**
 * Editorial rules for social posts (pure, tested). A post is only worth
 * posting when it tells a 12-team redraft manager something they'd act on,
 * so every topic has its own definition of who belongs on it:
 *  - start/sit posts live on borderline players (flex-range or 20–75% started),
 *    never locks like a top-12 RB — nobody needs to be told to start him;
 *  - sit posts need a reason a manager would hesitate to bench: a usual
 *    starter in a bad spot, a cold stretch, weather;
 *  - waiver posts come from waiver-picks.ts: under 45% rostered, a real recent
 *    job, and within reach of a 12-team starter at the position;
 *  - recap posts are about the surprise (the gap to the projection), not the
 *    biggest names.
 * Each player on a post gets a call (START, SIT, ADD, BUY…) and one line of
 * why, built only from the facts on the card. buildSlate also says when a
 * post doesn't clear the bar, so the calendar can flag it instead of posting
 * filler.
 */
import { isOut, type LabPlayer } from "@/lib/lab";
import type { LabIntel } from "@/lib/lab-boards";
import { depthChart } from "@/lib/player-context";
import { forecastBoard, type Forecast } from "@/lib/prediction-engine";
import { pickWaivers, waiverBoard } from "@/lib/waiver-picks";
import { defenseVs, graphicCandidates, recapDelta, recentEvidence, weekEvidence, type GraphicTemplate } from "./graphic-model";

export type Call = "START" | "SIT" | "FLEX" | "ADD" | "STASH" | "BUY" | "SELL" | "HOLD" | "BENCH" | "MOVE ON" | "BOOM" | "DUD" | "RISING" | "TARGET" | "SMASH" | "FADE" | "PLAY" | "STAR";

export interface SlateGroup { label: string; ids: string[] }
export interface Slate {
  ids: string[];
  calls: Record<string, Call>;
  whys: Record<string, string>;
  groups: SlateGroup[];
  /** Why the post doesn't clear the bar. Empty = good to go. */
  issues: string[];
}

export interface SlateContext {
  now: number;
  /** Featured in the last three days. */
  recent?: Set<string> | undefined;
  /** Already on the post (New picks asks for different players). */
  exclude?: Set<string> | undefined;
  /** Recorded week for recaps. */
  week: number;
  /** Other managers' adds (Sleeper trending, ESPN roster change) by player id — a vote on waiver posts, never a pass. */
  market?: Map<string, import("@/lib/waiver-picks").MarketSignal> | undefined;
}

/* ------------------------------------------------------------ bands */

/** 12-team lineups: QB, 2 RB, 2 WR, TE, flex. */
export const STARTERS: Record<string, number> = { QB: 12, RB: 24, WR: 36, TE: 12 };
const FLEX_END: Record<string, number> = { QB: 18, RB: 42, WR: 56, TE: 18 };
const POS = ["QB", "RB", "WR", "TE"];

const r1 = (n: number) => Math.round(n * 10) / 10;
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/** This week's rank at the position among healthy players, by projection. */
export function weekRanks(players: LabPlayer[]) {
  const out = new Map<string, number>();
  for (const pos of POS) {
    players.filter((p) => p.pos === pos && !isOut(p.injury) && p.week > 0).sort((a, b) => b.week - a.week).forEach((p, i) => out.set(p.id, i + 1));
  }
  return out;
}

export interface Lens { rank: (p: LabPlayer) => number; started: (p: LabPlayer) => number | null; rostered: (p: LabPlayer) => number | null }

export function lensFor(players: LabPlayer[], intel: LabIntel | null | undefined): Lens {
  const ranks = weekRanks(players);
  return {
    rank: (p) => ranks.get(p.id) ?? p.posRank ?? 999,
    started: (p) => { const v = intel?.started?.[p.id]; return isNum(v) ? v : null; },
    rostered: (p) => { const v = intel?.rostered?.[p.id]; return isNum(v) ? v : null; },
  };
}

/** A lock: a player no 12-team manager would consider benching. */
export function isLock(p: LabPlayer, L: Lens) {
  const s = L.started(p);
  return L.rank(p) <= (STARTERS[p.pos] ?? 12) * 0.5 || (s !== null && s >= 80);
}
/** Borderline: in the flex range, or started by a quarter to three quarters of managers. */
export function isBorderline(p: LabPlayer, L: Lens) {
  const s = L.started(p), r = L.rank(p), half = (STARTERS[p.pos] ?? 12) * 0.5, end = FLEX_END[p.pos] ?? 18;
  if (s !== null) return s >= 20 && s <= 75;
  return r > half && r <= end;
}
/** Usually started: a manager has him in the lineup more weeks than not. */
export function usuallyStarted(p: LabPlayer, L: Lens) {
  const s = L.started(p);
  return s !== null ? s >= 45 : L.rank(p) <= (STARTERS[p.pos] ?? 12);
}

/* ------------------------------------------------------------ facts */

const started = (p: LabPlayer, now: number) => Boolean(p.kickoff && Date.parse(p.kickoff) <= now);
const questionable = (p: LabPlayer) => /questionable|^q$/i.test(p.injury ?? "");
const posWord = (pos: string) => (pos === "QB" ? "QBs" : pos === "RB" ? "backs" : pos === "WR" ? "receivers" : "tight ends");
const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;

export function matchupLine(p: LabPlayer, intel: LabIntel | null | undefined) {
  const d = defenseVs(intel, p.opp, p.pos);
  if (!d || !p.opp) return null;
  const soft = d.rank <= Math.ceil(d.of / 4), hard = d.rank > d.of - Math.ceil(d.of / 4);
  return { d, soft, hard, text: soft ? `${p.opp} gives up the ${ordinal(d.rank)}-most points to ${posWord(p.pos)}` : hard ? `${p.opp} allows the ${ordinal(d.of - d.rank + 1)}-fewest points to ${posWord(p.pos)}` : `${p.opp} is a middle-of-the-road matchup for ${posWord(p.pos)}` };
}

export function formLine(p: LabPlayer, intel: LabIntel | null | undefined) {
  const r = recentEvidence(p, intel);
  if (r.ppr === null || r.rows.length < 2) return null;
  const hot = r.ppr >= p.ppg * 1.15 + 1, cold = r.ppr <= p.ppg * 0.8 - 1;
  return { r, hot, cold, text: `${r1(r.ppr)} a game his last ${r.rows.length} (${r1(p.ppg)} on the season)` };
}

export const usageLine = (p: LabPlayer, intel: LabIntel | null | undefined) => {
  const r = recentEvidence(p, intel);
  if (p.pos === "RB" && isNum(r.carries)) return `${Math.round(r.carries)} carries a game lately`;
  if ((p.pos === "WR" || p.pos === "TE") && isNum(r.targets)) return `${Math.round(r.targets)} targets a game lately`;
  return null;
};

const join = (...parts: (string | null | undefined)[]) => { const t = parts.filter(Boolean) as string[]; return t.length ? `${t.join("; ")}.` : ""; };

/* ------------------------------------------------------------ slates */

function base(players: LabPlayer[], ctx: SlateContext) {
  return players.filter((p) => POS.includes(p.pos) && !ctx.recent?.has(p.id) && !ctx.exclude?.has(p.id));
}
const forward = (players: LabPlayer[], ctx: SlateContext) => players.filter((p) => !isOut(p.injury) && p.opp && p.week > 0 && !started(p, ctx.now));

/** Variety: one player per NFL team, and at most `perPos` at one position. */
export function pickVaried(list: LabPlayer[], n: number, perPos = 2) {
  const out: LabPlayer[] = [], teams = new Set<string>(), count: Record<string, number> = {};
  for (const p of list) {
    if (out.length >= n) break;
    if (p.team && teams.has(p.team)) continue;
    if ((count[p.pos] ?? 0) >= perPos) continue;
    out.push(p); if (p.team) teams.add(p.team); count[p.pos] = (count[p.pos] ?? 0) + 1;
  }
  return out;
}

function empty(issue: string): Slate { return { ids: [], calls: {}, whys: {}, groups: [], issues: [issue] }; }

function finish(groups: { label: string; call: Call; players: LabPlayer[]; why: (p: LabPlayer) => string }[], min: number, issuesIn: string[] = []): Slate {
  const ids: string[] = [], calls: Record<string, Call> = {}, whys: Record<string, string> = {};
  for (const g of groups) for (const p of g.players) { if (ids.includes(p.id)) continue; ids.push(p.id); calls[p.id] = g.call; whys[p.id] = g.why(p); }
  const issues = [...issuesIn];
  if (ids.length < min) issues.push(ids.length ? `Only ${ids.length} player${ids.length === 1 ? "" : "s"} clear the bar today (this post wants ${min}+).` : "Nobody clears the bar for this post today.");
  return { ids, calls, whys, groups: groups.filter((g) => g.players.length).map((g) => ({ label: g.label, ids: g.players.map((p) => p.id) })), issues };
}

/** Build the slate for one topic. */
export function buildSlate(template: GraphicTemplate, players: LabPlayer[], intel: LabIntel | null | undefined, ctx: SlateContext, forecasts?: Forecast[]): Slate {
  const L = lensFor(players, intel);
  const roles = depthChart(players, intel?.usage);
  const pool = base(players, ctx);
  const live = forward(pool, ctx);

  switch (template) {
    case "matchup_tiers":
    case "start_sit":
    case "plays": {
      // Borderline players only; locks are never a post.
      const cand = live.filter((p) => !isLock(p, L) && isBorderline(p, L) && !questionable(p));
      const scored = cand.map((p) => {
        const m = matchupLine(p, intel), f = formLine(p, intel);
        let score = 0;
        if (m?.soft) score += 2; if (m?.hard) score -= 2;
        if (f?.hot) score += 1.5; if (f?.cold) score -= 1.5;
        // Upside only helps a start call; it never rescues a bad spot.
        if (score > 0 && p.ceiling > p.week * 1.4) score += 0.5;
        if (p.week < (p.pos === "QB" ? 14 : 8)) score -= 1;
        return { p, score, m, f };
      });
      const starts = scored.filter((x) => x.score >= 2).sort((a, b) => b.score - a.score || b.p.week - a.p.week).map((x) => x.p);
      const sits = scored.filter((x) => x.score <= -2 && usuallyStarted(x.p, L)).sort((a, b) => a.score - b.score).map((x) => x.p);
      const why = (p: LabPlayer) => { const m = matchupLine(p, intel), f = formLine(p, intel); return join(m?.text, f && (f.hot || f.cold) ? f.text : usageLine(p, intel)); };
      if (template === "start_sit") {
        const a = starts[0] ?? null;
        const b = a ? scored.filter((x) => x.p.id !== a.id && x.p.pos === a.pos && x.p.team !== a.team && Math.abs(x.p.week - a.week) <= Math.max(1.5, a.week * 0.15)).sort((x, y) => x.score - y.score)[0]?.p ?? null : null;
        if (!a || !b) return empty("No start/sit pair is close enough to argue about today.");
        return finish([{ label: "Start", call: "START", players: [a], why }, { label: "Sit", call: "SIT", players: [b], why }], 2);
      }
      if (template === "plays") return finish([{ label: "My plays", call: "PLAY", players: pickVaried(starts, 4), why }], 3);
      return finish([{ label: "Start them", call: "START", players: pickVaried(starts, 2), why }, { label: "Sit them", call: "SIT", players: pickVaried(sits, 2), why }], 3);
    }
    case "smash": {
      const cand = live.filter((p) => !isLock(p, L) && !questionable(p)).map((p) => ({ p, m: matchupLine(p, intel) })).filter((x) => x.m?.soft && x.p.week >= (x.p.pos === "QB" ? 14 : 7)).sort((a, b) => a.m!.d.rank - b.m!.d.rank || b.p.week - a.p.week).map((x) => x.p);
      return finish([{ label: "Smash spots", call: "SMASH", players: pickVaried(cand, 4), why: (p) => join(matchupLine(p, intel)?.text, usageLine(p, intel)) }], 3);
    }
    case "tough": {
      const cand = live.filter((p) => usuallyStarted(p, L) && !isLock(p, L)).map((p) => ({ p, m: matchupLine(p, intel), f: formLine(p, intel) })).filter((x) => x.m?.hard).sort((a, b) => b.m!.d.rank - a.m!.d.rank).map((x) => x.p);
      return finish([{ label: "Temper expectations", call: "FADE", players: pickVaried(cand, 4), why: (p) => join(matchupLine(p, intel)?.text, formLine(p, intel)?.text) }], 3);
    }
    case "waiver":
    case "waiver_tiers": {
      // waiver-picks.ts: available, a real job, within reach of a 12-team starter, ranked by need-to-claim.
      const board = waiverBoard(pool, intel, roles, { recent: ctx.recent, exclude: ctx.exclude, forecasts, market: ctx.market });
      const picked = pickWaivers(board, template === "waiver_tiers" ? 5 : 4);
      const reasons = new Map(picked.map((w) => [w.player.id, `${w.reason}.`]));
      const why = (p: LabPlayer) => reasons.get(p.id) ?? "";
      const first = picked.slice(0, 2).map((w) => w.player), next = picked.slice(2).map((w) => w.player);
      return finish([{ label: "Claim first", call: "ADD", players: first, why }, { label: "Worth a claim", call: "ADD", players: next, why }], 3);
    }
    case "booms":
    case "duds": {
      const wk = ctx.week;
      const cand = pool.map((p) => ({ p, d: weekEvidence(p, intel, wk).game ? recapDelta(p, intel, wk) : null })).filter((x) => x.d && (template === "booms" ? x.d.value >= 8 : x.d.value <= -7 && (x.d.against ?? 0) >= 10));
      cand.sort((a, b) => template === "booms" ? b.d!.value - a.d!.value : a.d!.value - b.d!.value);
      const why = (p: LabPlayer) => { const e = weekEvidence(p, intel, wk), d = recapDelta(p, intel, wk); return join(e.game ? `${r1(e.game.ppr)} points` : null, d ? `${d.basis === "projection" ? "projected" : "averaging"} ${r1(d.against ?? 0)}` : null); };
      return finish([{ label: template === "booms" ? "Beat the projection" : "Fell short", call: template === "booms" ? "BOOM" : "DUD", players: pickVaried(cand.map((x) => x.p), 4, 3), why }], 3);
    }
    case "top_performers":
    case "superlatives": {
      const cand = graphicCandidates(pool, intel, template, ctx.week, "ALL");
      return finish([{ label: "Top performers", call: "STAR", players: pickVaried(cand, 4, 3), why: (p) => { const e = weekEvidence(p, intel, ctx.week); return join(e.game ? `${r1(e.game.ppr)} points` : null, e.projected !== null ? `projected ${r1(e.projected)}` : null); } }], 3);
    }
    case "buy_low":
    case "sell_high": {
      const all = forecasts ?? [];
      const board = forecastBoard(all, template, "ALL", 25, "starter").map((f) => f.player).filter((p) => pool.includes(p));
      const why = (p: LabPlayer) => { const f = all.find((x) => x.id === p.id); return f?.support[0]?.detail ? `${f.support[0].detail}.` : join(formLine(p, intel)?.text); };
      return finish([{ label: template === "buy_low" ? "Buy low" : "Sell high", call: template === "buy_low" ? "BUY" : "SELL", players: pickVaried(board, 4), why }], 3);
    }
    case "panic": {
      const cand = pool.filter((p) => !isOut(p.injury) && usuallyStarted(p, L)).map((p) => ({ p, f: formLine(p, intel) })).filter((x) => x.f?.cold && x.p.ppg >= 10).sort((a, b) => (a.f!.r.ppr! / a.p.ppg) - (b.f!.r.ppr! / b.p.ppg)).map((x) => x.p);
      const call = (p: LabPlayer): Call => { const r = recentEvidence(p, intel); const touchesOk = (p.pos === "RB" ? r.carries ?? 0 : r.targets ?? 0) >= (p.pos === "RB" ? 12 : 6); return touchesOk ? "HOLD" : p.pos === "QB" || p.pos === "TE" ? "BENCH" : "MOVE ON"; };
      const picked = pickVaried(cand, 4);
      const slate = finish([{ label: "Panic meter", call: "HOLD", players: picked, why: (p) => join(formLine(p, intel)?.text, usageLine(p, intel)) }], 3);
      for (const p of picked) slate.calls[p.id] = call(p);
      return slate;
    }
    case "risers": {
      const cand = live.filter((p) => (p.rankMove ?? 0) >= 3 && L.rank(p) <= (FLEX_END[p.pos] ?? 18) && !isLock(p, L)).sort((a, b) => (b.rankMove ?? 0) - (a.rankMove ?? 0));
      return finish([{ label: "On the rise", call: "RISING", players: pickVaried(cand, 4), why: (p) => join(`up ${p.rankMove} spots at ${p.pos} this week`, formLine(p, intel)?.hot ? formLine(p, intel)?.text : usageLine(p, intel)) }], 3);
    }
    case "playoffs": {
      const cand = pool.filter((p) => !isOut(p.injury) && p.playoff.length > 0 && !isLock(p, L) && L.rank(p) <= (FLEX_END[p.pos] ?? 18) && p.schedule >= 60).sort((a, b) => b.playoffTotal - a.playoffTotal);
      return finish([{ label: "Playoff targets", call: "TARGET", players: pickVaried(cand, 4), why: (p) => join(`${r1(p.playoffTotal)} projected over weeks 15–17`, `playoff schedule ease ${Math.round(p.schedule)}/100`) }], 3);
    }
    default: {
      const cand = graphicCandidates(pool, intel, template, ctx.week, "ALL");
      return finish([{ label: "", call: "STAR", players: cand.slice(0, 1), why: () => "" }], 1);
    }
  }
}

/** How many players fit one graphic and still read on a phone: 4 on a 9:16 story, 3 on a 4:5 feed post or a square. */
export function maxPlayersFor(format: string) { return format === "story" ? 4 : 3; }

/** Trim a slate to n players, keeping its bands balanced (alternating from the top of each band). */
export function capSlate(slate: Slate, n: number): Slate {
  if (slate.ids.length <= n) return slate;
  const keep = new Set<string>();
  const queues = slate.groups.length ? slate.groups.map((g) => [...g.ids]) : [[...slate.ids]];
  while (keep.size < n && queues.some((q) => q.length)) for (const q of queues) { const id = q.shift(); if (id && keep.size < n) keep.add(id); }
  const ids = slate.ids.filter((id) => keep.has(id));
  const pick = <T,>(o: Record<string, T>) => Object.fromEntries(Object.entries(o).filter(([k]) => keep.has(k)));
  return { ...slate, ids, calls: pick(slate.calls), whys: pick(slate.whys), groups: slate.groups.map((g) => ({ ...g, ids: g.ids.filter((id) => keep.has(id)) })).filter((g) => g.ids.length) };
}

/** Human check on a finished slate: anything a reader would roll their eyes at. */
export function slateProblems(ids: string[], players: LabPlayer[], intel: LabIntel | null | undefined, template: GraphicTemplate) {
  const L = lensFor(players, intel);
  const picked = ids.map((id) => players.find((p) => p.id === id)).filter((p): p is LabPlayer => Boolean(p));
  const out: string[] = [];
  const decision = ["matchup_tiers", "start_sit", "plays", "smash", "tough"].includes(template);
  if (decision && picked.length && picked.every((p) => isLock(p, L))) out.push("Every player here is an obvious start. Readers already know.");
  const teams = picked.map((p) => p.team).filter(Boolean);
  if (new Set(teams).size < teams.length - 1) out.push("Too many players from one team.");
  if ((template === "waiver" || template === "waiver_tiers") && picked.some((p) => (L.rostered(p) ?? 0) >= 60)) out.push("Someone on this waiver post is rostered in most leagues.");
  return out;
}
