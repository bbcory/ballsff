import { describe, expect, it } from "vitest";
import { paintSurface, SIZE, SURFACES, TILE } from "./surface";

describe("the kit of materials", () => {
  it("stays under 24 MB on the graphics chip, mipmaps and both pictures", () => {
    expect((SIZE * SIZE * 4 * 2 * SURFACES.length * 4) / 3).toBeLessThan(24 * 1024 * 1024);
  });
  it("comes round without a seam: the two edges differ no more than two neighbours do", () => {
    const n = 128;
    for (const s of SURFACES) {
      const { colour } = paintSurface(s, n);
      const at = (x: number, y: number) => colour[(y * n + x) * 4]!;
      // (The mean step from one line of dots to the next, and from the last back to the first. A joint is a big step too: the seam may
      // be one of those, but no bigger than the biggest inside.)
      const across = (i: number, j: number) => Array.from({ length: n }, (_, y) => Math.abs(at(i, y) - at(j, y))).reduce((p, q) => p + q);
      const up = (i: number, j: number) => Array.from({ length: n }, (_, x) => Math.abs(at(x, i) - at(x, j))).reduce((p, q) => p + q);
      const inside = (step: typeof across) => Math.max(...Array.from({ length: n - 1 }, (_, i) => step(i, i + 1)));
      expect(across(n - 1, 0), s).toBeLessThanOrEqual(inside(across) * 1.1);
      expect(up(n - 1, 0), s).toBeLessThanOrEqual(inside(up) * 1.1);
      expect(TILE[s]).toBeGreaterThan(0);
    }
  }, 30000);
});
