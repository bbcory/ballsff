/**
 * City · the first street corner — everything painted: shopfronts, windows, signs, posters, the tram, and the sheet of
 * things with holes in them (fronds, chain-link, pennants, gulls). Drawn from code; every name is made up.
 * `c` takes the color, `g` takes white wherever the thing shines after dark.
 */
import { roll, word } from "@/components/park/courts/kit";
import { Atlas, type UV } from "./corner-kit";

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
const SIGN = (px: number) => `700 ${px}px "City Sign", "Arial Narrow", sans-serif`;
const HAND = (px: number) => `400 ${px}px "City Hand", Impact, sans-serif`;
const TEXT = (px: number) => `600 ${px}px "City Text", Arial, sans-serif`;

const text = (c: C2, s: string, x: number, y: number, font: string, ink: string, align: CanvasTextAlign = "center", max?: number) => {
  c.font = font;
  c.textAlign = align;
  c.textBaseline = "middle";
  c.fillStyle = ink;
  c.fillText(s, x, y, max);
};
const rr = (c: C2, x: number, y: number, w: number, h: number, r: number) => {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
};
/** Specks and blotches, so no flat color is quite flat. */
function worn(c: C2, w: number, h: number, seed: number, k = 1) {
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
/** Dirt run down from an edge by years of rain. */
function streaks(c: C2, x: number, y: number, w: number, len: number, seed: number, a = 0.1) {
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
function brick(c: C2, w: number, h: number, seed: number, tone: [number, number, number] = [165, 83, 60], rowH = 7) {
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
function plaster(c: C2, w: number, h: number, seed: number, base: string) {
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
function sheen(c: C2, x: number, y: number, w: number, h: number, a = 0.5) {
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
  c.fillStyle = frame;
  c.fillRect(x - 3, y - 3, w + 6, h + 6);
  // The room behind: what is seen of it at night.
  const back = room === 3 ? "#6f8fd0" : ["#caa77a", "#e2b98a", "#d9a56e"][Math.floor(r() * 3)]!;
  c.fillStyle = room ? back : "#2a3340";
  c.fillRect(x, y, w, h);
  if (room === 1 || room === 2) {
    // A curtain to one side, a lamp shade, a shelf.
    c.fillStyle = "rgba(255,240,215,0.75)";
    c.fillRect(x + (r() < 0.5 ? 0 : w * 0.72), y, w * 0.28, h);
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
function shirt(c: C2, x: number, y: number, s: number, color: string, num?: string) {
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
  shed: UV;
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
  const railFront = a.slot(1040, 338, (c, g, w, h) => {
    brick(c, w, h, 3, [150, 72, 54], 8);
    // The sign band.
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
    const win = (x: number, ww: number, k: number) => {
      const [y, hh] = [112, 196];
      c.fillStyle = "#11151d";
      c.fillRect(x - 6, y - 6, ww + 12, hh + 12);
      // Inside: a warm room, a rail of shirts, a shelf of shoes.
      const back = c.createLinearGradient(0, y, 0, y + hh);
      back.addColorStop(0, "#f2d6a4");
      back.addColorStop(1, "#b98556");
      c.fillStyle = back;
      c.fillRect(x, y, ww, hh);
      c.fillStyle = "#5a4030";
      const cols = [CORAL, TEAL, CREAM, NAVY, SUN, "#ffffff", BRICK, SEA];
      // (A wall of shoes: two more shelves of them above.)
      for (const row of [0, 1]) {
        c.fillStyle = "#6d4a35";
        c.fillRect(x, y + 44 + row * 42, ww, 5);
        for (let i = 0; i < 8; i++) {
          c.fillStyle = cols[(i * 5 + k + row * 3) % cols.length]!;
          rr(c, x + 12 + i * ((ww - 30) / 8), y + 27 + row * 42, 34, 17, 6);
          c.fill();
          c.fillStyle = "#fff";
          c.fillRect(x + 12 + i * ((ww - 30) / 8), y + 40 + row * 42, 34, 4);
        }
      }
      c.fillStyle = "#6d4a35";
      c.fillRect(x, y + 128, ww, 6);
      for (let i = 0; i < 8; i++) {
        c.fillStyle = cols[(i * 3 + k) % cols.length]!;
        rr(c, x + 12 + i * ((ww - 30) / 8), y + 110, 34, 17, 6);
        c.fill();
        c.fillStyle = "#fff";
        c.fillRect(x + 12 + i * ((ww - 30) / 8), y + 124, 34, 4);
      }
      g.fillStyle = "#fff";
      g.fillRect(x, y, ww, hh);
      sheen(c, x, y, ww, hh, 0.2);
      text(c, k ? "NEW IN" : "OPEN LATE", x + ww / 2, y + hh - 14, TEXT(13), "rgba(255,255,255,0.85)");
    };
    win(40, 380, 0);
    win(620, 380, 1);
    // The door, half glass.
    c.fillStyle = "#1f8f95";
    c.fillRect(452, 106, 136, 232);
    c.fillStyle = "#f2d6a4";
    c.fillRect(468, 122, 104, 130);
    g.fillStyle = "#ddd";
    g.fillRect(468, 122, 104, 130);
    sheen(c, 468, 122, 104, 130, 0.3);
    c.fillStyle = SUN;
    c.fillRect(556, 232, 8, 30);
    text(c, "PUSH", 520, 270, TEXT(12), CREAM);
    // The step, and where the wall meets the pavement.
    c.fillStyle = "#8a8782";
    c.fillRect(0, h - 14, w, 14);
    streaks(c, 0, 92, w, 26, 9, 0.2);
    c.fillStyle = "rgba(0,0,0,0.25)";
    c.fillRect(0, h - 18, w, 4);
  });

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
  const barber = a.slot(480, 260, (c, g, w, h) => {
    plaster(c, w, h, 31, "#e58a6e");
    c.fillStyle = "#f6efe2";
    c.fillRect(0, 16, w, 50);
    text(c, "FRESH CUTS", w * 0.44, 42, SIGN(42), "#c8423a");
    text(c, "BARBER", w * 0.83, 42, SIGN(26), NAVY);
    g.fillStyle = "#fff";
    g.fillRect(0, 16, w, 50);
    // One wide window with two chairs seen from behind, and mirrors.
    const [x, y, ww, hh] = [28, 84, 290, 140];
    c.fillStyle = "#f6efe2";
    c.fillRect(x - 5, y - 5, ww + 10, hh + 10);
    c.fillStyle = "#dfe9ea";
    c.fillRect(x, y, ww, hh);
    for (let i = 0; i < 3; i++) {
      c.fillStyle = "#9fc0c8";
      rr(c, x + 20 + i * 92, y + 12, 62, 70, 8);
      c.fill();
      c.fillStyle = "#b23a48";
      rr(c, x + 30 + i * 92, y + 78, 44, 48, 8);
      c.fill();
      c.fillStyle = "#c9cdd2";
      c.fillRect(x + 48 + i * 92, y + 124, 8, 16);
    }
    g.fillStyle = "#fff";
    g.fillRect(x, y, ww, hh);
    sheen(c, x, y, ww, hh, 0.22);
    text(c, "WALK IN · FADES · LINE UPS", x + ww / 2, y + hh - 12, TEXT(11), "rgba(30,40,60,0.8)");
    // The door.
    c.fillStyle = NAVY;
    c.fillRect(346, 78, 104, 182);
    c.fillStyle = "#dfe9ea";
    c.fillRect(358, 90, 80, 100);
    g.fillStyle = "#ccc";
    g.fillRect(358, 90, 80, 100);
    sheen(c, 358, 90, 80, 100, 0.3);
    c.fillStyle = "#8a8782";
    c.fillRect(0, h - 10, w, 10);
    streaks(c, 0, 66, w, 30, 12, 0.16);
  });
  const door = a.slot(480, 260, (c, g, w, h) => {
    plaster(c, w, h, 37, "#e58a6e");
    // An arched way in to the flats, a row of letter boxes, a small window with bars, a drain pipe.
    c.fillStyle = "#f6efe2";
    c.beginPath();
    c.moveTo(60, h);
    c.lineTo(60, 110);
    c.arc(120, 110, 60, Math.PI, 0);
    c.lineTo(180, h);
    c.fill();
    c.fillStyle = "#3b2a22";
    c.beginPath();
    c.moveTo(72, h);
    c.lineTo(72, 112);
    c.arc(120, 112, 48, Math.PI, 0);
    c.lineTo(168, h);
    c.fill();
    c.fillStyle = "#1f8f95";
    c.fillRect(76, 124, 88, 136);
    c.fillStyle = "#f3e6cc";
    c.beginPath();
    c.arc(120, 112, 40, Math.PI, 0);
    c.fill();
    g.fillStyle = "#999";
    g.beginPath();
    g.arc(120, 112, 40, Math.PI, 0);
    g.fill();
    text(c, "14", 120, 96, SIGN(22), INK);
    for (let i = 0; i < 6; i++) {
      c.fillStyle = "#b9bdc2";
      c.fillRect(214 + (i % 3) * 34, 120 + Math.floor(i / 3) * 26, 30, 22);
      c.fillStyle = "#3a3f48";
      c.fillRect(220 + (i % 3) * 34, 127 + Math.floor(i / 3) * 26, 18, 3);
    }
    window2(c, g, 350, 90, 80, 96, "#f6efe2", 1, 91);
    c.strokeStyle = "#2b2f36";
    c.lineWidth = 2.5;
    for (let k = 0; k < 5; k++) {
      c.beginPath();
      c.moveTo(354 + k * 18, 88);
      c.lineTo(354 + k * 18, 188);
      c.stroke();
    }
    c.fillStyle = "#7d6a5c";
    c.fillRect(462, 0, 9, h);
    c.fillStyle = "#8a8782";
    c.fillRect(0, h - 10, w, 10);
    streaks(c, 0, 0, w, 44, 16, 0.14);
  });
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
  const cafe = a.slot(420, 180, (c, g, w, h) => {
    plaster(c, w, h, 71, "#f1e2c2");
    c.fillStyle = TEAL;
    c.fillRect(0, 10, w, 36);
    text(c, "CAFE GULL", w / 2, 29, SIGN(30), CREAM);
    g.fillStyle = "#aaa";
    g.fillRect(0, 10, w, 36);
    for (let i = 0; i < 3; i++) {
      const x = 20 + i * 134;
      c.fillStyle = "#e9b877";
      c.fillRect(x, 62, 112, 100);
      c.fillStyle = "rgba(60,30,20,0.5)";
      for (let k = 0; k < 3; k++) {
        c.beginPath();
        c.arc(x + 22 + k * 34, 118, 8, 0, 7);
        c.fill();
        c.fillRect(x + 14 + k * 34, 126, 16, 30);
      }
      g.fillStyle = "#fff";
      g.fillRect(x, 62, 112, 100);
      sheen(c, x, 62, 112, 100, 0.18);
    }
    c.fillStyle = "#8a8782";
    c.fillRect(0, h - 8, w, 8);
  });
  const creamBay = [0, 1].map((k) =>
    a.slot(168, 140, (c, g, w, h) => {
      plaster(c, w, h, 75 + k, "#f1e2c2");
      window2(c, g, 52, 30, 64, 78, "#fbf6ea", k ? 0 : 1, 80 + k);
      shutters(c, 52, 30, 64, 78, "#3f7fa8");
      c.fillStyle = "#d8c39a";
      c.fillRect(0, h - 6, w, 6);
    }),
  );
  // On the far right, low: where boards are kept.
  const shed = a.slot(552, 180, (c, g, w, h) => {
    c.fillStyle = "#2f8f9a";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "rgba(0,0,0,0.12)";
    for (let x = 0; x < w; x += 14) c.fillRect(x, 0, 2, h);
    worn(c, w, h, 83, 1.2);
    c.fillStyle = CREAM;
    c.fillRect(30, 18, 300, 52);
    text(c, "BOARD SHED", 180, 45, SIGN(40), "#c8423a");
    g.fillStyle = "#999";
    g.fillRect(30, 18, 300, 52);
    // Boards leaned on the wall.
    [CORAL, SUN, CREAM, "#ffffff", "#ff9ad0"].forEach((k, i) => {
      c.fillStyle = k;
      c.beginPath();
      c.ellipse(380 + i * 30, 104, 11, 70, 0.05 * (i - 2), 0, 7);
      c.fill();
      c.fillStyle = "rgba(0,0,0,0.25)";
      c.fillRect(379 + i * 30, 40, 2, 128);
    });
    c.fillStyle = "#12313a";
    c.fillRect(60, 86, 120, 94);
    c.fillStyle = "#f2d6a4";
    c.fillRect(200, 92, 110, 62);
    g.fillStyle = "#fff";
    g.fillRect(200, 92, 110, 62);
  });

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
    c.globalAlpha = 1;
    word(c, "BAY", w * 0.8, h * 0.28, h * 0.3, CREAM, { out: INK, outW: 0.18 });
    word(c, "BALL", w * 0.8, h * 0.62, h * 0.3, SUN, { out: INK, outW: 0.18 });
    worn(c, w, h, 103, 1.4);
    streaks(c, 0, 0, w, 90, 105, 0.16);
  });
  // The tower downtown: glass, floor on floor.
  const tower = a.slot(96, 512, (c, g, w, h) => {
    const sky = c.createLinearGradient(0, 0, w, h);
    sky.addColorStop(0, "#9fd0e0");
    sky.addColorStop(0.5, "#5f93b8");
    sky.addColorStop(1, "#3a5f8a");
    c.fillStyle = sky;
    c.fillRect(0, 0, w, h);
    const r = roll(111);
    for (let y = 0; y < h; y += 8)
      for (let x = 0; x < w; x += 12) {
        const lit = r() < 0.34;
        c.fillStyle = `rgba(255,255,255,${0.04 + r() * 0.12})`;
        c.fillRect(x + 1, y + 1, 10, 6);
        if (lit) {
          g.fillStyle = r() < 0.2 ? "#9ab" : "#fff";
          g.fillRect(x + 1, y + 1, 10, 6);
        }
      }
    c.fillStyle = "rgba(20,30,50,0.55)";
    for (let y = 0; y < h; y += 8) c.fillRect(0, y, w, 1.4);
    for (let x = 0; x < w; x += 12) c.fillRect(x, 0, 1.2, h);
    c.fillStyle = "rgba(255,235,200,0.35)";
    c.fillRect(w * 0.62, 0, w * 0.2, h);
  });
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
  const tram = a.slot(576, 152, (c, g, w, h) => {
    c.fillStyle = CREAM;
    rr(c, 0, 0, w, h, 18);
    c.fill();
    c.fillStyle = TEAL;
    c.fillRect(0, h * 0.58, w, h * 0.34);
    c.fillStyle = SUN;
    c.fillRect(0, h * 0.55, w, 5);
    const r = roll(131);
    for (let i = 0; i < 9; i++) {
      const x = 14 + i * 62;
      c.fillStyle = "#f2d6a4";
      rr(c, x, 18, 52, 58, 6);
      c.fill();
      if (r() < 0.75) {
        c.fillStyle = ["#3a2a26", "#5a3a2a", "#27324f"][i % 3]!;
        c.beginPath();
        c.arc(x + 16 + r() * 20, 50, 9, 0, 7);
        c.fill();
        c.fillRect(x + 6 + r() * 20, 58, 26, 18);
      }
      g.fillStyle = "#fff";
      rr(g, x, 18, 52, 58, 6);
      g.fill();
      sheen(c, x, 18, 52, 58, 0.22);
    }
    text(c, "RING LINE", w * 0.5, h * 0.76, SIGN(30), CREAM);
    text(c, "7", w * 0.06, h * 0.76, SIGN(34), SUN);
    c.fillStyle = "#23262c";
    c.fillRect(0, h * 0.92, w, h * 0.08);
  });
  const tramFront = a.slot(136, 152, (c, g, w, h) => {
    c.fillStyle = CREAM;
    rr(c, 0, 0, w, h, 18);
    c.fill();
    c.fillStyle = TEAL;
    c.fillRect(0, h * 0.58, w, h * 0.34);
    c.fillStyle = "#f2d6a4";
    rr(c, 12, 16, w - 24, 62, 8);
    c.fill();
    g.fillStyle = "#ddd";
    rr(g, 12, 16, w - 24, 62, 8);
    g.fill();
    sheen(c, 12, 16, w - 24, 62, 0.3);
    c.fillStyle = INK;
    c.fillRect(30, 2, w - 60, 13);
    text(c, "PIER", w / 2, 9, TEXT(11), SUN);
    for (const x of [26, w - 26]) {
      c.fillStyle = "#fff8e0";
      c.beginPath();
      c.arc(x, h * 0.74, 10, 0, 7);
      c.fill();
      g.fillStyle = "#fff";
      g.beginPath();
      g.arc(x, h * 0.74, 10, 0, 7);
      g.fill();
    }
    c.fillStyle = "#23262c";
    c.fillRect(0, h * 0.92, w, h * 0.08);
  });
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
  return { white, railFront, brickBay, brickPlain, barber, door, coralBay, coralPlain, cafe, creamBay, shed, standSign, standMenu, standBody, awnCoral, awnTeal, awnRed, posters, street, banner, tonight, mural, tower, farBlock, tram, tramFront, board, planks };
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
}
/** The sheet of things with holes in them. */
export function cuts(a: Atlas): Cuts {
  const frond = a.slot(384, 144, (c, _g, w, h) => {
    // A palm leaf: a spine with a row of blades either side, shorter toward the tip.
    c.lineCap = "round";
    for (let i = 0; i < 46; i++) {
      const u = i / 45;
      const x = 8 + u * (w - 20);
      const len = h * 0.47 * Math.sin(Math.PI * Math.min(1, u * 1.15 + 0.12)) * (1 - u * 0.35);
      for (const s of [-1, 1]) {
        // (Each blade a wedge: wide where it leaves the spine, so the leaf is whole there, and a point at its end.)
        c.fillStyle = ["#3f7a3a", "#4f9444", "#2f6634", "#5fa24c"][(i + (s > 0 ? 1 : 0)) % 4]!;
        c.beginPath();
        c.moveTo(x - 6.5, h / 2);
        c.quadraticCurveTo(x + 6, h / 2 + s * len * 0.55, x + 22 + u * 10, h / 2 + s * len);
        c.quadraticCurveTo(x + 14, h / 2 + s * len * 0.5, x + 6.5, h / 2);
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
  return { frond, link, pennant, flag, gull, bush, sail, net, cloud };
}
