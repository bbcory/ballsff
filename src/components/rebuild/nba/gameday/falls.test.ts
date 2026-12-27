import { describe, expect, it } from "vitest";
import { QUICK } from "@/lib/park/game/rules";
import pack from "@/components/rebuild/athlete/packs/nba-falls";
import more from "@/components/rebuild/athlete/packs/nba-falls2";
import { downToo, DUNKED, type Falls, fallAt, fallOf, FALLS } from "./falls";

describe("falls", () => {
  const M = [0, 7, 12, 30, 42];
  it("shows the first frame at once and the last as he is let go, and never goes back", () => {
    for (const T of [30, 40, 62, 74, 106, 200]) {
      expect(fallAt(M, 0, T)).toBe(0);
      expect(fallAt(M, T, T)).toBeCloseTo(42);
      let was = 0;
      for (let k = 0; k <= T; k++) {
        const f = fallAt(M, k, T);
        expect(f).toBeGreaterThanOrEqual(was - 1e-9);
        was = f;
      }
    }
  });
  it("is down as soon as the game says so and gets up in the last 24 steps", () => {
    for (const T of [74, 106]) {
      expect(fallAt(M, 14, T)).toBeCloseTo(7);
      expect(fallAt(M, T - 24, T)).toBeCloseTo(30);
    }
  });
  it("leaves out one that isn't here, and does with the only one there is", () => {
    for (let n = 0; n < 40; n++) expect(fallOf("flat", "p1", n, "pf_star", (x) => x === "pf_star")).toBe("pf_star");
    expect(FALLS.flat).toContain(fallOf("flat", "p1", 1, "", () => false));
  });
  it("has more than one of each, all in the pack, and nobody falls the same way twice running", () => {
    for (const how of Object.keys(FALLS) as Falls[]) {
      expect(FALLS[how].length).toBeGreaterThan(1);
      for (const id of FALLS[how]) expect([...Object.keys(pack.like), ...Object.keys(more.like)]).toContain(id);
      let last = "";
      for (let n = 0; n < 60; n++) {
        const id = fallOf(how, "p1", n, last);
        expect(id).not.toBe(last);
        last = id;
      }
    }
  });
  it("dunked on, he goes down too, unless he has to bring the ball up, and is back before it can be live", () => {
    const check = { top: 3, gets: 4 };
    expect(downToo(5, check, false)).toBe(true);
    for (const who of [3, 4, undefined]) expect(downToo(who, check, false)).toBe(false);
    expect(downToo(5, check, true)).toBe(false);
    expect(downToo(5, null, false)).toBe(false);
    // (The rules: 48 steps for a dunk to be seen, 56 for the exchange, and what the walk takes on top.)
    expect(DUNKED.T + DUNKED.back * 60).toBeLessThan(QUICK.dunk + QUICK.give + QUICK.ready);
  });
});
