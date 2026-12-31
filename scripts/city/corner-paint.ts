/**
 * City · the first street corner — everything painted: shopfronts, windows, signs, posters, the tram, and the sheet of
 * things with holes in them (fronds, chain-link, pennants, gulls). Drawn from code; every name is made up.
 * `c` takes the color, `g` takes white wherever the thing shines after dark.
 */
import { roll, word } from "@/components/park/courts/kit";
import { Atlas, type UV } from "./corner-kit";
import { dripPlate, fourteenDrip, freshCuts, packFront, packSign, shoeWall, stopBoard, tramNose, tramSide } from "./corner-shops";
import { newsStand } from "./city-career";
import { pane } from "./rooms";

type C2 = CanvasRenderingContext2D;
export const INK = "#20242c";
export const [CORAL, CREAM, BRICK, TEAL, SEA, SUN, NAVY, SAND] = ["#e8735a", "#f3e6cc", "#a5533c", "#1f8f95", "#8fd0cc", "#f0b84a", "#27324f", "#d8c39a"];

/** The app's own faces, so a sign reads the same on every machine. */
export async function faces(): Promise<void> {
  const want: [string, string, string][] = [
    ["City Sign", "fonts/barlow-condensed-latin-700.woff2", "700"],
    ["City Hand", "fonts/bangers-latin-400.woff2", "400"],
    ["City Text", "fonts/barlow-latin-600.woff2", "600"],
  ];
  await Promise.all(
    want.map(async ([name, url, weight]) => {
      try {
        document.fonts.add(await new FontFace(name, `url("${url}")`, { weight }).load());
      } catch {
        /* the machine's own face will do */
      }
    }),
  );
}
export const SIGN = (px: number) => `700 ${px}px "City Sign", "Arial Narrow", sans-serif`;
export const HAND = (px: number) => `400 ${px}px "City Hand", Impact, sans-serif`;
export const TEXT = (px: number) => `600 ${px}px "City Text", Arial, sans-serif`;

