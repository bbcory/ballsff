/** City · his sunny side is lit on him alone, and only ever brighter. */
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { selfOf, sunHim, takesSun } from "./sun";

const one = () => new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
const shader = (m: THREE.Material) => {
  const s = { uniforms: {} as Record<string, { value: unknown }>, vertexShader: "#include <project_vertex>", fragmentShader: "#include <dithering_fragment>" };
  m.onBeforeCompile(s as never, undefined as never);
  return s;
};

describe("the sunny side of his own player", () => {
  it("is on for him and off for everybody else", () => {
    const [him, other] = [one(), one()];
    takesSun(him);
    takesSun(other);
    sunHim(him, []);
    expect(shader(him.material).uniforms["sunSelf"]!.value).toBe(1);
    expect(shader(other.material).uniforms["sunSelf"]!.value).toBe(0);
  });

  it("is set whichever of the two comes first", () => {
    const him = one();
    sunHim(him, []);
    takesSun(him);
    expect(shader(him.material).uniforms["sunSelf"]).toBe(selfOf(him.material));
    expect(selfOf(him.material).value).toBe(1);
  });

  it("only adds light", () => {
    const him = one();
    takesSun(him);
    expect(shader(him.material).fragmentShader).toContain("gl_FragColor.rgb *= 1.0 + 0.45 * lit");
  });
});
