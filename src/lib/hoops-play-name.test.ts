import { describe, expect, it } from "vitest";
import { hoopsPlayName, shortName } from "./hoops-play-name";

describe("hoopsPlayName", () => {
  it("names a short two by distance", () => {
    expect(hoopsPlayName({ text: "Tyrese Maxey makes 6-foot two point shot", shootingPlay: true, shotMade: true, shotDistance: 6, scoreValue: 2 })).toBe("6' two");
  });
  it("names a step-back three with distance", () => {
    expect(hoopsPlayName({ text: "Jalen Brunson makes 26-foot step back jumpshot", shootingPlay: true, shotMade: true, shotDistance: 26, scoreValue: 3 })).toBe("26' step-back three");
  });
  it("names missed dunks and putback layups", () => {
    expect(hoopsPlayName({ text: "Andre Drummond misses dunk", shootingPlay: true, shotMade: false })).toBe("Missed dunk");
    expect(hoopsPlayName({ text: "Andre Drummond makes putback layup", shootingPlay: true, shotMade: true })).toBe("Putback layup");
  });
  it("groups free throws", () => {
    expect(hoopsPlayName({ text: "makes free throw 1 of 2", groupedCount: 2, groupedMade: 1 })).toBe("1/2 free throws");
  });
  it("names turnovers and fouls specifically", () => {
    expect(hoopsPlayName({ text: "Josh Hart bad pass (Kelly Oubre Jr. steals)" })).toBe("Steal");
    expect(hoopsPlayName({ text: "Mikal Bridges traveling" })).toBe("Traveling turnover");
    expect(hoopsPlayName({ text: "Joel Embiid shooting foul" })).toBe("Shooting foul");
  });
  it("shortens names", () => {
    expect(shortName("Tyrese Maxey")).toBe("T. Maxey");
    expect(shortName("Kelly Oubre Jr.")).toBe("K. Oubre Jr.");
  });
});
