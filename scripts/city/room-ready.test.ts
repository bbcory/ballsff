import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { forgetful, roomShaders, throwOut } from "./room-ready";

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

describe("a mirror's shaders", () => {
  it("are waited for by themselves, not by what the room draws with meanwhile", async () => {
    let linked = false;
    const programs: { isReady(): boolean }[] = [{ isReady: () => true }];
    const r = { info: { programs }, compileAsync: async () => undefined, setRenderTarget: () => undefined, compile: () => void programs.push({ isReady: () => linked }) };
    let done = false;
    const all = roomShaders(r as unknown as THREE.WebGLRenderer, new THREE.Scene(), new THREE.Camera(), true).then(() => (done = true));
    await new Promise((go) => setTimeout(go, 80));
    expect(done).toBe(false);
    linked = true;
    await all;
    expect(done).toBe(true);
  });
});

it("a thrown street's kept materials let go of its own pictures, and of no others", () => {
  const [own, shared] = [new THREE.Texture(), new THREE.Texture()];
  const m = new THREE.ShaderMaterial({ uniforms: { paint: { value: own }, sky: { value: shared }, n: { value: 1 } } });
  let [gone, kept] = [false, true];
  own.addEventListener("dispose", () => (gone = true));
  m.addEventListener("dispose", () => (kept = false));
  throwOut([own, m], true);
  expect([gone, kept, m.uniforms["paint"]!.value, m.uniforms["sky"]!.value, m.uniforms["n"]!.value]).toEqual([true, true, null, shared, 1]);
  throwOut([m], false);
  expect(kept).toBe(false);
});
