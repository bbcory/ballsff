import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { PIECES, TakeReady } from "./take-ready";
import { TakeShow } from "./take-show";

const tick = () => new Promise((ok) => setTimeout(ok, 0));
describe("a takeover's picture is ready before its moment", () => {
  it("every piece is drawn once, unseen, a few a picture, and only while nothing goes on", async () => {
    const scene = new THREE.Scene(), show = new TakeShow(scene, 20, 40, () => new THREE.Group()), root = show.ahead("magnet", false)!, own = scene.children.length;
    const mats = new Set<THREE.Material>(), full = new Map<THREE.Material, number>();
    let pieces = 0;
    root.traverse((o) => (o as THREE.Mesh).isMesh && (pieces++, mats.add((o as THREE.Mesh).material as THREE.Material)));
    for (const m of mats) full.set(m, m.opacity);
    let built = 0;
    const ready = new TakeReady(scene, async () => void built++);
    ready.ask([root]);
    ready.ask([root]);
    await tick();
    expect([built, root.visible]).toEqual([1, false]);
    ready.step(false);
    expect(scene.children).toHaveLength(own);
    let seen = 0;
    for (let i = 0; i < 20; i++) {
      ready.step(true);
      const now = scene.children.slice(own) as THREE.Mesh[];
      expect(now.length).toBeLessThanOrEqual(PIECES);
      for (const m of now) expect((m.material as THREE.Material).opacity).toBe(0);
      seen += now.length;
    }
    // (All of them, and then everything is as it was.)
    expect([seen, ready.left, scene.children.length]).toEqual([pieces, 0, own]);
    for (const [m, was] of full) expect(m.opacity).toBe(was);
  });
  it("the moment comes sooner: nothing of it stays behind", async () => {
    const scene = new THREE.Scene(), m = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.7 })), ready = new TakeReady(scene, async () => undefined);
    ready.ask([m]);
    await tick();
    ready.step(true);
    ready.step(false);
    expect([scene.children.length, m.material.opacity]).toEqual([0, 0.7]);
  });
  it("a tight end's grip is the vise, and somebody else's takeover has none here", () => {
    const show = new TakeShow(new THREE.Scene(), 20, 40, () => new THREE.Group());
    expect([show.ahead("gripOld", true) === show.ahead("grip", true), show.ahead("grip", true) === show.ahead("grip", false), show.ahead("calm", false), show.ahead("freight", false)]).toEqual([true, false, null, null]);
  });
});
