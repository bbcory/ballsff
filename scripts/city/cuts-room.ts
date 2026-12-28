/**
 * City · FRESH CUTS inside, so that it is the room its window on the street shows (corner-shops.ts freshCuts): the orange wall with three
 * mirrors in round gold frames, lamps with dark shades between them, photos of the house's cuts, the teal panelling, and on the counter
 * the bottles, the towels and his radio. Red leather on the chairs. Light from the window behind you lies on the floor and in the glass.
 */
import * as THREE from "three";
import { feetUV, rounded, surfaceStandard } from "./surface";

const GOLD = "#e9b84a", NAVY = "#27324f", TEAL = "#1f6f74", CREAM = "#f3e6cc", RED = "#b23a48", WOOD = "#8a5a3c", CHROME = "#b9bec6";
const std = (color: string, more: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...more });
const put = (to: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = true;
  to.add(o);
  return o;
};
const round = <T extends THREE.Path>(p: T, x: number, y: number, w: number, h: number, r: number): T => {
  p.moveTo(x - w / 2 + r, y - h / 2);
  p.lineTo(x + w / 2 - r, y - h / 2);
  p.quadraticCurveTo(x + w / 2, y - h / 2, x + w / 2, y - h / 2 + r);
  p.lineTo(x + w / 2, y + h / 2 - r);
  p.quadraticCurveTo(x + w / 2, y + h / 2, x + w / 2 - r, y + h / 2);
  p.lineTo(x - w / 2 + r, y + h / 2);
  p.quadraticCurveTo(x - w / 2, y + h / 2, x - w / 2, y + h / 2 - r);
  p.lineTo(x - w / 2, y - h / 2 + r);
  p.quadraticCurveTo(x - w / 2, y - h / 2, x - w / 2 + r, y - h / 2);
  return p;
};

/** A chair's seat in red leather: stuffed cushions, a row of buttons, chrome arms with a pad on each. */
export function leatherSeat(c: THREE.Object3D, y: number) {
  const hide = std(RED, { roughness: 0.34 }), chrome = std(CHROME, { metalness: 0.75, roughness: 0.28 }), dark = std("#7d2432", { roughness: 0.4 });
  put(c, rounded(1.72, 0.42, 1.62, 0.18, 3), hide, 0, y - 0.21, 0);
  put(c, rounded(1.52, 1.3, 0.36, 0.17, 3), hide, 0, y + 0.5, -0.86);
  put(c, rounded(0.9, 0.36, 0.26, 0.12, 3), hide, 0, y + 1.3, -0.9);
  for (const x of [-0.42, 0, 0.42]) put(c, new THREE.SphereGeometry(0.05, 10, 8), dark, x, y + 0.72, -0.665);
  for (const x of [-0.94, 0.94]) {
    put(c, new THREE.CylinderGeometry(0.06, 0.06, 0.8, 10), chrome, x, y + 0.34, 0.35);
    put(c, rounded(0.24, 0.16, 1.44, 0.07, 2), hide, x, y + 0.77, -0.05);
  }
}

/**
 * The wall with its mirrors and everything on it and on the counter (in the room only: what is behind it is the room in the glass), and
 * the light on both floors. `faces`: the poster's own pictures of the cuts, hung up as photos.
 */
