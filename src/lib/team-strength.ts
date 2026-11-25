/**
 * Team strength, lineup-first. Pure — no I/O.
 *
 *  - Starters: the best legal lineup a roster can field in each remaining
 *    week (byes and injuries already zero out a player's weekly projection),
 *    averaged per week. This is most of the grade.
 *  - Depth: how many lineup points the bench saves versus the core lineup
 *    alone — a backup QB in a 1-QB league only saves bye weeks, so he's worth
 *    a sliver, while RB/WR depth that plugs flex holes counts for real.
 *  - Bench upside: bench players who could crack this team's lineup, scored
 *    from their real weekly scoring spread, ceiling games and recent trend.
 */
import { FLEX_ELIGIBLE, fixedStarters, flexSlots } from "./player-value";
import type { SlotDef } from "./league-settings";

export interface StrengthPlayer {
  id: string;
  name: string;
  position: string;
  /** Projected points by remaining week (0 on bye / out). */
  weekly: Map<number, number>;
  injury?: string | null;
  /** Actual weekly fantasy points this season, in week order. */
  history?: number[];
}

export type UpsideLabel = "Boom" | "Steady" | "Stash";

export interface BenchPiece {
  id: string;
  name: string;
  position: string;
  perWeek: number;
  upside: number;
  label: UpsideLabel;
}

export interface TeamStrength {
  team_id: string;
  /** Average weekly points of the best lineup. */
  starters: number;
  /** Weekly lineup points the bench adds over the core lineup alone. */
  depth: number;
  /** Bench value over waiver streamers (flex-usable positions count fully). */
  assets: number;
  /** Bench upside index (points of possible weekly lineup gain). */
  upside: number;
  /** Room points per position group (weekly average): dedicated slots + at most one flex-level player + depth. */
  byGroup: Record<string, number>;
  /** Dynasty leagues: weighted market value of each room's top players (see `roomDynastyValue`). */
  dynastyByGroup?: Record<string, number> | undefined;
  /** Core lineup with per-week projection. */
  lineup: { id: string; name: string; position: string; slot: string; perWeek: number; injury: string | null }[];
  bench: BenchPiece[];
  /** Weeks where the core lineup loses 2+ starters to byes. */
  byeCrunch: number[];
  /** Injured players who actually cost this lineup points (bench injuries never show). */
  losses?: LineupLoss[];
}

export interface LineupLoss {
  id: string;
  name: string;
  position: string;
  status: string;
  /** What he gives a week when healthy. */
  usual: number;
  /** Weekly lineup points lost versus him healthy (after the next man up). */
  impact: number;
  /** Was in this team's starting lineup in recent weeks he was available. */
  started: boolean;
}

/** Statuses that keep a player off the field (questionable players usually play). */
export const SIDELINED = /^(out|o$|ir|injured|pup|nfi|doubtful|d$|sus)/i;

/**
 * Which injuries really hurt a team: rebuild the average best lineup with the
 * player at his healthy level and compare. A backup who only plays when the
 * starter sits (a handcuff) adds nothing to the healthy lineup, so his injury
 * costs ~0 and is left out. Counted only when the lineup drops 2+ points a
 * week and the manager was actually starting him — or 4+ points if not.
 */
export function lineupLosses(
  players: (StrengthPlayer & { healthy: number })[],
  slots: SlotDef[],
  weeks: number[],
  replacement: Record<string, number>,
  startedRecently: Set<string>,
): LineupLoss[] {
  const ws = weeks.length ? weeks : [0];
  const skill = players.filter((p) => GROUPS.includes(p.position));
  const perWeek = new Map(skill.map((p) => [p.id, mean(ws.map((w) => p.weekly.get(w) ?? 0))]));
  const total = (override?: { id: string; pts: number }) =>
    lineupFor(withReplacement(skill.map((p) => ({ id: p.id, position: p.position, pts: override?.id === p.id ? override.pts : perWeek.get(p.id)! })), replacement), slots)
      .reduce((n, b) => n + b.pts, 0);
  const base = total();
  const out: LineupLoss[] = [];
  for (const p of skill) {
    if (!p.injury || !SIDELINED.test(p.injury.trim())) continue;
    const now = perWeek.get(p.id)!;
    if (!(p.healthy > now)) continue;
    const impact = total({ id: p.id, pts: p.healthy }) - base;
    const started = startedRecently.has(p.id);
    if (impact < 2 || (!started && impact < 4)) continue;
    out.push({ id: p.id, name: p.name, position: p.position, status: p.injury, usual: round1(p.healthy), impact: round1(impact), started });
  }
  return out.sort((a, b) => b.impact - a.impact);
}

