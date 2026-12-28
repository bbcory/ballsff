import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { inSight, looking, Shades, spared } from "./fewer";

describe("fewer draws", () => {
  it("one draw for every shadow, each where it was, and none for one that is hidden", () => {
    const street = new THREE.Group(), g = new THREE.PlaneGeometry(1, 1), m = new THREE.MeshBasicMaterial();
    const all = [1, 2, 3].map((x) => { const s = new THREE.Mesh(g, m); s.userData["shade"] = true; s.position.set(x, 0, -x); street.add(s); return s; });
    const shades = new Shades(street), one = street.children.find((c) => (c as THREE.InstancedMesh).isInstancedMesh) as THREE.InstancedMesh, at = new THREE.Matrix4();
    all[1]!.visible = false;
    all[2]!.position.x = 9;
    shades.sync();
    expect(one.count).toBe(2);
    one.getMatrixAt(1, at);
    expect([at.elements[12], at.elements[14]]).toEqual([9, -3]);
    expect(all.every((s) => s.layers.mask === 0)).toBe(true);
  });
  it("whoever is in the picture is in sight, also at its very edge; behind the camera nobody is", () => {
    const cam = new THREE.PerspectiveCamera(38, 844 / 390, 0.5, 2000);
    cam.position.set(0, 6, 30), cam.lookAt(0, 6, -60), looking(cam);
    for (let x = -60; x <= 60; x += 3) for (let z = 20; z > -80; z -= 5) {
      const p = new THREE.Vector3(x, 3, z).project(cam);
      if (Math.abs(p.x) < 1 && p.z < 1) expect(inSight(new THREE.Vector3(x, 0, z), cam), `${x} ${z}`).toBe(true);
    }
    expect(inSight(new THREE.Vector3(0, 0, 50), cam)).toBe(false);
    expect(inSight(new THREE.Vector3(60, 0, 20), cam)).toBe(false);
  });
});

describe("steps spared for who is far off", () => {
  it("no time is lost, and near ones move every picture", () => {
    for (const [far, times] of [[10, 12], [60, 6], [120, 4]] as const) {
      const got: number[] = [];
      const step = spared((dt) => got.push(dt));
      for (let i = 0; i < 12; i++) step(0.1, 4, far);
      expect(got.length).toBe(times);
      expect(got.reduce((a, b) => a + b, 0)).toBeCloseTo(1.2);
    }
  });
});
