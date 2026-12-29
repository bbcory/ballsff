import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { makeRng } from "../../games/rng";
import { lineupFrom } from "../depth";
import { depthOf, newSave, rosterOf } from "../season";
import { pickOffPlay, quickChecks, suggestPlays } from "./ai";
import { ALL_PLAYS, FORM_PLAYS, groupOf, playById, readCall, routesOf, callFor } from "./design";
import { FORMATIONS, formationsOn, menOf } from "./men";
import { botStep, PlaySim } from "./sim";

const save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), 6, 0, 3);
const roster = rosterOf(save, 6), off = lineupFrom(depthOf(save, 6), roster), def = lineupFrom(depthOf(save, 9), rosterOf(save, 9)), men = menOf(off, roster);
const down = (id: string, seed = 1, o: object = {}) => new PlaySim({ off, def, play: playById(id)!, look: "zone", los: 40, rng: makeRng(seed), men, ...o });
afterEach(() => void vi.unstubAllGlobals());

describe("I-form, two tight ends and his own men per formation", () => {
  it("nobody else gets them: not in the list of plays, not over the wire, not from the computer unless asked", () => {
    expect(FORM_PLAYS.some((p) => ALL_PLAYS.includes(p) || ALL_PLAYS.some((x) => x.id === p.id))).toBe(false);
    expect(readCall("iso")).toBeNull();
    expect(readCall("iso", true)?.play.id).toBe("iso");
    for (let i = 0; i < 300; i++) expect(ALL_PLAYS).toContain(pickOffPlay(1 + (i % 4), 1 + (i % 12), 20 + (i % 75), makeRng(i)));
    const seen = new Set(Array.from({ length: 400 }, (_, i) => pickOffPlay(1 + (i % 4), 1 + (i % 12), 20 + (i % 75), makeRng(i), true).form));
    expect(seen.has("iform") && seen.has("twote")).toBe(true);
    for (const f of ["online-match.tsx"]) expect(readFileSync(`src/components/rebuild/gameday/${f}`, "utf8")).not.toMatch(/play\/men|extra=/);
  });
  it("the old look never has it, and one line turns it off", () => {
    expect(formationsOn()).toBe(false);
    vi.stubGlobal("window", { location: { hostname: "localhost", search: "" }, localStorage: { getItem: () => "1", setItem: () => undefined } });
    expect(formationsOn()).toBe(true);
    FORMATIONS.on = false;
    expect(formationsOn()).toBe(false);
    FORMATIONS.on = true;
  });
  it("without the men a down is the same as ever; with them only the slot's man is another", () => {
    const five = (s: PlaySim) => s.skill.map((e) => e.id);
    expect(five(down("slants"))).toEqual(five(down("slants", 1, { men: undefined })));
    expect(five(down("iso"))[2]).toBe(men.iform!.SLOT!.id);
    expect(five(down("doublestick"))[2]).toBe(off.TE[1]!.id);
    expect(five(down("iso")).filter((_, i) => i !== 2)).toEqual(five(down("slants")).filter((_, i) => i !== 2));
  });
  it("every play of theirs is played out, with eleven men a side, and turned around too", () => {
    for (const p of FORM_PLAYS) {
      for (const flip of [false, true]) {
        const s = down(p.id, 3);
        if (flip) expect(s.audible(`${p.id}.f...`)).toBe(true);
        expect(s.ents.filter((e) => e.side === "o")).toHaveLength(11);
        s.snap();
        for (let i = 0; i < 1500 && !s.result; i++) botStep(s), s.step();
        expect(s.result, p.id).toBeTruthy();
      }
      if (p.kind === "pass") expect(Object.keys(routesOf(callFor(p)))).toContain(p.read);
    }
  });
  it("at the line only a play for the men who are out there", () => {
    const s = down("iso");
    expect(s.audible("slants....")).toBe(false);
    expect(s.audible("fbflat....")).toBe(true);
    const sit = { down: 1, togo: 10, yl: 40, history: [], off, def, forms: true };
    for (let i = 0; i < 40; i++) {
      for (const x of quickChecks(sit, playById("iso")!, makeRng(i))) expect(groupOf(x.play)).toBe("fb");
      for (const x of quickChecks(sit, playById("slants")!, makeRng(i))) expect(groupOf(x.play)).toBe("wr");
    }
    expect(quickChecks(sit, playById("iso")!, makeRng(1)).length).toBeGreaterThan(1);
    expect(suggestPlays({ ...sit, down: 3, togo: 1 }, makeRng(2), 6).some((x) => groupOf(x.play) !== "wr")).toBe(true);
  });
  it("his own man in one formation stands only there, never twice, and never when he can't play", () => {
    const wr4 = off.WR[3]!, m = menOf(off, roster, { trips: { WR1: wr4.id }, spread: { WR1: off.WR[1]!.id, TE: "gone" } });
    expect(m.trips?.WR1?.id).toBe(wr4.id);
    expect(m.spread).toBeUndefined();
    expect(m.empty).toBeUndefined();
  });
});
