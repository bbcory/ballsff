import { describe, expect, it } from "vitest";
import { BEARDS, FRAMES, HAIRS } from "@/components/rebuild/athlete/hero-look";
import { alike, apart } from "@/lib/park/colors";
import { oneMan, oneSetup } from "@/lib/park/game/one";
import { PARK_TEAMS, testSquad } from "@/lib/park/game/teams";
import { gameOutfits } from "./mine";
import { oneOutfits } from "./one-outfits";
import { SQUAD_NOW } from "./park-outfits";
import { TEAM_OUTFITS } from "./team-outfits";
import { roundUp, wardrobes } from "./wardrobes";
import { gearOfOutfit, needsOf, outfitText, readOutfit } from "./wear";

const MINE = ["#1d4ed8", "#7fc4e8", "#1f2a5c", "#c22f2f", "#f0b429", "#2f8f5b", "#6d4bb8", "#e8702a", "#e06a9c", "#f4f4f2", "#1b1e26", "#8b92a3", "#f4e3c1"];
const EIGHT = [1, 2, 3, 4, 5, 6, 7, 8];
const you = SQUAD_NOW["you"]!;

describe("what the men of one on one are remembered by", () => {
  it("nobody has your color on, anywhere, whatever you wear, and what he has on can be told apart", () => {
    for (const n of EIGHT)
      for (const c of MINE) {
        const m = oneMan(n);
        const o = oneOutfits(m, { ...you, topA: c }, "me")[m.player.id]!;
        for (const [k, v] of Object.entries(o)) if (/^#/.test(String(v))) expect(alike(String(v), c), `${m.player.n} ${k} ${v} against ${c}`).toBe(false);
        expect(apart(o.topA, o.topB), `${m.player.n} against ${c}`).toBeGreaterThan(90);
        expect(readOutfit(outfitText(o))).toEqual(o);
      }
  });
  it("wears his team's color when it isn't yours", () => {
    for (const n of EIGHT)
      for (const c of MINE) {
        const m = oneMan(n);
        const team = TEAM_OUTFITS[m.team.id]![0].topA;
        const worn = oneOutfits(m, { ...you, topA: c }, "me")[m.player.id]!.topA;
        if (!alike(team, c)) expect(worn, `${m.player.n} against ${c}`).toBe(team);
      }
  });
  it("needs no paint of its own: the phone builds nothing new for him", () => {
    for (const n of EIGHT) {
      const needs = Object.values(oneOutfits(oneMan(n), you, "me")).flatMap((o) => (o ? needsOf(gearOfOutfit(o)) : []));
      expect(roundUp(needs), oneMan(n).player.n).toEqual(wardrobes()[0]);
    }
  });
  it("no two of the eight have the same head on, and all of it exists", () => {
    const heads = EIGHT.map((n) => {
      const m = oneMan(n);
      const h = (m.player.look as { hero: { hair: { style: string; color: string }; beard: { style: string }; frame: string } }).hero;
      expect([HAIRS.some((x) => x.v === h.hair.style), BEARDS.some((x) => x.v === h.beard.style), FRAMES.some((x) => x.v === h.frame)], m.player.n).toEqual([true, true, true]);
      return `${h.hair.style} ${h.hair.color} ${oneOutfits(m, you, "me")[m.player.id]!.hat}`;
    });
    expect(new Set(heads).size).toBe(8);
  });
  it("only his looks: ratings, height and weight are his team's, and the others are as they were", () => {
    for (let n = 1; n <= 24; n++) {
      const m = oneMan(n);
      const p = PARK_TEAMS.find((t) => t.id === m.team.id)!.players.find((x) => x.id === m.player.id)!;
      expect([p.ht, p.wt, p.look, p.far, p.td]).toEqual([m.player.ht, m.player.wt, undefined, undefined, m.player.td]);
      expect(oneSetup(testSquad()[0]!, n, 3).away!.squad[0]!.a).toEqual(m.player.a);
      if (n > 8) expect([m.player.look, oneOutfits(m, you, "me")[m.player.id]]).toEqual([undefined, gameOutfits(m.team.id, you, "me")[m.player.id]]);
    }
  });
});
