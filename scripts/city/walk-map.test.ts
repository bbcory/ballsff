import { describe, expect, it } from "vitest";
import { BODY, BOUNDS, BOXES, CAM, POSTS, STICK, camAt, camTurn, camWants, doorAt, free, goes, groundY, paceOf, push, walk } from "./walk-map";

/** Walks one way for so many seconds at a jog, a sixtieth at a time. */
const go = (x: number, z: number, heading: number, secs: number, who: Parameters<typeof walk>[4] = []): [number, number] => {
  const keep = { side: 0 };
  for (let i = 0; i < secs * 60; i++) [x, z] = walk(x, z, (Math.sin(heading) * STICK.jog) / 60, (Math.cos(heading) * STICK.jog) / 60, who, keep);
  return [x, z];
};

describe("the street holds", () => {
  it("lets one stand where the player starts", () => expect(free(-2.6, 17)).toBe(true));
  it("stops at the shop fronts, the fence, the tram stop and the top of the street", () => {
    expect(go(-2.6, 17, -Math.PI / 2, 20)[0]).toBeCloseTo(BOUNDS.x0 + BODY, 0);
    expect(go(-2.6, -40, Math.PI / 2, 20)[0]).toBeCloseTo(BOUNDS.x1 - BODY, 0);
    expect(go(0, 17, Math.PI, 30)[1]).toBeCloseTo(BOUNDS.z0 + BODY, 0);
    expect(go(0, 17, 0, 30)[1]).toBeCloseTo(BOUNDS.z1 - BODY, 0);
  });
  it("never ends inside anything, whichever way one leans on it", () => {
    for (let k = 0; k < 400; k++) {
      const [x0, z0] = [-22 + ((k * 37) % 45), -70 + ((k * 53) % 98)];
      if (!free(x0, z0)) continue;
      const [x, z] = go(x0, z0, (k * 2.399) % (2 * Math.PI), 6);
      expect(free(x, z)).toBe(true);
    }
  });
  it("slides along a wall instead of sticking to it", () => {
    // Into the left fronts at a slant: he keeps going down the street.
    const [x, z] = go(-20, -10, Math.PI + 0.9, 4);
    expect(x).toBeLessThan(-22.9);
    expect(z).toBeLessThan(-25);
  });
  it("goes round Lou's stand, not through it", () => {
    const lou = BOXES[0]!;
    const [x, z] = go(20, 20, Math.PI, 6);
    expect(z).toBeGreaterThan(lou.z1);
    expect(x).toBeGreaterThan(lou.x0);
  });
  it("gets past a lamp and the corner of the bike", () => {
    expect(go(-12.7, 12, Math.PI, 4)[1]).toBeLessThan(-10);
    expect(go(-14, -40.04, 1.38, 4)[0]).toBeGreaterThan(-5);
  });
  it("is not pinned between a wall and somebody at a shop window", () => {
    const who = [{ name: "somebody", x: -22.4, z: -35.2, r: 0.9 }];
    expect(go(-23.05, -30, Math.PI, 5, who)[1]).toBeLessThan(-45);
  });
  it("stands when he walks straight at a wall", () => {
    const [x, z] = go(-20, -30, -Math.PI / 2, 3);
    expect(Math.abs(z + 30)).toBeLessThan(0.3);
    expect(x).toBeCloseTo(-23.05, 1);
  });
  it("is held by a lamp and by somebody standing there", () => {
    const lamp = POSTS[0]!;
    expect(free(lamp.x + 0.5, lamp.z)).toBe(false);
    expect(free(0, 0)).toBe(true);
    expect(free(0, 0, [{ name: "Junie", x: 0.6, z: 0.4, r: 1 }])).toBe(false);
  });
  it("puts the pavement a kerb above the road", () => {
    expect(groundY(0)).toBe(0);
    expect(groundY(-18)).toBe(0.5);
    expect(groundY(11.9)).toBeGreaterThan(0);
    expect(groundY(11.9)).toBeLessThan(0.5);
  });
  it("names a door only when one stands near it", () => {
    expect(doorAt(-22, -39)).toBe("DRIP SHOP");
    expect(doorAt(-22, -62)).toBe("FRESH CUTS");
    expect(doorAt(-22, 2)).toBe("THE SHOE WALL");
    expect(doorAt(0, -39)).toBeNull();
  });
});

describe("the thumb", () => {
  it("does nothing near where it came down, and never pushes more than all the way", () => {
    expect(push(3, -3).much).toBe(0);
    expect(push(0, -400).much).toBe(1);
    expect(push(0, -400).y).toBeCloseTo(1, 5);
    expect(push(300, 0).x).toBeCloseTo(1, 5);
  });
  it("walks for a little and jogs for a lot, never a jump between", () => {
    expect(paceOf(0)).toBe(0);
    let was = paceOf(0.01);
    for (let m = 0.02; m <= 1; m += 0.01) {
      const p = paceOf(m);
      expect(p).toBeGreaterThanOrEqual(was);
      expect(p - was).toBeLessThan(0.4);
      was = p;
    }
    expect(paceOf(1)).toBeCloseTo(STICK.jog, 5);
  });
  it("up the screen is where the camera looks, right is the camera's right", () => {
    // The camera looks down the street (toward -z): up goes toward the sea, right goes toward +x.
    expect(Math.cos(goes({ x: 0, y: 1 }, Math.PI))).toBeCloseTo(-1, 5);
    expect(Math.sin(goes({ x: 1, y: 0 }, Math.PI))).toBeCloseTo(1, 5);
    expect(Math.sin(goes({ x: -1, y: 0 }, Math.PI))).toBeCloseTo(-1, 5);
  });
});

describe("the camera behind him", () => {
  it("never looks more than forty degrees off the street", () => {
    for (let h = 0; h < 2 * Math.PI; h += 0.1) expect(Math.abs(camWants(h) - Math.PI)).toBeLessThanOrEqual(CAM.most + 1e-9);
  });
  it("looks down the street when he walks down it or back up it", () => {
    expect(camWants(Math.PI)).toBeCloseTo(Math.PI, 5);
    expect(camWants(0)).toBeCloseTo(Math.PI, 5);
  });
  it("swings after him slowly and stands still when he does", () => {
    expect(camTurn(Math.PI, Math.PI / 2, false, 1)).toBe(Math.PI);
    const one = camTurn(Math.PI, Math.PI / 2, true, 1 / 60);
    expect(Math.abs(one - Math.PI)).toBeGreaterThan(0);
    expect(Math.abs(one - Math.PI)).toBeLessThan(0.03);
    let yaw = Math.PI;
    for (let i = 0; i < 600; i++) yaw = camTurn(yaw, Math.PI / 2, true, 1 / 60);
    expect(yaw).toBeCloseTo(camWants(Math.PI / 2), 2);
  });
  it("stands behind him and above, and stays in the street", () => {
    const c = camAt(-2.6, 0, 17, Math.PI);
    expect(c.from[2]).toBeGreaterThan(17 + 10);
    expect(c.from[1]).toBeCloseTo(CAM.up, 5);
    expect(c.to[2]).toBeLessThan(c.from[2]);
    const far = camAt(-23, 0.5, 29, Math.PI - CAM.most);
    expect(far.from[0]).toBeGreaterThanOrEqual(CAM.hold.x0);
    expect(camAt(-23, 0.5, -40, Math.PI).from[0]).toBe(CAM.hold.x0);
    expect(far.from[2]).toBeLessThanOrEqual(CAM.hold.z1);
  });
});
