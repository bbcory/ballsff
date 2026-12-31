import { describe, expect, it } from "vitest";
import { beat, best } from "./best";

const phone = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};

describe("best scores in the street", () => {
  it("keeps only what beats the best, one for each game", () => {
    const p = phone();
    expect(best("catch", p)).toBe(0);
    expect(beat("catch", 0, p)).toBe(false);
    expect(beat("catch", 3, p)).toBe(true);
    expect(beat("catch", 3, p)).toBe(false);
    expect(beat("catch", 2, p)).toBe(false);
    expect(beat("board", 2, p)).toBe(true);
    expect([best("catch", p), best("board", p), best("basket", p)]).toEqual([3, 2, 0]);
  });
  it("starts at none on a phone that holds nonsense, and never throws on one that keeps nothing", () => {
    const p = phone();
    p.setItem("bb.city.best", "{oh");
    expect(best("basket", p)).toBe(0);
    const no = { ...phone(), setItem: () => { throw new Error("full"); } };
    expect(beat("basket", 4, no)).toBe(false);
  });
});

describe("the skateboard's best line", () => {
  it("says it once, when a line of three or more ends as the best", async () => {
    const { bestLine } = await import("./board-keep");
    const said: string[] = [];
    let top = 0;
    const follow = bestLine((w) => void said.push(w), (n) => (n > top ? ((top = n), true) : false));
    for (const line of [1, 2, 0, 1, 2, 3, 4, 0, 0, 1, 2, 3, 0]) follow(line);
    expect(said).toEqual(["Your best line: 4"]);
  });
});
