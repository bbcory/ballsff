/**
 * Park · courts — the Cage: a fenced court at night where the city crosses. Squads come here to play the computer's
 * boss teams, and the place is the boss's: their color in the lane, their name on the board on the fence, their banner,
 * their mural across the street. Wet blacktop under four floodlights, a street running away behind each basket, shops
 * lit on the corners, steam off the road, people on the fence and in three rows of bleachers.
 *
 * Scenery only. Draws: the ground (2), the city's paint (1), its lamps (1), its pictures (1), the fence (1), the
 * board (1), people (3), light in the air (2), the sky (1), the train (1), each hoop (4).
 */
import * as THREE from "three";
import { glassOnly } from "@/components/rebuild/glass";
import { CT } from "@/lib/rebuild/nba/play/court";
import { halfPaint, layGround, lines, six, type HalfPaint } from "./ground";
import { Hoops } from "./hoop";
import {
  at,
  Baker,
  canvas,
  chunk,
  col,
  cones,
  css,
  dots,
  dress,
  finish,
  Mass,
  mixed,
  People,
  roll,
  Sheet,
  sky,
  solid,
  speed,
  star,
  TAU,
  word,
  type Lamp,
  type Person,
} from "./kit";
import { Spot, type Made, type PlaceCtx } from "./spot";

/** The fence: this far from the middle across, and this far past each baseline. */
const FEN_X = 36;
const FEN_Z = 10;
const FEN_H = 12;
/** The street that crosses behind each basket, its far curb, and the shop fronts. */
const CURB = 22;
const FAR = 52;
const SHOPS = 58;
/** Half the width of the street that runs straight away behind the basket. */
const GAP = 20;

const NIGHT = col("#0f1030");
const HAZE = col("#2a1f52");
const WARM = col("#ffd9a0");

export const FINISH = finish({
  cool: "-0.022, 0.002, 0.03",
  warm: "0.04, 0.014, -0.03",
  edge: "0.16, 0.12, 0.34",
  edgeK: 0.85,
  sat: 1.14,
  punch: 0.36,
});

/**
 * ONE ON ONE: the place notices how far his row has come. 0 = as it always is (fewer than three wins, and every other game here).
 * 1, from the third win: a second row stands up behind the first at the fence, phones held up. 2, from the sixth: more of them, the lamps
 * warmer, the bleachers on their feet, and it never goes quite quiet. 3, from the tenth: the banner on the fence is his row, counted, the
 * keen ones along the sides stay up on the fence, and every phone is out.
 * It costs one more draw (the phone holders) and their triangles; nothing of it flashes, and nobody new stands behind the basket itself.
 */
export const ROW_STEPS = [3, 6, 10] as const;
export const rowStep = (wins = 0): 0 | 1 | 2 | 3 => (wins >= ROW_STEPS[2] ? 3 : wins >= ROW_STEPS[1] ? 2 : wins >= ROW_STEPS[0] ? 1 : 0);
/** What the banner says from the tenth win. */
export const rowBanner = (wins: number): [string, string] => ["WINNER STAYS", `${Math.floor(wins)} IN A ROW`];

/** What one boss's corner of the city has that another's doesn't. */
export interface Corner {
  /** Which shops are on the corners (an index into SHOPS_ALL each). */
  shops: number[];
  /** The second neon color. */
  neon: THREE.Color;
  /** 0 a train line over the cross street, 1 a water tower and roof sign, 2 both. */
  over: 0 | 1 | 2;
  slogan: string;
}
const NEONS = ["#3ff0e0", "#ff4fa8", "#ffb52e", "#7d6bff", "#5dff7a"];
const SLOGANS = ["NO EASY BUCKETS", "EARN IT HERE", "WINNERS STAY", "CHECK BALL", "RUN IT BACK"];
export function cornerOf(name: string): Corner {
  let h = 2166136261;
  for (const c of name) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  const pick = (n: number, shift: number) => ((h >>> shift) % 97) % n;
  const first = pick(6, 2);
  return {
    shops: [0, 1, 2, 3].map((i) => (first + i * (pick(2, 9) ? 5 : 1)) % 6),
    neon: col(NEONS[pick(NEONS.length, 5)]!),
    over: pick(3, 13) as Corner["over"],
    slogan: SLOGANS[pick(SLOGANS.length, 17)]!,
  };
}

// ── the sheet of pictures ───────────────────────────────────────────────────

const AW = 2048;
const AH = 1024;
/** A part of the sheet as a mesh wants it. */
const part = (x: number, y: number, w: number, h: number): [number, number, number, number] => [
  (x + 2) / AW,
  1 - (y + h - 2) / AH,
  (x + w - 2) / AW,
  1 - (y + 2) / AH,
];
const A = {
  face: (i: number) => part(i * 512, 0, 512, 320),
  shop: (i: number) => part(i * 512, 320, 512, 224),
  mural: part(0, 544, 768, 288),
  wall: part(768, 544, 512, 288),
  bill: part(1280, 544, 768, 288),
  skyline: (i: number) => part(i * 320, 832, 320, 192),
  sign: (i: number) => part(1280 + i * 256, 832, 256, 192),
};
export const SHOPS_ALL: { name: string; ink: string; wall: string; awn: string; in: number }[] = [
  { name: "CORNER DELI", ink: "#ffb52e", wall: "#3a2a44", awn: "#b23a48", in: 0 },
  { name: "LAUNDRY 24H", ink: "#3ff0e0", wall: "#2c3350", awn: "#2f6f8a", in: 1 },
  { name: "BARBER", ink: "#ff4fa8", wall: "#40283c", awn: "#f2f0e6", in: 2 },
  { name: "RECORDS", ink: "#7d6bff", wall: "#2a2748", awn: "#e0a03a", in: 3 },
  { name: "HOT SLICE", ink: "#ff6a3a", wall: "#44302e", awn: "#3f7f6a", in: 0 },
  { name: "ALL NITE DINER", ink: "#5dff7a", wall: "#28364a", awn: "#b23a48", in: 2 },
];

/** Lit letters: a soft glow of the color, then the tube itself nearly white. */
function neon(
  c: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  h: number,
  ink: string,
  max: number,
) {
  c.save();
  c.shadowColor = ink;
  c.shadowBlur = h * 0.7;
  word(c, text, x, y, h, ink, { max, lean: 0.1 });
  word(c, text, x, y, h, ink, { max, lean: 0.1 });
  c.shadowBlur = 0;
  c.globalAlpha = 0.6;
  word(c, text, x, y, h * 0.96, "#ffffff", { max: max * 0.99, lean: 0.1 });
  c.restore();
}

