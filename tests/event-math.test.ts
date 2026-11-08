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

import { nascarBehind, nascarGap, nascarStageCountdown, nascarStageEnds, nascarStagePoints } from "@/lib/event-math";

describe("NASCAR live helpers", () => {
  it("gaps: seconds and laps down", () => {
    expect(nascarGap(1.2345)).toBe("+1.234");
    expect(nascarGap(-1)).toBe("1 lap down");
    expect(nascarGap(-3)).toBe("3 laps down");
    expect(nascarGap(0)).toBe("—");
  });
  it("interval to the car ahead", () => {
    expect(nascarBehind(2.5, 1.25)).toBe("+1.250");
    expect(nascarBehind(-1, 3.2)).toBe("1L");
    expect(nascarBehind(-2, -1)).toBe("1L");
    expect(nascarBehind(-1, -1)).toBe("—");
  });
  it("stage ends and countdown", () => {
    const ends = nascarStageEnds([60, 125, 127]);
    expect(ends).toEqual([60, 185, 312]);
    expect(nascarStageCountdown(ends, 46)).toBe("Stage 1 ends in 14 laps");
    expect(nascarStageCountdown(ends, 59)).toBe("Stage 1 ends next lap");
    expect(nascarStageCountdown(ends, 100)).toBe("Stage 2 ends in 85 laps");
    expect(nascarStageCountdown(ends, 200)).toBe("Final stage");
  });
  it("stage points 10 to 1", () => {
    const m = nascarStagePoints([[{ id: "a", pos: 1 }, { id: "b", pos: 10 }, { id: "c", pos: 11 }], [{ id: "a", pos: 3 }]]);
    expect(m.get("a")).toBe(18);
    expect(m.get("b")).toBe(1);
    expect(m.has("c")).toBe(false);
  });
});
