/**
 * Mock draft sessions — pure rules (tested in tests/mock-session.test.ts).
 *
 * A session holds everything a mock needs, board snapshot included, so it can be
 * saved on the device (mock-store.ts) and picked up exactly where it was left —
 * swiping out of the app never loses a mock. The screen (components/draft/mock-room.tsx)
 * reuses the real draft room's pieces; this file only decides who picks whom.
 */
import type { DraftBoardPlayer } from "./draft-board.server";
import type { DraftPickRow } from "./engine.server";
import type { RecapTeam } from "./draft-recap.server";
import type { SlotDef } from "./league-settings";
import {
  aiDynastyPick,
  assignStrategies,
  draftablePositions,
  gradeDraft,
  roundOf,
  positionsOf,
  snakeSlot,
  type DynastyMockPlayer,
  type Eligibility,
  type MockAges,
  type MockStrategy,
} from "./dynasty-mock";

export type MockSpeed = "instant" | "fast" | "normal";
export const MOCK_SPEED_MS: Record<MockSpeed, number> = { instant: 0, fast: 300, normal: 1000 };

export interface MockTeam {
  id: string;
  name: string;
  logoUrl: string | null;
  strategy: MockStrategy;
  personality: number;
}

export interface MockPickRec {
  overall: number;
  slot: number;
  playerId: string;
  auto: boolean;
}

export interface MockSession {
  v: 1;
  id: string;
  mode: "dynasty" | "redraft";
  title: string;
  leagueId: string | null;
  createdAt: string;
  updatedAt: string;
  teamCount: number;
  rounds: number;
  slots: SlotDef[];
  mySlot: number;
  /** 0 = no clock. */
  secondsPerPick: number;
  speed: MockSpeed;
  superflex: boolean;
  sameAsDraftRoom: boolean;
  teams: MockTeam[];
  board: DraftBoardPlayer[];
  picks: MockPickRec[];
  queue: string[];
  /** Auto-draft my picks too. */
  auto: boolean;
  /** When my current clock started (null when it isn't my pick). */
  clockStartedAt: string | null;
  /** Daily-sport mocks (nba / nhl / mlb): the sport, its slot → positions map and age bands. Football leaves these out. */
  sport?: string;
  eligibility?: Eligibility;
  ages?: MockAges;
}

export interface NewMockInput {
  id: string;
  mode: "dynasty" | "redraft";
  title: string;
  leagueId: string | null;
  teamCount: number;
  rounds: number;
  slots: SlotDef[];
  mySlot: number;
  secondsPerPick: number;
  speed: MockSpeed;
  superflex: boolean;
  sameAsDraftRoom: boolean;
  board: DraftBoardPlayer[];
  /** League teams in draft order (names/logos/ids), when mocking a real league. */
  leagueTeams?: { id: string; name: string; logoUrl: string | null }[];
  now: string;
  rng?: () => number;
  sport?: string;
  eligibility?: Eligibility;
  ages?: MockAges;
}

export function newMockSession(input: NewMockInput): MockSession {
  const rng = input.rng ?? Math.random;
  const styles: MockStrategy[] = input.mode === "dynasty" ? assignStrategies(input.teamCount, rng) : Array.from({ length: input.teamCount }, () => "balanced" as const);
  const teams: MockTeam[] = Array.from({ length: input.teamCount }, (_, i) => {
    const real = input.leagueTeams?.[i];
    const mine = i + 1 === input.mySlot;
    return {
      id: real?.id ?? `mock-team-${i + 1}`,
      name: mine ? (real ? `${real.name} (You)` : "You") : real?.name ?? `Team ${i + 1}`,
      logoUrl: real?.logoUrl ?? null,
      strategy: styles[i]!,
      personality: 0.85 + rng() * 0.45,
    };
  });
  // Keep the snapshot small enough for device storage: everything the draft can reach plus a cushion.
  const allowed = draftablePositions(input.slots, input.eligibility);
  // Recent-form arrays are dropped: they're the bulkiest field and the cards work without them.
  const board = input.board.filter((p) => positionsOf(p).some((pos) => allowed.has(pos))).slice(0, input.teamCount * input.rounds + 160).map((p) => ({ ...p, form: [] }));
  const first = snakeSlot(1, input.teamCount) === input.mySlot;
  return {
    v: 1,
    id: input.id,
    mode: input.mode,
    title: input.title,
    leagueId: input.leagueId,
    createdAt: input.now,
    updatedAt: input.now,
    teamCount: input.teamCount,
    rounds: input.rounds,
    slots: input.slots,
    mySlot: input.mySlot,
    secondsPerPick: input.secondsPerPick,
    speed: input.speed,
    superflex: input.superflex,
    sameAsDraftRoom: input.sameAsDraftRoom,
    teams,
    board,
    picks: [],
    queue: [],
    auto: false,
    clockStartedAt: first ? input.now : null,
    ...(input.sport ? { sport: input.sport } : {}),
    ...(input.eligibility ? { eligibility: input.eligibility } : {}),
    ...(input.ages ? { ages: input.ages } : {}),
  };
}

