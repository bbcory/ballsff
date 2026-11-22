/**
 * Lab (public fantasy advice) — client-safe types and math.
 *
 * Runs on the public player pool (app projections + season production), never
 * on the private Site Admin Trade Lab model. Every helper here is pure so it
 * can be tested and reused across sports via adapters later.
 */

import type { KickRules } from "./kicker-streams";
import type { ScoringRules } from "./league-settings";
import { dealVerdict, packageValue as enginePackageValue, readDeal, type DealVerdict } from "./trade-engine";
import { availability, positionRanks, worthRostering, type RoleInfo } from "./player-context";

export type LabSport = "nfl";
export type LabProvider = "app" | "sleeper" | "espn" | "manual" | "mfl";

export interface LabScoring {
  /** Points per reception. */
  rec: number;
  /** Extra points per TE reception. */
  tePrem: number;
  /** Points per passing TD. */
  passTd: number;
  superflex: boolean;
  teams: number;
}

export const SCORING_PRESETS: { key: string; label: string; scoring: Omit<LabScoring, "teams"> }[] = [
  { key: "ppr", label: "PPR", scoring: { rec: 1, tePrem: 0, passTd: 4, superflex: false } },
  { key: "half", label: "Half PPR", scoring: { rec: 0.5, tePrem: 0, passTd: 4, superflex: false } },
  { key: "std", label: "Standard", scoring: { rec: 0, tePrem: 0, passTd: 4, superflex: false } },
  { key: "sf", label: "Superflex PPR", scoring: { rec: 1, tePrem: 0, passTd: 4, superflex: true } },
  { key: "tep", label: "TE premium", scoring: { rec: 1, tePrem: 0.5, passTd: 4, superflex: false } },
];

export const DEFAULT_LAB_SCORING: LabScoring = { rec: 1, tePrem: 0, passTd: 4, superflex: false, teams: 12 };
export const DEFAULT_SLOTS = ["QB", "RB", "RB", "WR", "WR", "TE", "FLEX", "K", "DEF"];

export function normalizeScoring(s: Partial<LabScoring> | null | undefined): LabScoring {
  const v = { ...DEFAULT_LAB_SCORING, ...(s ?? {}) };
  return {
    rec: clampNum(v.rec, 0, 2),
    tePrem: clampNum(v.tePrem, 0, 2),
    passTd: clampNum(v.passTd, 3, 6),
    superflex: Boolean(v.superflex),
    teams: Math.round(clampNum(v.teams, 4, 20)),
  };
}

export function scoringKey(s: LabScoring) {
  return `${s.rec}|${s.tePrem}|${s.passTd}|${s.superflex ? 1 : 0}|${s.teams}`;
}

function clampNum(v: unknown, lo: number, hi: number) {
  const n = typeof v === "number" && Number.isFinite(v) ? v : Number(v);
  if (!Number.isFinite(n)) return lo;
  return Math.min(hi, Math.max(lo, n));
}

export const round1 = (n: number) => Math.round(n * 10) / 10;

/** Fantasy points from a standard-scoring base plus raw stat counts. */
export function pointsFor(std: number, stats: Record<string, unknown> | null | undefined, pos: string, s: LabScoring) {
  const n = (k: string) => {
    const v = stats?.[k];
    return typeof v === "number" && Number.isFinite(v) ? v : 0;
  };
  const rec = n("rec");
  return std + rec * s.rec + (pos === "TE" ? rec * s.tePrem : 0) + n("pass_td") * (s.passTd - 4);
}

/* -------------------------------- Players -------------------------------- */

export interface PlayoffCell { week: number; opp: string | null; home: boolean; grade: number | null; proj: number }

export interface LabPlayer {
  id: string;
  name: string;
  pos: string;
  team: string;
  headshot: string | null;
  injury: string;
  sleeperId: string | null;
  espnId: string | null;
  /** This week's projection (0 on bye / ruled out). */
  week: number;
  /** Projection for next week, for trend and lookahead. */
  next: number;
  /** Change vs last week's projection. */
  trend: number;
  ppg: number;
  games: number;
  floor: number;
  ceiling: number;
  /** Share of healthy games at or above 1.5× season average. */
  boom: number;
  perWeek: number;
  ros: number;
  /** Points above replacement per week. */
  vor: number;
  /** 1–99 value grade. */
  value: number;
  opp: string | null;
  kickoff: string | null;
  matchup: number | null;
  playoff: PlayoffCell[];
  playoffTotal: number;
  /** 0 (hard) – 100 (easy) playoff schedule ease. */
  schedule: number;
  /** Rank at the position (1 = best this week). */
  posRank?: number;
  /** Spots moved at the position since the week's opening board (+ = up). */
  rankMove?: number;
  /** Points this week's projection moved since the opening board. */
  projMove?: number;
  /** Short reasons behind the projection (role, health, matchup…). */
  why?: string[];
}

