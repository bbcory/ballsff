// Where Coral Street stops, one sees why. The near end: the road goes on under an arch to the next street; on the pavements, striped
// barriers and a building site's hoarding. Beside
// Lou's: the court's fence carried on, the same hoarding behind it. The sea end: a low rail along the tram's side.
// (The red in walk-map.ts is where these stand: move one, move the other.)
import * as THREE from "three";
import type { V3 } from "./corner-kit";
import { NEWS } from "./walk-map";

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
  // (Brick posts with stone feet and caps, a stone beam under a little tiled roof: thin steel read as scaffolding for two boards.)
  const [brick, stone, tile] = ["#a9533c", "#d8cdb6", "#b5543d"].map(col) as [THREE.Color, THREE.Color, THREE.Color];
  for (const s of [-1, 1]) {
    const span = (a: number, b: number) => (s < 0 ? [-b, -a] : [a, b]) as [number, number];
    slab(...span(WAY + 0.2, WAY + 2.2), 0, 12.4, ARCH - 0.8, ARCH + 0.8, brick);
    slab(...span(WAY, WAY + 2.4), 0, 1.3, ARCH - 1, ARCH + 1, stone);
    slab(...span(WAY, WAY + 2.4), 12.4, 13, ARCH - 1, ARCH + 1, stone);
    for (let y = 2.6; y < 12; y += 1.5) slab(...span(WAY + 0.18, WAY + 2.22), y, y + 0.14, ARCH - 0.84, ARCH + 0.84, stone);
  }
  slab(-WAY - 0.4, WAY + 0.4, 12.2, 13.4, ARCH - 0.6, ARCH + 0.6, stone);
  slab(-WAY - 3, WAY + 3, 13.4, 14, ARCH - 1.4, ARCH + 1.4, tile);
  slab(-WAY - 2.2, WAY + 2.2, 14, 14.5, ARCH - 0.8, ARCH + 0.8, tile);
  // The straps the boards hang by.
  for (const x of [-7.7, -1.7, 1.7, 7.7]) slab(x - 0.1, x + 0.1, 11.6, 12.2, ARCH - 0.3, ARCH - 0.1, steel);
  for (let i = 0; i < 12; i++) slab(31.6, 32, 0, TALL, -10 + i * 4.75, -10 + (i + 1) * 4.75 - 0.1, paint[i % 4]!);
  slab(31.4, 32.2, TALL, TALL + 0.5, -10, HOARDING + 0.5, steel);
  slab(26, 31.6, 0.2, 0.5, -10, HOARDING, col("#8d8578"));
  // The court's fence, carried on.
  t.fence([26, 0.5, -10], [26, 0.5, HOARDING], 6);
  // The sea end: a low rail between him and the tram's rails, as far as the newsstand.
  for (const y of [1.6, 3.2]) bar([-7, y, -72.8], [NEWS.x0, y, -72.8], 0.12, steel);
  for (let x = -7; x <= 21; x += 4) bar([x, 0, -72.8], [x, 3.3, -72.8], 0.16, steel);
  // What the arch says. (Walking up, x below nothing is on the right: that way football, the other the courts.)
  if (typeof document === "undefined") return;
  // (Nearer the middle than they were: from the near end the screen's edge cut FOOTBALL off. Each with an arrow to its side.)
  for (const [words, x] of [["FOOTBALL  \u2192", -4.7], ["\u2190  HOOPS ST", 4.7]] as const) {
    const cv = document.createElement("canvas");
    [cv.width, cv.height] = [512, 128];
    const g = cv.getContext("2d")!;
    g.fillStyle = "#1f8f95";
    g.fillRect(0, 0, 512, 128);
    g.strokeStyle = "#fff6e4";
    g.lineWidth = 7;
    g.strokeRect(9, 9, 494, 110);
    g.fillStyle = "#fff6e4";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = "bold 58px system-ui, sans-serif";
    g.fillText(words, 256, 68);
    const map = new THREE.CanvasTexture(cv);
    map.colorSpace = THREE.SRGBColorSpace;
    const face = new THREE.PlaneGeometry(8.6, 2.15);
    const skin = new THREE.MeshBasicMaterial({ map, color: t.night ? 0xb0b0b0 : 0xffffff });
    t.keep(map);
    t.keep(face);
    t.keep(skin);
    const sign = new THREE.Mesh(face, skin);
    sign.position.set(x, 10.55, ARCH - 0.36);
    sign.rotation.y = Math.PI;
    t.group.add(sign);
  }
}