export function totalPicks(s: MockSession) {
  return s.teamCount * s.rounds;
}

export function takenIds(s: MockSession) {
  return new Set(s.picks.map((p) => p.playerId));
}

export function availableBoard(s: MockSession) {
  const taken = takenIds(s);
  return s.board.filter((p) => !taken.has(p.id));
}

export function isComplete(s: MockSession) {
  return s.picks.length >= totalPicks(s) || availableBoard(s).length === 0;
}

export function onClock(s: MockSession) {
  const overall = s.picks.length + 1;
  const done = isComplete(s);
  return { overall, slot: done ? 0 : snakeSlot(overall, s.teamCount), round: roundOf(Math.min(overall, totalPicks(s)), s.teamCount), done };
}

export function isMyTurn(s: MockSession) {
  const c = onClock(s);
  return !c.done && c.slot === s.mySlot;
}

/** When my clock runs out (ms since epoch), or null without a clock. */
export function clockDeadline(s: MockSession) {
  if (!s.secondsPerPick || !s.clockStartedAt || !isMyTurn(s)) return null;
  return Date.parse(s.clockStartedAt) + s.secondsPerPick * 1000;
}

function asMockPlayer(p: DraftBoardPlayer, mode: MockSession["mode"]): DynastyMockPlayer {
  return {
    id: p.id,
    name: p.name,
    position: p.position,
    team: p.nflTeam || null,
    age: p.age ?? null,
    headshot: p.headshot,
    rank: p.rank,
    score: mode === "dynasty" ? Number(p.dynastyValue ?? 0) || Math.max(0, 100 - p.rank * 0.2) : p.vor,
  };
}

export function rosterOf(s: MockSession, slot: number) {
  const byId = new Map(s.board.map((p) => [p.id, p]));
  return s.picks.filter((p) => p.slot === slot).map((p) => byId.get(p.playerId)).filter((p): p is DraftBoardPlayer => !!p);
}

/**
 * Who the team on the clock takes. My team (auto-draft or an expired clock)
 * takes the top of my queue first, then drafts like a by-the-board manager.
 */
export function chooseFor(s: MockSession, rng: () => number = Math.random): DraftBoardPlayer | null {
  const c = onClock(s);
  if (c.done) return null;
  const left = availableBoard(s);
  const mine = c.slot === s.mySlot;
  if (mine) {
    const leftIds = new Set(left.map((p) => p.id));
    const queued = s.queue.find((id) => leftIds.has(id));
    if (queued) return left.find((p) => p.id === queued) ?? null;
  }
  const team = s.teams[c.slot - 1]!;
  const roster = rosterOf(s, c.slot).map((p) => asMockPlayer(p, s.mode));
  const pick = aiDynastyPick(left.map((p) => asMockPlayer(p, s.mode)), roster, {
    round: c.round,
    rounds: s.rounds,
    slots: s.slots,
    strategy: mine ? "balanced" : team.strategy,
    personality: mine ? 0.8 : team.personality,
    picksLeft: s.rounds - roster.length,
    rng,
    ...(s.eligibility ? { eligibility: s.eligibility } : {}),
    ...(s.ages ? { ages: s.ages } : {}),
  });
  return pick ? left.find((p) => p.id === pick.id) ?? null : null;
}

/** Record a pick for whoever is on the clock. Starts my clock when it's my turn next. */
export function makePick(s: MockSession, playerId: string, auto: boolean, now: string): MockSession {
  const c = onClock(s);
  if (c.done || takenIds(s).has(playerId) || !s.board.some((p) => p.id === playerId)) return s;
  const picks = [...s.picks, { overall: c.overall, slot: c.slot, playerId, auto }];
  const next: MockSession = { ...s, picks, queue: s.queue.filter((id) => id !== playerId), updatedAt: now };
  return { ...next, clockStartedAt: isMyTurn(next) ? now : null };
}

/** Run AI picks until it's my turn (or the end). With auto on, my picks run too. */
export function runUntilMine(s: MockSession, now: string, rng: () => number = Math.random, max = 1000): MockSession {
  let cur = s;
  for (let i = 0; i < max; i++) {
    const c = onClock(cur);
    if (c.done || (c.slot === cur.mySlot && !cur.auto)) break;
    const p = chooseFor(cur, rng);
    if (!p) break;
    cur = makePick(cur, p.id, true, now);
  }
  return cur;
}

/** Restart my clock (on opening the mock or coming back to the app) so nobody gets auto-picked while away. */
export function resumeClock(s: MockSession, now: string): MockSession {
  return isMyTurn(s) ? { ...s, clockStartedAt: now } : { ...s, clockStartedAt: null };
}

