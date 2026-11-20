import { describe, expect, it } from "vitest";
import { ROUND_LIMIT_MS, RACE_LIMIT_MS, gamesRecord, raceLimitMs, raceResult, seriesAfter } from "./rooms";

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

describe("best-of-three series", () => {
  it("first to two round wins takes it", () => {
    const a = seriesAfter(null, 0);
    expect(a).toEqual({ wins: [1, 0], played: 1, final: false, winner: null });
    const b = seriesAfter(a, 1);
    expect(b.final).toBe(false);
    expect(seriesAfter(b, 1)).toEqual({ wins: [1, 2], played: 3, final: true, winner: 1 });
    expect(seriesAfter(a, 0)).toEqual({ wins: [2, 0], played: 2, final: true, winner: 0 });
  });
  it("tied rounds are replayed, up to five rounds", () => {
    let s = seriesAfter(null, null);
    expect(s).toEqual({ wins: [0, 0], played: 1, final: false, winner: null });
    for (let i = 0; i < 3; i++) s = seriesAfter(s, null);
    expect(s.final).toBe(false);
    s = seriesAfter(s, 0);
    expect(s).toEqual({ wins: [1, 0], played: 5, final: true, winner: 0 });
    let t = seriesAfter(null, null);
    for (let i = 0; i < 4; i++) t = seriesAfter(t, null);
    expect(t).toEqual({ wins: [0, 0], played: 5, final: true, winner: null });
  });
  it("series rounds use the short clock; everything else the long window", () => {
    expect(raceLimitMs({ game: "mystery", bestOf: 3 })).toBe(ROUND_LIMIT_MS.mystery);
    expect(raceLimitMs({ game: "grid", bestOf: 3 })).toBe(180_000);
    expect(raceLimitMs({ game: "mystery" })).toBe(RACE_LIMIT_MS);
    expect(raceLimitMs(null)).toBe(RACE_LIMIT_MS);
  });
  it("rounds inside a series don't count in the record until the series ends", () => {
    const r = gamesRecord("me", [
      { players: ["me", "x"], status: "done", winner: "me", kind: "race" },
      { players: ["me", "x"], status: "done", winner: "x", kind: "race", midSeries: true },
      { players: ["me", "x"], status: "done", winner: "me", kind: "race", midSeries: true },
    ]);
    expect(r.wins).toBe(1);
    expect(r.losses).toBe(0);
  });
});
