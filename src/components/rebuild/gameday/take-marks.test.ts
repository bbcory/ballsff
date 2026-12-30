import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { LASTS, left, TakeMarks } from "./take-marks";

/* eslint-disable @typescript-eslint/no-explicit-any */
const twin = () => { const mat = new THREE.MeshBasicMaterial(), mesh = new THREE.Group(); mesh.add(new THREE.Mesh(new THREE.BoxGeometry(), mat)); return { mesh, mat }; };
const camera = new THREE.PerspectiveCamera();
const sim = (what: string) => ({ o: { take: { by: "me", what } }, carrier: () => ({ id: "me" }), result: null, drag: null, drive: null, ball: { air: null }, mightLand: () => null, phase: "run", t: 0 }) as any;
const him = (t: number, y = 1.4) => ({ x: t * 6, y, z: -t * 8, face: 0.6 });
/** He runs for a while; `at` = said then. How many things are up at each moment. */
const run = (what: string, ev: string, at = 0.5, secs = 2.5, drag = 0) => {
  const m = new TakeMarks(20, twin), s = sim(what), up: number[] = [];
  let said = false;
  for (let t = 0; t < secs; t += 1 / 60) {
    if (!said && t >= at) (said = true), m.said(s, ev, () => ({ x: 1, y: 1.4, z: -6 }));
    s.drag = said && t < at + drag ? {} : null;
    m.tick(s, him(t), camera, 1 / 60);
    up.push(m.group.children.filter((x) => x.visible).length);
  }
  return { m, up, at: (t: number) => up[Math.floor(t * 60)]! };
};
describe("the runner's takeovers, one picture each", () => {
  it("each comes with its own word, fills its moment, and is gone about half a second later", () => {
    for (const [what, ev, lasts] of [["wreck", "pile:me", LASTS.wave], ["frenzy", "frenzy", LASTS.twin], ["reel", "hurdle", LASTS.wings], ["bully", "shove:me:x", LASTS.shove], ["reroute", "shove:me:x", LASTS.shove]] as const) {
      const r = run(what, ev);
      expect([what, r.at(0.4), r.at(0.7) > 0, r.at(0.5 + lasts + 0.1)]).toEqual([what, 0, true, 0]);
    }
  });
  it("Freight Train: dirt flies as long as he drags him, and the furrow stays a moment", () => {
    const r = run("freight", "drag:me:x", 0.5, 4, 0.8);
    expect([r.at(0.4), r.at(0.9) >= 2, r.at(1.6) >= 1, r.at(3.8)]).toEqual([0, true, true, 0]);
  });
  it("Sees Everything: light where the ball would come down, before it is thrown, and none when he looks at nobody", () => {
    const m = new TakeMarks(20, twin), s = sim("sees"), up = () => m.group.children.filter((x) => x.visible).length;
    for (let i = 0; i < 30; i++) m.tick(s, him(0), camera, 1 / 60);
    expect(up()).toBe(0);
    s.mightLand = () => [30, 12];
    for (let i = 0; i < 30; i++) m.tick(s, him(0), camera, 1 / 60);
    const beam = m.group.children.find((x) => x.visible)!;
    expect([up(), Math.round(beam.position.x), Math.round(beam.position.z)]).toEqual([1, 10, -12]);
    s.mightLand = () => null;
    for (let i = 0; i < 30; i++) m.tick(s, him(0), camera, 1 / 60);
    expect(up()).toBe(0);
  });
  it("nobody else's word brings one, and another down starts empty", () => {
    expect(Math.max(...run("ankles", "hurdle").up, ...run("wreck", "frenzy").up)).toBe(0);
    const r = run("wreck", "pile:me", 0.5, 0.6);
    r.m.clear();
    expect(r.m.group.children.filter((x) => x.visible).length).toBe(0);
  });
  it("all of it first, then it goes", () => expect([left(0, 1), left(0.45, 1), left(0.9, 1) < 0.3, left(1, 1)]).toEqual([1, 1, true, 0]));
});