function paintSheet(ctx: PlaceCtx, cn: Corner): HTMLCanvasElement {
  const s = ctx.lite ? 0.5 : 1;
  const [cv, c] = canvas(AW * s, AH * s);
  c.scale(s, s);
  const { k, kit } = ctx;
  const rnd = roll(23);

  // Upper floors: four buildings, each a flat wall color, rows of windows, a few of them lit.
  const WALLS = ["#3b2a3f", "#2d2f4f", "#44313a", "#262a45"];
  for (let i = 0; i < 4; i++) {
    const x0 = i * 512;
    const g = c.createLinearGradient(0, 0, 0, 320);
    g.addColorStop(0, css(mixed(col(WALLS[i]!), NIGHT, 0.45)));
    g.addColorStop(1, WALLS[i]!);
    c.fillStyle = g;
    c.fillRect(x0, 0, 512, 320);
    // The cornice.
    c.fillStyle = css(mixed(col(WALLS[i]!), col("#9a8fc0"), 0.25));
    c.fillRect(x0, 0, 512, 16);
    c.fillStyle = "rgba(8,6,26,0.5)";
    c.fillRect(x0, 16, 512, 7);
    const cols = i % 2 ? 5 : 6;
    const cw = 512 / cols;
    for (let r = 0; r < 4; r++)
      for (let j = 0; j < cols; j++) {
        const x = x0 + j * cw + cw * 0.22;
        const y = 42 + r * 70;
        const w = cw * 0.56;
        const lit = rnd() < 0.3;
        c.fillStyle = "rgba(8,6,26,0.55)";
        c.fillRect(x - 5, y - 5, w + 10, 54);
        if (lit) {
          const tone = rnd();
          const a =
            tone < 0.6
              ? ["#ffd58a", "#e08a3a"]
              : tone < 0.85
                ? ["#9fd8ff", "#3f78c0"]
                : ["#ffa0c8", "#b04a90"];
          const wg = c.createLinearGradient(0, y, 0, y + 44);
          wg.addColorStop(0, a[0]!);
          wg.addColorStop(1, a[1]!);
          c.fillStyle = wg;
          c.fillRect(x, y, w, 44);
          // A blind half down, or somebody's shape.
          c.fillStyle = "rgba(20,12,40,0.5)";
          if (rnd() < 0.5) c.fillRect(x, y, w, 10 + rnd() * 16);
          else {
            c.beginPath();
            c.ellipse(x + w * (0.3 + rnd() * 0.4), y + 44, 9, 22, 0, 0, TAU);
            c.fill();
          }
        } else {
          c.fillStyle = "#171a38";
          c.fillRect(x, y, w, 44);
          c.fillStyle = "rgba(120,130,220,0.16)";
          c.fillRect(x, y, w, 12);
        }
        c.fillStyle = "rgba(8,6,26,0.7)";
        c.fillRect(x + w / 2 - 1.5, y, 3, 44);
        c.fillStyle = css(mixed(col(WALLS[i]!), col("#9a8fc0"), 0.2));
        c.fillRect(x - 7, y + 46, w + 14, 5);
      }
  }

  // Shop fronts: a big lit window with what is inside in shadow, a door, an awning, and its name in lights.
  cn.shops.forEach((si, i) => {
    const sh = SHOPS_ALL[si]!;
    const x0 = i * 512;
    const y0 = 320;
    c.fillStyle = sh.wall;
    c.fillRect(x0, y0, 512, 224);
    // The sign's box.
    c.fillStyle = "#15122c";
    c.fillRect(x0 + 26, y0 + 8, 460, 62);
    neon(c, sh.name, x0 + 256, y0 + 39, 40, sh.ink, 420);
    // The awning.
    const ag = c.createLinearGradient(0, y0 + 76, 0, y0 + 104);
    ag.addColorStop(0, sh.awn);
    ag.addColorStop(1, css(mixed(col(sh.awn), NIGHT, 0.5)));
    c.fillStyle = ag;
    c.fillRect(x0 + 14, y0 + 76, 484, 26);
    for (let j = 0; j < 12; j++) {
      c.beginPath();
      c.arc(x0 + 34 + j * 40.4, y0 + 102, 20.2, 0, Math.PI);
      c.fill();
    }
    // The window.
    const wx = x0 + 34;
    const wy = y0 + 112;
    const lit = c.createLinearGradient(0, wy, 0, wy + 100);
    lit.addColorStop(0, "#fff0c4");
    lit.addColorStop(1, "#f0a850");
    c.fillStyle = lit;
    c.fillRect(wx, wy, 318, 100);
    c.fillStyle = "rgba(60,26,40,0.62)";
    if (sh.in === 0) {
      // Shelves of things.
      for (let r = 0; r < 3; r++)
        for (let j = 0; j < 12; j++)
          c.fillRect(wx + 8 + j * 26, wy + 16 + r * 30 + (rnd() < 0.5 ? 4 : 0), 18, 20);
    } else if (sh.in === 1) {
      // Round doors of the machines.
      for (let j = 0; j < 5; j++) {
        c.fillRect(wx + 8 + j * 62, wy + 30, 54, 70);
        c.fillStyle = "rgba(255,240,200,0.75)";
        c.beginPath();
        c.arc(wx + 35 + j * 62, wy + 66, 17, 0, TAU);
        c.fill();
        c.fillStyle = "rgba(60,26,40,0.62)";
      }
    } else if (sh.in === 2) {
      // People at a counter.
      c.fillRect(wx, wy + 70, 318, 30);
      for (let j = 0; j < 5; j++) {
        const x = wx + 30 + j * 62 + rnd() * 14;
        c.beginPath();
        c.ellipse(x, wy + 52, 13, 24, 0, 0, TAU);
        c.fill();
        c.beginPath();
        c.arc(x, wy + 22, 10, 0, TAU);
        c.fill();
      }
    } else {
      // Squares in rows: sleeves on a wall.
      for (let r = 0; r < 2; r++)
        for (let j = 0; j < 7; j++) c.fillRect(wx + 10 + j * 44, wy + 10 + r * 44, 36, 36);
    }
    c.fillStyle = "rgba(20,14,44,0.9)";
    for (const x of [wx - 5, wx + 104, wx + 212, wx + 318]) c.fillRect(x, wy - 4, 6, 108);
    c.fillRect(wx - 5, wy - 5, 329, 6);
    // The door, with light through its glass.
    c.fillStyle = "#1b1838";
    c.fillRect(x0 + 380, y0 + 112, 96, 112);
    c.fillStyle = "#f6c878";
    c.fillRect(x0 + 392, y0 + 122, 72, 66);
    c.fillStyle = "rgba(60,26,40,0.5)";
    c.fillRect(x0 + 392, y0 + 150, 72, 5);
    // The foot of the wall.
    c.fillStyle = "rgba(8,6,26,0.55)";
    c.fillRect(x0, y0 + 212, 380, 12);
  });

  // The boss's mural: their letters in a burst, on a painted wall.
  {
    const x0 = 0;
    const y0 = 544;
    c.save();
    c.beginPath();
    c.rect(x0, y0, 768, 288);
    c.clip();
    c.fillStyle = css(mixed(k.deep, NIGHT, 0.35));
    c.fillRect(x0, y0, 768, 288);
    c.translate(x0 + 384, y0 + 150);
    for (let i = 0; i < 18; i++) {
      c.fillStyle = i % 2 ? css(k.main) : css(mixed(k.main, k.deep, 0.5));
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(Math.cos((i / 18) * TAU) * 620, Math.sin((i / 18) * TAU) * 620);
      c.lineTo(Math.cos(((i + 1) / 18) * TAU) * 620, Math.sin(((i + 1) / 18) * TAU) * 620);
      c.fill();
    }
    c.fillStyle = css(k.glow);
    c.beginPath();
    c.arc(0, 0, 118, 0, TAU);
    c.fill();
    c.fillStyle = css(k.deep);
    c.beginPath();
    c.arc(0, 0, 100, 0, TAU);
    c.fill();
    star(c, -250, -78, 30, css(k.letter));
    star(c, 250, -78, 30, css(k.letter));
    word(c, kit.ab.toUpperCase(), 0, -6, 150, css(k.letter), {
      max: 420,
      out: "#120f33",
      outW: 0.22,
      drop: "#120f33",
    });
    word(c, kit.name.toUpperCase(), 0, 104, 44, "#ffffff", { max: 600, out: "#120f33", outW: 0.3 });
    c.restore();
  }
  // A second wall: what they say round here, and shapes.
  {
    const x0 = 768;
    const y0 = 544;
    c.save();
    c.beginPath();
    c.rect(x0, y0, 512, 288);
    c.clip();
    c.fillStyle = "#2b2550";
    c.fillRect(x0, y0, 512, 288);
    const inks = [css(cn.neon), css(k.main), "#ffb52e", "#f2f0e6"];
    for (let i = 0; i < 9; i++) {
      c.fillStyle = inks[i % 4]!;
      c.globalAlpha = 0.85;
      c.beginPath();
      if (i % 3 === 0)
        c.arc(x0 + 40 + i * 58, y0 + 60 + ((i * 53) % 150), 34 + (i % 4) * 9, 0, TAU);
      else if (i % 3 === 1) c.rect(x0 + 20 + i * 52, y0 + 30 + ((i * 71) % 170), 70, 22);
      else {
        c.moveTo(x0 + 30 + i * 55, y0 + 240);
        c.lineTo(x0 + 80 + i * 55, y0 + 150);
        c.lineTo(x0 + 130 + i * 55, y0 + 240);
      }
      c.fill();
    }
    c.globalAlpha = 1;
    const [a, b] = cn.slogan.split(/ (?=[^ ]+$)/) as [string, string?];
    word(c, a, x0 + 256, y0 + 110, 78, "#ffffff", {
      max: 470,
      out: "#120f33",
      outW: 0.26,
      drop: "#120f33",
    });
    if (b)
      word(c, b, x0 + 256, y0 + 200, 96, css(cn.neon), {
        max: 470,
        out: "#120f33",
        outW: 0.24,
        drop: "#120f33",
      });
    c.restore();
  }
  // Their banner on the fence, and on the roof.
  {
    const x0 = 1280;
    const y0 = 544;
    // (From the tenth win in a row it is his: black and gold, and it counts.)
    const his = rowStep(ctx.row) === 3 ? rowBanner(ctx.row ?? 0) : null;
    const ink = his ? "#ffc94a" : css(k.letter);
    const g = c.createLinearGradient(0, y0, 0, y0 + 288);
    g.addColorStop(0, his ? "#221a3c" : css(k.main));
    g.addColorStop(1, his ? "#0d0a1e" : css(k.deep));
    c.fillStyle = g;
    c.fillRect(x0, y0, 768, 288);
    speed(c, x0, y0, 768, 288, his ? "rgba(255,201,74,0.1)" : "rgba(255,255,255,0.08)", 90, 0.5);
    c.strokeStyle = ink;
    c.lineWidth = 10;
    c.strokeRect(x0 + 14, y0 + 14, 740, 260);
    word(c, his ? his[0] : kit.city.toUpperCase(), x0 + 384, y0 + 78, 60, ink, { max: his ? 520 : 640 });
    word(c, his ? his[1] : kit.name.toUpperCase(), x0 + 384, y0 + 176, 128, his ? "#ffd666" : "#ffffff", {
      max: 680,
      out: "#120f33",
      outW: 0.2,
      drop: "#120f33",
    });
    star(c, x0 + 70, y0 + 78, 26, ink);
    star(c, x0 + 698, y0 + 78, 26, ink);
  }
  // Far roofs against the sky, their windows a scatter of lights. See-through above them.
  for (let i = 0; i < 4; i++) {
    const x0 = i * 320;
    const y0 = 832;
    let x = x0;
    while (x < x0 + 320) {
      const w = Math.min(x0 + 320 - x, 34 + Math.floor(rnd() * 50));
      const h = 50 + rnd() * 130;
      const g = c.createLinearGradient(0, y0 + 192 - h, 0, y0 + 192);
      g.addColorStop(0, "#241d4c");
      g.addColorStop(1, "#3a2a66");
      c.fillStyle = g;
      c.fillRect(x, y0 + 192 - h, w, h);
      if (rnd() < 0.3) c.fillRect(x + w * 0.4, y0 + 192 - h - 16, 5, 16);
      for (let r = 0; r < h / 13 - 1; r++)
        for (let j = 0; j < w / 11 - 1; j++)
          if (rnd() < 0.22) {
            c.fillStyle = rnd() < 0.7 ? "#f0c070" : "#8fc8f0";
            c.fillRect(x + 5 + j * 11, y0 + 192 - h + 8 + r * 13, 5, 6);
          }
      x += w;
    }
  }
  // Three signs that stick out over the street.
  const blades: [string, string][] = [
    ["EATS", "#ff4fa8"],
    ["OPEN", css(cn.neon)],
    ["HOTEL", "#ffb52e"],
  ];
  blades.forEach(([t, ink], i) => {
    const x0 = 1280 + i * 256;
    const y0 = 832;
    c.fillStyle = "#15122c";
    c.fillRect(x0, y0, 256, 192);
    c.strokeStyle = ink;
    c.lineWidth = 6;
    c.strokeRect(x0 + 12, y0 + 12, 232, 168);
    neon(c, t, x0 + 128, y0 + 96, 84, ink, 200);
  });
  return cv;
}

// ── the blacktop ────────────────────────────────────────────────────────────

/** Blacktop that has been played on: a fine tooth of stone, fainter toward the far end, and the paint gone thin where the feet are: the lane, the arc, under the rim. */
function grain(h: HalfPaint) {
  const { c, px, py, PX } = h;
  const rnd = roll(91);
  // The stone: one small tile of fine speckle, repeated, on its own sheet so it can be faded.
  const [tile, t] = canvas(256, 256);
  for (let i = 0; i < 2400; i++) {
    t.fillStyle = rnd() < 0.4 ? `rgba(230,234,255,${0.05 + rnd() * 0.08})` : `rgba(0,0,12,${0.06 + rnd() * 0.1})`;
    const d = 0.55 + rnd() * rnd() * 0.8;
    t.fillRect(rnd() * 254, rnd() * 254, d * 1.6, d * 1.6);
  }
  const [sheet, g] = canvas(h.cv.width, h.cv.height);
  const pat = g.createPattern(tile, "repeat")!;
  pat.setTransform(new DOMMatrix().scale(PX / 24));
  g.fillStyle = pat;
  g.fillRect(0, 0, sheet.width, sheet.height);
  g.globalCompositeOperation = "destination-in";
  const fade = g.createLinearGradient(0, py(-11), 0, py(34));
  fade.addColorStop(0, "rgba(0,0,0,0.15)");
  fade.addColorStop(1, "rgba(0,0,0,1)");
  g.fillStyle = fade;
  g.fillRect(0, 0, sheet.width, sheet.height);
  c.drawImage(sheet, 0, 0);
  // Paint worn through to the grey underneath: small ragged flecks, thick where the play is and nowhere else.
  const fleck = (x: number, y: number, spread: number, n: number) => {
    for (let i = 0; i < n; i++) {
      const a = rnd() * TAU, far = rnd() * rnd() * spread;
      c.fillStyle = `rgba(150,148,166,${0.04 + rnd() * 0.08})`;
      c.beginPath();
      c.ellipse(px(x + Math.cos(a) * far), py(y + Math.sin(a) * far * 0.7), (0.07 + rnd() * rnd() * 0.42) * PX, (0.05 + rnd() * 0.16) * PX, rnd() * TAU, 0, TAU);
      c.fill();
    }
  };
  const scuff = (x: number, y: number) => {
    const a = rnd() * TAU;
    c.strokeStyle = `rgba(8,6,20,${0.06 + rnd() * 0.1})`;
    c.lineWidth = (0.06 + rnd() * 0.12) * PX;
    c.beginPath();
    c.arc(px(x), py(y), (0.4 + rnd() * 1.4) * PX, a, a + 0.5 + rnd());
    c.stroke();
  };
  c.lineCap = "round";
  // Under the rim, down the lane, at the line.
  fleck(CT.rimX, CT.rimY + 2, 7, 420);
  fleck(CT.rimX, 12, 7.5, 260);
  fleck(CT.rimX, CT.ftY, 5, 200);
  for (let i = 0; i < 55; i++) scuff(CT.rimX + (rnd() - 0.5) * 17, 2 + rnd() * 19);
  // Along the arc.
  for (let k = 0; k <= 14; k++) {
    const a = 0.35 + (k / 14) * (Math.PI - 0.7);
    const [x, y] = [CT.rimX + Math.cos(a) * CT.arc, CT.rimY + Math.sin(a) * CT.arc];
    fleck(x, y, 3.2, 60);
    for (let i = 0; i < 3; i++) scuff(x + (rnd() - 0.5) * 5, y + (rnd() - 0.5) * 4);
  }
}

/** Round 6: cracks with a lit lip, the pale marks of soles where people stop and turn, chips out of the lines. */
function wear(h: HalfPaint) {
  const { c, px, py, PX } = h;
  const q = roll(37);
  c.lineCap = "round";
  for (const [x, y, rx, ry, n] of [[25, 6, 8, 5, 40], [25, 19, 8, 3, 30], [8, 15, 6, 8, 18], [42, 15, 6, 8, 18], [25, 31, 14, 6, 24]] as const)
    for (let i = 0; i < n; i++) {
      const [X, Y, a] = [px(x + (q() - 0.5) * 2 * rx), py(y + (q() - 0.5) * 2 * ry), q() * TAU];
      c.strokeStyle = `rgba(206,212,240,${0.07 + q() * 0.13})`;
      c.lineWidth = (0.07 + q() * 0.14) * PX;
      c.beginPath();
      c.arc(X, Y, (0.4 + q() * 0.9) * PX, a, a + 0.5 + q() * 1.1);
      c.stroke();
    }
  for (let i = 0; i < 260; i++) {
    const [x, y] = q() < 0.5 ? [q() < 0.5 ? 0 : CT.w, q() * CT.half] : [q() * CT.w, q() < 0.6 ? CT.ftY : 0];
    c.fillStyle = "rgba(36,39,66,0.85)";
    c.beginPath();
    c.arc(px(x + (q() - 0.5) * 0.3), py(y + (q() - 0.5) * 0.3), (0.04 + q() * 0.11) * PX, 0, TAU);
    c.fill();
  }
  for (let i = 0; i < 12; i++) {
    let [x, y] = [q() * 54 - 2, q() * 46];
    const way = q() * TAU;
    const pts: [number, number][] = [[x, y]];
    for (let k = 0; k < 7; k++) pts.push([(x += Math.cos(way) * 1.1 + (q() - 0.5)), (y += Math.sin(way) * 1.1 + (q() - 0.5))]);
    for (const [ink, off, w] of [["rgba(8,9,22,0.7)", 0, 0.11], ["rgba(190,196,230,0.2)", 0.13, 0.06]] as const) {
      c.strokeStyle = ink;
      c.lineWidth = w * PX;
      c.beginPath();
      pts.forEach(([X, Y], k) => (k ? c.lineTo(px(X + off), py(Y + off)) : c.moveTo(px(X + off), py(Y + off))));
      c.stroke();
    }
  }
}

