import { describe, expect, it } from "vitest";
import { STREET_VOICES, saysNext } from "@/lib/city/says";
import { CALM, HEAR, SAY_AT, SAY_IN_SHOP, talking, fresh, hear, offFace, placed, tapped } from "./says-at";
import { BOUNDS } from "./walk-map";
import { SHOP } from "./drip-shop";

describe("who says something as he walks by", () => {
  it("leaves a quiet stretch after a call, and a call nobody saw doesn't count", () => {
    const said = hear(fresh(), 5, 2, false);
    expect(talking([said], 3)).toBe(true);
    const after = hear(said, 5, 2 + HEAR.pass + 0.1, false);
    expect(talking([after], 2 + HEAR.pass + CALM - 0.1)).toBe(true);
    expect(talking([after], 2 + HEAR.pass + CALM + 0.1)).toBe(false);
    expect(talking([{ ...after, owes: true }], 7)).toBe(false);
    expect(talking([fresh()], 1)).toBe(false);
  });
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
  it("a line that shows goes away with one tap", () => {
    let h = tapped(hear(fresh(), 8, 1, false), 1.5);
    expect(h.show).toBe("chip");
    h = tapped(tapped(h, 2), 2.5);
    expect(h.show).toBe("chip");
  });
  it("hangs wholly on the screen, however far to the side its speaker stands", () => {
    for (const [W, H] of [[360, 640], [390, 844], [844, 390]] as const)
      for (const w of [30, 180, 240]) for (const x of [-400, 0, 20, W / 2, W, 2000]) for (const y of [-300, 40, 200, 3000]) {
        const [cx, foot] = placed(x, y, w, 70, W, H);
        expect(cx - w / 2).toBeGreaterThanOrEqual(8);
        expect(cx + w / 2).toBeLessThanOrEqual(W - 8);
        expect(foot - 70).toBeGreaterThanOrEqual(60);
        expect(foot).toBeLessThanOrEqual(H);
      }
  });
  it("says more when its mark is tapped, for a while, and stops when he goes", () => {
    let h = tapped(hear(fresh(), 8, 1, false), 1.5);
    h = tapped(h, 2);
    expect(h.show).toBe("tap");
    h = hear(h, 8, 2 + HEAR.tap + 0.1, false);
    expect(h.show).toBe("chip");
    h = hear(h, 30, 12, false);
    expect([h.show, h.near]).toEqual(["none", false]);
    expect(tapped(h, 13).show).toBe("none");
  });
  it("does not call out over somebody else, and says the other line the next time by", () => {
    let h = hear(fresh(), 8, 1, true);
    expect(h.show).toBe("chip");
    h = hear(hear(h, 30, 2, false), 8, 3, false);
    expect([h.show, h.turn]).toEqual(["pass", 1]);
    expect(saysNext("city-lou", { night: false }, "pass", 0)).not.toBe(saysNext("city-lou", { night: false }, "pass", 1));
  });
  it("calls out after all once it is quiet, if he is still by them, and only once", () => {
    let h = hear(fresh(), 8, 1, true);
    h = hear(h, 8, 2, true);
    expect(h.show).toBe("chip");
    h = hear(h, 8, 3, false);
    expect([h.show, h.turn]).toEqual(["pass", 0]);
    h = hear(h, 8, 3 + HEAR.pass + 0.1, false);
    h = hear(h, 8, 20, false);
    expect(h.show).toBe("chip");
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

describe("a bubble and his face", () => {
  const face = [400, 150, 460, 230] as const;
  const over = ([x, y]: [number, number], w: number, h: number) => x + w / 2 > face[0] && x - w / 2 < face[2] && y > face[1] && y - h < face[3];
  it("never lies over it, and stays on the screen", () => {
    for (let x = 40; x <= 834; x += 13)
      for (let y = 90; y <= 390; y += 11)
        for (const w of [28, 120, 240]) {
          const at = offFace([x, y], w, 50, face, 874);
          expect(over(at, w, 50)).toBe(false);
          if (!over([x, y], w, 50)) expect(at).toEqual([x, y]);
          else expect(at[0] - w / 2).toBeGreaterThanOrEqual(0);
        }
  });
});
