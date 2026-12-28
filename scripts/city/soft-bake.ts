/**
 * City · works out soft.ts's two pictures for a street that stands (run ahead of time by soft-bake.sh's page, never in the game): from every
 * spot of air near a surface, how much is open round it within a few feet, how much sun-lit ground it sees, and what the shining windows
 * give it. From the street's own triangles, so whatever is built is in it.
 */
import * as THREE from "three";
import type { SoftHead } from "./soft";

/** The part of a street that is worked out, in feet. */
export interface Area { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number }
const WIDE = 1.5;
/** How far sunny ground still gives light; how far a window reaches. */
const [BACK, REACH] = [11, 13];

const solid = (m: THREE.Material): boolean => m.visible && !/Shadow/.test(m.type) && m.blending !== THREE.AdditiveBlending && !(m.transparent && !m.alphaTest && m.opacity < 0.6) && !(!m.depthWrite && !m.alphaTest);

/** All faces that stand still, in one list, and squares of air that know which faces go through them. */
class Faces {
  /** a, edge to b, edge to c: nine numbers a face. */
  t: Float32Array;
  readonly up: Float32Array;
  private readonly start: Int32Array;
  private readonly list: Int32Array;
  readonly n: [number, number, number];
  static readonly SIDE = 2;
  constructor(tris: number[], readonly a: Area) {
    this.t = new Float32Array(tris);
    const count = tris.length / 9, S = Faces.SIDE;
    this.n = [Math.ceil((a.x1 - a.x0) / S), Math.ceil((a.y1 - a.y0) / S), Math.ceil((a.z1 - a.z0) / S)];
    this.up = new Float32Array(count);
    const per = new Int32Array(this.n[0] * this.n[1] * this.n[2] + 1);
    const over = (i: number, f: (c: number) => void) => {
      const T = this.t, o = i * 9, lo = [0, 0, 0], hi = [0, 0, 0];
      const base = [a.x0, a.y0, a.z0];
      for (let k = 0; k < 3; k++) {
        const [p, b, c] = [T[o + k]!, T[o + k]! + T[o + 3 + k]!, T[o + k]! + T[o + 6 + k]!];
        lo[k] = Math.max(0, Math.floor((Math.min(p, b, c) - 0.01 - base[k]!) / S));
        hi[k] = Math.min(this.n[k]! - 1, Math.floor((Math.max(p, b, c) + 0.01 - base[k]!) / S));
      }
      for (let z = lo[2]!; z <= hi[2]!; z++) for (let y = lo[1]!; y <= hi[1]!; y++) for (let x = lo[0]!; x <= hi[0]!; x++) f((z * this.n[1] + y) * this.n[0] + x);
    };
    for (let i = 0; i < count; i++) {
      const o = i * 9, T = this.t;
      const [nx, ny, nz] = [T[o + 4]! * T[o + 8]! - T[o + 5]! * T[o + 7]!, T[o + 5]! * T[o + 6]! - T[o + 3]! * T[o + 8]!, T[o + 3]! * T[o + 7]! - T[o + 4]! * T[o + 6]!];
      this.up[i] = ny / (Math.hypot(nx, ny, nz) || 1);
      over(i, (c) => per[c + 1]!++);
    }
    for (let i = 1; i < per.length; i++) per[i]! += per[i - 1]!;
    this.start = per.slice();
    this.list = new Int32Array(per[per.length - 1]!);
    const at = per.slice();
    for (let i = 0; i < count; i++) over(i, (c) => (this.list[at[c]!++] = i));
    this.seen = new Int32Array(count).fill(-1);
  }
  private readonly seen: Int32Array;
  private ray = 0;
  /** What the last ray hit, and whether it came at it from behind. */
  hit = -1;
  behind = false;
  /** How far to the first face this way (`far` if none). `any`: the first found will do. */
  cast(x: number, y: number, z: number, dx: number, dy: number, dz: number, far: number, any = false): number {
    const { a, n, t } = this, S = Faces.SIDE, id = ++this.ray;
    this.hit = -1;
    let best = far;
    const o = [(x - a.x0) / S, (y - a.y0) / S, (z - a.z0) / S], d = [dx / S, dy / S, dz / S];
    const c = o.map(Math.floor), step = d.map((v) => (v > 0 ? 1 : -1)), next = [0, 0, 0], by = [0, 0, 0];
    for (let k = 0; k < 3; k++) {
      by[k] = d[k] ? Math.abs(1 / d[k]!) : Infinity;
      next[k] = d[k] ? ((d[k]! > 0 ? c[k]! + 1 : c[k]!) - o[k]!) / d[k]! : Infinity;
    }
    let along = 0;
    while (along <= best) {
      if (c[0]! < 0 || c[1]! < 0 || c[2]! < 0 || c[0]! >= n[0] || c[1]! >= n[1] || c[2]! >= n[2]) break;
      const at = (c[2]! * n[1] + c[1]!) * n[0] + c[0]!;
      for (let q = this.start[at]!; q < this.start[at + 1]!; q++) {
        const i = this.list[q]!;
        if (this.seen[i] === id) continue;
        this.seen[i] = id;
        const w = i * 9;
        const [ax, ay, az, bx, by_, bz] = [t[w + 3]!, t[w + 4]!, t[w + 5]!, t[w + 6]!, t[w + 7]!, t[w + 8]!];
        const [px, py, pz] = [dy * bz - dz * by_, dz * bx - dx * bz, dx * by_ - dy * bx];
        const det = ax * px + ay * py + az * pz;
        if (Math.abs(det) < 1e-9) continue;
        const [sx, sy, sz] = [x - t[w]!, y - t[w + 1]!, z - t[w + 2]!];
        const u = (sx * px + sy * py + sz * pz) / det;
        if (u < -1e-4 || u > 1.0001) continue;
        const [qx, qy, qz] = [sy * az - sz * ay, sz * ax - sx * az, sx * ay - sy * ax];
        const v = (dx * qx + dy * qy + dz * qz) / det;
        if (v < -1e-4 || u + v > 1.0001) continue;
        const l = (bx * qx + by_ * qy + bz * qz) / det;
        if (l < 1e-3 || l >= best) continue;
        [best, this.hit, this.behind] = [l, i, det < 0];
        if (any) return best;
      }
      const k = next[0]! < next[1]! ? (next[0]! < next[2]! ? 0 : 2) : next[1]! < next[2]! ? 1 : 2;
      along = next[k]!;
      next[k]! += by[k]!;
      c[k]! += step[k]!;
    }
    return best;
  }
}