function paintHalf(ctx: PlaceCtx): HTMLCanvasElement {
  const h = halfPaint(ctx.lite ? 12 : 24);
  const { c, px, py, PX, box } = h;
  const { k, kit } = ctx;
  const rnd = roll(57);
  const tar = "#2a2d48";
  c.fillStyle = tar;
  c.fillRect(0, 0, h.cv.width, h.cv.height);
  // A few big slabs of older and newer blacktop, each one flat tone.
  for (const [x0, y0, x1, y1, a] of [
    [-10, -11, 14, 4, 0.1],
    [38, 20, 60, 47, 0.08],
    [-10, 30, 6, 47, -0.12],
    [20, -11, 60, -3, -0.1],
  ] as const) {
    c.fillStyle = a > 0 ? `rgba(120,130,200,${a})` : `rgba(4,4,20,${-a})`;
    box(x0, y0, x1, y1);
  }

  // The court's paint: deep indigo outside the line, steel blue inside, the boss's color in the lane.
  c.fillStyle = "#39408a";
  box(0, 0, CT.w, CT.half);
  c.save();
  c.beginPath();
  h.inside();
  c.closePath();
  c.clip();
  const ig = c.createLinearGradient(0, py(0), 0, py(30));
  ig.addColorStop(0, "#5a76b8");
  ig.addColorStop(1, "#4d66a8");
  c.fillStyle = ig;
  box(0, 0, CT.w, CT.half);
  c.restore();
  const L0 = CT.rimX - CT.laneHalf;
  const L1 = CT.rimX + CT.laneHalf;
  const lane = c.createLinearGradient(0, py(0), 0, py(CT.ftY));
  lane.addColorStop(0, css(mixed(k.lane, NIGHT, 0.2)));
  lane.addColorStop(1, css(mixed(k.lane, k.main, 0.1)));
  c.fillStyle = lane;
  box(L0, 0, L1, CT.ftY);
  c.beginPath();
  c.arc(px(CT.rimX), py(CT.ftY), 6 * PX, 0, Math.PI);
  c.fillStyle = css(mixed(k.lane, k.main, 0.1));
  c.fill();
  // Their half of the middle circle.
  c.beginPath();
  c.arc(px(CT.rimX), py(CT.half), 6 * PX, Math.PI, TAU);
  c.fillStyle = css(k.main);
  c.fill();
  // Big stenciled letters across the lane, the way a crew marks its court.
  c.save();
  c.beginPath();
  c.rect(px(L0), py(0), (L1 - L0) * PX, CT.ftY * PX);
  c.clip();
  c.globalAlpha = 0.16;
  word(c, kit.ab.toUpperCase(), px(CT.rimX), py(13.4), 5.4 * PX, "#ffffff", {
    max: 14.5 * PX,
    lean: 0,
  });
  c.restore();

  // Where years of feet have taken the paint down: lighter, soft-edged, under the basket and at the line.
  const worn = (x: number, y: number, rx: number, ry: number, a: number) => {
    const g = c.createRadialGradient(px(x), py(y), 0, px(x), py(y), rx * PX);
    g.addColorStop(0, `rgba(190,196,230,${a})`);
    g.addColorStop(1, "rgba(190,196,230,0)");
    c.save();
    c.translate(0, py(y) * (1 - ry / rx));
    c.scale(1, ry / rx);
    c.fillStyle = g;
    c.fillRect(px(x - rx), py(y) - rx * PX, rx * 2 * PX, rx * 2 * PX);
    c.restore();
  };
  worn(25, 6.5, 7, 4.4, 0.24);
  worn(25, 19.5, 6.5, 2.4, 0.2);
  worn(9, 12, 5, 6, 0.12);
  worn(41, 12, 5, 6, 0.12);
  worn(25, 30, 9, 4, 0.1);

  // Lines: fat, off-white, a little thinner where they have been run over most.
  c.strokeStyle = "#f4f1e6";
  c.fillStyle = "#f4f1e6";
  lines(h, 0.34);
  if (six()) wear(h);
  c.strokeStyle = css(k.trim);
  c.globalAlpha = 0.85;
  c.lineWidth = 0.36 * PX;
  c.strokeRect(px(-0.9), py(-0.9), (CT.w + 1.8) * PX, (CT.len + 1.8) * PX);
  c.globalAlpha = 1;
  for (let i = 0; i < 26; i++) {
    // (Scuffs: short strokes of the color underneath, straight across a line.)
    const side = Math.floor(rnd() * 4);
    const t = rnd();
    const [x, y] =
      side === 0
        ? [0, t * 47]
        : side === 1
          ? [50, t * 47]
          : side === 2
            ? [t * 50, 0]
            : [L0 + (L1 - L0) * Math.round(t), t * 19];
    c.fillStyle = side === 3 ? css(mixed(k.lane, NIGHT, 0.1)) : "#39408a";
    c.globalAlpha = 0.7;
    c.beginPath();
    c.ellipse(
      px(x),
      py(y),
      (0.25 + rnd() * 0.3) * PX,
      (0.5 + rnd() * 1.1) * PX,
      side < 2 ? 0 : Math.PI / 2,
      0,
      TAU,
    );
    c.fill();
  }
  c.globalAlpha = 1;

  // Patches: where the paint was rolled on again, a shade off the old, with a hard edge.
  for (const [x0, y0, x1, y1, ink] of [
    [2, 27, 13, 38.5, "#4650a6"],
    [31, 21, 41.5, 28, "#6a8acc"],
    [39, 36, 50, 47, "#333a80"],
  ] as const) {
    c.fillStyle = ink;
    c.globalAlpha = 0.7;
    box(x0, y0, x1, y1);
    c.globalAlpha = 0.25;
    c.fillStyle = "#ffffff";
    box(x0, y0, x1, y0 + 0.12);
    box(x0, y0, x0 + 0.12, y1);
    c.globalAlpha = 1;
  }
  // Cracks: hairlines that wander and fork, darker where they open up; two old ones sealed with a band of tar.
  const crack = (x: number, y: number, dir: number, len: number, w = 0.075, fork = true) => {
    c.lineCap = "round";
    for (let d = 0; d < len; d += 0.7) {
      const nd = dir + (rnd() - 0.5) * 1.3;
      const [nx, ny] = [x + Math.cos(nd) * 0.7, y + Math.sin(nd) * 0.7];
      const open = 0.45 + 0.55 * Math.sin((d / len) * Math.PI);
      c.strokeStyle = `rgba(10,9,28,${0.35 + 0.4 * open})`;
      c.lineWidth = w * PX * (0.5 + open * (0.6 + rnd() * 0.8));
      c.beginPath();
      c.moveTo(px(x), py(y));
      c.lineTo(px(nx), py(ny));
      c.stroke();
      if (fork && rnd() < 0.09)
        crack(nx, ny, nd + (rnd() < 0.5 ? 0.9 : -0.9), 2 + rnd() * 4, w * 0.7, false);
      dir = dir * 0.8 + nd * 0.2;
      [x, y] = [nx, ny];
    }
  };
  crack(-8, 8, 0.2, 20);
  crack(34, 40, -2.2, 15);
  crack(52, 3, 2.6, 13);
  crack(12, 44, -0.7, 10);
  crack(44, 26, 0.4, 11);
  crack(20, 31, 1.2, 8, 0.06);
  for (const [x0, y0, dir0, len] of [
    [-9, 20, 0.15, 30],
    [28, 47, -1.75, 17],
  ] as const) {
    let [x, y, dir] = [x0 as number, y0 as number, dir0 as number];
    c.strokeStyle = "rgba(12,11,30,0.62)";
    c.lineWidth = 0.34 * PX;
    c.lineJoin = c.lineCap = "round";
    c.beginPath();
    c.moveTo(px(x), py(y));
    for (let d = 0; d < len; d += 2) {
      dir += (rnd() - 0.5) * 0.5;
      x += Math.cos(dir) * 2;
      y += Math.sin(dir) * 2;
      c.lineTo(px(x), py(y));
    }
    c.stroke();
  }
  // Chalk by the benches: who has next, and the games so far.
  c.save();
  c.globalAlpha = 0.6;
  c.strokeStyle = "#f2f0ff";
  c.lineCap = "round";
  c.lineWidth = 0.12 * PX;
  word(c, "NEXT", px(54.5), py(38.2), 1.15 * PX, "#f2f0ff", { lean: 0.05 });
  for (let g = 0; g < 3; g++)
    for (let i = 0; i < 5; i++) {
      const [x, y] = [52.2 + i * 0.42, 40 + g * 1.9];
      c.beginPath();
      if (i < 4) {
        c.moveTo(px(x + (rnd() - 0.5) * 0.1), py(y));
        c.lineTo(px(x + (rnd() - 0.5) * 0.1), py(y + 1.2));
      } else {
        c.moveTo(px(52), py(y + 1));
        c.lineTo(px(53.7), py(y + 0.2));
      }
      if (g < 2 || i < 3) c.stroke();
    }
  c.beginPath();
  c.arc(px(-5.5), py(40), 1.6 * PX, 0.3, 5.6);
  c.stroke();
  c.restore();

  // Their name sprayed through a stencil on the blacktop behind the baseline, either side of the post.
  c.globalAlpha = 0.9;
  word(c, kit.city.toUpperCase(), px(CT.rimX - 15.8), py(-4.4), 3.1 * PX, css(k.letter), {
    max: 16 * PX,
    out: "#15122c",
    outW: 0.18,
  });
  word(c, kit.name.toUpperCase(), px(CT.rimX + 15.8), py(-4.4), 3.1 * PX, css(k.letter), {
    max: 16 * PX,
    out: "#15122c",
    outW: 0.18,
  });
  c.globalAlpha = 1;

  grain(h);
  // Rain earlier: puddles are written into the paint's see-through (ground.ts reads it as wet). Everything is a little damp.
  c.globalCompositeOperation = "destination-out";
  c.fillStyle = "rgba(0,0,0,0.17)";
  c.fillRect(0, 0, h.cv.width, h.cv.height);
  const puddle = (x: number, y: number, r: number, seed: number) => {
    const q = roll(seed);
    c.beginPath();
    for (let i = 0; i <= 14; i++) {
      const a = (i / 14) * TAU;
      const rr = r * (0.7 + q() * 0.5) * PX;
      const [X, Y] = [px(x) + Math.cos(a) * rr * 1.5, py(y) + Math.sin(a) * rr];
      if (i) c.lineTo(X, Y);
      else c.moveTo(X, Y);
    }
    c.closePath();
    c.filter = `blur(${0.25 * PX}px)`;
    c.fillStyle = "rgba(0,0,0,0.42)";
    c.fill();
    c.filter = "none";
  };
  puddle(-4, 3, 3.2, 1);
  puddle(55, 14, 2.8, 2);
  puddle(8, 39, 4.2, 3);
  puddle(44, 43, 3.6, 4);
  puddle(31, -6, 3, 5);
  puddle(17, 24, 2.2, 6);
  puddle(-5, 28, 2.6, 7);
  puddle(38, 9, 1.8, 8);
  puddle(21, 43, 3.4, 9);
  puddle(46, 30, 2.4, 10);
  c.globalCompositeOperation = "source-over";
  return h.cv;
}

