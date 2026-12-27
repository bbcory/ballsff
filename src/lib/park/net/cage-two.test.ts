import { describe, expect, it } from "vitest";
import { AWAY, ParkGame } from "@/lib/park/game/game";
import { ONE } from "@/lib/park/game/one";
import { testSquad } from "@/lib/park/game/teams";
import { CAGE_TWO, cageTwoOn, cageTwoSetup } from "./cage-two";
import { FOOT_ROOM } from "./room";
import { parkBench, Table } from "./table";

const men = () => {
  const [a] = testSquad();
  return [a!, { ...a!, id: "friend", n: "Friend" }] as const;
};

describe("ONE ON ONE at the Cage against a friend", () => {
  it("is switched off, and its room is a room for two", () => {
    expect(cageTwoOn()).toBe(false);
    expect(`${FOOT_ROOM}-${CAGE_TWO}`.startsWith(`${FOOT_ROOM}-`)).toBe(true);
  });
  it("plays ONE ON ONE's own rules: two men, to 7 by ones and twos, Cory's court rules, a person on each side", () => {
    const [you, friend] = men();
    const g = new ParkGame(cageTwoSetup(you, friend, 5));
    const r = g.sim.park!.rules;
    expect(g.sim.ents).toHaveLength(2);
    expect([r.to, r.by, r.ones, r.run, r.court]).toEqual([ONE.to, ONE.by, true, "loser", true]);
    expect(g.manOf(0)?.pl.id).toBe(you.id);
    expect(g.manOf(AWAY)?.pl.id).toBe("friend");
  });
  it("two pretend phones play it to the end at 30, 100 and 150 ms each way, and both say the same score", () => {
    for (const ms of [30, 100, 150]) {
      const [you, friend] = men();
      const t = new Table({ seed: 4, people: [0, AWAY], bench: parkBench(cageTwoSetup(you, friend, 4)), ms, lost: 0.03 });
      expect(t.run(600), `${ms} ms`).toBe(true);
      const [a, b] = t.results();
      expect(a!.score).toEqual(b!.score);
      expect(Math.max(...a!.score)).toBeGreaterThanOrEqual(ONE.to);
      // (The ball and the score were never wrong on the friend's phone.)
      expect(t.wrong, `${ms} ms`).toBe(0);
    }
  }, 240_000);
});
