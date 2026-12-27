import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { BI } from "@/components/rebuild/athlete/athlete";
import { leanOver } from "./over";

/** Hips, a head, and two legs with a knee in each, six and a half feet tall. */
function man() {
  const root = new THREE.Group(), bones: THREE.Object3D[] = [];
  root.rotation.order = "YXZ";
  root.rotation.y = 0.7;
  root.position.set(3, 0, 5);
  const add = (i: number, to: THREE.Object3D, x: number, y: number, z: number) => (to.add((bones[i] = new THREE.Object3D())), bones[i]!.position.set(x, y, z), bones[i]!);
  const hips = add(BI.hips, root, 0, 3.1, 0);
  add(BI.head, hips, 0, 2.8, 0);
  for (const [s, th, sh, f, t] of [[1, BI.thighp, BI.shinp, BI.footp, BI.toep], [-1, BI.thighn, BI.shinn, BI.footn, BI.toen]] as const) add(t, add(f, add(sh, add(th, hips, s * 0.35, 0, 0), s * 0.35, -1.45, 0.5), s * 0.3, -1.4, -0.45), 0, -0.18, 0.5);
  root.updateMatrixWorld(true);
  return { root, bones, at: (i: number) => bones[i]!.getWorldPosition(new THREE.Vector3()) };
}
describe("leaning over", () => {
  it("both shoes stay where they are, his head goes where he leans", () => {
    for (const [back, side] of [[0, 0.36], [0.2, -0.36], [-0.36, 0.1]] as const) {
      const m = man(), was = [BI.footp, BI.footn, BI.toep, BI.toen].map(m.at), head = m.at(BI.head);
      leanOver(m.root, m.bones, back, side, 6.5);
      [BI.footp, BI.footn, BI.toep, BI.toen].forEach((i, k) => expect(m.at(i).distanceTo(was[k]!)).toBeLessThan(0.02));
      expect(m.at(BI.head).distanceTo(head)).toBeGreaterThan(1.5);
    }
  });
  it("a foot in the air goes with him", () => {
    const m = man();
    m.bones[BI.shinp]!.position.y += 1;
    m.root.updateMatrixWorld(true);
    const [up, stands] = [m.at(BI.footp), m.at(BI.footn)];
    leanOver(m.root, m.bones, 0, -0.36, 6.5);
    expect(m.at(BI.footp).distanceTo(up)).toBeGreaterThan(0.3);
    expect(m.at(BI.footn).distanceTo(stands)).toBeLessThan(0.02);
  });
});
