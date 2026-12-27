import { describe, expect, it } from "vitest";
import { STREET_VOICES, saysNext } from "@/lib/city/says";
import { HEAR, SAY_AT, SAY_IN_SHOP, fresh, hear, tapped } from "./says-at";
import { BOUNDS } from "./walk-map";
import { SHOP } from "./drip-shop";

describe("who says something as he walks by", () => {
  it("calls out once as he comes near, then leaves a small mark to tap", () => {
    let h = hear(fresh(), 30, 0, false);
    expect(h.show).toBe("none");
    h = hear(h, 8, 1, false);
    expect([h.show, h.turn]).toEqual(["pass", 0]);
    h = hear(h, 5, 2, false);
    expect(h.show).toBe("pass");
    h = hear(h, 5, 1 + HEAR.pass + 0.1, false);
    expect(h.show).toBe("chip");
    h = hear(h, 12, 9, false);
    expect(h.show).toBe("chip");
  });
  it("says more when tapped, for a while, and stops when he goes", () => {
    let h = hear(fresh(), 8, 1, false);
    h = tapped(h, 2);
    expect(h.show).toBe("tap");
    h = hear(h, 8, 2 + HEAR.tap + 0.1, false);
    expect(h.show).toBe("chip");
    h = hear(h, 20, 12, false);
    expect([h.show, h.near]).toEqual(["none", false]);
    expect(tapped(h, 13).show).toBe("none");
  });
  it("does not call out over somebody else, and says the other line the next time by", () => {
    let h = hear(fresh(), 8, 1, true);
    expect(h.show).toBe("chip");
    h = hear(hear(h, 20, 2, false), 8, 3, false);
    expect([h.show, h.turn]).toEqual(["pass", 1]);
    expect(saysNext("city-lou", { night: false }, "pass", 0)).not.toBe(saysNext("city-lou", { night: false }, "pass", 1));
  });
  it("has a place for everybody who is not one of the street's full people, where he can come near", () => {
    const full = ["city-lou", "city-pell", "city-junie", "city-amos", "city-renata", "city-moe", "city-dee", "city-dad"];
    for (const v of STREET_VOICES) expect(full.includes(v.id) || v.id in SAY_AT || v.id in SAY_IN_SHOP).toBe(true);
    for (const [x, , z] of Object.values(SAY_AT)) {
      expect(x).toBeGreaterThan(BOUNDS.x0 - HEAR.near / 2);
      expect(x).toBeLessThan(BOUNDS.x1 + HEAR.near / 2);
      expect(z).toBeGreaterThan(BOUNDS.z0);
    }
    for (const [x, , z] of Object.values(SAY_IN_SHOP)) expect(x > SHOP.bounds.x0 && x < SHOP.bounds.x1 && z > SHOP.bounds.z0).toBe(true);
  });
});