export interface LabPool {
  season: number;
  week: number;
  weeksLeft: number;
  playoffWeeks: number[];
  scoring: LabScoring;
  players: LabPlayer[];
  builtAt: string;
  /** An older saved copy: a new one is building, ask again in a few seconds. */
  refreshing?: boolean;
  /** Kicking rules of the selected scoring, for Kicker streams. */
  kick?: KickRules;
  /** Full scoring rules of the selected scoring (D/ST model scoring). */
  rules?: ScoringRules;
}

export function isOut(injury: string) {
  const s = injury.toLowerCase();
  return s === "out" || s === "ir" || s.includes("injured reserve") || s === "pup" || s === "nfi" || s === "suspended" || s === "doubtful";
}

export function isOnIr(injury: string) {
  const s = injury.toLowerCase();
  return s === "ir" || s.includes("injured reserve") || s === "pup" || s === "nfi";
}

/** Rest-of-season per-week rate: this week's projection leaning on season production as games pile up. */
export function rosRate(projection: number, ppg: number, games: number) {
  if (projection <= 0 && ppg <= 0) return 0;
  if (projection <= 0) return round1(ppg * 0.9);
  if (games <= 0 || ppg <= 0) return round1(projection);
  const w = 0.45 * (games / (games + 4));
  return round1(projection * (1 - w) + ppg * w);
}

/** Replacement rank by position for a league of `teams` teams. */
export function replacementRank(pos: string, s: LabScoring) {
  const t = s.teams;
  switch (pos) {
    case "QB": return s.superflex ? Math.round(t * 2) : t + 2;
    case "RB": return Math.round(t * 2.5);
    case "WR": return Math.round(t * 3);
    case "TE": return t + 2;
    default: return t;
  }
}

/** Kickers and defenses swap weekly; keep their trade value small. */
export const STREAM_DISCOUNT = 0.3;

/**
 * Turns per-week rates into points above replacement and a 1–99 grade.
 * Grades use a square-root curve so the middle class stays readable.
 */
export function assignValues<T extends { pos: string; perWeek: number; vor?: number; value?: number }>(players: T[], s: LabScoring) {
  const byPos = new Map<string, T[]>();
  for (const p of players) (byPos.get(p.pos) ?? byPos.set(p.pos, []).get(p.pos)!).push(p);
  for (const [pos, list] of byPos) {
    list.sort((a, b) => b.perWeek - a.perWeek);
    const idx = Math.min(list.length - 1, replacementRank(pos, s) - 1);
    const repl = idx >= 0 ? list[idx]!.perWeek : 0;
    const mult = pos === "K" || pos === "DEF" ? STREAM_DISCOUNT : 1;
    list.forEach((p, i) => {
      const over = p.perWeek - repl;
      const qb = pos === "QB" ? qbValueMultiplier(i + 1, s.superflex) : 1;
      // Bench depth: small credit for near-replacement players.
      p.vor = round1((over > 0 ? over * mult : Math.max(0, (p.perWeek - repl * 0.7) * 0.15) * mult) * qb);
    });
  }
  // Grade against the 3rd-best value so one outlier doesn't squash everyone.
  const sorted = players.map((p) => p.vor ?? 0).sort((a, b) => b - a);
  const ref = Math.max(1, sorted[2] ?? sorted[0] ?? 1);
  for (const p of players) p.value = Math.max(1, Math.min(99, Math.round(99 * Math.pow(Math.max(0, p.vor ?? 0) / ref, 0.55))));
  return players;
}

