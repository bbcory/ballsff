/**
 * Pure pieces of the daily-sport engine (basketball, hockey, baseball, college),
 * moved out of hoops.server.ts so they can be tested without a database:
 * week math, slot helpers, the simple auto lineup, lock modes and the per-sport
 * day/season value rules. Tested in tests/daily-engine.test.ts.
 */
import { FANTASY_SPORTS, canFill, type DailySport, type StatLine } from "./fantasy-sports";
import type { Availability } from "./hoops-model";
import { shiftDate } from "./sports-config";

/** League setting → daily lock mode ("weekly_time" is football's; daily sports treat it as weekly). */
export function lineupLockMode(v: unknown): "player" | "day" | "week" {
  return v === "first_kickoff" ? "day" : v === "weekly" || v === "weekly_time" ? "week" : "player";
}

export interface HoopsPlayer {
  id: string;
  name: string;
  team: string | null;
  positions: string[];
  headshot: string | null;
  injury: string | null;
  avg: StatLine;
  proj: number;
  /** Comparable season value (per-game projection scaled by how often the player actually plays). Equals proj in basketball. */
  value: number;
  gp: number;
  age: number | null;
  experience: number | null;
  rank: number;
  /** Rank at each eligible position (basketball), 1 = best. */
  posRanks?: Record<string, number>;
  availability?: Availability;
  /** Where the projection comes from (basketball). */
  basis?: string;
  /** ESPN fantasy intel (basketball): ownership, ADP, rater ranks. */
  market?: { owned: number | null; started: number | null; adp: number | null; rank: number | null; posRank: number | null; draftRank: number | null } | null;
}

export function rosterCap(slots: { slot: string; count: number }[]) {
  return slots.reduce((s, x) => s + x.count, 0);
}

export function expandSlots(slots: { slot: string; count: number }[]) {
  const out: { slot: string; index: number }[] = [];
  for (const s of slots) for (let i = 0; i < s.count; i++) out.push({ slot: s.slot, index: i });
  return out;
}

export function teamForPick(order: string[], overall: number) {
  const n = order.length;
  const round = Math.floor(overall / n);
  const i = overall % n;
  return order[round % 2 === 0 ? i : n - 1 - i]!;
}

/**
 * Who makes a pick once startup picks may have been traded: the snake team for
 * that pick, unless "round:originalTeamId" in `owners` says the pick moved
 * (startup_pick_owners). Round is 1-based; `overall` is 0-based like teamForPick.
 */
export function pickOwnerFor(order: string[], overall: number, owners?: Record<string, string> | null) {
  const team = teamForPick(order, overall);
  if (!owners || !order.length) return team;
  const round = Math.floor(overall / order.length) + 1;
  return owners[`${round}:${team}`] ?? team;
}

export function weekOf(start: string | null, day: string) {
  if (!start) return 1;
  const ms = Date.parse(day) - Date.parse(start);
  return Math.max(1, Math.floor(ms / (7 * 86_400_000)) + 1);
}

export function weekDays(start: string, week: number) {
  const first = shiftDate(start, (week - 1) * 7);
  return Array.from({ length: 7 }, (_, i) => shiftDate(first, i));
}

export type Lineup = { slot: string; index: number; playerId: string | null }[];

