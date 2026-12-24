/**
 * How far each pixel is from the edge of a white shape, written into one channel of
 * `out` (128 = on the edge, brighter inside). Two sweeps over the part of the picture
 * the shape can reach. `k` is pixels per card unit, `reach` the distance that maps to 0 and 255.
 */
export function distance(px: ArrayLike<number>, w: number, h: number, k: number, reach: number, out: Uint8Array, ch: number) {
  // only the box around the shape, plus how far its edge can be felt
  let x0 = w, x1 = -1, y0 = h, y1 = -1;
  for (let y = 0, i = 0; y < h; y += 1) for (let x = 0; x < w; x += 1, i += 4) if (px[i]! > 0) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; }
  for (let i = 0; i < w * h; i += 1) out[i * 4 + 3] = 255;
  if (x1 < 0) { for (let i = 0; i < w * h; i += 1) out[i * 4 + ch] = 0; return; }
  const m = Math.ceil(reach * k) + 2; x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m); x1 = Math.min(w - 1, x1 + m); y1 = Math.min(h - 1, y1 + m);
  // a border two wide on every side means the sweeps never have to ask whether they're at the edge
  const W = x1 - x0 + 5, H = y1 - y0 + 5, d = new Float32Array(W * H).fill(1e6), on = new Uint8Array(W * H);
  for (let y = y0; y <= y1; y += 1) for (let x = x0, i = (y - y0 + 2) * W + 2, q = (y * w + x0) * 4; x <= x1; x += 1, i += 1, q += 4) if (px[q]! > 127) on[i] = 1;
  for (let y = y0; y <= y1; y += 1) for (let x = x0, i = (y - y0 + 2) * W + 2, q = (y * w + x0) * 4; x <= x1; x += 1, i += 1, q += 4) {
    const v = px[q]!, o = on[i]!;
    // pixels the outline runs through know their distance from how much of them is covered
    if (v > 0 && v < 255) d[i] = Math.abs(v / 255 - 0.5);
    else if (on[i - 1] !== o || on[i + 1] !== o || on[i - W] !== o || on[i + W] !== o) d[i] = 0.5;
  }
  const D = Math.SQRT2, K = Math.sqrt(5);
  for (const s of [1, -1]) {
    const S = W * s, from = s > 0 ? 2 * W + 2 : (H - 3) * W + W - 3;
    for (let r = 0; r < H - 4; r += 1) for (let c = 0, i = from + r * S; c < W - 4; c += 1, i += s) {
      let v = d[i]!, t = d[i - s]! + 1; if (t < v) v = t;
      t = d[i - S]! + 1; if (t < v) v = t;
      t = d[i - S - s]! + D; if (t < v) v = t;
      t = d[i - S + s]! + D; if (t < v) v = t;
      t = d[i - S - 2 * s]! + K; if (t < v) v = t;
      t = d[i - S + 2 * s]! + K; if (t < v) v = t;
      t = d[i - 2 * S - s]! + K; if (t < v) v = t;
      t = d[i - 2 * S + s]! + K; if (t < v) v = t;
      d[i] = v;
    }
  }
  const scale = 255 / (k * reach * 2);
  for (let y = 0; y < h; y += 1) for (let x = 0, q = y * w * 4 + ch; x < w; x += 1, q += 4) {
    if (x < x0 || x > x1 || y < y0 || y > y1) { out[q] = 0; continue; }
    const i = (y - y0 + 2) * W + x - x0 + 2, v = 127.5 + (on[i] ? d[i]! : -d[i]!) * scale;
    out[q] = v < 0 ? 0 : v > 255 ? 255 : v + 0.5;
  }
}