const GROUPS = ["QB", "RB", "WR", "TE"];

const REPL = "__repl";
/** Waiver-wire fill: every position has streamers at replacement level, so an empty slot is never 0. */
function withReplacement(players: { id: string; position: string; pts: number }[], repl: Record<string, number>) {
  const out = [...players];
  for (const pos of GROUPS) for (let i = 0; i < 3; i += 1) out.push({ id: `${REPL}${pos}${i}`, position: pos, pts: repl[pos] ?? 0 });
  return out;
}

function lineupFor(players: { id: string; position: string; pts: number }[], slots: SlotDef[]) {
  const byPos = new Map<string, { id: string; position: string; pts: number }[]>();
  for (const p of players) {
    const list = byPos.get(p.position) ?? [];
    list.push(p);
    byPos.set(p.position, list);
  }
  for (const list of byPos.values()) list.sort((a, b) => b.pts - a.pts);
  const used: Record<string, number> = {};
  const picks: { id: string; position: string; pts: number; slot: string }[] = [];
  for (const pos of GROUPS) {
    const n = fixedStarters(slots, pos);
    const list = byPos.get(pos) ?? [];
    for (let i = 0; i < Math.min(n, list.length); i += 1) picks.push({ ...list[i]!, slot: pos });
    used[pos] = Math.min(n, list.length);
  }
  for (const flex of flexSlots(slots)) {
    for (let k = 0; k < flex.count; k += 1) {
      let best: { id: string; position: string; pts: number } | null = null;
      for (const pos of FLEX_ELIGIBLE[flex.kind]!) {
        const next = byPos.get(pos)?.[used[pos] ?? 0];
        if (next && (!best || next.pts > best.pts)) best = next;
      }
      if (!best) break;
      used[best.position] = (used[best.position] ?? 0) + 1;
      picks.push({ ...best, slot: flex.kind });
    }
  }
  return picks;
}

/**
 * How many players a position room is graded on: its dedicated starter slots, plus at most
 * ONE flex-level contributor if the position can play any flex slot (FLEX, WR/RB, or
 * SUPERFLEX for QBs). A room never soaks up every FLEX + SUPERFLEX slot, so a team with
 * no QBs starting five WRs doesn't get "Best WR room" for it.
 */
export function roomSlots(slots: SlotDef[], pos: string): { dedicated: number; flex: number } {
  const dedicated = fixedStarters(slots, pos);
  const flex = flexSlots(slots).some((f) => FLEX_ELIGIBLE[f.kind]?.includes(pos)) ? 1 : 0;
  return { dedicated, flex };
}

/** A TE pushed into FLEX only adds a sliver, so TE5 + TE14 can't beat TE1. */
const FLEX_CREDIT: Record<string, number> = { QB: 1, RB: 1, WR: 1, TE: 0.15 };

/** One week of room points from the team's own players (no waiver fill-ins), best first. */
export function roomPointsFor(pts: number[], slots: SlotDef[], pos: string): number {
  const { dedicated, flex } = roomSlots(slots, pos);
  const sorted = [...pts].sort((a, b) => b - a);
  let total = 0;
  for (let i = 0; i < Math.min(dedicated, sorted.length); i += 1) total += sorted[i]!;
  if (flex && sorted.length > dedicated) total += sorted[dedicated]! * (FLEX_CREDIT[pos] ?? 1);
  return total;
}