/** Where the four floodlights hang. */
const FLOODS: [number, number, number][] = [
  [-FEN_X + 1, 33, -FEN_Z + 1],
  [FEN_X - 1, 33, -FEN_Z + 1],
  [-FEN_X + 1, 33, CT.len + FEN_Z - 1],
  [FEN_X - 1, 33, CT.len + FEN_Z - 1],
];

const GROUND_HEAD = `
uniform vec2 uPlay; uniform vec3 uBoss; uniform vec3 uNeon; uniform float uLoud; uniform float uCourt; uniform float uFire; uniform float uT;
float sn(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec4 h = fract(sin(vec4(0.0, 1.0, 57.0, 58.0) + dot(i, vec2(1.0, 57.0))) * 43758.5453);
  return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y);
}
/** Where each floodlight is aimed: four pools, and dark between them. */
/** Three of them to a half: one under the rim, one out on each wing (x, feet from the baseline, radius). */
const vec3 POOL[3] = vec3[3](vec3(0.0, 9.0, 14.0), vec3(-14.0, 29.0, 13.0), vec3(14.0, 29.0, 13.0));
const vec3 FL[4] = vec3[4](${FLOODS.map((f) => `vec3(${f.map((v) => v.toFixed(1)).join(", ")})`).join(", ")});
`;
/** Where Round 6 goes in: before the far ground goes to the night. */
const LAST = "  // Far ground goes to the night.";
/** Round 6: standing water that holds the lamps sharp beside dry rough tar, and a warm light where the ball is. */
const SIX = `
  // One strong floodlight: its pool on the court, and everything away from it a step down. The red sign on the fence
  // lies on the floor under it.
  if (inPaint) {
    vec2 one = (vFl.xz - vec2(11.0, e < -28.0 ? vFl.z : 17.0 + step(47.0, vFl.z) * 60.0)) / vec2(17.0, 19.0);
    float beam = exp(-dot(one, one) * dot(one, one) * 0.6);
    outgoingLight *= mix(0.8, 1.0, beam);
    outgoingLight += (paint + 0.04) * vec3(1.5, 1.05, 0.6) * 0.55 * beam * sun;
    float neon = exp(-pow((e - 6.0) / 4.5, 2.0)) * exp(-pow((ax - 18.0) / 9.0, 2.0));
    outgoingLight += vec3(1.0, 0.1, 0.08) * neon * (0.2 + 0.1 * sn(vFl.xz * vec2(2.0, 0.6)));
  }
  // A warm side and a cool side, and the chain link's own shadow thrown in across the wings by the lamp beyond it.
  outgoingLight *= mix(vec3(0.8, 0.9, 1.22), vec3(1.22, 1.0, 0.76), smoothstep(-26.0, 26.0, vFl.x));
  // (What one pixel covers of the chain link, asked outside the branch: inside, Apple's chips answer with rubbish at the court's edge.)
  vec2 linkQ = vec2(vFl.x * 0.8 + vFl.z * 0.55, vFl.z * 0.8 - vFl.x * 0.55) / 1.9;
  float linkPx = max(fwidth(linkQ.x), fwidth(linkQ.y));
  if (inPaint) {
    // (All across the court, a little stronger out on the wings. Its edges are widened by what one pixel covers, and
    // it is gone before it gets finer than that, so it holds still when the camera moves.)
    float wing = 0.72 + 0.28 * smoothstep(9.0, 24.0, abs(vFl.x));
    vec2 w = abs(fract(linkQ) - 0.5);
    float link = smoothstep(0.39 - linkPx, 0.46 + linkPx, max(w.x, w.y)) * clamp(1.5 - linkPx * 3.5, 0.0, 1.0);
    float post = 1.0 - smoothstep(0.3, 0.6, abs(fract((vFl.z + vFl.x * 0.45) / 13.0) - 0.5) * 13.0);
    outgoingLight *= 1.0 - wing * max(link * 0.4, post * 0.3);
    float rough = sn(vFl.xz * 4.5) - 0.5;
    outgoingLight *= 1.0 + rough * 0.22 * clamp(1.6 - distance(cameraPosition, vFl) / 90.0, 0.0, 1.0);
    outgoingLight += paint * vec3(1.5, 0.95, 0.5) * 0.55 * exp(-far * far / 260.0) * sun;
    float pud = smoothstep(0.68, 0.73, sn(vFl.xz * vec2(0.17, 0.25) + vec2(3.0, 7.0)) * 0.78 + sn(vFl.xz * 0.9) * 0.22);
    if (pud > 0.0) {
      vec3 water = outgoingLight * 0.62 + vec3(0.07, 0.06, 0.16) * fr;
      for (int i = 0; i < 4; i++) water += vec3(1.3, 1.05, 0.7) * pow(max(dot(r, normalize(FL[i] - vFl)), 0.0), 700.0) * 2.0;
      water += mix(vec3(0.15, 0.95, 0.55), vec3(1.0, 0.25, 0.75), step(0.0, r.x)) * 0.14 * smoothstep(0.55, 0.8, sn(vec2(r.x / max(r.y, 0.1) * 3.0, 1.0)));
      if (uReflK > 0.0) { vec3 rf = mirror(0.0); water = mix(water, rf, uReflK * 0.55 * smoothstep(0.02, 0.25, max(rf.r, max(rf.g, rf.b)))); }
      outgoingLight = mix(outgoingLight, water, pud * 0.85);
    }
    // The two signs lying long in the wet paint: the deli's yellow on the left, HOT SLICE's red on the right. Never
    // over a painted line.
    float x1 = vFl.x + sin(vFl.z * 0.45) * 0.4;
    float left = exp(-pow((x1 + 19.0) / 1.7, 2.0)) + 0.6 * exp(-pow((x1 + 12.5) / 0.9, 2.0));
    float right = exp(-pow((x1 - 17.0) / 1.7, 2.0)) + 0.6 * exp(-pow((x1 - 23.5) / 0.9, 2.0));
    float broke = 0.45 + 0.55 * sn(vec2(vFl.x * 0.5, vFl.z * 1.3));
    float chalk = smoothstep(0.3, 0.55, dot(paint, vec3(0.299, 0.587, 0.114)));
    float reach = smoothstep(-40.0, -4.0, e) * 0.7 + 0.3;
    outgoingLight += (vec3(1.0, 0.62, 0.08) * left + vec3(1.0, 0.07, 0.04) * right) * 0.3 * broke * reach * (1.0 - chalk);
  }
`;
const groundBody = (lite: boolean, warm = false) => `
  // Where this is: feet past the baseline (e), and outside the fence or not.
  float e = abs(vFl.z - 47.0) - 47.0;
  float ax = abs(vFl.x);
  bool inPaint = ax < 35.0 && e < 11.0;
  if (!inPaint) {
    wet = 0.3;
    // The pavement round the cage, the street across, the far pavement, the street running away.
    vec3 walk = vec3(0.2, 0.2, 0.3);
    vec3 road = vec3(0.075, 0.08, 0.14);
    paint = walk;
    if (e > ${CURB}.0 && e < ${FAR}.0) paint = road;
    if (e >= ${FAR}.0 && ax < ${GAP - 6}.0) paint = road;
    if (e <= ${CURB}.0 && ax > 46.0) paint = road;
    // The curb's pale edge, and a worn middle line on the cross street.
    float curb = 1.0 - smoothstep(0.0, 0.35, min(abs(e - ${CURB}.0), abs(e - ${FAR}.0)));
    paint = mix(paint, vec3(0.34, 0.34, 0.44), curb * step(${CURB - 1}.0, e) * (1.0 - step(${FAR}.0, e) * step(ax, ${GAP - 6}.0)));
    float dash = step(0.5, fract(vFl.x / 14.0)) * (1.0 - smoothstep(0.25, 0.45, abs(e - ${(CURB + FAR) / 2}.0)));
    paint = mix(paint, vec3(0.5, 0.42, 0.2), dash * 0.7);
    if (paint.r < 0.1) wet = 0.75;
  }
  // Four floodlights; the middle of the court gets a little of each.
  float lamps = 0.0;
  ${lite ? "" : "float streak = 0.0; vec3 r = reflect(-v, vec3(0.0, 1.0, 0.0)); r.y = max(r.y, 0.03);"}
  for (int i = 0; i < 4; i++) {
    vec3 d = FL[i] - vFl;
    float q = dot(d, d);
    ${lite ? "" : "streak += pow(max(dot(r, d / sqrt(q)), 0.0), 120.0) + 0.3 * pow(max(dot(r, d / sqrt(q)), 0.0), 14.0);"}
  }
  float far = length((vFl.xz - uPlay) * vec2(1.0, 0.86));
  float pool = 1.0 - smoothstep(4.0, 34.0, far);
  // (The stone catches the light unevenly: fine tooth near by, gone before it can crawl far off.)
  float pz = 47.0 - abs(vFl.z - 47.0);
  for (int i = 0; i < 3; i++) lamps = max(lamps, 1.0 - smoothstep(0.3, 1.0, length((vec2(vFl.x, pz) - POOL[i].xy) * vec2(1.0, 1.15)) / POOL[i].z));
  vec2 gp = vFl.xz * 17.0;
  vec2 gi = floor(gp), gf = smoothstep(0.0, 1.0, fract(gp));
  #define GRIT(o) fract(sin(dot(gi + o, vec2(12.9898, 78.233))) * 43758.5453)
  float tooth = mix(mix(GRIT(vec2(0.0, 0.0)), GRIT(vec2(1.0, 0.0)), gf.x), mix(GRIT(vec2(0.0, 1.0)), GRIT(vec2(1.0, 1.0)), gf.x), gf.y) - 0.5;
  tooth *= clamp(1.3 - length(fwidth(gp)) * 1.1, 0.0, 1.0) * smoothstep(-4.0, 30.0, pz);
  float on = 0.13 + 1.08 * lamps + 0.08 * pool;
  paint *= 1.0 + tooth * 0.12;
  vec3 shade = vec3(0.045, 0.062, 0.15);
  // (A squad on fire: the whole court goes to embers, breathing.)
  float ember = uFire * (0.75 + 0.25 * sin(uT * 5.0));
  vec3 lit = shade + mix(${warm ? "vec3(1.66, 1.06, 0.52)" : "vec3(1.56, 1.14, 0.7)"}, vec3(1.55, 0.58, 0.26), ember * 0.6) * on;
  outgoingLight = paint * mix(shade * 0.8 + lit * 0.12, lit, sun) * uCourt;
  // What glows near it: the boss's board and banner on the fence, the shop windows on the far pavement.
  float atFence = exp(-abs(e - ${FEN_Z}.0) * 0.2) * smoothstep(34.0, 10.0, ax) * step(8.0, ax);
  outgoingLight += (paint + 0.03) * uBoss * atFence * (0.5 + uLoud * 0.5);
  float atShops = exp(-max(${SHOPS}.0 - e, 0.0) * 0.14) * step(${GAP}.0, ax) * step(e, ${SHOPS}.0);
  outgoingLight += (paint + 0.02) * vec3(1.0, 0.66, 0.3) * atShops * 0.9;
  // Wet blacktop: the lamps drawn out toward whoever is looking, the shops' light lying in the road, and the men
  // themselves upside down in the puddles.
  float fr = 0.16 + 0.84 * pow(1.0 - clamp(v.y, 0.0, 1.0), 3.0);
  ${
    lite
      ? ""
      : `float zr = r.z < 0.0 ? -${SHOPS}.0 : ${CT.len + SHOPS}.0;
  float run = (zr - vFl.z) / (abs(r.z) < 0.02 ? 0.02 : r.z);
  vec2 hit = vec2(vFl.x + r.x * run, r.y * run);
  float open = step(${GAP}.0, abs(hit.x)) * step(0.0, run);
  // (Drawn out long and broken up, the way light lies on a wet road.)
  float rip = 0.55 + 0.45 * sin(vFl.x * 1.9 + sin(vFl.z * 0.7) * 2.0);
  vec3 tube = mix(uNeon, vec3(1.0, 0.3, 0.6), 0.5 + 0.5 * sin(hit.x * 0.17)) * rip;
  vec3 sheen = vec3(1.0, 0.86, 0.6) * streak * 4.6 * uCourt * max(0.0, 1.0 + tooth * 1.3);
  sheen += vec3(1.0, 0.72, 0.36) * 0.7 * rip * open * smoothstep(0.5, 3.0, hit.y) * smoothstep(9.5, 5.0, hit.y);
  sheen += tube * 0.8 * open * smoothstep(8.5, 11.0, hit.y) * smoothstep(16.0, 12.0, hit.y);
  // The glow of the town at the end of the street.
  sheen += vec3(0.5, 0.2, 0.5) * 0.35 * (1.0 - open) * smoothstep(40.0, 0.0, hit.y);
  outgoingLight += sheen * fr * (0.2 + 0.8 * wet) * (0.45 + 0.55 * sun);`
  }
${lite ? "" : `  if (inPaint) {
    float damp = max(smoothstep(24.0, 8.0, pz), smoothstep(13.0, 23.0, ax)) * (0.65 + 0.35 * sin(vFl.x * 0.9 + sin(vFl.z * 0.55) * 2.4) * sin(vFl.z * 0.8 + 1.0));
    float zf = r.z < 0.0 ? -${FEN_Z}.0 : ${CT.len + FEN_Z}.0;
    float to = (zf - vFl.z) / (abs(r.z) < 0.02 ? 0.02 : r.z);
    vec2 at = vec2(vFl.x + r.x * to + sin(vFl.z * 3.1) * 0.5, r.y * to);
    float boards = smoothstep(10.0, 5.5, abs(abs(at.x) - 20.0)) * smoothstep(4.0, 8.0, at.y) * smoothstep(17.0, 12.0, at.y);
    float signs = smoothstep(11.0, 15.0, at.y) * smoothstep(30.0, 20.0, at.y) * smoothstep(5.0, 12.0, abs(at.x));
    vec3 ink = mix(vec3(0.15, 0.95, 0.55), vec3(1.0, 0.25, 0.75), step(0.0, at.x));
    ink = mix(ink, uNeon, step(24.0, abs(at.x)));
    outgoingLight += (vec3(1.0, 0.14, 0.08) * boards * 0.2 + ink * signs * 0.2) * damp;
  }`}
  if (uReflK > 0.0) {
    vec3 rf = mirror(1.0);
    outgoingLight = mix(outgoingLight, outgoingLight * 0.6 + min(rf, vec3(1.2)) * 0.85, uReflK * max(wet, inPaint ? 0.7 : 0.0) * (0.45 + fr * 0.6) * smoothstep(0.02, 0.3, max(rf.r, max(rf.g, rf.b))));
  }
  // Far ground goes to the night.
  float out2 = max(length(vFl.xz - vec2(0.0, 47.0)) - 70.0, 0.0);
  outgoingLight = mix(outgoingLight, vec3(${HAZE.r.toFixed(3)}, ${HAZE.g.toFixed(3)}, ${HAZE.b.toFixed(3)}) * 0.5, 1.0 - exp(-out2 * 0.0045));
`;

