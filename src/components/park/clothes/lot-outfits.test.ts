import { describe, expect, it } from "vitest";
import { BEARDS, FRAMES, HAIRS } from "@/components/rebuild/athlete/hero-look";
import { alike, apart } from "@/lib/park/colors";
import { footballCrew } from "@/lib/park/football/brain/men";
import { LOT_LOOKS, MATE, PASSER, PASSERS, passerOf } from "@/lib/park/football/lot-looks";
import { FOOTBALL_TEAMS } from "@/lib/park/football/teams";
import { footballLook } from "@/lib/rebuild/play/looks";
import { FOOTBALL_OUTFITS, lotOutfits } from "./football-outfits";
import { SQUAD_NOW } from "./park-outfits";
import { roundUp, wardrobes } from "./wardrobes";
import { gearOfOutfit, needsOf, type Outfit, outfitText, readOutfit } from "./wear";

const MINE = ["#1d4ed8", "#7fc4e8", "#1f2a5c", "#c22f2f", "#f0b429", "#2f8f5b", "#6d4bb8", "#e8702a", "#e06a9c", "#f4f4f2", "#1b1e26", "#8b92a3", "#f4e3c1"];
const you = SQUAD_NOW["you"]!;
const everybody = (foe: string, topA: string, look: (typeof PASSERS)[number]["id"] = "calm") => lotOutfits(foe, { ...you, topA }, "me", { passer: { id: "qb", look }, mate: "mate" });

describe("who is who at the Lot", () => {
  it("your color is yours alone, whatever you wear and whoever throws, and there are three colors: you, yours, theirs", () => {
    for (const t of FOOTBALL_TEAMS)
      for (const c of MINE)
        for (const q of PASSERS) {
          const o = everybody(t.id, c, q.id);
          expect(o["me"]).toEqual({ ...you, topA: c });
          for (const [id, w] of Object.entries(o)) {
            if (id === "me") continue;
            for (const [k, v] of Object.entries(w)) if (/^#/.test(String(v))) expect(alike(String(v), c), `${id} ${k} ${v} against ${c}`).toBe(false);
            expect(readOutfit(outfitText(w)), id).toEqual(w);
            if (w.number || w.topP === "stripes") expect(apart(w.topA, w.topB), `${id} against ${c}`).toBeGreaterThan(90);
          }
          const theirs = new Set(t.men.map((m) => o[m.id]!.topA));
          expect(theirs.size, t.name).toBe(1);
          expect(o["qb"]!.topA).toBe(o["mate"]!.topA);
          expect(apart(o["qb"]!.topA, [...theirs][0]!), `yours and ${t.name} against ${c}`).toBeGreaterThan(105);
          // (A cap or shoes near their color, and your mate is lost among them.)
          for (const x of [o["mate"]!.hatA, o["mate"]!.shoe]) expect(apart(x, [...theirs][0]!), `the mate among ${t.name} against ${c}`).toBeGreaterThan(105);
        }
  });
  it("a team is in its own color unless that is yours", () => {
    for (const t of FOOTBALL_TEAMS) for (const c of MINE) if (!alike(t.c, c)) expect(everybody(t.id, c)[t.men[0]!.id]!.topA).toBe(t.c);
  });
  it("the phone builds no new paint for any of it", () => {
    for (const t of FOOTBALL_TEAMS)
      for (const q of PASSERS) {
        const needs = Object.values(everybody(t.id, you.topA, q.id)).flatMap((o: Outfit) => needsOf(gearOfOutfit(o)));
        expect(roundUp(needs), `${t.name}, ${q.id}`).toEqual(wardrobes()[0]);
      }
  });
  it("forty men, forty different heads, and all of it exists", () => {
    const men = FOOTBALL_TEAMS.flatMap((t) => t.men.map((m, i) => ({ m, o: FOOTBALL_OUTFITS[t.id]![i]! })));
    expect(Object.keys(LOT_LOOKS).sort()).toEqual(men.map((x) => x.m.id).sort());
    for (const h of [...Object.values(LOT_LOOKS), ...PASSERS.map((p) => p.hero), MATE.hero])
      expect([HAIRS.some((x) => x.v === h.hair!.style), BEARDS.some((x) => x.v === h.beard!.style), FRAMES.some((x) => x.v === h.frame)]).toEqual([true, true, true]);
    // (From behind: hat or hair, his team's color, and what he has on his arms, legs and back.)
    const heads = men.map(({ m, o }) => {
      const h = LOT_LOOKS[m.id]!;
      return [o.topA, o.hat === "none" ? `${h.hair!.style} ${h.hair!.color} ${o.band ?? ""}` : `${o.hat} ${o.hatA}`].join(" ");
    });
    expect(new Set(heads).size).toBe(40);
  });
  it("only looks: what they can do, their height, weight and number are the team's", () => {
    for (const t of FOOTBALL_TEAMS)
      for (const p of footballCrew(t, 5)) {
        const m = t.men.find((x) => x.id === p.id)!;
        expect([p.ht, p.wt, p.j, p.n]).toEqual([m.ht, m.wt, m.j, m.n]);
        expect(footballLook(p).hero).toMatchObject(LOT_LOOKS[p.id]!);
      }
  });
  it("four who can throw, all different, and the calm one when nobody has chosen", () => {
    expect(PASSERS).toHaveLength(4);
    expect(new Set(PASSERS.flatMap((p) => [p.n, p.j, p.hero.hair!.style])).size).toBe(12);
    expect([passerOf(null).id, passerOf("nobody").id, passerOf("old").id]).toEqual([PASSER, PASSER, "old"]);
  });
});
