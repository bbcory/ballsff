/**
 * City · the first street corner, second look: the fronts one will walk into, and the tram, painted. One strong idea each:
 * THE SHOE WALL is a honeycomb of lit boxes with one empty; DRIP SHOP is cool and tiled among warm plaster, under its drop; FRESH CUTS
 * is a mirror that doubles the street; PACK DAY is a tall lit sign of fanned cards. Where a pane will be set back into the wall
 * (corner-scene.ts pushes it in), its place in the picture is given here in dots: left, top, width, height.
 * `c` takes the color, `g` white wherever the thing shines after dark. Every name is made up.
 */
import { roll } from "@/components/park/courts/kit";
import { brick, CORAL, CREAM, HAND, INK, NAVY, plaster, rr, SEA, sheen, shirt, SIGN, streaks, SUN, TEAL, TEXT, text, worn } from "./corner-paint";
import { glassed } from "./window-glass";
import { pane, SHOP } from "./rooms";

type C2 = CanvasRenderingContext2D;
export type Pane = [number, number, number, number];
const DROP = "#39c6ea";
const GOLD = "#f0b84a";

/** A shoe from the side, about `s` long, toe to the right. */
function shoe(c: C2, x: number, y: number, s: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x, y - s * 0.34);
  c.quadraticCurveTo(x + s * 0.16, y - s * 0.46, x + s * 0.3, y - s * 0.3);
  c.quadraticCurveTo(x + s * 0.62, y - s * 0.24, x + s * 0.98, y - s * 0.06);
  c.quadraticCurveTo(x + s * 1.02, y, x + s, y);
  c.fill();
  c.fillStyle = "#ffffff";
  rr(c, x - s * 0.02, y - s * 0.02, s * 1.04, s * 0.1, s * 0.05);
  c.fill();
  c.fillStyle = "rgba(255,255,255,0.75)";
  c.fillRect(x + s * 0.34, y - s * 0.26, s * 0.2, s * 0.04);
  c.fillRect(x + s * 0.4, y - s * 0.2, s * 0.2, s * 0.04);
}
/** A drop of water. */
export function drop(c: C2, x: number, y: number, s: number, color = DROP) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(x, y - s);
  c.bezierCurveTo(x + s * 0.2, y - s * 0.45, x + s * 0.62, y - s * 0.1, x + s * 0.62, y + s * 0.3);
  c.arc(x, y + s * 0.3, s * 0.62, 0, Math.PI);
  c.bezierCurveTo(x - s * 0.62, y - s * 0.1, x - s * 0.2, y - s * 0.45, x, y - s);
  c.fill();
  c.fillStyle = "rgba(255,255,255,0.8)";
  c.beginPath();
  c.ellipse(x - s * 0.26, y + s * 0.26, s * 0.1, s * 0.24, 0.5, 0, 7);
  c.fill();
}

