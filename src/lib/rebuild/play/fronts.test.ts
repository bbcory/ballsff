import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { makeRng } from "../../games/rng";
import { lineupFrom } from "../depth";
import { DEF_FORMS, standing } from "../formations";
import { depthOf, newSave, rosterOf } from "../season";
import { ALL_LOOKS, ALL_PLAYS, FORM_PLAYS, playById } from "./design";
import { coachFront, frontWith } from "./fronts";
import { botStep, PlaySim } from "./sim";

const save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), 6, 0, 3);
const roster = rosterOf(save, 9), depth = depthOf(save, 9), off = lineupFrom(depthOf(save, 6), rosterOf(save, 6)), def = lineupFrom(depth, roster);
const base = { off, def, los: 40 };
beforeEach(() => void vi.stubGlobal("window", { location: { hostname: "localhost", search: "" }, localStorage: { getItem: () => "1", setItem: () => undefined } }));
afterEach(() => void vi.unstubAllGlobals());

describe("the fronts in the games against the computer", () => {
  it("the old look has no front, and nickel is no front at all: the down is what it was", () => {
    expect(frontWith("nickel", "zone", def, depth, roster)).toBeUndefined();
    vi.unstubAllGlobals();
    expect(frontWith("43", "zone", def, depth, roster)).toBeUndefined();
    for (const f of ["src/components/rebuild/gameday/online-match.tsx", "src/lib/career/nfl/engine/session.ts"]) expect(readFileSync(f, "utf8")).not.toMatch(/play\/fronts|front=/);
  });
  it("brings the third linebacker the lineup page shows, for the third corner", () => {
    const front = frontWith("43", "zone", def, depth, roster)!;
    expect(front.jobs["CB3"]!.id).toBe(standing(DEF_FORMS[0]!, def, depth, roster).find((x) => x.spot.extra)!.p!.id);
    const s = new PlaySim({ ...base, play: playById("iso")!, look: "zone", rng: makeRng(1), front });
    const d = s.ents.filter((e) => e.side === "d");
    expect(d).toHaveLength(11);
    expect(d.some((e) => e.id === def.CB[2]!.id)).toBe(false);
    expect(d.find((e) => e.role === "CB3")!.id).toBe(front.jobs["CB3"]!.id);
  });
  it("3-4 and dime: eleven men, nobody twice, and it's the edge man who comes", () => {
    for (const id of ["43", "34", "dime"] as const) for (const look of ALL_LOOKS) {
      const s = new PlaySim({ ...base, play: playById("slants")!, look, rng: makeRng(1), front: frontWith(id, look, def, depth, roster) });
      expect(new Set(s.ents.filter((e) => e.side === "d").map((e) => e.id)).size, `${id} ${look}`).toBe(11);
      const inside = s.ents.filter((e) => e.side === "d" && (def.IDL.some((p) => p.id === e.id) || e.id === frontWith("34", look, def, depth, roster)!.jobs["DL0"]?.id || e.id === frontWith("34", look, def, depth, roster)!.jobs["DL3"]?.id));
      expect(inside.length, `${id} ${look}`).toBe(id === "34" ? 3 : 2);
      if (id === "34" && look === "blitz") expect(s.ents.find((e) => e.role === "LB1")!.id).toBe(def.EDGE[0]!.id);
    }
  });
  it.each(["43", "34", "dime"] as const)("%s: every play against every coverage is played out, and nobody stands in somebody else", (id) => {
    for (const play of [...ALL_PLAYS, ...FORM_PLAYS]) for (const look of ALL_LOOKS) {
      const s = new PlaySim({ ...base, play, look, rng: makeRng(7), front: frontWith(id, look, def, depth, roster) });
      const d = s.ents.filter((e) => e.side === "d");
      for (const a of d) for (const b of d) if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y), `${play.id} ${look} ${a.role} ${b.role}`).toBeGreaterThan(0.9);
      s.snap();
      for (let i = 0; i < 1500 && !s.result; i++) botStep(s), s.step();
      expect(s.result, `${play.id} ${look}`).toBeTruthy();
    }
  }, 120000);
  it("3-4: a call changed at the line is the down it would have been, whoever it was before", () => {
    const at = (s: PlaySim) => s.ents.filter((e) => e.side === "d").map((e) => `${e.id} ${e.role} ${!!e.box} ${e.x.toFixed(2)} ${e.y.toFixed(2)} ${e.man ?? ""}`).sort();
    const down = (look: (typeof ALL_LOOKS)[number]) => new PlaySim({ ...base, play: playById("slants")!, look, rng: makeRng(1), front: frontWith("34", look, def, depth, roster) });
    for (const a of ALL_LOOKS) for (const b of ALL_LOOKS) {
      const s = down(a);
      s.coverage(b);
      expect(at(s), `${a} to ${b}`).toEqual(at(down(b)));
    }
  });
  it("the coach goes by what he sees", () => {
    const p = (id: string) => playById(id)!;
    expect(coachFront("43over", p("iso"), 1, 10)).toBe("43");
    expect(coachFront("34two", p("doublestick"), 2, 5)).toBe("34");
    expect(coachFront("43over", p("slants"), 1, 10)).toBe("nickel");
    expect(coachFront("nickel", p("iso"), 1, 10)).toBe("nickel");
    expect(coachFront("43over", p("iso"), 3, 9)).toBe("dime");
  });
});