/**
 * Anchor pool values to the real-trade market, the same rule the league value
 * board uses for the Trade Calculator and the admin Trade Lab: the market sets
 * the base and our model may move it at most ±25%. `market` holds the feed's
 * values; the unit gap between the two scales is the median model ÷ market.
 * Superflex quarterbacks keep the model (the feed prices one-QB leagues), as do
 * kickers, defenses and anyone the market doesn't cover.
 */
export function anchorPoolToMarket<T extends { id: string; pos: string; vor: number; value: number }>(players: T[], market: Map<string, number>, s: LabScoring) {
  const priced = (p: T) => (market.get(p.id) ?? 0) > 0 && p.vor > 0 && !["K", "DEF"].includes(p.pos) && !(p.pos === "QB" && s.superflex);
  const ratios = players.filter(priced).map((p) => p.vor / market.get(p.id)!).sort((a, b) => a - b);
  if (ratios.length < 20) return players;
  const scale = ratios[Math.floor(ratios.length / 2)]!;
  for (const p of players) {
    if (!priced(p)) continue;
    const m = market.get(p.id)!;
    p.vor = round1(Math.min(m * scale * 1.25, Math.max(m * scale * 0.75, p.vor)));
  }
  const sorted = players.map((p) => p.vor ?? 0).sort((a, b) => b - a);
  const ref = Math.max(1, sorted[2] ?? sorted[0] ?? 1);
  for (const p of players) p.value = Math.max(1, Math.min(99, Math.round(99 * Math.pow(Math.max(0, p.vor ?? 0) / ref, 0.55))));
  return players;
}

/**
 * One-QB leagues: quarterbacks score the most but the 12th QB is nearly as
 * startable as the 3rd, so their surplus is discounted. Superflex is honest.
 */
export function qbValueMultiplier(qbRank: number, superflex: boolean) {
  if (superflex) return 1;
  if (qbRank <= 3) return 0.85;
  if (qbRank <= 6) return 0.68;
  if (qbRank <= 10) return 0.52;
  return 0.35;
}

export function letter(score: number) {
  if (score >= 93) return "A+";
  if (score >= 85) return "A";
  if (score >= 78) return "A-";
  if (score >= 72) return "B+";
  if (score >= 65) return "B";
  if (score >= 58) return "B-";
  if (score >= 52) return "C+";
  if (score >= 45) return "C";
  if (score >= 38) return "C-";
  if (score >= 30) return "D";
  return "F";
}

/** Matchup grade 1 (easy) – 10 (hard) to a 0–100 ease score. */
export function easeScore(grade: number | null | undefined) {
  if (grade === null || grade === undefined) return 50;
  return Math.round(((10 - grade) / 9) * 100);
}

export function matchupFactor(grade: number | null | undefined) {
  if (grade === null || grade === undefined) return 1;
  return 1 + (5.5 - grade) * 0.029;
}

/** Playoff ranking mixes skill and schedule: ±20% for schedule ease. */
export function playoffStrength(p: { playoffTotal: number; schedule: number }) {
  return round1(p.playoffTotal * (0.8 + 0.4 * (p.schedule / 100)));
}

/** Weekly-starter cutoffs per position: only players projected inside these ranks can top the schedule board. */
export const PLAYOFF_START_RANKS: Record<string, number> = { QB: 20, RB: 36, WR: 48, TE: 16, DEF: 24, K: 16 };

/**
 * "Best schedules" board: schedule leads the order, skill only nudges it.
 * Players must project as real weekly starters (by playoff projection, not depth
 * chart, so high-value WR2s qualify) — a backup with an easy slate never ranks.
 */
export function scheduleBoard<T extends { pos: string; playoffTotal: number; schedule: number }>(players: T[]) {
  const byPos = new Map<string, T[]>();
  for (const p of players) byPos.set(p.pos, [...(byPos.get(p.pos) ?? []), p]);
  const out: { p: T; score: number; skill: number }[] = [];
  for (const [pos, list] of byPos) {
    const sorted = [...list].filter((p) => p.playoffTotal > 0).sort((a, b) => b.playoffTotal - a.playoffTotal);
    const starters = sorted.slice(0, PLAYOFF_START_RANKS[pos] ?? 24);
    const n = starters.length;
    starters.forEach((p, i) => {
      const skill = n > 1 ? Math.round(100 * (1 - i / (n - 1))) : 100; // 100 = best projection at position
      out.push({ p, skill, score: 0.7 * p.schedule + 0.3 * skill });
    });
  }
  return out.sort((a, b) => b.score - a.score || b.p.playoffTotal - a.p.playoffTotal);
}



