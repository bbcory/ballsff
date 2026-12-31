import { describe, expect, it } from "vitest";
import { DAY_LONG, hourAt, lookAt, pace, plain, shadeTint, sunAt } from "./town-day";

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
  it("the sun's direction: the street's own at noon, down at the hills in the evening, and its shadow is gone before it is", () => {
    const SUN: [number, number, number] = [0.5, 0.27, -0.83], long = Math.hypot(...SUN);
    sunAt(lookAt(12), SUN).to.forEach((v, i) => expect(v).toBeCloseTo(SUN[i]! / long, 6));
    expect(sunAt(lookAt(12), SUN).much).toBe(1);
    expect(sunAt(lookAt(19), SUN).to[1]).toBeLessThan(0.12);
    expect(sunAt(lookAt(20), SUN).much).toBe(0);
    expect(sunAt(lookAt(0), SUN).much).toBe(0);
    // (No jump of the shadow in a tenth of a second.)
    for (let h = 0; h < 24; h += 24 / 12000) expect(Math.abs(sunAt(lookAt(h + 24 / 12000), SUN).much - sunAt(lookAt(h), SUN).much)).toBeLessThan(0.02);
  });
  it("lets the golden hour last, and nothing else", () => {
    let [h, secs] = [17, 0];
    while (h < 19.8) (h = hourAt(0.1 * pace(h), h)), (secs += 0.1);
    expect(secs).toBeGreaterThan(210);
    expect(secs).toBeLessThan(260);
    for (const q of [0, 6, 12, 16, 20.5]) expect(pace(q)).toBe(1);
  });
  it("gives the sunrise its moment: rose first, then gold and low, and the plain day by half past nine", () => {
    const [rose, gold] = [lookAt(6.2), lookAt(7.3)];
    expect([rose.glow, rose.rise! < 0.5, rose.tint[0] > rose.tint[1], rose.tint[2] > rose.tint[1] * 0.8]).toEqual([1, true, true, true]);
    expect([gold.glow, gold.rise, gold.tint[1] > gold.tint[2] * 1.3, gold.sun < 0.55]).toEqual([1, 1, true, true]);
    expect(lookAt(9.5)).toMatchObject({ glow: 0, tint: [1, 1, 1] });
    expect(lookAt(18.8).rise).toBe(0);
  });
  it("keeps the evening's gold for what the sun reaches: the shade is cool, and by day and night as it was", () => {
    const l = lookAt(18.6), cool = shadeTint(l);
    expect(l.tint[0] / l.tint[2]).toBeGreaterThan(1.6);
    expect(cool[2]).toBeGreaterThan(cool[0]);
    for (const h of [0, 12, 16]) expect(shadeTint(lookAt(h))).toEqual(lookAt(h).tint);
    for (let h = 0; h < 24; h += 0.002) shadeTint(lookAt(h)).forEach((v, i) => expect(Math.abs(v - shadeTint(lookAt(h + 0.002))[i]!)).toBeLessThan(0.01));
  });
});