/** Weights for a room's dynasty value: graded starters full, the flex-level piece 0.8, one depth piece 0.4. */
export function roomDynastyValue(values: number[], slots: SlotDef[], pos: string): number {
  const { dedicated, flex } = roomSlots(slots, pos);
  const weights = [...Array(Math.max(1, dedicated)).fill(1), ...(flex ? [pos === "TE" ? 0.3 : 0.8] : []), 0.4];
  return [...values].sort((a, b) => b - a).slice(0, weights.length).reduce((t, v, i) => t + v * weights[i]!, 0);
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const round1 = (n: number) => Math.round(n * 10) / 10;

/** Spread, ceiling and trend from real weekly scores. */
export function upsideProfile(history: number[], perWeek: number) {
  const games = history.filter((x) => x > 0);
  if (games.length < 3) return { label: "Stash" as UpsideLabel, ceiling: perWeek * 1.5, trend: 1, cv: 0 };
  const m = mean(games);
  const sd = Math.sqrt(mean(games.map((x) => (x - m) ** 2)));
  const cv = m > 0 ? sd / m : 0;
  const sorted = [...games].sort((a, b) => b - a);
  const ceiling = mean(sorted.slice(0, Math.max(1, Math.round(games.length * 0.2))));
  const recent = mean(games.slice(-3));
  const trend = m > 0 ? Math.min(1.6, Math.max(0.6, recent / m)) : 1;
  const label: UpsideLabel = cv >= 0.6 && ceiling >= 15 ? "Boom" : trend >= 1.25 && perWeek < 10 ? "Stash" : cv < 0.45 ? "Steady" : "Boom";
  return { label, ceiling, trend, cv };
}

export function teamStrength(
  teamId: string,
  players: StrengthPlayer[],
  slots: SlotDef[],
  weeks: number[],
  /** Weekly points a free-agent streamer gives at each position. */
  replacement: Record<string, number> = {},
  /** Dynasty leagues: each player's dynasty market value (superflex values in superflex leagues). */
  dynastyValue?: Map<string, number>,
): TeamStrength {
  const ws = weeks.length ? weeks : [0];
  const perWeekOf = (p: StrengthPlayer) => mean(ws.map((w) => p.weekly.get(w) ?? 0));
  const skill = players.filter((p) => GROUPS.includes(p.position));

  // Core lineup: best lineup by season-average projection.
  const core = lineupFor(withReplacement(skill.map((p) => ({ id: p.id, position: p.position, pts: perWeekOf(p) })), replacement), slots).filter((c) => !c.id.startsWith(REPL));
  const coreIds = new Set(core.map((c) => c.id));
  const slotRepl = (slot: string) => Math.max(...(FLEX_ELIGIBLE[slot] ?? [slot]).map((p) => replacement[p] ?? 0));
  const byId = new Map(skill.map((p) => [p.id, p]));

  let full = 0;
  let coreOnly = 0;
  const byGroup: Record<string, number> = { QB: 0, RB: 0, WR: 0, TE: 0 };
  const byeCrunch: number[] = [];
  for (const w of ws) {
    const all = skill.map((p) => ({ id: p.id, position: p.position, pts: p.weekly.get(w) ?? 0 }));
    const best = lineupFor(withReplacement(all, replacement), slots);
    // Room grades: dedicated slots + at most one flex-level player per position, from the
    // team's own players. Not "whoever the lineup happens to start", which let an empty QB
    // room push five WRs into the lineup and inflate the WR room (Nov 25, 2026).
    for (const g of GROUPS) {
      byGroup[g] = (byGroup[g] ?? 0) + roomPointsFor(all.filter((p) => p.position === g).map((p) => p.pts), slots, g);
    }
    full += best.reduce((n, b) => n + b.pts, 0);
    // Core-only: core players in their slots, zero when they're out.
    const corePts = core.map((c) => byId.get(c.id)!.weekly.get(w) ?? 0);
    // Without a bench, holes get a streamer; slots the core never filled do too.
    const filled = core.map((c, i) => Math.max(corePts[i]!, slotRepl(c.slot)));
    coreOnly += filled.reduce((a, b) => a + b, 0);
    coreOnly += best.filter((b) => b.id.startsWith(REPL) && !core.some((c) => c.slot === b.slot)).reduce((n, b) => n + b.pts, 0);
    if (w && corePts.filter((x) => x === 0).length >= 2) byeCrunch.push(w);
  }
  const n = ws.length;
  for (const g of Object.keys(byGroup)) byGroup[g] = round1(byGroup[g]! / n);

  // Bench judged on standalone value, never against this team's own starters —
  // a stacked lineup shouldn't make its bench studs worthless.
  const flexable = (pos: string) => fixedStarters(slots, pos) > 1 || flexSlots(slots).some((f) => FLEX_ELIGIBLE[f.kind]?.includes(pos));
  const bench: BenchPiece[] = skill
    .filter((p) => !coreIds.has(p.id))
    .map((p) => {
      const pw = perWeekOf(p);
      const prof = upsideProfile(p.history ?? [], pw);
      const repl = replacement[p.position] ?? 0;
      // Handcuffs: spiky only when the starter sat. Low baseline = upside barely counts.
      const standalone = Math.min(1, Math.max(0, (pw - 5) / 6));
      // Spikes that only came from a starter sitting (very high spread) count far less than a steady rising role.
      const ceilW = prof.cv > 0.8 ? 0.35 : prof.cv > 0.6 ? 0.45 : 0.55;
      const potential = Math.max(pw, prof.ceiling * ceilW) * Math.min(1.3, prof.trend);
      const usable = flexable(p.position) ? 1 : 0.15;
      const upside = Math.max(0, potential - Math.max(repl, 6)) * standalone * usable;
      const label: UpsideLabel = standalone < 0.35 ? (prof.trend >= 1.25 ? "Stash" : "Steady") : prof.label;
      return { id: p.id, name: p.name, position: p.position, perWeek: round1(pw), upside: round1(upside), label };
    })
    .sort((a, b) => b.upside - a.upside || b.perWeek - a.perWeek);
  const upside = bench.slice(0, 4).reduce((s, b, i) => s + b.upside * [1, 0.7, 0.45, 0.25][i]!, 0);
  // Room depth: the next two players at RB/WR after the graded ones (lineup or bench).
  // Only points over a waiver streamer count, so filler adds ~nothing.
  for (const g of ["RB", "WR"]) {
    if (!flexable(g)) continue;
    const repl = replacement[g] ?? 0;
    const { dedicated, flex } = roomSlots(slots, g);
    skill
      .filter((p) => p.position === g)
      .map((p) => perWeekOf(p))
      .sort((a, b) => b - a)
      .slice(dedicated + flex, dedicated + flex + 2)
      .map((v) => Math.max(0, v - repl))
      .forEach((v, i) => { byGroup[g] = round1(byGroup[g]! + v * [0.6, 0.3][i]!); });
  }
  const dynastyByGroup = dynastyValue
    ? Object.fromEntries(GROUPS.map((g) => [g, Math.round(roomDynastyValue(skill.filter((p) => p.position === g).map((p) => dynastyValue.get(p.id) ?? 0), slots, g))]))
    : undefined;
  // Asset depth: what bench players are worth over a waiver streamer (trade capital + injury cover).
  const assetW = [1, 0.8, 0.6, 0.45, 0.3, 0.2];
  const assets = bench
    .map((b) => Math.max(0, b.perWeek - (replacement[b.position] ?? 0)) * (flexable(b.position) ? 1 : 0.15))
    .sort((a, b) => b - a)
    .reduce((s, v, i) => s + v * (assetW[i] ?? 0.1), 0);

  return {
    team_id: teamId,
    starters: round1(full / n),
    depth: round1(Math.max(0, full - coreOnly) / n),
    assets: round1(assets),
    upside: round1(upside),
    byGroup,
    ...(dynastyByGroup ? { dynastyByGroup } : {}),
    lineup: core.map((c) => ({
      id: c.id,
      name: byId.get(c.id)!.name,
      position: c.position,
      slot: c.slot,
      perWeek: round1(c.pts),
      injury: byId.get(c.id)!.injury ?? null,
    })),
    bench,
    byeCrunch,
  };
}

/** League-relative grade: 75 is league average, ~10 points per standard deviation. */
export function zGrades(values: number[]): number[] {
  const m = mean(values);
  const sd = Math.sqrt(mean(values.map((v) => (v - m) ** 2))) || 1;
  return values.map((v) => Math.round(Math.min(99, Math.max(40, 75 + ((v - m) / sd) * 10))));
}

/** Overall is scored in weekly points: the lineup counts fully, bench cover it actually
 *  supplies counts fully, and bench talent/upside count as partial points (they only
 *  play when someone's hurt or traded) — so bench never outweighs a better lineup. */
export const OVERALL_WEIGHTS = { starters: 1, depth: 1, assets: 0.25, upside: 0.2 };

/** Dynasty room grade blend (z-scores across the league). */
export const DYNASTY_ROOM_WEIGHTS = { points: 0.4, value: 0.6 };

export interface RankedStrength extends TeamStrength {
  rank: number;
  score: number;
  grades: { starters: number; depth: number; bench: number } & Record<string, number>;
  benchProfile: "Upside-heavy" | "Safe depth" | "Thin";
  why: string;
}

const GROUP_NAMES: Record<string, string> = { QB: "QB", RB: "RB room", WR: "WR room", TE: "TE" };

export function rankStrength(rows: TeamStrength[]): RankedStrength[] {
  const z = (xs: number[]) => {
    const m = mean(xs);
    const sd = Math.sqrt(mean(xs.map((v) => (v - m) ** 2))) || 1;
    return xs.map((v) => (v - m) / sd);
  };
  const zs = z(rows.map((r) => r.starters));
  // Roster depth = injury/bye cover the bench gives plus its standalone asset value.
  const depthRaw = rows.map((r) => r.depth + r.assets * 0.6);
  const zd = z(depthRaw);
  const zu = z(rows.map((r) => r.upside));
  void zs; void zd; void zu;
  const W = OVERALL_WEIGHTS;
  const composite = rows.map((r) => r.starters * W.starters + r.depth * W.depth + r.assets * W.assets + r.upside * W.upside);
  const overall = zGrades(composite);
  const gS = zGrades(rows.map((r) => r.starters));
  const gD = zGrades(depthRaw);
  const benchRaw = rows.map((r) => r.upside + r.assets);
  const gB = zGrades(benchRaw);
  // Room grades. Dynasty leagues blend this season's room points (40%) with the room's
  // dynasty market value (60%), so a young elite room beats an aging one that projects
  // similarly this week. Redraft leagues use room points only.
  const dynasty = rows.length > 0 && rows.every((r) => r.dynastyByGroup);
  const groupGrades: Record<string, number[]> = {};
  for (const g of GROUPS) {
    const pts = rows.map((r) => r.byGroup[g] ?? 0);
    if (!dynasty) { groupGrades[g] = zGrades(pts); continue; }
    const zp = z(pts);
    const zv = z(rows.map((r) => r.dynastyByGroup![g] ?? 0));
    groupGrades[g] = zGrades(rows.map((_, i) => DYNASTY_ROOM_WEIGHTS.points * zp[i]! + DYNASTY_ROOM_WEIGHTS.value * zv[i]!));
  }

  const out = rows.map((r, i) => {
    const grades = { starters: gS[i]!, depth: gD[i]!, bench: gB[i]! } as RankedStrength["grades"];
    for (const g of GROUPS) grades[g] = groupGrades[g]![i]!;
    const benchProfile: RankedStrength["benchProfile"] = gB[i]! < 68 ? "Thin" : zu[i]! >= 0.5 ? "Upside-heavy" : "Safe depth";
    const ranked = GROUPS.map((g) => ({ g, v: grades[g]! })).sort((a, b) => b.v - a.v);
    const top = ranked[0]!;
    const low = ranked[ranked.length - 1]!;
    const topRank = rows.filter((_, j) => groupGrades[top.g]![j]! > top.v).length + 1;
    const parts = [top.v >= 80 ? `${topRank === 1 ? "Best" : `#${topRank}`} ${GROUP_NAMES[top.g]} in the league` : `Strongest at ${top.g}`];
    if (low.v <= 68) parts.push(`${low.g} is a weak spot`);
    if (r.byeCrunch.length) parts.push(`bye crunch in week ${r.byeCrunch[0]}`);
    return { ...r, rank: 0, score: overall[i]!, composite: composite[i]!, grades, benchProfile, why: parts.join("; ") + "." };
  });
  return out
    .sort((a, b) => b.composite - a.composite)
    .map(({ composite: _c, ...row }, i) => ({ ...row, rank: i + 1 }));
}

/** Extra per-team detail the rankings page shows. */
export interface StrengthDetail {
  delta: number | null;
  starters: number;
  depth: number;
  assets?: number;
  upside: number;
  grades: Record<string, number>;
  benchProfile: RankedStrength["benchProfile"];
  why: string;
  lineup: TeamStrength["lineup"];
  bench: BenchPiece[];
  byeCrunch: number[];
}
