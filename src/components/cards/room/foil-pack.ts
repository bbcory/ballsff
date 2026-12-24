/**
 * A foil pack you can tear (Cards 4). Its puffed shape comes from a cloth
 * simulation (art.pack) and its wrinkles from a picture (art.foil); the print is
 * the app's own, painted once. The top tears along a jagged line: what's torn
 * curls away from the pack and the mouth opens behind it.
 */
import * as THREE from "three";

import type { PackArtSpec } from "@/lib/card-art";
import { drawPackPrint3, PACK3_H, PACK3_W } from "@/lib/card-print3";
import type { OpeningArt } from "../stage/opening-art";

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => { const x = clamp01(v); return x * x * (3 - 2 * x); };

/** The torn edge at u (0…1 across): how far it strays from a straight line, as a share of the pack's height. */
export function jag(u: number): number {
  const saw = (k: number, s: number) => { const x = u * k + s; return Math.abs((x - Math.floor(x)) * 2 - 1) - 0.5; };
  return 0.006 * Math.sin(u * 9.1 + 0.6) + 0.007 * saw(17, 0.3) + 0.004 * saw(41, 0.7);
}

/**
 * Where a point of the strip goes once the tear has passed it by `s` metres: it rolls up
 * around a circle, then runs on straight. Returns how far it still reaches along the pack, and how far out.
 */
export function curl(s: number, r = 0.05, max = 2.5): { along: number; out: number; angle: number } {
  if (s <= 0) return { along: 0, out: 0, angle: 0 };
  const a = Math.min(s / r, max), rest = Math.max(0, s - r * max);
  return { along: r * Math.sin(a) + rest * Math.cos(a), out: r * (1 - Math.cos(a)) + rest * Math.sin(a), angle: a };
}

interface Sheet { geo: THREE.BufferGeometry; base: Float32Array; u: Float32Array; t: Float32Array; side: Float32Array }

