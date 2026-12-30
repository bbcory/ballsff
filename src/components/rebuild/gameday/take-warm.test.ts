import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { TakeWarm } from "./take-warm";

describe("a takeover's paints before the snap", () => {
  it("each is drawn once, one a picture and only when built, then nothing of it is left in the picture", async () => {
    let built = () => {};
    const into: unknown[] = [], r = { getRenderTarget: () => null, setRenderTarget: (t: unknown) => into.push(t), compileAsync: () => new Promise<void>((ok) => (built = ok)) } as unknown as THREE.WebGLRenderer;
    const scene = new THREE.Scene(), first = {} as THREE.WebGLRenderTarget, w = new TakeWarm(r, scene, new THREE.PerspectiveCamera(), first), seen = () => w.group.children.map((o) => (o.visible ? 1 : 0)).join("");
    expect(into).toEqual([first, null]);
    w.step();
    expect(seen()).toBe("00000");
    built();
    await new Promise((ok) => setTimeout(ok, 5));
    const said = Array.from({ length: 7 }, () => (w.step(), seen()));
    expect(said).toEqual(["10000", "01000", "00100", "00010", "00001", "00000", "00000"]);
    expect(w.done).toBe(true);
    // (No size: nothing of it can be seen in the pictures it is drawn in.)
    for (const o of w.group.children as THREE.Mesh[]) expect([...o.geometry.getAttribute("position").array].every((v) => v === 0)).toBe(true);
    w.dispose();
    expect(scene.children).toHaveLength(0);
  });
});
