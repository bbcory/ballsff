import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { forgetful } from "./room-ready";

describe("a room that has been left", () => {
  const shared = new THREE.Texture();
  const room = () => {
    // (As three does it: drawing a thing asks that thing to say when it is thrown away.)
    const own = () => undefined;
    const r = { render: () => shared.addEventListener("dispose", own), compile: () => new Set(), setRenderTarget: () => undefined, initTexture: () => undefined };
    return { r: r as unknown as THREE.WebGLRenderer, held: () => shared.hasEventListener("dispose", own) };
  };
  it("is let go by what it drew, even if a last picture was still waiting", () => {
    const { r, held } = room(), forget = forgetful(r), draw = () => r.render(new THREE.Scene(), new THREE.Camera());
    draw();
    expect(held()).toBe(true);
    forget();
    draw();
    expect(held()).toBe(false);
  });
  it("leaves alone what others ask of the same thing", () => {
    const { r } = room(), forget = forgetful(r), street = () => undefined;
    shared.addEventListener("dispose", street);
    forget();
    expect(shared.hasEventListener("dispose", street)).toBe(true);
  });
});
