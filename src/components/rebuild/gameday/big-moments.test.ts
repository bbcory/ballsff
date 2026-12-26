import { beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("../athlete/football-set", async (real) => ({ ...(await real<object>()), arcadeFootball: () => true }));
vi.mock("../athlete/packs", async (real) => ({ ...(await real<object>()), has: () => true }));
let big: typeof import("./big-moments");
beforeAll(async () => {
  big = await import("./big-moments");
});
const man = (wt: number, seed: number) => ({ seed, wt, agi: 75, pow: 75 });
const KINDS = ["sack", "broken", "fourth", "strip", "pick"] as const;

describe("a big moment on defense", () => {
  it("never looks like the one before it, whoever made that one", () => {
    let before: string | undefined;
    for (let n = 0; n < 400; n++) {
      const id = big.big3(man([190, 240, 310][n % 3]!, 100 + n * 7), n * 131, undefined, KINDS[n % 5]!, before)!;
      expect(id).not.toBe(before);
      before = id;
    }
  });
  it("fits who he is: no sack of potatoes for a corner, no window to wipe for a tackle", () => {
    for (let n = 0; n < 300; n++) {
      expect(big.big3(man(190, n), n * 37, undefined, "sack", undefined)).not.toBe("bmSack");
      expect(big.big3(man(310, n), n * 37, undefined, "broken", undefined)).not.toBe("bmWipe");
    }
  });
  it("has at least three for everybody in every kind of moment, and the same choice every time", () => {
    for (const k of KINDS)
      for (const wt of [190, 240, 310]) {
        const seen = new Set<string>();
        for (let n = 0; n < 200; n++) {
          const id = big.big3(man(wt, n * 13), n * 91, undefined, k, undefined)!;
          expect(big.big3(man(wt, n * 13), n * 91, undefined, k, undefined)).toBe(id);
          expect(big.bigOnes(k)).toContain(id);
          seen.add(id);
        }
        expect(seen.size, `${k} ${wt}`).toBeGreaterThanOrEqual(3);
      }
  });
});
