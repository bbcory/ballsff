import { describe, expect, it } from "vitest";
import { alike } from "@/lib/park/colors";
import { PARK_TEAMS } from "@/lib/park/game/teams";
import { gameOutfits } from "./mine";
import { SQUAD_NOW } from "./park-outfits";

const MINE = ["#1d4ed8", "#7fc4e8", "#1f2a5c", "#c22f2f", "#f0b429", "#2f8f5b", "#6d4bb8", "#e8702a", "#e06a9c", "#f4f4f2", "#1b1e26"];

describe("which one am I?", () => {
  it("nobody of the other team has your color on his chest, whatever you wear", () => {
    for (const t of PARK_TEAMS)
      for (const c of MINE) {
        const on = gameOutfits(t.id, { ...SQUAD_NOW["you"]!, topA: c });
        for (const p of t.players) if (on[p.id]) expect([alike(on[p.id]!.topA, c), alike(on[p.id]!.topB, c)], `${t.id} against ${c}`).toEqual([false, false]);
      }
  });
  it("your two teammates wear it all over", () => {
    for (const id of ["mate1", "mate2"]) {
      const o = gameOutfits("deep", { ...SQUAD_NOW["you"]!, topA: "#1d4ed8" })[id]!;
      expect([o.topA, ["plain", "stripes"].includes(o.topP)]).toEqual(["#1d4ed8", true]);
    }
  });
});
