import { describe, expect, it } from "vitest";
import { FOOTBALL_TEAMS } from "@/lib/park/football/teams";
import { FOOTBALL_OUTFITS, footballOutfits } from "./football-outfits";
import { apart, CLOSE } from "./mine";
import { SQUAD_NOW } from "./park-outfits";
import { type Outfit, outfitText, readOutfit } from "./wear";

const start = SQUAD_NOW["you"]!;
const squad = [{ id: "you" }, { id: "b" }, { id: "c" }, { id: "d" }, { id: "e" }];
describe("what football's Park teams wear", () => {
  it("dresses all five of all eight, in pieces and colors we have, in the team's color", () => {
    expect(Object.keys(FOOTBALL_OUTFITS).sort()).toEqual(FOOTBALL_TEAMS.map((t) => t.id).sort());
    for (const t of FOOTBALL_TEAMS) {
      const five = FOOTBALL_OUTFITS[t.id]!;
      expect(five).toHaveLength(t.men.length);
      for (const o of five) {
        expect(readOutfit(outfitText(o)), t.name).toEqual(o);
        expect(o.topA, t.name).toBe(t.c);
        // (Whatever covers most of the chest is the team's color.)
        expect(["plain", "stripes"]).toContain(o.topP);
        if (o.number || o.topP !== "plain") expect(apart(o.topA, o.topB), t.name).toBeGreaterThan(90);
      }
      expect(new Set(five.map(outfitText)).size, `${t.name}: no two alike`).toBe(5);
    }
  });
  it("puts two clear colors on the lot against every team, whatever you wear", () => {
    for (const c of ["#1d4ed8", "#c22f2f", "#f0b429", "#2f8f5b", "#f4f4f2", "#1b1e26", "#6d4bb8", "#e8702a", "#e06a9c", "#8b92a3", "#7fc4e8", "#6b4630"])
      for (const t of FOOTBALL_TEAMS) {
        const mine: Outfit = { ...start, topA: c };
        const o = footballOutfits(t.id, squad, mine);
        expect(Object.keys(o).sort()).toEqual([...squad, ...t.men].map((m) => m.id).sort());
        expect(o["you"]).toEqual(mine);
        expect(new Set(squad.map((m) => o[m.id]!.topA))).toEqual(new Set([c]));
        expect(new Set(squad.map((m) => outfitText(o[m.id]!))).size, "no two of yours alike").toBe(5);
        const theirs = new Set(t.men.map((m) => o[m.id]!.topA));
        expect(theirs.size).toBe(1);
        // (Short Fuse in their yellow had their yellow lightning on it: only an outline.)
        for (const m of t.men) if ((o[m.id]!.front ?? "none") !== "none") expect(apart(o[m.id]!.printC!, o[m.id]!.topA), `${c}: the print on ${t.name}`).toBeGreaterThanOrEqual(CLOSE);
        expect(apart([...theirs][0]!, c), `${c} against ${t.name}`).toBeGreaterThanOrEqual(CLOSE);
      }
  });
});