export async function dressRoom(scene: THREE.Object3D, rooms: THREE.Object3D[], faces: readonly string[]): Promise<void> {
  // The wall, with three holes to see into the glass.
  const holes = [-6.5, 0, 6.5].map((x) => ({ x, y: 5.5, w: x ? 4.4 : 4.6, h: 5.7, r: 1.7 }));
  const shape = new THREE.Shape();
  shape.moveTo(-13, 0);
  shape.lineTo(13, 0);
  shape.lineTo(13, 12.6);
  shape.lineTo(-13, 12.6);
  for (const h of holes) shape.holes.push(round(new THREE.Path(), h.x, h.y, h.w, h.h, h.r));
  const flat = new THREE.ShapeGeometry(shape, 12).toNonIndexed();
  put(scene, feetUV(flat, "plaster"), surfaceStandard("plaster", "#e2915c"), 0, 0, 0.03).castShadow = false;
  const gold = std(GOLD, { metalness: 0.7, roughness: 0.3 });
  for (const h of holes) {
    const rim = round(new THREE.Shape(), 0, 0, h.w + 0.42, h.h + 0.42, h.r + 0.2);
    rim.holes.push(round(new THREE.Path(), 0, 0, h.w - 0.04, h.h - 0.04, h.r));
    put(scene, new THREE.ExtrudeGeometry(rim, { depth: 0.1, bevelThickness: 0.07, bevelSize: 0.07, bevelSegments: 2, curveSegments: 12 }), gold, h.x, h.y, 0.08);
  }
  // Panelling under the counter, its ribs standing out.
  put(scene, new THREE.BoxGeometry(26, 2.2, 0.1), surfaceStandard("metal", TEAL), 0, 1.1, 0.08);
  for (let x = -12.6; x < 13; x += 0.62) put(scene, rounded(0.14, 1.75, 0.1, 0.05, 2), std("#3d8a8e", { roughness: 0.45 }), x, 1.05, 0.16);
  put(scene, rounded(26, 0.16, 0.14, 0.06, 2), gold, 0, 2.1, 0.17);

  // Lamps between the mirrors, their shades dark blue, warm inside.
  const shade = std(NAVY, { roughness: 0.45, side: THREE.DoubleSide }), bulb = new THREE.MeshBasicMaterial({ color: "#ffe9b0" });
  for (const x of [-3.35, 3.35]) {
    put(scene, new THREE.CylinderGeometry(0.025, 0.025, 3.6, 6), std("#20242c"), x, 8.3, 0.55);
    put(scene, new THREE.CylinderGeometry(0.2, 0.58, 0.55, 24, 1, true), shade, x, 6.3, 0.55);
    put(scene, new THREE.SphereGeometry(0.2, 16, 10), bulb, x, 6.08, 0.55);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft(), color: "#ffcf80", transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
    glow.position.set(x, 5.95, 0.62);
    glow.scale.set(1.9, 1.5, 1);
    scene.add(glow);
  }

  // Photos of the house's own cuts: two between each pair of mirrors, one at each end, and three by the door behind you.
  const loader = new THREE.TextureLoader();
  const shots = await Promise.all(faces.map((url) => loader.loadAsync(url)));
  const photo = (to: THREE.Object3D, i: number, x: number, y: number, z: number, size: number, lean: number, back = false) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.set(0, back ? Math.PI : 0, lean);
    const t = shots[i % shots.length]!;
    t.colorSpace = THREE.SRGBColorSpace;
    put(g, rounded(size + 0.16, size + 0.16, 0.1, 0.04, 2), std(back ? NAVY : WOOD, { roughness: 0.4 }), 0, 0, 0);
    put(g, new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: t, toneMapped: false }), 0, 0, 0.056);
    to.add(g);
  };
  [[-3.35, 4.85, 0], [-3.35, 3.5, 3], [3.35, 4.85, 4], [3.35, 3.5, 6], [-10.35, 5.6, 5], [10.35, 5.6, 7]].forEach(([x, y, i], n) => photo(scene, i!, x!, y!, 0.12, 0.98, ((n % 3) - 1) * 0.03));
  for (const room of rooms) [1, 2, 7].forEach((i, n) => photo(room, i, -10.9 + n * 1.5 + 0.2, 6.4 + (n % 2) * 0.25, 11.75, 1.15, (n - 1) * 0.04, true));

  // The counter's things. (Nothing high in the middle: that is your face.)
  const Y = 2.43;
  const bottle = (x: number, z: number, r: number, h: number, color: string, see = false) => {
    put(scene, new THREE.CylinderGeometry(r, r, h, 16), std(color, { roughness: 0.18, transparent: see, opacity: see ? 0.82 : 1 }), x, Y + h / 2, z);
    put(scene, new THREE.CylinderGeometry(r * 0.38, r * 0.5, h * 0.16, 12), std(color, { roughness: 0.2 }), x, Y + h * 1.08, z);
    put(scene, new THREE.CylinderGeometry(r * 0.42, r * 0.42, h * 0.14, 12), std("#20242c", { roughness: 0.35 }), x, Y + h * 1.22, z);
    put(scene, new THREE.CylinderGeometry(r * 1.02, r * 1.02, h * 0.3, 16, 1, true), std(CREAM), x, Y + h * 0.45, z);
  };
  bottle(-5.4, 0.45, 0.17, 0.62, "#d98b2b", true);
  bottle(-5.0, 0.6, 0.13, 0.46, "#3f8a4a", true);
  bottle(2.75, 0.45, 0.16, 0.7, "#2f7d9c", true);
  bottle(3.15, 0.62, 0.12, 0.4, RED);
  bottle(6.1, 0.5, 0.18, 0.55, NAVY);
  bottle(6.55, 0.6, 0.12, 0.7, "#d98b2b", true);
  // His radio: a rounded case, two speakers, a dial that glows, an aerial.
  put(scene, rounded(1.55, 0.78, 0.46, 0.14, 3), std("#c8423a", { roughness: 0.35 }), -3.75, Y + 0.41, 0.5);
  for (const x of [-4.2, -3.3]) put(scene, new THREE.CylinderGeometry(0.25, 0.25, 0.05, 20), std("#2a2320", { roughness: 0.9 }), x, Y + 0.38, 0.74).rotation.x = Math.PI / 2;
  put(scene, new THREE.PlaneGeometry(0.34, 0.14), bulb, -3.75, Y + 0.56, 0.736);
  put(scene, new THREE.CylinderGeometry(0.018, 0.018, 1.0, 6), std(CHROME, { metalness: 0.8, roughness: 0.3 }), -3.2, Y + 1.2, 0.4).rotation.z = -0.5;
  // Folded towels, and a second pair of clippers on its cord.
  for (let i = 0; i < 3; i++) put(scene, rounded(1.0, 0.18, 0.62, 0.08, 2), surfaceStandard("cloth", i === 1 ? "#7fc4c8" : "#f4f4f0"), 4.5 + (i - 1) * 0.03, Y + 0.09 + i * 0.18, 0.5);
  put(scene, rounded(0.2, 0.16, 0.5, 0.07, 2), std("#20242c", { roughness: 0.3 }), 1.25, Y + 0.08, 0.7).rotation.y = 0.5;

  // The window behind you, lying on the floor in two warm shapes, leaning the way the light comes.
  const light = new THREE.MeshBasicMaterial({ color: "#ffdca0", map: soft(true), transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending });
  for (const room of rooms)
    for (const x of [-6.2, -2.6]) {
      const s = new THREE.Shape();
      s.moveTo(x, -10);
      s.lineTo(x + 2.9, -10);
      s.lineTo(x + 6.1, -4.2);
      s.lineTo(x + 3.2, -4.2);
      const g = new THREE.ShapeGeometry(s);
      const uv = g.getAttribute("uv"), p = g.getAttribute("position");
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (p.getX(i) - x - ((p.getY(i) + 10) / 5.8) * 3.2) / 2.9, (p.getY(i) + 10) / 5.8);
      const m = new THREE.Mesh(g, light);
      m.rotation.x = -Math.PI / 2;
      m.position.y = 0.015;
      room.add(m);
    }
}

/** A soft round spot, or (`square`) a square soft at its edges. */
function soft(square = false): THREE.CanvasTexture {
  const c = Object.assign(document.createElement("canvas"), { width: 64, height: 64 });
  const x = c.getContext("2d")!;
  if (square) {
    x.filter = "blur(4px)";
    x.fillStyle = "#fff";
    x.fillRect(7, 7, 50, 50);
  } else {
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
  }
  return new THREE.CanvasTexture(c);
}
