/**
 * City · the first panel on the wall across Gull Lane: one square chalked out while the painter waits, and what he chose painted into it, for
 * good (STORY-CHAPTER-2, scene 29). Flat colours of the town, big shapes: read from across the street. One draw.
 */
import * as THREE from "three";

export type Panel = "chalk" | "draft" | "start" | "ball" | "grey" | "nobody" | "back" | "over" | "gate" | "last" | "tape" | "else" | "helmet";
/** Football: with Vickery small in a corner of it, where he has been painted already. */
export type Shown = Panel | `${Panel}+v`;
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
/** Somebody in chalk: a head and shoulders, nobody's face. */
const outline = (c: C, x = 320, k = 1) => {
  c.save();
  c.translate(x, 480);
  c.scale(k, k);
  c.strokeStyle = "rgba(255,255,255,.85)";
  c.lineWidth = 8;
  c.setLineDash([40, 6, 22, 5]);
  c.beginPath();
  c.ellipse(0, -310, 66, 82, 0, 0, 7);
  c.moveTo(-170, 0);
  c.bezierCurveTo(-170, -150, -120, -190, -40, -212);
  c.moveTo(170, 0);
  c.bezierCurveTo(170, -150, 120, -190, 40, -212);
  c.stroke();
  c.restore();
};
const chalkSquare = (c: C) => {
  c.strokeStyle = "rgba(255,255,255,.85)";
  c.lineWidth = 7;
  c.setLineDash([46, 7, 19, 5]);
  c.strokeRect(20, 20, W - 40, H - 40);
  c.setLineDash([]);
};
/** Small, off to the side: the one who came after him, taping his wrist. */
const vickery = (c: C) => {
  poly(c, TEAL, [500, 456], [512, 372], [540, 352], [580, 352], [608, 372], [620, 456]);
  disc(c, "#c78d63", 560, 318, 24, 30);
  poly(c, "#35231a", [534, 314], [540, 286], [580, 286], [586, 314], [560, 300]);
  poly(c, "#c78d63", [508, 384], [500, 416], [556, 424], [558, 408]);
  c.fillStyle = CREAM;
  c.fillRect(538, 404, 14, 20);
};
const PAINT: Record<Panel, (c: C, num: string) => void> = {
  chalk: () => undefined,
  last: () => undefined,
  nobody: (c) => (chalkSquare(c), outline(c)),
  // The night he came back: out of the tunnel, from behind, everybody's light on him.
  back: (c, num) => {
    c.fillStyle = NAVY;
    c.fillRect(0, 0, W, H);
    poly(c, "#f7dfa3", [190, 90], [450, 90], [560, 480], [80, 480]);
    for (let i = 0; i < 26; i++) disc(c, [CORAL, SEA, SUN, CREAM][i % 4]!, 205 + (i % 13) * 19, 108 + Math.floor(i / 13) * 22 + (i % 2) * 6, 7);
    poly(c, CORAL, [214, 480], [226, 300], [282, 262], [358, 262], [414, 300], [426, 480]);
    disc(c, BROWN, 320, 206, 46, 56);
    poly(c, INK, [274, 200], [280, 156], [320, 142], [360, 156], [366, 200]);
    c.fillStyle = CREAM;
    c.font = "900 130px system-ui, sans-serif";
    c.textAlign = "center";
    c.fillText(num, 320, 410);
  },
  // Who came over: a door open at night, somebody in it, and a pair of shoes on the mat.
  over: (c) => {
    c.fillStyle = "#31406a";
    c.fillRect(0, 0, W, H);
    c.fillStyle = TEAL;
    c.fillRect(196, 50, 250, 400);
    c.fillStyle = "#f7dfa3";
    c.fillRect(216, 70, 210, 380);
    poly(c, "#f5cb74", [216, 450], [426, 450], [520, 480], [120, 480]);
    poly(c, NAVY, [262, 450], [272, 262], [300, 236], [344, 236], [372, 262], [382, 450]);
    disc(c, NAVY, 322, 188, 34, 42);
    for (const x of [470, 528]) (poly(c, CREAM, [x, 440], [x + 6, 404], [x + 26, 404], [x + 30, 424], [x + 48, 432], [x + 48, 448], [x, 448]), (c.fillStyle = CORAL), c.fillRect(x, 446, 48, 8));
  },
  // The court's gate, standing open.
  gate: (c) => {
    c.fillStyle = SEA;
    c.fillRect(0, 0, W, H);
    c.fillStyle = CORAL;
    c.fillRect(0, 392, W, 88);
    c.strokeStyle = CREAM;
    const mesh = (x0: number, x1: number, up: number) => {
      c.save();
      c.beginPath(), c.moveTo(x0, 90), c.lineTo(x1, 90 + up), c.lineTo(x1, 420 + up), c.lineTo(x0, 420), c.clip();
      c.lineWidth = 4;
      for (let i = -14; i < 30; i++) (c.beginPath(), c.moveTo(i * 30, 60), c.lineTo(i * 30 + 420, 480), c.moveTo(i * 30, 480), c.lineTo(i * 30 + 420, 60), c.stroke());
      c.restore();
      c.lineWidth = 14;
      c.beginPath(), c.moveTo(x0, 90), c.lineTo(x1, 90 + up), c.lineTo(x1, 420 + up), c.lineTo(x0, 420), c.closePath(), c.stroke();
    };
    mesh(20, 210, 0), mesh(430, 620, 0), mesh(210, 300, 42);
    ballOf(c, 362, 410, 34);
  },
  // Football: a roll of white tape, a strip of it, his number.
  tape: (c, num) => {
    rays(c, 250, 250, TEAL, "#268f96");
    poly(c, CREAM, [286, 330], [520, 400], [508, 446], [250, 372]);
    disc(c, "#d8cfbb", 262, 246, 134, 134);
    disc(c, CREAM, 236, 232, 134, 134);
    disc(c, "#b9ab90", 236, 232, 58, 58);
    disc(c, NAVY, 244, 238, 50, 50);
    c.save();
    c.translate(396, 408);
    c.rotate(0.27);
    c.fillStyle = INK;
    c.font = "900 44px system-ui, sans-serif";
    c.fillText(num, 0, 0);
    c.restore();
  },
  // Somebody else: he hasn't said who, so nobody yet, in colour.
  else: (c) => {
    rays(c, 260, 260, SUN, "#f5cb74");
    outline(c, 260, 0.95);
  },
  // The painter's own choice: his helmet, on a shelf.
  helmet: (c, num) => {
    c.fillStyle = CORAL;
    c.fillRect(0, 0, W, H);
    c.fillStyle = "#7a4a30";
    c.fillRect(60, 384, 420, 26);
    poly(c, "#5d3622", [96, 410], [130, 410], [130, 446]), poly(c, "#5d3622", [410, 410], [444, 410], [410, 446]);
    c.beginPath(), c.moveTo(136, 384), c.bezierCurveTo(96, 170, 220, 110, 300, 116), c.bezierCurveTo(390, 122, 420, 200, 414, 262), c.lineTo(330, 276), c.lineTo(322, 384), c.closePath();
    (c.fillStyle = NAVY), c.fill();
    c.strokeStyle = CREAM;
    c.lineWidth = 13;
    c.lineCap = "round";
    for (const y of [290, 326, 362]) (c.beginPath(), c.moveTo(330, y), c.quadraticCurveTo(410, y - 4, 440, y + 6), c.stroke());
    c.beginPath(), c.moveTo(440, 288), c.quadraticCurveTo(452, 330, 440, 372), c.stroke();
    disc(c, "#1b2233", 246, 276, 22);
    c.fillStyle = CREAM;
    c.font = "900 84px system-ui, sans-serif";
    c.textAlign = "center";
    c.fillText(num, 226, 226);
  },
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
export function wallPanel(at: { x: number } = PANEL): { mesh: THREE.Mesh; show(p: Shown, num: string, k?: number): void; gone(): void } {
  const cv = Object.assign(document.createElement("canvas"), { width: W, height: H }), c = cv.getContext("2d")!;
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(PANEL.w, PANEL.h), new THREE.MeshStandardMaterial({ map, roughness: 0.95 }));
  mesh.position.set(at.x, PANEL.y, PANEL.z);
  mesh.receiveShadow = true;
  return {
    mesh,
    show(shown, num, k = 1) {
      const small = shown.endsWith("+v"), p = shown.replace("+v", "") as Panel;
      c.fillStyle = GREY;
      c.fillRect(0, 0, W, H);
      const chalk = () => chalkSquare(c);
      if (p === "chalk" || p === "last") chalk();
      else {
        // (The second square has somebody in chalk in it already.)
        if (k < 1) chalk(), ["back", "over", "gate"].includes(p) && outline(c);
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
      if (small) vickery(c);
      map.needsUpdate = true;
    },
    gone: () => (mesh.removeFromParent(), map.dispose(), mesh.geometry.dispose(), (mesh.material as THREE.Material).dispose()),
  };
}
/** On the grey end wall across the lane (feet). */
export const PANEL = { x: -35, y: 6.6, z: -99.86, w: 12, h: 9 } as const;
/** The second square beside it, half done for years (over the old posters). */
export const SQUARE = { x: -48.4 } as const;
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
