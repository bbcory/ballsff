/**
 * Soft glow textures computed in code, not drawn with canvas gradients: Safari
 * dithers canvas gradients with coloured noise, which additive blending and
 * bloom blow up into a speckled haze. These are smooth to the last bit.
 */
import * as THREE from "three";

/** A round falloff: white in the middle to nothing well inside the square (`edge` 0–1 of the radius). */
export function radialGlow(size = 128, edge = 0.95, power = 2.2): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  const c = (size - 1) / 2;
  for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) {
    const d = Math.hypot(x - c, y - c) / c / edge;
    const a = d >= 1 ? 0 : Math.pow(1 - d, power);
    const i = (y * size + x) * 4;
    data[i] = 255; data[i + 1] = 255; data[i + 2] = 255; data[i + 3] = Math.round(a * 255);
  }
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}

/** A soft vertical bar of light: bright down the middle, fading out to the sides and at both ends. */
export function barGlow(w = 64, h = 256): THREE.DataTexture {
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const u = Math.abs(x / (w - 1) - 0.5) * 2, v = y / (h - 1);
    const across = Math.pow(Math.max(0, 1 - u), 2.4);
    const ends = Math.min(1, v / 0.18, (1 - v) / 0.18);
    const i = (y * w + x) * 4;
    data[i] = 255; data[i + 1] = 255; data[i + 2] = 255; data[i + 3] = Math.round(across * Math.max(0, ends) * 255);
  }
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}
