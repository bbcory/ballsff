// Where Coral Street stops, one sees why. The near end: the road goes on under an arch to the next street; on the pavements, striped
// barriers and a building site's hoarding. Beside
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
/** The road goes on between the barriers, under an arch that says where to. */
const WAY = 10.5,
  ARCH = 33;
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
  // (Only the pavements: down the road itself one goes on, to the next street.)
  for (const x of [-20.8, -14.6, 14.6, 20.8]) barrier(x);
  // The hoarding: painted boards with a cap, from the house fronts across and round beside Lou's.
  const paint = [teal, cream, teal, coral];
  for (let i = 0; i < 12; i++) {
    const a = -25 + i * 4.75;
    if (a < WAY && a + 4.75 > -WAY) continue;
    slab(a, a + 4.65, 0, TALL, HOARDING, HOARDING + 0.4, paint[i % 4]!);
  }
  for (const [a, b] of [[-25, -WAY], [WAY, 32]] as const) slab(a, b, TALL, TALL + 0.5, HOARDING - 0.2, HOARDING + 0.5, steel);
  // The arch over the road: which way is which.
  for (const x of [-WAY - 0.6, WAY + 0.6]) slab(x - 0.35, x + 0.35, 0, 12.4, ARCH - 0.35, ARCH + 0.35, steel);
  slab(-WAY - 1, WAY + 1, 12.1, 12.6, ARCH - 0.3, ARCH + 0.3, steel);
  for (let i = 0; i < 12; i++) slab(31.6, 32, 0, TALL, -10 + i * 4.75, -10 + (i + 1) * 4.75 - 0.1, paint[i % 4]!);
  slab(31.4, 32.2, TALL, TALL + 0.5, -10, HOARDING + 0.5, steel);
  slab(26, 31.6, 0.2, 0.5, -10, HOARDING, col("#8d8578"));
  // The court's fence, carried on.
  t.fence([26, 0.5, -10], [26, 0.5, HOARDING], 6);
  // The sea end: a low rail between him and the tram's rails.
  for (const y of [1.6, 3.2]) bar([-7, y, -72.8], [21, y, -72.8], 0.12, steel);
  for (let x = -7; x <= 21; x += 4) bar([x, 0, -72.8], [x, 3.3, -72.8], 0.16, steel);
  // Gull Lane, the tram's street: the backs of houses along it, and a brick arch it comes out of, so it does not run into nothing.
  const glass = col(t.night ? "#6a5a3a" : "#3b5566");
  const house = (x0: number, x1: number, h: number, z: number, out: 1 | -1, c: THREE.Color) => {
    slab(x0, x1 - 0.4, 0, h, z - out * 4, z, c);
    slab(x0 - 0.3, x1 - 0.1, h, h + 0.8, z - out * 4.3, z + out * 0.3, steel);
    for (let y = 4; y + 4 < h; y += 7) for (let x = x0 + 2; x + 3 < x1; x += 6) slab(x, x + 2.6, y, y + 3.6, z, z + out * 0.08, glass);
  };
  const faces = [cream, coral, teal, cream, coral].map((c) => c.clone().multiplyScalar(0.85));
  for (let i = 0, x = -26; x > -150; i++, x -= 25) house(x - 25, x, [24, 19, 28, 21, 26][i % 5]!, -70, -1, faces[i % 5]!);
  for (let i = 0, x = -92; x > -150; i++, x -= 20) house(x - 20, x, [22, 27, 18][i % 3]!, -98, 1, faces[(i + 2) % 5]!);
  const brick = col("#a5533c");
  for (const [z0, z1] of [[-98, -90], [-77, -70]] as const) slab(-154, -150, 0, 30, z0, z1, brick);
  slab(-154, -150, 14, 30, -90, -77, brick);
  slab(-160, -154, 0, 14, -90, -77, col("#14171c"));
  // What the arch says. (Walking up, x below nothing is on the right: that way football, the other the courts.)
  if (typeof document === "undefined") return;
  for (const [words, x] of [["FOOTBALL", -5.4], ["HOOPS STREET", 5.4]] as const) {
    const cv = document.createElement("canvas");
    [cv.width, cv.height] = [512, 128];
    const g = cv.getContext("2d")!;
    g.fillStyle = "#1f8f95";
    g.fillRect(0, 0, 512, 128);
    g.fillStyle = "#fff6e4";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = "bold 58px system-ui, sans-serif";
    g.fillText(words, 256, 68);
    const map = new THREE.CanvasTexture(cv);
    map.colorSpace = THREE.SRGBColorSpace;
    const face = new THREE.PlaneGeometry(10, 2.5);
    const skin = new THREE.MeshBasicMaterial({ map, color: t.night ? 0xb0b0b0 : 0xffffff });
    t.keep(map);
    t.keep(face);
    t.keep(skin);
    const sign = new THREE.Mesh(face, skin);
    sign.position.set(x, 10.8, ARCH - 0.36);
    sign.rotation.y = Math.PI;
    t.group.add(sign);
  }
}
