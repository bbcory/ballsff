import { describe, expect, it } from "vitest";
import { COUNTER, IN_AT, OUT_AT, RACKS, SHOP, goesIn, goesOut, puton, rackAt, roomCam, wears } from "./drip-shop";
import { STICK, doorAt, free, walk } from "./walk-map";
import type { Outfit } from "@/components/park/clothes/wear";

const base: Outfit = { top: "tee", topA: "#f3e6cc", topB: "#e8735a", topP: "plain", low: "shorts", lowA: "#27324f", lowB: "#f3e6cc", hat: "none", hatA: "#27324f", hatB: "#f3e6cc", shoe: "#f4f4f0", shoeB: "#e8735a", sole: "#f4f4f0", shoes: "court", number: true, socks: "low" };
const go = (x: number, z: number, heading: number, secs: number): [number, number] => {
  const keep = { side: 0 };
  for (let i = 0; i < secs * 60; i++) [x, z] = walk(x, z, (Math.sin(heading) * STICK.run) / 60, (Math.cos(heading) * STICK.run) / 60, [], keep, SHOP);
  return [x, z];
};

describe("DRIP SHOP's room", () => {
  it("lets him stand where he comes in, and at every rack", () => {
    expect(free(IN_AT[0], IN_AT[1], [], SHOP)).toBe(true);
    for (const r of RACKS) expect(free(r.x, r.z, [], SHOP)).toBe(true);
  });
  it("holds him at the walls, the counter and the shoe table", () => {
    expect(go(0, -3, -Math.PI / 2, 5)[0]).toBeGreaterThan(-11);
    expect(go(0, -12, Math.PI / 2, 5)[0]).toBeLessThan(11);
    const [cx, cz] = go(6, -8, Math.PI, 5);
    expect(cx > COUNTER.x0 && cx < COUNTER.x1 && cz < COUNTER.z1).toBe(false);
    for (let k = 0; k < 200; k++) {
      const [x, z] = go(IN_AT[0], IN_AT[1], k * 2.399, 3);
      expect(free(x, z, [], SHOP)).toBe(true);
    }
  });
  it("can be left only through the doorway", () => {
    expect(go(-7, -3, 0, 0.5)[1]).toBeLessThan(-0.9);
    expect(go(0, -3, 0, 4)[1]).toBeGreaterThan(-0.9);
  });
  it("is walked into at its door on the street, and at no other", () => {
    expect(doorAt(OUT_AT[0], OUT_AT[1])).toBe("DRIP SHOP");
    expect(goesIn(-22.8, -39.4, -Math.PI / 2, true)).toBe(true);
    expect(goesIn(-22.8, -39.4, -Math.PI / 2, false)).toBe(false);
    expect(goesIn(-22.8, -39.4, Math.PI, true)).toBe(false);
    expect(goesIn(-22.8, -61.9, -Math.PI / 2, true)).toBe(false);
    expect(goesIn(-15, -39.4, -Math.PI / 2, true)).toBe(false);
  });
  it("is walked out of on the mat, toward the door", () => {
    expect(goesOut(0, -0.3, 0, true)).toBe(true);
    expect(goesOut(0, -0.3, Math.PI, true)).toBe(false);
    expect(goesOut(0, -5, 0, true)).toBe(false);
    expect(goesOut(...([IN_AT[0], IN_AT[1]] as const), 0, true)).toBe(false);
  });
  it("stays behind him, between the side walls and under a ceiling, upright or lying", () => {
    for (const upright of [true, false]) {
      for (const [x, z, swing] of [[0, -1.4, 0], [-9, -8, 0.6], [9, -12, -0.6]] as const) {
        const c = roomCam(upright, x, z, swing);
        expect(c.from[2]).toBeGreaterThan(z);
        expect(Math.abs(c.from[0])).toBeLessThan(SHOP.bounds.x1);
        expect(c.from[1]).toBeLessThan(9);
        expect(c.to[2]).toBeLessThan(z);
      }
    }
  });
});

describe("the racks", () => {
  it("are three, at least three pieces each, every one with a price in BB Coins", () => {
    expect(RACKS).toHaveLength(3);
    for (const r of RACKS) {
      expect(r.pieces.length).toBeGreaterThanOrEqual(3);
      for (const p of r.pieces) expect(p.coins).toBeGreaterThan(0);
      expect(new Set(r.pieces.map((p) => p.name)).size).toBe(r.pieces.length);
    }
  });
  it("show themselves only to somebody standing at them, one at a time", () => {
    for (const r of RACKS) expect(rackAt(r.x, r.z)).toBe(r);
    expect(rackAt(IN_AT[0], IN_AT[1])).toBeNull();
    expect(rackAt(-8.3, -10.5)?.name).toBe("Tops");
    expect(rackAt(8.3, -3)?.name).toBe("Legs");
    expect(rackAt(3.6, -8)?.name).toBe("Shoes");
    expect(rackAt(0, -14)).toBeNull();
    for (let x = -11; x <= 11; x += 0.5) for (let z = -18; z <= 1; z += 0.5) expect(RACKS.filter((r) => x >= r.zone.x0 && x <= r.zone.x1 && z >= r.zone.z0 && z <= r.zone.z1).length).toBeLessThanOrEqual(1);
  });
  it("put a piece on him and leave the rest of what he wears", () => {
    const hoodie = RACKS[0]!.pieces.find((p) => p.set.top === "hoodie")!;
    const on = puton(base, hoodie);
    expect(on.top).toBe("hoodie");
    expect(on.low).toBe(base.low);
    expect(wears(on, hoodie)).toBe(true);
    expect(wears(base, hoodie)).toBe(false);
    // (One of the shop's own goes on in the place of what was there: the jacket takes the hoodie's drawing off with it.)
    const tank = puton({ ...on, back: "drip" } as typeof on, RACKS[0]!.pieces.find((p) => p.set.top === "tank")!);
    expect([tank.top, tank.back]).toEqual(["tank", undefined]);
    const boots = puton(on, RACKS[2]!.pieces[2]!);
    expect(boots.shoes).toBe("boots");
    expect(boots.top).toBe("hoodie");
  });
});