// ── THE SHOE WALL: 40 feet of brick, the sign, two windows that are walls of lit boxes, the door between ───────────────
export const SHOE = { w: 1040, h: 338, panes: [[40, 112, 380, 196], [452, 110, 136, 228], [620, 112, 380, 196]] as Pane[] };
export function shoeWall(c: C2, g: C2, w: number, h: number) {
  brick(c, w, h, 3, [150, 72, 54], 8);
  c.fillStyle = "#1c2230";
  c.fillRect(0, 26, w, 66);
  c.fillStyle = SUN;
  c.fillRect(0, 26, w, 4);
  c.fillRect(0, 88, w, 4);
  text(c, "THE SHOE WALL", w / 2, 60, SIGN(60), CREAM);
  text(c, "KICKS · SOCKS · LACES", w * 0.16, 60, TEXT(15), SUN);
  text(c, "BANNER BAY · EST. HERE", w * 0.84, 60, TEXT(15), SUN);
  g.fillStyle = "#fff";
  g.font = SIGN(60);
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText("THE SHOE WALL", w / 2, 60);
  g.fillStyle = "#888";
  g.fillRect(0, 26, w, 4);
  g.fillRect(0, 88, w, 4);
  const cols = [CORAL, TEAL, "#f6efe2", "#3f6f9a", SUN, "#ffffff", "#c8423a", SEA, "#7a5aa8", "#58a85a"];
  const win = (x: number, ww: number, k: number) => {
    const [y, hh] = [112, 196];
    c.fillStyle = "#11151d";
    c.fillRect(x - 6, y - 6, ww + 12, hh + 12);
    c.fillStyle = "#171b26";
    c.fillRect(x, y, ww, hh);
    g.fillStyle = "#222";
    g.fillRect(x, y, ww, hh);
    const [nx, ny, gap] = [6, 4, 5];
    const [cw, ch] = [(ww - gap) / nx - gap, (hh - gap) / ny - gap];
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const [bx, by] = [x + gap + i * (cw + gap), y + gap + j * (ch + gap)];
        // (The one that is empty: Friday's. The brightest thing in the window, at the height of your eyes.)
        const empty = k === 1 && i === 2 && j === 1;
        const tone = cols[(i * 3 + j * 5 + k * 2) % cols.length]!;
        const back = c.createLinearGradient(0, by, 0, by + ch);
        back.addColorStop(0, empty ? "#fffdf2" : "#fbf3e2");
        back.addColorStop(1, empty ? "#fff1c4" : "#e9d6b4");
        c.fillStyle = back;
        rr(c, bx, by, cw, ch, 5);
        c.fill();
        g.fillStyle = empty ? "#fff" : "#b8b8b8";
        rr(g, bx, by, cw, ch, 5);
        g.fill();
        if (empty) {
          text(c, "FRIDAY", bx + cw / 2, by + ch * 0.48, SIGN(13), "#c8423a");
          c.fillStyle = "rgba(200,66,58,0.9)";
          c.fillRect(bx + cw * 0.3, by + ch * 0.7, cw * 0.4, 2);
          continue;
        }
        // A band of the shoe's color behind it, the shoe on its shelf.
        c.fillStyle = tone;
        c.globalAlpha = 0.22;
        rr(c, bx, by, cw, ch, 5);
        c.fill();
        c.globalAlpha = 1;
        shoe(c, bx + cw * 0.16, by + ch * 0.8, cw * 0.66, tone === "#ffffff" || tone === "#f6efe2" ? "#e9e2d2" : tone);
      }
    pane(x, y, ww, hh, SHOP.shoe);
    sheen(c, x, y, ww, hh, 0.13);
    glassed(c, x, y, ww, hh, "#8a5a3c");
  };
  win(40, 380, 0);
  win(620, 380, 1);
  // The door, glass in a teal frame, the shop seen through it.
  c.fillStyle = "#1f8f95";
  c.fillRect(446, 104, 148, 234);
  c.fillStyle = "#f2d6a4";
  c.fillRect(462, 118, 116, 196);
  g.fillStyle = "#ddd";
  g.fillRect(462, 118, 116, 196);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) shoe(c, 470 + i * 36, 160 + j * 38, 26, cols[(i + j * 2) % cols.length]!);
  sheen(c, 462, 118, 116, 196, 0.24);
  glassed(c, 462, 118, 116, 196);
  c.fillStyle = "#1f8f95";
  c.fillRect(517, 118, 6, 196);
  text(c, "OPEN", 520, 300, TEXT(12), "#fff");
  c.fillStyle = "#8a8782";
  c.fillRect(0, h - 14, w, 14);
  streaks(c, 0, 92, w, 26, 9, 0.2);
  c.fillStyle = "rgba(0,0,0,0.25)";
  c.fillRect(0, h - 18, w, 4);
}

