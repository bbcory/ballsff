// Where Coral Street stops, one sees why. The near end: striped road barriers across it, and a building site's hoarding behind. Beside
// Lou's: the court's fence carried on, the same hoarding behind it. The sea end: a low rail along the tram's side.
// (The red in walk-map.ts is where these stand: move one, move the other.)
import * as THREE from "three";
import type { V3 } from "./corner-kit";

/** The corner's own tools (corner-scene.ts), so these are lit and shaded like everything else on it. */
export interface EndTools {
  slab(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: THREE.Color): void;
  bar(a: V3, b: V3, r: number, c: THREE.Color): void;
  col(hex: string): THREE.Color;
  fence(a: V3, b: V3, tall?: number): void;
  group: THREE.Group;
  keep(o: { dispose(): void }): void;
  night: boolean;
}

/** Where the barriers stand (walk-map.ts's near end is just short of it) and where the hoarding stands behind them. */
export const NEAR_END = 39.6;
const HOARDING = 46;
/** Low enough that the roofs of the town behind (coral-behind.ts) show over it. */
const TALL = 8;

export function closedEnds(t: EndTools): void {
  const { slab, bar, col } = t;
  const [orange, white, steel, teal, cream, coral] = ["#e8622a", "#f2efe6", "#6a7078", "#1f8f95", "#e8dcc0", "#e8735a"].map(col) as [THREE.Color, THREE.Color, THREE.Color, THREE.Color, THREE.Color, THREE.Color];
  // A road barrier: two feet and two striped planks.
  const barrier = (x: number) => {
    for (const s of [-2.4, 2.4]) {
      slab(x + s - 0.15, x + s + 0.15, 0, 3.6, NEAR_END - 0.15, NEAR_END + 0.15, steel);
      slab(x + s - 0.3, x + s + 0.3, 0, 0.3, NEAR_END - 1, NEAR_END + 1, steel);
    }
    for (const y of [1.5, 2.8]) for (let i = 0; i < 6; i++) slab(x - 3 + i, x - 2 + i, y, y + 0.8, NEAR_END - 0.3, NEAR_END - 0.14, i % 2 ? white : orange);
  };
  for (let x = -20.8; x <= 23; x += 6.25) barrier(x);
  // The hoarding: painted boards with a cap, from the house fronts across and round beside Lou's.
  const paint = [teal, cream, teal, coral];
  for (let i = 0; i < 12; i++) slab(-25 + i * 4.75, -25 + (i + 1) * 4.75 - 0.1, 0, TALL, HOARDING, HOARDING + 0.4, paint[i % 4]!);
  slab(-25, 32, TALL, TALL + 0.5, HOARDING - 0.2, HOARDING + 0.5, steel);
  for (let i = 0; i < 12; i++) slab(31.6, 32, 0, TALL, -10 + i * 4.75, -10 + (i + 1) * 4.75 - 0.1, paint[i % 4]!);
  slab(31.4, 32.2, TALL, TALL + 0.5, -10, HOARDING + 0.5, steel);
  slab(26, 31.6, 0.2, 0.5, -10, HOARDING, col("#8d8578"));
  // The court's fence, carried on.
  t.fence([26, 0.5, -10], [26, 0.5, HOARDING], 6);
  // The sea end: a low rail between him and the tram's rails.
  for (const y of [1.6, 3.2]) bar([-7, y, -72.8], [21, y, -72.8], 0.12, steel);
  for (let x = -7; x <= 21; x += 4) bar([x, 0, -72.8], [x, 3.3, -72.8], 0.16, steel);
  // What it says on the boards.
  if (typeof document === "undefined") return;
  const cv = document.createElement("canvas");
  [cv.width, cv.height] = [512, 128];
  const g = cv.getContext("2d")!;
  g.fillStyle = "#e8622a";
  g.fillRect(0, 0, 512, 128);
  g.fillStyle = "#fff";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = "bold 62px system-ui, sans-serif";
  g.fillText("ROAD CLOSED", 256, 50);
  g.font = "bold 28px system-ui, sans-serif";
  g.fillText("BUILDING THE NEXT BLOCK", 256, 102);
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace;
  const face = new THREE.PlaneGeometry(11, 2.75);
  const skin = new THREE.MeshBasicMaterial({ map, color: t.night ? 0x8a8a8a : 0xffffff });
  t.keep(map);
  t.keep(face);
  t.keep(skin);
  const sign = new THREE.Mesh(face, skin);
  sign.position.set(0, 5.6, HOARDING - 0.12);
  sign.rotation.y = Math.PI;
  t.group.add(sign);
}
