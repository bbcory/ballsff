import { describe, expect, it } from "vitest";
import { ROOMS, STREET, roomAt, BODY, BOUNDS, BOXES, POSTS, STICK, doorAt, free, goes, groundY, paceOf, push, shove, walk } from "./walk-map";

/** Walks one way for so many seconds at a jog, a sixtieth at a time. */
const go = (x: number, z: number, heading: number, secs: number, who: Parameters<typeof walk>[4] = []): [number, number] => {
  const keep = { side: 0 };
  for (let i = 0; i < secs * 60; i++) [x, z] = walk(x, z, (Math.sin(heading) * STICK.run) / 60, (Math.cos(heading) * STICK.run) / 60, who, keep);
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
    expect(Math.abs(z + 30)).toBeLessThan(0.4);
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
  it("walks for a little and runs from half way, never a jump between", () => {
    expect(paceOf(0)).toBe(0);
    let was = paceOf(0.01);
    for (let m = 0.012; m <= 1; m += 0.002) {
      const p = paceOf(m);
      expect(p).toBeGreaterThanOrEqual(was);
      expect(p - was).toBeLessThan(0.6);
      was = p;
    }
    expect(paceOf(1)).toBe(STICK.run);
  });
  it("up the screen is where the camera looks, right is the camera's right", () => {
    // The camera looks down the street (toward -z): up goes toward the sea, right goes toward +x.
    expect(Math.cos(goes({ x: 0, y: 1 }, Math.PI))).toBeCloseTo(-1, 5);
    expect(Math.sin(goes({ x: 1, y: 0 }, Math.PI))).toBeCloseTo(1, 5);
    expect(Math.sin(goes({ x: -1, y: 0 }, Math.PI))).toBeCloseTo(-1, 5);
  });
});

describe("somebody who walks", () => {
  const dad = [{ name: "Dad", x: 0, z: 0, r: 1.1 }];
  it("holds him like anybody", () => expect(free(0.5, 0.5, dad)).toBe(false));
  it("moves him out of the way when they come into him", () => {
    const [x, z] = shove(0.6, 0.2, dad);
    expect(Math.hypot(x, z)).toBeGreaterThanOrEqual(1.1 + BODY);
    expect(free(x, z, dad)).toBe(true);
  });
  it("leaves him where he is when he is clear, or when the street has no room", () => {
    expect(shove(5, 5, dad)).toEqual([5, 5]);
    // Against the shop fronts, the walker on the street side: nowhere to go but the wall.
    const by = [{ name: "Dad", x: -22.4, z: -30, r: 1.1 }];
    expect(shove(-23.05, -30, by)).toEqual([-23.05, -30]);
  });
});

describe("the rooms that open from the street", () => {
  it("opens FRESH CUTS only walking at its door, and PACK DAY only stepping off the kerb toward it", () => {
    expect(roomAt(-22.2, -61.9, -Math.PI / 2, true)).toBe("FRESH CUTS");
    expect(roomAt(-22.2, 1.85, -Math.PI / 2, true)).toBe("THE SHOE WALL");
    expect(roomAt(-22.2, -61.9, Math.PI / 2, true)).toBeNull();
    expect(roomAt(-22.2, -61.9, -Math.PI / 2, false)).toBeNull();
    expect(roomAt(-22.2, -50, -Math.PI / 2, true)).toBeNull();
    expect(roomAt(-15, BOUNDS.z0 + 1, Math.PI, true)).toBe("PACK DAY");
    expect(roomAt(-15, BOUNDS.z0 + 1, 0, true)).toBeNull();
    expect(roomAt(10, BOUNDS.z0 + 1, Math.PI, true)).toBeNull();
    expect(roomAt(-22.2, -22.3, -Math.PI / 2, true)).toBe("YOUR PLACE");
    expect(roomAt(-22.2, -26, -Math.PI / 2, true)).toBeNull();
    expect(doorAt(-22, -22)).toBe("YOUR PLACE");
  });
  it("puts him back on free ground, where the same room does not take him straight in again", () => {
    for (const [name, [x, z, heading]] of Object.entries(ROOMS)) {
      expect(free(x, z, [], STREET), name).toBe(true);
      expect(doorAt(x, z), name).toBe(name);
      // (He comes out facing the street: walking on the way he faces is not walking back in.)
      expect(roomAt(x, z, heading, true), name).toBeNull();
    }
  });
});
