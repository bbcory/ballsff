import { describe, expect, it } from "vitest";
import { assignValues, DEFAULT_LAB_SCORING, letter, stashes, usuallyAvailable, type LabPlayer } from "../src/lib/lab";
import { handcuffBoard } from "../src/lib/lab-boards";
import { availability, depthChart } from "../src/lib/player-context";

const P = (id: string, pos: string, perWeek: number, extra: Partial<LabPlayer> = {}): LabPlayer => ({
  id, name: id, pos, team: "MIA", headshot: null, injury: "", sleeperId: null, espnId: null, week: perWeek, next: perWeek, trend: 0, ppg: perWeek, games: 5,
  floor: 0, ceiling: 0, boom: 0, perWeek, ros: 0, vor: 0, value: 1, opp: "NYJ", kickoff: null, matchup: null, playoff: [], playoffTotal: 0, schedule: 50, ...extra,
});
const U = (car: number, w = 1) => ({ w, tgtShare: 0.05, carShare: car, car: Math.round(car * 25), tgt: 1, ppr: 10 });

describe("player context", () => {
  it("IR is long-term, Out is short-term", () => {
    expect(availability("IR")).toBe("long");
    expect(availability("Out")).toBe("out");
  });
  it("an IR lead back is never shown as a starter in handcuffs", () => {
    const players = [P("achane", "RB", 18, { injury: "IR" }), P("next", "RB", 10), P("third", "RB", 5)];
    const usage = { achane: [U(0.7)], next: [U(0.3)], third: [U(0.1)] };
    const board = handcuffBoard(players, { usage } as never);
    expect(board[0]!.starter.id).toBe("next");
    expect(board.some((h) => h.backup.id === "achane")).toBe(false);
  });
  it("the lead back is decided by usage share, and his backup is a fill-in while he's out", () => {
    const players = [P("love", "RB", 11, { injury: "Out", week: 0, ppg: 12 }), P("allgeier", "RB", 12, { ppg: 7 })];
    const roles = depthChart(players, { love: [U(0.62)], allgeier: [U(0.3)] });
    expect(roles.get("love")!.order).toBe(1);
    expect(roles.get("allgeier")!.fillIn).toBe(true);
  });
  it("stashes leave out IR players", () => {
    expect(stashes([P("a", "RB", 15, { injury: "IR" }), P("b", "RB", 12, { injury: "Out" })]).map((p) => p.id)).toEqual(["b"]);
  });
  it("a backup QB is not a waiver pick in a one-QB league", () => {
    const qbs = Array.from({ length: 20 }, (_, i) => P(`q${i}`, "QB", 25 - i));
    const out = usuallyAvailable(qbs, Object.fromEntries(qbs.map((p) => [p.id, 10])), { ...DEFAULT_LAB_SCORING, teams: 10 });
    expect(out.every((x) => Number(x.player.id.slice(1)) < 13)).toBe(true);
  });
});

describe("values", () => {
  it("an elite WR1 grades in the A range and a top QB isn't the top value in one-QB", () => {
    const list = [
      ...Array.from({ length: 40 }, (_, i) => P(`w${i}`, "WR", 22 - i * 0.3)),
      ...Array.from({ length: 30 }, (_, i) => P(`r${i}`, "RB", 23 - i * 0.4)),
      ...Array.from({ length: 20 }, (_, i) => P(`q${i}`, "QB", 26 - i * 0.5)),
    ];
    assignValues(list, { ...DEFAULT_LAB_SCORING, teams: 10 });
    expect(letter(list.find((p) => p.id === "w0")!.value).startsWith("A")).toBe(true);
    const sorted = [...list].sort((a, b) => b.vor - a.vor);
    expect(sorted.findIndex((p) => p.id === "q0")).toBeGreaterThan(3);
  });
});