// ── Number 14's way in, and DRIP SHOP beside it: 24 feet ────────────────────────────────────────────────────────────
export const DRIP = { w: 480, h: 260, panes: [[186, 82, 186, 152], [392, 74, 70, 178]] as Pane[], from: 168 };
export function fourteenDrip(c: C2, g: C2, w: number, h: number) {
  plaster(c, w, h, 37, "#e58a6e");
  // The arched way in to the flats.
  c.fillStyle = "#f6efe2";
  c.beginPath();
  c.moveTo(28, h);
  c.lineTo(28, 110);
  c.arc(86, 110, 58, Math.PI, 0);
  c.lineTo(144, h);
  c.fill();
  c.fillStyle = "#3b2a22";
  c.beginPath();
  c.moveTo(40, h);
  c.lineTo(40, 112);
  c.arc(86, 112, 46, Math.PI, 0);
  c.lineTo(132, h);
  c.fill();
  c.fillStyle = "#1f8f95";
  c.fillRect(44, 124, 84, 136);
  c.fillStyle = "rgba(0,0,0,0.18)";
  c.fillRect(84, 124, 3, 136);
  for (const x of [50, 92]) {
    c.fillRect(x, 134, 30, 50);
    c.fillRect(x, 194, 30, 54);
  }
  c.fillStyle = "#f3e6cc";
  c.beginPath();
  c.arc(86, 112, 38, Math.PI, 0);
  c.fill();
  g.fillStyle = "#999";
  g.beginPath();
  g.arc(86, 112, 38, Math.PI, 0);
  g.fill();
  text(c, "14", 86, 96, SIGN(24), INK);
  // (Bells, four names.)
  c.fillStyle = "#b9bdc2";
  c.fillRect(150, 150, 12, 44);
  c.fillStyle = "#3a3f48";
  for (let i = 0; i < 4; i++) c.fillRect(152, 154 + i * 10, 8, 6);
  // DRIP SHOP: small white tiles with a line of water-blue, a dark band with the name, wide glass, a glass door.
  const x0 = DRIP.from;
  c.fillStyle = "#eef4f4";
  c.fillRect(x0, 0, w - x0, h);
  c.strokeStyle = "rgba(120,150,160,0.5)";
  c.lineWidth = 1;
  for (let x = x0; x < w; x += 12) {
    c.beginPath();
    c.moveTo(x, 0);
    c.lineTo(x, h);
    c.stroke();
  }
  for (let y = 0; y < h; y += 12) {
    c.beginPath();
    c.moveTo(x0, y);
    c.lineTo(w, y);
    c.stroke();
  }
  c.fillStyle = DROP;
  c.fillRect(x0, 60, w - x0, 12);
  c.fillRect(x0, h - 22, w - x0, 12);
  c.fillStyle = "#0e2236";
  c.fillRect(x0, 8, w - x0, 50);
  drop(c, x0 + 30, 33, 17);
  text(c, "DRIP SHOP", x0 + 172, 34, SIGN(40), "#eaf8ff");
  g.fillStyle = "#fff";
  g.font = SIGN(40);
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText("DRIP SHOP", x0 + 172, 34);
  drop(g, x0 + 30, 33, 17, "#fff");
  g.fillStyle = "#777";
  g.fillRect(x0, 60, w - x0, 12);
  // The window: a pale room, a rail of today's pieces, a shelf of caps.
  const [x, y, ww, hh] = DRIP.panes[0]!;
  c.fillStyle = "#0e2236";
  c.fillRect(x - 5, y - 5, ww + 10, hh + 10);
  const back = c.createLinearGradient(0, y, 0, y + hh);
  back.addColorStop(0, "#fbe6c4");
  back.addColorStop(1, "#e3ad7c");
  c.fillStyle = back;
  c.fillRect(x, y, ww, hh);
  c.fillStyle = "#8aa6b0";
  c.fillRect(x + 8, y + 26, ww - 16, 4);
  [CORAL, "#ffffff", NAVY, SUN, DROP, "#20242c"].forEach((k, i) => shirt(c, x + 22 + i * 29, y + 30, 22, k, i === 2 ? "7" : undefined));
  c.fillStyle = "#8aa6b0";
  c.fillRect(x + 8, y + 104, ww - 16, 4);
  for (let i = 0; i < 6; i++) {
    c.fillStyle = [NAVY, CORAL, "#ffffff", TEAL, SUN, "#20242c"][i]!;
    c.beginPath();
    c.arc(x + 24 + i * 28, y + 100, 10, Math.PI, 0);
    c.fill();
    c.fillRect(x + 24 + i * 28, y + 97, 15, 3);
  }
  g.fillStyle = "#444";
  g.fillRect(x, y, ww, hh);
  pane(x, y, ww, hh, SHOP.drip);
  sheen(c, x, y, ww, hh, 0.2);
  glassed(c, x, y, ww, hh, "#eef4f4");
  text(c, "NEW TODAY", x + ww / 2, y + hh - 12, TEXT(11), "#0e2236");
  // The door: glass, its frame the blue of the drop.
  const [dx, dy, dw, dh] = DRIP.panes[1]!;
  c.fillStyle = DROP;
  c.fillRect(dx - 5, dy - 5, dw + 10, dh + 5);
  c.fillStyle = "#f2d2a6";
  c.fillRect(dx, dy, dw, dh);
  c.fillStyle = "#3d6c7c";
  c.fillRect(dx + 3, dy + 96, dw - 6, 3);
  [CORAL, NAVY, SUN].forEach((k, i) => shirt(c, dx + 4 + i * ((dw - 8) / 3), dy + 99, (dw - 14) / 3, k));
  for (const sy of [dy + 160, dy + 196]) {
    c.fillStyle = "#3d6c7c";
    c.fillRect(dx + 3, sy, dw - 6, 4);
    [NAVY, TEAL, CORAL].forEach((k, i) => { c.fillStyle = k; c.fillRect(dx + 6 + i * ((dw - 10) / 3), sy - 13, (dw - 20) / 3, 13); });
  }
  g.fillStyle = "#3a3a3a";
  g.fillRect(dx, dy, dw, dh);
  sheen(c, dx, dy, dw, dh, 0.26);
  glassed(c, dx, dy, dw, dh);
  drop(c, dx + dw / 2, dy + 46, 12);
  text(c, "COME IN", dx + dw / 2, dy + 82, TEXT(10), "#0e2236");
  c.fillStyle = "#8a8782";
  c.fillRect(0, h - 10, w, 10);
  streaks(c, 0, 0, x0, 44, 16, 0.14);
}

