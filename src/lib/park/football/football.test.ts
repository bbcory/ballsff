import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import type { PlayResult } from "@/lib/rebuild/play/sim";
import { lineupOf, MEN, ParkDown } from "./down";
import { crew, playFoot } from "./people";
import { PARK_PLAYS, playOf } from "./plays";
import { applyFoot, chooseTry, FOOT_RULES, LOT, newFoot, sitsOn, toGo, TRY } from "./rules";

const did = (r: Partial<PlayResult>): PlayResult => ({ kind: "pass", yards: 0, air: 0, td: false, note: "", ...r });
const teams = [lineupOf(crew("A")), lineupOf(crew("B"))] as const;

describe("park football: the rules", () => {
  it("gives four downs to the middle, then four to score", () => {
    const g = newFoot(0);
    expect([g.yl, toGo(g)]).toEqual([LOT.start, 19]);
    g.yl = 60;
    applyFoot(g, did({ yards: 6 }));
    expect([g.down, g.yl, g.over]).toEqual([2, 66, false]);
    applyFoot(g, did({ yards: 10 }));
    expect([g.down, g.yl, g.over, toGo(g)]).toEqual([1, 76, true, 24]);
    for (let i = 0; i < 4; i++) applyFoot(g, did({ kind: "inc" }));
    // Missed: they have it right there, going the other way.
    expect([g.poss, g.yl, g.down, g.over]).toEqual([1, 74, 1, false]);
  });
  it("scores 6 and a try, and the other team always gets the ball next", () => {
    const g = newFoot(0);
    expect(applyFoot(g, did({ yards: 40, td: true }))).toBe(true);
    chooseTry(g, 2);
    expect(g.yl).toBe(LOT.goal - TRY[2]);
    applyFoot(g, did({ yards: 10, td: true }));
    expect([g.score, g.poss, g.yl, g.tryFor]).toEqual([[8, 0], 1, LOT.start, 0]);
  });
  it("two for a man caught in his own end zone, six for a pick taken all the way", () => {
    const g = newFoot(0);
    applyFoot(g, did({ kind: "sack", yards: -11 }));
    expect([g.score, g.poss]).toEqual([[0, 2], 1]);
    const h = newFoot(0);
    applyFoot(h, did({ kind: "int", air: 12, ret: 22 }));
    expect([h.score, h.poss, h.yl]).toEqual([[0, 6], 0, LOT.start]);
    const k = newFoot(0);
    k.yl = 60;
    applyFoot(k, did({ kind: "int", air: 12, ret: 2 }));
    expect([k.score, k.poss, k.yl]).toEqual([[0, 0], 1, 80]);
  });
  it("sits on a team that throws short and early again and again, and backs off as soon as it does something else", () => {
    const quick = () => did({ yards: 1, air: 4 });
    const g = newFoot(0);
    expect(sitsOn(g)).toBe(0);
    applyFoot(g, quick(), 0.9);
    expect(sitsOn(g)).toBe(0);
    applyFoot(g, quick(), 0.9);
    expect(sitsOn(g)).toBe(1);
    applyFoot(g, quick(), 0.9);
    expect(sitsOn(g)).toBe(2);
    for (const [r, at] of [[quick(), 1.8], [did({ kind: "inc", air: 25 }), 0.9], [did({ kind: "run", yards: 1 }), null]] as const) {
      const h = newFoot(0);
      h.quick = [3, 3];
      applyFoot(h, r, at);
      // (It's his own doing: what the other team did is remembered as it was.)
      expect(h.quick).toEqual([0, 3]);
    }
  });
  it("is over when somebody gets there", () => {
    const g = newFoot(0);
    g.score = [FOOT_RULES.to - 6, 0];
    expect(applyFoot(g, did({ yards: 40, td: true }))).toBe(false);
    expect(g.won).toBe(0);
  });
});

describe("park football: a down", () => {
  const make = (play: (typeof PARK_PLAYS)[number], look: "man" | "zone" | "blitz", men: 5 | 6 | 7 = 5) => new ParkDown({ off: teams[0], def: teams[1], play, look, men, count: 2, los: 60, rng: makeRng(3), heat: { o: 0, d: 0 } });
  it("has the men it should, everybody known by his own id, and nobody lined up past the ball", () => {
    for (const men of [5, 6, 7] as const) for (const p of PARK_PLAYS) {
      const { sim } = make(p, "man", men);
      for (const side of ["o", "d"] as const) expect(sim.ents.filter((e) => e.side === side).length).toBe(men);
      expect(MEN[men].d.length).toBe(men);
      for (const e of sim.ents) expect(sim.byId.get(e.id)).toBe(e);
      for (const e of sim.ents) expect(e.side === "o" ? e.y < 0 : e.y > 0).toBe(true);
    }
  });
  it("nobody comes before the count is over, unless it is the blitz", () => {
    for (const look of ["man", "zone", "blitz"] as const) {
      const d = make(playOf("deep"), look);
      d.sim.snap();
      let early = 9;
      for (let i = 0; i < 115 && !d.sim.result; i++) (d.step(), (early = Math.min(early, d.rusher.y)));
      if (look === "blitz") expect(early).toBeLessThan(0);
      else expect(early).toBeGreaterThan(0.7);
      for (let i = 0; i < 300 && !d.sim.result; i++) d.step();
      expect(d.sim.result?.kind).toBe("sack");
    }
  });
  it("stands closer when it sits on the short one, so a person can see it", () => {
    for (const look of ["man", "zone"] as const) {
      const at = [0, 1, 2].map((sits) => new ParkDown({ off: teams[0], def: teams[1], play: playOf("cross"), look, men: 5, count: 2, los: 60, rng: makeRng(3), heat: { o: 0, d: 0 }, sits: sits as 0 | 1 | 2 }).sim.ents.filter((e) => e.side === "d").reduce((y, e) => y + e.y, 0));
      expect(at[1]!).toBeLessThan(at[0]!);
      expect(at[2]!).toBeLessThan(at[1]!);
    }
  });
  it("the same game twice is the same game, and somebody wins it", () => {
    const [a, b] = [0, 1].map(() => playFoot("good", "average", 6, teams).g);
    expect(a).toEqual(b);
    expect(Math.max(...a!.score)).toBeGreaterThanOrEqual(FOOT_RULES.to);
  });
});
