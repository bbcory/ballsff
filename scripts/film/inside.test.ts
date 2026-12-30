import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { Inside, type Seen } from "./inside";
const man = (id: string, x: number, y = 95): Seen => ({ id, does: "", side: "o", role: id, mid: new THREE.Vector3(x, y, 0), seg: [{ a: new THREE.Vector3(x, y, 0), b: new THREE.Vector3(x, y + 50, 0), r: 15, thick: true }] });
const walk = (at: (i: number) => [Seen, Seen], n = 60) => { const c = new Inside(); for (let i = 0; i < n; i++) c.look(i / 60, at(i), () => "run"); return c.hits; };
describe("bodies inside each other", () => {
  it("one who runs through another counts once, as through", () => {
    const h = walk((i) => [man("a", 0), man("b", 150 - i * 5)]);
    expect(h).toHaveLength(1);
    expect(h[0]).toMatchObject({ through: true, kind: "run" });
    expect(h[0]!.deep).toBeGreaterThan(20);
  });
  it("side by side, touching for a picture or lying on each other: nothing", () => {
    expect(walk(() => [man("a", 0), man("b", 31)])).toEqual([]);
    expect(walk((i) => [man("a", 0), man("b", i === 9 || i === 10 ? 20 : 40)])).toEqual([]);
    expect(walk((i) => [man("a", 0, 20), man("b", 150 - i * 5)])).toEqual([]);
  });
  it("standing in each other counts, but nobody went through", () => {
    const h = walk(() => [man("a", 0), man("b", 15)]);
    expect(h).toHaveLength(1);
    expect(h[0]).toMatchObject({ through: false, n: 60, whole: 60 });
  });
});
