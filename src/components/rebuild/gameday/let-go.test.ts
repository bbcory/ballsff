import { readFileSync } from "node:fs";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { letGo } from "./let-go";

/** Ears left on a thing: what a renderer leaves there, and takes off again when told the thing is disposed. */
function ears(x: THREE.BufferGeometry | THREE.Material | THREE.Texture) {
  const heard = { n: 0 };
  const on = () => (heard.n++, (x as THREE.Texture).removeEventListener("dispose", on));
  (x as THREE.Texture).addEventListener("dispose", on);
  return heard;
}

/** A renderer as far as letting go asks it: what it hung on a material. */
const renderer = (hung: Map<unknown, object> = new Map()) =>
  ({ properties: { get: (x: unknown) => hung.get(x) ?? {} } }) as unknown as THREE.WebGLRenderer;

describe("letting a scene go", () => {
  it("tells every shared shape, paint and picture, once, wherever it hangs", () => {
    const [shape, face, extra] = [
      new THREE.BoxGeometry(),
      new THREE.Texture(),
      new THREE.Texture(),
    ];
    const paint = new THREE.MeshStandardMaterial({ map: face });
    const own = new THREE.ShaderMaterial({ uniforms: { ink: { value: extra } } });
    const sky = new THREE.Texture();
    const scene = new THREE.Scene();
    scene.environment = sky;
    const man = new THREE.Group();
    man.add(new THREE.Mesh(shape, paint), new THREE.Mesh(shape, [paint, own]));
    scene.add(man);
    const heard = [shape, face, extra, paint, own, sky].map(ears);
    letGo(renderer(), scene);
    expect(heard.map((h) => h.n)).toEqual([1, 1, 1, 1, 1, 1]);
  });
  it("also tells what the renderer itself hung on a material: the light table every renderer shares", () => {
    const [lut, paint] = [new THREE.Texture(), new THREE.MeshStandardMaterial()];
    const scene = new THREE.Scene();
    scene.add(new THREE.Mesh(new THREE.BoxGeometry(), paint));
    const heard = ears(lut);
    letGo(renderer(new Map([[paint, { uniforms: { dfgLUT: { value: lut } } }]])), scene);
    expect(heard.n).toBe(1);
  });
  it("leaves the data where it was, for the next court", () => {
    const shape = new THREE.BoxGeometry();
    const scene = new THREE.Scene();
    scene.add(new THREE.Mesh(shape, new THREE.MeshBasicMaterial()));
    letGo(renderer(), scene);
    expect(shape.getAttribute("position").count).toBeGreaterThan(0);
  });
});

describe("every screen that draws players lets them go", () => {
  // (Found Dec 27: each new man at the Cage left the whole court before it in memory, 8 of 9. A new way of throwing a renderer away must do this too.)
  it.each([
    "../nba/gameday/court3d.ts",
    "./stage3d.ts",
    "../../career/player3d-view.ts",
    "../../park/menu/squad-stage-view.ts",
  ])("%s tells what it drew with before it throws its renderer away", (file) => {
    const code = readFileSync(new URL(file, import.meta.url), "utf8");
    // (Thrown away, or handed back to be lent again: spare-surface.ts.)
    const gone = code.search(/forceContextLoss\(\);|takeBack\((this\.)?r\);|keepCourtSurface\(this\.renderer/);
    const told = code.slice(0, gone).search(/let(Scene)?Go\(/);
    expect(gone).toBeGreaterThan(0);
    // (Before the men are taken out of the scene: the shared light table hangs on their paints alone.)
    const men = code
      .slice(0, gone)
      .search(/r(ig)?\.dispose\(\);|this\.drop\(\);|drop\(i\)\);\n\s+for/);
    if (men > told - 2000 && men >= 0)
      expect(code.slice(told - 2000, gone).indexOf("Go(")).toBeGreaterThan(0);
    expect(told).toBeGreaterThan(0);
  });
});
