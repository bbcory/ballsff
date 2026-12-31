import { describe, expect, it } from "vitest";
import { forceArcade } from "@/lib/rebuild/arcade";
import { FIX } from "../../fixes";
import { carried, twelve } from "./college";
import { makeRoster } from "./roster";
import type { ColState } from "./state";

describe("school football mends", () => {
  it("high school: freshmen to seniors, boys' sizes, the same names and ratings", () => {
    forceArcade(true);
    FIX.sizes = false;
    const was = makeRoster(7, "hs:T", 55, "hs", 2027);
    FIX.sizes = true;
    const all = Array.from({ length: 20 }, (_, i) => makeRoster(i, "hs:T", 55, "hs", 2027)).flat();
    const now = makeRoster(7, "hs:T", 55, "hs", 2027);
    FIX.sizes = true;
    forceArcade(false);
    expect(now.map((x) => [x.id, x.n, x.ovr])).toEqual(was.map((x) => [x.id, x.n, x.ovr]));
    expect([...new Set(all.map((x) => x.age))].sort()).toEqual([15, 16, 17, 18]);
    for (const x of all) if (["OT", "IOL", "IDL"].includes(x.p)) expect(x.wt >= 230 && x.wt <= 300).toBe(true);
    expect(Math.max(...all.map((x) => x.ht))).toBeLessThanOrEqual(78);
  });

  it("college: last year's men come back until they are done, and the room stays the same size", () => {
    const old = makeRoster(7, "X:2027", 70, "college", 2027), fresh = makeRoster(7, "X:2028", 70, "college", 2028);
    const prev = { ab: "X", rival: "X-rival", roster: old } as unknown as ColState;
    const now = carried(prev, fresh, 7, 2028);
    expect(now.length).toBe(fresh.length);
    const stayed = old.filter((x) => x.exp < 3);
    for (const x of stayed) expect(now.find((y) => y.id === x.id)?.exp).toBe(x.exp + 1);
    for (const x of old.filter((x) => x.exp >= 4)) expect(now.some((y) => y.id === x.id)).toBe(false);
    expect(new Set(now.map((x) => x.j)).size).toBe(now.length);
  });

  it("college: twelve games, six at home", () => {
    for (let s = 0; s < 40; s++) {
      const games = twelve(s, "UGA", 2028, {}, []);
      expect(games.length).toBe(12);
      expect(games.filter((g) => g.home).length).toBe(6);
    }
  });
});