export const text = (c: C2, s: string, x: number, y: number, font: string, ink: string, align: CanvasTextAlign = "center", max?: number) => {
  c.font = font;
  c.textAlign = align;
  c.textBaseline = "middle";
  c.fillStyle = ink;
  c.fillText(s, x, y, max);
};
export const rr = (c: C2, x: number, y: number, w: number, h: number, r: number) => {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
};
/** Specks and blotches, so no flat color is quite flat. */
export function worn(c: C2, w: number, h: number, seed: number, k = 1) {
  const r = roll(seed);
  for (let i = 0; i < (w * h) / 900; i++) {
    c.fillStyle = r() < 0.5 ? `rgba(0,0,0,${0.03 * k})` : `rgba(255,255,255,${0.035 * k})`;
    const s = 6 + r() * 46;
    c.beginPath();
    c.ellipse(r() * w, r() * h, s, s * (0.3 + r() * 0.5), r() * 3, 0, 7);
    c.fill();
  }
  for (let i = 0; i < (w * h) / 60; i++) {
    c.fillStyle = r() < 0.5 ? `rgba(0,0,0,${0.06 * k})` : `rgba(255,255,255,${0.05 * k})`;
    c.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r());
  }
}
/** A picture painted on a brick wall, not on card: the joints show through it, and it has come away at the foot and in places. */
export function joints(c: C2, w: number, h: number, seed: number, rowH = 7) {
  const r = roll(seed), bw = rowH * 2.9;
  c.fillStyle = "rgba(52,36,28,0.26)";
  for (let y = 0, row = 0; y < h; y += rowH, row++) {
    c.fillRect(0, y, w, 1.1);
    for (let x = row % 2 ? -bw / 2 : 0; x < w; x += bw) c.fillRect(x, y, 1.1, rowH);
  }
  for (let i = 0; i < w / 9; i++) {
    const [x, y] = [r() * w, r() < 0.65 ? h - r() * r() * h * 0.2 : r() * h];
    c.fillStyle = `rgba(150,92,70,${0.55 + r() * 0.35})`;
    c.fillRect(Math.round(x / bw) * bw, Math.floor(y / rowH) * rowH + 1, bw * (r() < 0.7 ? 0.5 : 1) - 1, rowH - 1.5);
  }
}
/** Dirt run down from an edge by years of rain. */
export function streaks(c: C2, x: number, y: number, w: number, len: number, seed: number, a = 0.1) {
  const r = roll(seed);
  for (let i = 0; i < w / 5; i++) {
    const [sx, l] = [x + r() * w, len * (0.3 + r() * 0.7)];
    const g = c.createLinearGradient(0, y, 0, y + l);
    g.addColorStop(0, `rgba(40,30,25,${a * (0.4 + r() * 0.6)})`);
    g.addColorStop(1, "rgba(40,30,25,0)");
    c.fillStyle = g;
    c.fillRect(sx, y, 1.5 + r() * 3, l);
  }
}
export function brick(c: C2, w: number, h: number, seed: number, tone: [number, number, number] = [165, 83, 60], rowH = 7) {
  const r = roll(seed);
  c.fillStyle = "#b8a48c";
  c.fillRect(0, 0, w, h);
  const bw = rowH * 2.9;
  for (let y = 0, row = 0; y < h; y += rowH, row++)
    for (let x = row % 2 ? -bw / 2 : 0; x < w; x += bw) {
      const v = 0.78 + r() * 0.36;
      const warm = r() * 18 - 9;
      c.fillStyle = `rgb(${(tone[0] + warm) * v},${tone[1] * v},${(tone[2] - warm * 0.5) * v})`;
      c.fillRect(x + 0.7, y + 0.7, bw - 1.4, rowH - 1.4);
    }
  worn(c, w, h, seed + 1, 0.8);
}
export function plaster(c: C2, w: number, h: number, seed: number, base: string) {
  c.fillStyle = base;
  c.fillRect(0, 0, w, h);
  worn(c, w, h, seed, 1.1);
  // A hairline crack or two.
  const r = roll(seed + 5);
  c.strokeStyle = "rgba(60,40,35,0.28)";
  c.lineWidth = 0.8;
  for (let k = 0; k < 2; k++) {
    let [x, y] = [r() * w, r() * h * 0.3];
    c.beginPath();
    c.moveTo(x, y);
    for (let i = 0; i < 9; i++) c.lineTo((x += r() * 14 - 7), (y += 4 + r() * 12));
    c.stroke();
  }
}
/** Glass by day: dark, with the sky lying in it. What is behind it is drawn first by the caller. */
export function sheen(c: C2, x: number, y: number, w: number, h: number, a = 0.5) {
  const g = c.createLinearGradient(x, y, x + w * 0.6, y + h);
  g.addColorStop(0, `rgba(190,220,235,${a})`);
  g.addColorStop(0.45, `rgba(120,160,190,${a * 0.35})`);
  g.addColorStop(1, `rgba(20,30,50,${a * 0.5})`);
  c.fillStyle = g;
  c.fillRect(x, y, w, h);
  c.fillStyle = `rgba(255,255,255,${a * 0.28})`;
  c.beginPath();
  c.moveTo(x + w * 0.12, y + h);
  c.lineTo(x + w * 0.42, y);
  c.lineTo(x + w * 0.56, y);
  c.lineTo(x + w * 0.26, y + h);
  c.fill();
}
/** One window of a flat, two panes. `room`: 0 dark, 1 lit warm, 2 somebody in it, 3 a set left on (blue). */
function window2(c: C2, g: C2, x: number, y: number, w: number, h: number, frame: string, room: 0 | 1 | 2 | 3, seed: number) {
  const r = roll(seed);
  let side = -1;
  c.fillStyle = frame;
  c.fillRect(x - 3, y - 3, w + 6, h + 6);
  // The room behind: what is seen of it at night.
  const back = room === 3 ? "#6f8fd0" : ["#caa77a", "#e2b98a", "#d9a56e"][Math.floor(r() * 3)]!;
  c.fillStyle = room ? back : "#2a3340";
  c.fillRect(x, y, w, h);
  pane(x, y, w, h);
  if (room === 1 || room === 2) {
    // A curtain to one side, a lamp shade, a shelf.
    c.fillStyle = "rgba(255,240,215,0.75)";
    side = r() < 0.5 ? 0 : 0.72;
    c.fillRect(x + side * w, y, w * 0.28, h);
    c.fillStyle = "rgba(190,150,110,0.5)";
    for (let k = 1; k < 4; k++) c.fillRect(x + (side + 0.07 * k) * w, y, 1.2, h);
    c.fillStyle = "rgba(90,50,30,0.55)";
    c.fillRect(x + w * 0.3, y + h * 0.62, w * 0.5, h * 0.05);
    c.fillStyle = "rgba(255,225,160,0.9)";
    c.beginPath();
    c.arc(x + w * (0.35 + r() * 0.3), y + h * 0.3, w * 0.07, 0, 7);
    c.fill();
  }
  if (room === 2) {
    // Somebody at the window, arms on the sill.
    c.fillStyle = "#3a2a26";
    c.beginPath();
    c.arc(x + w * 0.5, y + h * 0.42, w * 0.1, 0, 7);
    c.fill();
    c.fillStyle = "#1f8f95";
    rr(c, x + w * 0.3, y + h * 0.55, w * 0.4, h * 0.5, w * 0.08);
    c.fill();
    c.fillStyle = "#a87450";
    c.fillRect(x + w * 0.22, y + h * 0.88, w * 0.56, h * 0.07);
  }
  if (room) {
    g.fillStyle = room === 3 ? "#bbb" : "#fff";
    g.fillRect(x, y, w, h);
    // (After dark the curtain shines less than the room, and whoever is in it stands dark against the lamp.)
    if (side >= 0) {
      g.fillStyle = "#8f8f8f";
      g.fillRect(x + side * w, y, w * 0.28, h);
      if (room === 1 && r() < 0.6) {
        const px = x + w * (side ? 0.3 : 0.62);
        for (const k of [c, g]) {
          k.fillStyle = k === c ? "rgba(60,40,36,0.8)" : "#2c2c2c";
          k.beginPath();
          k.arc(px, y + h * 0.5, w * 0.085, 0, 7);
          k.fill();
          k.fillRect(px - w * 0.13, y + h * 0.58, w * 0.26, h * 0.42);
        }
      }
    }
    if (room === 2) {
      g.fillStyle = "#3a3a3a";
      g.beginPath();
      g.arc(x + w * 0.5, y + h * 0.42, w * 0.1, 0, 7);
      g.fill();
      g.fillRect(x + w * 0.3, y + h * 0.55, w * 0.4, h * 0.45);
    }
  } else sheen(c, x, y, w, h, 0.55);
  if (room && room !== 2) sheen(c, x, y, w, h, 0.16);
  c.fillStyle = frame;
  c.fillRect(x + w / 2 - 1.5, y, 3, h);
  c.fillRect(x, y + h * 0.42, w, 2.5);
  for (const s of [c, g]) {
    s.fillStyle = s === c ? frame : "#000";
    s.fillRect(x + w / 2 - 1.5, y, 3, h);
  }
  // The sill and what runs off it.
  c.fillStyle = frame;
  c.fillRect(x - 6, y + h + 3, w + 12, 5);
  c.fillStyle = "rgba(0,0,0,0.22)";
  c.fillRect(x - 6, y + h + 8, w + 12, 3);
  streaks(c, x - 4, y + h + 9, w + 8, h * 0.5, seed + 3, 0.12);
}
function shutters(c: C2, x: number, y: number, w: number, h: number, color: string) {
  for (const sx of [x - w * 0.34 - 4, x + w + 4]) {
    c.fillStyle = color;
    c.fillRect(sx, y - 2, w * 0.34, h + 4);
    c.fillStyle = "rgba(0,0,0,0.2)";
    for (let k = 0; k < h; k += 5) c.fillRect(sx + 2, y + k, w * 0.34 - 4, 1.6);
  }
}
function flowers(c: C2, x: number, y: number, w: number, seed: number) {
  const r = roll(seed);
  c.fillStyle = "#7a4a34";
  c.fillRect(x, y, w, 8);
  for (let i = 0; i < w / 3; i++) {
    c.fillStyle = ["#3f8a4a", "#58a85a", "#2f6f45"][i % 3]!;
    c.beginPath();
    c.arc(x + r() * w, y - 2 - r() * 7, 3 + r() * 3, 0, 7);
    c.fill();
  }
  for (let i = 0; i < w / 5; i++) {
    c.fillStyle = [CORAL, "#ffd23a", "#ff9ad0", "#ffffff"][Math.floor(r() * 4)]!;
    c.beginPath();
    c.arc(x + r() * w, y - 4 - r() * 8, 1.6 + r() * 1.4, 0, 7);
    c.fill();
  }
}
/** A hanging thing in a shop window: a shirt on a rail. */
export function shirt(c: C2, x: number, y: number, s: number, color: string, num?: string) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(x - s * 0.5, y);
  c.lineTo(x - s * 0.95, y + s * 0.35);
  c.lineTo(x - s * 0.7, y + s * 0.6);
  c.lineTo(x - s * 0.5, y + s * 0.42);
  c.lineTo(x - s * 0.5, y + s * 1.5);
  c.lineTo(x + s * 0.5, y + s * 1.5);
  c.lineTo(x + s * 0.5, y + s * 0.42);
  c.lineTo(x + s * 0.7, y + s * 0.6);
  c.lineTo(x + s * 0.95, y + s * 0.35);
  c.lineTo(x + s * 0.5, y);
  c.quadraticCurveTo(x, y + s * 0.3, x - s * 0.5, y);
  c.fill();
  c.fillStyle = "rgba(0,0,0,0.14)";
  c.fillRect(x - s * 0.5, y + s * 1.25, s, s * 0.25);
  if (num) text(c, num, x, y + s * 0.85, SIGN(s * 0.75), "rgba(255,255,255,0.92)");
}
function poster(c: C2, w: number, h: number, kind: number) {
  const bg = [CORAL, NAVY, CREAM, TEAL, SUN, "#ffffff"][kind % 6]!;
  const ink = [CREAM, SUN, INK, CREAM, INK, CORAL][kind % 6]!;
  c.fillStyle = bg;
  c.fillRect(0, 0, w, h);
  const lines = [
    ["SUMMER", "RUN", "SAT · THE CAGE"],
    ["NIGHT", "MARKET", "PIER 2 · FRI"],
    ["LOST", "CAT", "ANSWERS TO BISCUIT"],
    ["3 ON 3", "OPEN", "WINNER STAYS"],
    ["FISH", "FRY", "SUNDAY NOON"],
    ["BAND", "WANTED", "ASK AT THE STAND"],
  ][kind % 6]!;
  c.save();
  if (kind % 6 === 0 || kind % 6 === 3) {
    // A ball going up.
    c.fillStyle = kind % 6 === 0 ? "#f0b84a" : "#e8735a";
    c.beginPath();
    c.arc(w * 0.5, h * 0.33, w * 0.26, 0, 7);
    c.fill();
    c.strokeStyle = bg;
    c.lineWidth = 2;
    c.beginPath();
    c.arc(w * 0.5, h * 0.33, w * 0.26, 0.4, 2.7);
    c.moveTo(w * 0.24, h * 0.33);
    c.lineTo(w * 0.76, h * 0.33);
    c.stroke();
  } else if (kind % 6 === 2) {
    c.fillStyle = "#d9b25a";
    c.beginPath();
    c.ellipse(w * 0.5, h * 0.36, w * 0.22, w * 0.18, 0, 0, 7);
    c.moveTo(w * 0.3, h * 0.28);
    c.lineTo(w * 0.34, h * 0.14);
    c.lineTo(w * 0.44, h * 0.25);
    c.moveTo(w * 0.7, h * 0.28);
    c.lineTo(w * 0.66, h * 0.14);
    c.lineTo(w * 0.56, h * 0.25);
    c.fill();
  } else {
    c.strokeStyle = ink;
    c.lineWidth = 3;
    for (let k = 0; k < 4; k++) {
      c.beginPath();
      c.arc(w * 0.5, h * 0.42, w * (0.1 + k * 0.08), Math.PI, 0);
      c.stroke();
    }
  }
  c.restore();
  text(c, lines[0]!, w / 2, h * 0.62, HAND(h * 0.17), ink, "center", w * 0.9);
  text(c, lines[1]!, w / 2, h * 0.77, HAND(h * 0.17), ink, "center", w * 0.9);
  text(c, lines[2]!, w / 2, h * 0.92, TEXT(h * 0.055), ink, "center", w * 0.9);
  // Tape, a torn corner, sun.
  c.fillStyle = "rgba(255,255,255,0.5)";
  c.fillRect(w * 0.4, 0, w * 0.2, h * 0.04);
  worn(c, w, h, 40 + kind, 1.3);
}

