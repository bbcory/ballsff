import { describe, expect, it } from "vitest";
import { FOOTBALL_TEAMS } from "@/lib/park/football/teams";
import { PARK_TEAMS } from "@/lib/park/game/teams";
import { READY_FITS } from "./ready-fits";
import { setParkField } from "@/lib/park/field";
import { courtNeeds, lotNeeds, roundUp, wardrobeOf, wardrobes } from "./wardrobes";
import { gearOfOutfit, needsOf, paintFor, type Outfit } from "./wear";

describe("the fixed wardrobes of the players' paint", () => {
  const all = wardrobes();
  it("are three, and the last holds the others", () => {
    expect(all).toHaveLength(3);
    for (const w of all) for (const k of w) expect(all[2]).toContain(k);
  });
  it("give every team one, with nothing left over, and say which", () => {
    const got: string[] = [];
    for (const [sport, teams, needs] of [
      ["courts", PARK_TEAMS, courtNeeds],
      ["lot", FOOTBALL_TEAMS, lotNeeds],
    ] as const)
      for (const t of teams) {
        const { at, extra } = wardrobeOf(needs(t.id));
        got.push(`${sport} ${t.id}: ${at}`);
        expect(extra, `${sport} ${t.id} has something no wardrobe holds`).toEqual([]);
        // (The paint a game against them gets is exactly that wardrobe's: the same text against every team in it.)
        expect(paintFor(roundUp(needs(t.id))).key).toBe(paintFor(all[at]!).key);
      }
    console.log(got.join("\n"));
    // One for every team on the courts, one for every team in the Lot: one build a sport, then never again.
    for (const t of PARK_TEAMS) expect(wardrobeOf(courtNeeds(t.id)).at).toBe(0);
    for (const t of FOOTBALL_TEAMS) expect(wardrobeOf(lotNeeds(t.id)).at).toBe(1);
  });
  it("add what a person wears that no wardrobe holds, as one paint against every team of a sport", () => {
    for (const fit of READY_FITS) {
      const o = ((fit as { outfit?: Outfit }).outfit ?? fit) as Outfit;
      const his = needsOf(gearOfOutfit(o));
      for (const [teams, needs] of [
        [PARK_TEAMS, courtNeeds],
        [FOOTBALL_TEAMS, lotNeeds],
      ] as const) {
        const keys = new Set(teams.map((t) => paintFor(roundUp([...needs(t.id), ...his])).key));
        expect(keys.size).toBe(1);
        for (const t of teams) for (const k of his) expect(roundUp([...needs(t.id), ...his])).toContain(k);
      }
    }
  });
  it("leave a game where nobody is dressed without any clothes in the paint", () => {
    expect(roundUp([])).toEqual([]);
  });
  it("at the Lot one man dressed gets the Lot's wardrobe, the same paint as a whole Lot game", () => {
    const one = lotNeeds(FOOTBALL_TEAMS[0]!.id).slice(0, 3);
    expect(wardrobeOf(one, true).at).toBe(1);
    setParkField("lot");
    expect(paintFor(roundUp(one)).key).toBe(paintFor(all[1]!).key);
    setParkField(null);
  });
});