/* -------------------------------- Lineups -------------------------------- */

const FLEX_OK: Record<string, string[]> = {
  FLEX: ["RB", "WR", "TE"],
  WRRB: ["RB", "WR"],
  WRTE: ["WR", "TE"],
  SUPERFLEX: ["QB", "RB", "WR", "TE"],
  SFLX: ["QB", "RB", "WR", "TE"],
  OP: ["QB", "RB", "WR", "TE"],
};

export function slotAccepts(slot: string, pos: string) {
  const s = slot.toUpperCase();
  if (FLEX_OK[s]) return FLEX_OK[s]!.includes(pos);
  return s === pos || (s === "DST" && pos === "DEF") || (s === "D/ST" && pos === "DEF");
}

export function isStartingSlot(slot: string) {
  const s = slot.toUpperCase();
  return s !== "BN" && s !== "BENCH" && s !== "IR" && s !== "TAXI";
}

export interface LineupResult {
  slots: { slot: string; player: LabPlayer | null }[];
  bench: LabPlayer[];
  total: number;
}

/** Best lineup: fill fixed slots first, then flexible ones, highest points first. */
export function bestLineup(roster: LabPlayer[], slots: string[], pts: (p: LabPlayer) => number = (p) => p.week): LineupResult {
  const starting = slots.filter(isStartingSlot);
  const order = starting
    .map((slot, i) => ({ slot, i, flex: Boolean(FLEX_OK[slot.toUpperCase()]) }))
    .sort((a, b) => Number(a.flex) - Number(b.flex) || (FLEX_OK[a.slot.toUpperCase()]?.length ?? 0) - (FLEX_OK[b.slot.toUpperCase()]?.length ?? 0));
  const pool = [...roster].sort((a, b) => pts(b) - pts(a));
  const used = new Set<string>();
  const filled: { slot: string; player: LabPlayer | null }[] = starting.map((slot) => ({ slot, player: null }));
  for (const o of order) {
    const pick = pool.find((p) => !used.has(p.id) && slotAccepts(o.slot, p.pos));
    if (pick) { used.add(pick.id); filled[o.i] = { slot: o.slot, player: pick }; }
  }
  const total = round1(filled.reduce((s, f) => s + (f.player ? pts(f.player) : 0), 0));
  return { slots: filled, bench: pool.filter((p) => !used.has(p.id)), total };
}

/** Swaps between a current lineup (by ids) and the best one. */
export function lineupSwaps(roster: LabPlayer[], slots: string[], currentStarters: string[]) {
  const best = bestLineup(roster, slots);
  const bestIds = new Set(best.slots.map((s) => s.player?.id).filter(Boolean) as string[]);
  const cur = new Set(currentStarters);
  const benchIn = roster.filter((p) => bestIds.has(p.id) && !cur.has(p.id));
  const sitOut = roster.filter((p) => cur.has(p.id) && !bestIds.has(p.id));
  const currentTotal = round1(roster.filter((p) => cur.has(p.id)).reduce((s, p) => s + p.week, 0));
  return { best, start: benchIn, sit: sitOut, gain: round1(best.total - currentTotal) };
}

/* --------------------------------- Trades -------------------------------- */

/**
 * Package value with a consolidation tax: the best piece counts fully, extra
 * pieces count less, so 3 quarters never beat a dollar.
 */
/** Consolidation-aware package value — the shared trade engine every calculator uses. */
export function packageValue(players: { vor: number }[], dealTop?: number) {
  return enginePackageValue(players.map((p) => p.vor), dealTop);
}

export type TradeVerdict = DealVerdict;

/** Same verdict thresholds as the league Trade Calculator and the admin Trade Lab. */
export function tradeVerdict(gapShare: number): TradeVerdict {
  return dealVerdict(gapShare);
}

export interface TradeCheck {
  giveValue: number;
  getValue: number;
  /** Share of total value I receive (0–100). */
  myShare: number;
  verdict: TradeVerdict;
  favors: "me" | "them" | null;
  headline: string;
  lineupBefore: number;
  lineupAfter: number;
  lineupDelta: number;
  rosBefore: number;
  rosAfter: number;
  playoffBefore: number;
  playoffAfter: number;
  rosterSpots: number;
  reasons: string[];
}

