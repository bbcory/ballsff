import { describe, expect, it } from "vitest";

import { groupLivePlays, playDetailItems, type LivePlay } from "../src/components/live/play-row";

const play = (sequence: number, text: string, made: boolean): LivePlay => ({
  sequence,
  period: 4,
  periodLabel: "Q4",
  clock: "1:12",
  team: "CLE",
  playType: "Free Throw",
  text,
  isScoring: made,
  isTurnover: false,
  homeScore: 98,
  awayScore: 96,
  athleteId: "1",
  athleteName: "Test Player",
  shootingPlay: true,
  shotMade: made,
  scoreValue: 1,
});

describe("live play grouping", () => {
  it("groups adjacent free throws without losing their sequences or text", () => {
    const rows = groupLivePlays("nba", [play(12, "makes free throw 2 of 2", true), play(11, "misses free throw 1 of 2", false)]);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.groupedCount).toBe(2);
    expect(rows[0]?.groupedMade).toBe(1);
    expect(rows[0]?.groupedSequences).toEqual([12, 11]);
    expect(rows[0]?.text).toContain("makes free throw 2 of 2");
    expect(rows[0]?.text).toContain("misses free throw 1 of 2");
  });

  it("keeps baseball plate appearances untouched", () => {
    const row = { ...play(3, "Pitches: Foul · Ball · In play"), playType: "Single" };
    const rows = groupLivePlays("mlb", [row]);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.groupedSequences).toEqual([3]);
    expect(rows[0]?.text).toBe(row.text);
  });
});

describe("sport-specific broadcast details", () => {
  it("shows football situation without baseball labels", () => {
    const details = playDetailItems("nfl", { ...play(1, "Pass complete for 18 yards"), yardLine: "ATL 24" }, "+18 yds", "3rd & 6");
    expect(details).toEqual([
      { label: "Down", value: "3rd & 6" },
      { label: "Spot", value: "ATL 24" },
      { label: "Gain", value: "+18 yds" },
    ]);
  });

  it("shows basketball shot facts", () => {
    const details = playDetailItems("nba", { ...play(2, "makes 25-foot three point jumper"), shotDistance: 25, scoreValue: 3, assistName: "D. Mitchell" }, "25 ft", "");
    expect(details).toEqual([
      { label: "Distance", value: "25 ft" },
      { label: "Value", value: "3 pts" },
      { label: "Assist", value: "D. Mitchell" },
    ]);
  });

  it("shows baseball pitch facts", () => {
    const details = playDetailItems("mlb", { ...play(3, "Four-Seam Fastball 96.3 mph - 1-2 count") }, "", "");
    expect(details).toEqual([
      { label: "Velocity", value: "96.3 mph" },
      { label: "Pitch", value: "Four-Seam" },
      { label: "Count", value: "1–2" },
    ]);
  });
});