export function toggleQueue(s: MockSession, playerId: string, now: string): MockSession {
  const queue = s.queue.includes(playerId) ? s.queue.filter((id) => id !== playerId) : [...s.queue, playerId];
  return { ...s, queue, updatedAt: now };
}

/** Picks in the real draft room's row shape, for the Board grid and Team tab. */
export function pickRows(s: MockSession): DraftPickRow[] {
  const byId = new Map(s.board.map((p) => [p.id, p]));
  return s.picks.map((p) => {
    const pl = byId.get(p.playerId);
    return {
      id: `${s.id}-${p.overall}`,
      round: roundOf(p.overall, s.teamCount),
      pickInRound: ((p.overall - 1) % s.teamCount) + 1,
      overall: p.overall,
      teamId: s.teams[p.slot - 1]!.id,
      playerId: p.playerId,
      playerName: pl?.name ?? null,
      position: pl?.position ?? null,
      nflTeam: pl?.nflTeam ?? null,
      headshot: pl?.headshot ?? null,
      isAutopick: p.auto && p.slot === s.mySlot,
      pickedAt: null,
    };
  });
}

const FLEX: Record<string, string[]> = {
  FLEX: ["RB", "WR", "TE"], WRRB: ["RB", "WR"], RBWR: ["RB", "WR"], WRTE: ["WR", "TE"],
  SUPERFLEX: ["QB", "RB", "WR", "TE"], OP: ["QB", "RB", "WR", "TE"],
};
const SHORT: Record<string, string> = { SUPERFLEX: "SF", OP: "SF", DEF: "D/ST", WRRB: "W/R", RBWR: "W/R", WRTE: "W/T" };

/** Starting lineup in the Team tab's shape. */
export function lineupSlots(slots: SlotDef[], elig?: Eligibility) {
  const out: { label: string; accepts: string[] }[] = [];
  for (const s of slots) {
    if (["BN", "IR", "IL", "TAXI"].includes(s.slot)) continue;
    for (let i = 0; i < s.count; i++) out.push({ label: elig ? s.slot : SHORT[s.slot] ?? s.slot, accepts: elig ? elig[s.slot] ?? [s.slot] : FLEX[s.slot] ?? [s.slot] });
  }
  return out;
}

/**
 * Live grades in the draft recap's shape so the real Team tab can show them:
 * letter from gradeDraft (relative to the room), per-pick value vs board rank.
 */
export function mockGrades(s: MockSession): RecapTeam[] {
  const rosters = s.teams.map((_, i) => ({ slot: i + 1, picks: rosterOf(s, i + 1).map((p) => asMockPlayer(p, s.mode)) }));
  const grades = gradeDraft(rosters, s.slots, s.eligibility);
  const byId = new Map(s.board.map((p) => [p.id, p]));
  return s.teams.map((t, i) => {
    const g = grades.find((x) => x.slot === i + 1)!;
    const picks = s.picks.filter((p) => p.slot === i + 1).map((p) => {
      const pl = byId.get(p.playerId)!;
      return {
        round: roundOf(p.overall, s.teamCount),
        pickInRound: ((p.overall - 1) % s.teamCount) + 1,
        overall: p.overall,
        playerId: p.playerId,
        name: pl?.name ?? "",
        position: pl?.position ?? "",
        nflTeam: pl?.nflTeam ?? null,
        headshot: pl?.headshot ?? null,
        isAutopick: p.auto,
        ros: 0,
        vor: pl?.vor ?? 0,
        role: "starter" as const,
        steal: pl ? p.overall - pl.rank : 0,
      };
    });
    const sorted = [...picks].sort((a, b) => b.steal - a.steal);
    const placeText = g.place === 1 ? "Best roster in the room" : `${g.place} of ${s.teamCount}`;
    return {
      teamId: t.id,
      name: t.name,
      isMine: i + 1 === s.mySlot,
      score: g.starterValue,
      grade: picks.length ? g.grade : "—",
      projectedStarterPoints: g.starterValue,
      picks,
      bestPick: sorted[0] && sorted[0].steal > 0 ? sorted[0] : null,
      reach: sorted.length && sorted[sorted.length - 1]!.steal < 0 ? sorted[sorted.length - 1]! : null,
      summary: picks.length ? `${placeText} · starters ${g.starterValue}${g.starterAge ? ` · avg age ${g.starterAge}` : ""}${i + 1 === s.mySlot ? "" : ` · drafts ${t.strategy === "win_now" ? "to win now" : t.strategy === "youth" ? "young" : "by the board"}`}` : "",
    } as unknown as RecapTeam;
  });
}

/** One-line progress for resume lists. */
export function progressLabel(s: MockSession) {
  if (isComplete(s)) return "Finished";
  const c = onClock(s);
  return `Round ${c.round} of ${s.rounds} · pick ${c.overall} of ${totalPicks(s)}`;
}
