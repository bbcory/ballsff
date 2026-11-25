/**
 * Trade retros and draft what-ifs — pure math, no I/O.
 *
 * "Then"  = each player's pre-game weekly projection at the trade week × weeks left.
 * "Now"   = real fantasy points scored since the trade + today's projection × weeks left.
 * Only points above a waiver-level pickup count, and each side's players add up
 * through the shared trade engine's package math, so a 3-for-1 isn't won by
 * bench bodies that neither team would start.
 * An injured player is valued at his healthy rate after his expected return,
 * never at zero for the rest of the season.
 * Both use the same points scale, so the swing between them is apples to apples.
 */
import { packageValue } from "./trade-engine";
import { expectedMissedWeeks, injuryPhase, RETURN_UNCERTAINTY } from "./trade-scale";

export interface RetroPlayerFacts {
  id: string;
  name: string;
  position: string;
  nflTeam: string | null;
  headshot: string | null;
  injury: string | null;
  bye: number | null;
  /** Stored pre-game projection per week. */
  proj: Record<number, number>;
  /** Actual fantasy points per week (only weeks he played). */
  pts: Record<number, number>;
}

export interface RetroContext {
  /** Last week with final scores. */
  lastFinal: number;
  /** Week the app is on now. */
  currentWeek: number;
  /** Last fantasy week that counts (incl. playoffs). */
  finalWeek: number;
  /** Weekly points a waiver pickup gives at each position; only points above it count. */
  replacement?: Record<string, number>;
  /**
   * Who is on each team's roster now. A player a team received but no longer
   * has (dropped, or moved on in a deal chainRetros can't follow) stops
   * earning rest-of-season value for them. Past weekly rosters aren't used:
   * saved lineups for past weeks get rewritten to the current roster when
   * viewed, so they can't say who had whom.
   */
  current?: Map<string, Set<string>>;
}

/** 10-team PPR waiver-level weekly points; bench bodies don't win trades. */
export const DEFAULT_REPLACEMENT: Record<string, number> = { QB: 15, RB: 8, WR: 8, TE: 6, K: 7, DEF: 6 };

export interface RetroTradeInput {
  id: string;
  date: string;
  effectiveWeek: number;
  teamA: string;
  teamB: string;
  items: { playerId: string; from: string; to: string }[];
  /** Draft picks in the deal, valued in the same points-above-waiver units as players. */
  picks?: { id: string; label: string; from: string; to: string; value: number }[] | undefined;
}

export interface RetroPick {
  id: string;
  label: string;
  to: string;
  /** Points-equivalent value (see `pickPoints`). */
  value: number;
}

/**
 * A pick's value in season-points-above-waiver terms, from the dynasty pick curve
 * (`pickValue`, ~7,200 for the 1.01): the 1.01 ≈ 100 points, a mid 1st ≈ 72, a mid 2nd ≈ 38.
 */
export function pickPoints(pickCurveValue: number) {
  return r1(Math.max(0, pickCurveValue) * (100 / 7200));
}

export interface RetroPlayer {
  id: string;
  name: string;
  position: string;
  nflTeam: string | null;
  headshot: string | null;
  injury: string | null;
  to: string;
  rateThen: number;
  valueThen: number;
  /** Raw fantasy points since the trade (display). */
  pointsSince: number;
  expectedSince: number;
  gamesPlayed: number;
  gamesMissed: number;
  ppgSince: number;
  rateNow: number;
  /** Points above waiver level still to come. */
  rosNow: number;
  /** Points above waiver level since the trade + still to come. */
  valueNow: number;
  weekly: { week: number; pts: number | null; proj: number }[];
  drivers: RetroDriver[];
  /** No longer on this team's roster (his future no longer counts for them). */
  gone: boolean;
  /**
   * Set when this team traded him away again later: his value to them is what
   * he scored while they had him plus his share of what they got for him.
   */
  flip?: { tradeId: string; week: number; heldPts: number; heldValue: number; flipValue: number; got: string[] };
}

