import { describe, expect, it } from "vitest";
import { ARCADE } from "@/components/rebuild/athlete/arcade-moves-data";
import { likeOf } from "@/components/rebuild/athlete/packs";
import { PACKS } from "@/components/rebuild/athlete/packs/index";
import * as A from "./acts2";

const known = new Set([...Object.keys(ARCADE), ...Object.entries(PACKS).flatMap(([p, x]) => (p.startsWith("nba-") ? Object.keys(x.like) : []))]);
const lists = { WAITS: A.WAITS, OFF_GUARD: A.OFF_GUARD, DEAD: A.DEAD, GUARDS: A.GUARDS } as const;

describe("the catalogue's other moves", () => {
  it("are all there, each with a core move to stand in for it", () => {
    for (const l of [...Object.values(lists), A.SLIDES, ...Object.values(A.POOLS)]) for (const id of l) expect(known.has(id) && !!ARCADE[likeOf(id, "nba")], id).toBe(true);
  });
  it("never have two of the five standing alike, nor one man the same way twice running", () => {
    for (const [name, l] of Object.entries(lists)) {
      expect(new Set(l).size, name).toBe(l.length);
      const was = ["", "", "", "", ""];
      for (let n = 0; n < 12000; n += 7) {
        const now = [0, 1, 2, 3, 4].map((p) => A.turn(l, p, n, 230));
        expect(new Set(now).size, `${name} ${n}`).toBe(5);
        // One at a time.
        expect(now.filter((x, i) => n && x !== was[i]).length, `${name} ${n}`).toBeLessThan(2);
        now.forEach((x, i) => (was[i] = x));
      }
      const seen: string[] = [];
      for (let n = 0; n < 12000; n++) { const x = A.turn(l, 3, n, 230); if (x !== seen.at(-1)) seen.push(x); }
      expect(new Set(seen).size, name).toBe(l.length);
    }
  });
  it("aren't done twice running, and are the same on both phones", () => {
    for (const p of Object.keys(A.POOLS) as A.Pool[]) {
      let last = "";
      for (let n = 0; n < 400; n++) {
        const m = A.oneOf(p, "him", n * 37, last);
        expect(m).not.toBe(last);
        expect(A.oneOf(p, "him", n * 37, last)).toBe(m);
        last = m;
      }
    }
  });
});
