import { describe, expect, it } from "vitest";
import { careerTeamCode, selectedSeasonTeam } from "../src/lib/player-season-identity";
describe("historical identity", () => {
  const teams = { "oklahoma-city-thunder": { id: "25", abbreviation: "OKC" }, "seattle-supersonics": { id: "25", abbreviation: "SEA" } };
  it("preserves Seattle and Oklahoma City seasons with shared franchise IDs", () => {
    expect(careerTeamCode(teams, { teamId: "25", teamSlug: "oklahoma-city-thunder" })).toBe("OKC");
    expect(careerTeamCode(teams, { teamId: "25", teamSlug: "seattle-supersonics" })).toBe("SEA");
    expect(careerTeamCode(teams, { teamId: "25" })).toBe("");
  });
  it("uses the selected season, not the retirement team", () => {
    expect(selectedSeasonTeam([{ season: "1996", team: "CHI" }, { season: "2003", team: "WSH" }], "1996")).toBe("CHI");
  });
  it("keeps traded-season teams and excludes totals", () => {
    expect(selectedSeasonTeam([{ season: "2020", team: "CLE" }, { season: "2020", team: "LAL" }, { season: "2020", team: "TOT" }], "2020")).toBe("CLE/LAL");
  });
  it("uses franchise IDs only when unambiguous", () => {
    expect(careerTeamCode({ bulls: { id: "4", abbreviation: "CHI" } }, { teamId: "4" })).toBe("CHI");
  });
});