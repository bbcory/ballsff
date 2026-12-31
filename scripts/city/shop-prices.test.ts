import { describe, expect, it } from "vitest";
import { RACKS } from "./drip-shop";
import { PAIRS } from "./shoe-wall";

describe("what things cost in BB Coins", () => {
  it("follows the approved table: hat and slides 90, tee 120, legs 180, shoes 240 to 420, hoodie 360, jacket 840", () => {
    const tees = RACKS[0]!.pieces.map((p) => [p.set.top, p.coins]);
    for (const [top, coins] of tees) expect(coins).toBe(top === "jacket" ? 840 : top === "hoodie" ? 360 : 120);
    for (const p of RACKS[1]!.pieces) expect(p.coins).toBe(180);
    for (const p of [...RACKS[2]!.pieces, ...PAIRS]) {
      if (p.set.shoes === "slides") expect(p.coins).toBe(90);
      else {
        expect(p.coins, p.name).toBeGreaterThanOrEqual(240);
        expect(p.coins, p.name).toBeLessThanOrEqual(420);
      }
    }
  });
});