// ── the place ───────────────────────────────────────────────────────────────

class Cage extends Spot {
  private cn: Corner;
  private bk: Baker;
  private lampMat: THREE.MeshBasicMaterial[] = [];
  private people!: People;
  private air: THREE.Object3D[] = [];
  private train: THREE.Group | null = null;
  private trainT = 14;
  private board!: { cv: HTMLCanvasElement; t: THREE.CanvasTexture; m: THREE.MeshBasicMaterial };
  private call: { text: string; mine: boolean } | null = null;
  private callT = 0;
  private score = "";
  private pts: [number, number] = [0, 0];
  /** The fence when something big hits near it: how hard, and where. */
  private shake = {
    uShake: { value: 0 },
    uHit: { value: new THREE.Vector2(0, -FEN_Z) },
    uT: this.u.t,
  };
  private slam = 0;
  private fire = 0;
  /** How far his row has come (rowStep), and what follows from it: warmer lamps, and a place that never goes quite quiet. */
  private readonly step: 0 | 1 | 2 | 3;
  private readonly warm: boolean;
  private readonly buzz: number;
  private boardMesh: THREE.Mesh | null = null;
  /** The basket answers a big one too (the chain net whips): set by whoever made the hoops. */
  onBig: ((end: number) => void) | null = null;
  readonly ground = {
    uArc: this.arcU,
    uPlay: { value: new THREE.Vector2(0, 20) },
    uBoss: { value: new THREE.Color() },
    uNeon: { value: new THREE.Color() },
    uLoud: { value: 0 },
    uCourt: { value: 1 },
    uFire: { value: 0 },
    uT: this.u.t,
  };

  constructor(private readonly ctx: PlaceCtx) {
    super();
    const { k } = ctx;
    this.cn = cornerOf(ctx.kit.city + ctx.kit.name);
    this.step = rowStep(ctx.row);
    this.warm = this.step >= 2;
    this.buzz = [0, 0, 0.07, 0.12][this.step]!;
    const lamps: Lamp[] = [
      ...FLOODS.map((f): Lamp => ({ at: f, c: col(this.warm ? "#ffd294" : "#ffe0b0").multiplyScalar(1.5), r: 36 })),
      { at: [0, 3, 20], c: col("#b89a8a").multiplyScalar(0.55), r: 30 },
      { at: [0, 3, 74], c: col("#b89a8a").multiplyScalar(0.55), r: 30 },
    ];
    for (const z of [-1, 1]) {
      const zz = (d: number) => (z < 0 ? -d : CT.len + d);
      // The board and banner on the fence, the shops, the street lamps.
      lamps.push({
        at: [-20 * -z, 9, zz(FEN_Z + 2)],
        c: k.glow.clone().multiplyScalar(0.8),
        r: 13,
      });
      lamps.push({ at: [20 * -z, 9, zz(FEN_Z + 2)], c: k.glow.clone().multiplyScalar(0.5), r: 11 });
      for (const x of [-95, -65, -35, 35, 65, 95])
        lamps.push({ at: [x, 6, zz(SHOPS - 5)], c: col("#ffb060").multiplyScalar(0.9), r: 15 });
      for (const x of [-52, 52])
        lamps.push({ at: [x, 21, zz(CURB - 2)], c: col("#ff9a3c").multiplyScalar(1.3), r: 24 });
    }
    this.bk = new Baker({
      shade: col("#12122c"),
      top: col("#0c0c22"),
      lamps,
      haze: HAZE.clone().multiplyScalar(0.55),
      thick: six() ? 0.0018 : 0.0042,
      clear: 75,
    });
    this.ground.uBoss.value.copy(k.glow).multiplyScalar(0.55);
    this.ground.uNeon.value.copy(this.cn.neon);

    this.group.add(
      sky(
        {
          low: col("#47286a"),
          mid: col("#221b56"),
          high: col("#0a0a26"),
          orb: [-0.55, 0.42, -0.72],
          orbC: col("#cfd6ff").multiplyScalar(0.9),
          orbSize: 0.0016,
          stars: ctx.lite ? 0 : 0.8,
        },
        this.keep,
      ),
    );
    layGround(
      this.group,
      paintHalf(ctx),
      this.keep,
      ctx.aniso,
      ctx.shine,
      this.ground,
      GROUND_HEAD,
      six() && !ctx.lite ? groundBody(ctx.lite, this.warm).replace(LAST, SIX + LAST) : groundBody(ctx.lite, this.warm),
      `park-cage-ground${ctx.lite ? "-lite" : ""}${this.warm ? "-warm" : ""}${six() && !ctx.lite ? "-6" : ""}`,
    );
    this.city();
    this.fence();
    this.makeBoard();
    this.crowd();
    // (Only along the sides: behind a basket their hands would come up in front of the banner and the board.)
    this.people.u.hang.value.set(this.step === 3 ? 1 : 0, FEN_X);
    if (!ctx.lite) this.inTheAir();
  }

  private glowing(m: THREE.MeshBasicMaterial, k: number) {
    this.lampMat.push(m);
    m.userData["k"] = k;
    m.color.setScalar(this.ctx.bright ? k : 1);
    return m;
  }

