/**
 * City · Field Street's own kind of house (Jarvis, Dec 30): painted boards, a porch on posts over the pavement, a gable against the sky
 * and a flag out. Laid over the houses along the left pavement: wall at x = -24, street toward +x.
 */
import * as THREE from "three";
import { col } from "@/components/park/courts/kit";
import { BAYS } from "./deep";
import { litPane, type Panes } from "./lit-pane";

type V3 = [number, number, number];
export interface Wood extends Panes {
  night: boolean;
  bar(a: V3, b: V3, r: number, c: THREE.Color): void;
  add(shape: THREE.BufferGeometry, c: THREE.Color, x: number, y: number, z: number): void;
  block(x0: number, x1: number, z0: number, z1: number): void;
}

/** Which houses are wood, by where they begin, and what color. */
export const WOOD: Record<number, string> = { 60: "#b0473a", 24: "#7fa487", [-4]: "#e0b050" };

/** Boards over one upstairs bay, round its window: p to q along the wall. */
export function boards(k: Wood, z0: number, z1: number, y: number, tall: number, bay: keyof typeof BAYS, kind: number, paint: string): void {
  const [u0, u1, t0, t1] = BAYS[bay].win[kind] ?? BAYS[bay].win[0]!;
  const zw = (u: number) => z0 + (z1 - z0) * u, c = col(paint), dark = c.clone().multiplyScalar(0.82), white = col("#f6efe2");
  const [top, foot] = [y + tall * (1 - t0), y + tall * (1 - t1)];
  const lay = (a: number, b: number, lo: number, hi: number, tone: THREE.Color) => k.slab(-24, -23.82, lo, hi, zw(b), zw(a), tone);
  for (let h = y, i = 0; h < y + tall - 0.05; h += 0.9, i++) {
    const hi = Math.min(h + 0.9, y + tall), tone = i % 2 ? dark : c;
    if (hi <= foot - 0.1 || h >= top + 0.1) lay(0, 1, h, hi, tone);
    else {
      lay(0, u0, h, hi, tone);
      lay(u1, 1, h, hi, tone);
    }
  }
  // (After dark most are at home.)
  const who = Math.abs(Math.round(z0 * 7 + y * 3)) % 7;
  if (k.night && who !== 3) litPane(k, zw(u0), zw(u1), foot, top + 0.6, (["warm", "who", "warm", "warm", "rose", "set", "warm"] as const)[who]!);
  // White round the window.
  k.slab(-24, -23.4, top, top + 0.55, zw(u1) - 0.5, zw(u0) + 0.5, white);
  k.slab(-24, -23.25, foot - 0.45, foot, zw(u1) - 0.7, zw(u0) + 0.7, white);
  for (const [u, s] of [[u0, 1], [u1, -1]] as const) k.slab(-24, -23.5, foot, top, zw(u), zw(u) + 0.42 * s, white);
}

/** The porch, the gable and the flag of a wood house from z0 to z1 (z0 the larger), its roof at `top`. */
export function wooden(k: Wood, z0: number, z1: number, top: number, paint: string, i: number): void {
  const { slab, bar, add, block } = k, white = col("#f6efe2"), c = col(paint), roof = col("#3f4650");
  const wide = z0 - z1, mid = (z0 + z1) / 2, out = -19.4;
  // ── the porch ──
  slab(-24, out + 0.5, 12.2, 12.6, z1, z0, white);
  slab(-24, out + 0.8, 12.6, 13.1, z1 - 0.2, z0 + 0.2, roof);
  const posts = Math.max(2, Math.round(wide / 11) + 1);
  for (let n = 0; n < posts; n++) {
    const z = z0 - 0.5 - ((wide - 1) * n) / (posts - 1);
    slab(out - 0.35, out + 0.35, 0.5, 12.2, z - 0.35, z + 0.35, white);
    slab(out - 0.55, out + 0.55, 0.5, 1.3, z - 0.55, z + 0.55, col("#8d8578"));
    slab(out - 0.55, out + 0.55, 11.4, 12.2, z - 0.55, z + 0.55, white);
    block(out - 0.4, out + 0.4, z - 0.4, z + 0.4);
  }
  // ── the gable ──
  const half = wide / 2, rise = Math.min(9, wide * 0.3);
  const shape = new THREE.Shape([new THREE.Vector2(-half, 0), new THREE.Vector2(half, 0), new THREE.Vector2(0, rise)]);
  add(new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false }).rotateY(Math.PI / 2), c, -24.6, top + 0.6, mid);
  for (const s of [-1, 1]) bar([-23.3, top + 0.7, mid + s * (half + 0.6)], [-23.3, top + 1.0 + rise, mid], 0.42, white);
  add(new THREE.TorusGeometry(1.3, 0.22, 5, 14).rotateY(Math.PI / 2), white, -23.5, top + 0.6 + rise * 0.4, mid);
  add(new THREE.CircleGeometry(1.2, 14).rotateY(Math.PI / 2), col("#2b3a5a"), -23.52, top + 0.6 + rise * 0.4, mid);
  // ── the flag, on a pole out of the wall (colours of nobody's club) ──
  const [first, second] = ([["#1f4f9a", "#f6efe2"], ["#c8323a", "#ffd23a"], ["#1f7a4a", "#f6efe2"]] as const)[i % 3]!;
  const z = z1 + 2.2, y = 20;
  bar([-24, y + 1.2, z], [-18.4, y + 1.2, z], 0.17, white);
  slab(-23.2, -18.6, y - 2.6, y + 1.0, z - 0.08, z + 0.08, col(first));
  slab(-23.2, -18.6, y - 1.3, y - 0.3, z + 0.08, z + 0.14, col(second));
  slab(-22.7, -21.3, y - 0.3, y + 0.8, z + 0.08, z + 0.14, col(second));
}
