import { describe, expect, it } from "vitest";
import { standApart, WIDE } from "./stand-apart";

const gap = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
describe("nobody stands inside anybody after a tackle", () => {
  it("puts three on one spot a man's width apart from each other and from the one who lies", () => {
    const lying = [{ x: 20, y: 30 }], movers = [{ x: 20, y: 30 }, { x: 20.1, y: 30 }, { x: 19.9, y: 30.2 }];
    const at = standApart(lying, movers).map(([dx, dy], i) => ({ x: movers[i]!.x + dx, y: movers[i]!.y + dy }));
    const all = [...lying, ...at];
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) expect(gap(all[i]!, all[j]!), `${i} ${j}`).toBeGreaterThan(WIDE - 0.05);
  });
  it("leaves whoever is clear of it all where he is", () => {
    expect(standApart([{ x: 20, y: 30 }], [{ x: 24, y: 30 }])).toEqual([[0, 0]]);
  });
});
