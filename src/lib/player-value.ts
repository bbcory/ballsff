/**
 * Roster value math.
 *
 * Players are valued in projected fantasy points above a replacement-level
 * player at their position for this league's exact settings — not by ranking
 * position — so the gap between the #3 and #5 receiver is small while the gap
 * between #10 and #21 is huge. Rooms are then scored by the lineup they
 * actually produce: starters at full value, the flex awarded to the best
 * leftover, and bench bodies worth only a sliver as insurance.
 */

import type { SlotDef } from "./league-settings";

export const VALUE_GROUPS = ["QB", "RB", "WR", "TE"] as const;
export type ValueGroup = (typeof VALUE_GROUPS)[number];

export const FLEX_ELIGIBLE: Record<string, string[]> = {
  FLEX: ["RB", "WR", "TE"],
  WRRB: ["RB", "WR"],
  SUPERFLEX: ["QB", "RB", "WR", "TE"],
};

export type PlayerRole = "starter" | "flex" | "insurance";

export interface ValuedPlayer {
  id: string;
  name: string;
  position: string;
  /** Rest-of-season projected points in this league's scoring. */
  ros: number;
  /** Points above replacement at the position. Never negative. */
  vor: number;
  /** Where the board ranks him at his position, when the board has him. */
  boardRank: number;
}

export interface RoomPlayer extends ValuedPlayer {
  role: PlayerRole;
  /** How much of his value actually reached the room score. */
  contribution: number;
}

export interface RoomResult {
  group: string;
  raw: number;
  players: RoomPlayer[];
}

/** Starting slots of a fixed position (bench and IR excluded). */
export function fixedStarters(slots: SlotDef[], position: string): number {
  return slots.filter((s) => s.slot === position).reduce((n, s) => n + s.count, 0);
}

export function flexSlots(slots: SlotDef[]): { kind: string; count: number }[] {
  return slots
    .filter((s) => FLEX_ELIGIBLE[s.slot] && s.count > 0)
    .map((s) => ({ kind: s.slot, count: s.count }));
}

/** Share of bench spots realistically spent on rosterable offensive skill players. */
const BENCH_USE = 0.6;
/** Backups per team realistically rostered at a position that can't flex (e.g. QB in 1-QB). */
const NON_FLEX_BACKUP_SHARE = 0.3;

/**
 * Replacement level per position: the projected points of the first player at
 * that position who is genuinely free — past every league starting spot (flex
 * included) and past the bench spots teams actually spend on skill players.
 * Using a rostered-depth baseline instead of a bare starter baseline keeps a
 * good WR3 worth something while the true free-agent tier lands at zero.
 */
export function replacementLevels(
  pool: Record<string, number[]>,
  slots: SlotDef[],
  teamCount: number,
): Record<string, number> {
  const used: Record<string, number> = {};
  const sorted: Record<string, number[]> = {};
  for (const [position, values] of Object.entries(pool)) {
    sorted[position] = [...values].sort((a, b) => b - a);
    used[position] = Math.min(
      fixedStarters(slots, position) * teamCount,
      sorted[position]!.length,
    );
  }

  const takeBest = (eligible: string[], picks: number) => {
    let left = picks;
    while (left > 0) {
      let best: string | null = null;
      let bestValue = -Infinity;
      for (const position of eligible) {
        const next = sorted[position]?.[used[position] ?? 0];
        if (next === undefined) continue;
        if (next > bestValue) {
          bestValue = next;
          best = position;
        }
      }
      if (!best) break;
      used[best] = (used[best] ?? 0) + 1;
      left -= 1;
    }
  };

  for (const flex of flexSlots(slots)) {
    takeBest(FLEX_ELIGIBLE[flex.kind]!.filter((p) => sorted[p]?.length), flex.count * teamCount);
  }

  const bench = slots.filter((s) => s.slot === "BN").reduce((n, s) => n + s.count, 0);
  // Positions that can't fill a flex (QB outside superflex) only get a thin
  // share of bench spots — teams carry a bye-week backup at most, so bench
  // QBs must not drag the QB baseline down and inflate every starter.
  const flexable = new Set(flexSlots(slots).flatMap((f) => FLEX_ELIGIBLE[f.kind]!));
  const caps: Record<string, number> = {};
  for (const position of Object.keys(sorted)) {
    if (!flexable.has(position)) {
      caps[position] = Math.min(used[position]! + Math.round(teamCount * NON_FLEX_BACKUP_SHARE), sorted[position]!.length);
    }
  }
  const benchPool = ["QB", "RB", "WR", "TE"].filter((p) => sorted[p]?.length);
  let benchLeft = Math.round(bench * teamCount * BENCH_USE);
  while (benchLeft > 0) {
    const open = benchPool.filter((p) => caps[p] === undefined || (used[p] ?? 0) < caps[p]!);
    if (!open.length) break;
    const before = open.reduce((n, p) => n + (used[p] ?? 0), 0);
    takeBest(open, 1);
    if (open.reduce((n, p) => n + (used[p] ?? 0), 0) === before) break;
    benchLeft -= 1;
  }

  const levels: Record<string, number> = {};
  for (const [position, values] of Object.entries(sorted)) {
    const index = Math.min(used[position] ?? 0, Math.max(values.length - 1, 0));
    levels[position] = values[index] ?? 0;
  }
  return levels;
}


