import { describe, expect, it } from "vitest";
import type { FiledFact } from "../contract";
import { RIDE, rideFor } from "./ride";
import { keepSeen, rideNow, rideSeen, rideStanding } from "./ride-now";

const f = (k: string, at: number): FiledFact => ({ k, s: 1, at });
describe("career, what the ride knows", () => {
  it("reads the last game from the facts", () => {
    expect(rideNow("nba", "hs", [], true, []).last).toBeUndefined();
    expect(rideNow("nba", "hs", [f("game.loss", 1), f("game.big", 2), f("game.win", 2)], true, []).last).toEqual({ won: true, night: "big", started: true });
    expect(rideNow("nfl", "pro", [f("game.dud", 3), f("game.loss", 3)], false, []).last).toEqual({ won: false, night: "bad", started: false });
  });
  it("gives a message for every stage with games, and another once that one has been shown", () => {
    const m = new Map<string, string>(), s = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
    for (const stage of ["hs", "college", "pro"] as const) {
      const first = rideFor(rideNow("nba", stage, [], false, rideSeen("x", s)))!;
      keepSeen("x", first.id, s);
      expect(rideFor(rideNow("nba", stage, [], false, rideSeen("x", s)))!.id).not.toBe(first.id);
    }
  });
});

describe("how the sender stands", () => {
  it("near, cold, stopped talking, and nobody said", () => {
    expect(rideStanding("nfl", { friend: 60, rival: -40 })).toEqual({ friend: "close", rival: "cold" });
    expect(rideStanding("nba", { friend: 60 }, { tay: { silent: true } })).toEqual({ friend: "gone" });
    expect(rideStanding("nfl", { friend: 0 })).toEqual({});
  });
  it("the cold lines can now come", () => {
    for (const sport of ["nfl", "nba"] as const)
      for (const who of ["friend", "rival"] as const)
        expect(rideFor({ sport, stage: "pro", turn: 0, standing: { [who]: "cold" }, seen: RIDE.filter((m) => !(m.from === who && m.standing?.includes("cold"))).map((m) => m.id), last: { won: true, night: "middling", started: true } }), `${sport} ${who}`).toBeDefined();
  });
});
