import { describe, expect, it } from "vitest";
import { gamesRecord, raceResult } from "./rooms";

describe("race results", () => {
  it("higher score wins, then faster", () => {
    const r = raceResult([{ by: 0, score: 5, line: "", ms: 9000 }, { by: 1, score: 5, line: "", ms: 7000 }, { by: 2, score: 6, line: "", ms: 20000 }], 3);
    expect(r.standings).toEqual([2, 1, 0]);
    expect(r.winner).toBe(2);
  });
  it("someone who never finished ranks last; exact tie has no winner", () => {
    expect(raceResult([{ by: 1, score: 0, line: "", ms: 5 }], 2).winner).toBe(1);
    expect(raceResult([{ by: 0, score: 3, line: "", ms: 5 }, { by: 1, score: 3, line: "", ms: 5 }], 2).winner).toBeNull();
  });
});

describe("games record", () => {
  it("counts 1v1s, rooms, rivals and the current streak", () => {
    const me = "me";
    const rec = gamesRecord(me, [
      { players: [me, "a"], status: "done", winner: me, kind: "spin" },
      { players: [me, "a"], status: "done", winner: me, kind: "race" },
      { players: [me, "b"], status: "done", winner: "b", kind: "spin" },
      { players: [me, "a", "b"], status: "done", winner: "a", order: ["a", me, "b"], kind: "spin" },
      { players: [me, "b"], status: "active", winner: null, kind: "spin" },
    ], [{ rival: "a", result: "L" }]);
    expect([rec.wins, rec.losses, rec.ties]).toEqual([2, 2, 0]);
    expect(rec.rooms).toEqual({ played: 1, wins: 0, podiums: 1 });
    expect(rec.rivals[0]).toEqual({ id: "a", wins: 2, losses: 1, ties: 0 });
    expect(rec.streak).toEqual({ kind: "W", count: 2 });
  });
});