export interface RetroDriver {
  kind: "injury" | "surge" | "slump" | "role_up" | "role_down" | "gone";
  text: string;
  /** Points effect vs the trade-time expectation (signed). */
  impact: number;
}

export interface RetroSide {
  teamId: string;
  receives: RetroPlayer[];
  gives: RetroPlayer[];
  /** Picks this side got / gave (counted in the grade at a fixed value). */
  picksIn: RetroPick[];
  picksOut: RetroPick[];
  thenIn: number;
  thenOut: number;
  thenNet: number;
  sinceIn: number;
  sinceOut: number;
  nowIn: number;
  nowOut: number;
  nowNet: number;
  letterThen: string;
  letterNow: string;
}

export type RetroVerdict = "heist" | "clear" | "even";

export interface RetroResult {
  id: string;
  date: string;
  effectiveWeek: number;
  weeksSince: number;
  sides: [RetroSide, RetroSide];
  /** Team ahead now (null = even). */
  winnerNow: string | null;
  winnerThen: string | null;
  /** Points margin for the team ahead now. */
  margin: number;
  thenMargin: number;
  verdict: RetroVerdict;
  flipped: boolean;
  /** Cumulative points margin (team A view) after each finished week. */
  timeline: { week: number; margin: number }[];
}

const r1 = (n: number) => Math.round(n * 10) / 10;

function weeksLeft(from: number, to: number, bye: number | null) {
  let n = 0;
  for (let w = from; w <= to; w++) if (w !== bye) n++;
  return n;
}

/** Weekly projection near a week; ignores bye zeros. */
function rateAt(p: RetroPlayerFacts, week: number) {
  const vals: number[] = [];
  for (const w of [week, week + 1]) {
    if (w === p.bye) continue;
    const v = p.proj[w];
    if (typeof v === "number") vals.push(v);
  }
  if (!vals.length) {
    // Nearest earlier projection.
    for (let w = week - 1; w >= 1; w--) {
      if (w !== p.bye && typeof p.proj[w] === "number") return p.proj[w]!;
    }
    return 0;
  }
  return vals.reduce((a, b) => a + b, 0) / vals.length;
}

/** Same scale as trade alerts: most real trades land B/C, only lopsided ones reach A+/F. */
export function retroLetter(valueIn: number, valueOut: number) {
  // Floor the scale so a swap of two fringe players can't read as A+/F.
  const max = Math.max(valueIn, valueOut, 80);
  const z = Math.tanh((valueIn - valueOut) / max / 0.8);
  const table: [number, string][] = [
    [0.5, "A+"], [0.36, "A"], [0.24, "A-"], [0.13, "B+"], [0.05, "B"],
    [-0.05, "B-"], [-0.13, "C+"], [-0.24, "C"], [-0.36, "C-"], [-0.5, "D"],
  ];
  return table.find(([cut]) => z >= cut)?.[1] ?? "F";
}

export function verdictFor(margin: number): RetroVerdict {
  const m = Math.abs(margin);
  return m > 60 ? "heist" : m >= 25 ? "clear" : "even";
}

/**
 * His healthy weekly rate near a week: the latest real (non-zero) projection
 * at or before it, else his scoring average before it. Used when the
 * projection around a week is zero because he's hurt, not because he's bad.
 */
function healthyRate(p: RetroPlayerFacts, week: number) {
  for (let w = week; w >= 1; w--) {
    const v = p.proj[w];
    if (w !== p.bye && typeof v === "number" && v > 0.5) return v;
  }
  for (let w = week + 1; w <= week + 3; w++) {
    const v = p.proj[w];
    if (w !== p.bye && typeof v === "number" && v > 0.5) return v;
  }
  return priorAvg(p, week + 1);
}