/** The wrapper's print, painted once. */
export function wrapperPrint(spec: PackArtSpec, k = 1): HTMLCanvasElement {
  const c = document.createElement("canvas"); c.width = PACK3_W * k; c.height = PACK3_H * k;
  const g = c.getContext("2d"); if (g) { g.scale(k, k); drawPackPrint3(g, spec, true); }
  return c;
}
/** The closed pack at any size (`w` across), light enough to hang twenty of them in the air. Groups: 0 front, 1 back. */
export function closedPack(art: OpeningArt, w: number, cols = 18, rows = 28): THREE.BufferGeometry {
  const [cx, cy] = art.packGrid, k = w / 0.22, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let side = 0; side < 2; side += 1) for (let r = 0; r <= rows; r += 1) for (let c = 0; c <= cols; c += 1) {
    const i = (side * (cx + 1) * (cy + 1) + Math.round((r / rows) * cy) * (cx + 1) + Math.round((c / cols) * cx)) * 3;
    pos.push((art.pack[i]! / 1e5) * k, (art.pack[i + 1]! / 1e5) * k, (art.pack[i + 2]! / 1e5) * k); uv.push(c / cols, 1 - r / rows);
    if (r < rows && c < cols) { const a = side * (cols + 1) * (rows + 1) + r * (cols + 1) + c, b = a + cols + 1; if (side) idx.push(a, b + 1, b, a, a + 1, b + 1); else idx.push(a, b, b + 1, a, b + 1, a + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.addGroup(0, idx.length / 2, 0); g.addGroup(idx.length / 2, idx.length / 2, 1); g.computeVertexNormals();
  return g;
}

export class FoilPack {
  readonly body = new THREE.Group();
  /** The part above the tear. Its origin is the strip's middle. */
  readonly strip = new THREE.Group();
  private art: OpeningArt;
  private w: number;
  private h: number;
  private cut: number;
  private bodySheet: Sheet;
  private stripSheet: Sheet;
  private trash: Array<{ dispose: () => void }> = [];
  private was = "";

  constructor(art: OpeningArt, spec: PackArtSpec, env: THREE.Texture | null, o: { w: number; h: number; strip: number; anisotropy: number }) {
    this.art = art; this.w = o.w; this.h = o.h; this.cut = o.strip;
    const print = new THREE.CanvasTexture(wrapperPrint(spec)); print.colorSpace = THREE.SRGBColorSpace; print.anisotropy = o.anisotropy;
    const foil = new THREE.Texture(art.foil); foil.flipY = false; foil.anisotropy = o.anisotropy; foil.generateMipmaps = true; foil.minFilter = THREE.LinearMipmapLinearFilter; foil.needsUpdate = true;
    const scale = new THREE.Vector2(0.9, 0.9);
    const front = new THREE.MeshPhysicalMaterial({ map: print, metalness: 0.42, roughness: 0.27, normalMap: foil, normalScale: scale, clearcoat: 0.6, clearcoatRoughness: 0.1, clearcoatNormalMap: foil, clearcoatNormalScale: scale, envMap: env, envMapIntensity: 1 });
    const silver = new THREE.MeshStandardMaterial({ color: 0xb9bec8, metalness: 1, roughness: 0.3, normalMap: foil, normalScale: scale, envMap: env, envMapIntensity: 0.8 });
    const inside = new THREE.MeshStandardMaterial({ color: 0x8d929c, metalness: 0.9, roughness: 0.42, normalMap: foil, normalScale: scale, envMap: env, envMapIntensity: 0.5, side: THREE.BackSide });
    this.bodySheet = this.sheet(o.strip, 1, 56, 0);
    this.stripSheet = this.sheet(0, o.strip, 10, -(o.h / 2 - (o.h * o.strip) / 2));
    for (const [s, into] of [[this.bodySheet, this.body], [this.stripSheet, this.strip]] as const) {
      into.add(new THREE.Mesh(s.geo, [front, silver]), new THREE.Mesh(s.geo, [inside, inside]));
      this.trash.push(s.geo);
    }
    this.trash.push(print, foil, front, silver, inside);
  }

  /** A point of the closed pack: side 0 front / 1 back, u across, t down. */
  private at(side: number, u: number, t: number, out: Float32Array, i: number) {
    const [cx, cy] = this.art.packGrid, P = this.art.pack, row = cx + 1, first = side * row * (cy + 1);
    const x = clamp01(u) * cx, y = clamp01(t) * cy, x0 = Math.min(cx - 1, Math.floor(x)), y0 = Math.min(cy - 1, Math.floor(y)), fx = x - x0, fy = y - y0;
    for (let k = 0; k < 3; k += 1) {
      const v = (dy: number, dx: number) => P[(first + (y0 + dy) * row + x0 + dx) * 3 + k]!;
      out[i + k] = ((v(0, 0) * (1 - fx) + v(0, 1) * fx) * (1 - fy) + (v(1, 0) * (1 - fx) + v(1, 1) * fx) * fy) / 1e5;
    }
  }

  private sheet(t0: number, t1: number, rows: number, dy: number): Sheet {
    const cols = 64, n = (cols + 1) * (rows + 1) * 2;
    const base = new Float32Array(n * 3), uv = new Float32Array(n * 2), U = new Float32Array(n), T = new Float32Array(n), S = new Float32Array(n);
    const idx: number[] = [];
    let i = 0;
    for (let side = 0; side < 2; side += 1) {
      const first = i;
      for (let r = 0; r <= rows; r += 1) for (let c = 0; c <= cols; c += 1, i += 1) {
        const u = c / cols; let t = t0 + ((t1 - t0) * r) / rows;
        // both sides of the tear follow the same ragged line
        const near = 1 - Math.min(1, Math.abs(t - this.cut) / 0.05);
        t += jag(u) * near;
        this.at(side, u, t, base, i * 3); base[i * 3 + 1]! += dy;
        uv[i * 2] = u; uv[i * 2 + 1] = 1 - t; U[i] = u; T[i] = t; S[i] = side;
      }
      for (let r = 0; r < rows; r += 1) for (let c = 0; c < cols; c += 1) {
        const a = first + r * (cols + 1) + c, b = a + cols + 1;
        if (side === 0) idx.push(a, b, b + 1, a, b + 1, a + 1); else idx.push(a, b + 1, b, a, a + 1, b + 1);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(base.slice(), 3)); geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); geo.setIndex(idx);
    geo.addGroup(0, idx.length / 2, 0); geo.addGroup(idx.length / 2, idx.length / 2, 1);
    geo.computeVertexNormals();
    return { geo, base, u: U, t: T, side: S };
  }

  /** p: how far the tear has run (0…1), from the left when dir is 1. open: how wide the mouth stands (0…1). */
  pose(p: number, dir: number, open: number) {
    const key = `${p.toFixed(3)}:${dir}:${open.toFixed(3)}`;
    if (key === this.was) return;
    this.was = key;
    const { w } = this, sign = dir > 0 ? 1 : -1, xf = sign * (-w / 2 + p * w);
    // the strip: whatever the tear has passed rolls up and away
    const s = this.stripSheet, sp = s.geo.getAttribute("position") as THREE.BufferAttribute, S = sp.array as Float32Array;
    for (let i = 0; i < s.u.length; i += 1) {
      const x = s.base[i * 3]!, y = s.base[i * 3 + 1]!, z = s.base[i * 3 + 2]!;
      const c = p > 0 ? curl((xf - x) * sign) : { along: 0, out: 0, angle: 0 };
      const torn = c.angle > 0;
      S[i * 3] = torn ? xf - sign * c.along - sign * z * Math.sin(c.angle) : x;
      S[i * 3 + 1] = y + c.out * 0.3;
      S[i * 3 + 2] = torn ? c.out + z * Math.cos(c.angle) : z;
    }
    sp.needsUpdate = true; s.geo.computeVertexNormals();
    // the mouth: front and back part behind the tear, widest in the middle
    const b = this.bodySheet, bp = b.geo.getAttribute("position") as THREE.BufferAttribute, B = bp.array as Float32Array;
    for (let i = 0; i < b.u.length; i += 1) {
      const t = b.t[i]!, fall = clamp01(1 - (t - this.cut) / 0.26);
      if (fall <= 0) continue;
      const u = b.u[i]!, x = b.base[i * 3]!;
      const passed = smooth(((xf - x) * sign) / 0.05), arch = Math.pow(Math.max(0, 1 - Math.pow(2 * u - 1, 2)), 0.8);
      const k = (0.22 * p * passed + open) * arch * fall * fall, front = b.side[i] === 0;
      B[i * 3 + 1] = b.base[i * 3 + 1]! - (front ? 0.012 : 0.004) * k;
      B[i * 3 + 2] = b.base[i * 3 + 2]! + (front ? 0.026 : -0.012) * k;
    }
    bp.needsUpdate = true; b.geo.computeVertexNormals();
  }

  dispose() { for (const x of this.trash) x.dispose(); }
}
