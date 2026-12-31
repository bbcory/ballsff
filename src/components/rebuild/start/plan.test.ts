import { describe, expect, it } from "vitest";
import { cornersAt, sizeOf, spotOf, T, WORDS } from "./plan";

const PHONES = [[390, 844], [375, 667], [320, 568], [360, 740], [430, 932], [820, 1180]] as const;

describe("the start of a game", () => {
  it("no team leaves the glass or meets the other while the phone is turned, on any phone, either way", () => {
    for (const [w, h] of PHONES)
      for (const way of [1, -1] as const)
        for (let k = 0; k <= 1.001; k += 0.05) {
          const grow = 1 + 0.06 * Math.sin(Math.PI * k), a = cornersAt({ w, h }, true, way, k, grow), b = cornersAt({ w, h }, false, way, k, grow);
          for (const [x, y] of [...a, ...b]) {
            expect(x, `${w}x${h} ${way} ${k.toFixed(2)}`).toBeGreaterThanOrEqual(0);
            expect(x).toBeLessThanOrEqual(w);
            expect(y).toBeGreaterThanOrEqual(0);
            expect(y).toBeLessThanOrEqual(h);
          }
          expect(Math.max(...a.map((p) => p[1]))).toBeLessThan(Math.min(...b.map((p) => p[1])));
        }
  });
  it("sideways they are clear of the words above and below", () => {
    for (const [w, h] of PHONES) {
      const s = spotOf({ w, h }, true, true, 1), half = sizeOf({ w, h }) / 2;
      expect(w - (s.x + half)).toBeGreaterThanOrEqual(WORDS.top - 1);
      expect(s.x - half).toBeGreaterThanOrEqual(WORDS.bottom - 1);
    }
  });
  it("on a screen that lies already nothing turns", () => expect(spotOf({ w: 844, h: 390 }, true, true, 1)).toEqual(spotOf({ w: 844, h: 390 }, true, false, 1)));
  it("somebody who knows it is in the game a second and a half after the tap", () => expect(T.in + T.turn + T.open).toBeLessThanOrEqual(1500));
});
