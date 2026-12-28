/**
 * City · after dark he stands in the light that is there: warm from the lamp he walks under, from the side of a lit shop window, in its color; cooler and dimmer between them. The street
 * knows its lamps and windows already (its ground lays their pools): the players' one lamp light (day-parts.ts) is turned to them, picture by picture. No light more, no draw.
 */
import * as THREE from "three";
import { SUNU } from "./sun";

export interface Source { at: [number, number, number]; c: THREE.Color; /** How far it carries (feet). */ reach: number }
/** Where the light comes from when none is near, and what color the night itself has. */
const HOME = new THREE.Vector3(-9, 12, -24).normalize(), NIGHT = new THREE.Color("#a9bce6");
/** Pure: from all that shines, what falls on somebody at x, z: which way it comes from, its color, how strong (0.55 between the lamps to 1.2 right under one). */
export function fallsOn(x: number, y: number, z: number, all: readonly Source[]): { dir: THREE.Vector3; c: THREE.Color; much: number } {
  const dir = HOME.clone().multiplyScalar(0.12), c = NIGHT.clone().multiplyScalar(0.12), d = new THREE.Vector3();
  let sum = 0;
  for (const s of all) {
    d.set(s.at[0] - x, s.at[1] - y - 4, s.at[2] - z);
    const flat = Math.hypot(d.x, d.z);
    if (flat > s.reach * 2.5) continue;
    const w = 1 / (1 + (flat / (s.reach * 0.55)) ** 2) - 1 / (1 + (2.5 / 0.55) ** 2), top = Math.max(s.c.r, s.c.g, s.c.b) || 1;
    // (Right under it the side it comes from would change from one step to the next.)
    d.y = Math.max(d.y, 0) + 1;
    dir.addScaledVector(d.normalize(), w);
    c.r += (s.c.r / top) * w, c.g += (s.c.g / top) * w, c.b += (s.c.b / top) * w;
    sum += w;
  }
  // (Never from the ground up, and never straight down: a face would be all shade.)
  dir.normalize();
  const steep = Math.min(1, Math.max(0, (dir.y - 0.72) / 0.26));
  dir.addScaledVector(HOME, 0.7 * steep * steep * (3 - 2 * steep)).normalize();
  dir.y = Math.max(0.3, dir.y);
  return { dir: dir.normalize(), c: c.multiplyScalar(1 / (sum + 0.12)), much: 0.55 + 0.65 * Math.min(1, sum) };
}

/** What a street has that shines: said by its ground (corner-ground.ts, hoops-ground.ts). */
export const shines = (p: { lamps: readonly { at: [number, number, number]; c: THREE.Color; r: number }[]; spills: readonly { at: [number, number]; rx: number; rz: number; c: THREE.Color }[] }): Source[] => [
  ...p.lamps.map((l) => ({ at: l.at, c: l.c, reach: Math.max(l.r, l.at[1]) })),
  ...p.spills.map((s): Source => ({ at: [s.at[0], 6, s.at[1]], c: s.c, reach: Math.max(s.rx, s.rz) })),
];
const known = new WeakMap<THREE.Scene, { key: THREE.DirectionalLight; all: Source[] } | null>();
let last = 0;
/** Before each picture of a street, `n`: how much night it is. */
export function lampLight(scene: THREE.Scene, n: number): void {
  if (n <= 0.5) return;
  let k = known.get(scene);
  if (k === undefined || (k && !k.key.parent)) {
    let [key, all]: [THREE.DirectionalLight | null, Source[] | null] = [null, null];
    scene.traverse((o) => void (o.userData["key"] ? (key = o as THREE.DirectionalLight) : o.userData["shines"] && (all = o.userData["shines"] as Source[])));
    // (Not all there yet: asked again at the next picture.)
    if (!key || !all) return;
    known.set(scene, (k = { key, all }));
  }
  const him = SUNU.sunFeet.value[0]!;
  if (!k || him.y < -50) return;
  const f = fallsOn(him.x, him.y, him.z, k.all), now = performance.now(), dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  // (It turns with him, not from one picture to the next.)
  const soft = 1 - Math.exp(-7 * dt), base = 2.4 * Math.min(1, (n - 0.5) / 0.4), at = k.key.position;
  at.normalize().lerp(f.dir, soft).normalize().multiplyScalar(28);
  k.key.color.lerp(f.c, soft);
  k.key.intensity += (base * f.much - k.key.intensity) * soft;
}
