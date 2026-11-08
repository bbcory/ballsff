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

import { golfCutRule, golfLeaderLine } from "@/lib/event-math";

describe("golf cut and leader line", () => {
  it("uses the feed's cut, majors by name, no cut for small fields", () => {
    expect(golfCutRule("Shriners Children's Open", 144, { cutCount: 65, cutRound: 2 })).toEqual({ hasCut: true, spots: 65, afterRound: 2 });
    expect(golfCutRule("Masters Tournament", 91)).toMatchObject({ hasCut: true, spots: 50 });
    expect(golfCutRule("U.S. Open", 156).spots).toBe(60);
    expect(golfCutRule("The Open Championship", 156).spots).toBe(70);
    expect(golfCutRule("PGA Championship", 156).spots).toBe(70);
    expect(golfCutRule("The Sentry", 59).hasCut).toBe(false);
    expect(golfCutRule("RBC Heritage", 72).hasCut).toBe(false);
    expect(golfCutRule("Valspar Championship", 144)).toMatchObject({ hasCut: true, spots: 65 });
  });
  it("leader line with thru and ties", () => {
    expect(golfLeaderLine([{ pos: "1", name: "Scottie Scheffler", main: "-12", thru: "14" }, { pos: "2", name: "X", main: "-10" }])).toBe("Scheffler −12 thru 14");
    expect(golfLeaderLine([{ pos: "T1", name: "Scottie Scheffler", main: "-12" }, { pos: "T1", name: "Rory McIlroy", main: "-12" }])).toBe("Scheffler, McIlroy −12");
    expect(golfLeaderLine([{ pos: "1", name: "A B", main: "-3", thru: "F" }])).toBe("B −3");
    expect(golfLeaderLine([])).toBe("");
  });
});

import { tennisChampionLine, tennisScoreLine } from "@/lib/event-math";

describe("tennis champion line", () => {
  const w = { name: "Jannik Sinner", winner: true, sets: [{ games: 6 }, { games: 7, tiebreak: 7 }] };
  const l = { name: "Carlos Alcaraz", winner: false, sets: [{ games: 4 }, { games: 6, tiebreak: 5 }] };
  it("score from the winner's view with tiebreaks", () => {
    expect(tennisScoreLine(w, l)).toBe("6-4 7-6(5)");
  });
  it("only once the final is over", () => {
    expect(tennisChampionLine([{ round: "Final", state: "post", sides: [l, w] }])).toBe("Champion: Sinner def. Alcaraz 6-4 7-6(5)");
    expect(tennisChampionLine([{ round: "Final", state: "in", sides: [l, w] }])).toBe("");
    expect(tennisChampionLine([{ round: "Semifinal", state: "post", sides: [l, w] }])).toBe("");
  });
});

import { bracketOrder } from "@/lib/event-math";

describe("tennis bracket order", () => {
  const m = (id: string, a: string, b: string) => ({ id, sides: [{ name: a }, { name: b }] as [{ name: string }, { name: string }] });
  it("pairs the matches that feed each later match", () => {
    const qf = [m("q1", "A", "B"), m("q2", "C", "D"), m("q3", "E", "F"), m("q4", "G", "H")];
    const sf = [m("s1", "G", "C"), m("s2", "A", "E")];
    const f = [m("f", "A", "G")];
    const [q, s] = bracketOrder([qf, sf, f]);
    expect(s!.map((x) => x.id)).toEqual(["s2", "s1"]);
    expect(q!.map((x) => x.id)).toEqual(["q1", "q3", "q4", "q2"]);
  });
});
