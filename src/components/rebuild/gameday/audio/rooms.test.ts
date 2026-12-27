import { describe, expect, it } from "vitest";
import { dice, RATE } from "./bodies";
import * as M from "./room-makers";
import { gymHum, roomSound } from "./rooms";

const all = {
  slide: M.slide,
  tear: M.tear,
  flip: M.flip,
  shoeOn: M.shoeOn,
  cape: M.cape,
  clippers: M.clippers,
  snips: M.snips,
  phone: M.phone,
  knock: M.knock,
  roomDoor: M.roomDoor,
};
describe("the rooms' sounds", () => {
  it("are all sound, none broken, none ending with a click, each take its own", () => {
    for (const [name, m] of Object.entries(all)) {
      const [a, b] = [m(dice(7)), m(dice(38))];
      const top = a.reduce((x, v) => Math.max(x, Number.isFinite(v) ? Math.abs(v) : 99), 0);
      expect(top, name).toBeCloseTo(0.9, 5);
      expect(Math.abs(a[a.length - 1]!), name).toBeLessThan(0.02);
      expect(a.length !== b.length || a.some((v, i) => Math.abs(v - b[i]!) > 0.02), name).toBe(
        true,
      );
    }
  });
  it("the gym's hum goes round without a seam", () => {
    const o = M.hum(dice(3));
    const jumps = Array.from({ length: 4000 }, (_, i) => Math.abs(o[i * 7 + 1]! - o[i * 7]!)).sort(
      (a, b) => a - b,
    );
    expect(Math.abs(o[0]! - o[o.length - 1]!)).toBeLessThanOrEqual(jumps[3960]! * 1.5 + 0.01);
    expect(o.length / RATE).toBeGreaterThan(5);
  });
  it("where there is no sound the calls do nothing", () => {
    expect(() => (roomSound("tear"), gymHum()())).not.toThrow();
  });
});
