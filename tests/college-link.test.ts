import { describe, expect, it } from "vitest";
import { allSeasons, collegeOf, playsCollegeIn } from "@/lib/college-link";
import { sameName } from "@/lib/name-search";

describe("a pro's college seasons", () => {
  it("maps each pro league to its college league", () => {
    expect(collegeOf("nfl")).toBe("ncaaf");
    expect(collegeOf("nba")).toBe("ncaam");
    expect(collegeOf("wnba")).toBe("ncaaw");
    expect(collegeOf("mlb")).toBe("ncaabsb");
    expect(collegeOf("nhl")).toBeNull();
    expect(collegeOf("ncaaf")).toBeNull();
    expect(playsCollegeIn("nfl", "ncaaf")).toBe(true);
    expect(playsCollegeIn("nba", "ncaaf")).toBe(false);
    expect(playsCollegeIn("ncaaf", "nfl")).toBe(false);
  });
  it("lists college years then pro years, one line a season, and keeps the two apart", () => {
    const page = {
      college: { labels: ["REC", "YDS", "TD"], rows: [{ season: "2018", team: "LSU", values: ["23", "313", "3"] }, { season: "2019", team: "LSU", values: ["84", "1,780", "20"] }] },
      career: { labels: ["REC", "TGTS", "YDS", "TD"], rows: [
        { season: "2021", team: "CIN", values: ["81", "128", "1,455", "13"] },
        // A traded season: two team rows and a combined line last.
        { season: "2022", team: "CIN", values: ["40", "60", "500", "4"] },
        { season: "2022", team: "DAL", values: ["47", "74", "546", "5"] },
        { season: "2022", team: "2TM", values: ["87", "134", "1,046", "9"] },
      ] },
    };
    const rows = allSeasons(page);
    expect(rows.map((r) => r.key)).toEqual(["c:2018", "c:2019", "2021", "2022"]);
    expect(rows.find((r) => r.key === "c:2019")).toMatchObject({ team: "LSU", college: true, values: ["84", "1,780", "20"], labels: ["REC", "YDS", "TD"] });
    expect(rows.find((r) => r.key === "2022")).toMatchObject({ team: "CIN/DAL", college: false, values: ["87", "134", "1,046", "9"] });
    expect(allSeasons({ career: null })).toEqual([]);
    expect(allSeasons(null)).toEqual([]);
  });
  it("only accepts a college record that carries the same name", () => {
    expect(sameName("Ja'Marr Chase", "JaMarr Chase")).toBe(true);
    expect(sameName("Kenneth Walker III", "Kenneth Walker")).toBe(true);
    expect(sameName("Marvin Harrison Jr.", "Marvin Harrison")).toBe(true);
    expect(sameName("Ja'Marr Chase", "Chase Brown")).toBe(false);
    expect(sameName("", "")).toBe(false);
  });
});
