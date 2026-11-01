import { describe, expect, it } from "vitest";
import { englishSportsUrl } from "../src/lib/sports-language";
import { canonicalUfcDivisions, ufcDivisionInfo } from "../src/lib/ufc-divisions";
import type { UfcDivision } from "../src/lib/ufc-types";

describe("Provider language and UFC division identity", () => {
  it("overrides localized ESPN references without changing sport, event or pagination", () => {
    const url = new URL(englishSportsUrl("http://sports.core.api.espn.com/v2/sports/mma/leagues/ufc/events/123?lang=fr&region=fr&limit=100&page=2"));
    expect(url.protocol).toBe("https:");
    expect(url.pathname).toBe("/v2/sports/mma/leagues/ufc/events/123");
    expect(Object.fromEntries(url.searchParams)).toEqual({ lang: "en", region: "us", limit: "100", page: "2" });
  });
  it("does not change other providers' parameters", () => {
    const url = "https://api.openf1.org/v1/laps?session_key=123";
    expect(englishSportsUrl(url)).toBe(url);
  });
  it("maps all French snapshot divisions onto their existing stable identities", () => {
    const raw = ["Poids mouche", "Poids coq", "Poids plume", "Poids légers", "Poids mi-moyens", "Poids moyens", "Poids mi-lourds", "Poids lourds", "Poids paille féminins", "Poids mouche féminins", "Poids coq féminins"];
    expect(raw.map(r => ufcDivisionInfo(r)?.key)).toEqual(["m-flyweight", "m-bantamweight", "m-featherweight", "m-lightweight", "m-welterweight", "m-middleweight", "m-light-heavyweight", "m-heavyweight", "w-strawweight", "w-flyweight", "w-bantamweight"]);
  });
  it("recognizes both pound-for-pound lists and repairs stored gender without altering athletes", () => {
    const rows: UfcDivision[] = ["Féminin - Livre pour livre", "Poids mouche féminins"].map(title => ({ key: "m-localized", title, short: title, gender: "men", p4p: false, limit: "125", champion: null, ranks: [{ id: "987", name: "Original Athlete", rank: 2, previous: 3, record: "10-2", nickname: "", trend: "up", defenses: 0, headshot: "", flag: "" }] }));
    const normalized = canonicalUfcDivisions(rows);
    expect(normalized.map(r => [r.key, r.gender, r.p4p])).toEqual([["w-pound-for-pound", "women", true], ["w-flyweight", "women", false]]);
    expect(normalized[1]?.ranks).toBe(rows[1]?.ranks);
    expect(rows[1]?.gender).toBe("men");
  });
  it("recognizes English headers, title limits and abbreviated women's fight classes", () => {
    expect(ufcDivisionInfo("Men's Pound-for-Pound ")?.key).toBe("m-pound-for-pound");
    expect(ufcDivisionInfo("Women's Strawweight Division Champions (Up to 115 pounds)")).toMatchObject({ key: "w-strawweight", women: true, limit: "115" });
    expect(ufcDivisionInfo("W Flyweight")?.key).toBe("w-flyweight");
    expect(ufcDivisionInfo("Unrecognized division")).toBeNull();
  });
});