  /** Everything built: curbs, cars, posts, bleachers, roofs in one draw; what glows in another; pictures in a third. */
  private city() {
    const { bk, ctx, cn } = this;
    const { k } = ctx;
    const hard = new Mass();
    const lamp = new Mass();
    const pics = new Sheet();
    const hot = new Sheet();
    const white = col("#ffffff");
    const steel = col("#59607e");

    for (const end of [0, 1]) {
      const E = end ? at(0, 0, CT.len, 0, Math.PI) : new THREE.Matrix4();
      const M = (x: number, y: number, z: number, rx = 0, ry = 0) =>
        E.clone().multiply(at(x, y, z, rx, ry));
      const P = (x: number, y: number, z: number): [number, number, number] =>
        end ? [-x, y, CT.len - z] : [x, y, z];
      const lit = (x: number, y: number, z: number, c = white, kk = 1) => {
        const [a, b, d] = P(x, y, z);
        return bk.at(c, a, b, d, 0, 0.2, end ? -1 : 1, kk);
      };
      const hazed = (x: number, z: number, kk = 1) => {
        const [a, , d] = P(x, 0, z);
        return bk.glow(white, a, d, kk);
      };
      const box = (
        m: Mass,
        w: number,
        h: number,
        d: number,
        c: THREE.Color,
        x: number,
        y: number,
        z: number,
        o: { r?: number; ry?: number; rx?: number; glow?: boolean } = {},
      ) =>
        m.add(chunk(w, h, d, o.r ?? 0.1), o.glow ? c : bk.lit(c), M(x, y, z, o.rx ?? 0, o.ry ?? 0));

      // Shop fronts on both corners, upper floors over them, and the roofs.
      const blocks = end ? [3, 2, 1, 0] : [0, 1, 2, 3];
      let n = 0;
      for (const side of [-1, 1]) {
        let x = side * GAP;
        for (let i = 0; i < 4; i++) {
          const w = 30;
          const x0 = side < 0 ? x - w : x;
          const tall = 30 + ((n * 7 + end * 3) % 4) * 9;
          const face = A.face((n + end) % 4);
          // (Only as much of the wall's picture as the building is tall, measured down from its cornice.)
          const cut: [number, number, number, number] = [
            face[0],
            face[3] - (face[3] - face[1]) * Math.min(1, tall / 44),
            face[2],
            face[3],
          ];
          const p0 = P(x0, 13, -SHOPS);
          const p1 = P(x0 + w, 13, -SHOPS);
          pics.put(
            p0,
            p1,
            tall,
            cut,
            lit(x0 + w / 2, 14, -SHOPS, white, 1.6),
            lit(x0 + w / 2, 13 + tall, -SHOPS, white, 1.6),
          );
          const shop = A.shop(blocks[(n + (side > 0 ? 2 : 0)) % 4]!);
          pics.put(
            P(x0, 0, -SHOPS + 0.4),
            P(x0 + w, 0, -SHOPS + 0.4),
            13,
            shop,
            hazed(x0 + w / 2, -SHOPS, 0.95),
          );
          // The awning stands out from the wall.
          box(
            hard,
            w - 1.4,
            0.35,
            3.2,
            col(SHOPS_ALL[cn.shops[blocks[(n + (side > 0 ? 2 : 0)) % 4]!]!]!.awn),
            x0 + w / 2,
            8.4,
            -SHOPS + 1.9,
            { rx: -0.3 },
          );
          // Roof and the side that shows down the street.
          box(hard, w, 0.8, 40, col("#1c1a3a"), x0 + w / 2, 13 + tall + 0.4, -SHOPS - 20);
          if (i === 0) {
            const zs = P(side * GAP, 0, -SHOPS);
            const ze = P(side * GAP, 0, -SHOPS - 40);
            const f2 = A.face((n + 1) % 4);
            const wallC = lit(side * (GAP - 2), 8, -SHOPS - 14, white, 1.1);
            if (side < 0 !== !!end)
              pics.put(zs, ze, 13 + tall, f2, wallC, wallC.clone().multiplyScalar(0.5));
            else pics.put(ze, zs, 13 + tall, f2, wallC, wallC.clone().multiplyScalar(0.5));
          }
          // A water tank on one roof in three.
          if ((n + cn.over) % 3 === 0) {
            hard.add(
              new THREE.CylinderGeometry(4.2, 4.2, 7, 10),
              bk.lit(col("#3a2f4a")),
              M(x0 + w * 0.6, 13 + tall + 9.5, -SHOPS - 12),
            );
            hard.add(
              new THREE.ConeGeometry(4.8, 2.6, 10),
              bk.lit(col("#2a2240")),
              M(x0 + w * 0.6, 13 + tall + 14.3, -SHOPS - 12),
            );
            for (const [dx, dz] of [
              [-3, -3],
              [3, -3],
              [-3, 3],
              [3, 3],
            ] as const)
              box(
                hard,
                0.5,
                6,
                0.5,
                col("#2a2240"),
                x0 + w * 0.6 + dx,
                13 + tall + 3,
                -SHOPS - 12 + dz,
              );
          }
          x += side * w;
          n++;
        }
      }
      // Down the street behind the basket: walls either side, signs out over the pavement, and the town at its end.
      for (const side of [-1, 1]) {
        for (let j = 0; j < 5; j++) {
          const z0 = -SHOPS - 40 - j * 60;
          const tall = 46 + ((j * 5 + end) % 3) * 16;
          const a = P(side * (GAP + 2 + (j % 2) * 3), 0, z0);
          const b = P(side * (GAP + 2 + (j % 2) * 3), 0, z0 - 60);
          const c0 = lit(side * GAP, 6, z0 - 30, white, 1.2);
          const f = A.face((j + (side > 0 ? 2 : 0)) % 4);
          if (side < 0 !== !!end) pics.put(a, b, tall, f, c0, c0.clone().multiplyScalar(0.6));
          else pics.put(b, a, tall, f, c0, c0.clone().multiplyScalar(0.6));
          // Its end, facing us.
          const w0 = P(side * (GAP + 2 + (j % 2) * 3), 0, z0);
          const w1 = P(side * (GAP + 62), 0, z0);
          pics.put(
            side < 0 ? w1 : w0,
            side < 0 ? w0 : w1,
            tall,
            A.face((j + 1) % 4),
            c0,
            c0.clone().multiplyScalar(0.55),
          );
        }
        [0, 1, 2].forEach((j) => {
          const z = -SHOPS - 18 - j * 46 - (side > 0 ? 20 : 0);
          const x0 = side * (GAP - 1.5 - 7);
          const s = A.sign((j + (side > 0 ? 1 : 0) + end) % 3);
          hot.put(
            P(Math.min(x0, x0 + side * 7), 15 + j * 3, z),
            P(Math.max(x0, x0 + side * 7), 15 + j * 3, z),
            5.2,
            s,
            hazed(x0, z, 1),
          );
        });
      }
      // The far town, a ring of roofs against the sky.
      for (let i = -6; i < 6; i++) {
        const a = P(i * 80, 0, -330 - Math.abs(i + 0.5) * 6);
        const b = P((i + 1) * 80, 0, -330 - Math.abs(i + 1.5) * 6);
        pics.put(
          a,
          b,
          62 + ((i * 7 + 70) % 3) * 14,
          A.skyline((i + 8) % 4),
          col("#ffffff").multiplyScalar(0.8),
        );
      }

      // The boss's mural on the corner across the street, washed by two lamps, and their sign on a roof.
      const mx = end ? 26 : -76;
      pics.put(
        P(mx, 14.5, -SHOPS + 0.5),
        P(mx + 50, 14.5, -SHOPS + 0.5),
        18.75,
        A.mural,
        lit(mx + 25, 30, -SHOPS, white, 2.2),
        lit(mx + 25, 30, -SHOPS, white, 1.7),
      );
      const wx = end ? -62 : 28;
      pics.put(
        P(wx, 14.5, -SHOPS + 0.5),
        P(wx + 30, 14.5, -SHOPS + 0.5),
        16.9,
        A.wall,
        lit(wx + 15, 30, -SHOPS, white, 2.1),
        lit(wx + 15, 30, -SHOPS, white, 1.6),
      );
      if (cn.over >= 1) {
        const bx = end ? -86 : 30;
        hot.put(
          P(bx, 62, -SHOPS - 6),
          P(bx + 52, 62, -SHOPS - 6),
          19.5,
          A.bill,
          hazed(bx, -SHOPS, 0.85),
        );
        for (const dx of [6, 46])
          box(hard, 0.8, 14, 0.8, col("#232044"), bx + dx, 55, -SHOPS - 6.6);
      }
      // Their banner hangs on the fence, left of the basket (a phone has the score up in that corner, and a banner needn't
      // be read); the board (its own picture) is on the right, where it is in the clear.
      pics.put(
        P(-27.5, 6.4, -FEN_Z + 0.25),
        P(-11.5, 6.4, -FEN_Z + 0.25),
        5.2,
        A.bill,
        lit(-19, 9, -FEN_Z + 1, white, 1.5),
      );

      // The curb and the far pavement are paint on the ground; what stands on them is here. Street lamps first.
      for (const x of [-52, 52]) {
        box(hard, 0.7, 22, 0.7, steel, x, 11, -CURB + 1.5);
        box(hard, 0.5, 0.5, 6, steel, x, 21.8, -CURB - 1.2);
        box(lamp, 1.5, 0.4, 2.6, col("#ffb060"), x, 21.4, -CURB - 3.4, { glow: true });
      }
      // A cart with a lantern, a hydrant, a bin, crates.
      box(hard, 6.2, 3.2, 3.2, col("#c8c2b8"), 17, 2.4, -17, { r: 0.4 });
      box(hard, 7.4, 0.3, 4.4, k.main, 17, 6.8, -17, { rx: 0.06 });
      for (const dx of [-3.2, 3.2]) box(hard, 0.22, 3, 0.22, steel, 17 + dx, 5.4, -15.4);
      hard.add(
        new THREE.CylinderGeometry(0.7, 0.7, 0.5, 8).rotateX(Math.PI / 2),
        bk.lit(col("#22223a")),
        M(15, 0.8, -15.4),
      );
      hard.add(
        new THREE.CylinderGeometry(0.7, 0.7, 0.5, 8).rotateX(Math.PI / 2),
        bk.lit(col("#22223a")),
        M(19, 0.8, -15.4),
      );
      box(lamp, 1.1, 0.9, 1.1, col("#ffd28a"), 17, 5.9, -16.2, { glow: true, r: 0.3 });
      hard.add(
        new THREE.CylinderGeometry(0.55, 0.7, 2.2, 8),
        bk.lit(col("#c2452f")),
        M(-8, 1.1, -CURB + 2.5),
      );
      hard.add(
        new THREE.SphereGeometry(0.62, 8, 5),
        bk.lit(col("#c2452f")),
        M(-8, 2.3, -CURB + 2.5),
      );
      hard.add(
        new THREE.CylinderGeometry(1.25, 1.05, 3.4, 10),
        bk.lit(col("#3c4a66")),
        M(-33, 1.7, -14),
      );
      box(hard, 2.4, 2, 2.4, col("#7a5a3a"), 31, 1, -14.5, { ry: 0.3 });
      box(hard, 2.2, 1.8, 2.2, col("#6a4c32"), 31.4, 2.9, -14.3, { ry: -0.2 });

      // Parked along the near curb: a van, a hatchback, a pickup. Rounded, fat, tail lights on.
      const car = (x: number, z: number, paint: string, kind: 0 | 1 | 2, ry = 0) => {
        const C = M(x, 0, z, 0, ry);
        const put = (
          m: Mass,
          g: THREE.BufferGeometry,
          c: THREE.Color,
          px: number,
          py: number,
          pz: number,
          glow = false,
        ) => m.add(g, glow ? c : bk.lit(c), C.clone().multiply(at(px, py, pz)));
        const body = col(paint);
        const dark = col("#141428");
        const glass = col("#2a3a6a");
        const [len, low, top, cabL, cabX] =
          kind === 0
            ? [17, 3.4, 3.2, 12.5, 1.6]
            : kind === 1
              ? [13.5, 2.5, 2.1, 7.2, 0.6]
              : [17.5, 2.7, 2.3, 5.6, -2.4];
        put(hard, chunk(len, low, 6.4, 0.7), body, 0, 1 + low / 2, 0);
        put(
          hard,
          chunk(cabL, top, 5.9, 0.75),
          mixed(body, white, 0.06),
          cabX,
          1 + low + top / 2 - 0.1,
          0,
        );
        // Windows down both sides and both ends.
        for (const s of [-1, 1])
          put(
            hard,
            chunk(cabL - 1.6, top - 0.9, 0.1, 0.4),
            glass,
            cabX,
            1 + low + top / 2,
            s * 2.98,
          );
        put(
          hard,
          chunk(0.1, top - 0.9, 5, 0.3),
          glass,
          cabX + cabL / 2 - 0.25,
          1 + low + top / 2,
          0,
        );
        put(
          hard,
          chunk(0.1, top - 0.9, 5, 0.3),
          glass,
          cabX - cabL / 2 + 0.25,
          1 + low + top / 2,
          0,
        );
        for (const wx of [-len / 2 + 3, len / 2 - 3])
          for (const s of [-1, 1])
            put(
              hard,
              new THREE.CylinderGeometry(1.35, 1.35, 0.9, 12).rotateX(Math.PI / 2),
              dark,
              wx,
              1.35,
              s * 2.9,
            );
        put(hard, chunk(len + 0.5, 0.6, 6.6, 0.25), dark, 0, 1.15, 0);
        for (const s of [-1, 1])
          put(
            lamp,
            chunk(0.16, 0.5, 1.2, 0.15),
            col("#ff3a30"),
            -len / 2 - 0.05,
            1 + low * 0.7,
            s * 2.4,
            true,
          );
      };
      const colors = end ? ["#b8452f", "#3a6a8a", "#d8d2c2"] : ["#d8d2c2", "#b23a48", "#2f6f6a"];
      car(-27, -CURB - 4.2, colors[0]!, 0);
      car(-5, -CURB - 4.2, colors[1]!, 1);
      car(27, -CURB - 4.2, colors[2]!, 2);
      // Across the street, nose in.
      car(-34, -FAR + 4.4, "#4a4a7a", 1, Math.PI);
      car(40, -FAR + 4.4, "#8a8298", 2, Math.PI);

      // The line overhead: columns either side of the cross street and the deck they carry.
      if (cn.over !== 1) {
        for (let x = -150; x <= 150; x += 50) {
          if (Math.abs(x) < 20) continue;
          for (const z of [-CURB - 1.5, -FAR + 1.5])
            box(hard, 1.5, 24, 1.5, col("#2c3050"), x, 12, z, { r: 0.3 });
          box(hard, 1.5, 2, FAR - CURB - 3, col("#2c3050"), x, 23, -(CURB + FAR) / 2);
        }
        for (const z of [-CURB - 4, -FAR + 4]) box(hard, 320, 2.6, 1.2, col("#32365a"), 0, 25, z);
        box(hard, 320, 0.8, FAR - CURB - 10, col("#22244a"), 0, 26, -(CURB + FAR) / 2);
      }

      // The floodlight poles, with their heads.
      for (const s of [-1, 1]) {
        box(hard, 0.9, 34, 0.9, steel, s * FEN_X, 17, -FEN_Z, { r: 0.2 });
        box(hard, 5, 2.2, 1, col("#2a2d48"), s * (FEN_X - 1), 33.8, -FEN_Z + 0.8, {
          rx: 0.6,
          ry: -s * 0.5,
        });
        box(lamp, 4.4, 1.6, 0.3, col("#fff2d6"), s * (FEN_X - 1.2), 33.6, -FEN_Z + 1.3, {
          rx: 0.6,
          ry: -s * 0.5,
          glow: true,
        });
      }
    }

    // Fence posts and rails all the way round, the bleachers on the left, two benches on the right.
    const post = (x: number, z: number) =>
      hard.add(chunk(0.38, FEN_H, 0.38, 0.08), bk.lit(steel), at(x, FEN_H / 2, z));
    for (let x = -FEN_X; x <= FEN_X; x += 12) for (const z of [-FEN_Z, CT.len + FEN_Z]) post(x, z);
    for (let z = -FEN_Z + 11.4; z < CT.len + FEN_Z; z += 11.4)
      for (const x of [-FEN_X, FEN_X]) post(x, z);
    for (const y of [FEN_H, 0.5]) {
      for (const z of [-FEN_Z, CT.len + FEN_Z])
        hard.add(chunk(FEN_X * 2, 0.3, 0.3, 0.08), bk.lit(steel), at(0, y, z));
      for (const x of [-FEN_X, FEN_X])
        hard.add(chunk(0.3, 0.3, CT.len + FEN_Z * 2, 0.08), bk.lit(steel), at(x, y, CT.half));
    }
    const alu = col("#aab0c8");
    for (let r = 0; r < 3; r++) {
      const x = -30.3 - r * 2.1;
      hard.add(chunk(1.15, 0.2, 62, 0.06), bk.lit(alu), at(x, 1.45 + r * 1.25, CT.half));
      hard.add(
        chunk(1, 0.14, 62, 0.05),
        bk.lit(mixed(alu, NIGHT, 0.4)),
        at(x + 1.05, 0.1 + r * 1.25, CT.half),
      );
    }
    for (let z = 17; z <= 77; z += 10) {
      hard.add(chunk(6.4, 0.2, 0.2, 0.05), bk.lit(steel), at(-32.4, 2.2, z, 0, 0, -0.55));
      hard.add(chunk(0.2, 3.9, 0.2, 0.05), bk.lit(steel), at(-34.9, 1.95, z));
    }
    for (const z of [30, 64]) {
      hard.add(chunk(1.3, 0.2, 13, 0.06), bk.lit(col("#7a5a3a")), at(31.6, 1.5, z));
      hard.add(chunk(0.2, 1.3, 13, 0.06), bk.lit(col("#7a5a3a")), at(32.3, 2.4, z));
      for (const dz of [-5.6, 5.6])
        hard.add(chunk(1.2, 1.5, 0.3, 0.06), bk.lit(steel), at(31.7, 0.75, z + dz));
    }
    // A cooler between the benches, and a rack of balls.
    hard.add(
      new THREE.CylinderGeometry(0.9, 0.9, 2.2, 10),
      bk.lit(col("#e07a2a")),
      at(31.8, 2.3, CT.half),
    );
    hard.add(chunk(1.6, 1.2, 1.6, 0.1), bk.lit(steel), at(31.8, 0.6, CT.half));

    // Side streets: a long wall either side, far enough to be a shape.
    for (const s of [-1, 1]) {
      for (let j = 0; j < 4; j++) {
        const z0 = -30 + j * 40;
        const a: [number, number, number] = [s * 64, 0, s < 0 ? z0 + 40 : z0];
        const b: [number, number, number] = [s * 64, 0, s < 0 ? z0 : z0 + 40];
        const tall = 36 + ((j * 3 + (s > 0 ? 1 : 0)) % 3) * 10;
        const c0 = bk.at(white, s * 62, 8, z0 + 20, -s, 0.2, 0, 1.5);
        pics.put(a, b, tall, A.face((j + (s > 0 ? 1 : 3)) % 4), c0, c0.clone().multiplyScalar(0.6));
        const sh = A.shop((j + (s > 0 ? 0 : 2)) % 4);
        if (j % 2 === 0)
          pics.put(
            [s * 63.6, 0, s < 0 ? z0 + 35 : z0 + 5],
            [s * 63.6, 0, s < 0 ? z0 + 5 : z0 + 35],
            13,
            sh,
            bk.glow(white, s * 64, z0 + 20, 0.9),
          );
      }
    }

    const m1 = solid(hard, this.keep);
    const m2 = solid(lamp, this.keep);
    this.glowing(m2.material as THREE.MeshBasicMaterial, 1.9);
    const t = this.keep(glassOnly(new THREE.CanvasTexture(paintSheet(ctx, cn))));
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(4, ctx.aniso);
    const pm = this.keep(
      new THREE.MeshBasicMaterial({
        map: t,
        vertexColors: true,
        fog: false,
        alphaTest: 0.5,
        side: THREE.DoubleSide,
      }),
    );
    const m3 = new THREE.Mesh(this.keep(pics.build()), pm);
    const hm = this.glowing(
      this.keep(
        new THREE.MeshBasicMaterial({
          map: t,
          vertexColors: true,
          fog: false,
          side: THREE.DoubleSide,
        }),
      ),
      1.5,
    );
    const m4 = new THREE.Mesh(this.keep(hot.build()), hm);
    m3.frustumCulled = m4.frustumCulled = false;
    this.group.add(m1, m2, m3, m4);
  }

