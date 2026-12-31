/**
 * Where a body type comes out through what he wears (a tank or zipped top on a big man, a cap or beanie on a long head), the
 * skin there is drawn just under the cloth instead. Only places that are covered on the ordinary body: that one is left
 * exactly as it was. Measured with scripts/counts/fit-cloth.ts. Pure.
 */
import type { Part, Put } from "./hero-mesh";

/** The corners where his joints put them: skin and cloth hang on them unalike, so what shows is looked for here. */
export function wornBy(d: Pick<Part, "v" | "pos" | "bi" | "bw">, put: Put): Float32Array {
  const out = new Float32Array(d.v * 3), to = [0, 0, 0];
  for (let i = 0; i < d.v; i++) {
    put(d.pos[i * 3]!, d.pos[i * 3 + 1]!, d.pos[i * 3 + 2]!, d.bi, d.bw, i * 4, to);
    out.set(to, i * 3);
  }
  return out;
}

/** How close cloth has to be to be over that bit of skin, about 27 mm. */
const NEAR = 0.014;
/** Skin this much outside the cloth shows (about 2 mm); it is put this far under it. */
const SHOWS = 0.001;
/** No further in than this: more is not a fit fault but a gap in the cloth. */
const MOST = 0.012;

/** Each skin point outside all the cloth by it, and how deep the outermost cloth lies under it (negative). */
export function through(skin: Pick<Part, "v" | "pos" | "nor">, cloth: readonly ArrayLike<number>[], /** Only these are drawn: the rest isn't looked at. */ drawn?: (i: number) => boolean): Map<number, number> {
  const cells = new Map<number, number[]>();
  // (A number, not words: twenty-two men ask at once.)
  const key = (x: number, y: number, z: number) => x + 512 + (y + 512) * 1024 + (z + 512) * 1048576;
  const all: number[] = [];
  for (const c of cloth) for (let i = 0; i < c.length; i++) all.push(c[i]!);
  for (let i = 0; i < all.length; i += 3) {
    const k = key(Math.floor(all[i]! / NEAR), Math.floor(all[i + 1]! / NEAR), Math.floor(all[i + 2]! / NEAR));
    (cells.get(k) ?? cells.set(k, []).get(k)!).push(i);
  }
  const out = new Map<number, number>();
  for (let s = 0; s < skin.v; s++) {
    if (drawn && !drawn(s)) continue;
    const [x, y, z] = [skin.pos[s * 3]!, skin.pos[s * 3 + 1]!, skin.pos[s * 3 + 2]!];
    const [nx, ny, nz] = [skin.nor[s * 3]!, skin.nor[s * 3 + 1]!, skin.nor[s * 3 + 2]!];
    const len = Math.hypot(nx, ny, nz) || 1;
    const [cx, cy, cz] = [Math.floor(x / NEAR), Math.floor(y / NEAR), Math.floor(z / NEAR)];
    let most = -Infinity;
    for (let a = cx - 1; a <= cx + 1; a++)
      for (let b = cy - 1; b <= cy + 1; b++)
        for (let c = cz - 1; c <= cz + 1; c++)
          for (const i of cells.get(key(a, b, c)) ?? []) {
            const [dx, dy, dz] = [all[i]! - x, all[i + 1]! - y, all[i + 2]! - z];
            if (dx * dx + dy * dy + dz * dz <= NEAR * NEAR) most = Math.max(most, (dx * nx + dy * ny + dz * nz) / len);
          }
    if (most > -Infinity && most < -SHOWS) out.set(s, most);
  }
  return out;
}

/** The same skin with what shows put under the cloth. `ordinary` = what already came through on the ordinary body (left alone). */
export function under<T extends Pick<Part, "v" | "pos" | "nor">>(skin: T, cloth: readonly ArrayLike<number>[], ordinary: { has(i: number): boolean }, /** His skin as worn (wornBy), where the cloth is given so. */ at: Float32Array = skin.pos, drawn?: (i: number) => boolean): T {
  let found = through({ v: skin.v, pos: at, nor: skin.nor }, cloth, drawn);
  let pos: Float32Array | undefined, worn: Float32Array | undefined;
  // (Twice: put under the cloth it was by, a point can have other cloth by it. The second look is only at what moved.)
  for (let turn = 0; turn < 2; turn++) {
    const moved = new Set<number>();
    for (const [s, d] of found) {
      if (ordinary.has(s)) continue;
      pos ??= Float32Array.from(skin.pos);
      worn ??= Float32Array.from(at);
      const [nx, ny, nz] = [skin.nor[s * 3]!, skin.nor[s * 3 + 1]!, skin.nor[s * 3 + 2]!];
      const by = Math.min(MOST, SHOWS - d) / (Math.hypot(nx, ny, nz) || 1);
      for (const [i, n] of [nx, ny, nz].entries()) {
        pos[s * 3 + i] = pos[s * 3 + i]! - n * by;
        worn[s * 3 + i] = worn[s * 3 + i]! - n * by;
      }
      moved.add(s);
    }
    if (!moved.size || turn) break;
    found = through({ v: skin.v, pos: worn!, nor: skin.nor }, cloth, (i) => moved.has(i));
  }
  return pos ? { ...skin, pos } : skin;
}
