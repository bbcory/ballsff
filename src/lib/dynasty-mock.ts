/**
 * Dynasty startup mock draft — pure rules (tested in tests/dynasty-mock.test.ts).
 *
 * The board is the live football dynasty rankings (dynasty-rank.server
 * nflDynastyBoard). AI managers pick off it with three styles:
 *   - win_now: leans toward proven players in their prime, fades raw youth
 *   - balanced: by the board
 *   - youth: leans toward 24-and-under, fades players near the end of their curve
 * Needs come from the league's lineup (superflex counts as a QB spot), so a
 * superflex league's AI takes two QBs and a 1QB league's AI doesn't hoard them.
 */
import type { SlotDef } from "./league-settings";

export interface DynastyMockPlayer {
  id: string;
  name: string;
  position: string;
  team: string | null;
  age: number | null;
  headshot: string | null;
  /** Dynasty rank on the board (1 = best). */
  rank: number;
  /** Dynasty score (0–100 scale from the rankings). */
  score: number;
  rookie?: boolean;
}

export type MockStrategy = "win_now" | "balanced" | "youth";

export const STRATEGY_LABELS: Record<MockStrategy, string> = {
  win_now: "Win now",
  balanced: "Balanced",
  youth: "Youth movement",
};

/** Snake order: the team slot (1-indexed) on the clock at an overall pick. */
export function snakeSlot(overall: number, teamCount: number) {
  const i = overall - 1;
  const round = Math.floor(i / teamCount);
  const inRound = i % teamCount;
  return round % 2 === 0 ? inRound + 1 : teamCount - inRound;
}

export function roundOf(overall: number, teamCount: number) {
  return Math.floor((overall - 1) / teamCount) + 1;
}

/** Overall picks a slot owns across the draft. */
export function slotPicks(slot: number, teamCount: number, rounds: number) {
  const out: number[] = [];
  for (let r = 0; r < rounds; r++) out.push(r * teamCount + (r % 2 === 0 ? slot - 1 : teamCount - slot) + 1);
  return out;
}

const count = (slots: SlotDef[], slot: string) => slots.filter((s) => s.slot === slot).reduce((n, s) => n + s.count, 0);

export { isSuperflexSlots as isSuperflex } from "./league-settings";

/**
 * Starters and a sensible roster cap per position for the AI.
 * Flex spots are shared by RB/WR (TE rarely); superflex adds a QB starter.
 */
export function positionTargets(slots: SlotDef[], rounds: number) {
  const sf = count(slots, "SUPERFLEX") + count(slots, "OP");
  const flex = count(slots, "FLEX") + count(slots, "WRRB") + count(slots, "RBWR");
  const starters: Record<string, number> = {
    QB: count(slots, "QB") + sf,
    RB: count(slots, "RB") + flex / 2,
    WR: count(slots, "WR") + flex / 2,
    TE: count(slots, "TE"),
    K: count(slots, "K"),
    DEF: count(slots, "DEF"),
  };
  const kdef = starters.K + starters.DEF;
  const qbCap = Math.max(1, starters.QB) + 1;
  const teCap = Math.max(1, starters.TE) + 1;
  const rest = Math.max(4, rounds - qbCap - teCap - kdef);
  const rbShare = starters.RB / Math.max(1, starters.RB + starters.WR);
  const cap: Record<string, number> = {
    QB: qbCap,
    TE: teCap,
    RB: Math.max(Math.ceil(starters.RB) + 1, Math.round(rest * rbShare)),
    WR: Math.max(Math.ceil(starters.WR) + 1, Math.round(rest * (1 - rbShare))),
    K: starters.K,
    DEF: starters.DEF,
  };
  return { starters, cap };
}

/** How much a style likes a player on top of his board value. */
export function styleLean(p: Pick<DynastyMockPlayer, "age" | "position" | "rookie">, strategy: MockStrategy) {
  if (strategy === "balanced" || p.age == null) return 1;
  const old = p.position === "RB" ? 27 : p.position === "QB" ? 32 : 29;
  if (strategy === "win_now") {
    if (p.rookie || p.age <= 22) return 0.86;
    if (p.age >= 25 && p.age < old) return 1.12;
    return 1;
  }
  if (p.age <= 24 || p.rookie) return 1.15;
  if (p.age >= old) return 0.72;
  return 1;
}

function need(pos: string, have: Record<string, number>, t: ReturnType<typeof positionTargets>, round: number, rounds: number) {
  const n = have[pos] ?? 0;
  const start = Math.ceil(t.starters[pos] ?? 0);
  if (n >= (t.cap[pos] ?? 0)) return 0.08;
  if (n < start) return 1.3 + Math.min(1, round / Math.max(1, rounds * 0.6)) * 1.6;
  return 1;
}

export interface PickContext {
  round: number;
  rounds: number;
  slots: SlotDef[];
  strategy: MockStrategy;
  /** ~0.8 (by the board) to ~1.35 (reaches). */
  personality: number;
  /** Picks this team has left, this one included. */
  picksLeft: number;
  rng?: () => number;
}

/** Positions a league actually starts (K/DEF only if the lineup has them). */
export function draftablePositions(slots: SlotDef[]) {
  const out = new Set(["QB", "RB", "WR", "TE"]);
  if (count(slots, "K") > 0) out.add("K");
  if (count(slots, "DEF") > 0) out.add("DEF");
  return out;
}

/**
 * The AI's pick. `available` must be in board order (best first).
 * K / DEF are only taken once the team is down to the picks it needs for them.
 */
