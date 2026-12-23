import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { FOOTBALL_GEAR } from "@/lib/career/nfl/world/gear";
import { dressCareerPlayer } from "./gear-draw";

const parts = () => {
  const o = () => new THREE.Object3D();
  return { root: o(), pelvis: o(), torso: o(), head: o(), upperArm: [o(), o()], forearm: [o(), o()], hand: [o(), o()], thigh: [o(), o()], shin: [o(), o()], foot: [o(), o()] } as never;
};
const ctx = (pick: Record<string, string>) => ({ pick, colors: { jersey: "#112233", trim: "#ffffff", pants: "#ffffff", sock: "#112233", shoe: "#111111", glove: "#111111", skin: "#8d5524" }, big: false });
const count = (p: { [k: string]: THREE.Object3D | THREE.Object3D[] }) => Object.values(p).flat().reduce((n, o) => n + o.children.length, 0);

describe("football gear on the model", () => {
  it("a plain outfit adds nothing; every piece adds a mesh to the right joint and cleans up after itself", () => {
    const bare = parts();
    dressCareerPlayer(bare, ctx({}));
    expect(count(bare)).toBe(0);
    const p = parts();
    const all = { visor: "mirror", mouth: "hang", eyeBlack: "wide", neck: "roll", backPlate: "high", towel: "left", warmer: "warmer", sleeveL: "full", sleeveR: "shooter", bicepL: "double", wristR: "coach", elbowL: "pad", legSleeveL: "full", pants: "above", spats: "both" };
    const undo = dressCareerPlayer(p, ctx(all));
    const pp = p as unknown as { head: THREE.Object3D; torso: THREE.Object3D; pelvis: THREE.Object3D; upperArm: THREE.Object3D[]; foot: THREE.Object3D[] };
    expect(pp.head.children.length).toBe(4);
    expect(pp.torso.children.length).toBe(2);
    expect(pp.pelvis.children.length).toBe(2);
    expect(pp.upperArm[0]?.children.length).toBe(3);
    expect(pp.foot[1]?.children.length).toBe(1);
    undo();
    expect(count(p)).toBe(0);
  });

  it("every option it draws is one the gear list offers", () => {
    const slots = new Map(FOOTBALL_GEAR.map((g) => [g.k, new Set(g.options?.map((o) => o.id))]));
    for (const [k, v] of Object.entries({ visor: ["clear", "smoke", "mirror", "gold"], neck: ["roll", "collar"], backPlate: ["low", "high"], towel: ["front", "left", "right", "back"], spats: ["tape", "spats", "both"] })) for (const id of v) expect(slots.get(k)?.has(id), `${k}:${id}`).toBe(true);
  });
});