// ── FRESH CUTS on the corner: 24 feet ───────────────────────────────────────────────────────────────────────────────
export const CUTS_AT = { w: 480, h: 260, panes: [[28, 84, 290, 144], [346, 78, 104, 174]] as Pane[] };
export function freshCuts(c: C2, g: C2, w: number, h: number) {
  plaster(c, w, h, 31, "#e58a6e");
  c.fillStyle = "#f6efe2";
  c.fillRect(16, 16, w - 16, 50);
  c.strokeStyle = NAVY;
  c.lineWidth = 3;
  c.strokeRect(19, 19, w - 22, 44);
  text(c, "FRESH CUTS", w * 0.44, 42, SIGN(42), "#c8423a");
  text(c, "BARBER", w * 0.83, 42, SIGN(26), NAVY);
  // (After dark the board glows softly and the letters shine: all white, it was a slab one couldn't read.)
  g.fillStyle = "#4c4c4c";
  g.fillRect(16, 16, w - 16, 50);
  text(g, "FRESH CUTS", w * 0.44, 42, SIGN(42), "#fff");
  text(g, "BARBER", w * 0.83, 42, SIGN(26), "#fff");
  for (let x = 0; x < w; x += 24) {
    c.fillStyle = (x / 24) % 2 ? "#c8423a" : NAVY;
    c.fillRect(x, 66, 12, 6);
  }
  // Through the glass: a warm room. Mirrors in gold frames, lamps hung low, the shelf, a tiled floor running in.
  const [x, y, ww, hh] = CUTS_AT.panes[0]!;
  c.fillStyle = "#f6efe2";
  c.fillRect(x - 5, y - 5, ww + 10, hh + 10);
  const wall = c.createLinearGradient(0, y, 0, y + 101);
  wall.addColorStop(0, "#c46f45");
  wall.addColorStop(1, "#eab273");
  c.fillStyle = wall;
  c.fillRect(x, y, ww, 101);
  g.fillStyle = "#737373";
  g.fillRect(x, y, ww, hh);
  // (Panelling under the mirrors.)
  c.fillStyle = "#1f6f74";
  c.fillRect(x, y + 72, ww, 29);
  c.fillStyle = "rgba(255,255,255,0.18)";
  for (let i = 0; i < 24; i++) c.fillRect(x + 6 + i * 12, y + 76, 2, 24);
  for (let i = 0; i < 3; i++) {
    const [mx, my] = [x + 18 + i * 96, y + 12];
    c.fillStyle = "#e9b84a";
    rr(c, mx - 5, my - 5, 72, 72, 30);
    c.fill();
    const glass = c.createLinearGradient(mx, my, mx + 62, my + 62);
    glass.addColorStop(0, "#d8eef2");
    glass.addColorStop(1, "#6f9aa8");
    c.fillStyle = glass;
    rr(c, mx, my, 62, 62, 26);
    c.fill();
    c.save();
    rr(c, mx, my, 62, 62, 26);
    c.clip();
    if (i === 1) {
      c.fillStyle = "#6a5642";
      c.fillRect(mx + 30, my + 22, 4, 40);
      c.fillStyle = "#3f8a4a";
      for (let k = 0; k < 6; k++) {
        c.beginPath();
        c.ellipse(mx + 32 + Math.cos(k) * 13, my + 22 + Math.sin(k) * 6, 16, 3.5, k, 0, 7);
        c.fill();
      }
    }
    c.fillStyle = "rgba(255,255,255,0.45)";
    for (const [dx, dw] of [[8, 9], [22, 3]] as const) {
      c.beginPath();
      c.moveTo(mx + dx + 20, my);
      c.lineTo(mx + dx + 20 + dw, my);
      c.lineTo(mx + dx + dw - 8, my + 62);
      c.lineTo(mx + dx - 8, my + 62);
      c.fill();
    }
    c.restore();
  }
  // (Two small cards of haircuts between the mirrors.)
  for (let i = 0; i < 2; i++) {
    const [px, py] = [x + 87 + i * 96, y + 18];
    for (let k = 0; k < 2; k++) {
      c.fillStyle = "#f6efe2";
      c.fillRect(px, py + k * 26, 20, 23);
      c.fillStyle = "#9a6a48";
      c.beginPath();
      c.arc(px + 10, py + k * 26 + 14, 6, 0, 7);
      c.fill();
      c.fillStyle = "#20242c";
      c.beginPath();
      c.arc(px + 10, py + k * 26 + 11, 6.5, Math.PI, 0);
      c.fill();
    }
  }
  // The shelf under the mirrors: bottles, a jar of combs.
  c.fillStyle = "#3b2a22";
  c.fillRect(x, y + 80, ww, 6);
  for (let i = 0; i < 16; i++) {
    c.fillStyle = [TEAL, "#c8423a", "#f6efe2", SUN, NAVY][i % 5]!;
    c.fillRect(x + 10 + i * 17.4, y + 66 + (i % 3) * 3, 7, 14 - (i % 3) * 3);
  }
  // The floor: black and cream squares that get bigger toward the glass.
  const rows = [101, 108, 117, 129, hh];
  for (let j = 0; j < 4; j++) {
    const [t0, t1] = [rows[j]!, rows[j + 1]!];
    const [s0, s1] = [1 + ((t0 - 101) / (hh - 101)) * 0.7, 1 + ((t1 - 101) / (hh - 101)) * 0.7];
    for (let i = -8; i < 8; i++) {
      c.fillStyle = (i + j) % 2 ? "#2b2a30" : "#eadfc8";
      c.save();
      c.beginPath();
      c.rect(x, y + t0, ww, t1 - t0);
      c.clip();
      c.beginPath();
      c.moveTo(x + ww / 2 + i * 22 * s0, y + t0);
      c.lineTo(x + ww / 2 + (i + 1) * 22 * s0, y + t0);
      c.lineTo(x + ww / 2 + (i + 1) * 22 * s1, y + t1);
      c.lineTo(x + ww / 2 + i * 22 * s1, y + t1);
      c.fill();
      c.restore();
    }
  }
  // Lamps on cords, and the light they lay on the wall.
  for (const lx of [x + 96, x + 192]) {
    const lit = g.createRadialGradient(lx, y + 26, 2, lx, y + 26, 62);
    lit.addColorStop(0, "rgba(255,255,255,0.9)");
    lit.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = lit;
    g.fillRect(x, y, ww, hh);
    const warm = c.createRadialGradient(lx, y + 26, 2, lx, y + 26, 46);
    warm.addColorStop(0, "rgba(255,226,150,0.55)");
    warm.addColorStop(1, "rgba(255,226,150,0)");
    c.fillStyle = warm;
    c.fillRect(x, y, ww, 101);
    c.strokeStyle = "#20242c";
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(lx, y);
    c.lineTo(lx, y + 14);
    c.stroke();
    c.fillStyle = NAVY;
    c.beginPath();
    c.moveTo(lx - 14, y + 26);
    c.lineTo(lx - 5, y + 12);
    c.lineTo(lx + 5, y + 12);
    c.lineTo(lx + 14, y + 26);
    c.fill();
    c.fillStyle = "#fff6d0";
    c.beginPath();
    c.ellipse(lx, y + 27, 8, 4, 0, 0, 7);
    c.fill();
    g.fillStyle = "#fff";
    g.beginPath();
    g.ellipse(lx, y + 27, 8, 4, 0, 0, 7);
    g.fill();
  }
  pane(x, y, ww, hh, SHOP.cuts);
  sheen(c, x, y, ww, hh, 0.1);
  glassed(c, x, y, ww, hh);
  // The door stands open: warm wall inside, a clock, a coat on a hook, the floor going on.
  const [dx, dy, dw, dh] = CUTS_AT.panes[1]!;
  c.fillStyle = NAVY;
  c.fillRect(dx - 6, dy - 6, dw + 12, dh + 6);
  const room = c.createLinearGradient(0, dy, 0, dy + dh);
  room.addColorStop(0, "#c46f45");
  room.addColorStop(1, "#eab273");
  c.fillStyle = room;
  c.fillRect(dx, dy, dw, dh);
  c.fillStyle = "#f6efe2";
  c.beginPath();
  c.arc(dx + 30, dy + 34, 14, 0, 7);
  c.fill();
  c.strokeStyle = NAVY;
  c.lineWidth = 3;
  c.beginPath();
  c.arc(dx + 30, dy + 34, 14, 0, 7);
  c.moveTo(dx + 30, dy + 34);
  c.lineTo(dx + 30, dy + 25);
  c.moveTo(dx + 30, dy + 34);
  c.lineTo(dx + 38, dy + 37);
  c.stroke();
  c.fillStyle = "#1f6f74";
  c.fillRect(dx, dy + dh - 74, dw, 34);
  c.fillStyle = "#27324f";
  rr(c, dx + 64, dy + 44, 26, 60, 8);
  c.fill();
  c.fillStyle = "#3b2a22";
  c.fillRect(dx + 56, dy + 40, 42, 4);
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 2; j++) {
      c.fillStyle = (i + j) % 2 ? "#2b2a30" : "#eadfc8";
      c.fillRect(dx + i * 21, dy + dh - 40 + j * 20, 21, 20);
    }
  g.fillStyle = "#8c8c8c";
  g.fillRect(dx, dy, dw, dh);
  c.fillStyle = "#8a8782";
  c.fillRect(0, h - 10, w, 10);
  glassed(c, dx, dy, dw, dh);
  streaks(c, 0, 66, w, 30, 12, 0.16);
}