export function aiDynastyPick(available: DynastyMockPlayer[], roster: DynastyMockPlayer[], ctx: PickContext): DynastyMockPlayer | null {
  if (!available.length) return null;
  const rng = ctx.rng ?? Math.random;
  const t = positionTargets(ctx.slots, ctx.rounds);
  const have: Record<string, number> = {};
  for (const p of roster) have[p.position] = (have[p.position] ?? 0) + 1;
  const special = ["K", "DEF"].filter((pos) => (t.starters[pos] ?? 0) > (have[pos] ?? 0));
  if (special.length && ctx.picksLeft <= special.length) {
    const pick = available.find((p) => special.includes(p.position));
    if (pick) return pick;
  }
  const skill = available.filter((p) => p.position !== "K" && p.position !== "DEF");
  const source = skill.length ? skill : available;
  const depth = ctx.round <= 1 ? 5 : ctx.round <= 3 ? 9 : ctx.round <= 6 ? 14 : Math.min(30, 14 + (ctx.round - 6) * 3);
  const pool = source.slice(0, depth);
  const reach = Math.max(0.6, (ctx.round <= 1 ? 0.9 : ctx.round <= 3 ? 1.5 : ctx.round <= 6 ? 2.4 : 3.4) * ctx.personality);
  const needWeight = Math.min(1, Math.max(0, (ctx.round - 1) / 4));
  const weights = pool.map((p, i) => {
    const n = need(p.position, have, t, ctx.round, ctx.rounds);
    return Math.exp(-i / reach) * styleLean(p, ctx.strategy) * Math.max(0.02, 1 + (n - 1) * needWeight);
  });
  const total = weights.reduce((a, b) => a + b, 0);
  if (total <= 0) return pool[0] ?? null;
  let roll = rng() * total;
  for (let i = 0; i < pool.length; i++) {
    roll -= weights[i]!;
    if (roll <= 0) return pool[i]!;
  }
  return pool[pool.length - 1] ?? null;
}

const FLEX_OK: Record<string, string[]> = {
  FLEX: ["RB", "WR", "TE"],
  WRRB: ["RB", "WR"],
  RBWR: ["RB", "WR"],
  WRTE: ["WR", "TE"],
  SUPERFLEX: ["QB", "RB", "WR", "TE"],
  OP: ["QB", "RB", "WR", "TE"],
};

/** Best starting lineup by dynasty score: straight slots first, then flex, then superflex. */
export function bestLineup(picks: DynastyMockPlayer[], slots: SlotDef[]) {
  const pool = [...picks].sort((a, b) => b.score - a.score);
  const used = new Set<string>();
  const rows: { slot: string; player: DynastyMockPlayer | null }[] = [];
  const order = [...slots.filter((s) => !FLEX_OK[s.slot] && !["BN", "IR", "IL", "TAXI"].includes(s.slot)), ...slots.filter((s) => FLEX_OK[s.slot] && s.slot !== "SUPERFLEX" && s.slot !== "OP"), ...slots.filter((s) => s.slot === "SUPERFLEX" || s.slot === "OP")];
  for (const s of order) {
    const ok = FLEX_OK[s.slot] ?? [s.slot];
    for (let i = 0; i < s.count; i++) {
      const p = pool.find((x) => !used.has(x.id) && ok.includes(x.position)) ?? null;
      if (p) used.add(p.id);
      rows.push({ slot: s.slot === "SUPERFLEX" || s.slot === "OP" ? "SF" : s.slot, player: p });
    }
  }
  return { rows, bench: pool.filter((p) => !used.has(p.id)) };
}

export interface TeamGrade {
  slot: number;
  grade: string;
  place: number;
  starterValue: number;
  totalValue: number;
  starterAge: number | null;
}

const LETTERS = ["A+", "A", "A-", "B+", "B", "B-", "C+", "C", "C-", "D"];

/**
 * Grades every team against the others: 65% starting lineup value, 35% whole roster.
 * Letters spread by finish (best team A+, worst D in a 10+ team draft).
 */
export function gradeDraft(teams: { slot: number; picks: DynastyMockPlayer[] }[], slots: SlotDef[]): TeamGrade[] {
  const scored = teams.map((t) => {
    const { rows } = bestLineup(t.picks, slots);
    const starters = rows.map((r) => r.player).filter((p): p is DynastyMockPlayer => !!p);
    const starterValue = starters.reduce((n, p) => n + p.score, 0);
    const totalValue = t.picks.reduce((n, p) => n + p.score, 0);
    const ages = starters.map((p) => p.age).filter((a): a is number => a != null);
    return {
      slot: t.slot,
      starterValue: Math.round(starterValue),
      totalValue: Math.round(totalValue),
      starterAge: ages.length ? Math.round((ages.reduce((a, b) => a + b, 0) / ages.length) * 10) / 10 : null,
      blend: 0.65 * starterValue + 0.35 * totalValue,
    };
  });
  const order = [...scored].sort((a, b) => b.blend - a.blend);
  return scored.map((s) => {
    const place = order.indexOf(s) + 1;
    const idx = teams.length <= 1 ? 0 : Math.round(((place - 1) / (teams.length - 1)) * (LETTERS.length - 1));
    return { slot: s.slot, grade: LETTERS[idx]!, place, starterValue: s.starterValue, totalValue: s.totalValue, starterAge: s.starterAge };
  });
}

/** Simple seeded generator so a mock can be replayed in tests. */
export function seededRng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Spread styles across the AI teams: roughly a third each, shuffled. */
export function assignStrategies(teamCount: number, rng: () => number = Math.random): MockStrategy[] {
  const base: MockStrategy[] = Array.from({ length: teamCount }, (_, i) => (["win_now", "balanced", "youth"] as const)[i % 3]!);
  for (let i = base.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [base[i], base[j]] = [base[j]!, base[i]!];
  }
  return base;
}