/** Evenly all round (a sunflower's seeds). */
const round = (n: number): [number, number, number][] => Array.from({ length: n }, (_, i) => {
  const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), a = i * 2.399963;
  return [Math.cos(a) * r, y, Math.sin(a) * r];
});

export async function bake(root: THREE.Object3D, area: Area, sun: readonly [number, number, number] | null, /** How fine, in feet, and how far something still darkens: a room is smaller than a street. */ [CELL, NEAR]: readonly [number, number] = [0.75, 8], /** Lamps in a room: a spot of light each, how strong in each colour. */ lamps: readonly { p: [number, number, number]; c: [number, number, number] }[] = []): Promise<{ bytes: Uint8Array; says: Record<string, unknown> }> {
  root.updateMatrixWorld(true);
  const tris: number[] = [], shines: { p: [number, number, number]; c: [number, number, number]; n: [number, number, number] }[] = [];
  const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], one = new THREE.Matrix4(), all = new THREE.Matrix4();
  let meshes = 0;
  root.traverseVisible((o) => {
    const mesh = o as THREE.InstancedMesh;
    if (!mesh.isMesh || (o as THREE.SkinnedMesh).isSkinnedMesh || mesh.geometry.attributes["aWho"]) return;
    const m = [mesh.material].flat()[0]! as THREE.ShaderMaterial, pos = mesh.geometry.attributes["position"] as THREE.BufferAttribute | undefined;
    if (!pos || !(mesh.userData["stands"] || solid(m))) return;
    // (A fence of wire and leaves with holes let most of the light through: they darken nothing here.)
    // (Not every `discard`: walls thin away before the camera, ghost.ts, and are walls all the same.)
    const holes = mesh.userData["stands"] || /\bc\.a\s*<[^;]*discard/.test(m.fragmentShader ?? "");
    meshes++;
    const ix = mesh.geometry.index, n = ix ? ix.count : pos.count;
    const glow = mesh.geometry.attributes["aGlow"] as THREE.BufferAttribute | undefined, uv = mesh.geometry.attributes["uv"] as THREE.BufferAttribute | undefined;
    const map = (m.uniforms?.["map"]?.value as THREE.DataTexture | undefined)?.image as { data?: Uint8Array; width: number; height: number } | undefined;
    for (let k = 0; k < (mesh.isInstancedMesh ? mesh.count : 1); k++) {
      all.copy(mesh.matrixWorld);
      if (mesh.isInstancedMesh) (mesh.getMatrixAt(k, one), all.multiply(one));
      for (let i = 0; i + 2 < n; i += 3) {
        const at = [0, 1, 2].map((c) => (ix ? ix.getX(i + c) : i + c)) as [number, number, number];
        at.forEach((q, c) => v[c]!.fromBufferAttribute(pos, q).applyMatrix4(all));
        const [a, b, c] = v as [THREE.Vector3, THREE.Vector3, THREE.Vector3];
        const lo = [Math.min(a.x, b.x, c.x), Math.min(a.y, b.y, c.y), Math.min(a.z, b.z, c.z)], hi = [Math.max(a.x, b.x, c.x), Math.max(a.y, b.y, c.y), Math.max(a.z, b.z, c.z)];
        if (hi[0]! < area.x0 || lo[0]! > area.x1 || hi[1]! < area.y0 || lo[1]! > area.y1 || hi[2]! < area.z0 || lo[2]! > area.z1) continue;
        if (!holes) tris.push(a.x, a.y, a.z, b.x - a.x, b.y - a.y, b.z - a.z, c.x - a.x, c.y - a.y, c.z - a.z);
        // What shines by night: its own picture says how much and in which colour.
        if (glow && uv && map?.data) {
          const g = [glow.getX(at[0]), glow.getY(at[0]), glow.getZ(at[0])] as const;
          if (g[0] + g[1] + g[2] < 0.05) continue;
          const sum = [0, 0, 0];
          for (const [p, q] of [[0.33, 0.33], [0.15, 0.7], [0.7, 0.15], [0.15, 0.15], [0.45, 0.45], [0.05, 0.45], [0.45, 0.05]] as const) {
            const [s, t] = [0, 1].map((w) => { const f = w ? "getY" : "getX"; return uv[f](at[0]) * (1 - p - q) + uv[f](at[1]) * p + uv[f](at[2]) * q; }) as [number, number];
            const px = (Math.min(map.height - 1, Math.max(0, Math.floor(t * map.height))) * map.width + Math.min(map.width - 1, Math.max(0, Math.floor(s * map.width)))) * 4;
            for (let w = 0; w < 3; w++) sum[w]! += ((map.data[px + w]! / 255) ** 2.2 * (map.data[px + 3]! / 255) * g[w]!) / 7;
          }
          const N = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)), size = N.length() / 2;
          N.normalize();
          if ((sum[0]! + sum[1]! + sum[2]!) * size > 0.02) shines.push({ p: [(a.x + b.x + c.x) / 3, (a.y + b.y + c.y) / 3, (a.z + b.z + c.z) / 3], c: sum.map((x) => x * size) as [number, number, number], n: [N.x, N.y, N.z] });
        }
      }
    }
  });
  const F = new Faces(tris, area);
  const n = [Math.ceil((area.x1 - area.x0) / CELL), Math.ceil((area.y1 - area.y0) / CELL), Math.ceil((area.z1 - area.z0) / CELL)] as [number, number, number];
  const m = n.map((k) => Math.ceil((k * CELL) / WIDE)) as [number, number, number];
  const open = new Float32Array(n[0] * n[1] * n[2]).fill(-1), back = new Float32Array(open.length);
  const DIRS = round(72), at = (x: number, y: number, z: number) => (z * n[1] + y) * n[0] + x;
  const L = sun ? Math.hypot(...sun) : 1, s = (sun ?? [0, 1, 0]).map((k) => k / L) as [number, number, number];
  let [t0, worked] = [performance.now(), 0];
  const breathe = async () => { if (performance.now() - t0 > 200) (await new Promise((ok) => setTimeout(ok, 0)), (t0 = performance.now())); };
  // (Only air that has a face within two cells is ever read.)
  const by = new Uint8Array(open.length);
  for (let i = 0; i < tris.length; i += 9) {
    const T = F.t, lens = [Math.hypot(T[i + 3]!, T[i + 4]!, T[i + 5]!), Math.hypot(T[i + 6]!, T[i + 7]!, T[i + 8]!)];
    const [na, nb] = lens.map((l) => Math.min(400, Math.max(1, Math.ceil(l / (CELL * 0.9))))) as [number, number];
    for (let a = 0; a <= na; a++) for (let b = 0; b <= nb; b++) {
      const [p, q] = [a / na, b / nb];
      if (p + q > 1.0001) continue;
      const [x, y, z] = [0, 1, 2].map((k) => Math.floor((T[i + k]! + T[i + 3 + k]! * p + T[i + 6 + k]! * q - [area.x0, area.y0, area.z0][k]!) / CELL)) as [number, number, number];
      for (let dz = -2; dz <= 2; dz++) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        const [X, Y, Z] = [x + dx, y + dy, z + dz];
        if (X >= 0 && Y >= 0 && Z >= 0 && X < n[0] && Y < n[1] && Z < n[2]) by[at(X, Y, Z)] = 1;
      }
    }
    if (i % 9000 === 0) await breathe();
  }
  for (let z = 0; z < n[2]; z++) {
    for (let y = 0; y < n[1]; y++) for (let x = 0; x < n[0]; x++) {
      const i = at(x, y, z);
      if (!by[i]) continue;
      worked++;
      const [px, py, pz] = [area.x0 + (x + 0.5) * CELL, area.y0 + (y + 0.5) * CELL, area.z0 + (z + 0.5) * CELL];
      let [free, inside, hits, warm] = [0, 0, 0, 0];
      for (const [dx, dy, dz] of DIRS) {
        const far = dy < -0.15 ? BACK : NEAR, l = F.cast(px, py, pz, dx, dy, dz, far);
        const h = F.hit;
        if (h >= 0) (hits++, F.behind && inside++);
        free += Math.min(1, l / NEAR);
        // Ground (or anything flat) that the sun is on.
        if (sun && h >= 0 && dy < -0.15 && Math.abs(F.up[h]!) > 0.7) {
          const [gx, gy, gz] = [px + dx * l, py + dy * l + 0.05, pz + dz * l];
          if (F.cast(gx, gy, gz, s[0], s[1], s[2], 90, true) >= 90) warm += -dy * (1 - l / BACK);
        }
      }
      // (Inside a thing, or behind a wall that is only a face: not air.)
      if (hits > 8 && inside / hits > 0.5) continue;
      open[i] = free / DIRS.length;
      back[i] = Math.min(1, (warm / DIRS.length) * 6);
    }
    await breathe();
  }
  // Into what is no air: what the nearest air has, so nothing leaks through a wall.
  for (let pass = 0; pass < 3; pass++) {
    const [was, wasB] = [open.slice(), back.slice()];
    for (let z = 0; z < n[2]; z++) for (let y = 0; y < n[1]; y++) for (let x = 0; x < n[0]; x++) {
      if (was[at(x, y, z)]! >= 0) continue;
      let [k, a, b] = [0, 0, 0];
      for (let dz = -1; dz <= 1; dz++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const [X, Y, Z] = [x + dx, y + dy, z + dz];
        if (X < 0 || Y < 0 || Z < 0 || X >= n[0] || Y >= n[1] || Z >= n[2] || was[at(X, Y, Z)]! < 0) continue;
        const w = 1 / (Math.abs(dx) + Math.abs(dy) + Math.abs(dz));
        (k += w), (a += was[at(X, Y, Z)]! * w), (b += wasB[at(X, Y, Z)]! * w);
      }
      if (k) ([open[at(x, y, z)], back[at(x, y, z)]] = [a / k, b / k]);
    }
    await breathe();
  }
  const fine = new Uint8Array(open.length * 2);
  const tally = new Array<number>(20).fill(0);
  open.forEach((o, i) => {
    if (by[i] && o >= 0) tally[Math.min(19, Math.floor(o * 20))]!++;
    fine[i * 2] = o < 0 ? 255 : Math.round(o * 255);
    fine[i * 2 + 1] = Math.round(back[i]! * 255);
  });
  // The windows: each into the air before it, as far as it is seen.
  const glow = new Float32Array(m[0] * m[1] * m[2] * 3);
  for (const e of shines) {
    const [X, Y, Z] = [e.p[0] + e.n[0] * 0.3, e.p[1] + e.n[1] * 0.3, e.p[2] + e.n[2] * 0.3];
    const lo = [(X - REACH - area.x0) / WIDE, (Y - REACH - area.y0) / WIDE, (Z - REACH - area.z0) / WIDE].map((k) => Math.max(0, Math.floor(k))), hi = [(X + REACH - area.x0) / WIDE, (Y + REACH - area.y0) / WIDE, (Z + REACH - area.z0) / WIDE].map((k, i) => Math.min(m[i]! - 1, Math.ceil(k)));
    for (let z = lo[2]!; z <= hi[2]!; z++) for (let y = lo[1]!; y <= hi[1]!; y++) for (let x = lo[0]!; x <= hi[0]!; x++) {
      const [dx, dy, dz] = [area.x0 + (x + 0.5) * WIDE - X, area.y0 + (y + 0.5) * WIDE - Y, area.z0 + (z + 0.5) * WIDE - Z], l = Math.hypot(dx, dy, dz);
      const cos = (dx * e.n[0] + dy * e.n[1] + dz * e.n[2]) / (l || 1);
      if (l > REACH || cos < 0.05) continue;
      if (F.cast(X, Y, Z, dx / l, dy / l, dz / l, l - 0.4, true) < l - 0.45) continue;
      const w = ((cos + 0.25) / 1.25) * (1 - (l / REACH) ** 2) ** 2 / (Math.PI * Math.max(2.2, l * l));
      for (let k = 0; k < 3; k++) glow[((z * m[1] + y) * m[0] + x) * 3 + k]! += e.c[k]! * w;
    }
    await breathe();
  }
  for (const e of lamps) {
    for (let z = 0; z < m[2]; z++) for (let y = 0; y < m[1]; y++) for (let x = 0; x < m[0]; x++) {
      const [dx, dy, dz] = [area.x0 + (x + 0.5) * WIDE - e.p[0], area.y0 + (y + 0.5) * WIDE - e.p[1], area.z0 + (z + 0.5) * WIDE - e.p[2]], l = Math.hypot(dx, dy, dz) || 0.1;
      // (A lamp is as big as a head: seen from three spots of it, its shadows have soft edges.)
      let see = 0;
      for (const [a, b] of [[0, 0], [0.5, 0.3], [-0.5, -0.3]] as const) see += F.cast(e.p[0] + a, e.p[1], e.p[2] + b, dx / l, dy / l, dz / l, l - 0.5, true) >= l - 0.55 ? 1 / 3 : 0;
      const w = (see * (dy < 0 ? 1 : 0.35)) / (1 + (l / 5) ** 2);
      for (let k = 0; k < 3; k++) glow[((z * m[1] + y) * m[0] + x) * 3 + k]! += e.c[k]! * w;
    }
    await breathe();
  }
  let most = 0;
  for (const g of glow) most = Math.max(most, g);
  const coarse = new Uint8Array(m[0] * m[1] * m[2] * 4);
  for (let i = 0; i < coarse.length / 4; i++) for (let k = 0; k < 3; k++) coarse[i * 4 + k] = Math.round(255 * (1 - Math.exp(-glow[i * 3 + k]! * 1.4)));
  const head: SoftHead = { at: [area.x0, area.y0, area.z0], cell: CELL, n, wide: WIDE, m };
  const say = new TextEncoder().encode(JSON.stringify(head)), bytes = new Uint8Array(4 + say.length + fine.length + coarse.length);
  new DataView(bytes.buffer).setUint32(0, say.length, true);
  bytes.set(say, 4), bytes.set(fine, 4 + say.length), bytes.set(coarse, 4 + say.length + fine.length);
  const packed = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer());
  return { bytes: packed, says: { meshes, triangles: tris.length / 9, worked, shines: shines.length, most, n, m, tally: tally.map((k) => Math.round((k / worked) * 1000) / 10), KB: Math.round(packed.length / 1024) } };
}
