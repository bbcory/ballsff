import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import { coralSky } from "./coral-sky";
import { skyOf } from "./town-light";
import { CLOUD_H, CLOUD_W, CLOUDS, paintClouds } from "./sky-clouds";

const paint = (sort: number) => {
  const out = new Uint8Array(CLOUD_W * CLOUD_H * 2);
  for (const _ of paintClouds(sort, out));
  return out;
};

describe("the sky over the town", () => {
  const all = CLOUDS.map((_, i) => paint(i));
  it("the clouds go round without a seam", () => {
    for (const m of all) {
      let [seam, inside] = [0, 0];
      for (let y = 8; y < CLOUD_H; y++) {
        const at = (x: number) => m[(y * CLOUD_W + x) * 2]!;
        seam = Math.max(seam, Math.abs(at(0) - at(CLOUD_W - 1)));
        for (let x = 1; x < CLOUD_W; x++) inside = Math.max(inside, Math.abs(at(x) - at(x - 1)));
      }
      expect(seam).toBeLessThanOrEqual(inside);
    }
  });
  it("each street has its own, the same every time, with blue left between them and none on the horizon", () => {
    expect(paint(0)).toEqual(all[0]);
    expect(new Set(all.map((m) => m.join())).size).toBe(CLOUDS.length);
    for (const m of all) {
      let covered = 0;
      for (let i = 0; i < m.length; i += 2) if (m[i]! > 150) covered++;
      expect(covered / (CLOUD_W * CLOUD_H)).toBeGreaterThan(0.05);
      expect(covered / (CLOUD_W * CLOUD_H)).toBeLessThan(0.36);
      for (let x = 0; x < CLOUD_W; x++) expect(m[x * 2]).toBe(0);
    }
  });
});

describe("the clouds kept", () => {
  it("are two streets' at most, and are painted again on coming back", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "performance"] });
    const look = skyOf(false, [0.5, 0.27, -0.83], [0.36, 0.3, -0.88]);
    const skies = [0, 1, 2, 3].map((sort) => coralSky(look, { value: 0 }, (x) => x, undefined, undefined, sort));
    const uniforms = (i: number) => (skies[i]!.material as THREE.ShaderMaterial).uniforms;
    const held = () => skies.map((_, i) => (uniforms(i)["clouds"]!.value as THREE.DataTexture).image.width === CLOUD_W);
    const walk = (i: number) => {
      for (let n = 0; n < 200; n++) {
        (skies[i]!.onBeforeRender as () => void)();
        vi.advanceTimersByTime(50);
      }
    };
    for (const i of [0, 1, 2, 3]) walk(i);
    expect(held()).toEqual([false, false, true, true]);
    walk(0);
    expect(held()).toEqual([true, false, false, true]);
    expect(uniforms(0)["shown"]!.value).toBe(1);
    vi.useRealTimers();
  });
});
