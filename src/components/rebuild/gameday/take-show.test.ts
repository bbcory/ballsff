import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { REC_IDS, TE_IDS } from "@/lib/rebuild/play/takes/rec";
import type { PlaySim } from "@/lib/rebuild/play/sim";
import { SHOWS } from "./draw";
import { pictureOf, swell, TakeShow } from "./take-show";

const ghost = () => {
  const g = new THREE.Group(), limb = () => { const j = new THREE.Group(); j.add(new THREE.Group(), new THREE.Group()); return j; };
  g.userData = { mat: new THREE.MeshBasicMaterial(), legs: [limb(), limb()], arms: [limb(), limb()] };
  return g;
};
const me = { id: "me", x: 20, y: 12, vx: 0, vy: 6 }, him = { id: "d", x: 22, y: 13, vx: 0, vy: 0 };
const down = (what: string) => ({ t: 2, o: { los: 40, togo: 10, take: { by: "me", what } }, takeMemo: {}, byId: new Map<string, unknown>([["me", me], ["d", him]]) }) as unknown as PlaySim & { t: number };

describe("a receiver's takeovers, their pictures", () => {
  it("every takeover of his and of the tight end's has one", () => {
    const word: Record<string, string> = { double: "take:double:d", spin: "take:spin:won", gap: "shook:me:d", loose: "take:loose:d", flat: "take:flat:d", haul: "drag:me:d" };
    for (const what of new Set([...Object.values(REC_IDS), ...Object.values(TE_IDS)])) {
      const scene = new THREE.Scene(), show = new TakeShow(scene, 20, 40, () => { const g = ghost(); scene.add(g); return g; }), sim = down(what);
      show.said(sim, word[what] ?? `take:${what}`);
      sim.t += 0.15;
      show.step(sim);
      expect(scene.children.filter((o) => o.visible), what).toHaveLength(1);
      // (And it goes by itself.)
      sim.t += 1.2;
      show.step(sim);
      expect(scene.children.filter((o) => o.visible), what).toHaveLength(0);
      show.dispose();
      expect(scene.children, what).toHaveLength(0);
    }
  });
  it("never two at once, and a spin that beat nobody has none", () => {
    const scene = new THREE.Scene(), show = new TakeShow(scene, 20, 40, ghost), sim = down("magnet");
    show.said(sim, "take:magnet");
    show.step(sim);
    show.said(sim, "take:jump");
    show.step(sim);
    expect(scene.children).toHaveLength(1);
    expect([pictureOf("take:spin", "spin"), pictureOf("take:spin:none", "spin"), pictureOf("drag:me:d", "freight")]).toEqual([null, null, null]);
    expect([swell(-1), swell(SHOWS / 2), swell(SHOWS)]).toEqual([0, 1, 0]);
  });
});