export function checkTrade(myRoster: LabPlayer[], give: LabPlayer[], get: LabPlayer[], slots: string[], weeksLeft: number): TradeCheck {
  // Shared engine: "a" is me (sending `give`), "b" is them (sending `get`).
  const deal = readDeal(give.map((p) => p.vor), get.map((p) => p.vor));
  const giveValue = deal.sentA;
  const getValue = deal.sentB;
  const myShare = deal.share.a;
  const verdict = deal.verdict;
  const favors = deal.favors === null ? null : deal.favors === "a" ? "me" : "them";
  const giveIds = new Set(give.map((p) => p.id));
  const after = [...myRoster.filter((p) => !giveIds.has(p.id)), ...get];
  const per = (p: LabPlayer) => p.perWeek;
  const poWeeks = Math.max(1, myRoster[0]?.playoff?.length ?? give[0]?.playoff?.length ?? 3);
  const po = (p: LabPlayer) => p.playoffTotal / poWeeks;
  const b = bestLineup(myRoster, slots, per).total;
  const a = bestLineup(after, slots, per).total;
  const pb = bestLineup(myRoster, slots, po).total * poWeeks;
  const pa = bestLineup(after, slots, po).total * poWeeks;
  const delta = round1(a - b);
  const reasons: string[] = [];
  if (delta > 0.5) reasons.push(`Your starting lineup gains about ${delta} points a week.`);
  else if (delta < -0.5) reasons.push(`Your starting lineup loses about ${Math.abs(delta)} points a week.`);
  else reasons.push("Your starting lineup stays about the same.");
  const pd = round1(pa - pb);
  if (Math.abs(pd) >= 1) reasons.push(`${pd > 0 ? "Better" : "Worse"} for the fantasy playoffs by about ${Math.abs(pd)} points over your playoff weeks.`);
  const spots = get.length - give.length;
  if (spots > 0) reasons.push(`You take back ${spots} extra player${spots > 1 ? "s" : ""}, so you'll need to drop ${spots > 1 ? "players" : "someone"}.`);
  if (spots < 0) reasons.push(`You open ${-spots} roster spot${spots < -1 ? "s" : ""} for a pickup.`);
  const injured = get.filter((p) => isOut(p.injury));
  if (injured.length) reasons.push(`${injured.map((p) => p.name).join(", ")} ${injured.length > 1 ? "are" : "is"} hurt right now.`);
  const headline =
    verdict === "Fair"
      ? delta >= 0 ? "Fair deal, and it helps your lineup." : "Fair on value, but your lineup gets a little worse."
      : favors === "me"
        ? delta >= -0.5 ? "Accept — you win this trade." : "You win on value, but check your lineup."
        : delta > 1.5 ? "You give up value, but it fills a real need." : "Decline or ask for more — they win this one.";
  return {
    giveValue, getValue, myShare, verdict, favors, headline,
    lineupBefore: b, lineupAfter: a, lineupDelta: delta,
    rosBefore: round1(b * weeksLeft), rosAfter: round1(a * weeksLeft),
    playoffBefore: round1(pb), playoffAfter: round1(pa),
    rosterSpots: spots, reasons,
  };
}

/** Pieces from `from` that close a value gap, smallest overshoot first. */
export function makeFair(gap: number, from: LabPlayer[], exclude: Set<string>, limit = 3) {
  if (gap <= 0) return [];
  return from
    .filter((p) => !exclude.has(p.id) && p.vor > 0)
    .map((p) => ({ p, miss: Math.abs(p.vor - gap) }))
    .sort((a, b) => a.miss - b.miss)
    .slice(0, limit)
    .map((x) => x.p);
}

export interface TradeIdea { teamId: string; teamName: string; give: LabPlayer[]; get: LabPlayer[]; myGain: number; theirGain: number; gapShare: number }