// ── PACK DAY, across Gull Lane: its ground floor along the street (35 feet), and the tall sign on the wall that faces up the street ─
export function packFront(c: C2, g: C2, w: number, h: number) {
  c.fillStyle = "#232a4a";
  c.fillRect(0, 0, w, h);
  worn(c, w, h, 71, 0.8);
  c.fillStyle = GOLD;
  c.fillRect(0, 8, w, 4);
  c.fillRect(0, 46, w, 4);
  text(c, "PACK DAY", w * 0.5, 29, SIGN(32), "#fff3c8");
  g.fillStyle = "#fff";
  g.font = SIGN(32);
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText("PACK DAY", w * 0.5, 29);
  const r = roll(73);
  for (let i = 0; i < 3; i++) {
    const x = 96 + i * 108;
    c.fillStyle = "#f6e7c2";
    c.fillRect(x, 62, 94, 100);
    // Shelves of packs, standing in rows, and one big card on a stand.
    for (let j = 0; j < 3; j++) {
      c.fillStyle = "#8a6a44";
      c.fillRect(x, 62 + 30 + j * 32, 94, 3);
      for (let k = 0; k < 7; k++) {
        c.fillStyle = [CORAL, TEAL, GOLD, "#7a5aa8", "#c8423a", NAVY, "#58a85a"][Math.floor(r() * 7)]!;
        c.fillRect(x + 4 + k * 13, 62 + 8 + j * 32, 10, 22);
        c.fillStyle = "rgba(255,255,255,0.7)";
        c.fillRect(x + 6 + k * 13, 62 + 12 + j * 32, 6, 4);
      }
    }
    g.fillStyle = "#fff";
    g.fillRect(x, 62, 94, 100);
    pane(x, 62, 94, 100, SHOP.pack);
    sheen(c, x, 62, 94, 100, 0.16);
    glassed(c, x, 62, 94, 100);
  }
  // The door, on the corner end.
  c.fillStyle = GOLD;
  c.fillRect(14, 56, 66, 124);
  c.fillStyle = "#f6e7c2";
  c.fillRect(22, 64, 50, 96);
  g.fillStyle = "#ddd";
  g.fillRect(22, 64, 50, 96);
  sheen(c, 22, 64, 50, 96, 0.24);
  glassed(c, 22, 64, 50, 96);
  c.fillStyle = "#8a8782";
  c.fillRect(0, h - 8, w, 8);
}
/** A playing card of the town's own, about `s` wide, tilted. */
function card(c: C2, g: C2, x: number, y: number, s: number, turn: number, tone: string, face: boolean) {
  for (const k of [c, g]) {
    k.save();
    k.translate(x, y);
    k.rotate(turn);
  }
  c.fillStyle = "#fffaf0";
  rr(c, -s / 2, -s * 0.7, s, s * 1.4, s * 0.1);
  c.fill();
  c.fillStyle = tone;
  rr(c, -s / 2 + s * 0.07, -s * 0.7 + s * 0.07, s * 0.86, s * 1.26, s * 0.07);
  c.fill();
  g.fillStyle = "#bbb";
  rr(g, -s / 2, -s * 0.7, s, s * 1.4, s * 0.1);
  g.fill();
  if (face) {
    // A ball going up, and the card's number.
    c.fillStyle = "#fff3c8";
    c.beginPath();
    c.arc(0, -s * 0.08, s * 0.26, 0, 7);
    c.fill();
    c.strokeStyle = tone;
    c.lineWidth = s * 0.035;
    c.beginPath();
    c.arc(0, -s * 0.08, s * 0.26, 0.5, 2.6);
    c.moveTo(-s * 0.26, -s * 0.08);
    c.lineTo(s * 0.26, -s * 0.08);
    c.stroke();
    text(c, "99", 0, s * 0.42, SIGN(s * 0.3), "#fff3c8");
  } else {
    c.strokeStyle = "rgba(255,255,255,0.45)";
    c.lineWidth = s * 0.03;
    for (let i = -3; i <= 3; i++) {
      c.beginPath();
      c.moveTo(i * s * 0.14 - s * 0.3, -s * 0.5);
      c.lineTo(i * s * 0.14 + s * 0.3, s * 0.5);
      c.stroke();
    }
  }
  c.restore();
  g.restore();
}
export function packSign(c: C2, g: C2, w: number, h: number) {
  c.fillStyle = "#1b2140";
  c.fillRect(0, 0, w, h);
  worn(c, w, h, 77, 0.7);
  c.strokeStyle = GOLD;
  c.lineWidth = 5;
  c.strokeRect(7, 7, w - 14, h - 14);
  // Bulbs all round.
  for (let i = 0; i < 44; i++) {
    const u = i / 44;
    const per = 2 * (w - 28) + 2 * (h - 28);
    let d = u * per;
    let [x, y] = [14, 14];
    if (d < w - 28) x += d;
    else if ((d -= w - 28) < h - 28) [x, y] = [w - 14, 14 + d];
    else if ((d -= h - 28) < w - 28) [x, y] = [w - 14 - d, h - 14];
    else [x, y] = [14, h - 14 - (d - (w - 28))];
    for (const k of [c, g]) {
      k.fillStyle = k === c ? "#fff3c8" : "#fff";
      k.beginPath();
      k.arc(x, y, 3.4, 0, 7);
      k.fill();
    }
  }
  // Three cards fanned, the middle one showing.
  card(c, g, w * 0.3, 104, 62, -0.42, TEAL, false);
  card(c, g, w * 0.7, 104, 62, 0.42, "#7a5aa8", false);
  card(c, g, w * 0.5, 92, 70, 0, CORAL, true);
  for (const [s, y, ink] of [["PACK", 214, "#fff3c8"], ["DAY", 286, GOLD]] as const) {
    text(c, s, w / 2, y, HAND(74), ink, "center", w - 36);
    g.fillStyle = "#fff";
    g.font = HAND(74);
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(s, w / 2, y, w - 36);
  }
  c.fillStyle = GOLD;
  c.fillRect(30, 330, w - 60, 3);
  text(c, "CARDS · PACKS", w / 2, 352, SIGN(19), "#fff3c8");
  text(c, "TRADES", w / 2, 376, SIGN(19), "#fff3c8");
  text(c, "OPEN", w / 2, 406, SIGN(22), "#7fe0a0");
  g.fillStyle = "#ccc";
  g.font = SIGN(22);
  g.fillText("OPEN", w / 2, 406);
}
/** The plate that hangs under the drop. */
export function dripPlate(c: C2, g: C2, w: number, h: number) {
  c.fillStyle = "#0e2236";
  rr(c, 0, 0, w, h, 10);
  c.fill();
  c.strokeStyle = DROP;
  c.lineWidth = 4;
  rr(c, 4, 4, w - 8, h - 8, 8);
  c.stroke();
  text(c, "DRIP SHOP", w / 2, h / 2 + 1, SIGN(h * 0.6), "#eaf8ff", "center", w - 24);
  g.fillStyle = "#fff";
  g.font = SIGN(h * 0.6);
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText("DRIP SHOP", w / 2, h / 2 + 1, w - 24);
}

