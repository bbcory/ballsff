/**
 * City · the counter of Lou's stand as a counter: planks set back between posts, a brass rail to put a foot on, a strip of warm light
 * under the top, jars, a grill with its coals going, and the menu on the wall behind. (What shines goes into shine.ts.)
 * Flat things are single faces, not blocks: Coral has few triangles to spare.
 */
import * as THREE from "three";
import { col } from "@/components/park/courts/kit";
import type { Twin } from "./corner-kit";
import { SIGN, text } from "./corner-paint";
import type { Shine } from "./shine";

type More = { glow?: THREE.Color; dayGlow?: THREE.Color };

/** Returns where the grill's smoke comes off, for the street's own smoke. */
export function louCounter(o: { T: Twin; S?: Shine | undefined; group: THREE.Group; night: boolean; sx0: number; sx1: number; sz0: number; sz1: number }): [number, number, number][] {
  const { T, S, sx0, sx1, sz0, sz1 } = o;
  const put = (g: THREE.BufferGeometry, c: THREE.Color, x: number, y: number, z: number, more: More = {}, gloss = 0) => {
    const at = new THREE.Matrix4().makeTranslation(x, y, z);
    if (gloss && S) S.add(g, c, at, more, gloss);
    else T.add(g, c, at, more);
  };
  const block = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: THREE.Color, more: More = {}, gloss = 0) =>
    put(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), c, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, more, gloss);
  const wood = [col("#a8693f"), col("#96592f"), col("#b67648")];
  const [dark, post, brass, iron, chrome] = [col("#3a241a"), col("#1f6f74"), col("#d9a441"), col("#23262c"), col("#c9cdd2")];

  // Two faces one sees: toward +z (`along` is x) and toward the lane, -x (`along` is z). `out` is how far proud of the body.
  const faces = [
    { a0: sx0, a1: sx1, posts: [sx0, 16.05, 20.25, 22.55, sx1 - 0.34], rail: [20.6, sx1], quad: (a0: number, a1: number, y0: number, y1: number, out: number, c: THREE.Color, more: More = {}) => put(new THREE.PlaneGeometry(a1 - a0, y1 - y0), c, (a0 + a1) / 2, (y0 + y1) / 2, sz1 + out, more),
      box: (a0: number, a1: number, y0: number, y1: number, out0: number, out1: number, c: THREE.Color, gloss = 0, more: More = {}) => block(a0, a1, y0, y1, sz1 + out0, sz1 + out1, c, more, gloss) },
    { a0: sz0, a1: sz1, posts: [sz0, -1.5, 1, 3.5, sz1 - 0.34], rail: [sz0, sz1], quad: (a0: number, a1: number, y0: number, y1: number, out: number, c: THREE.Color, more: More = {}) => put(new THREE.PlaneGeometry(a1 - a0, y1 - y0).rotateY(-Math.PI / 2), c, sx0 - out, (y0 + y1) / 2, (a0 + a1) / 2, more),
      box: (a0: number, a1: number, y0: number, y1: number, out0: number, out1: number, c: THREE.Color, gloss = 0, more: More = {}) => block(sx0 - out1, sx0 - out0, y0, y1, a0, a1, c, more, gloss) },
  ];
  const warm = col("#ffdc9a");
  // (The counter faces away from the sun: what the pale street throws back is given to it, or wood reads as blue.)
  const lit = (c: THREE.Color, day = 0.82, night = 0.45): More => ({ dayGlow: c.clone().multiplyScalar(day), glow: c.clone().multiplyScalar(night) });
  for (const f of faces) {
    // Behind it all, dark: what shows in the gaps and reads as depth.
    f.quad(f.a0, f.a1, 0.5, 4, 0.02, dark);
    for (let a = f.a0, i = 0; a < f.a1 - 0.05; a += 0.62, i++) f.quad(a + 0.06, Math.min(f.a1, a + 0.62) - 0.02, 1.0, 3.55, 0.07, wood[(i * 2 + (i % 5)) % 3]!, lit(wood[(i * 2 + (i % 5)) % 3]!));
    f.quad(f.a0, f.a1, 3.6, 3.82, 0.09, warm, { glow: col("#ffc063").multiplyScalar(1.9) });
    for (const a of f.posts) {
      f.box(a, a + 0.34, 0.5, 3.6, 0.02, 0.28, col("#f3e6cc"), 0, lit(col("#f3e6cc"), 0.55, 0.4));
      f.box(a - 0.04, a + 0.38, 3.82, 4, 0.02, 0.44, post);
    }
    f.box(f.rail[0]!, f.rail[1]!, 1.1, 1.28, 0.4, 0.54, brass, 0, lit(brass, 0.95, 0.6));
    // (The brass edge of the top.)
    f.box(f.a0 - 0.2, f.a1 + 0.2, 4.0, 4.26, 0.48, 0.55, brass, 0, lit(brass, 1.05, 0.8));
  }

  // Jars on the counter: what is in them, a glass neck, a chrome lid.
  const jar = (x: number, z: number, c: string) => {
    put(new THREE.CylinderGeometry(0.34, 0.34, 0.72, 8, 1, true), col(c), x, 4.66, z, {}, 0.8);
    put(new THREE.CylinderGeometry(0.3, 0.34, 0.24, 8, 1, true), col("#bfe0ee"), x, 5.14, z, {}, 1);
    put(new THREE.CylinderGeometry(0.34, 0.34, 0.14, 8), chrome, x, 5.33, z, {}, 0.9);
  };
  jar(20.4, sz1 + 0.05, "#f0b84a");
  jar(21.25, sz1 - 0.1, "#c8423a");
  jar(22.1, sz1 + 0.05, "#7aa83e");
  jar(sx0 - 0.1, 4.5, "#e8803a");
  jar(sx0 - 0.1, 5.4, "#e8d06a");

  // The grill on the front of the counter: iron, coals that glow by day and night, a chrome lip, sausages and corn across it.
  const [g0, g1, z0, z1] = [17, 19.5, sz1 - 0.25, sz1 + 0.45];
  block(g0, g1, 4.3, 4.86, z0, z1, iron);
  put(new THREE.PlaneGeometry(g1 - g0 - 0.4, 0.24), col("#ff8a3a"), (g0 + g1) / 2, 4.54, z1 + 0.012, { glow: col("#ff7a28").multiplyScalar(3), dayGlow: col("#ff8a3a").multiplyScalar(1.25) });
  block(g0 - 0.06, g1 + 0.06, 4.82, 4.94, z1 - 0.06, z1 + 0.08, chrome, {}, 0.9);
  for (let i = 0; i < 7; i++) {
    const corn = i > 4;
    put(new THREE.CylinderGeometry(corn ? 0.17 : 0.12, corn ? 0.17 : 0.12, corn ? 0.66 : 0.6, 6).rotateX(Math.PI / 2), col(corn ? "#f2c53d" : i % 2 ? "#b5522e" : "#9c4226"), g0 + 0.3 + i * 0.31 + (corn ? 0.12 : 0), 4.98, z0 + 0.36);
  }

  // The menu, on the wall one looks at through the open side.
  const cv = document.createElement("canvas");
  [cv.width, cv.height] = [384, 192];
  const c = cv.getContext("2d")!;
  c.fillStyle = "#17242b";
  c.fillRect(0, 0, 384, 192);
  c.fillStyle = "#c8423a";
  c.fillRect(0, 0, 384, 52);
  text(c, "LOU'S MENU", 192, 37, SIGN(34), "#fff3dc", "center", 360);
  ["FISH TACOS", "GRILLED CORN", "RICE BOWL", "LIME SODA"].forEach((w, i) => {
    text(c, w, 22, 86 + i * 30, SIGN(26), i % 2 ? "#f6efe2" : "#f0b84a", "left", 260);
    c.fillStyle = ["#e8803a", "#f2c53d", "#f3e6cc", "#7aa83e"][i]!;
    c.beginPath();
    c.arc(346, 77 + i * 30, 11, 0, Math.PI * 2);
    c.fill();
  });
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const menu = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 2.3), new THREE.MeshBasicMaterial({ map, color: o.night ? 0xe6d8c0 : 0xf2eee6, toneMapped: false }));
  menu.position.set(22.1, 6.4, sz0 + 0.43);
  o.group.add(menu);
  block(19.65, 24.55, 5.1, 7.7, sz0 + 0.38, sz0 + 0.41, brass);

  // The lamp over him, hung just behind the front of the roof: warm, and lit by day too.
  block(15.55, 15.65, 8.05, 8.5, 1.95, 2.05, iron);
  put(new THREE.ConeGeometry(0.55, 0.4, 8, 1, true), col("#1f6f74"), 15.6, 7.95, 2);
  put(new THREE.IcosahedronGeometry(0.24, 0), col("#ffe6b0"), 15.6, 7.72, 2, { glow: col("#ffcf78").multiplyScalar(5), dayGlow: col("#ffe0a0").multiplyScalar(1.5) });

  return [[g0 + 0.7, 5.3, z0 + 0.36], [g1 - 0.7, 5.3, z0 + 0.36]];
}
