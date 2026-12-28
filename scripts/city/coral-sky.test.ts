import { describe, expect, it } from "vitest";
import { cloudMap } from "./coral-sky";

describe("the sky over Coral Street", () => {
  const [w, h] = [384, 96], m = cloudMap(w, h), at = (x: number, y: number) => m[y * w + x]!;
  it("the clouds go round without a seam", () => {
    let [seam, inside] = [0, 0];
    for (let y = 8; y < h; y++) (seam = Math.max(seam, Math.abs(at(0, y) - at(w - 1, y)))), (inside = Math.max(inside, ...Array.from({ length: w - 1 }, (_, x) => Math.abs(at(x + 1, y) - at(x, y)))));
    expect(seam).toBeLessThanOrEqual(inside);
  });
  it("always the same ones, a third of the belt or less, none on the horizon", () => {
    expect(cloudMap(w, h)).toEqual(m);
    const belt = m.slice(w * 20, w * 60), much = belt.reduce((n, v) => n + (v > 0.6 * 255 ? 1 : 0), 0) / belt.length;
    expect(much).toBeGreaterThan(0.05);
    expect(much).toBeLessThan(0.36);
    expect(Math.max(...m.slice(0, w))).toBe(0);
  });
});