function playerRetro(p: RetroPlayerFacts, to: string, eff: number, ctx: RetroContext): RetroPlayer {
  const repl = (ctx.replacement ?? DEFAULT_REPLACEMENT)[p.position] ?? 0;
  const above = (x: number) => Math.max(0, x - repl);
  // A zero projection at the trade week usually means he was hurt then; the
  // deal was still priced on him coming back, with some doubt.
  const nearThen = rateAt(p, eff);
  const hurtThen = nearThen <= 0.5;
  const rateThen = hurtThen ? healthyRate(p, eff) * RETURN_UNCERTAINTY : nearThen;
  // Hurt at the deal: the price assumed a few missed weeks first (between a
  // one-week Out and a four-week IR stint), then his healthy rate.
  const HURT_AT_TRADE_WEEKS = 3;
  const valueThen = above(rateThen) * Math.max(0, weeksLeft(eff, ctx.finalWeek, p.bye) - (hurtThen ? HURT_AT_TRADE_WEEKS : 0));
  let aboveSince = 0;
  let pointsSince = 0;
  let expectedSince = 0;
  let played = 0;
  let missed = 0;
  const gone = Boolean(ctx.current?.get(to)) && !ctx.current!.get(to)!.has(p.id);
  const weekly: RetroPlayer["weekly"] = [];
  for (let w = eff; w <= ctx.lastFinal; w++) {
    if (w === p.bye) continue;
    const pts = p.pts[w];
    const proj = p.proj[w] ?? rateThen;
    expectedSince += proj;
    if (typeof pts === "number") {
      pointsSince += pts;
      aboveSince += above(pts);
      played++;
    } else missed++;
    weekly.push({ week: w, pts: typeof pts === "number" ? r1(pts) : null, proj: r1(proj) });
  }
  const nowStart = Math.max(ctx.lastFinal + 1, eff);
  const nearNow = rateAt(p, nowStart);
  const remaining = weeksLeft(nowStart, ctx.finalWeek, p.bye);
  // Hurt now: zero for the weeks he's expected to miss, then his healthy rate
  // (with return doubt) — not zero for the rest of the season.
  const missedAhead = Math.min(remaining, expectedMissedWeeks(injuryPhase(p.injury)));
  const hurt = nearNow <= 0.5 && (missedAhead > 0 || injuryPhase(p.injury) !== "healthy");
  const healthyNow = hurt ? healthyRate(p, nowStart) * RETURN_UNCERTAINTY : nearNow;
  const rateNow = hurt ? healthyNow : nearNow;
  const rosNow = gone ? 0 : hurt ? above(healthyNow) * Math.max(0, remaining - Math.max(1, missedAhead)) : above(rateNow) * remaining;
  const ppgSince = played ? pointsSince / played : 0;

  const drivers: RetroDriver[] = [];
  if (gone) {
    drivers.push({ kind: "gone", text: `${p.name} isn't on the roster anymore, so his rest of season doesn't count`, impact: r1(-above(rateNow) * remaining) });
  }
  if (missed >= 2) {
    drivers.push({ kind: "injury", text: `${p.name} missed ${missed} game${missed === 1 ? "" : "s"} since the deal`, impact: r1(-missed * rateThen) });
  }
  if (played >= 2 && ppgSince - rateThen >= 3) {
    drivers.push({ kind: "surge", text: `${p.name} is scoring ${r1(ppgSince)} a game vs ${r1(rateThen)} expected`, impact: r1((ppgSince - rateThen) * played) });
  } else if (played >= 2 && rateThen - ppgSince >= 3) {
    drivers.push({ kind: "slump", text: `${p.name} is scoring ${r1(ppgSince)} a game vs ${r1(rateThen)} expected`, impact: r1((ppgSince - rateThen) * played) });
  }
  const left = weeksLeft(nowStart, ctx.finalWeek, p.bye);
  if (gone) { /* role changes no longer matter to this team */ } else if (left > 0 && rateNow - rateThen >= 3) {
    drivers.push({ kind: "role_up", text: `${p.name}'s projection rose from ${r1(rateThen)} to ${r1(rateNow)} a week`, impact: r1((rateNow - rateThen) * left) });
  } else if (left > 0 && rateThen - rateNow >= 3) {
    drivers.push({ kind: "role_down", text: `${p.name}'s projection fell from ${r1(rateThen)} to ${r1(rateNow)} a week`, impact: r1((rateNow - rateThen) * left) });
  }

  return {
    id: p.id, name: p.name, position: p.position, nflTeam: p.nflTeam, headshot: p.headshot, injury: p.injury, to,
    rateThen: r1(rateThen), valueThen: r1(valueThen), pointsSince: r1(pointsSince), expectedSince: r1(expectedSince),
    gamesPlayed: played, gamesMissed: missed, ppgSince: r1(ppgSince), rateNow: r1(rateNow), rosNow: r1(rosNow),
    valueNow: r1(aboveSince + rosNow), weekly, drivers,
    gone,
  };
}

