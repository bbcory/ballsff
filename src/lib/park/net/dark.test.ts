import { describe, expect, it } from "vitest";
import { BothFields, DARK, DarkWait } from "./dark";

describe("the other phone's field is still loading", () => {
  it("it is waited for while it says so, and no longer", () => {
    const d = new DarkWait();
    expect(d.waits(0)).toBe(false);
    d.heard(100);
    expect([d.waits(100), d.waits(100 + DARK.fresh - 1), d.waits(100 + DARK.fresh)]).toEqual([true, true, false]);
    d.heard(2000), d.heard(2050, false);
    expect(d.waits(2060)).toBe(false);
  });
  it("a phone that says it for ever is waited for one minute in all, with pauses in between too", () => {
    const d = new DarkWait();
    let waited = 0;
    // (The first word comes at seven seconds.)
    for (let t = 1000; t < 400_000; t += 100) {
      if (Math.floor(t / 7000) % 3) d.heard(t);
      if (d.waits(t)) waited = t - 7000;
    }
    expect(waited).toBeLessThan(DARK.most);
    expect(waited).toBeGreaterThan(DARK.most - 9000);
  });
  it("an older phone never says it: nothing waits", () => {
    const f = new BothFields(0);
    f.here = true;
    expect([f.stands(10), f.snap(10), f.due(20)]).toEqual([false, true, false]);
  });
  it("a snap is kept until he can see, and made once; also when the other phone goes on for ever, or goes away", () => {
    const f = new BothFields(0);
    f.here = true;
    f.far.heard(100);
    expect([f.stands(150), f.snap(200), f.due(300)]).toEqual([true, false, false]);
    // (Gone: no word any more.)
    expect([f.due(100 + DARK.fresh), f.due(100 + DARK.fresh + 1), f.stands(5000)]).toEqual([true, false, false]);
    const g = new BothFields(0);
    g.here = true;
    let at = -1;
    g.far.heard(0), g.snap(10);
    for (let t = 0; t < 100_000 && at < 0; t += 300) (g.far.heard(t), g.due(t) && (at = t));
    expect(at).toBeGreaterThanOrEqual(DARK.most);
    expect(at).toBeLessThan(DARK.most + 400);
  });
  it("a phone drops the picture in the middle of the game: waited for again, three times in one game at the most", () => {
    const f = new BothFields(0), far = new DarkWait();
    f.here = true;
    far.heard(0), far.heard(3000);
    const waited: boolean[] = [];
    for (const t of [200_000, 400_000, 600_000]) {
      f.gone(t), far.heard(t);
      waited.push(f.stands(t + 100), far.waits(t + 100));
      expect(f.stands(t + DARK.most)).toBe(false);
      f.here = true;
    }
    expect(waited).toEqual([true, true, true, true, false, false]);
  });
  it("this phone's own field never comes: after a minute the game goes on here as well", () => {
    const f = new BothFields(5000);
    expect([f.stands(6000), f.stands(5000 + DARK.most)]).toEqual([true, false]);
  });
});
