import { describe, expect, it } from "vitest";
import { fieldPosition } from "../src/lib/football-field";

const base = { homeCode: "DAL", awayCode: "SF" };

describe("field position", () => {
  it("away team at the home 16 sits 16 yards from the home end zone, in the red zone", () => {
    const f = fieldPosition({ ...base, spot: "DAL 16", possession: "SF", distance: 10, yardLine: 16 });
    expect(f.ballPct).toBe(84);
    expect(f.attacking).toBe("home");
    expect(f.yardsToGoal).toBe(16);
    expect(f.firstDownPct).toBe(94);
    expect(f.redZone).toBe(true);
  });
  it("home team driving the other way: line to gain goes toward the away end", () => {
    const f = fieldPosition({ ...base, spot: "DAL 35", possession: "DAL", distance: 7 });
    expect(f.ballPct).toBe(65);
    expect(f.attacking).toBe("away");
    expect(f.yardsToGoal).toBe(65);
    expect(f.firstDownPct).toBe(58);
    expect(f.redZone).toBe(false);
  });
  it("goal to go puts the line to gain on the goal line; midfield is 50", () => {
    expect(fieldPosition({ ...base, spot: "SF 4", possession: "DAL", distance: 4, downText: "1st & Goal at SF 4" }).firstDownPct).toBe(0);
    expect(fieldPosition({ ...base, spot: "50", possession: "SF", distance: 10 }).ballPct).toBe(50);
  });
  it("falls back to yards-to-end-zone, then the raw number, and handles alias codes", () => {
    expect(fieldPosition({ ...base, possession: "SF", yardsToEndzone: 12 }).ballPct).toBe(88);
    expect(fieldPosition({ ...base, yardLine: 30 }).ballPct).toBe(30);
    expect(fieldPosition({ homeCode: "WSH", awayCode: "NYG", spot: "WAS 10", possession: "NYG" }).redZone).toBe(true);
  });
});