const sum = (xs: RetroPlayer[], k: keyof RetroPlayer) => xs.reduce((a, p) => a + (p[k] as number), 0);

export function retroTrade(t: RetroTradeInput, facts: Map<string, RetroPlayerFacts>, ctx: RetroContext): RetroResult {
  const eff = Math.max(1, t.effectiveWeek);
  const players = t.items
    .map((i) => {
      const f = facts.get(i.playerId);
      return f ? playerRetro(f, i.to, eff, ctx) : null;
    })
    .filter((p): p is RetroPlayer => !!p);

  // Picks keep the value they had on trade day (then and now): what was drafted with
  // one isn't tracked back to the deal.
  const picks: RetroPick[] = (t.picks ?? []).map((k) => ({ id: k.id, label: k.label, to: k.to, value: r1(k.value) }));
  // Packages add up like every trade calculator: the best piece counts in full,
  // extra pieces count less unless they're near his level.
  const topThen = Math.max(0, ...players.map((p) => p.valueThen), ...picks.map((k) => k.value));
  const topNow = Math.max(0, ...players.map((p) => p.valueNow), ...picks.map((k) => k.value));
  const pack = (xs: RetroPlayer[], ks: RetroPick[], k: "valueThen" | "valueNow") => packageValue([...xs.map((p) => p[k]), ...ks.map((x) => x.value)], k === "valueThen" ? topThen : topNow);
  const side = (teamId: string): RetroSide => {
    const receives = players.filter((p) => p.to === teamId);
    const gives = players.filter((p) => p.to !== teamId);
    const picksIn = picks.filter((k) => k.to === teamId);
    const picksOut = picks.filter((k) => k.to !== teamId);
    const thenIn = pack(receives, picksIn, "valueThen");
    const thenOut = pack(gives, picksOut, "valueThen");
    const nowIn = pack(receives, picksIn, "valueNow");
    const nowOut = pack(gives, picksOut, "valueNow");
    return {
      teamId, receives, gives, picksIn, picksOut,
      thenIn: r1(thenIn), thenOut: r1(thenOut), thenNet: r1(thenIn - thenOut),
      sinceIn: r1(sum(receives, "pointsSince")), sinceOut: r1(sum(gives, "pointsSince")),
      nowIn: r1(nowIn), nowOut: r1(nowOut), nowNet: r1(nowIn - nowOut),
      letterThen: retroLetter(thenIn, thenOut), letterNow: retroLetter(nowIn, nowOut),
    };
  };
  const a = side(t.teamA);
  const b = side(t.teamB);
  const margin = a.nowNet;
  const thenMargin = a.thenNet;
  const verdict = verdictFor(margin);
  const winnerNow = verdict === "even" ? null : margin > 0 ? t.teamA : t.teamB;
  const winnerThen = Math.abs(thenMargin) < 25 ? null : thenMargin > 0 ? t.teamA : t.teamB;
  const flipped = Math.abs(thenMargin) >= 10 && Math.abs(margin) >= 10 && Math.sign(thenMargin) !== Math.sign(margin);

  const timeline: RetroResult["timeline"] = [];
  let run = 0;
  for (let w = eff; w <= ctx.lastFinal; w++) {
    for (const p of players) {
      const pts = p.weekly.find((x) => x.week === w)?.pts ?? 0;
      run += p.to === t.teamA ? pts : -pts;
    }
    timeline.push({ week: w, margin: r1(run) });
  }

  return {
    id: t.id, date: t.date, effectiveWeek: eff, weeksSince: Math.max(0, ctx.lastFinal - eff + 1),
    sides: [a, b], winnerNow, winnerThen, margin: Math.abs(margin), thenMargin: Math.abs(thenMargin),
    verdict, flipped, timeline,
  };
}

