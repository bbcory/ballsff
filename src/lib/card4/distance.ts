/**
 * How far each pixel is from the edge of a white shape, written into one channel of
 * `out` (0.5 = on the edge, more inside). Every pixel the outline runs through works out
 * where the edge crosses it; two sweeps then carry the nearest such point to the rest, and
 * a light smoothing (`smooth` passes) takes out the last of the grain. `k` is pixels per
 * card unit, `reach` the distance that maps to 0 and 1.
 */
export function distance(px: ArrayLike<number>, w: number, h: number, k: number, reach: number, out: Float32Array, ch: number, smooth = 2) {
  // only the box around the shape, plus how far its edge can be felt
  let x0 = w, x1 = -1, y0 = h, y1 = -1;
  for (let y = 0, i = 0; y < h; y += 1) for (let x = 0; x < w; x += 1, i += 4) if (px[i]! > 0) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; }
  for (let i = 0; i < w * h; i += 1) out[i * 4 + 3] = 1;
  if (x1 < 0) { for (let i = 0; i < w * h; i += 1) out[i * 4 + ch] = 0; return; }
  const m = Math.ceil(reach * k) + 2; x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m); x1 = Math.min(w - 1, x1 + m); y1 = Math.min(h - 1, y1 + m);
  // a border on every side means the sweeps never have to ask whether they're at the edge of the picture
  const W = x1 - x0 + 3, H = y1 - y0 + 3, n = W * H, v = new Float32Array(n), d = new Float32Array(n).fill(1e6), ex = new Float32Array(n), ey = new Float32Array(n);
  for (let y = y0; y <= y1; y += 1) for (let x = x0, i = (y - y0 + 1) * W + 1, q = (y * w + x0) * 4; x <= x1; x += 1, i += 1, q += 4) v[i] = px[q]! / 255;
  for (let y = 1; y < H - 1; y += 1) for (let x = 1, i = y * W + 1; x < W - 1; x += 1, i += 1) {
    const a = v[i]!, o = a > 0.5;
    if (!((a > 0 && a < 1) || v[i - 1]! > 0.5 !== o || v[i + 1]! > 0.5 !== o || v[i - W]! > 0.5 !== o || v[i + W]! > 0.5 !== o)) continue;
    // which way the shape lies, and how far along that line the edge is
    let gx = v[i + 1 - W]! + 1.4142 * v[i + 1]! + v[i + 1 + W]! - v[i - 1 - W]! - 1.4142 * v[i - 1]! - v[i - 1 + W]!, gy = v[i + W - 1]! + 1.4142 * v[i + W]! + v[i + W + 1]! - v[i - W - 1]! - 1.4142 * v[i - W]! - v[i - W + 1]!;
    const l = Math.sqrt(gx * gx + gy * gy); if (l < 1e-4) continue; gx /= l; gy /= l;
    const s = (0.5 - a);
    ex[i] = x + gx * s; ey[i] = y + gy * s; d[i] = Math.abs(s);
  }
  // squared distances from here on; written out long-hand because this runs for every new card
  const FAR = 1e9, D = new Float32Array(n); for (let i = 0; i < n; i += 1) D[i] = d[i]! > 9e5 ? FAR : d[i]! * d[i]!;
  const lim = m * m;
  for (const s of [1, -1]) {
    const up = -W * s;
    for (let r = 1; r < H - 1; r += 1) {
      const y = s > 0 ? r : H - 1 - r;
      for (let c = 1, x = s > 0 ? 1 : W - 2, i = y * W + x; c < W - 1; c += 1, x += s, i += s) {
        let v0 = D[i]!, j = -1, X: number, Y: number, e: number, q = i - s;
        if (D[q]! < lim) { X = ex[q]! - x; Y = ey[q]! - y; e = X * X + Y * Y; if (e < v0) { v0 = e; j = q; } }
        q = i + up; if (D[q]! < lim) { X = ex[q]! - x; Y = ey[q]! - y; e = X * X + Y * Y; if (e < v0) { v0 = e; j = q; } }
        q = i + up - 1; if (D[q]! < lim) { X = ex[q]! - x; Y = ey[q]! - y; e = X * X + Y * Y; if (e < v0) { v0 = e; j = q; } }
        q = i + up + 1; if (D[q]! < lim) { X = ex[q]! - x; Y = ey[q]! - y; e = X * X + Y * Y; if (e < v0) { v0 = e; j = q; } }
        if (j >= 0) { D[i] = v0; ex[i] = ex[j]!; ey[i] = ey[j]!; }
      }
      for (let c = 1, x = s > 0 ? W - 2 : 1, i = y * W + x; c < W - 1; c += 1, x -= s, i -= s) {
        const q = i + s; if (D[q]! >= lim) continue;
        const X = ex[q]! - x, Y = ey[q]! - y, e = X * X + Y * Y; if (e < D[i]!) { D[i] = e; ex[i] = ex[q]!; ey[i] = ey[q]!; }
      }
    }
  }
  for (let i = 0; i < n; i += 1) { const e = D[i]! >= lim ? m : Math.sqrt(D[i]!); d[i] = v[i]! > 0.5 ? e : -e; }
  for (let pass = 0; pass < smooth; pass += 1) {
    for (let i = 1; i < n - 1; i += 1) ex[i] = (d[i - 1]! + 2 * d[i]! + d[i + 1]!) * 0.25;
    for (let i = W; i < n - W; i += 1) d[i] = (ex[i - W]! + 2 * ex[i]! + ex[i + W]!) * 0.25;
  }
  const scale = 1 / (k * reach * 2);
  for (let y = 0; y < h; y += 1) for (let x = 0, q = y * w * 4 + ch; x < w; x += 1, q += 4) {
    if (x < x0 || x > x1 || y < y0 || y > y1) { out[q] = 0; continue; }
    const e = 0.5 + d[(y - y0 + 1) * W + x - x0 + 1]! * scale; out[q] = e < 0 ? 0 : e > 1 ? 1 : e;
  }
}
