import { describe, expect, it } from "vitest";
import { REFERENCE, glossaryFor, injuryOutlook, plainRead, severityOf } from "@/lib/injury-outlook";
import { INJURIES, injuryByKey } from "@/lib/injury-library";

const NOW = new Date("2026-11-20T12:00:00Z");

describe("severity from the report's wording", () => {
  it.each([
    ["hamstring", "Grade 2 hamstring strain, week-to-week", "moderate"],
    ["hamstring", "mild hamstring tightness, day-to-day", "mild"],
    ["achilles", "ruptured his Achilles on a non-contact play", "severe"],
    ["meniscus", "had his meniscus trimmed in a scope", "moderate"],
    ["meniscus", "underwent meniscus repair", "severe"],
    ["high_ankle", "high ankle sprain", "moderate"],
    ["ankle", "MRI showed no structural damage and he will not need surgery", "mild"],
    ["acl", "torn ACL", "severe"],
    ["quad", "quad injury", "unknown"],
  ])("%s: %s → %s", (key, text, want) => expect(severityOf(key, text)).toBe(want));
});

describe("outlook", () => {
  it("uses the team's date first", () => {
    const o = injuryOutlook({ key: "hamstring", sport: "nba", level: "out", text: "hamstring", since: "2026-11-13", returnDate: "2026-12-04", now: NOW });
    expect(o.basis).toBe("team");
    expect(o.label).toBe("Expected back Dec 4");
  });
  it("reference range by severity, counted from the day he got hurt", () => {
    const o = injuryOutlook({ key: "high_ankle", sport: "nfl", level: "out", text: "high ankle sprain", since: "2026-11-06", now: NOW });
    expect(o).toMatchObject({ basis: "reference", lowWeeks: 4, highWeeks: 8, weeksIn: 2 });
    expect(o.short).toBe("2–6 wks left");
    expect(o.earliest).toBe("2026-12-04");
    expect(o.stated).toBe(false);
  });
  it("NFL injured reserve is at least four games", () => {
    const o = injuryOutlook({ key: "hamstring", sport: "nfl", level: "out", status: "Injured Reserve", text: "mild hamstring strain", since: "2026-11-20", now: NOW });
    expect(o.lowWeeks).toBe(4);
  });
  it("blends thin history with the reference when the report doesn't say how bad", () => {
    const o = injuryOutlook({ key: "quad", sport: "nfl", level: "out", text: "quad", since: null, history: { low: 2, median: 3, high: 4, cases: 4 }, now: NOW });
    expect(o.basis).toBe("blend");
    expect(o.lowWeeks).toBe(1.5);
    expect(o.highWeeks).toBe(5);
  });
  it("season-ending and long-term", () => {
    expect(injuryOutlook({ key: "knee", sport: "nfl", level: "out", text: "season-ending knee injury", now: NOW }).label).toBe("Out for the season");
    expect(injuryOutlook({ key: "acl", sport: "nfl", level: "out", text: "torn ACL", since: "2026-11-01", now: NOW }).label).toMatch(/^Long-term: back around/);
  });
  it("questionable players get a game-time read, vague injuries no fake timeline", () => {
    expect(injuryOutlook({ key: "ankle", sport: "nfl", level: "questionable", text: "ankle", since: "2026-11-18", now: NOW }).short).toBe("Game-time call");
    expect(injuryOutlook({ key: "knee", sport: "nfl", level: "out", text: "knee", now: NOW })).toMatchObject({ basis: "none", label: "No timeline given" });
  });
});

describe("plain read and glossary", () => {
  it("reads like a person wrote it", () => {
    const entry = injuryByKey("high_ankle");
    const outlook = injuryOutlook({ key: "high_ankle", sport: "nfl", level: "out", text: "high ankle sprain", since: "2026-11-06", now: NOW });
    const s = plainRead({ name: "Kenneth Walker", sport: "nfl", entry, reason: "Ankle", outlook, level: "out" });
    expect(s).toMatch(/^Walker has a high ankle sprain/);
    expect(s).toMatch(/He's 2 wks in\. Back around Dec 4 to Jan 1\./);
    expect(s).not.toMatch(/undefined|null/);
  });
  it("explains only the terms in the report", () => {
    expect(glossaryFor("Grade 2 MCL sprain, MRI Monday, week-to-week").map((g) => g.term)).toEqual(["Sprain", "Grade 1 / 2 / 3", "MRI", "Week-to-week"]);
  });
  it("every reference range belongs to a real library injury and is ordered", () => {
    for (const [k, r] of Object.entries(REFERENCE)) {
      expect(INJURIES.some((i) => i.key === k)).toBe(true);
      for (const s of [r.mild, r.moderate, r.severe]) expect(s[0]).toBeLessThanOrEqual(s[1]);
      expect(r.mild[0]).toBeLessThanOrEqual(r.severe[0]);
    }
  });
});
