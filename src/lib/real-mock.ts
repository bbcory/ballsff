/**
 * Real-draft mocks (pure): the upcoming NFL/NBA/NHL/MLB draft with the order
 * taken from current standings (worst record picks first, same order every
 * round), a prospect board, CPU teams that take the best player available with
 * some variety and positional sense, and a grade for your picks.
 */

export type MockSport = "nfl" | "nba" | "nhl" | "mlb";
export const MOCK_SPORTS: MockSport[] = ["nfl", "nba", "nhl", "mlb"];
export const MOCK_LABEL: Record<MockSport, string> = { nfl: "NFL Draft", nba: "NBA Draft", nhl: "NHL Draft", mlb: "MLB Draft" };

export interface Prospect { id: string; rank: number; name: string; position: string; school: string }
export interface MockTeam { code: string; name: string; logo: string; winPct: number; diff: number }
export interface MockSlot { overall: number; round: number; pick: number; team: MockTeam }
export interface MockPick extends MockSlot { prospect: Prospect; byUser: boolean }

/** The draft year that's "next" on a given date. */
export function draftYear(sport: MockSport, at = new Date()) {
  const y = at.getUTCFullYear(), m = at.getUTCMonth() + 1;
  if (sport === "nfl") return m <= 4 ? y : y + 1;
  if (sport === "mlb") return m <= 7 ? y : y + 1;
  return m <= 6 ? y : y + 1;
}

/** Worst record first (ties: worst point differential), same order every round. */
export function draftOrder(teams: MockTeam[], rounds: number): MockSlot[] {
  const order = [...teams].sort((a, b) => a.winPct - b.winPct || a.diff - b.diff || a.name.localeCompare(b.name));
  const out: MockSlot[] = [];
  for (let r = 1; r <= rounds; r++) order.forEach((team, i) => out.push({ overall: (r - 1) * order.length + i + 1, round: r, pick: i + 1, team }));
  return out;
}

/** Positions a team rarely doubles up on early. */
const ONE_EARLY: Record<MockSport, string[]> = { nfl: ["QB", "RB", "TE", "K", "P", "LS"], nba: [], nhl: ["G"], mlb: [] };
const NEVER_EARLY: Record<MockSport, string[]> = { nfl: ["K", "P", "LS"], nba: [], nhl: [], mlb: [] };

/** Seeded random so a mock can be replayed. */
export function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 1_000_000) / 1_000_000; };
}

export function cpuPick(sport: MockSport, board: Prospect[], taken: Set<string>, teamSoFar: Prospect[], overall: number, rand: () => number): Prospect | null {
  const avail = board.filter((p) => !taken.has(p.id)).sort((a, b) => a.rank - b.rank);
  if (!avail.length) return null;
  const pool = avail.slice(0, 6);
  let best: Prospect | null = null, bestScore = -Infinity;
  for (const p of pool) {
    let score = -p.rank;
    if (NEVER_EARLY[sport].includes(p.position) && overall < 120) score -= 400;
    if (ONE_EARLY[sport].includes(p.position) && teamSoFar.some((t) => t.position === p.position)) score -= 14;
    // A little variety: anywhere from no change to about four spots.
    score += rand() * 4.5;
    if (score > bestScore) { bestScore = score; best = p; }
  }
  return best;
}

/** Run CPU picks until it's the user's turn (or the end). */
export function advance(sport: MockSport, slots: MockSlot[], board: Prospect[], picks: MockPick[], userTeams: Set<string>, rand: () => number): MockPick[] {
  const out = [...picks];
  const taken = new Set(out.map((p) => p.prospect.id));
  for (let i = out.length; i < slots.length; i++) {
    const slot = slots[i]!;
    if (userTeams.has(slot.team.code)) break;
    const mine = out.filter((p) => p.team.code === slot.team.code).map((p) => p.prospect);
    const pick = cpuPick(sport, board, taken, mine, slot.overall, rand);
    if (!pick) break;
    taken.add(pick.id);
    out.push({ ...slot, prospect: pick, byUser: false });
  }
  return out;
}

/** Grade a team's picks by value: how far past their board rank each player went. */
export function gradePicks(picks: MockPick[]) {
  if (!picks.length) return { grade: "—", value: 0 };
  const value = picks.reduce((a, p) => a + (p.overall - p.prospect.rank) / Math.max(4, p.overall * 0.15), 0) / picks.length;
  const grade = value >= 2.5 ? "A+" : value >= 1.5 ? "A" : value >= 0.8 ? "A-" : value >= 0.3 ? "B+" : value >= -0.2 ? "B" : value >= -0.7 ? "B-" : value >= -1.3 ? "C+" : value >= -2 ? "C" : "D";
  return { grade, value: Math.round(value * 100) / 100 };
}

/** Parse a pasted board: one per line, "Name, POS, School" (rank = line order). */
export function parseBoard(text: string): Omit<Prospect, "id">[] {
  return text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((line, i) => {
    const cleaned = line.replace(/^\d+[.)\s-]+/, "");
    const [name = "", position = "", ...rest] = cleaned.split(/\s*[,|\t]\s*/);
    return { rank: i + 1, name: name.slice(0, 60), position: position.toUpperCase().slice(0, 6), school: rest.join(", ").slice(0, 60) };
  }).filter((p) => p.name.length > 1);
}
