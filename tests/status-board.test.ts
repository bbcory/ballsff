import { describe, expect, it } from "vitest";
import { smallEspnImage } from "@/lib/espn-image";
import { injuryLabel, isJustUpdated, isStatusSport, levelTone, statusLevel } from "@/lib/status-board";

describe("status board", () => {
  it("out is red", () => expect(levelTone(statusLevel("Injured Reserve")!)).toBe("red"));
  it("questionable is orange", () => expect(levelTone(statusLevel("Questionable")!)).toBe("orange"));
  it("probable is yellow", () => expect(levelTone(statusLevel("Probable")!)).toBe("yellow"));
  it("active is not listed", () => expect(statusLevel("Active")).toBeNull());
  it("just updated means last 24 hours", () => {
    const now = Date.parse("2026-10-19T12:00:00Z");
    expect(isJustUpdated("2026-10-19T00:00:00Z", now)).toBe(true);
    expect(isJustUpdated("2026-10-18T11:00:00Z", now)).toBe(false);
  });
  it("baseball injured list is out", () => expect(statusLevel("60-Day-IL")).toBe("out"));
  it("hockey day-to-day is not out", () => expect(statusLevel("Day-To-Day")).toBe("dtd"));
  it("builds a plain injury label from the structured fields", () => {
    expect(injuryLabel("Knee", "Sprain", "Left")).toBe("Left Knee Sprain");
    expect(injuryLabel("Hamstring", "Not Specified", "Not Specified")).toBe("Hamstring");
    expect(injuryLabel("Other", "", "")).toBe("");
    expect(injuryLabel("Illness", "Illness", "")).toBe("Illness");
  });
  it("only offers leagues with an injury feed", () => {
    expect(isStatusSport("nfl")).toBe(true);
    expect(isStatusSport("wnba")).toBe(true);
    expect(isStatusSport("f1")).toBe(false);
    expect(isStatusSport("golf")).toBe(false);
  });
});

describe("small ESPN images", () => {
  it("shrinks ESPN headshots through the image combiner", () => {
    expect(smallEspnImage("https://a.espncdn.com/i/headshots/nfl/players/full/3139477.png", 48)).toBe(
      "https://a.espncdn.com/combiner/i?img=/i/headshots/nfl/players/full/3139477.png&w=96&h=70&scale=crop&cquality=80",
    );
  });
  it("leaves other images alone", () => {
    expect(smallEspnImage("https://sleepercdn.com/content/nfl/players/123.jpg", 48)).toBe("https://sleepercdn.com/content/nfl/players/123.jpg");
    expect(smallEspnImage("https://a.espncdn.com/i/teamlogos/nfl/500/kc.png", 48)).toBe("https://a.espncdn.com/combiner/i?img=/i/teamlogos/nfl/500/kc.png&w=96&h=96");
    expect(smallEspnImage("", 48)).toBe("");
  });
});
