import { describe, expect, it } from "vitest";
import { DAY_LONG, hourAt, lookAt, plain } from "./town-day";

describe("the town's own day", () => {
  it("a whole one takes twenty minutes", () => {
    expect(DAY_LONG).toBe(1200);
    expect(hourAt(0, 10)).toBe(10);
    expect(hourAt(1200, 10)).toBeCloseTo(10, 9);
    expect(hourAt(700, 10)).toBeCloseTo(0, 9);
  });
  it("noon and midnight are the two looks as they were made", () => {
    expect(plain(false)).toMatchObject({ n: 0, lamps: 0, tint: [1, 1, 1], sun: 1, glow: 0 });
    expect(plain(true)).toMatchObject({ n: 1, lamps: 1, sun: 0, glow: 0 });
  });
  it("no jump anywhere, midnight included: in a tenth of a second of play nothing moves by more than a hundredth", () => {
    const flat = (h: number) => { const l = lookAt(h); return [l.n, l.lamps, l.sun, l.glow, ...l.tint]; };
    let most = 0;
    for (let i = 0; i < 12_000; i++) {
      const [a, b] = [flat(hourAt(i / 10, 0)), flat(hourAt((i + 1) / 10, 0))];
      a.forEach((v, k) => (most = Math.max(most, Math.abs(v - b[k]!))));
    }
    expect(most).toBeLessThan(0.01);
  });
  it("evening goes one way: the sun sinks, lamps come on before it is dark; in the morning they go out before it is day", () => {
    for (let h = 16; h < 23; h += 0.05) {
      const [a, b] = [lookAt(h), lookAt(h + 0.05)];
      expect(b.n).toBeGreaterThanOrEqual(a.n);
      expect(b.lamps).toBeGreaterThanOrEqual(a.lamps);
      expect(b.sun).toBeLessThanOrEqual(a.sun);
    }
    expect(lookAt(19.9).lamps).toBeGreaterThan(lookAt(19.9).n);
    expect(lookAt(6.1).lamps).toBeLessThan(lookAt(6.1).n);
    // (Neither passage lasts longer than three minutes of play, nor less than one.)
    const secs = (a: number, b: number) => ((b - a) / 24) * DAY_LONG;
    for (const s of [secs(17, 21), secs(5, 8.6)]) expect(s).toBeGreaterThan(60), expect(s).toBeLessThan(210);
  });
});
