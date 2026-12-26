import { describe, expect, it } from "vitest";
import cheer from "@/components/rebuild/athlete/packs/nfl-cheer";
import { bringDown, danceOf, DANCES, MORE, SHORT } from "./run-after";

describe("after the catch", () => {
  it("brings him down from where the corner is, never the same way twice running", () => {
    for (const from of [Math.PI, 2.5, -2.5]) expect(SHORT.behind.map((x) => x.id as string)).toContain(bringDown(from, undefined).id);
    for (const from of [1.4, -1.2]) expect(SHORT.side.map((x) => x.id as string)).toContain(bringDown(from, undefined).id);
    for (const from of [0, 0.6, -0.6]) expect(SHORT.front.map((x) => x.id as string)).toContain(bringDown(from, undefined).id);
    let last: string | undefined;
    for (let i = 0; i < 10; i++) {
      const id = bringDown(i % 3 ? Math.PI : 1.3, last).id;
      expect(id).not.toBe(last);
      last = id;
    }
  });
  it("has four for the side, where most come from, and shows them all", () => {
    const seen = new Set<string>();
    let last: string | undefined;
    for (let i = 0; i < 12; i++) seen.add((last = bringDown(1.4, last, i).id));
    expect(seen.size).toBe(SHORT.side.length);
  });
  it("falls over the line with the ball out in front of him", () => {
    expect([bringDown(2.8, "tkOver", 3, true).id, bringDown(-1.4, undefined, 0, true).id, bringDown(0.2, undefined, 0, true).id]).toEqual(["tkOver", "tkOver", "tkFwd"]);
  });
  it("is turned over for the other side", () => {
    expect([bringDown(1.3, undefined).flip, bringDown(-1.3, undefined).flip]).toEqual([true, false]);
  });
  it("everybody keeps his own dance", () => {
    expect(danceOf(4711)).toBe(danceOf(4711));
    // (Each touchdown of a go has another one, and the biggest is only for all four.)
    for (let s = 0; s < 40; s++) {
      const go = [1, 2, 3, 4].map((n) => danceOf(s, n));
      expect(new Set(go).size).toBe(4);
      expect(go.indexOf(MORE.all)).toBe(3);
      expect(danceOf(s)).toBe(go[0]);
    }
    for (const id of [...MORE.second, ...MORE.third, MORE.all]) expect(cheer.like).toHaveProperty(id);
    expect(new Set(Array.from({ length: 40 }, (_, i) => danceOf(i))).size).toBe(DANCES.length);
  });
});
