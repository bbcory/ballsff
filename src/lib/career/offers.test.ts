import { describe, expect, it } from "vitest";
import { didOf, offersBy, starsOver } from "./prospect";

describe("school offers, the new rule", () => {
  it("what he did counts: big weeks make a five-star, quiet ones don't, one bad night is forgiven", () => {
    const huge = { q: -0.3, clean: false, did: didOf("nfl", "QB", { pyd: 500, ptd: 7 }), won: true };
    const plain = { q: 0, clean: false, did: 0, won: true };
    const bad = { q: -0.8, clean: false, did: -0.8, won: false };
    expect(starsOver([huge, huge])).toBeGreaterThanOrEqual(4.4);
    expect(starsOver([huge, huge, huge, huge, bad])).toBe(starsOver([huge, huge, huge, huge]));
    expect(starsOver([huge, huge, huge, huge, bad])).toBeGreaterThanOrEqual(4.5);
    expect(Math.round(starsOver([plain, plain, plain, plain, plain]))).toBe(3);
    expect(Math.round(starsOver([bad, bad, bad, bad, bad]))).toBe(2);
    expect([offersBy(5, 5, 5), offersBy(4, 5, 5), offersBy(3, 5, 5), offersBy(2, 5, 5), offersBy(5, 0, 5)]).toEqual([28, 16, 6, 2, 0]);
    expect(offersBy(5, 1, 5)).toBeLessThan(offersBy(5, 3, 5));
  });
});

describe("how many offers scatters", () => {
  it("five stars: 20 to 35 over a full season, four stars 10 to 20, and a part season gives less", () => {
    expect([offersBy(5, 5, 5, -1), offersBy(5, 5, 5), offersBy(5, 5, 5, 1)]).toEqual([20, 28, 35]);
    expect([offersBy(4, 5, 5, -1), offersBy(4, 5, 5, 1)]).toEqual([10, 20]);
    expect(offersBy(5, 1, 5, 1)).toBeLessThan(20);
    expect(offersBy(2, 5, 5, -1)).toBe(offersBy(2, 5, 5, 1));
  });
});
