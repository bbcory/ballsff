import * as THREE from "three";
import { describe, expect, it } from "vitest";
import type { OwnId, Sight } from "@/lib/rebuild/nba/play/takeovers/base";
import { OWN } from "@/lib/rebuild/nba/play/takeovers/base";
import type { Ent } from "@/lib/rebuild/nba/play/sim";
import { TakeoverFloor } from "./takeover-floor";
import { FirstDraw, shows } from "./takeover-ready";

const pl = { a: { dnk: 95, ath: 95, ins: 90 }, ht: 80, cx: { f: { dnk: 95, vrt: 95 }, rare: 4 } } as unknown as Ent["pl"];
const men = Array.from({ length: 10 }, (_, i) => ({ x: 5 + i * 4, y: 10 + i * 3 }));
const cam = new THREE.PerspectiveCamera();
cam.position.set(0, 30, 60);
/** As it comes in a game: other men, other places, more of them. */
const real = (s: Sight): Sight[] => (s.k === "man" ? [2, 4, 7].map((e) => ({ ...s, e })) : s.k === "fall" ? [6, 8].map((e) => ({ ...s, e, at: 5 })) : s.k === "spot" ? [1, 2, 3].map((x) => ({ ...s, x: x * 9 })) : s.k === "ring" ? [{ ...s, sure: true, at: 0.8 }] : [s]);

describe("a takeover's pictures are made before they are needed", () => {
  const floor = (Object.keys(OWN) as OwnId[]).filter((id) => id !== "hot.sht" && shows(id, pl).some((s) => s.k !== "pic"));
  it.each(floor)("%s: nothing has a shape of its own to build when it comes", (id) => {
    const scene = new THREE.Scene(), f = new TakeoverFloor(scene, (x) => x - 25, (y) => y), list = shows(id, pl).filter((s) => s.k !== "pic");
    expect(f.prepare(list, cam).length).toBeGreaterThan(0);
    const all = () => { const g = new Set<THREE.BufferGeometry>(); let seen = 0; scene.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) g.add(m.geometry), (seen += +m.visible); }); return { g, seen }; };
    const before = all();
    expect([before.seen, f.still]).toEqual([0, true]);
    for (let t = 0; t < 20; t++) f.show(list.flatMap(real), new THREE.Color(1, 0.5, 0), men.map((m) => ({ x: m.x + t * 0.3, y: m.y })), t / 60, 1 / 60, cam, new THREE.Vector3(t * 0.2, 9, 5));
    const after = all();
    expect(after.seen).toBeGreaterThan(0);
    expect(after.g.size).toBe(before.g.size);
    expect(f.prepare(list, cam)).toEqual([]);
  });
  it("draws each once, clear, and leaves it as it was", () => {
    const things = [0, 1, 2].map(() => new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.7 })));
    for (const m of things) m.visible = false;
    const f = new FirstDraw();
    f.add(things);
    const drawn: number[] = [];
    for (let i = 0; i < 6; i++) {
      f.rest();
      f.next();
      things.forEach((m, k) => m.visible && (drawn.push(k), expect(m.material.opacity).toBe(0)));
    }
    expect(drawn).toEqual([0, 1, 2]);
    expect(f.done).toBe(true);
    for (const m of things) expect([m.visible, m.material.opacity, m.frustumCulled]).toEqual([false, 0.7, true]);
  });
});
