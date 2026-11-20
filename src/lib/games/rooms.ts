/**
 * Multiplayer rooms (pure): race results for head-to-head daily games and the
 * win–loss records shown on Games and profiles. Spin Draft rules live in spin.ts.
 */
export type RaceGame = "mystery" | "higher" | "grid";
export const RACE_GAMES: readonly RaceGame[] = ["mystery", "higher", "grid"];
export const RACE_LABEL: Record<RaceGame, string> = { mystery: "Mystery Player", higher: "Higher or Lower", grid: "Grid" };
/** A race closes this long after it starts; anyone who hasn't finished scores 0. */
export const RACE_LIMIT_MS = 20 * 60_000;
/** Play now waits this long for a live opponent before you start on your own. */
export const QUICK_WAIT_MS = 20_000;
/** A run posted without an opponent stays open to challengers this long. */
export const RUN_OPEN_MS = 24 * 3_600_000;
/** A Spin Draft turn can be auto-picked by anyone in the room after this long. */
export const SPIN_NUDGE_MS = 90_000;

export interface RaceEntry { by: number; score: number; line: string; ms: number }

export interface RaceResult {
  /** Seats best first: higher score, then faster. */
  standings: number[];
  entries: (RaceEntry | null)[];
  winner: number | null;
}

export function raceResult(entries: RaceEntry[], seats: number): RaceResult {
  const bySeat: (RaceEntry | null)[] = Array.from({ length: seats }, (_, i) => entries.find((e) => e.by === i) ?? null);
  const score = (i: number) => bySeat[i]?.score ?? -1;
  const ms = (i: number) => bySeat[i]?.ms ?? Number.MAX_SAFE_INTEGER;
  const standings = bySeat.map((_, i) => i).sort((a, b) => score(b) - score(a) || ms(a) - ms(b) || a - b);
  const [a, b] = standings;
  const tie = a !== undefined && b !== undefined && score(a) === score(b) && ms(a) === ms(b);
  return { standings, entries: bySeat, winner: a === undefined || tie || score(a) < 0 ? null : a };
}

export interface RecordRoom {
  players: string[];
  status: string;
  winner: string | null;
  /** Finishing order of user ids (rooms of 3+). */
  order?: string[] | undefined;
  kind: string;
}

export interface GamesRecord {
  wins: number;
  losses: number;
  ties: number;
  /** Rooms of 3+: games played, wins, top-3 finishes. */
  rooms: { played: number; wins: number; podiums: number };
  /** 1v1 record against each rival, most games first. */
  rivals: Array<{ id: string; wins: number; losses: number; ties: number }>;
  streak: { kind: "W" | "L" | "T" | null; count: number };
}

/** Records from finished rooms, newest first (the streak reads from the front). */
export function gamesRecord(userId: string, rooms: RecordRoom[], duels: Array<{ rival: string; result: "W" | "L" }> = []): GamesRecord {
  const out: GamesRecord = { wins: 0, losses: 0, ties: 0, rooms: { played: 0, wins: 0, podiums: 0 }, rivals: [], streak: { kind: null, count: 0 } };
  const rivals = new Map<string, { id: string; wins: number; losses: number; ties: number }>();
  const results: Array<"W" | "L" | "T"> = [];
  const bump = (rival: string, r: "W" | "L" | "T") => {
    const x = rivals.get(rival) ?? { id: rival, wins: 0, losses: 0, ties: 0 };
    if (r === "W") x.wins++; else if (r === "L") x.losses++; else x.ties++;
    rivals.set(rival, x);
  };
  for (const room of rooms) {
    if (room.status !== "done" || !room.players.includes(userId)) continue;
    if (room.players.length === 2) {
      const rival = room.players.find((p) => p !== userId)!;
      const r = room.winner === null ? "T" : room.winner === userId ? "W" : "L";
      results.push(r); bump(rival, r);
    } else {
      out.rooms.played++;
      if (room.winner === userId) out.rooms.wins++;
      const place = (room.order ?? []).indexOf(userId);
      if (place >= 0 && place < 3) out.rooms.podiums++;
    }
  }
  for (const d of duels) { results.push(d.result); bump(d.rival, d.result); }
  for (const r of results) { if (r === "W") out.wins++; else if (r === "L") out.losses++; else out.ties++; }
  const first = results[0] ?? null;
  if (first) { let n = 0; for (const r of results) { if (r !== first) break; n++; } out.streak = { kind: first, count: n }; }
  out.rivals = [...rivals.values()].sort((a, b) => b.wins + b.losses + b.ties - (a.wins + a.losses + a.ties)).slice(0, 8);
  return out;
}

export const recordLine = (r: { wins: number; losses: number; ties: number }) => `${r.wins}-${r.losses}${r.ties ? `-${r.ties}` : ""}`;
