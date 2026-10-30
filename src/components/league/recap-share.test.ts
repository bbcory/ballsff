import { describe, expect, it } from "vitest";
import { recapHighlights } from "./recap-share";

const m = (awayName: string, awayScore: number, homeName: string, homeScore: number) => ({ awayName, homeName, awayScore, homeScore });

describe("recapHighlights", () => {
  it("bad beat is the highest losing score", () => {
    const h = recapHighlights([m("A", 140, "B", 135), m("C", 90, "D", 60)])!;
    expect(h.find((x) => x.label === "Bad beat")?.main).toBe("B");
  });
  it("matchup of the week is the closest decided game", () => {
    const h = recapHighlights([m("A", 140, "B", 135), m("C", 90, "D", 89)])!;
    expect(h[0]!.main).toBe("C over D");
  });
});
