import { describe, expect, it } from "vitest";
import { assignAngles } from "./power-rankings-ai.server";

describe("power ranking angles", () => {
  it("gives every team an angle and uses no angle more than twice", () => {
    const teams = Array.from({ length: 10 }, () => ({ winPct: 0.5, facts: { streak: "W4", nextOpponent: "X" } as Record<string, unknown> }));
    assignAngles(teams);
    const kinds = teams.map((t) => String(t.facts["angle"]).split(":")[0]);
    expect(kinds.every(Boolean)).toBe(true);
    for (const k of new Set(kinds.filter((x) => x !== "star player"))) expect(kinds.filter((x) => x === k).length).toBeLessThanOrEqual(2);
  });
});
