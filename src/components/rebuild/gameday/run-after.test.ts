import { describe, expect, it } from "vitest";
import { bringDown, danceOf, DANCES, SHORT } from "./run-after";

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
  it("is turned over for the other side", () => {
    expect([bringDown(1.3, undefined).flip, bringDown(-1.3, undefined).flip]).toEqual([true, false]);
  });
  it("everybody keeps his own dance", () => {
    expect(danceOf(4711)).toBe(danceOf(4711));
    expect(new Set(Array.from({ length: 40 }, (_, i) => danceOf(i))).size).toBe(DANCES.length);
  });
});
