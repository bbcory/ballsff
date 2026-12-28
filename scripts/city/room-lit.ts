/**
 * City · what a room is lit with (CITY-GRAPHICS.md, round 2; gate 2, picture 08): lamps that throw real shadows, a floor with a grain that
 * gives back a little of what stands on it, walls with a surface, and the street outside the window as it really is, out of focus. Dark in
 * the corners comes from soft.ts, worked out ahead of time for each room.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { type Surf, feetUV, surfaceStandard } from "./surface";

type Keep = <T extends { dispose(): void }>(o: T) => T;

/** As shoe-room.ts's maker, but its colours are only colours: the light falls on them. What shines (`lit`) stays as it is. */
export function litMaker(keep: Keep) {
  const [solid, shining] = [[] as THREE.BufferGeometry[], [] as THREE.BufferGeometry[]];
  const add = (g: THREE.BufferGeometry, color: string, m?: THREE.Matrix4, lit = false) => {
    const geo = g.index ? g.toNonIndexed() : g;
    if (m) geo.applyMatrix4(m);
    geo.computeVertexNormals();
    const c = new THREE.Color(color), n = geo.getAttribute("position").count, cols = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) cols.set([c.r, c.g, c.b], i * 3);
    geo.setAttribute("color", new THREE.BufferAttribute(cols, 3));
    geo.deleteAttribute("uv");
    (lit ? shining : solid).push(geo);
  };
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: string, lit = false) =>
    add(new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)), c, new THREE.Matrix4().makeTranslation((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), lit);
  const mesh = (rough = 0.7): THREE.Group => {
    const g = new THREE.Group();
    if (solid.length) {
      const m = new THREE.Mesh(keep(mergeGeometries(solid, false)!), keep(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough })));
      m.castShadow = m.receiveShadow = true;
      g.add(m);
    }
    if (shining.length) g.add(new THREE.Mesh(keep(mergeGeometries(shining, false)!), keep(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }))));
    for (const p of [...solid, ...shining]) p.dispose();
    return g;
  };
  return { add, box, mesh };
}
/** One wall or floor of the kit: a block from corner to corner. `see`: how much of what lies under it comes through (a floor that gives back). */
export function slabOf(keep: Keep, s: Surf, tint: string, a: readonly [number, number, number], b: readonly [number, number, number], o: { see?: number; rough?: number; bump?: number } = {}): THREE.Mesh {
  const g = new THREE.BoxGeometry(b[0] - a[0], b[1] - a[1], b[2] - a[2]).toNonIndexed().translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  const mat = keep(surfaceStandard(s, tint, { ...(o.see ? { transparent: true, opacity: 1 - o.see } : {}), ...(o.rough ? { roughness: o.rough } : {}) }));
  mat.normalScale.setScalar(o.bump ?? 1);
  const m = new THREE.Mesh(keep(feetUV(g, s)), mat);
  m.receiveShadow = true;
  return m;
}

export interface Lamp { at: readonly [number, number, number]; /** What it points at. */ to: readonly [number, number, number]; color?: string; much?: number }
/** Do the lamps throw shadows? They look better with them, but each shop's shaders then take half as long again to make, the first time through its door. */
const SHADOWS = false;
/** The room's lamps, each with its shadow (SHADOWS), and the little light that is everywhere. */
export function roomLamps(scene: THREE.Object3D, r: THREE.WebGLRenderer, lamps: readonly Lamp[], night: boolean, o: { sky?: string; ground?: string; all?: number } = {}): void {
  r.shadowMap.enabled = SHADOWS;
  for (const l of lamps) {
    const s = new THREE.SpotLight(l.color ?? "#ffd9a0", l.much ?? 260, 0, 1.18, 0.85, 1.7);
    s.position.set(...l.at);
    s.target.position.set(...l.to);
    s.castShadow = SHADOWS;
    s.shadow.mapSize.set(1024, 1024);
    s.shadow.radius = 5;
    s.shadow.normalBias = 0.04;
    s.shadow.bias = -0.0004;
    Object.assign(s.shadow.camera, { near: 1, far: 40 });
    scene.add(s, s.target);
  }
  scene.add(new THREE.HemisphereLight(o.sky ?? (night ? "#8f97d0" : "#eaf4ff"), o.ground ?? "#b98a62", (o.all ?? 1) * (night ? 0.55 : 0.95)));
}
/** Everybody and everything under it takes and throws shadows. */
export const shadowed = (o: THREE.Object3D): void => o.traverse((m) => {
  if ((m as THREE.Mesh).isMesh && !((m as THREE.Mesh).material as THREE.MeshBasicMaterial).isMeshBasicMaterial) m.castShadow = m.receiveShadow = true;
});
/** What a floor gives back: the same thing once more, head down under it. */
export function under(o: THREE.Object3D): THREE.Object3D {
  const g = new THREE.Group();
  g.add(o.clone());
  g.scale.y = -1;
  g.traverse((m) => (m.castShadow = false));
  return g;
}
/** The street outside, as it stands (a picture taken from the shop's own window), softly out of focus. */
export function outside(keep: Keep, night: boolean, wide: number, tall: number, /** Which part of the picture, from the left (0 to 1). */ from = 0, /** From the street's own height, or from upstairs. */ which: "street" | "up" = "street"): THREE.Mesh {
  const cv = Object.assign(document.createElement("canvas"), { width: 384, height: Math.round((384 * tall) / wide) }), c = cv.getContext("2d")!;
  c.fillStyle = night ? "#1b2550" : "#9fd0ee";
  c.fillRect(0, 0, cv.width, cv.height);
  const map = keep(new THREE.CanvasTexture(cv));
  map.colorSpace = THREE.SRGBColorSpace;
  const i = new Image();
  i.onload = () => {
    const w = Math.min(i.width, (i.height * wide) / tall), x = (i.width - w) * from;
    // (Small and large again: a blur every phone can do.)
    const tiny = Object.assign(document.createElement("canvas"), { width: 96, height: Math.round((96 * tall) / wide) });
    tiny.getContext("2d")!.drawImage(i, x, 0, w, i.height, 0, 0, tiny.width, tiny.height);
    c.imageSmoothingQuality = "high";
    c.drawImage(tiny, 0, 0, cv.width, cv.height);
    c.globalAlpha = 0.35;
    c.drawImage(i, x, 0, w, i.height, 0, 0, cv.width, cv.height);
    c.globalAlpha = 1;
    map.needsUpdate = true;
  };
  i.src = (which === "up" ? (night ? new URL("./window-up-night.webp", import.meta.url) : new URL("./window-up-day.webp", import.meta.url)) : night ? new URL("./window-night.webp", import.meta.url) : new URL("./window-day.webp", import.meta.url)).href;
  return new THREE.Mesh(keep(new THREE.PlaneGeometry(wide, tall)), keep(new THREE.MeshBasicMaterial({ map, toneMapped: false })));
}
/** Boards with a grain for a room that is drawn without lamps (its light is painted in, or worked out ahead: soft.ts). */
export function boards(keep: Keep, tint: string, x0: number, x1: number, z0: number, z1: number, y: number): THREE.Mesh {
  const g = new THREE.BoxGeometry(x1 - x0, 0.01, z1 - z0).toNonIndexed().translate((x0 + x1) / 2, y, (z0 + z1) / 2);
  const wood = surfaceStandard("wood", "#ffffff");
  const m = new THREE.Mesh(keep(feetUV(g, "wood")), keep(new THREE.MeshBasicMaterial({ map: wood.map, color: tint })));
  wood.dispose();
  return m;
}