/**
 * Chain credit. A player received and later traded away by the same team is
 * worth, to that team, what he scored while there (above waiver level) plus
 * his share of what they got for him in the later deal — itself chained, so a
 * string of flips credits the whole tree. Without this an immediate flip
 * counted as whatever the player did for someone else afterwards. Both sides
 * of the first deal use the same number (what one gave = what the other
 * actually got out of it). Trades are worked newest first so later deals are
 * final before earlier ones borrow from them. Then grades don't change.
 */
export function chainRetros(inputs: RetroTradeInput[], results: RetroResult[], ctx: RetroContext): RetroResult[] {
  const byId = new Map(results.map((r) => [r.id, r]));
  const order = inputs.filter((i) => byId.has(i.id)).sort((a, b) => a.effectiveWeek - b.effectiveWeek || Date.parse(a.date) - Date.parse(b.date) || a.id.localeCompare(b.id));
  const repl = ctx.replacement ?? DEFAULT_REPLACEMENT;
  const done = new Map<string, RetroResult>();
  for (let i = order.length - 1; i >= 0; i--) {
    const inp = order[i]!;
    const r = byId.get(inp.id)!;
    const later = order.slice(i + 1);
    const swap = new Map<string, RetroPlayer>(); // `${to}:${id}`
    const extra = new Map<string, { fromWeek: number; share: number; players: RetroPlayer[] }>();
    for (const side of r.sides) for (const p of side.receives) {
      const next = later.find((t) => t.items.some((it) => it.playerId === p.id && it.from === side.teamId));
      const nr = next && done.get(next.id);
      const ns = nr?.sides.find((s) => s.teamId === side.teamId);
      if (!next || !nr || !ns) continue;
      const weightOf = (g: RetroPlayer) => Math.max(0, g.valueNow);
      const total = ns.gives.reduce((s, g) => s + weightOf(g), 0);
      const mine = ns.gives.find((g) => g.id === p.id);
      const share = total > 0 ? (mine ? weightOf(mine) : 0) / total : 1 / Math.max(1, ns.gives.length);
      const until = Math.max(r.effectiveWeek, nr.effectiveWeek);
      const above = (x: number) => Math.max(0, x - (repl[p.position] ?? 0));
      const held = p.weekly.filter((w) => w.week < until && typeof w.pts === "number");
      const heldPts = r1(held.reduce((s, w) => s + (w.pts ?? 0), 0));
      const heldValue = r1(held.reduce((s, w) => s + above(w.pts ?? 0), 0));
      const flipValue = r1(ns.nowIn * share);
      const flipSince = ns.receives.reduce((s, g) => s + g.pointsSince, 0) * share;
      swap.set(`${side.teamId}:${p.id}`, { ...p, drivers: p.drivers.filter((d) => d.kind !== "gone"), valueNow: r1(heldValue + flipValue), rosNow: 0, pointsSince: r1(heldPts + flipSince), flip: { tradeId: next.id, week: nr.effectiveWeek, heldPts, heldValue, flipValue, got: ns.receives.map((g) => g.name) } });
      extra.set(`${side.teamId}:${p.id}`, { fromWeek: until, share, players: ns.receives });
    }
    if (!swap.size) { done.set(r.id, r); continue; }
    const fix = (p: RetroPlayer) => swap.get(`${p.to}:${p.id}`) ?? p;
    const all = r.sides.flatMap((s) => s.receives.map(fix));
    const pk = (xs: RetroPick[] | undefined) => (xs ?? []).map((k) => k.value);
    const top = Math.max(0, ...all.map((p) => p.valueNow), ...r.sides.flatMap((s) => pk(s.picksIn)));
    const rebuilt = r.sides.map((s) => {
      const receives = s.receives.map(fix);
      const gives = s.gives.map(fix);
      const nowIn = packageValue([...receives.map((p) => p.valueNow), ...pk(s.picksIn)], top);
      const nowOut = packageValue([...gives.map((p) => p.valueNow), ...pk(s.picksOut)], top);
      return { ...s, receives, gives, sinceIn: r1(sum(receives, "pointsSince")), sinceOut: r1(sum(gives, "pointsSince")), nowIn: r1(nowIn), nowOut: r1(nowOut), nowNet: r1(nowIn - nowOut), letterNow: retroLetter(nowIn, nowOut) };
    }) as [RetroSide, RetroSide];
    const margin = rebuilt[0].nowNet;
    const verdict = verdictFor(margin);
    const teamA = rebuilt[0].teamId;
    // Running edge: a flipped player's raw points stop when he left; his share
    // of the players they got for him counts from then on.
    const timeline: RetroResult["timeline"] = [];
    let run = 0;
    for (let w = r.effectiveWeek; w <= ctx.lastFinal; w++) {
      for (const side of r.sides) for (const p of side.receives) {
        const sign = side.teamId === teamA ? 1 : -1;
        const x = extra.get(`${side.teamId}:${p.id}`);
        if (!x || w < x.fromWeek) run += sign * (p.weekly.find((k) => k.week === w)?.pts ?? 0);
        else run += sign * x.share * x.players.reduce((s, g) => s + (g.weekly.find((k) => k.week === w)?.pts ?? 0), 0);
      }
      timeline.push({ week: w, margin: r1(run) });
    }
    done.set(r.id, {
      ...r, sides: rebuilt, margin: Math.abs(margin), verdict,
      winnerNow: verdict === "even" ? null : margin > 0 ? teamA : rebuilt[1].teamId,
      flipped: Math.abs(rebuilt[0].thenNet) >= 10 && Math.abs(margin) >= 10 && Math.sign(rebuilt[0].thenNet) !== Math.sign(margin),
      timeline,
    });
  }
  return results.map((r) => done.get(r.id) ?? r);
}

