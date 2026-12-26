import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { lineupOf, MEN, ParkDown } from "./down";
import { playLines } from "./draw";
import { crew } from "./people";
import { PARK_PLAYS } from "./plays";

describe("a play as a picture", () => {
  it("draws every man where he really stands, and the way he really goes", () => {
    for (const play of PARK_PLAYS) {
      const { sim } = new ParkDown({ off: lineupOf(crew("a", 5)), def: lineupOf(crew("b", 5)), play, look: "man", men: 5, count: 2, los: 30, rng: makeRng(1), heat: { o: 0, d: 0 } });
      const { men, toss } = playLines(play);
      expect(men.map((m) => m.man)).toEqual(MEN[5].o);
      expect(!!toss).toBe(play.id === "pitch");
      for (const m of men) {
        const e = sim.at("o", m.man);
        expect([e.sx, e.sy], `${play.name}, ${m.man}`).toEqual(m.at);
        // (The snapper's way out is given to him in the middle of the down: the field doesn't know it yet.)
        if (m.man !== "QB" && m.man !== "TE" && play.play.kind === "pass") expect(sim.guide(e), `${play.name}, ${m.man}`).toEqual(m.path);
      }
    }
  });
  it("has one man with the ball in a pass and a runner in a pitch", () => {
    for (const p of PARK_PLAYS) expect(playLines(p).men.filter((m) => m.end === "throw")).toHaveLength(1);
    const pitch = playLines(PARK_PLAYS.find((p) => p.id === "pitch")!);
    expect(pitch.men.find((m) => m.man === "SLOT")!.path).toHaveLength(3);
  });
});
