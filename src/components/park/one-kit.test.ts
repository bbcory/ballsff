import { describe, expect, it } from "vitest";
import { oneMan } from "@/lib/park/game/one";
import { heatOf } from "./courts/heat-light";
import { oneKit } from "./one-kit";

describe("one on one: the board says who it is", () => {
  const men = Array.from({ length: 24 }, (_, i) => oneMan(i + 1));
  it("every man has his own name on it, short enough", () => {
    for (const m of men) {
      const k = oneKit(m, true);
      expect(k.ab).toBe(m.player.n.toUpperCase());
      expect(k.ab.length).toBeLessThanOrEqual(8);
    }
    expect(oneKit(men[0]!, true).ab).toBe("POPS");
    expect(new Set(men.map((m) => oneKit(m, true).ab)).size).toBe(men.length);
  });
  it("the old look keeps the team's letters", () => {
    expect(oneKit(men[0]!, false)).toEqual({ c: men[0]!.team.c, c2: men[0]!.team.c2, ab: "SUN", city: "Sunday Shift", name: "Pops" });
  });
});

describe("somebody is on fire", () => {
  it("the lamps hardly turn in the new look, and as before in the old", () => {
    expect(heatOf(true).key).toBeLessThanOrEqual(0.15);
    expect(heatOf(true).back).toBeLessThanOrEqual(0.2);
    expect(heatOf(false)).toEqual({ key: 0.5, back: 0.8, edge: 0 });
  });
});