export interface Looks {
  white: UV;
  railFront: UV;
  brickBay: UV[];
  brickPlain: UV;
  barber: UV;
  door: UV;
  coralBay: UV[];
  coralPlain: UV;
  cafe: UV;
  creamBay: UV[];
  dripSign: UV;
  bayWall: UV;
  stop: UV;
  news: UV;
  packTall: UV;
  standSign: UV;
  standMenu: UV;
  standBody: UV;
  awnCoral: UV;
  awnTeal: UV;
  awnRed: UV;
  posters: UV[];
  street: UV[];
  banner: UV;
  tonight: UV;
  mural: UV;
  tower: UV;
  farBlock: UV[];
  tram: UV;
  tramFront: UV;
  board: UV;
  planks: UV;
}

/** The sheet of walls and signs. */
export function walls(a: Atlas): Looks {
  const white = a.slot(16, 16, (c) => {
    c.fillStyle = "#fff";
    c.fillRect(0, 0, 16, 16);
  });

  // THE RAIL: the clothes store. 40 feet of brick with two big windows, a door between, the sign over them.
  const railFront = a.slot(1040, 338, shoeWall);

  // Flats over the shop: brick bays, 12 feet by 10.5.
  const brickBay = [0, 1, 2].map((k) =>
    a.slot(288, 252, (c, g, w, h) => {
      brick(c, w, h, 11 + k, [158, 78, 58], 7);
      // A band of stone at the floor line.
      c.fillStyle = "#d9cdb8";
      c.fillRect(0, h - 12, w, 12);
      c.fillStyle = "rgba(0,0,0,0.2)";
      c.fillRect(0, h - 14, w, 2);
      window2(c, g, 84, 52, 120, 140, "#efe6d6", ([1, 0, 3] as const)[k]!, 20 + k);
      if (k === 0) flowers(c, 80, 196, 128, 5);
      // A stone head over the window.
      c.fillStyle = "#d9cdb8";
      c.fillRect(74, 34, 140, 12);
    }),
  );
  const brickPlain = a.slot(288, 240, (c, _g, w, h) => {
    brick(c, w, h, 17, [150, 74, 56], 7);
    streaks(c, 0, 0, w, 60, 4, 0.14);
  });

  // The barber: the coral building's street corner.
  const barber = a.slot(480, 260, freshCuts);
  const door = a.slot(480, 260, fourteenDrip);
  // Coral flats above: 12 by 10 feet. One with somebody in it, one with green shutters, one with a small balcony door.
  const coralBay = [0, 1, 2].map((k) =>
    a.slot(240, 200, (c, g, w, h) => {
      plaster(c, w, h, 51 + k, "#e58a6e");
      c.fillStyle = "#f6efe2";
      c.fillRect(0, h - 8, w, 8);
      if (k === 2) {
        window2(c, g, 78, 40, 84, 150, "#f6efe2", 1, 70);
        // The rail of a small balcony.
        c.strokeStyle = "#2b2f36";
        c.lineWidth = 3;
        c.strokeRect(56, 132, 128, 58);
        c.lineWidth = 1.5;
        for (let x = 64; x < 184; x += 9) {
          c.beginPath();
          c.moveTo(x, 132);
          c.lineTo(x, 190);
          c.stroke();
        }
        flowers(c, 60, 130, 50, 8);
      } else {
        window2(c, g, 76, 44, 88, 104, "#f6efe2", ([2, 0] as const)[k]!, 60 + k);
        shutters(c, 76, 44, 88, 104, "#2f7f6a");
        if (k === 1) flowers(c, 72, 152, 96, 14);
      }
    }),
  );
  const coralPlain = a.slot(240, 200, (c, _g, w, h) => {
    plaster(c, w, h, 59, "#e58a6e");
    streaks(c, 0, 0, w, 70, 20, 0.12);
  });

  // Across the side street: a cream block with a cafe under it. Further off, so coarser.
  const cafe = a.slot(420, 180, packFront);
  const creamBay = [0, 1].map((k) =>
    a.slot(168, 140, (c, g, w, h) => {
      plaster(c, w, h, 75 + k, "#eacca3");
      // Sandstone in courses, no two blocks quite one colour.
      const r = roll(175 + k);
      for (let y = 0, row = 0; y < h; y += 17.5, row++)
        for (let x = row % 2 ? -21 : 0; x < w; x += 42) {
          c.fillStyle = r() < 0.5 ? `rgba(150,92,52,${r() * 0.2})` : `rgba(255,236,200,${r() * 0.28})`;
          c.fillRect(x, y, 42, 17.5);
          c.fillStyle = "rgba(126,82,50,0.42)";
          c.fillRect(x, y, 1.2, 17.5);
          c.fillRect(x, y, 42, 1.2);
        }
      window2(c, g, 52, 30, 64, 78, "#fbf6ea", k ? 0 : 1, 80 + k);
      shutters(c, 52, 30, 64, 78, "#3f7fa8");
      c.fillStyle = "#d8c39a";
      c.fillRect(0, h - 6, w, 6);
    }),
  );
  const bayWall = a.slot(560, 180, (c, _g, w, h) => {
    plaster(c, w, h, 61, "#e58a6e");
    // Lettered by hand, faded by forty summers: a shadow of navy under cream, a wave under it.
    for (const [dx, ink] of [[4, "rgba(39,50,79,0.55)"], [0, "rgba(246,239,226,0.86)"]] as const) text(c, "BANNER BAY", w / 2 + dx, 78 + dx, HAND(104), ink, "center", w - 60);
    c.strokeStyle = "rgba(31,143,149,0.75)";
    c.lineWidth = 6;
    c.beginPath();
    for (let x = 60; x <= w - 60; x += 6) c.lineTo(x, 136 + Math.sin(x / 22) * 6);
    c.stroke();
    text(c, "WHERE THE STREET MEETS THE WATER", w / 2, 160, SIGN(17), "rgba(246,239,226,0.8)");
    worn(c, w, h, 63, 2.2);
    streaks(c, 0, 0, w, 80, 65, 0.2);
  });
  const dripSign = a.slot(256, 72, dripPlate);
  const stop = a.slot(128, 160, stopBoard);
  const news = a.slot(256, 160, newsStand);

  // The food stand.
  const standSign = a.slot(480, 104, (c, g, w, h) => {
    c.fillStyle = "#c8423a";
    c.fillRect(0, 0, w, h);
    c.fillStyle = SUN;
    c.fillRect(0, 0, w, 6);
    c.fillRect(0, h - 6, w, 6);
    text(c, "LOU'S", w * 0.36, h * 0.52, HAND(84), CREAM);
    text(c, "FISH TACOS", w * 0.8, h * 0.34, SIGN(26), SUN);
    text(c, "GRILLED CORN", w * 0.8, h * 0.66, SIGN(26), CREAM);
    g.fillStyle = "#fff";
    g.fillRect(0, 0, w, h);
  });
  const standMenu = a.slot(168, 224, (c, g, w, h) => {
    c.fillStyle = "#1c2a26";
    c.fillRect(0, 0, w, h);
    c.strokeStyle = "#8a6a44";
    c.lineWidth = 8;
    c.strokeRect(0, 0, w, h);
    text(c, "TODAY", w / 2, 26, HAND(26), SUN);
    const rows: [string, string][] = [
      ["FISH TACO", "3"],
      ["TWO ORDERS", "5"],
      ["GRILLED CORN", "2"],
      ["RICE BOWL", "4"],
      ["LIME SODA", "1"],
      ["ICE POP", "1"],
    ];
    rows.forEach(([n, p], i) => {
      text(c, n, 16, 62 + i * 25, TEXT(14), "#f4f4f0", "left");
      text(c, p, w - 16, 62 + i * 25, TEXT(14), SUN, "right");
    });
    text(c, "FRESH TODAY", w / 2, h - 18, TEXT(11), "#8fd0cc");
    g.fillStyle = "#555";
    g.fillRect(0, 0, w, h);
  });
  const standBody = a.slot(320, 112, (c, _g, w, h) => {
    // Small tiles, cream and teal, a chipped one here and there.
    const r = roll(97);
    for (let y = 0; y < h; y += 16)
      for (let x = 0; x < w; x += 16) {
        c.fillStyle = (x / 16 + y / 16) % 2 ? "#f3e6cc" : "#2c9aa0";
        if (r() < 0.04) c.fillStyle = "#b9ad98";
        c.fillRect(x + 0.6, y + 0.6, 14.8, 14.8);
      }
    worn(c, w, h, 98, 0.8);
    c.fillStyle = "rgba(0,0,0,0.25)";
    c.fillRect(0, h - 10, w, 10);
  });
  const stripes = (one: string, two: string) =>
    a.slot(128, 64, (c, _g, w, h) => {
      for (let x = 0; x < w; x += 16) {
        c.fillStyle = (x / 16) % 2 ? one : two;
        c.fillRect(x, 0, 16, h);
      }
      const sh = c.createLinearGradient(0, 0, 0, h);
      sh.addColorStop(0, "rgba(255,255,255,0.12)");
      sh.addColorStop(1, "rgba(0,0,0,0.16)");
      c.fillStyle = sh;
      c.fillRect(0, 0, w, h);
    });
  const [awnCoral, awnTeal, awnRed] = [stripes(CORAL, CREAM), stripes(TEAL, CREAM), stripes("#c8423a", "#f6efe2")];

  const posters = [0, 1, 2, 3, 4, 5].map((k) => a.slot(112, 160, (c, _g, w, h) => poster(c, w, h, k)));
  const street = ["CORAL ST", "GULL LANE"].map((name) =>
    a.slot(240, 56, (c, _g, w, h) => {
      c.fillStyle = "#1f6f5a";
      rr(c, 0, 0, w, h, 8);
      c.fill();
      c.strokeStyle = "#f4f4f0";
      c.lineWidth = 3;
      rr(c, 4, 4, w - 8, h - 8, 6);
      c.stroke();
      text(c, name, w / 2, h / 2 + 1, SIGN(34), "#f4f4f0");
    }),
  );
  // The board that says there is a game tonight (it is lit after dark).
  const tonight = a.slot(160, 224, (c, g, w, h) => {
    c.fillStyle = NAVY;
    c.fillRect(0, 0, w, h);
    c.fillStyle = SUN;
    c.fillRect(0, 0, w, 8);
    c.fillRect(0, h - 8, w, 8);
    text(c, "GAME NIGHT", w / 2, 34, SIGN(26), CREAM);
    text(c, "TONIGHT", w / 2, 74, HAND(40), SUN);
    text(c, "7", w / 2, 130, HAND(78), CORAL);
    text(c, "AT THE COURT", w / 2, 180, SIGN(22), CREAM);
    text(c, "WINNER STAYS", w / 2, 204, TEXT(12), SEA);
    g.fillStyle = "#fff";
    g.fillRect(0, 0, w, h);
  });
  const banner = a.slot(448, 72, (c, _g, w, h) => {
    c.fillStyle = "#f08a2c";
    c.fillRect(0, 0, w, h);
    c.fillStyle = INK;
    c.fillRect(0, 0, w, 5);
    c.fillRect(0, h - 5, w, 5);
    word(c, "NEXT UP · WINNER STAYS", w / 2, h * 0.42, h * 0.5, "#fff7e8", { max: w * 0.92, out: INK, outW: 0.22 });
  });
  // The wall behind the court: a painted sun going down into the bay, and a number.
  const mural = a.slot(560, 280, (c, _g, w, h) => {
    brick(c, w, h, 101, [150, 76, 58], 6);
    c.globalAlpha = 0.9;
    const bands = ["#27324f", "#3f6f9a", TEAL, SEA, SUN, CORAL];
    bands.forEach((k, i) => {
      c.fillStyle = k;
      c.beginPath();
      c.arc(w * 0.36, h * 0.98, h * (0.92 - i * 0.13), Math.PI, 0);
      c.fill();
    });
    c.fillStyle = CREAM;
    c.beginPath();
    c.arc(w * 0.36, h * 0.98, h * 0.2, Math.PI, 0);
    c.fill();
    // (Six flat arcs alone read as a wall not yet painted: each gets an ink edge, the sun its rays, the bay its water and gulls.)
    c.strokeStyle = INK;
    c.lineWidth = h * 0.012;
    for (let i = 0; i <= bands.length; i++) {
      c.beginPath();
      c.arc(w * 0.36, h * 0.98, i < bands.length ? h * (0.92 - i * 0.13) : h * 0.2, Math.PI, 0);
      c.stroke();
    }
    c.strokeStyle = SUN;
    c.lineWidth = h * 0.028;
    for (let i = 1; i < 12; i++) {
      const [x, y] = [Math.cos(Math.PI + (i * Math.PI) / 12), Math.sin(Math.PI + (i * Math.PI) / 12)];
      c.beginPath();
      c.moveTo(w * 0.36 + x * h * 0.23, h * 0.98 + y * h * 0.23);
      c.lineTo(w * 0.36 + x * h * (i % 2 ? 0.37 : 0.31), h * 0.98 + y * h * (i % 2 ? 0.37 : 0.31));
      c.stroke();
    }
    c.strokeStyle = CREAM;
    c.lineWidth = h * 0.018;
    for (const [row, from, to] of [[0.9, 0.02, 0.7], [0.95, 0.1, 0.66]] as const) {
      c.beginPath();
      c.moveTo(w * from, h * row);
      for (let x = from; x < to; x += 0.06) c.quadraticCurveTo(w * (x + 0.015), h * (row - 0.028), w * (x + 0.03), h * row), c.quadraticCurveTo(w * (x + 0.045), h * (row + 0.028), w * (x + 0.06), h * row);
      c.stroke();
    }
    c.strokeStyle = INK;
    for (const [x, y, r] of [[0.08, 0.2, 0.06], [0.16, 0.11, 0.045], [0.63, 0.16, 0.055]] as const) {
      c.beginPath();
      c.moveTo(w * x - h * r, h * y);
      c.quadraticCurveTo(w * x - h * r * 0.4, h * (y - r), w * x, h * y);
      c.quadraticCurveTo(w * x + h * r * 0.4, h * (y - r), w * x + h * r, h * y);
      c.stroke();
    }
    c.globalAlpha = 1;
    word(c, "BAY", w * 0.8, h * 0.28, h * 0.3, CREAM, { out: INK, outW: 0.18 });
    word(c, "BALL", w * 0.8, h * 0.62, h * 0.3, SUN, { out: INK, outW: 0.18 });
    joints(c, w, h, 107, 6);
    worn(c, w, h, 103, 1.4);
    streaks(c, 0, 0, w, 90, 105, 0.16);
  });
  // The tower downtown (it was a plain blue grid): pale piers running up, tall windows between them in groups, a ledge every
  // few floors and the low sun down one side. Pale, so that each tower takes a color of its own (corner-far.ts).
  const tower = a.slot(96, 512, (c, g, w, h) => {
    const skin = c.createLinearGradient(0, 0, 0, h);
    skin.addColorStop(0, "#e4d8cc");
    skin.addColorStop(1, "#c9b8ad");
    c.fillStyle = skin;
    c.fillRect(0, 0, w, h);
    const r = roll(111);
    for (let y = 10; y < h; y += 12) {
      // (A floor of plant now and then: no windows.)
      if (y % 96 > 82) continue;
      for (let x = 5; x < w - 6; x += 16) {
        c.fillStyle = r() < 0.16 ? "#a9cfe0" : "#4d6784";
        c.fillRect(x, y, 4.5, 9);
        c.fillRect(x + 6, y, 4.5, 9);
        if (r() < 0.3) {
          g.fillStyle = r() < 0.2 ? "#9ab" : "#fff";
          g.fillRect(x, y, 10.5, 9);
        }
      }
    }
    // The piers, their lit edge and their shadow.
    for (let x = 0; x <= w; x += 16) {
      c.fillStyle = "#f3eadc";
      c.fillRect(x - 1.5, 0, 3, h);
      c.fillStyle = "rgba(40,48,70,0.45)";
      c.fillRect(x + 1.5, 0, 1.6, h);
    }
    for (let y = 88; y < h; y += 96) {
      c.fillStyle = "#f7efe2";
      c.fillRect(0, y, w, 4);
      c.fillStyle = "rgba(40,40,60,0.5)";
      c.fillRect(0, y + 4, w, 3);
    }
    c.fillStyle = "rgba(255,214,150,0.3)";
    c.fillRect(w * 0.66, 0, w * 0.34, h);
  });
  // (Beside the tower on the sheet, being as tall.)
  const packTall = a.slot(176, 432, packSign);
  const farBlock = [0, 1].map((k) =>
    a.slot(96, 96, (c, g, w, h) => {
      c.fillStyle = k ? "#c9b49a" : "#b88f7a";
      c.fillRect(0, 0, w, h);
      const r = roll(120 + k);
      for (let y = 8; y < h - 6; y += 14)
        for (let x = 6; x < w - 6; x += 12) {
          c.fillStyle = "#3a4656";
          c.fillRect(x, y, 7, 9);
          if (r() < 0.4) {
            g.fillStyle = "#fff";
            g.fillRect(x, y, 7, 9);
          }
        }
    }),
  );
  // The tram that runs the ring: cream over teal, a row of windows with people in them.
  const tram = a.slot(576, 152, tramSide);
  const tramFront = a.slot(136, 152, tramNose);
  const board = a.slot(192, 112, (c, _g, w, h) => {
    c.fillStyle = "#f4f4f0";
    c.fillRect(0, 0, w, h);
    c.strokeStyle = "#c8423a";
    c.lineWidth = 6;
    c.strokeRect(3, 3, w - 6, h - 6);
    c.strokeRect(w * 0.34, h * 0.42, w * 0.32, h * 0.4);
    worn(c, w, h, 140, 1.2);
  });
  const planks = a.slot(128, 128, (c, _g, w, h) => {
    const r = roll(150);
    for (let y = 0; y < h; y += 16) {
      c.fillStyle = `rgb(${150 + r() * 30},${112 + r() * 22},${78 + r() * 18})`;
      c.fillRect(0, y, w, 15);
    }
    worn(c, w, h, 151, 1.2);
  });
  return { white, railFront, brickBay, brickPlain, barber, door, coralBay, coralPlain, cafe, creamBay, dripSign, bayWall, stop, news, packTall, standSign, standMenu, standBody, awnCoral, awnTeal, awnRed, posters, street, banner, tonight, mural, tower, farBlock, tram, tramFront, board, planks };
}

