/**
 * City · the first panel on the wall across Gull Lane: one square chalked out while the painter waits, and what he chose painted into it, for
 * good (STORY-CHAPTER-2, scene 29). Flat colours of the town, big shapes: read from across the street. One draw.
 */
import * as THREE from "three";

export type Panel = "chalk" | "draft" | "start" | "ball" | "grey";
const [W, H] = [640, 480];
const [CORAL, CREAM, TEAL, NAVY, SUN, INK, SEA, BROWN, GREY] = ["#e8735a", "#f3e6cc", "#1f8f95", "#27324f", "#f0b84a", "#20242c", "#8fd0cc", "#7a4a30", "#a3a6a8"];
type C = CanvasRenderingContext2D;
const poly = (c: C, tone: string, ...p: [number, number][]) => (c.beginPath(), p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))), c.closePath(), (c.fillStyle = tone), c.fill());
const disc = (c: C, tone: string, x: number, y: number, r: number, ry = r) => (c.beginPath(), c.ellipse(x, y, r, ry, 0, 0, 7), (c.fillStyle = tone), c.fill());
const rays = (c: C, x: number, y: number, a: string, b: string) => {
  c.fillStyle = a;
  c.fillRect(0, 0, W, H);
  for (let i = 0; i < 16; i += 2) poly(c, b, [x, y], [x + 900 * Math.cos((i * Math.PI) / 8), y + 900 * Math.sin((i * Math.PI) / 8)], [x + 900 * Math.cos(((i + 1) * Math.PI) / 8), y + 900 * Math.sin(((i + 1) * Math.PI) / 8)]);
};
const ballOf = (c: C, x: number, y: number, r: number) => {
  disc(c, "#d9722e", x, y, r);
  c.strokeStyle = INK;
  c.lineWidth = r * 0.06;
  c.beginPath();
  c.arc(x, y, r, 0, 7);
  c.moveTo(x - r, y), c.lineTo(x + r, y), c.moveTo(x, y - r), c.lineTo(x, y + r);
  c.stroke();
  for (const s of [-1, 1]) (c.beginPath(), c.arc(x + s * r * 1.35, y, r * 0.95, s < 0 ? -0.82 : Math.PI - 0.82, s < 0 ? 0.82 : Math.PI + 0.82), c.stroke());
};
const PAINT: Record<Panel, (c: C, num: string) => void> = {
  chalk: () => undefined,
  grey: () => undefined,
  // The suit, the cap, and the shirt held up.
  draft: (c, num) => {
    rays(c, 320, 250, NAVY, "#31406a");
    poly(c, CREAM, [150, 480], [205, 270], [285, 235], [355, 235], [435, 270], [490, 480]);
    poly(c, INK, [170, 480], [215, 285], [300, 240], [320, 340], [340, 240], [425, 285], [470, 480]);
    poly(c, CORAL, [310, 262], [330, 262], [338, 380], [320, 402], [302, 380]);
    disc(c, BROWN, 320, 165, 58, 70);
    poly(c, CORAL, [258, 142], [264, 92], [320, 72], [376, 92], [382, 142]);
    poly(c, CORAL, [258, 142], [382, 142], [430, 158], [330, 158]);
    poly(c, TEAL, [392, 210], [430, 196], [450, 216], [510, 216], [530, 196], [568, 210], [548, 262], [548, 400], [412, 400], [412, 262]);
    c.fillStyle = CREAM;
    c.font = "900 112px system-ui, sans-serif";
    c.textAlign = "center";
    c.fillText(num, 480, 360);
    disc(c, BROWN, 408, 232, 20);
  },
  // His name called for the first time: the chair, empty, in the light.
  start: (c, num) => {
    c.fillStyle = TEAL;
    c.fillRect(0, 0, W, H);
    poly(c, "#f7dfa3", [250, 0], [390, 0], [560, 480], [80, 480]);
    c.fillStyle = "#c98d4e";
    c.fillRect(0, 400, W, 80);
    poly(c, "#e9b978", [102, 400], [538, 400], [560, 480], [80, 480]);
    c.fillStyle = NAVY;
    for (const [x, y, w, h] of [[218, 150, 16, 280], [406, 150, 16, 280], [218, 290, 204, 34], [218, 150, 204, 16]] as const) c.fillRect(x, y, w, h);
    poly(c, CORAL, [226, 142], [280, 124], [320, 146], [360, 124], [414, 142], [404, 292], [236, 292]);
    c.fillStyle = CREAM;
    c.font = "900 104px system-ui, sans-serif";
    c.textAlign = "center";
    c.fillText(num, 320, 258);
  },
  // The ball he was given, and who gave it.
  ball: (c) => {
    rays(c, 300, 300, SUN, "#f5cb74");
    poly(c, "#5d6673", [430, 480], [446, 250], [500, 210], [570, 210], [624, 250], [640, 480]);
    disc(c, "#54301f", 535, 140, 50, 62);
    disc(c, "#8a857e", 535, 182, 38, 26);
    disc(c, "#54301f", 535, 168, 34, 18);
    poly(c, "#54301f", [450, 260], [420, 330], [340, 352], [352, 392], [452, 372], [486, 300]);
    ballOf(c, 230, 280, 142);
  },
};
/** `k`: how much of it is painted (0 to 1, from the top down). */
export function wallPanel(): { mesh: THREE.Mesh; show(p: Panel, num: string, k?: number): void; gone(): void } {
  const cv = Object.assign(document.createElement("canvas"), { width: W, height: H }), c = cv.getContext("2d")!;
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(PANEL.w, PANEL.h), new THREE.MeshStandardMaterial({ map, roughness: 0.95 }));
  mesh.position.set(PANEL.x, PANEL.y, PANEL.z);
  mesh.receiveShadow = true;
  return {
    mesh,
    show(p, num, k = 1) {
      c.fillStyle = GREY;
      c.fillRect(0, 0, W, H);
      const chalk = () => {
        c.strokeStyle = "rgba(255,255,255,.85)";
        c.lineWidth = 7;
        c.setLineDash([46, 7, 19, 5]);
        c.strokeRect(20, 20, W - 40, H - 40);
        c.setLineDash([]);
      };
      if (p === "chalk") chalk();
      else {
        if (k < 1) chalk();
        c.save();
        c.beginPath();
        // (A roller: strips from side to side, the last one only as far as it has come.)
        const row = H / 8, n = Math.floor(k * 8), u = k * 8 - n;
        c.rect(0, 0, W, n * row);
        c.rect(n % 2 ? W * (1 - u) : 0, n * row, W * u, row + 1);
        c.clip();
        if (p === "grey") ((c.fillStyle = "#b3b6b8"), c.fillRect(0, 0, W, H));
        else PAINT[p](c, num);
        c.restore();
      }
      map.needsUpdate = true;
    },
    gone: () => (mesh.removeFromParent(), map.dispose(), mesh.geometry.dispose(), (mesh.material as THREE.Material).dispose()),
  };
}
/** On the grey end wall across the lane (feet). */
export const PANEL = { x: -35, y: 6.6, z: -99.86, w: 12, h: 9 } as const;
/** The painter's steps: he stands on the third (`TOP` over the pavement). */
export const TOP = 2.6;
export function steps(): THREE.Group {
  const g = new THREE.Group(), wood = new THREE.MeshStandardMaterial({ color: "#c9a06a", roughness: 0.8 });
  const bar = (w: number, h: number, d: number, x: number, y: number, z: number, lean = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wood);
    m.position.set(x, y, z);
    m.rotation.x = lean;
    m.castShadow = true;
    g.add(m);
  };
  for (const x of [-0.95, 0.95]) (bar(0.14, 5.6, 0.22, x, 2.7, 0.55, -0.22), bar(0.14, 5.4, 0.18, x, 2.6, -1.1, 0.24));
  for (const [y, z] of [[0.85, 1.05], [1.7, 0.83], [TOP - 0.08, 0.35], [5.3, -0.25]] as const) bar(1.9, 0.12, y === TOP - 0.08 ? 1.3 : 0.55, 0, y, z);
  // Two pots at the foot of it, and a drip.
  for (const [x, z, tone] of [[1.9, 1.2, CORAL], [2.7, 0.7, TEAL]] as const) {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.34, 0.75, 16), new THREE.MeshStandardMaterial({ color: "#c9cdd2", roughness: 0.4 }));
    pot.position.set(x, 0.38, z);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.04, 16), new THREE.MeshStandardMaterial({ color: tone, roughness: 0.5 }));
    top.position.set(x, 0.75, z);
    g.add(pot, top);
  }
  return g;
}
