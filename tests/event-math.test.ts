import { describe, expect, it } from "vitest";
import { cutStatus, f1Points, nascarFinishPoints, pickSession, projectStandings, projectedCut, toPar } from "@/lib/event-math";

describe("field sport math", () => {
  it("NASCAR: 40 for a win, 35 for 2nd, 1 from 36th back", () => {
    expect(nascarFinishPoints(1)).toBe(40);
    expect(nascarFinishPoints(2)).toBe(35);
    expect(nascarFinishPoints(10)).toBe(27);
    expect(nascarFinishPoints(36)).toBe(1);
    expect(nascarFinishPoints(40)).toBe(1);
  });
  it("F1: 25 for a race win, 8 for a sprint win, nothing outside the points", () => {
    expect(f1Points(1)).toBe(25);
    expect(f1Points(10)).toBe(1);
    expect(f1Points(11)).toBe(0);
    expect(f1Points(1, true)).toBe(8);
  });
  it("projects standings if the race ended now", () => {
    const p = projectStandings([{ id: "a", points: 100 }, { id: "b", points: 90 }], [{ id: "b", pos: 1 }, { id: "a", pos: 10 }], nascarFinishPoints);
    expect(p.get("b")).toEqual({ earned: 40, total: 130, rank: 1, change: 1 });
    expect(p.get("a")!.change).toBe(-1);
  });
  it("golf projected cut is the 65th score, ties make it", () => {
    const scores = Array.from({ length: 80 }, (_, i) => Math.floor(i / 10) - 4);
    expect(projectedCut(scores)).toBe(2);
    expect(cutStatus(2, 2)).toBe("bubble-in");
    expect(cutStatus(3, 2)).toBe("bubble-out");
    expect(toPar("E")).toBe(0);
    expect(toPar("-7")).toBe(-7);
  });
  it("tennis: the tapped draw loads, not always the first", () => {
    expect(pickSession(["Men's Singles", "Men's Doubles"], "Men's Doubles")).toBe("Men's Doubles");
    expect(pickSession(["Men's Singles"], "bogus")).toBe("Men's Singles");
  });
});