export interface Cuts {
  frond: UV;
  link: UV;
  pennant: UV;
  flag: UV;
  gull: UV[];
  bush: UV;
  sail: UV;
  net: UV;
  cloud: UV;
  cloth: UV;
}
/** The sheet of things with holes in them. */
export function cuts(a: Atlas): Cuts {
  const frond = a.slot(384, 144, (c, _g, w, h) => {
    // A palm leaf: a spine with a row of thin blades either side, shorter toward the tip, gaps between; dark at the
    // spine and yellow-green toward the thin ends, where the light comes through.
    c.lineCap = "round";
    for (let i = 0; i < 40; i++) {
      const u = i / 39;
      const x = 8 + u * (w - 20);
      const len = h * 0.49 * Math.sin(Math.PI * Math.min(0.93, u * 1.15 + 0.12)) * (1 - u * 0.35) * (0.86 + 0.14 * ((i * 7) % 5) / 4);
      for (const s of [-1, 1]) {
        const lit = c.createLinearGradient(x, h / 2, x + 26, h / 2 + s * len);
        lit.addColorStop(0, ["#2c5f30", "#35702f", "#275628", "#3c7a32"][(i + (s > 0 ? 1 : 0)) % 4]!);
        lit.addColorStop(0.6, ["#4f9440", "#5ea644", "#438539", "#6cae46"][(i + (s > 0 ? 1 : 0)) % 4]!);
        lit.addColorStop(1, (i + s) % 7 === 0 ? "#c9a84a" : "#b6d85a");
        c.fillStyle = lit;
        c.beginPath();
        c.moveTo(x - 4.5, h / 2);
        c.quadraticCurveTo(x + 7, h / 2 + s * len * 0.55, x + 24 + u * 10, h / 2 + s * len);
        c.quadraticCurveTo(x + 12, h / 2 + s * len * 0.5, x + 5.5, h / 2);
        c.fill();
      }
    }
    c.strokeStyle = "#6f8a3a";
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(0, h / 2);
    c.lineTo(w - 8, h / 2);
    c.stroke();
  });
  const link = a.slot(128, 128, (c, _g, w, h) => {
    // Chain-link: wire both ways on the slant, seen against the light.
    c.strokeStyle = "rgba(190,196,204,0.95)";
    c.lineWidth = 2.2;
    const step = 16;
    for (let k = -h; k < w + h; k += step) {
      c.beginPath();
      c.moveTo(k, 0);
      c.lineTo(k + h, h);
      c.moveTo(k + h, 0);
      c.lineTo(k, h);
      c.stroke();
    }
  });
  const pennant = a.slot(64, 80, (c, _g, w, h) => {
    c.fillStyle = "#fff";
    c.beginPath();
    c.moveTo(2, 2);
    c.lineTo(w - 2, 2);
    c.lineTo(w / 2, h - 2);
    c.fill();
    c.fillStyle = "rgba(0,0,0,0.14)";
    c.beginPath();
    c.moveTo(w / 2, 2);
    c.lineTo(w - 2, 2);
    c.lineTo(w / 2, h - 2);
    c.fill();
  });
  const flag = a.slot(192, 112, (c, _g, w, h) => {
    // The town's flag: a sun over water.
    c.fillStyle = TEAL;
    c.fillRect(0, 0, w, h);
    c.fillStyle = CREAM;
    c.fillRect(0, h * 0.62, w, h * 0.1);
    c.fillStyle = CORAL;
    c.fillRect(0, h * 0.72, w, h * 0.28);
    c.fillStyle = SUN;
    c.beginPath();
    c.arc(w * 0.5, h * 0.62, h * 0.3, Math.PI, 0);
    c.fill();
  });
  const gull = [0, 1].map((k) =>
    a.slot(96, 48, (c, _g, w, h) => {
      c.strokeStyle = "#f4f4f0";
      c.lineWidth = 6;
      c.lineCap = "round";
      c.beginPath();
      c.moveTo(4, h * (k ? 0.3 : 0.7));
      c.quadraticCurveTo(w * 0.3, h * (k ? 0.1 : 0.2), w * 0.5, h * 0.55);
      c.quadraticCurveTo(w * 0.7, h * (k ? 0.1 : 0.2), w - 4, h * (k ? 0.3 : 0.7));
      c.stroke();
      c.fillStyle = "#3a3f48";
      c.beginPath();
      c.arc(4, h * (k ? 0.3 : 0.7), 3, 0, 7);
      c.arc(w - 4, h * (k ? 0.3 : 0.7), 3, 0, 7);
      c.fill();
    }),
  );
  const bush = a.slot(160, 112, (c, _g, w, h) => {
    const r = roll(170);
    for (let i = 0; i < 90; i++) {
      c.fillStyle = ["#3f8a4a", "#58a85a", "#2f6f45", "#6fb85f"][i % 4]!;
      c.beginPath();
      c.arc(14 + r() * (w - 28), h - 10 - r() * (h - 26) * Math.sin(Math.PI * r()), 8 + r() * 9, 0, 7);
      c.fill();
    }
    for (let i = 0; i < 26; i++) {
      c.fillStyle = [CORAL, "#ff9ad0", "#ffffff"][i % 3]!;
      c.beginPath();
      c.arc(14 + r() * (w - 28), h - 14 - r() * (h - 40), 3, 0, 7);
      c.fill();
    }
  });
  const sail = a.slot(64, 96, (c, _g, w, h) => {
    c.fillStyle = "#fbf6ea";
    c.beginPath();
    c.moveTo(w * 0.5, 2);
    c.lineTo(w * 0.5, h * 0.8);
    c.lineTo(w * 0.08, h * 0.8);
    c.fill();
    c.fillStyle = CORAL;
    c.beginPath();
    c.moveTo(w * 0.56, h * 0.14);
    c.lineTo(w * 0.56, h * 0.8);
    c.lineTo(w * 0.94, h * 0.8);
    c.fill();
    c.fillStyle = "#27324f";
    c.beginPath();
    c.moveTo(w * 0.02, h * 0.84);
    c.lineTo(w * 0.98, h * 0.84);
    c.lineTo(w * 0.84, h - 2);
    c.lineTo(w * 0.16, h - 2);
    c.fill();
  });
  const net = a.slot(64, 64, (c, _g, w, h) => {
    c.strokeStyle = "rgba(244,244,240,0.95)";
    c.lineWidth = 2.4;
    for (let k = -1; k < 6; k++) {
      c.beginPath();
      c.moveTo(k * 14, 0);
      c.lineTo(k * 14 + 22, h);
      c.moveTo(k * 14 + 22, 0);
      c.lineTo(k * 14, h);
      c.stroke();
    }
  });
  // A cloud: heaps of soft white, flat and a little warm underneath.
  const cloud = a.slot(384, 120, (c, _g, w, h) => {
    const r = roll(77);
    const puff = (x: number, y: number, rad: number, a2: number) => {
      const gr = c.createRadialGradient(x, y, rad * 0.15, x, y, rad);
      gr.addColorStop(0, `rgba(255,255,255,${a2})`);
      gr.addColorStop(0.6, `rgba(255,252,246,${a2 * 0.75})`);
      gr.addColorStop(1, "rgba(255,250,240,0)");
      c.fillStyle = gr;
      c.beginPath();
      c.arc(x, y, rad, 0, 7);
      c.fill();
    };
    for (let i = 0; i < 46; i++) {
      const u = r();
      const top = Math.sin(Math.PI * u) ** 0.7;
      puff(26 + u * (w - 52), h * 0.72 - r() * top * h * 0.5, 14 + r() * 20 * (0.4 + top), 0.5);
    }
    // (Its flat foot, in the shade of itself.)
    const sh = c.createLinearGradient(0, h * 0.55, 0, h * 0.92);
    sh.addColorStop(0, "rgba(150,130,150,0)");
    sh.addColorStop(1, "rgba(150,130,150,0.55)");
    c.globalCompositeOperation = "source-atop";
    c.fillStyle = sh;
    c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = "destination-out";
    const cutLow = c.createLinearGradient(0, h * 0.78, 0, h);
    cutLow.addColorStop(0, "rgba(0,0,0,0)");
    cutLow.addColorStop(1, "rgba(0,0,0,1)");
    c.fillStyle = cutLow;
    c.fillRect(0, h * 0.78, w, h * 0.22);
    c.globalCompositeOperation = "source-over";
  });
  // A piece of cloth on a line: white, to be dyed where it hangs; a fold or two, a hem.
  const cloth = a.slot(48, 64, (c, _g, w, h) => {
    c.fillStyle = "#ffffff";
    rr(c, 1, 1, w - 2, h - 2, 4);
    c.fill();
    c.fillStyle = "rgba(0,0,0,0.1)";
    for (const x of [w * 0.3, w * 0.62]) c.fillRect(x, 2, 3, h - 4);
    c.fillStyle = "rgba(0,0,0,0.14)";
    c.fillRect(1, h - 7, w - 2, 3);
  });
  return { frond, link, pennant, flag, gull, bush, sail, net, cloud, cloth };
}
