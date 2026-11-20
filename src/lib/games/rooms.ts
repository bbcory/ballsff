/**
 * Multiplayer rooms (pure): race results for head-to-head daily games and the
 * win–loss records shown on Games and profiles. Spin Draft rules live in spin.ts.
 */
export type RaceGame = "mystery" | "higher" | "grid" | "path" | "chain" | "match" | "rank";
export const RACE_GAMES: readonly RaceGame[] = ["mystery", "higher", "grid", "path", "chain", "match", "rank"];
export const RACE_LABEL: Record<RaceGame, string> = { mystery: "Mystery Player", higher: "Higher or Lower", grid: "Grid", path: "Career Path", chain: "Chain", match: "Stat Match", rank: "Blind Rank" };
/** A live 1v1 race is a best-of-three series of short rounds; this is each game's round clock. */
export const ROUND_LIMIT_MS: Record<RaceGame, number> = { mystery: 90_000, higher: 90_000, grid: 180_000, path: 90_000, chain: 120_000, match: 90_000, rank: 90_000 };
export const SERIES_WINS = 2;
/** Tied rounds are replayed, but a series never runs past this many rounds. */
export const SERIES_MAX_ROUNDS = 5;

export interface SeriesState {
  /** Round wins by seat. */
  wins: [number, number];
  /** Rounds played, this one included. */
  played: number;
  /** The series is decided (or out of rounds). */
  final: boolean;
  /** Seat that won the series; null while it runs or when it ends level. */
  winner: 0 | 1 | null;
}

/** Fold one finished round into a best-of-three. `roundWinner` is a seat or null for a tied round. */
export function seriesAfter(before: { wins?: readonly number[] | undefined; played?: number | undefined } | null | undefined, roundWinner: number | null): SeriesState {
  const wins: [number, number] = [Number(before?.wins?.[0] ?? 0), Number(before?.wins?.[1] ?? 0)];
  if (roundWinner === 0 || roundWinner === 1) wins[roundWinner]++;
  const played = Number(before?.played ?? 0) + 1;
  const decided = wins[0] >= SERIES_WINS || wins[1] >= SERIES_WINS;
  const final = decided || played >= SERIES_MAX_ROUNDS;
  const winner = !final || wins[0] === wins[1] ? null : wins[0] > wins[1] ? 0 : 1;
  return { wins, played, final, winner };
}

/** How long a race stays open: a short round clock in a series, the long window otherwise. */
export function raceLimitMs(config: { game?: string | undefined; bestOf?: number | undefined } | null | undefined): number {
  const g = config?.game as RaceGame | undefined;
  return config?.bestOf && g && ROUND_LIMIT_MS[g] ? ROUND_LIMIT_MS[g] : RACE_LIMIT_MS;
}
/** A race closes this long after it starts; anyone who hasn't finished scores 0. */
export const RACE_LIMIT_MS = 20 * 60_000;
/** Play now waits this long for a live opponent before you start on your own. */
export const QUICK_WAIT_MS = 20_000;
/** A run posted without an opponent stays open to challengers this long. */
export const RUN_OPEN_MS = 24 * 3_600_000;
/** A Spin Draft turn can be auto-picked by anyone in the room after this long. */
export const SPIN_NUDGE_MS = 90_000;
/** Stat Showdown can be played over a day; after this long either player can play the waiting move. */
export const SHOWDOWN_NUDGE_MS = 12 * 3_600_000;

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
  /** A round inside an unfinished series: not a result on its own. */
  midSeries?: boolean | undefined;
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
    if (room.status !== "done" || room.midSeries || !room.players.includes(userId)) continue;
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
