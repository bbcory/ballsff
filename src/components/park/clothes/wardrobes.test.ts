import { describe, expect, it } from "vitest";
import { FOOTBALL_TEAMS } from "@/lib/park/football/teams";
import { PARK_TEAMS } from "@/lib/park/game/teams";
import { READY_FITS } from "./ready-fits";
import { courtNeeds, FIRST_TEAMS, lotNeeds, roundUp, wardrobeOf, wardrobes } from "./wardrobes";
import { gearOfOutfit, needsOf, paintFor, type Outfit } from "./wear";

describe("the fixed wardrobes of the players' paint", () => {
  const all = wardrobes();
  it("are four, smallest first, and the biggest holds the others", () => {
    expect(all).toHaveLength(4);
    for (let i = 1; i < all.length; i++) expect(all[i]!.length).toBeGreaterThanOrEqual(all[i - 1]!.length);
    for (const w of all) for (const k of w) expect(all[3]).toContain(k);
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
    // The first teams he meets on the courts share the smallest, and football never drags the courts' along.
    for (const t of PARK_TEAMS.slice(0, FIRST_TEAMS)) expect(wardrobeOf(courtNeeds(t.id)).at).toBe(0);
    expect(new Set(PARK_TEAMS.map((t) => wardrobeOf(courtNeeds(t.id)).at)).size).toBeLessThanOrEqual(2);
    expect(new Set(FOOTBALL_TEAMS.map((t) => wardrobeOf(lotNeeds(t.id)).at)).size).toBe(1);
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
        // (At the most the first teams' and all the teams' on the courts; one in the Lot.)
        expect(keys.size).toBeLessThanOrEqual(teams === PARK_TEAMS ? 2 : 1);
        for (const t of teams) for (const k of his) expect(roundUp([...needs(t.id), ...his])).toContain(k);
      }
    }
  });
  it("leave a game where nobody is dressed without any clothes in the paint", () => {
    expect(roundUp([])).toEqual([]);
  });
});