export function autoLineup(slots: { slot: string; count: number }[], roster: HoopsPlayer[], playing: Set<string> | null, sport: DailySport = "nba"): Lineup {
  const ELIG = FANTASY_SPORTS[sport].slotEligibility;
  const all = expandSlots(slots);
  const start = all.filter((s) => s.slot !== "BN" && s.slot !== "IR");
  const used = new Set<string>();
  const order = [...roster].sort((a, b) => {
    const pa = playing ? (playing.has(a.team ?? "") ? 1 : 0) : 0;
    const pb = playing ? (playing.has(b.team ?? "") ? 1 : 0) : 0;
    return pb - pa || b.proj - a.proj;
  });
  // Fill the most restrictive slots first.
  const sorted = [...start].sort((a, b) => (ELIG[a.slot]?.length ?? 9) - (ELIG[b.slot]?.length ?? 9));
  const filled = new Map<string, string>();
  for (const s of sorted) {
    const p = order.find((x) => !used.has(x.id) && canFill(sport, s.slot, x.positions) && !/^out/i.test(x.injury ?? ""));
    if (p) { used.add(p.id); filled.set(`${s.slot}:${s.index}`, p.id); }
  }
  const out: Lineup = start.map((s) => ({ slot: s.slot, index: s.index, playerId: filled.get(`${s.slot}:${s.index}`) ?? null }));
  const bench = order.filter((p) => !used.has(p.id));
  let bi = 0;
  for (const s of all.filter((x) => x.slot === "BN" || x.slot === "IR")) {
    out.push({ slot: s.slot, index: s.index, playerId: s.slot === "BN" ? bench[bi++]?.id ?? null : null });
  }
  // Anyone left over still shows on the bench.
  while (bi < bench.length) out.push({ slot: "BN", index: 100 + bi, playerId: bench[bi++]!.id });
  return out;
}

/** A per-game stat line times a factor (a day's share of his average line). */
export function scaleLine(line: StatLine, f: number): StatLine {
  const out: StatLine = {};
  for (const [k, v] of Object.entries(line)) out[k] = (Number(v) || 0) * f;
  return out;
}

/**
 * One game's projection when no saved model row exists. Baseball starters only
 * pitch when listed as the probable; hockey goalies split starts.
 */
export function dayAdjusted(sport: DailySport, p: HoopsPlayer, game: { probables?: string[]; state?: string } | undefined) {
  if (!game) return 0;
  if (/^(out|injured|suspen|10-day|15-day|60-day|il\b|ir\b)/i.test(p.injury ?? "")) return 0;
  if (sport === "mlb") {
    const pitcherOnly = p.positions.every((x) => x === "SP" || x === "RP");
    if (pitcherOnly && p.positions.includes("SP")) {
      const probables = game.probables ?? [];
      if (probables.length) return probables.includes(p.id) ? p.proj : 0;
      return Math.round(p.proj * 0.2 * 10) / 10;
    }
  }
  if (sport === "nhl" && p.positions.includes("G")) {
    // ESPN's probable starting goalies: named starter gets full credit, his backup none.
    const probables = game.probables ?? [];
    if (probables.length >= 2) return probables.includes(p.id) ? p.proj : 0;
    if (probables.includes(p.id)) return p.proj;
    return Math.round(p.proj * 0.6 * 10) / 10;
  }
  return p.proj;
}

/**
 * Season value on one scale across positions: per-game projection, shrunk for
 * small samples, times how often the player gets into games. Basketball is unchanged.
 */
export function playValue(sport: DailySport, p: { proj: number; gp: number; positions: string[] }) {
  if (sport === "nba") return p.proj;
  const gp = Math.max(0, p.gp);
  // College: one game a week, so a couple of games is already a meaningful sample.
  if (sport === "ncaaf") return p.proj * (gp / (gp + 2));
  if (sport === "nhl") {
    if (p.positions.includes("G")) {
      const share = Math.min(1, gp / 58);
      return p.proj * (gp / (gp + 15)) * share;
    }
    return p.proj * (gp / (gp + 8));
  }
  const hitter = p.positions.some((x) => ["C", "1B", "2B", "3B", "SS", "OF", "DH"].includes(x));
  if (hitter) return p.proj * (gp / (gp + 20));
  if (p.positions.includes("SP")) return p.proj * 0.2 * (gp / (gp + 6));
  return p.proj * 0.45 * (gp / (gp + 15));
}


/**
 * Which saved lineup rows make up a day's lineup. A day already played that
 * has its own saved lineup is a record: it counts exactly as saved, including
 * players who have since been dropped or traded (their points that day still
 * belong to this team, as on ESPN). Any other day carries the latest earlier
 * lineup forward, limited to players still on the roster.
 */
export function savedDayRows<T extends { lineup_date: string; player_id: string }>(rows: T[], latest: string, day: string, rosterIds: Set<string>, past: boolean): T[] {
  const record = past && latest === day;
  return rows.filter((r) => r.lineup_date === latest && (record || rosterIds.has(r.player_id)));
}
