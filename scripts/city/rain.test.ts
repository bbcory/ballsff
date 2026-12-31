import { describe, expect, it } from "vitest";
import { beginsIn, EVERY, LONG, setWeather, weather, weatherAt } from "./rain";

describe("the showers of the town", () => {
  it("come once in every nine minutes, never as he arrives, and are over in good time", () => {
    for (const seed of [1, 7, 29_000_123])
      for (let k = 0; k < 12; k++) {
        const a = beginsIn(k, seed) - k * EVERY;
        expect(a).toBeGreaterThanOrEqual(150);
        // (Dry again before the next stretch begins, so nothing jumps there.)
        expect(a + LONG + 120).toBeLessThan(EVERY);
      }
    expect(weatherAt(0, 5)).toEqual({ fall: 0, soak: 0, gray: 0 });
  });
  it("go gray first, then rain, then the road stays wet", () => {
    const b = beginsIn(0, 3);
    expect(weatherAt(b - 1, 3).gray).toBeGreaterThan(0.8);
    expect(weatherAt(b - 1, 3).fall).toBe(0);
    expect(weatherAt(b + 40, 3)).toEqual({ fall: 1, soak: 1, gray: 1 });
    expect(weatherAt(b + LONG + 1, 3).fall).toBe(0);
    expect(weatherAt(b + LONG + 1, 3).soak).toBe(1);
  });
  it("never jump: at most a tenth in half a second", () => {
    let was = weatherAt(0, 9);
    for (let s = 0; s < EVERY * 3; s += 0.5) {
      const w = weatherAt(s, 9);
      for (const k of ["fall", "soak", "gray"] as const) expect(Math.abs(w[k] - was[k])).toBeLessThan(0.1);
      was = w;
    }
  });
  it("do not begin on a phone that has trouble, but one that has begun ends as it should", () => {
    setWeather({ fall: 0, soak: 0, gray: 0 });
    setWeather({ fall: 1, soak: 1, gray: 1 });
    weather.weak = true;
    setWeather({ fall: 0.5, soak: 1, gray: 1 });
    expect(weather.fall.value).toBe(0.5);
    setWeather({ fall: 0, soak: 0, gray: 0 });
    setWeather({ fall: 1, soak: 1, gray: 1 });
    expect(weather.fall.value).toBe(0);
    weather.weak = false;
  });
});