/** Per-team trade record: wins/losses by current verdict and net points. */
export function tradeRecord(results: RetroResult[], teamId: string) {
  let wins = 0, losses = 0, even = 0, net = 0;
  for (const r of results) {
    const s = r.sides.find((x) => x.teamId === teamId);
    if (!s) continue;
    net += s.nowNet;
    if (r.winnerNow === teamId) wins++;
    else if (r.winnerNow === null) even++;
    else losses++;
  }
  return { wins, losses, even, net: r1(net) };
}

// ---------------------------------------------------------------- Draft what-if

export interface SlotCount { slot: string; count: number }

const ELIGIBLE: Record<string, string[]> = {
  QB: ["QB"], RB: ["RB"], WR: ["WR"], TE: ["TE"], K: ["K"], DEF: ["DEF"],
  FLEX: ["RB", "WR", "TE"], WRRB: ["WR", "RB"], SUPERFLEX: ["QB", "RB", "WR", "TE"],
};
const FILL_ORDER = ["QB", "RB", "WR", "TE", "K", "DEF", "WRRB", "FLEX", "SUPERFLEX"];

/**
 * Best legal lineup by PRE-GAME projection (no hindsight), scored with actual points.
 * Returns the lineup and its actual total.
 */
/** Fallback when no stored projection: average of weeks already played (no hindsight). */
function priorAvg(p: RetroPlayerFacts, week: number) {
  const prior = Object.entries(p.pts).filter(([w]) => Number(w) < week).map(([, v]) => v);
  return prior.length ? prior.reduce((a, b) => a + b, 0) / prior.length : 0;
}

