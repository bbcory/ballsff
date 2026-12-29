import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { autoDepth, lineupFrom, placeInDepth } from "./depth";
import { DEF_FORMS, frontOf, fullbacks, GAME_FORM, OFF_FORMS, setOf, standing } from "./formations";
import { FORMS, OL_X, type Slot } from "./play/design";
import { DEF_SCHEMES, OFF_SCHEMES } from "./schemes";
import { depthOf, newSave, rosterOf } from "./season";

const save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), 6, 0, 3);
const teams = save.teams.map((_, t) => ({ roster: rosterOf(save, t), depth: depthOf(save, t) }));

describe("the lineup page's formations", () => {
  it("eleven men each, nobody on top of anybody, everybody on the field at the width of a small phone", () => {
    for (const f of [...OFF_FORMS, ...DEF_FORMS]) {
      expect(f.spots, f.id).toHaveLength(11);
      for (const a of f.spots) {
        expect(a.x).toBeGreaterThanOrEqual(7.6);
        expect(a.x).toBeLessThanOrEqual(92.4);
        for (const b of f.spots) if (a !== b && Math.abs(a.y - b.y) < 0.8) expect(Math.abs(a.x - b.x), `${f.id} ${a.label} ${b.label}`).toBeGreaterThan(14.4);
      }
      expect(f.spots.some((x) => x.extra)).toBe(!f.inGames);
    }
  });
  it("where the game has the formation, the same men stand in the same order, and the quarterback as deep", () => {
    const slotOf: Record<string, Slot | "QB"> = { WR1: "WR1", WR2: "WR2", Slot: "SLOT", TE: "TE", RB: "RB", QB: "QB" };
    for (const f of OFF_FORMS.filter((x) => x.inGames)) {
      const game = FORMS.find((x) => x.id === GAME_FORM[f.id])!, men = f.spots.filter((x) => slotOf[x.label]);
      expect(men).toHaveLength(6);
      // (The back stands beside or behind the passer; the rest in the order they stand across.)
      const order = (xs: typeof men, x: (m: (typeof men)[number]) => number) => [...xs].sort((a, b) => x(a) - x(b)).map((m) => m.label);
      // (A row at a time: a phone has no room between the tight end on the line and the men outside him.)
      const wide = men.filter((m) => m.y === 1 && m.label !== "QB");
      expect(order(wide, (m) => m.x), f.id).toEqual(order(wide, (m) => game.at[slotOf[m.label]!][0]));
      for (const m of wide) expect(m.x > 50, `${f.id} ${m.label}`).toBe(game.at[slotOf[m.label]!][0] > 20);
      expect(men.find((m) => m.label === "QB")!.y).toBe(game.under ? 1 : 2);
      const te = men.find((m) => m.label === "TE")!;
      expect(te.y === 0, `${f.id} tight end beside the tackle`).toBe(game.at.TE[0] - OL_X[4]! < 3);
    }
  });
  it("every team fills every spot, no man twice; the starters are the lineup the games use", () => {
    for (const { roster, depth } of teams) {
      const l = lineupFrom(depth, roster), nickel = standing(DEF_FORMS.find((f) => f.id === "nickel")!, l, depth, roster).map((x) => x.p!.id).sort();
      expect(nickel).toEqual([...l.EDGE, ...l.IDL, ...l.LB, ...l.CB, ...l.S].map((p) => p.id).sort());
      for (const f of [...OFF_FORMS, ...DEF_FORMS]) {
        const ids = standing(f, l, depth, roster).map((x) => x.p?.id);
        expect(ids.every(Boolean), f.id).toBe(true);
        expect(new Set(ids).size, f.id).toBe(11);
      }
    }
  });
  it("a man picked for a spot behind the starters stands there, and no starter moves for it", () => {
    const { roster, depth } = teams[6]!, f = DEF_FORMS.find((x) => x.id === "43")!, was = lineupFrom(depth, roster);
    const last = depth.LB!.at(-1)!, next = placeInDepth(depth, "LB", last, 2), l = lineupFrom(next, roster);
    expect(standing(f, l, next, roster).find((x) => x.spot.extra)!.p!.id).toBe(last);
    expect(l.LB.map((p) => p.id)).toEqual(was.LB.map((p) => p.id));
  });
  it("the fullback is the better blocker of who is left, or whom he picked, and never a man already out there", () => {
    const { roster } = teams[6]!, depth = autoDepth(roster), l = lineupFrom(depth, roster), can = fullbacks(roster, l), f = OFF_FORMS.find((x) => x.id === "iform")!;
    const fb = (id?: string) => standing(f, l, depth, roster, id).find((x) => x.spot.pos === "FB")!.p!.id;
    expect(fb()).toBe(can[0]!.id);
    expect(fb(can[2]!.id)).toBe(can[2]!.id);
    expect(fb(l.TE[0]!.id)).toBe(can[0]!.id);
    expect(fb("gone")).toBe(can[0]!.id);
  });
  it("opens on what the coaches run", () => {
    for (const s of DEF_SCHEMES) expect(DEF_FORMS.some((f) => f.id === frontOf(s))).toBe(true);
    for (const s of OFF_SCHEMES) expect(OFF_FORMS.some((f) => f.id === setOf(s))).toBe(true);
    expect([frontOf("43over"), frontOf("34two"), frontOf("nickel")]).toEqual(["43", "34", "nickel"]);
  });
});
