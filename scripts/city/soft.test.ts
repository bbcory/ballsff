import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { flat, softened, softly, unpack } from "./soft";
import { bake } from "./soft-bake";

const open = (b: Uint8Array) => { const u = gunzipSync(b); return unpack(u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength) as ArrayBuffer); };

describe("dark in the corners", () => {
  it("is darker where a wall meets the ground than out on it, and warm by sunny ground", async () => {
    const root = new THREE.Group(), m = new THREE.MeshBasicMaterial();
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), m), wall = new THREE.Mesh(new THREE.BoxGeometry(2, 14, 40), m);
    wall.position.set(-9, 7, 0);
    root.add(ground, wall);
    const { bytes } = await bake(root, { x0: -12, x1: 12, y0: -0.4, y1: 8, z0: -6, z1: 6 }, [1, 1, 0]);
    const { head: h, fine } = open(bytes);
    const at = (x: number, y: number, z: number, k: 0 | 1) => { const c = [x, y, z].map((v, i) => Math.floor((v - h.at[i]!) / h.cell)) as [number, number, number]; return fine[((c[2] * h.n[1] + c[1]) * h.n[0] + c[0]) * 2 + k]!; };
    expect(at(-7.4, 0.6, 0, 0)).toBeLessThan(at(6, 0.6, 0, 0) - 40);
    expect(at(-7.4, 1.5, 0, 1)).toBeGreaterThan(20);
  }, 60_000);
  it("the street's file opens, and is small enough to come beside everything else", () => {
    const b = readFileSync(new URL("../../public/rebuild-data/city/soft-coral.bin", import.meta.url));
    expect(b.length).toBeLessThan(600_000);
    // (A street half built, or walls taken for wire, made a file half as big.)
    expect(b.length).toBeGreaterThan(250_000);
    const { head, fine, coarse } = open(b);
    expect(fine.length).toBe(head.n[0] * head.n[1] * head.n[2] * 2);
    expect(coarse.length).toBe(head.m[0] * head.m[1] * head.m[2] * 4);
  });
  it("lies flat in a picture any phone can hold, every cell in its place", () => {
    for (const street of ["coral", "hoops-street", "hoops-gym", "field", "drip", "home", "pack", "shoe-wide", "shoe-up"]) {
      const s = open(readFileSync(new URL(`../../public/rebuild-data/city/soft-${street}.bin`, import.meta.url))), f = flat(s), [n, m] = [s.head.n, s.head.m];
      expect(Math.max(f.w, f.h), street).toBeLessThanOrEqual(2048);
      expect(f.data.length, street).toBe(f.w * f.h * 4);
      for (const [x, y, z] of [[0, 0, 0], [n[0] - 1, n[1] - 1, n[2] - 1], [3, 7, 11], [n[0] >> 1, n[1] >> 1, n[2] >> 1]] as const) {
        const at = ((Math.floor(y / f.row[0]) * n[2] + z) * f.w + (y % f.row[0]) * n[0] + x) * 4;
        expect(f.data[at], `${street} ${x} ${y} ${z}`).toBe(s.fine[((z * n[1] + y) * n[0] + x) * 2]);
      }
      const [x, y, z] = [m[0] - 1, m[1] - 1, m[2] - 1];
      expect(f.data[((f.down + Math.floor(y / f.row[1]) * m[2] + z) * f.w + (y % f.row[1]) * m[0] + x) * 4]).toBe(s.coarse[((z * m[1] + y) * m[0] + x) * 4]);
    }
  });
  it("is the last thing a shader does, once a material", () => {
    const [v, f] = softened("void main() { gl_Position = vec4(1.0); }", "void main() { if (true) { } gl_FragColor = vec4(1.0); }");
    expect(v.trimEnd().endsWith("}")).toBe(true);
    expect(f.lastIndexOf("gl_FragColor.rgb = softly")).toBeGreaterThan(f.lastIndexOf("gl_FragColor = vec4"));
    const m = new THREE.MeshBasicMaterial(), o = new THREE.Mesh(new THREE.BoxGeometry(), m);
    softly(o);
    const key = m.customProgramCacheKey();
    softly(o);
    expect(m.customProgramCacheKey()).toBe(key);
    // (A glow laid over things is no thing.)
    const glow = new THREE.MeshBasicMaterial({ blending: THREE.AdditiveBlending }), was = glow.customProgramCacheKey();
    softly(new THREE.Mesh(new THREE.BoxGeometry(), glow));
    expect(glow.customProgramCacheKey()).toBe(was);
  });
});