export function projectedLineup(players: RetroPlayerFacts[], slots: SlotCount[], week: number) {
  const used = new Set<string>();
  const picks: { slot: string; id: string; name: string; proj: number; pts: number }[] = [];
  const pool = players
    .map((p) => ({ p, proj: p.bye === week ? 0 : (p.proj[week] ?? priorAvg(p, week)) }))
    .sort((a, b) => b.proj - a.proj);
  for (const slot of FILL_ORDER) {
    const count = slots.find((s) => s.slot === slot)?.count ?? 0;
    const elig = ELIGIBLE[slot] ?? [];
    for (let i = 0; i < count; i++) {
      const hit = pool.find((x) => !used.has(x.p.id) && elig.includes(x.p.position) && x.proj > 0);
      if (!hit) continue;
      used.add(hit.p.id);
      picks.push({ slot, id: hit.p.id, name: hit.p.name, proj: r1(hit.proj), pts: r1(hit.p.pts[week] ?? 0) });
    }
  }
  return { picks, total: r1(picks.reduce((a, p) => a + p.pts, 0)), projected: r1(picks.reduce((a, p) => a + p.proj, 0)) };
}

export interface WhatIfWeek {
  week: number;
  opponent: string | null;
  draftedScore: number;
  realScore: number;
  oppScore: number;
  /** Opponent's drafted-roster score (draft-only league). */
  oppDraftedScore: number;
  /** Drafted vs drafted — the "nobody made a move" league. */
  draftedResult: "W" | "L" | "T" | null;
  /** Drafted roster vs the opponent's real lineup. */
  vsRealResult: "W" | "L" | "T" | null;
  realResult: "W" | "L" | "T" | null;
  /** Drafted-league weekly rank (1 = top score). */
  draftedRank: number;
  topDrafted: { name: string; pts: number } | null;
}

type Rec = { w: number; l: number; t: number; pf: number; pa: number };

export interface WhatIfTeam {
  teamId: string;
  weeks: WhatIfWeek[];
  /** Drafted rosters vs drafted rosters. */
  drafted: Rec;
  /** Drafted roster vs real opponents. */
  vsReal: Rec;
  real: Rec;
  draftedAllPlay: { w: number; l: number; t: number };
  realAllPlay: { w: number; l: number; t: number };
  draftedSeed: number;
  realSeed: number;
  /** Real wins minus drafted-league wins: what in-season moves were worth. */
  movesWins: number;
  movesPoints: number;
  bestWeek: { week: number; pts: number } | null;
  worstWeek: { week: number; pts: number } | null;
  /** Drafted players' points across the season (top contributors). */
  topContributors: { id: string; name: string; position: string; pts: number; starts: number }[];
}

const res = (a: number, b: number): "W" | "L" | "T" => (a > b ? "W" : a < b ? "L" : "T");

