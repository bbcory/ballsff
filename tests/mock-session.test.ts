import { describe, expect, it } from "vitest";
import { seededRng } from "../src/lib/dynasty-mock";
import type { DraftBoardPlayer } from "../src/lib/draft-board.server";
import {
  availableBoard, chooseFor, clockDeadline, isComplete, isMyTurn, lineupSlots, makePick, mockGrades, newMockSession,
  onClock, pickRows, resumeClock, runUntilMine, toggleQueue,
} from "../src/lib/mock-session";

const SLOTS = [
  { slot: "QB", count: 1 }, { slot: "RB", count: 2 }, { slot: "WR", count: 2 }, { slot: "TE", count: 1 },
  { slot: "FLEX", count: 2 }, { slot: "SUPERFLEX", count: 1 }, { slot: "BN", count: 10 }, { slot: "IR", count: 2 },
];
const POS = ["QB", "RB", "WR", "WR", "TE", "RB", "WR", "QB"];
const board: DraftBoardPlayer[] = Array.from({ length: 400 }, (_, i) => ({
  id: `p${i}`, name: `Player ${i}`, position: POS[i % POS.length]!, nflTeam: "CIN", injury: "", headshot: null, rank: i + 1,
  adp: null, proj: 20 - i * 0.04, vor: Math.max(0, 200 - i), tier: 1, tierLabel: "Elite", bye: null, form: [], rookieLabel: null,
  age: 22 + (i % 9), dynastyValue: 100 - i * 0.2, basis: "dynasty",
}));
const T0 = "2026-11-14T10:00:00.000Z";
const make = (mySlot = 5, extra: Partial<Parameters<typeof newMockSession>[0]> = {}) =>
  newMockSession({ id: "m1", mode: "dynasty", title: "Test", leagueId: null, teamCount: 12, rounds: 19, slots: SLOTS, mySlot, secondsPerPick: 60, speed: "fast", superflex: true, sameAsDraftRoom: false, board, now: T0, rng: seededRng(4), ...extra });

describe("mock sessions", () => {
  it("AI runs to my pick, then waits for me with my clock started", () => {
    let s = runUntilMine(make(5), T0, seededRng(1));
    expect(s.picks).toHaveLength(4);
    expect(isMyTurn(s)).toBe(true);
    expect(s.clockStartedAt).toBe(T0);
    expect(clockDeadline(s)).toBe(Date.parse(T0) + 60_000);
    const mine = availableBoard(s)[0]!;
    s = makePick(s, mine.id, false, T0);
    expect(s.picks[4]).toMatchObject({ overall: 5, slot: 5, playerId: mine.id, auto: false });
    expect(s.clockStartedAt).toBeNull();
  });

  it("an expired clock or auto-draft takes the top of my queue first", () => {
    let s = runUntilMine(make(5), T0, seededRng(2));
    const deep = availableBoard(s)[120]!;
    s = toggleQueue(s, deep.id, T0);
    expect(chooseFor(s)?.id).toBe(deep.id);
  });

  it("a whole draft fills every roster with snake order and real-room pick rows", () => {
    const s = runUntilMine({ ...make(5), auto: true }, T0, seededRng(3));
    expect(isComplete(s)).toBe(true);
    expect(s.picks).toHaveLength(228);
    const rows = pickRows(s);
    expect(rows[12]).toMatchObject({ round: 2, pickInRound: 1, teamId: "mock-team-12" });
    for (let slot = 1; slot <= 12; slot++) expect(s.picks.filter((p) => p.slot === slot)).toHaveLength(19);
    expect(new Set(s.picks.map((p) => p.playerId)).size).toBe(228);
    const grades = mockGrades(s);
    expect(grades).toHaveLength(12);
    expect(grades.every((g) => g.grade !== "—")).toBe(true);
  });

  it("survives a save and reload as plain JSON", () => {
    const s = runUntilMine(make(1), T0, seededRng(5));
    const back = JSON.parse(JSON.stringify(s));
    expect(onClock(back)).toEqual(onClock(s));
    expect(availableBoard(back).length).toBe(availableBoard(s).length);
  });

  it("coming back restarts my clock instead of auto-picking", () => {
    const s = runUntilMine(make(5), T0, seededRng(6));
    const later = "2026-11-14T11:00:00.000Z";
    expect(resumeClock(s, later).clockStartedAt).toBe(later);
  });

  it("ignores a pick of a taken player", () => {
    let s = make(1);
    s = makePick(s, "p0", false, T0);
    expect(makePick(s, "p0", false, T0)).toBe(s);
  });

  it("league team names and lineup labels", () => {
    const s = make(2, { leagueTeams: Array.from({ length: 12 }, (_, i) => ({ id: `t${i}`, name: `Team ${String.fromCharCode(65 + i)}`, logoUrl: null })) });
    expect(s.teams[1]!.name).toBe("Team B (You)");
    expect(lineupSlots(SLOTS).map((l) => l.label)).toEqual(["QB", "RB", "RB", "WR", "WR", "TE", "FLEX", "FLEX", "SF"]);
  });
});