/** Realistic 1-for-1 and 2-for-1 deals where both lineups improve or hold. */
export function findTrades(
  me: LabPlayer[],
  others: { id: string; name: string; roster: LabPlayer[] }[],
  slots: string[],
  opts: { target?: string; move?: string; limit?: number } = {},
): TradeIdea[] {
  const per = (p: LabPlayer) => p.perWeek;
  const base = bestLineup(me, slots, per).total;
  const ideas: TradeIdea[] = [];
  const mineTradeable = me.filter((p) => p.vor > 0.3 && p.pos !== "K" && p.pos !== "DEF");
  for (const t of others) {
    const theirBase = bestLineup(t.roster, slots, per).total;
    const theirs = t.roster.filter((p) => p.vor > 0.3 && p.pos !== "K" && p.pos !== "DEF");
    const gets = opts.target ? theirs.filter((p) => p.id === opts.target) : theirs;
    for (const g of gets) {
      const gives1 = opts.move ? mineTradeable.filter((p) => p.id === opts.move) : mineTradeable;
      const candidates: LabPlayer[][] = gives1.map((p) => [p]);
      if (!opts.move) for (let i = 0; i < mineTradeable.length; i++) for (let j = i + 1; j < mineTradeable.length; j++) candidates.push([mineTradeable[i]!, mineTradeable[j]!]);
      for (const give of candidates) {
        const deal = readDeal(give.map((p) => p.vor), [g.vor]);
        const share = (deal.sentB - deal.sentA) / Math.max(0.1, Math.max(deal.sentA, deal.sentB));
        if (deal.verdict !== "Fair" && deal.verdict !== "Slight edge") continue;
        const giveIds = new Set(give.map((p) => p.id));
        const myAfter = bestLineup([...me.filter((p) => !giveIds.has(p.id)), g], slots, per).total;
        const theirAfter = bestLineup([...t.roster.filter((p) => p.id !== g.id), ...give], slots, per).total;
        const myGain = round1(myAfter - base), theirGain = round1(theirAfter - theirBase);
        if (myGain <= 0.3 || theirGain < -0.2) continue;
        ideas.push({ teamId: t.id, teamName: t.name, give, get: [g], myGain, theirGain, gapShare: round1(share * 100) });
      }
    }
  }
  ideas.sort((a, b) => b.myGain + Math.min(0, b.theirGain) - (a.myGain + Math.min(0, a.theirGain)));
  const seen = new Set<string>();
  return ideas.filter((i) => {
    const k = `${i.teamId}:${i.get[0]!.id}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  }).slice(0, opts.limit ?? 15);
}

/* ------------------------------- Start / sit ------------------------------ */

export interface StartSitResult { order: LabPlayer[]; pick: LabPlayer | null; margin: number; line: string; close: boolean }

export function startSit(players: LabPlayer[]): StartSitResult {
  const order = [...players].sort((a, b) => b.week - a.week || b.ceiling - a.ceiling);
  const pick = order[0] ?? null;
  const second = order[1];
  const margin = pick && second ? round1(pick.week - second.week) : 0;
  const close = margin < 1;
  let line = "";
  if (pick && second) {
    line = pick.week <= 0
      ? "Nobody here is projected to play this week."
      : close
        ? `Start ${pick.name}, but it's close (${margin} pts). ${pick.ceiling >= second.ceiling ? `He also has the higher ceiling (${pick.ceiling} vs ${second.ceiling}).` : `${second.name}'s ceiling is ${second.ceiling} vs ${pick.ceiling} — start him if you need a big week.`}`
        : `Start ${pick.name}. He's projected ${margin} points more than ${second.name}.`;
  } else if (pick) line = `${pick.name} is projected for ${pick.week} points.`;
  return { order, pick, margin, line, close };
}

/* --------------------------------- Waivers -------------------------------- */

export interface Pickup { player: LabPlayer; gain: number; drop: LabPlayer | null; note: string | null }

export interface PickupContext {
  roles?: Map<string, RoleInfo> | undefined;
  scoring?: LabScoring | undefined;
  ranks?: Map<string, number> | undefined;
}

/**
 * How much each free agent improves the best lineup (rest-of-season rate).
 * Skips players who don't fit the format (a third QB in a one-QB league),
 * long-term injuries, and anything under half a point a week — if nobody is
 * worth it, the list is empty.
 */
export function bestPickups(roster: LabPlayer[], free: LabPlayer[], slots: string[], limit = 25, ctx: PickupContext = {}): Pickup[] {
  const per = (p: LabPlayer) => p.perWeek;
  const base = bestLineup(roster, slots, per);
  const drop = dropCandidate(roster, slots, ctx.roles);
  const qbSlots = slots.filter((s) => s.toUpperCase() === "QB").length + (slots.some((s) => ["SUPERFLEX", "SFLX", "OP"].includes(s.toUpperCase())) ? 1 : 0);
  const myQbs = roster.filter((p) => p.pos === "QB" && !isOut(p.injury)).length;
  return free
    .filter((p) => !isOut(p.injury) && availability(p.injury) !== "long" && p.pos !== "K" && p.pos !== "DEF")
    .filter((p) => p.pos !== "QB" || myQbs < qbSlots + 1)
    .filter((p) => !ctx.scoring || !ctx.ranks || worthRostering(p, ctx.ranks.get(p.id) ?? 99, ctx.scoring))
    .map((p) => {
      const role = ctx.roles?.get(p.id);
      return { player: p, gain: round1(bestLineup([...roster, p], slots, per).total - base.total), drop, note: role?.note ?? null };
    })
    .filter((x) => x.gain >= 0.5)
    .sort((a, b) => b.gain - a.gain || b.player.perWeek - a.player.perWeek)
    .slice(0, limit);
}

/** Lowest-value bench player who isn't a lineup piece or the handcuff to one of my starters. */
export function dropCandidate(roster: LabPlayer[], slots: string[], roles?: Map<string, RoleInfo>) {
  const best = bestLineup(roster, slots, (p) => p.perWeek);
  const mine = new Set(roster.map((p) => p.id));
  const isMyCuff = (p: LabPlayer) => {
    const r = roles?.get(p.id);
    return Boolean(r && r.role === "backup" && r.lead && mine.has(r.lead.id) && p.pos === "RB");
  };
  const bench = best.bench.filter((p) => !isOnIr(p.injury) && !isMyCuff(p));
  return bench.sort((a, b) => a.vor - b.vor || a.perWeek - b.perWeek)[0] ?? null;
}

export function streamers(free: LabPlayer[], pos: "K" | "DEF", limit = 6) {
  return free.filter((p) => p.pos === pos && !isOut(p.injury)).sort((a, b) => b.week - a.week).slice(0, limit);
}

/** Short-term injured players worth holding: out now, not on IR, good when healthy. */
export function stashes(free: LabPlayer[], limit = 8) {
  return free
    .filter((p) => availability(p.injury) === "out" && p.ppg > 7 && p.games >= 2 && p.pos !== "K" && p.pos !== "DEF")
    .sort((a, b) => b.perWeek - a.perWeek)
    .slice(0, limit);
}


/**
 * League-free waiver board: players usually available (under `maxRostered`%
 * across ESPN leagues), only those worth a roster spot in this format.
 */
export function usuallyAvailable(players: LabPlayer[], rosteredPct: Record<string, number>, s: LabScoring, roles?: Map<string, RoleInfo>, maxRostered = 50) {
  const ranks = positionRanks(players);
  return players
    .filter((p) => p.pos !== "K" && p.pos !== "DEF" && (rosteredPct[p.id] ?? 0) < maxRostered && rosteredPct[p.id] !== undefined)
    .filter((p) => !isOut(p.injury) && worthRostering(p, ranks.get(p.id) ?? 99, s))
    .map((p) => ({ player: p, rostered: rosteredPct[p.id] ?? 0, note: roles?.get(p.id)?.note ?? null, role: roles?.get(p.id)?.role ?? null }))
    .sort((a, b) => b.player.vor - a.player.vor || b.player.perWeek - a.player.perWeek)
    .slice(0, 30);
}

/** Suggested FAAB bid range from weekly gain, budget left and weeks remaining. */
export function faabRange(gain: number, budget: number, weeksLeft: number) {
  if (gain <= 0 || budget <= 0) return { low: 0, high: 0 };
  const share = Math.min(0.45, (gain / 10) * (6 / Math.max(3, weeksLeft)) * 0.25);
  const mid = budget * share;
  return { low: Math.max(1, Math.floor(mid * 0.7)), high: Math.min(budget, Math.ceil(mid * 1.3)) };
}

/* -------------------------------- Rankings -------------------------------- */

export function tiers<T extends { value: number }>(list: T[], gap = 0.12): T[][] {
  const out: T[][] = [];
  let cur: T[] = [];
  for (const p of list) {
    const prev = cur[cur.length - 1];
    if (prev && prev.value > 0 && (prev.value - p.value) / prev.value > gap) { out.push(cur); cur = []; }
    cur.push(p);
  }
  if (cur.length) out.push(cur);
  return out;
}

/* ------------------------------- Lab leagues ------------------------------ */

export interface LabTeam { id: string; name: string; owner: string; playerIds: string[]; starters: string[]; faabLeft: number | null }

export interface LabLeague {
  key: string;
  provider: LabProvider;
  name: string;
  sport: LabSport;
  scoring: LabScoring;
  slots: string[];
  teams: LabTeam[];
  myTeamId: string | null;
  faabBudget: number | null;
  /** Players we could not match to our pool. */
  unmatched: number;
  refreshedAt: string | null;
  /** The league's fantasy playoff weeks (falls back to 15–17). */
  playoffWeeks?: number[];
}

export function myTeam(league: LabLeague | null | undefined) {
  if (!league) return null;
  return league.teams.find((t) => t.id === league.myTeamId) ?? league.teams[0] ?? null;
}

export function rosteredIds(league: LabLeague | null | undefined) {
  const s = new Set<string>();
  for (const t of league?.teams ?? []) for (const id of t.playerIds) s.add(id);
  return s;
}

/* ------------------------------ Playoff weeks ------------------------------ */

export const DEFAULT_PLAYOFF_WEEKS = [15, 16, 17];

/** Clean a list of fantasy playoff weeks: whole weeks 1–18, sorted, at most 4; else the 15–17 default. */
export function normalizePlayoffWeeks(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [...DEFAULT_PLAYOFF_WEEKS];
  const weeks = [...new Set(raw.map((w) => Math.round(Number(w))).filter((w) => Number.isFinite(w) && w >= 1 && w <= 18))].sort((a, b) => a - b).slice(0, 4);
  return weeks.length ? weeks : [...DEFAULT_PLAYOFF_WEEKS];
}

/** Rounds needed to crown a champion from this many playoff teams (2 → 1, 4 → 2, 6 or 8 → 3). */
function playoffRounds(teams: number) {
  return Math.max(1, Math.ceil(Math.log2(Math.max(2, Math.round(teams) || 2))));
}

/**
 * Sleeper: playoffs start at `playoff_week_start`; round type 0 = one week a
 * round, 1 = two-week championship, 2 = two weeks every round.
 */
export function sleeperPlayoffWeeks(start: unknown, playoffTeams: unknown, roundType: unknown): number[] {
  const s = Math.round(Number(start));
  if (!Number.isFinite(s) || s < 1) return [...DEFAULT_PLAYOFF_WEEKS];
  const rounds = playoffRounds(Number(playoffTeams) || 6);
  const type = Number(roundType) || 0;
  const len = type === 2 ? rounds * 2 : type === 1 ? rounds + 1 : rounds;
  return normalizePlayoffWeeks(Array.from({ length: len }, (_, i) => s + i));
}

/** ESPN: playoffs follow the regular-season matchup periods; each round lasts `periodLength` weeks. */
export function espnPlayoffWeeks(regularPeriods: unknown, playoffTeams: unknown, periodLength: unknown): number[] {
  const reg = Math.round(Number(regularPeriods));
  if (!Number.isFinite(reg) || reg < 1) return [...DEFAULT_PLAYOFF_WEEKS];
  const len = Math.max(1, Math.round(Number(periodLength)) || 1);
  const weeks = playoffRounds(Number(playoffTeams) || 4) * len;
  return normalizePlayoffWeeks(Array.from({ length: weeks }, (_, i) => reg + 1 + i));
}

/** "Weeks 15–17", "Week 14", "Weeks 13, 15". */
export function playoffLabel(weeks: readonly number[] | null | undefined, short = false): string {
  const w = weeks && weeks.length ? [...weeks].sort((a, b) => a - b) : DEFAULT_PLAYOFF_WEEKS;
  const run = w.every((x, i) => i === 0 || x === w[i - 1]! + 1);
  const body = w.length === 1 ? String(w[0]) : run ? `${w[0]}–${w[w.length - 1]}` : w.join(", ");
  return short ? (w.length === 1 ? `Wk ${body}` : `Wks ${body}`) : `${w.length === 1 ? "Week" : "Weeks"} ${body}`;
}