export function draftWhatIf(opts: {
  teams: string[];
  drafted: Map<string, RetroPlayerFacts[]>;
  slots: SlotCount[];
  weeks: number[];
  games: { week: number; home: string; away: string }[];
  actual: (teamId: string, week: number) => number | null;
}): WhatIfTeam[] {
  const lineups = new Map<string, ReturnType<typeof projectedLineup>>();
  for (const t of opts.teams) for (const w of opts.weeks) lineups.set(`${t}:${w}`, projectedLineup(opts.drafted.get(t) ?? [], opts.slots, w));
  const ds = (t: string, w: number) => lineups.get(`${t}:${w}`)?.total ?? 0;
  const rs = (t: string, w: number) => opts.actual(t, w) ?? 0;
  const allPlay = (score: (t: string, w: number) => number, t: string) => {
    const r = { w: 0, l: 0, t: 0 };
    for (const w of opts.weeks) for (const o of opts.teams) if (o !== t) {
      const x = res(score(t, w), score(o, w));
      if (x === "W") r.w++; else if (x === "L") r.l++; else r.t++;
    }
    return r;
  };
  const out: WhatIfTeam[] = opts.teams.map((teamId) => {
    const weeks: WhatIfWeek[] = [];
    const z = (): Rec => ({ w: 0, l: 0, t: 0, pf: 0, pa: 0 });
    const d = z(), v = z(), r = z();
    const contrib = new Map<string, { id: string; name: string; position: string; pts: number; starts: number }>();
    for (const week of opts.weeks) {
      const g = opts.games.find((x) => x.week === week && (x.home === teamId || x.away === teamId));
      const opp = g ? (g.home === teamId ? g.away : g.home) : null;
      const lu = lineups.get(`${teamId}:${week}`)!;
      for (const p of lu.picks) {
        const c = contrib.get(p.id) ?? { id: p.id, name: p.name, position: "", pts: 0, starts: 0 };
        c.pts += p.pts; c.starts++;
        contrib.set(p.id, c);
      }
      const draftedScore = lu.total;
      const realScore = rs(teamId, week);
      const oppScore = opp ? rs(opp, week) : 0;
      const oppDrafted = opp ? ds(opp, week) : 0;
      const dr = opp ? res(draftedScore, oppDrafted) : null;
      const vr = opp ? res(draftedScore, oppScore) : null;
      const rr = opp ? res(realScore, oppScore) : null;
      for (const [rec, x, pf, pa] of [[d, dr, draftedScore, oppDrafted], [v, vr, draftedScore, oppScore], [r, rr, realScore, oppScore]] as const) {
        if (x === "W") rec.w++; else if (x === "L") rec.l++; else if (x === "T") rec.t++;
        rec.pf += pf; if (opp) rec.pa += pa;
      }
      const rank = 1 + opts.teams.filter((o) => ds(o, week) > draftedScore).length;
      const top = [...lu.picks].sort((a, b) => b.pts - a.pts)[0];
      weeks.push({ week, opponent: opp, draftedScore, realScore: r1(realScore), oppScore: r1(oppScore), oppDraftedScore: r1(oppDrafted), draftedResult: dr, vsRealResult: vr, realResult: rr, draftedRank: rank, topDrafted: top ? { name: top.name, pts: top.pts } : null });
    }
    for (const rec of [d, v, r]) { rec.pf = r1(rec.pf); rec.pa = r1(rec.pa); }
    const sorted = [...weeks].sort((a, b) => b.draftedScore - a.draftedScore);
    const pos = new Map((opts.drafted.get(teamId) ?? []).map((p) => [p.id, p.position]));
    return {
      teamId, weeks, drafted: d, vsReal: v, real: r,
      draftedAllPlay: allPlay(ds, teamId), realAllPlay: allPlay(rs, teamId),
      draftedSeed: 0, realSeed: 0,
      movesWins: r.w - d.w, movesPoints: r1(r.pf - d.pf),
      bestWeek: sorted[0] ? { week: sorted[0].week, pts: sorted[0].draftedScore } : null,
      worstWeek: sorted.at(-1) ? { week: sorted.at(-1)!.week, pts: sorted.at(-1)!.draftedScore } : null,
      topContributors: [...contrib.values()].map((c) => ({ ...c, pts: r1(c.pts), position: pos.get(c.id) ?? "" })).sort((a, b) => b.pts - a.pts).slice(0, 5),
    };
  });
  const seed = (k: "drafted" | "real") => [...out].sort((a, b) => b[k].w - a[k].w || b[k].pf - a[k].pf).forEach((t, i) => { t[k === "drafted" ? "draftedSeed" : "realSeed"] = i + 1; });
  seed("drafted"); seed("real");
  return out;
}

// ---------- re-grade check-ins ----------

export type RegradeMilestone = "four_weeks" | "season_end";

/** Which check-in a trade has reached this week, if any (sent once each). */
export function regradeMilestone(weeksSince: number, lastFinal: number, finalWeek: number): RegradeMilestone | null {
  if (lastFinal >= finalWeek && weeksSince >= 2) return "season_end";
  if (weeksSince === 4) return "four_weeks";
  return null;
}

/** Plain-language check-in line for one team in the deal. */
export function regradeLine(r: Pick<RetroResult, "winnerNow" | "winnerThen" | "margin" | "flipped">, teamId: string, nameOf: (id: string) => string): string {
  const then = r.winnerThen ? `${r.winnerThen === teamId ? "You" : nameOf(r.winnerThen)} looked ahead at the time` : "It looked even at the time";
  if (!r.winnerNow) return `${then}, and it's still even.`;
  const who = r.winnerNow === teamId ? "You're" : `${nameOf(r.winnerNow)} is`;
  return `${then}. ${who} up ${Math.round(r.margin)} points now${r.flipped ? " — it's flipped since the deal" : ""}.`;
}
