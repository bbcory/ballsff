/**
 * Mock draft engine — pure client-side logic.
 * AI teams pick off the imported player rankings board, weighted by board value,
 * roster needs and a per-team "reachiness" personality so no two mocks are the same.
 */

export interface BoardPlayer {
  id: string;
  rank: number;
  name: string;
  position: string;
  nfl_team: string;
}

export interface MockPick {
  overall: number;
  round: number;
  slot: number;
  teamName: string;
  isUser: boolean;
  player: { name: string; position: string; nfl_team: string; rank: number };
}

export interface MockDraftRecord {
  id: string;
  title: string;
  slot: number;
  rounds: number;
  team_count: number;
  picks: MockPick[];
  created_at: string;
}

export const ROSTER_TARGETS: Record<string, number> = {
  QB: 2,
  RB: 5,
  WR: 6,
  TE: 2,
  K: 1,
  DEF: 1,
};

const STARTERS: Record<string, number> = { QB: 1, RB: 2, WR: 3, TE: 1, K: 1, DEF: 1 };

export function normalizePosition(raw: string): string {
  const p = (raw || "").toUpperCase().replace(/[^A-Z/]/g, "");
  if (p.startsWith("D") && (p.includes("ST") || p === "DEF" || p === "DST")) return "DEF";
  if (p === "PK") return "K";
  if (p.startsWith("QB")) return "QB";
  if (p.startsWith("RB") || p === "HB" || p === "FB") return "RB";
  if (p.startsWith("WR")) return "WR";
  if (p.startsWith("TE")) return "TE";
  if (p.startsWith("K")) return "K";
  if (p.startsWith("DEF")) return "DEF";
  return p || "FLEX";
}

/** Slot (1-indexed) that is on the clock for a given overall pick in a snake draft. */
export function slotForPick(overall: number, teamCount: number): number {
  const index = overall - 1;
  const round = Math.floor(index / teamCount);
  const inRound = index % teamCount;
  return round % 2 === 0 ? inRound + 1 : teamCount - inRound;
}

export function roundForPick(overall: number, teamCount: number): number {
  return Math.floor((overall - 1) / teamCount) + 1;
}

/** Overall pick numbers that belong to a slot across the whole draft. */
export function picksForSlot(slot: number, teamCount: number, rounds: number): number[] {
  const out: number[] = [];
  for (let r = 0; r < rounds; r++) {
    const inRound = r % 2 === 0 ? slot - 1 : teamCount - slot;
    out.push(r * teamCount + inRound + 1);
  }
  return out;
}

function needMultiplier(
  position: string,
  roster: Record<string, number>,
  round: number,
  totalRounds: number,
): number {
  const count = roster[position] ?? 0;
  const target = ROSTER_TARGETS[position] ?? 2;
  const starter = STARTERS[position] ?? 0;

  if (position === "K" || position === "DEF") {
    // Kickers and defenses are handled explicitly at the end of the draft.
    return 0;
  }

  if (count >= target) return 0.12;
  if (position === "QB" && count >= 1) return 0.35;
  if (position === "TE" && count >= 1) return 0.45;

  if (count < starter) {
    // The later it gets without a starter, the more urgent it becomes.
    const pressure = Math.min(1, round / Math.max(1, totalRounds - 4));
    return 1.5 + pressure * 2;
  }
  return 1;
}

/**
 * Personality per AI team: a multiplier on how far off the board they reach.
 * ~1 is a by-the-board drafter, >1 is a gunslinger.
 */
export function makeTeamNoise(teamCount: number): number[] {
  return Array.from({ length: teamCount }, () => 0.8 + Math.random() * 0.55);
}

/**
 * How "flat" the board weighting is for a given round.
 * Early rounds are steep (elite tiers are real), later rounds flatten out.
 */
function reachForRound(round: number, personality: number): number {
  const base =
    round <= 1 ? 0.7 : round <= 2 ? 1.1 : round <= 3 ? 1.7 : round <= 5 ? 2.6 : 3.5 + (round - 5) * 1.2;
  return Math.max(0.5, base * personality);
}

/** How deep into the remaining board an AI will even consider, by round. */
function poolSizeForRound(round: number): number {
  if (round <= 1) return 5;
  if (round <= 2) return 8;
  if (round <= 3) return 12;
  if (round <= 5) return 18;
  return Math.min(45, 18 + (round - 5) * 6);
}

export function aiPick(
  available: BoardPlayer[],
  roster: Record<string, number>,
  round: number,
  totalRounds: number,
  personality: number,
): BoardPlayer | null {
  if (available.length === 0) return null;
  const reach = reachForRound(round, personality || 1);
  const skill = available.filter((p) => {
    const pos = normalizePosition(p.position);
    return pos !== "K" && pos !== "DEF";
  });
  const source = skill.length > 0 ? skill : available;
  const pool = source.slice(0, poolSizeForRound(round));
  // Early on, need matters much less than raw board value.
  const needWeight = Math.min(1, Math.max(0, (round - 2) / 4));
  const weights = pool.map((p, i) => {
    const base = Math.exp(-i / reach);
    const need = needMultiplier(normalizePosition(p.position), roster, round, totalRounds);
    const blended = 1 + (need - 1) * needWeight;
    return base * Math.max(0.02, blended);
  });
  const total = weights.reduce((a, b) => a + b, 0);
  if (total <= 0) return pool[0] ?? null;
  let roll = Math.random() * total;
  for (let i = 0; i < pool.length; i++) {
    roll -= weights[i] ?? 0;
    if (roll <= 0) return pool[i] ?? null;
  }
  return pool[pool.length - 1] ?? null;
}

export function emptyRoster(): Record<string, number> {
  return {};
}

export function addToRoster(roster: Record<string, number>, position: string) {
  const p = normalizePosition(position);
  roster[p] = (roster[p] ?? 0) + 1;
}

/** Starting lineup shape used when displaying a drafted roster. */
export const LINEUP_SLOTS: { label: string; accepts: string[] }[] = [
  { label: "QB", accepts: ["QB"] },
  { label: "RB", accepts: ["RB"] },
  { label: "RB", accepts: ["RB"] },
  { label: "WR", accepts: ["WR"] },
  { label: "WR", accepts: ["WR"] },
  { label: "TE", accepts: ["TE"] },
  { label: "FLEX", accepts: ["RB", "WR", "TE"] },
  { label: "K", accepts: ["K"] },
  { label: "D/ST", accepts: ["DEF"] },
];

export interface LineupRow {
  label: string;
  pick: MockPick | null;
}

/** Fill the starting lineup best-player-first, everything else goes to the bench. */
export function buildLineup(picks: MockPick[]): { starters: LineupRow[]; bench: MockPick[] } {
  const pool = [...picks].sort((a, b) => a.overall - b.overall);
  const used = new Set<number>();
  const starters: LineupRow[] = LINEUP_SLOTS.map((s) => {
    const found = pool.find(
      (p) => !used.has(p.overall) && s.accepts.includes(normalizePosition(p.player.position)),
    );
    if (found) used.add(found.overall);
    return { label: s.label, pick: found ?? null };
  });
  const bench = pool.filter((p) => !used.has(p.overall));
  return { starters, bench };
}