/**
 * Your board sets the order, the projections set the gaps: within a position
 * the projected-point values are re-dealt in the order your board ranks the
 * players, so a guy you rate higher inherits the higher projection curve.
 */
export function blendBoardOrder(
  players: { id: string; ros: number; boardRank: number }[],
): Map<string, number> {
  const out = new Map<string, number>();
  const ranked = players.filter((p) => p.boardRank > 0).sort((a, b) => a.boardRank - b.boardRank);
  const curve = ranked.map((p) => p.ros).sort((a, b) => b - a);
  ranked.forEach((p, i) => out.set(p.id, curve[i] ?? 0));
  for (const p of players) if (!out.has(p.id)) out.set(p.id, p.ros);
  return out;
}

/**
 * Trade-market shape for quarterbacks in a one-QB league.
 *
 * Raw points above replacement overstates quarterbacks: they score far more
 * gross points than anyone else, but only one starts, so the surplus does not
 * translate into what a league will actually pay. This curve pulls QB value
 * back toward where the position sits on the overall board — the top handful
 * keep a small premium, value falls off sharply after about QB15, and again
 * after QB25, where a quarterback is essentially a waiver-wire body.
 *
 * Superflex leagues skip the curve entirely; there the raw surplus is honest.
 */
export function qbTradeMultiplier(positionRank: number, superflex: boolean): number {
  if (superflex) return 1;
  const rank = positionRank > 0 ? positionRank : 99;
  if (rank <= 5) return 0.7;
  if (rank <= 10) return 0.55;
  if (rank <= 15) return 0.45;
  if (rank <= 20) return 0.24;
  if (rank <= 25) return 0.16;
  return 0.06;
}

/** Diminishing insurance credit for bench bodies behind the starters. */
const INSURANCE_WEIGHTS = [0.22, 0.11, 0.05, 0.02];
/**
 * A backup at a position that can't flex (QB in a 1-QB league) only plays on
 * a bye or injury, so he's worth a sliver — enough that two elite QBs still
 * edge one, never enough for QB7 + QB10 to beat a lone QB4.
 */
const NON_FLEX_INSURANCE_WEIGHTS = [0.08, 0.02];
function insuranceWeight(index: number, flexable = true): number {
  if (!flexable) return NON_FLEX_INSURANCE_WEIGHTS[index] ?? 0;
  return INSURANCE_WEIGHTS[index] ?? 0.01;
}

/**
 * Score one team's rooms. Starters count fully, the flex goes to whichever
 * RB/WR/TE leftover has the most value, and everyone else is insurance.
 */
