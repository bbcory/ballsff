import { describe, expect, it } from "vitest";
import { parseTennisMatches } from "@/lib/event-sports.server";
import { isScopedCompetition, normalizeCompetition } from "@/lib/college-divisions";

describe("event sports", () => {
  it("parses tennis set scores, tiebreaks and the winner", () => {
    const ev = { groupings: [{ grouping: { displayName: "Men's Singles" }, competitions: [{
      id: "1", date: "2026-10-17T10:30Z", status: { type: { state: "post", shortDetail: "Final" } }, venue: { court: "Court 1" },
      notes: [{ text: "Cina bt Schwaerzler 6-3 7-6 (7-4)" }],
      competitors: [
        { order: 2, winner: true, athlete: { displayName: "Federico Cina" }, linescores: [{ value: 6, winner: true }, { value: 7, tiebreak: 7, winner: true }] },
        { order: 1, winner: false, athlete: { displayName: "Joel Schwaerzler" }, linescores: [{ value: 3 }, { value: 6, tiebreak: 4 }] },
      ],
    }] }] };
    const [m] = parseTennisMatches(ev);
    expect(m!.sides[0].name).toBe("Joel Schwaerzler");
    expect(m!.sides[1].winner).toBe(true);
    expect(m!.sides[1].sets[1]).toEqual({ games: 7, tiebreak: 7, won: true });
    expect(m!.court).toBe("Court 1");
  });
  it("keeps NASCAR series, golf and tennis tours as scoped competitions", () => {
    expect(normalizeCompetition("nascar", "xfinity")).toBe("xfinity");
    expect(normalizeCompetition("nascar", "bogus")).toBe("");
    expect(normalizeCompetition("golf", "lpga")).toBe("lpga");
    expect(isScopedCompetition("wta")).toBe(true);
  });
});
