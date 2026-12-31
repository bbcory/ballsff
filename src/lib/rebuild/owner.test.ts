import { describe, expect, it } from "vitest";
import { goalMet } from "./owner";
import type { RebuildSave } from "./season";

/** Only what goalMet reads: nothing filed yet, the season's games played. */
const ended = (games: { po: number; h: number; a: number; hs: number; as: number }[]) => ({ season: 2026, week: 23, champion: 1, team: 0, history: [], teams: [], schedule: games }) as unknown as RebuildSave;

describe("the owner's goal on the season-end screen", () => {
  it("counts the playoffs before the season is filed", () => {
    const lostTheSuperBowl = ended([
      { po: 2, h: 0, a: 2, hs: 24, as: 10 },
      { po: 3, h: 0, a: 3, hs: 26, as: 18 },
      { po: 4, h: 1, a: 0, hs: 34, as: 24 },
    ]);
    expect(goalMet(lostTheSuperBowl, "conf")).toBe(true);
    expect(goalMet(lostTheSuperBowl, "po")).toBe(true);
    expect(goalMet(lostTheSuperBowl, "sb")).toBe(false);
  });
  it("still says missed for a team that went out first", () => {
    expect(goalMet(ended([{ po: 1, h: 0, a: 2, hs: 3, as: 10 }]), "po")).toBe(true);
    expect(goalMet(ended([{ po: 1, h: 0, a: 2, hs: 3, as: 10 }]), "conf")).toBe(false);
    expect(goalMet(ended([]), "po")).toBe(false);
  });
});
