import { describe, expect, it } from "vitest";
import { revealReady, revealSteps, stepHold } from "@/lib/season-reveal";

const teamOf = (id: string) => ({ teamId: id, name: id, logo: null, record: "1-2", value: "1" });

describe("season reveal", () => {
  const ok = { nowWeek: 15, regular: 14, lastPlayoffWeek: 17, seeded: true, dynasty: true, raceDecided: true, raceBuilding: false };
  it("waits for the regular season to be final, the bracket seeded and the race built", () => {
    expect(revealReady(ok)).toBe(true);
    expect(revealReady({ ...ok, nowWeek: 14 })).toBe(false);
    expect(revealReady({ ...ok, seeded: false })).toBe(false);
    expect(revealReady({ ...ok, raceBuilding: true })).toBe(false);
    expect(revealReady({ ...ok, raceDecided: false })).toBe(false);
    expect(revealReady({ ...ok, dynasty: false, raceDecided: false })).toBe(true);
    expect(revealReady({ ...ok, nowWeek: 18 })).toBe(false);
  });
  it("counts the race down to the 1.01, then seeds the field with the last spot last", () => {
    const steps = revealSteps({
      race: { basis: "", rows: [1, 2, 3, 4].map((p) => ({ ...teamOf(`r${p}`), pick: p })), margin: "0.3", draftSeason: 2027 },
      field: [1, 2, 3, 4, 5, 6].map((s) => ({ ...teamOf(`s${s}`), seed: s })),
      firstOut: teamOf("out"),
    });
    expect(steps.map((s) => s.kind + ("index" in s ? s.index : ""))).toEqual([
      "intro", "race-title", "pick3", "pick2", "pick-drum", "pick-one",
      "field-title", "seed0", "seed1", "seed2", "seed3", "seed4", "last-drum", "last-seed", "summary",
    ]);
  });
  it("skips the race for leagues without one, and builds the waits up toward the last seed", () => {
    const steps = revealSteps({ race: null, field: [1, 2].map((s) => ({ ...teamOf(`s${s}`), seed: s })), firstOut: null });
    expect(steps.map((s) => s.kind)).toEqual(["intro", "field-title", "seed", "last-seed", "summary"]);
    const withMine = revealSteps({ race: null, field: [], firstOut: null, mine: { kind: "out", team: teamOf("me"), note: "" } as never });
    expect(withMine.map((s) => s.kind)).toEqual(["intro", "mine", "summary"]);
    expect(stepHold({ kind: "seed", index: 4 }, 6)).toBeGreaterThan(stepHold({ kind: "seed", index: 0 }, 6));
  });
});
