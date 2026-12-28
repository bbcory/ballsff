import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { lanes, shafts } from "./shafts";

describe("light between the houses", () => {
  // (Shade from -10 to -30 and from -44 to -70: the sun comes through at -30 to -44.)
  const lit = (_x: number, z: number) => !((z < -10 && z > -30) || (z < -44 && z > -70));
  it("falls where there is a gap, and only there", () => {
    const l = lanes(lit, 10, -100);
    expect(l).toHaveLength(1);
    expect(l[0]!.z).toBeGreaterThan(-44);
    expect(l[0]!.z).toBeLessThan(-30);
  });
  it("is none where everything lies in the sun, or nothing does", () => {
    expect(lanes(() => true, 10, -100)).toHaveLength(0);
    expect(lanes(() => false, 10, -100)).toHaveLength(0);
  });
  it("lies along the sun, one small draw", () => {
    const sun = new THREE.Vector3(0.42, 0.29, -0.86).normalize(), m = shafts(lanes(lit, 10, -100), sun, (x) => x)!;
    expect(m.geometry.getAttribute("position").count / 3).toBeLessThan(40);
    expect(shafts([], sun, (x) => x)).toBeNull();
  });
});