  /** Chain link: fat diamonds on four long sheets. Close to the lens it is not drawn, so it never crosses the play. */
  private fence() {
    const [cv, c] = canvas(128, 128);
    c.strokeStyle = "#c2c8e4";
    c.lineWidth = 9;
    c.lineCap = "round";
    c.beginPath();
    for (const [a, b, d, e] of [
      [-10, 54, 54, -10],
      [-10, 118, 118, -10],
      [10, 138, 138, 10],
      [74, 138, 138, 74],
      [-10, 74, 54, 138],
      [-10, 10, 118, 138],
      [10, -10, 138, 118],
      [74, -10, 138, 54],
    ] as const) {
      c.moveTo(a, b);
      c.lineTo(d, e);
    }
    c.stroke();
    const t = this.keep(glassOnly(new THREE.CanvasTexture(cv)));
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = Math.min(4, this.ctx.aniso);
    const s = new Sheet();
    const W = FEN_X * 2;
    const L = CT.len + FEN_Z * 2;
    const tone = (x: number, z: number) =>
      this.bk.at(col("#555a78"), x, 6, z, -Math.sign(x) * 0.5, 0.3, z < 47 ? 0.5 : -0.5, 1.6);
    const run = (a: [number, number, number], b: [number, number, number], len: number) => {
      // In pieces, so each takes the light where it stands.
      const n = Math.ceil(len / 6);
      for (let i = 0; i < n; i++) {
        const p = (u: number): [number, number, number] => [
          a[0] + (b[0] - a[0]) * u,
          0.5,
          a[2] + (b[2] - a[2]) * u,
        ];
        const [p0, p1] = [p(i / n), p((i + 1) / n)];
        const c0 = tone((p0[0] + p1[0]) / 2, (p0[2] + p1[2]) / 2);
        const H3 = (FEN_H - 0.5) / 3;
        for (let r = 0; r < 3; r++)
          s.put(
            [p0[0], 0.5 + r * H3, p0[2]],
            [p1[0], 0.5 + r * H3, p1[2]],
            H3,
            [
              (len * (i / n)) / 1.5,
              (r * H3) / 1.5,
              (len * ((i + 1) / n)) / 1.5,
              ((r + 1) * H3) / 1.5,
            ],
            c0.clone().multiplyScalar(0.8 + r * 0.067),
            c0.clone().multiplyScalar(0.867 + r * 0.067),
          );
      }
    };
    run([-FEN_X, 0, -FEN_Z], [FEN_X, 0, -FEN_Z], W);
    run([FEN_X, 0, CT.len + FEN_Z], [-FEN_X, 0, CT.len + FEN_Z], W);
    run([-FEN_X, 0, CT.len + FEN_Z], [-FEN_X, 0, -FEN_Z], L);
    run([FEN_X, 0, -FEN_Z], [FEN_X, 0, CT.len + FEN_Z], L);
    const m = this.keep(
      new THREE.MeshBasicMaterial({
        map: t,
        vertexColors: true,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        fog: false,
        side: THREE.DoubleSide,
      }),
    );
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.shake);
      sh.vertexShader = sh.vertexShader
        .replace(
          "#include <common>",
          "#include <common>\nvarying float vNear; uniform float uShake; uniform vec2 uHit; uniform float uT;",
        )
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          {
            // Hit: it rings out from where it was struck, most in the middle of its height, and dies away.
            float d = distance(position.xz, uHit);
            float a = uShake * exp(-d * 0.035) * sin(uT * 34.0 - d * 0.8) * 0.7 * smoothstep(0.5, 5.0, position.y) * (1.0 - 0.5 * smoothstep(8.0, 12.0, position.y));
            if (abs(position.x) > ${(FEN_X - 0.5).toFixed(1)}) transformed.x += a; else transformed.z += a;
          }`,
        )
        .replace("#include <project_vertex>", "#include <project_vertex>\nvNear = -mvPosition.z;");
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying float vNear;")
        .replace(
          "#include <opaque_fragment>",
          "diffuseColor.a *= smoothstep(14.0, 44.0, vNear);\n#include <opaque_fragment>",
        );
    };
    m.customProgramCacheKey = () => "park-cage-fence";
    const mesh = new THREE.Mesh(this.keep(s.build()), m);
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    this.group.add(mesh);
  }

  /** The board on the fence, right of each basket: whose court it is and the score, or the call of the moment. */
  private makeBoard() {
    const [cv] = canvas(512, 160);
    const t = this.keep(new THREE.CanvasTexture(cv));
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    const m = this.glowing(this.keep(new THREE.MeshBasicMaterial({ map: t, fog: false })), 1.25);
    this.board = { cv, t, m };
    const s = new Sheet();
    const one = col("#ffffff");
    s.put([11.5, 6.4, -FEN_Z + 0.3], [27.5, 6.4, -FEN_Z + 0.3], 5, [0, 0, 1, 1], one);
    s.put(
      [-11.5, 6.4, CT.len + FEN_Z - 0.3],
      [-27.5, 6.4, CT.len + FEN_Z - 0.3],
      5,
      [0, 0, 1, 1],
      one,
    );
    const mesh = (this.boardMesh = new THREE.Mesh(this.keep(s.build()), m));
    mesh.frustumCulled = false;
    // Its case, so it is a thing and not a picture.
    const cs = new Mass();
    for (const [x, z] of [
      [19.5, -FEN_Z + 0.05],
      [-19.5, CT.len + FEN_Z - 0.05],
    ] as const)
      cs.add(chunk(16.7, 5.7, 0.4, 0.3), this.bk.lit(col("#1a1838")), at(x, 8.9, z));
    this.group.add(solid(cs, this.keep), mesh);
    this.paintBoard();
  }
  private paintBoard() {
    const { cv, t } = this.board;
    const c = cv.getContext("2d")!;
    const { k, kit } = this.ctx;
    const ink = "#120f33";
    if (this.call) {
      const mine = this.call.mine;
      const g = c.createLinearGradient(0, 0, 0, 160);
      g.addColorStop(0, mine ? css(k.glow) : "#4a49a8");
      g.addColorStop(1, mine ? css(k.deep) : ink);
      c.fillStyle = g;
      c.fillRect(0, 0, 512, 160);
      speed(c, 0, 0, 512, 160, "rgba(255,255,255,0.14)", 60, 0.5);
      word(c, this.call.text, 256, 80, 104, mine ? css(k.letter) : "#ffffff", {
        max: 470,
        out: ink,
        outW: 0.2,
        drop: ink,
      });
    } else {
      c.fillStyle = ink;
      c.fillRect(0, 0, 512, 160);
      const g = c.createLinearGradient(0, 0, 0, 56);
      g.addColorStop(0, css(k.main));
      g.addColorStop(1, css(k.deep));
      c.fillStyle = g;
      c.fillRect(0, 0, 512, 56);
      word(c, kit.name.toUpperCase(), 256, 28, 38, css(k.letter), { max: 420 });
      // The score in bulbs, home on the left.
      word(c, String(this.pts[0]), 128, 108, 86, "#ffb52e", { max: 180, lean: 0 });
      word(c, String(this.pts[1]), 384, 108, 86, "#f2f0e6", { max: 180, lean: 0 });
      star(c, 256, 108, 20, css(this.cn.neon));
    }
    c.strokeStyle = "rgba(255,255,255,0.3)";
    c.lineWidth = 6;
    c.strokeRect(3, 3, 506, 154);
    t.needsUpdate = true;
  }

  private crowd() {
    const { ctx, step } = this;
    const base = roll(131);
    let rnd = base;
    const all: Person[] = [];
    const add = (
      x: number,
      y: number,
      z: number,
      turn: number,
      pose: 0 | 1 | 2 | 3,
      dim = 0.85,
      team = 0.16,
      far = false,
    ) => {
      const [shirt, legs] = dress(rnd, ctx.k.main, team, dim);
      all.push({
        x: x + (rnd() - 0.5) * 0.5,
        y,
        z: z + (rnd() - 0.5) * 0.5,
        turn: turn + (rnd() - 0.5) * 0.5,
        shirt,
        legs,
        k: 0.45 + rnd() * 0.55,
        pose,
        size: 0.8 + rnd() * 0.38,
        far,
      });
    };
    for (const end of [0, 1]) {
      const z = (d: number) => (end ? CT.len + d : -d);
      const turn = end ? Math.PI : 0;
      // On the fence behind the basket, a second row behind them, a few by the cars.
      for (let x = -33; x <= 33; x += 2.5) {
        if (rnd() < 0.12) continue;
        add(x, 0, z(FEN_Z + 1.5), turn, rnd() < 0.62 ? 2 : 0, 1.15, 0.24);
        if (rnd() < 0.45) add(x + 1.2, 0, z(FEN_Z + 4.6), turn, 0, 0.42, 0.3, true);
      }
      for (const x of [-21, -12, 3, 11, 22])
        add(x, 0, z(CURB - 2.5), turn + (rnd() - 0.5), 0, 0.34, 0.3, true);
    }
    // Along the right-hand fence, and on the bleachers on the left.
    for (let z = -4; z <= CT.len + 4; z += 3.1)
      if (rnd() > 0.2) add(FEN_X + 1.6, 0, z, -Math.PI / 2, rnd() < 0.6 ? 2 : 0);
    for (let r = 0; r < 3; r++)
      for (let z = 17.5; z <= 77; z += 2.35)
        // (From his sixth win in a row they are on their feet.)
        if (rnd() > 0.22) add(-30.3 - r * 2.1, 0.12 + r * 1.25, z, Math.PI / 2, step >= 2 ? 0 : 1, 0.9, 0.25);
    for (let z = -2; z <= CT.len + 2; z += 4.2)
      if (rnd() > 0.35) add(-FEN_X - 1.6, 0, z, Math.PI / 2, rnd() < 0.5 ? 2 : 0, 0.8, 0.3, true);
    // Whoever is waiting for next, on the two benches.
    for (const zc of [30, 64])
      for (let i = 0; i < 5; i++)
        if (i !== 2) add(31.4, 0.15, zc - 5 + i * 2.5, -Math.PI / 2, 1, 1, zc === 64 ? 1 : 0);
    // His row has got round: a second row behind the first at the fence, a head higher (on whatever they found: none of it is seen
    // behind the first row), most of them with a phone up. More of them at each step; whoever was there at one step is there at the next.
    // (Nobody new right behind a basket: the rim and the ball are read against what was always there. They are put on after everybody
    // else and dressed from a roll of their own, so the people the place always has stand where they stood, dressed as they were.)
    if (step) {
      const [share, film] = ([[0.6, 0.55], [0.8, 0.65], [1, 0.8]] as const)[step - 1]!;
      const who = roll(977);
      let n = 0;
      const more = (x: number, z: number, turn: number, part = 1) => {
        const here = who() < share * part;
        const up = who() < film;
        rnd = roll(3000 + n++);
        if (here) add(x, 1.3, z, turn, up ? 3 : 0, 0.85, 0.2, !up);
      };
      for (const end of [0, 1]) {
        const z = (d: number) => (end ? CT.len + d : -d);
        for (let x = -31.75; x <= 32; x += 2.5) if (Math.abs(x) > 7) more(x, z(FEN_Z + 3.3), end ? Math.PI : 0);
      }
      for (let z = -2.5; z <= CT.len + 4; z += 3.1) more(FEN_X + 3.4, z, -Math.PI / 2, 0.7);
      rnd = base;
    }
    this.people = new People(
      ctx.lite ? all.filter((_, i) => i % 2 === 0) : all,
      {
        // (Round 6: from one side, as the one floodlight would.)
        key: six() ? new THREE.Vector4(0.86, 0.42, 0.28, 0).normalize() : new THREE.Vector4(0, 16, CT.half, 1),
        keyC: col(this.warm ? "#ffc486" : "#ffd2a0").multiplyScalar(1.5),
        reach: 52,
        shade: col("#1a1a3c"),
        rim: mixed(ctx.k.glow, this.cn.neon, 0.5).multiplyScalar(0.8),
        haze: HAZE.clone().multiplyScalar(0.55),
        thick: six() ? 0.0018 : 0.0042,
      },
      this.keep,
      7,
      ctx.lite,
    );
    this.group.add(this.people.group);
  }

  /** Haze in the floodlights, steam off the road, a string of bulbs, halos on every lamp, and the train. */
  private inTheAir() {
    const { cn } = this;
    const beams = cones(
      FLOODS.map((f) => ({
        from: f,
        to: [f[0] * 0.3, 0, f[2] < 47 ? 20 : 74] as [number, number, number],
        r0: 1.4,
        r1: 20,
        c: col(this.warm ? "#ffd092" : "#ffdfae"),
      })),
      this.keep,
      this.u.t,
      0.34,
    );
    const list: Parameters<typeof dots>[0] = [];
    for (const f of FLOODS)
      list.push({
        at: [f[0] * 0.97, f[1] + 0.4, f[2] + (f[2] < 47 ? 1.4 : -1.4)],
        size: 15,
        kind: 0,
        c: col(this.warm ? "#ffd7a2" : "#ffe6c0").multiplyScalar(0.75),
      });
    for (const end of [0, 1]) {
      const z = (d: number) => (end ? CT.len + d : -d);
      for (const x of [-52, 52])
        list.push({
          at: [x, 21.2, z(CURB + 3.4)],
          size: 12,
          kind: 0,
          c: col("#ffa24a").multiplyScalar(0.7),
        });
      list.push({
        at: [end ? -17 : 17, 5.9, z(16.2)],
        size: 5,
        kind: 0,
        c: WARM.clone().multiplyScalar(0.8),
      });
      // Steam from two covers in the road.
      for (const [x, d] of [
        [-16, CURB + 13],
        [-29.5, FEN_Z + 7.5],
        [9, SHOPS + 16],
      ] as const)
        for (let i = 0; i < 12; i++)
          list.push({
            at: [end ? -x : x, 0.5, z(d)],
            size: 7,
            kind: 1,
            c: mixed(col("#8a7ab8"), cn.neon, 0.15).multiplyScalar(0.5),
            rise: 17,
          });
      // Bulbs on a wire from the fence to the lamp posts, sagging.
      for (const s of [-1, 1])
        for (let i = 0; i <= 12; i++) {
          const u = i / 12;
          list.push({
            at: [
              s * (FEN_X - u * 0) + s * u * 16,
              FEN_H + 1 + u * 8 - Math.sin(u * Math.PI) * 3.2,
              z(FEN_Z + u * (CURB - FEN_Z - 1.5)),
            ],
            size: 1.5,
            kind: 2,
            c: (i % 3 === 0 ? cn.neon : WARM).clone().multiplyScalar(0.9),
          });
        }
      for (let i = 0; i <= 16; i++) {
        const u = i / 16;
        list.push({
          at: [
            (end ? -1 : 1) * (-FEN_X + 8 + u * 22),
            FEN_H + 0.6 - Math.sin(u * Math.PI) * 1.6,
            z(FEN_Z + 0.4),
          ],
          size: 1.4,
          kind: 2,
          c: (i % 2 ? WARM : this.ctx.k.glow).clone().multiplyScalar(0.9),
        });
      }
    }
    const pts = dots(list, this.keep, this.u.t);
    this.air.push(beams, pts);
    this.group.add(beams, pts);

    if (cn.over !== 1) {
      // Four cars of lit windows that come through now and then, at both ends at once (only one end is ever seen).
      const m = new Mass();
      const g = new Mass();
      for (const z of [-(CURB + FAR) / 2, CT.len + (CURB + FAR) / 2])
        for (let i = 0; i < 4; i++) {
          const x = i * 56;
          m.add(chunk(54, 9.5, 9, 1.2), this.bk.lit(col("#5a6288"), 0.9), at(x, 31.6, z));
          for (let j = 0; j < 8; j++)
            for (const s of [-1, 1])
              g.add(
                chunk(4.4, 3.2, 0.1, 0.5),
                col(j % 4 === 3 ? "#9fd8ff" : "#ffe2a8"),
                at(x - 22.6 + j * 6.4, 32.8, z + s * 4.56),
              );
          g.add(chunk(54.2, 0.5, 9.1, 0.2), this.ctx.k.main, at(x, 29.4, z));
        }
      const tr = new THREE.Group();
      const lit = solid(g, this.keep);
      this.glowing(lit.material as THREE.MeshBasicMaterial, 1.5);
      tr.add(solid(m, this.keep), lit);
      tr.visible = false;
      this.train = tr;
      this.group.add(tr);
    }
  }

  // ── what the game tells it ────────────────────────────────────────────────

  override shout(text: string, mine = true) {
    this.call = { text, mine };
    this.callT = 2.4;
    if (/ON FIRE/.test(text)) this.fire = 10;
    const big = /DUNK|OOP|GLASS/.test(text);
    if (big || /BLOCK/.test(text)) {
      // The fence behind that basket takes it; a dunk whips the chains too and has the fence row climbing.
      this.slam = big ? 1 : 0.5;
      this.shake.uHit.value.set(0, this.end ? CT.len + FEN_Z : -FEN_Z);
      if (big) {
        this.onBig?.(this.end);
        this.hype = Math.max(this.hype, 1);
      }
    }
    this.paintBoard();
  }
  override setScore(home: number, away: number) {
    const s = `${home}|${away}`;
    if (s === this.score) return;
    this.score = s;
    this.pts = [home, away];
    if (!this.call) this.paintBoard();
  }

  protected live(dt: number, clock: number) {
    const g = this.ground;
    g.uPlay.value.set(this.ball.x * 0.5, this.ball.y);
    g.uLoud.value = this.u.loud.value;
    g.uCourt.value = 1 - this.mood.show * 0.7;
    const was = this.slam;
    this.slam = Math.max(0, this.slam - dt * 0.8);
    this.shake.uShake.value = this.slam * this.slam;
    this.fire = Math.max(0, this.fire - dt);
    this.heat += (Math.min(1, this.fire) - this.heat) * Math.min(1, dt * 2.5);
    g.uFire.value = this.heat;
    if (this.boardMesh)
      this.boardMesh.position.y = Math.sin(clock * 34) * 0.14 * this.shake.uShake.value;
    this.people.tick(clock, Math.max(this.u.loud.value, this.buzz), this.u.hush.value, was > 0.55 ? 1 : 0);
    if (this.callT > 0 && (this.callT -= dt) <= 0) {
      this.call = null;
      this.paintBoard();
    }
    // The board and every lamp jump with a big moment.
    if (this.ctx.bright) {
      const pulse = Math.min(1, this.callT) * (0.5 + 0.5 * Math.sin(clock * 15));
      for (const m of this.lampMat)
        m.color.setScalar((m.userData["k"] as number) * (1 + pulse * 0.2));
    }
    const tr = this.train;
    if (tr) {
      this.trainT -= dt;
      if (this.trainT < -7) this.trainT = 38 + ((clock * 7) % 20);
      tr.visible = this.trainT < 0;
      if (tr.visible) tr.position.x = -420 - this.trainT * 95;
    }
  }

  override noBeams() {
    for (const o of this.air) o.visible = false;
    if (this.train) this.train.visible = false;
    this.train = null;
  }
  override plain() {
    this.ctx.bright = false;
    for (const m of this.lampMat) m.color.setScalar(1);
  }
  override thin(part: number) {
    this.people.thin(part);
  }
}

export function make(ctx: PlaceCtx): Made {
  const spot = new Cage(ctx);
  const hoops = new Hoops(
    { kind: "street", main: ctx.k.main, trim: ctx.k.letter, net: "chain", shade: col("#1a1a3c") },
    ctx.keep,
  );
  spot.onBig = (end) => hoops.whip(end);
  return {
    spot,
    hoops,
    lights: {
      // (From his sixth win in a row the lamps are warmer, on the men too.)
      key: six()
        ? { c: rowStep(ctx.row) >= 2 ? "#ffb468" : "#ffc98a", i: 5.3, at: [34, 26, 12] }
        : { c: rowStep(ctx.row) >= 2 ? "#ffc482" : "#ffd9a4", i: 3.9, at: [24, 36, 15] },
      fixed: false,
      sky: { up: "#8f9cff", down: "#ffb27a", i: six() ? 0.85 : 1.1 },
      back: [
        { c: css(mixed(col("#bcd0ff"), spotNeon(ctx), 0.25)), i: 4.4, at: [-26, 24, -34] },
        { c: css(mixed(col("#ffd2f0"), ctx.k.glow, 0.25)), i: 3.4, at: [28, 20, -30] },
      ],
      fog: { c: HAZE.clone().multiplyScalar(0.5), near: 140, far: 520 },
      blob: { c: "#05040f", a: 0.86 },
      edge: [0.32, 0.4, 0.55],
    },
  };
}
const spotNeon = (ctx: PlaceCtx) => cornerOf(ctx.kit.city + ctx.kit.name).neon;
