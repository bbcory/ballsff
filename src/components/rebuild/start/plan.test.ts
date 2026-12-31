import { describe, expect, it } from "vitest";
import { cornersAt, lettersOf, objectAt, sizeOf, spotOf, T, WORDS } from "./plan";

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
      const s = spotOf({ w, h }, true, true, 1), size = sizeOf({ w, h });
      // (The name and its line end a little over four tenths of the square under its middle.)
      expect(s.x - 0.42 * size).toBeGreaterThanOrEqual(WORDS.bottom - 12);
    }
  });
  it("the helmets, grown, stay whole on the glass and apart all the way round", () => {
    for (const [w, h] of PHONES)
      for (const way of [1, -1] as const)
        for (let k = 0; k <= 1.001; k += 0.05) {
          const [a, b] = [objectAt({ w, h }, true, way, k), objectAt({ w, h }, false, way, k)];
          for (const o of [a, b]) {
            expect(Math.min(o.x, w - o.x) - o.half, `${w}x${h} ${way} ${k.toFixed(2)}`).toBeGreaterThanOrEqual(3);
            expect(Math.min(o.y, h - o.y) - o.half, `${w}x${h} ${way} ${k.toFixed(2)}`).toBeGreaterThanOrEqual(3);
          }
          expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(a.half + b.half);
        }
  });
  it("every school's letters fit their badge, wide ones too", () => {
    // (How wide the letters of that face are, of their size: the W is the widest.)
    const wide = (c: string) => (c === "W" || c === "M" ? 0.78 : c === "I" || c === "1" ? 0.32 : 0.56);
    for (const ab of ["NR", "LAK", "WWW", "TOWN", "MHSW", "WOMAN", "WESTMN", "MIDTOWN", "Longlastname"]) {
      const { text, size } = lettersOf(ab);
      expect([...text.toUpperCase()].reduce((n, c) => n + wide(c), 0) * size, ab).toBeLessThan(text.length > 3 && /^[WM]+$/.test(text) ? 6.2 : 5.9);
    }
    expect(lettersOf("LAK").size).toBe(2.5);
    expect(lettersOf("TOWN").size).toBeLessThan(2);
  });
  it("on a screen that lies already nothing turns", () => expect(spotOf({ w: 844, h: 390 }, true, true, 1)).toEqual(spotOf({ w: 844, h: 390 }, true, false, 1)));
  it("somebody who knows it is in the game a second and a half after the tap", () => expect(T.in + T.turn + T.open).toBeLessThanOrEqual(1500));
});
