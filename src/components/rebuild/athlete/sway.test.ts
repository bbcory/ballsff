import { readFileSync } from "node:fs";
import * as THREE from "three";
import { afterEach, describe, expect, it } from "vitest";
import { K } from "./arcade";
import { BONES } from "./athlete-data";
import { looseness, SWAY, Sway, sway } from "./sway";

const H = 6.5;
/** A man of joints only, his hips where he is put. */
function man() {
  const root = new THREE.Group(), bones = BONES.map(() => new THREE.Bone());
  bones.forEach((b, i) => (i ? bones[0]! : root).add(b));
  return { root, bones, sway: new Sway(bones, H) };
}
/** How far any of him lags (heights a second, and turning). */
const lag = (s: Sway) => Math.max(...[0, 1, 2, 3].flatMap((i) => [s.out[i * 4 + 1]!.length(), s.out[i * 4 + 2]!.length()]));
/** He runs for a while, `v` feet a second. */
const run = (m: ReturnType<typeof man>, v: number, secs: number, hz: number) => {
  for (let k = 0; k < Math.round(secs * hz); k++) ((m.root.position.x += v / hz), m.sway.step(1 / hz));
};

describe("cloth and hair that come along a moment later", () => {
  afterEach(() => void (SWAY.value = 1));

  it("lags against the way he goes, and hangs still when he stands", () => {
    const m = man();
    m.sway.step(1 / 60);
    expect(lag(m.sway)).toBe(0);
    run(m, 16, 1, 60);
    expect(m.sway.out[1]!.x).toBeCloseTo(-16 / H, 1);
    let past = 0;
    for (let k = 0; k < 120; k++) (m.sway.step(1 / 60), (past = Math.max(past, m.sway.out[1]!.x)));
    // (Past where it hangs, once, and less than it lagged.)
    expect(past).toBeGreaterThan(0.1);
    expect(past).toBeLessThan((0.4 * 16) / H);
    expect(lag(m.sway)).toBeLessThan(1e-4);
  });

  it("is still the picture of a cut, a jump across the floor and a man turned round on the spot", () => {
    for (const jump of [
      (m: ReturnType<typeof man>) => m.sway.step(1 / 60, true),
      (m: ReturnType<typeof man>) => ((m.root.position.x += 12), m.sway.step(1 / 60)),
      (m: ReturnType<typeof man>) => ((m.root.rotation.y += Math.PI), m.sway.step(1 / 60)),
      // (Put down somewhere while no time went by.)
      (m: ReturnType<typeof man>) => ((m.root.position.z += 30), m.sway.step(0), m.sway.step(1 / 60)),
    ]) {
      const m = man();
      run(m, 16, 0.6, 60);
      expect(lag(m.sway)).toBeGreaterThan(1);
      jump(m);
      expect(lag(m.sway)).toBe(0);
      run(m, 16, 0.6, 60);
      expect(lag(m.sway)).toBeGreaterThan(1);
    }
  });

  it("looks the same at 30, 60 and 120 pictures a second", () => {
    const at = [30, 60, 120].map((hz) => {
      const m = man();
      m.sway.step(1 / hz);
      run(m, 18, 0.2, hz);
      const a = m.sway.out[1]!.x;
      run(m, 0, 0.2, hz);
      return [a, m.sway.out[1]!.x];
    });
    for (const [a, b] of at) (expect(a).toBeCloseTo(at[1]![0]!, 3), expect(b).toBeCloseTo(at[1]![1]!, 3));
  });

  it("never more than its most, whatever the game does", () => {
    const m = man();
    for (let k = 0; k < 400; k++) ((m.root.position.x += Math.sin(k * 1.7) * 1.7), (m.root.rotation.y += Math.sin(k) * 0.9), m.sway.step(1 / 60));
    for (const v of m.sway.out) expect(Number.isFinite(v.lengthSq())).toBe(true);
    // (5 heights a second, and what a spring can swing past that.)
    for (const i of [0, 1, 2, 3]) expect(m.sway.out[i * 4 + 1]!.length()).toBeLessThan(5 * 2.5);
  });

  it("turns off at once, and adds nothing to a man made while it is off", () => {
    const paint = () => {
      const g = new THREE.BufferGeometry(), mat = new THREE.MeshStandardMaterial();
      g.setAttribute("position", new THREE.Float32BufferAttribute([0.06, 0.4, 0, 0.3, 0.6, 0], 3));
      g.setAttribute("aK", new THREE.Uint8BufferAttribute([0, 0, 0, K.shorts, 0, 0, 0, K.skin], 4, true));
      g.setAttribute("aR", new THREE.Float32BufferAttribute([0.06, 0.38, 0, 0, 0.3, 0.6, 0, 0], 4));
      mat.userData["paint"] = {};
      const mesh = new THREE.SkinnedMesh(g, mat), { root, bones } = man();
      mesh.bind(new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4().makeScale(H, H, H))), new THREE.Matrix4());
      root.add(mesh);
      return { root, g, mat, key: mat.customProgramCacheKey() };
    };
    SWAY.value = 0;
    const off = paint();
    expect(sway(off.root)).toBeNull();
    expect(off.g.getAttribute("aSway")).toBeUndefined();
    expect(off.mat.customProgramCacheKey()).toBe(off.key);
    SWAY.value = 1;
    const on = paint(), s = sway(on.root)!;
    expect(s.H).toBeCloseTo(H);
    expect(on.mat.customProgramCacheKey()).not.toBe(on.key);
    // (The hem hangs from his thigh; his arm is his arm.)
    expect([...(on.g.getAttribute("aSway").array as Uint8Array)].map((v) => v > 0)).toEqual([false, true, false, false, false, false, false, false]);
    SWAY.value = 0;
    s.step(1 / 60);
    expect(lag(s)).toBe(0);
  });

  it("leaves skin, face, hands, shoes and socks alone", () => {
    const w: [number, number, number, number] = [1, 1, 1, 1];
    for (const kind of [K.skin, K.eye, K.shoe, K.gear, K.band, K.rubber, K.beard, K.sock, K.tie, K.helmet, K.cage])
      for (const y of [0.02, 0.3, 0.5, 0.7, 0.9]) (looseness(kind, 0.06, y, y, w), expect(w).toEqual([0, 0, 0, 0]));
    // A hem is free, a waistband is not; the ends of long hair are, the crown is not.
    looseness(K.shorts, 0.06, 0.58, 0.58, w);
    expect(w).toEqual([0, 0, 0, 0]);
    looseness(K.shorts, -0.06, 0.38, 0.38, w);
    expect(w[2]).toBeGreaterThan(0.7);
    looseness(K.hair, 0, 0, 0.99, w);
    expect(w[3]).toBe(0);
    looseness(K.hair, 0, 0, 0.8, w);
    expect(w[3]).toBe(1);
  });

  it("finds the lines it goes in at, and is only asked for with the arcade look and not on the light build", () => {
    expect(THREE.ShaderLib.physical.vertexShader).toContain("#include <skinning_vertex>");
    expect(THREE.ShaderChunk.skinning_vertex).toContain("vec4 skinned");
    expect(readFileSync("src/components/rebuild/nba/gameday/court3d.ts", "utf8")).toContain("if (arcadeOn() && !this.lite) (finish(rig.root), (rig.sway = sway(rig.root)));");
  });
});