// ── the tram: the Ring Line's number 7 ───────────────────────────────────────────────────────────────────────────────
/** Its long side, 34 feet: cream over teal, a gold line, two pairs of doors, people standing and sitting inside. */
export function tramSide(c: C2, g: C2, w: number, h: number) {
  c.fillStyle = CREAM;
  c.fillRect(0, 0, w, h);
  c.fillStyle = TEAL;
  c.fillRect(0, h * 0.6, w, h * 0.4);
  c.fillStyle = SUN;
  c.fillRect(0, h * 0.585, w, 4);
  c.fillStyle = "#176b70";
  c.fillRect(0, h * 0.9, w, h * 0.1);
  // The band the windows are in.
  c.fillStyle = "#1b2a30";
  rr(c, 8, 16, w - 16, 66, 10);
  c.fill();
  const r = roll(131);
  const doors = [86, 404];
  const pane = (x: number, ww: number, people: number) => {
    const back = c.createLinearGradient(0, 20, 0, 78);
    back.addColorStop(0, "#f7e3b6");
    back.addColorStop(1, "#d9a868");
    c.fillStyle = back;
    rr(c, x, 21, ww, 56, 5);
    c.fill();
    g.fillStyle = "#fff";
    rr(g, x, 21, ww, 56, 5);
    g.fill();
    // The rail they hold, seats along the far side, whoever is riding.
    c.fillStyle = "#c9cdd2";
    c.fillRect(x, 27, ww, 2);
    c.fillStyle = CORAL;
    for (let k = 0; k < ww / 20; k++) c.fillRect(x + 3 + k * 20, 62, 15, 15);
    for (let k = 0; k < people; k++) {
      const px = x + 8 + r() * (ww - 16);
      const stands = r() < 0.5;
      const top = stands ? 36 : 50;
      c.fillStyle = ["#3a2a26", "#5a3a2a", "#8a5a3c", "#c98a5e"][Math.floor(r() * 4)]!;
      c.beginPath();
      c.arc(px, top, 6.5, 0, 7);
      c.fill();
      c.fillStyle = [NAVY, "#c8423a", "#f6efe2", "#58a85a", SUN][Math.floor(r() * 5)]!;
      rr(c, px - 8, top + 7, 16, 30, 4);
      c.fill();
      if (stands) c.fillRect(px + 5, 28, 3, top - 18);
    }
    sheen(c, x, 21, ww, 56, 0.2);
  };
  let x = 16;
  for (const d of [...doors, w]) {
    for (; x + 40 <= d - 6; x += 46) pane(x, 40, r() < 0.8 ? 1 + Math.floor(r() * 2) : 0);
    x = d + 58;
  }
  for (const d of doors) {
    c.fillStyle = "#12393c";
    rr(c, d - 2, 12, 56, h * 0.9 - 12, 6);
    c.fill();
    for (const k of [0, 1]) {
      c.fillStyle = "#f2d6a4";
      rr(c, d + 3 + k * 25, 18, 21, 104, 4);
      c.fill();
      g.fillStyle = "#ddd";
      rr(g, d + 3 + k * 25, 18, 21, 104, 4);
      g.fill();
      sheen(c, d + 3 + k * 25, 18, 21, 104, 0.3);
    }
    c.fillStyle = SUN;
    c.fillRect(d + 25, 14, 2, h * 0.9 - 16);
  }
  text(c, "RING LINE", w * 0.5, h * 0.75, SIGN(28), CREAM);
  for (const px of [44, w - 44]) {
    c.fillStyle = CREAM;
    c.beginPath();
    c.arc(px, h * 0.75, 15, 0, 7);
    c.fill();
    text(c, "7", px, h * 0.76, SIGN(24), "#c8423a");
  }
  c.fillStyle = "rgba(0,0,0,0.12)";
  for (let k = 0; k < w; k += 96) c.fillRect(k, h * 0.6, 1.5, h * 0.3);
  streaks(c, 0, h * 0.6, w, 30, 133, 0.12);
}
/** Its nose, laid round the front: a wide screen, the board with where it goes, the lamp in the middle. */
export function tramNose(c: C2, g: C2, w: number, h: number) {
  c.fillStyle = CREAM;
  c.fillRect(0, 0, w, h);
  c.fillStyle = TEAL;
  c.fillRect(0, h * 0.6, w, h * 0.4);
  c.fillStyle = SUN;
  c.fillRect(0, h * 0.585, w, 4);
  // (A point of cream down the middle of the teal, as trams of this kind have.)
  c.fillStyle = CREAM;
  c.beginPath();
  c.moveTo(w * 0.3, h * 0.6);
  c.lineTo(w * 0.5, h * 0.86);
  c.lineTo(w * 0.7, h * 0.6);
  c.fill();
  c.fillStyle = "#176b70";
  c.fillRect(0, h * 0.9, w, h * 0.1);
  c.fillStyle = "#1b2a30";
  rr(c, 6, 16, w - 12, 66, 10);
  c.fill();
  for (const [x, ww] of [[10, 36], [50, 36], [90, 36]] as const) {
    c.fillStyle = "#f2d6a4";
    rr(c, x, 21, ww, 56, 5);
    c.fill();
    g.fillStyle = "#ddd";
    rr(g, x, 21, ww, 56, 5);
    g.fill();
    sheen(c, x, 21, ww, 56, 0.3);
  }
  // The driver, in the cap of the line.
  c.fillStyle = "#5a3a2a";
  c.beginPath();
  c.arc(68, 44, 7, 0, 7);
  c.fill();
  c.fillStyle = NAVY;
  rr(c, 58, 51, 20, 26, 4);
  c.fill();
  c.fillStyle = "#1f8f95";
  c.beginPath();
  c.arc(68, 41, 8, Math.PI, 0);
  c.fill();
  c.fillStyle = INK;
  c.fillRect(59, 40, 20, 3);
  c.fillStyle = SUN;
  c.fillRect(66, 35, 4, 3);
  c.fillStyle = INK;
  rr(c, 30, 1, w - 60, 14, 3);
  c.fill();
  text(c, "7 · PIER", w / 2, 8.5, TEXT(11), SUN);
  g.fillStyle = "#fff";
  g.font = TEXT(11);
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText("7 · PIER", w / 2, 8.5);
  for (const px of [22, w - 22]) {
    for (const k of [c, g]) {
      k.fillStyle = k === c ? "#c8423a" : "#666";
      k.beginPath();
      k.arc(px, h * 0.8, 5, 0, 7);
      k.fill();
    }
  }
}
/** The stop's board: the line, the times. */
export function stopBoard(c: C2, g: C2, w: number, h: number) {
  c.fillStyle = "#f6efe2";
  c.fillRect(0, 0, w, h);
  c.fillStyle = TEAL;
  c.fillRect(0, 0, w, 44);
  c.fillStyle = CREAM;
  c.beginPath();
  c.arc(26, 22, 15, 0, 7);
  c.fill();
  text(c, "7", 26, 23, SIGN(24), "#c8423a");
  text(c, "RING LINE", 78, 16, SIGN(17), CREAM);
  text(c, "TO THE PIER", 78, 32, TEXT(10), CREAM);
  c.fillStyle = INK;
  for (let j = 0; j < 7; j++) {
    text(c, `${6 + j * 2}`, 14, 62 + j * 13, TEXT(9), INK);
    for (let i = 0; i < 5; i++) c.fillRect(30 + i * 18, 59 + j * 13, 12, 5);
  }
  c.strokeStyle = TEAL;
  c.lineWidth = 3;
  c.beginPath();
  c.arc(w / 2, h - 2, 26, Math.PI, 0);
  c.stroke();
  g.fillStyle = "#999";
  g.fillRect(0, 0, w, h);
}
/** The newsstand's front: papers in racks, and the one big page that faces the street. */
export function newsFront(c: C2, g: C2, w: number, h: number) {
  c.fillStyle = "#2f5a4a";
  c.fillRect(0, 0, w, h);
  c.fillStyle = "#f6efe2";
  c.fillRect(0, 0, w, 26);
  text(c, "THE BAY PAPER", w / 2, 14, SIGN(20), "#2f5a4a");
  // The big page: last night's game.
  c.fillStyle = "#fbf6ea";
  c.fillRect(12, 36, 96, 116);
  text(c, "BAY WINS", 60, 52, HAND(22), INK, "center", 88);
  c.fillStyle = CORAL;
  c.fillRect(20, 64, 80, 48);
  c.fillStyle = "#f0b84a";
  c.beginPath();
  c.arc(60, 88, 15, 0, 7);
  c.fill();
  c.fillStyle = "rgba(32,36,44,0.6)";
  for (let j = 0; j < 5; j++) c.fillRect(20, 118 + j * 6, j === 4 ? 50 : 80, 2.4);
  // Racks: folded papers, magazines in colors, sweets.
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 6; i++) {
      c.fillStyle = j < 2 ? "#f3ead8" : [CORAL, TEAL, SUN, "#7a5aa8", "#c8423a", SEA][(i + j) % 6]!;
      c.fillRect(120 + i * 22, 38 + j * 29, 19, 24);
      c.fillStyle = "rgba(32,36,44,0.55)";
      c.fillRect(122 + i * 22, 41 + j * 29, 15, 3);
      c.fillRect(122 + i * 22, 47 + j * 29, 11, 1.6);
    }
  g.fillStyle = "#8a8a8a";
  g.fillRect(0, 26, w, h - 26);
}
