import { expect, it } from "vitest";
import type { Ent, PlaySim } from "@/lib/rebuild/play/sim";
import { DEUCE, deuceThrows, EYE, HANDS } from "./deuce";

/** When the ball leaves, for a man this open (0 to 1) at every moment; "away": it goes away. */
function at(arm: "calm" | "loud" | "young", eye: boolean, open: (t: number) => number): number | "away" {
  let out: number | "away" | null = null;
  const me = { id: "me", y: 10 } as Ent, sim = { phase: "live", o: { play: { kind: "pass", cat: "mid" } }, open: {} as Record<string, number>, callAt: -9, t: 0, pressure: 0, oo: null, throwTo: () => ((out = sim.t), true), throwAway: () => (out = "away") };
  for (; out === null && sim.t < 9; sim.t += 1 / 60) (sim.open["me"] = open(sim.t)), deuceThrows(sim as unknown as PlaySim, me, arm, eye);
  return out!;
}
it("set and open, it comes at once; nobody but the two who gave up too soon has changed", () => {
  for (const arm of ["calm", "loud", "young"] as const) expect(at(arm, true, () => 1)).toBeCloseTo(HANDS[arm].set[1], 1);
  expect(at("calm", true, () => 0)).toBe(at("calm", false, () => 0));
});
it("Siren looks a little longer, Junior looks once and then throws it all the same", () => {
  const late = HANDS.loud.set[1] + HANDS.loud.waits + 0.2, frees = (t: number) => (t > late ? DEUCE.open + 0.1 : 0);
  expect(at("loud", false, frees)).toBe("away");
  expect(at("loud", true, frees)).toBeCloseTo(late, 1);
  expect(at("young", true, () => 0)).toBeCloseTo(HANDS.young.set[1] + EYE.young, 1);
  expect(at("young", false, () => 0)).toBeCloseTo(HANDS.young.set[1], 1);
});
