/**
 * Park · the houses round the Cage and the Lot: one house front painted into a place's own sheet of pictures, and a palm.
 * A front is drawn 512 wide from its cornice down, so a house shows as much of it as it is tall.
 */
import * as THREE from "three";
import { at, Baker, col, css, Mass, mixed, TAU, word } from "./kit";

/** Four houses a street: walls by day and after dark, and the color each one's shutters and balconies are painted. */
const WALLS = {
  day: ["#e2a878", "#a9c4cf", "#efd2a0", "#d28d76"],
  night: ["#3b2a3f", "#2d2f4f", "#44313a", "#262a45"],
};
const TRIM = ["#2f7d86", "#a8434f", "#3f6fa8", "#4f8a5a"];
const SIGNS = ["ROOMS", "HOTEL", "DANCE", "TAILOR"];

export function paintFront(c: CanvasRenderingContext2D, x0: number, high: number, i: number, day: boolean, rnd: () => number) {
  const wall = col((day ? WALLS.day : WALLS.night)[i % 4]!);
  const trim = col(TRIM[i % 4]!);
  const dark = col("#0f1030");
  const pale = col(day ? "#fff4e0" : "#9a8fc0");
  const tone = (a: THREE.Color, b: THREE.Color, k: number) => css(mixed(a, b, k));
  const rect = (x: number, y: number, w: number, h: number, fill: string) => {
    c.fillStyle = fill;
    c.fillRect(x0 + x, y, w, h);
  };
  const g = c.createLinearGradient(0, 0, 0, high);
  g.addColorStop(0, tone(wall, day ? pale : dark, day ? 0.12 : 0.45));
  g.addColorStop(1, css(wall));
  c.fillStyle = g;
  c.fillRect(x0, 0, 512, high);
  // Worn plaster: a few soft patches.
  c.globalAlpha = 0.12;
  for (let k = 0; k < 14; k++) rect(rnd() * 470, rnd() * high, 14 + rnd() * 40, 5 + rnd() * 16, k % 2 ? "#ffffff" : "#000000");
  c.globalAlpha = 1;
  // The cornice and its teeth.
  rect(0, 0, 512, 18, tone(wall, pale, 0.4));
  for (let x = 6; x < 512; x += 26) rect(x, 18, 12, 9, tone(wall, pale, 0.25));
  rect(0, 27, 512, 6, "rgba(8,6,26,0.35)");
  const cols = i % 2 ? 4 : 5;
  const cw = 512 / cols;
  for (let r = 0; r * 74 + 46 < high; r++) {
    const top = 46 + r * 74;
    // A ledge under each floor's windows, and on one floor in two a balcony right along some of them.
    const balcony = r % 2 === i % 2;
    for (let j = 0; j < cols; j++) {
      const x = j * cw + cw * 0.24;
      const w = cw * 0.52;
      rect(x - 6, top - 9, w + 12, 7, tone(wall, pale, 0.45));
      rect(x - 4, top - 2, w + 8, 52, tone(wall, dark, 0.35));
      const lit = !day && rnd() < 0.3;
      const glass = c.createLinearGradient(0, top, 0, top + 46);
      if (day) {
        glass.addColorStop(0, "#bfe4f4");
        glass.addColorStop(1, "#3f6488");
      } else if (lit) {
        const t = rnd();
        glass.addColorStop(0, t < 0.65 ? "#ffd58a" : "#9fd8ff");
        glass.addColorStop(1, t < 0.65 ? "#e08a3a" : "#3f78c0");
      } else {
        glass.addColorStop(0, "#2a3060");
        glass.addColorStop(1, "#141834");
      }
      c.fillStyle = glass;
      c.fillRect(x0 + x, top, w, 46);
      // A blind, a curtain, or the sky caught across the pane.
      if (rnd() < 0.4) rect(x, top, w, 9 + rnd() * 15, day ? tone(trim, pale, 0.65) : "rgba(20,12,40,0.55)");
      else if (day) {
        c.fillStyle = "rgba(255,255,255,0.35)";
        c.beginPath();
        c.moveTo(x0 + x + w * 0.15, top + 46);
        c.lineTo(x0 + x + w * 0.55, top);
        c.lineTo(x0 + x + w * 0.75, top);
        c.lineTo(x0 + x + w * 0.35, top + 46);
        c.fill();
      }
      rect(x + w / 2 - 1.5, top, 3, 46, tone(wall, pale, 0.3));
      if (!balcony) {
        // Shutters thrown open, a sill, now and then a box of flowers or a cooler on it.
        for (const sx of [x - 17, x + w + 4]) {
          rect(sx, top - 1, 13, 48, tone(trim, dark, day ? 0.1 : 0.45));
          for (let y = 5; y < 44; y += 8) rect(sx + 2, top + y, 9, 2, "rgba(8,6,26,0.3)");
        }
        rect(x - 8, top + 47, w + 16, 6, tone(wall, pale, 0.45));
        rect(x - 6, top + 53, w + 12, 5, "rgba(8,6,26,0.3)");
        const what = rnd();
        if (what < 0.22)
          for (let k = 0; k < 7; k++) {
            c.fillStyle = k % 2 ? (day ? "#3f8a4a" : "#23503a") : day ? "#e0586a" : "#7a3450";
            c.beginPath();
            c.arc(x0 + x + 5 + k * (w / 7), top + 44 - (k % 2) * 3, 6, 0, TAU);
            c.fill();
          }
        else if (what < 0.36) {
          rect(x + w * 0.45, top + 34, w * 0.45, 17, tone(pale, dark, day ? 0.3 : 0.6));
          for (let y = 37; y < 49; y += 4) rect(x + w * 0.49, top + y, w * 0.37, 2, "rgba(8,6,26,0.35)");
        }
      }
    }
    if (balcony) {
      const from = (i + r) % 2 ? cw * 0.1 : cw * 1.1;
      const wide = cw * (cols - 1.2);
      rect(from + 6, top + 50, wide, 16, "rgba(8,6,26,0.3)");
      rect(from, top + 42, wide, 8, tone(wall, pale, 0.5));
      const rail = tone(trim, dark, day ? 0.25 : 0.5);
      rect(from, top + 14, wide, 5, rail);
      for (let x = from; x <= from + wide - 3; x += 14) rect(x, top + 18, 3, 25, rail);
      // Somebody's washing over one rail, a plant by another door.
      const at_ = from + 20 + rnd() * (wide - 90);
      for (let k = 0; k < 3; k++)
        rect(at_ + k * 22, top + 15, 17, 20 + rnd() * 10, tone([col("#f2f0e6"), col("#e0a03a"), col("#3f7fd8")][(k + r + i) % 3]!, dark, day ? 0.05 : 0.55));
      c.fillStyle = day ? "#3f8a4a" : "#23503a";
      for (let k = 0; k < 3; k++) {
        c.beginPath();
        c.arc(x0 + from + wide - 24 + k * 7, top + 36 - (k % 2) * 9, 10, 0, TAU);
        c.fill();
      }
    }
  }
  // A drain pipe down one side; on two houses in four a fire stair zig-zagging down the other.
  rect(i % 2 ? 494 : 12, 30, 7, high, tone(wall, dark, 0.45));
  if (i % 4 < 2) {
    const x = i % 2 ? 40 : 372;
    c.strokeStyle = tone(dark, pale, 0.12);
    for (let y = 98, k = 0; y < high; y += 74, k++) {
      rect(x - 6, y, 100, 5, c.strokeStyle);
      c.lineWidth = 6;
      c.beginPath();
      c.moveTo(x0 + x + (k % 2 ? 84 : 0), y);
      c.lineTo(x0 + x + (k % 2 ? 0 : 84), y + 74);
      c.stroke();
    }
  }
  // A sign standing out from the wall, on two houses in four.
  if (i % 4 > 1) {
    const x = i % 2 ? 24 : 448;
    rect(x, 60, 40, 168, tone(trim, dark, day ? 0.3 : 0.55));
    SIGNS[i % 4]!.split("").forEach((l, k, all) =>
      word(c, l, x0 + x + 20, 74 + (k * 140) / Math.max(1, all.length - 1), 25, day ? "#fff4e0" : "#ffd58a", { lean: 0 }),
    );
  }
}

