import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { forgetful, roomShaders, offChip } from "./room-ready";
import { spent } from "./corner-kit";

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

describe("a street put aside while he is in a room", () => {
  const street = () => {
    const sheet = new THREE.DataTexture(new Uint8Array([1, 2, 3, 4]), 1, 1);
    spent(sheet);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: sheet })), scene = new THREE.Scene();
    const her = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
    scene.add(road, her);
    let there = true;
    return { sheet, scene, her, trash: [sheet, road.geometry, road.material, { dispose: () => void ((there = false), her.removeFromParent()) }], people: () => there };
  };
  it("leaves the graphics chip and comes back whole: with its painted ground and its people", () => {
    const s = street();
    let off = 0;
    for (const o of [s.sheet, s.her.geometry]) (o as THREE.EventDispatcher<{ dispose: object }>).addEventListener("dispose", () => off++);
    offChip(s.trash, s.scene);
    expect(off).toBe(2);
    expect((s.sheet.image as { data: Uint8Array | null }).data).toEqual(new Uint8Array([1, 2, 3, 4]));
    expect(s.people()).toBe(true);
    expect(s.her.parent).toBe(s.scene);
  });
  it("thrown away for good its sheets give their points back", () => {
    const s = street();
    for (const o of s.trash) o.dispose();
    expect((s.sheet.image as { data: Uint8Array | null }).data).toBeNull();
    expect(s.people()).toBe(false);
  });
});