export function scoreTeamRooms(
  players: ValuedPlayer[],
  slots: SlotDef[],
): Record<string, RoomResult> {
  const byGroup = new Map<string, ValuedPlayer[]>();
  for (const p of players) {
    const list = byGroup.get(p.position) ?? [];
    list.push(p);
    byGroup.set(p.position, list);
  }
  for (const list of byGroup.values()) list.sort((a, b) => b.vor - a.vor);

  const consumed: Record<string, number> = {};
  const roles = new Map<string, PlayerRole>();
  for (const [group, list] of byGroup) {
    const count = Math.min(fixedStarters(slots, group), list.length);
    consumed[group] = count;
    for (let i = 0; i < count; i += 1) roles.set(list[i]!.id, "starter");
  }

  for (const flex of flexSlots(slots)) {
    let picks = flex.count;
    while (picks > 0) {
      let best: ValuedPlayer | null = null;
      let bestGroup: string | null = null;
      for (const group of FLEX_ELIGIBLE[flex.kind]!) {
        const next = byGroup.get(group)?.[consumed[group] ?? 0];
        if (next && (!best || next.vor > best.vor)) {
          best = next;
          bestGroup = group;
        }
      }
      if (!best || !bestGroup) break;
      roles.set(best.id, "flex");
      consumed[bestGroup] = (consumed[bestGroup] ?? 0) + 1;
      picks -= 1;
    }
  }

  const flexable = new Set(flexSlots(slots).flatMap((f) => FLEX_ELIGIBLE[f.kind]!));
  const results: Record<string, RoomResult> = {};
  for (const [group, list] of byGroup) {
    const canFlex = flexable.has(group) || fixedStarters(slots, group) > 1;
    let insuranceIndex = 0;
    let raw = 0;
    const scored: RoomPlayer[] = list.map((p) => {
      const role = roles.get(p.id) ?? "insurance";
      const weight = role === "insurance" ? insuranceWeight(insuranceIndex++, canFlex) : 1;
      const contribution = Math.round(p.vor * weight * 10) / 10;
      raw += p.vor * weight;
      return { ...p, role, contribution };
    });
    results[group] = { group, raw: Math.round(raw * 10) / 10, players: scored };
  }
  return results;
}

/**
 * Projected points the starting lineup produces: every player the lineup
 * actually uses (fixed starters plus flex), at full projected value. Bench
 * bodies are excluded — this is "what this team scores", not "what it owns".
 */
export function startingTotals(
  players: ValuedPlayer[],
  slots: SlotDef[],
): { total: number; byGroup: Record<string, number> } {
  const rooms = scoreTeamRooms(players, slots);
  let total = 0;
  const byGroup: Record<string, number> = {};
  for (const [group, room] of Object.entries(rooms)) {
    const sum = room.players.filter((p) => p.role !== "insurance").reduce((n, p) => n + p.ros, 0);
    byGroup[group] = Math.round(sum * 10) / 10;
    total += sum;
  }
  return { total: Math.round(total * 10) / 10, byGroup };
}

/** Total roster spots a team may carry (bench included, IR excluded). */
export function rosterCapacity(slots: SlotDef[]): number {
  return slots.filter((s) => s.slot !== "IR").reduce((n, s) => n + s.count, 0);
}

/** Put raw surplus totals onto the familiar 55-100 grade band. */
export function bandScores(values: number[]): (raw: number) => number {
  const min = values.length ? Math.min(...values) : 0;
  const max = values.length ? Math.max(...values) : 1;
  const span = Math.max(max - min, 1);
  return (raw: number) => Math.round(55 + ((raw - min) / span) * 45);
}

/**
 * Flag a player whose model value looks far off the public market. Purely a
 * sanity marker — it never changes the value used for ranking.
 */
export function marketFlag(modelRank: number, marketRank: number | null | undefined): boolean {
  if (!marketRank || !modelRank) return false;
  return Math.abs(modelRank - marketRank) >= Math.max(12, modelRank * 0.6);
}

/**
 * Points per week a team has to field to start someone at the position: the
 * last rostered spot, counting a share of the flex slots. Weekly value models
 * use it as the line between "starts" and "sits".
 */
export function starterLines(
  pool: Record<string, number[]>,
  slots: SlotDef[],
  teamCount: number,
  weeksLeft: number,
): Record<string, number> {
  const flexShare: Record<string, number> = { RB: 0.5, WR: 0.5, TE: 0.15, QB: 0 };
  const flexCount = slots
    .filter((s) => ["FLEX", "WRRB", "SUPERFLEX"].includes(s.slot))
    .reduce((n, s) => n + s.count, 0);
  const out: Record<string, number> = {};
  for (const [position, values] of Object.entries(pool)) {
    const list = [...values].sort((a, b) => b - a);
    const idx = Math.max(
      0,
      Math.round((fixedStarters(slots, position) + flexCount * (flexShare[position] ?? 0)) * teamCount) - 1,
    );
    out[position] = (list[Math.min(idx, list.length - 1)] ?? 0) / Math.max(1, weeksLeft);
  }
  return out;
}
