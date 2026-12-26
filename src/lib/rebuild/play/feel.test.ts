import { describe, expect, it } from "vitest";
import { makeRng } from "../../games/rng";
import { L, one, play } from "../../../../scripts/air/feel";
import { ahead } from "../../../../scripts/air/ahead";
import { answers } from "../../../../scripts/air/run-feel";
import { AirPractice, practiceLos } from "./air-practice";
import { PAD, pushed, type Feel } from "./feel";

describe("how he runs, one of three", () => {
  it("does what the thumb says within the time each is meant to take", () => {
    for (const [f, go, round, drift] of [["B", 0.13, 0.25, 0.6], ["C", 0.07, 0.12, 0.25]] as const) {
      expect(answers(f, [0, 0], [0, 1]).done, f).toBeLessThanOrEqual(go);
      expect(answers(f, [0, 1], [0, 0]).done, f).toBeLessThanOrEqual(go);
      const back = answers(f, [0, 1], [0, -1]), side = answers(f, [0, 1], [1, 0]);
      expect(back.done, f).toBeLessThanOrEqual(round);
      expect(back.faced, f).toBeLessThanOrEqual(round);
      expect(back.drift, f).toBeLessThan(drift);
      // (A square cut: what he had the old way is gone, not blended away.)
      expect(side.drift, f).toBeLessThan(drift / 2);
      expect(side.first, f).toBeLessThanOrEqual(1 / 60 + 1e-9);
    }
  });
  it("A is as it was: no word of a feel in the world", () => {
    const was = one("covered", "deep", 3, 0.3), set = one("covered", "deep", 3, 0.3, 0.35, 0.5, (s) => void (s.feel = "A"));
    expect("feel" in set.free).toBe(false);
    expect([set.me.x, set.me.y, set.t, set.end?.kind]).toEqual([was.me.x, was.me.y, was.t, was.end?.kind]);
  });
  it("the thumb still counts with the ball about to come down on him; in A it doesn't unless it points away", () => {
    const went = (f: Feel) => {
      const s = new AirPractice({ off: L[0]!, def: L[1]!, play, los: practiceLos(), rng: makeRng(5) }, "alone", "chest", 1, 0.5), m = s.me;
      let at: number | null = null, far = 0;
      s.feel = f;
      s.snap();
      for (let i = 0; i < 400 && !s.end; i++) {
        const b = s.free.ball;
        if (b && s.flying && b.aim.t - s.free.t < 0.22) (at ??= m.x), s.run(0.7, 0.7);
        else s.run(0, 1);
        s.step();
        if (at !== null) far = Math.max(far, m.x - at);
      }
      return far;
    };
    expect(went("C")).toBeGreaterThan(went("A") + 0.4);
  });
  it("needs less than half a stick for all of it, and a turn right round is a short way for the thumb", () => {
    for (const f of ["B", "C"] as const) {
      expect(pushed(f, 0.42 * 52)).toBe(1);
      expect(pushed(f, 3)).toBe(0);
      expect(pushed(f, 12)).toBeLessThan(0.6);
      expect(PAD[f].rim + PAD[f].full).toBeLessThan(0.6 * (PAD.A.rim + PAD.A.full));
    }
    expect(pushed("A", 41.6)).toBe(1);
    expect(pushed("A", 20.8)).toBeCloseTo(0.5);
    expect(pushed("A", 4)).toBe(0);
  });
  it("on two phones: one man run ahead from his own thumb is where the game has him, as long as nobody touches him", () => {
    for (const f of ["B", "C"] as const) {
      const { feet } = ahead(f, 15);
      expect(feet.length, f).toBeGreaterThan(300);
      expect(Math.max(...feet), f).toBeLessThan(1e-9);
    }
  });
});