/** A palm: fat rings up a leaning trunk and a crown of drooping fronds. */
export function palm(m: Mass, bk: Pick<Baker, "lit" | "at">, rnd: () => number, x: number, z: number, tall: number, lean: number) {
  const V = (a: number, b: number, d: number) => new THREE.Vector3(a, b, d);
  const trunk = col("#b98a58");
  for (let i = 0; i < 6; i++) {
    const u = i / 6;
    m.add(
      new THREE.CylinderGeometry(0.62 - u * 0.2, 0.74 - u * 0.2, tall / 6 + 0.1, 7),
      bk.lit(i % 2 ? trunk : mixed(trunk, col("#7a5632"), 0.4)),
      at(x + lean * u * u * 5, tall * (u + 0.5 / 6), z, 0, 0, -lean * u * 0.5),
    );
  }
  const [cx, cy] = [x + lean * 5, tall];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + rnd();
    const len = 9 + rnd() * 3;
    for (let s = 0; s < 3; s++) {
      const [r0, r1] = [(s / 3) * len, ((s + 1) / 3) * len];
      const drop = (r: number) => 1.6 - (r / len) ** 2 * 6;
      const p = (r: number, side: number) => V(cx + Math.cos(a) * r - Math.sin(a) * side, cy + drop(r), z + Math.sin(a) * r + Math.cos(a) * side);
      const wide = (r: number) => 1.5 * Math.sin(Math.min(1, r / len + 0.12) * Math.PI);
      const green = bk.at(col(i % 2 ? "#2f9a3c" : "#49b848"), cx, cy, z, 0, 1, 0);
      m.quad(p(r0, -wide(r0)), p(r0, wide(r0)), p(r1, wide(r1)), p(r1, -wide(r1)), green, green.clone().multiplyScalar(0.8));
    }
  }
}
