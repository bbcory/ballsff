/**
 * City · the basketball part of town — its own pictures, one sheet: today's boss team on the mural wall, the gate's letters, the Cage's neon, the
 * Old Gym's front with its doors open, the chalk board, Shootaround's floor, the arena far off. The second sheet says what shines at night.
 */
import type { Atlas, UV } from "./corner-kit";
import { brick, CREAM, HAND, INK, joints, plaster, rr, SIGN, streaks, SUN, TEAL, text, TEXT, worn } from "./corner-paint";
import { word } from "@/components/park/courts/kit";

type C2 = CanvasRenderingContext2D;
/** Whose night it is: the team of the man he meets next at the Cage (hoops.ts says it before a street is built). Until then the second of the eight. */
export const BOSS = { name: "RIM RATTLERS", a: "#b3261e", b: "#1b1b1b" };

export interface Signs {
  boss: UV;
  hoops: UV;
  cage: UV;
  cageBoard: UV;
  gymWall: UV;
  gymDoors: UV;
  gymName: UV;
  gymBoard: UV;
  arch: UV;
  winner: UV;
  next: UV;
  shoot: UV;
  shootName: UV;
  drying: UV;
  asks: UV;
  arena: UV;
  streetA: UV;
  streetB: UV;
  tramHoops: UV;
  shutter: UV;
}

/** One of the five on the wall: from the waist up, arms folded or a ball on the hip. */
function boss(c: C2, x: number, y: number, s: number, skin: string, hair: string, num: string, k: number) {
  const out = (f: () => void, fill: string) => {
    c.beginPath();
    f();
    c.lineWidth = s * 0.05;
    c.strokeStyle = INK;
    c.stroke();
    c.fillStyle = fill;
    c.fill();
  };
  // Neck and shoulders, the shirt, the arms across it.
  out(() => c.rect(x - s * 0.11, y - s * 0.12, s * 0.22, s * 0.22), skin);
  out(() => {
    c.moveTo(x - s * 0.44, y + s * 0.2);
    c.quadraticCurveTo(x - s * 0.3, y + s * 0.03, x, y + s * 0.08);
    c.quadraticCurveTo(x + s * 0.3, y + s * 0.03, x + s * 0.44, y + s * 0.2);
    c.lineTo(x + s * 0.36, y + s * 1.2);
    c.lineTo(x - s * 0.36, y + s * 1.2);
    c.closePath();
  }, BOSS.a);
  for (const d of [-1, 1])
    out(() => {
      c.moveTo(x + d * s * 0.44, y + s * 0.18);
      c.quadraticCurveTo(x + d * s * 0.62, y + s * 0.42, x + d * s * 0.5, y + s * 0.66);
      c.lineTo(x - d * s * 0.16, y + s * (k % 2 ? 0.6 : 0.72));
      c.lineTo(x - d * s * 0.14, y + s * (k % 2 ? 0.48 : 0.6));
      c.lineTo(x + d * s * 0.32, y + s * 0.46);
      c.closePath();
    }, skin);
  text(c, num, x, y + s * 0.92, SIGN(s * 0.4), "#fff");
  // The head: hair or a band, brows, eyes that look down at the street.
  out(() => c.ellipse(x, y - s * 0.32, s * 0.19, s * 0.25, 0, 0, 7), skin);
  c.fillStyle = hair;
  c.beginPath();
  if (k === 1) c.ellipse(x, y - s * 0.5, s * 0.3, s * 0.2, 0, 0, 7);
  else if (k === 3) c.rect(x - s * 0.2, y - s * 0.46, s * 0.4, s * 0.07);
  else c.ellipse(x, y - s * 0.44, s * 0.2, s * 0.15, 0, Math.PI, 0);
  c.fill();
  // (One side of the face in shade, as a wall painter models it with a second tin.)
  c.fillStyle = "rgba(40,14,8,0.28)";
  c.beginPath();
  c.ellipse(x, y - s * 0.32, s * 0.19, s * 0.25, 0, -Math.PI / 2, Math.PI / 2);
  c.quadraticCurveTo(x + s * 0.07, y - s * 0.32, x, y - s * 0.57);
  c.fill();
  c.fillStyle = INK;
  for (const d of [-1, 1]) {
    c.save();
    c.translate(x + d * s * 0.08, y - s * 0.33);
    c.rotate(d * -0.3);
    c.fillRect(-s * 0.055, -s * 0.045, s * 0.11, s * 0.03);
    c.restore();
    c.fillRect(x + d * s * 0.08 - s * 0.022, y - s * 0.325, s * 0.044, s * 0.05);
  }
  c.fillRect(x - s * 0.06, y - s * 0.19, s * 0.12, s * 0.022);
}

const glows = (g: C2, x: number, y: number, w: number, h: number, a: number) => ((g.fillStyle = `rgba(255,255,255,${a})`), g.fillRect(x, y, w, h));

export function signs(a: Atlas): Signs {
  // 66 feet by 26: the whole side of a house.
  const bossWall = a.slot(1000, 392, (c, _g, w, h) => {
    brick(c, w, h, 41, [120, 62, 50], 6);
    c.save();
    c.globalAlpha = 0.93;
    // (A sunny wall, but for a team in orange or yellow a blue one: they have to stand out from it.)
    const [red, green] = [parseInt(BOSS.a.slice(1, 3), 16), parseInt(BOSS.a.slice(3, 5), 16)];
    const [base, ray, pale] = red > 170 && green > 80 ? ["#2a7f8a", "#1f6b78", "#4aa3a8"] : ["#e9b44a", "#e07a3a", "#efc25e"];
    c.fillStyle = base;
    c.fillRect(0, h * 0.06, w, h * 0.94);
    // Rays from behind them.
    for (let i = 0; i < 22; i += 1) {
      c.fillStyle = i % 2 ? ray : pale;
      c.beginPath();
      c.moveTo(w * 0.5, h * 1.05);
      c.lineTo(w * 0.5 + Math.cos(Math.PI * (1 + i / 22)) * w, h * 1.05 + Math.sin(Math.PI * (1 + i / 22)) * w);
      c.lineTo(w * 0.5 + Math.cos(Math.PI * (1 + (i + 1) / 22)) * w, h * 1.05 + Math.sin(Math.PI * (1 + (i + 1) / 22)) * w);
      c.fill();
    }
    c.restore();
    const five: [number, number, string, string, string, number][] = [[0.11, 176, "#8d5a3c", "#15110f", "3", 0], [0.3, 196, "#6f442d", "#15110f", "11", 1], [0.7, 196, "#c78d63", "#35231a", "8", 2], [0.89, 178, "#7a4a33", "#e9e4da", "24", 3], [0.5, 232, "#a87450", "#15110f", "1", 4]];
    for (const [x, s, skin, hair, num, k] of five) boss(c, w * x, h - s * 0.92, s, skin, hair, num, k);
    // Their name in a band over the heads, as the painter leaves it: a little uneven.
    c.fillStyle = BOSS.b;
    c.save();
    c.translate(w / 2, h * 0.17);
    c.rotate(-0.012);
    c.fillRect(-w * 0.47, -h * 0.12, w * 0.94, h * 0.23);
    word(c, BOSS.name, 0, 0, h * 0.2, "#fff", { out: BOSS.a, outW: 0.16 });
    c.restore();
    // Where the paint has come away: the bare brick, in a few ragged places.
    for (const [px, py, r] of [[0.06, 0.34, 30], [0.21, 0.62, 16], [0.42, 0.36, 13], [0.63, 0.4, 20], [0.8, 0.72, 14], [0.96, 0.42, 34], [0.56, 0.93, 22]] as const) {
      c.save();
      c.beginPath();
      for (let i = 0; i <= 11; i++) {
        const [a, k] = [(i / 11) * Math.PI * 2, r * (0.55 + (((i % 11) * 7 + r) % 9) / 14)];
        c.lineTo(w * px + Math.cos(a) * k * 1.3, h * py + Math.sin(a) * k);
      }
      c.clip();
      brick(c, w, h, 41, [120, 62, 50], 6);
      c.restore();
    }
    joints(c, w, h, 47);
    // (The mortar lines read through the paint: 0.7 feet a row on a wall 66 feet wide.)
    c.fillStyle = "rgba(34,16,10,0.3)";
    for (let y = 0, row = 0; y < h; y += 11, row++) {
      c.fillRect(0, y, w, 1.6);
      for (let x = (row % 2) * 13; x < w; x += 26) c.fillRect(x, y, 1.6, 11);
    }
    worn(c, w, h, 43, 0.9);
    streaks(c, 0, 0, w, 70, 45, 0.12);
  });
  const hoops = a.slot(480, 112, (c, g, w, h) => {
    c.fillStyle = "#1c2438";
    c.fillRect(0, 0, w, h);
    c.strokeStyle = "#e8532a";
    c.lineWidth = 6;
    c.strokeRect(5, 5, w - 10, h - 10);
    for (const x of [c, g]) {
      const ink = x === g ? "#fff" : CREAM;
      text(x, "H", w * 0.185, h * 0.55, SIGN(86), ink);
      text(x, "PS", w * 0.735, h * 0.55, SIGN(86), ink);
      // (The two O are a pair of balls.)
      for (const u of [0.34, 0.54]) {
        x.fillStyle = x === g ? "#fff" : "#e8803a";
        x.beginPath();
        x.arc(w * u, h * 0.5, 38, 0, 7);
        x.fill();
        x.strokeStyle = x === g ? "#444" : INK;
        x.lineWidth = 4;
        x.beginPath();
        x.moveTo(w * u - 38, h * 0.5);
        x.lineTo(w * u + 38, h * 0.5);
        x.moveTo(w * u, h * 0.5 - 38);
        x.lineTo(w * u, h * 0.5 + 38);
        x.stroke();
      }
    }
  });
  const cage = a.slot(420, 112, (c, g, w, h) => {
    c.fillStyle = "#14161f";
    c.fillRect(0, 0, w, h);
    for (const x of [c, g]) {
      x.lineJoin = "round";
      x.strokeStyle = x === g ? "#fff" : "#ff5a3c";
      x.lineWidth = 5;
      rr(x, 9, 9, w - 18, h - 18, 18);
      x.stroke();
      text(x, "THE CAGE", w / 2, h * 0.55, SIGN(76), x === g ? "#fff" : "#ffd9c4");
    }
  });
  const cageBoard = a.slot(300, 150, (c, g, w, h) => {
    c.fillStyle = BOSS.b;
    c.fillRect(0, 0, w, h);
    c.fillStyle = BOSS.a;
    c.fillRect(0, 0, w, 34);
    text(c, "TONIGHT AT THE CAGE", w / 2, 18, TEXT(21), "#fff");
    const [one = "", ...more] = BOSS.name.split(" ");
    text(c, one, w / 2, 66, HAND(48), "#fff", "center", w - 30);
    text(c, more.join(" "), w / 2, 114, HAND(48), "#fff", "center", w - 30);
    glows(g, 0, 0, w, h, 0.5);
  });
  // The Old Gym: brick with stone, tall arched windows with the light on inside.
  const gymWall = a.slot(400, 330, (c, g, w, h) => {
    brick(c, w, h, 61, [150, 78, 56], 7);
    c.fillStyle = "#d9cbb2";
    c.fillRect(0, h - 26, w, 26);
    c.fillRect(0, 0, w, 14);
    for (const x of [58, 232]) {
      for (const q of [c, g]) {
        q.fillStyle = q === c ? "#d9cbb2" : "#000";
        q.beginPath();
        q.moveTo(x - 9, 236);
        q.lineTo(x - 9, 108);
        q.arc(x + 55, 108, 64, Math.PI, 0);
        q.lineTo(x + 119, 236);
        q.fill();
        const gr = q.createLinearGradient(0, 50, 0, 230);
        gr.addColorStop(0, q === c ? "#e9c070" : "#fff");
        gr.addColorStop(1, q === c ? "#a8763c" : "#999");
        q.fillStyle = gr;
        q.beginPath();
        q.moveTo(x, 230);
        q.lineTo(x, 108);
        q.arc(x + 55, 108, 55, Math.PI, 0);
        q.lineTo(x + 110, 230);
        q.fill();
      }
      // (Bars, and the shapes of the stands behind the glass.)
      c.fillStyle = "rgba(80,48,26,0.5)";
      for (let i = 0; i < 6; i++) c.fillRect(x + 4 + i * 18, 196 - (i % 3) * 9, 13, 34 + (i % 3) * 9);
      c.fillStyle = "#3a2a22";
      for (let i = 1; i < 4; i++) c.fillRect(x + i * 27.5 - 1.5, 54, 3, 176);
      for (const y of [108, 150, 190]) c.fillRect(x, y, 110, 3);
      c.fillStyle = "#c9bba2";
      c.fillRect(x - 14, 232, 138, 10);
    }
    worn(c, w, h, 63, 0.8);
  });
  // The way in: both doors stand open, and one sees the floor, the far basket, the lamps.
  const gymDoors = a.slot(300, 270, (c, g, w, h) => {
    c.fillStyle = "#6b4526";
    c.fillRect(0, 0, w, h);
    const [x0, x1, y0, y1] = [96, 204, 96, 206];
    const face = (pts: [number, number][], fill: string, shine: number) => {
      for (const [q, f] of [[c, fill], [g, `rgb(${shine},${shine},${shine})`]] as const) {
        q.fillStyle = f;
        q.beginPath();
        pts.forEach(([x, y], i) => (i ? q.lineTo(x, y) : q.moveTo(x, y)));
        q.fill();
      }
    };
    face([[0, 0], [w, 0], [x1, y0], [x0, y0]], "#7d6242", 150);
    face([[0, 0], [x0, y0], [x0, y1], [0, h]], "#b98c52", 190);
    face([[w, 0], [x1, y0], [x1, y1], [w, h]], "#a87c46", 190);
    face([[0, h], [w, h], [x1, y1], [x0, y1]], "#e2ab62", 235);
    face([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], "#c79a5e", 215);
    // The lane on the floor, the wall pads, the backboard, a banner or two, the lamps in two rows.
    c.fillStyle = "#1f5f8f";
    c.beginPath();
    c.moveTo(134, y1);
    c.lineTo(166, y1);
    c.lineTo(196, h);
    c.lineTo(104, h);
    c.fill();
    c.fillStyle = "#1f5f8f";
    c.fillRect(x0, y1 - 26, x1 - x0, 26);
    c.fillStyle = "#fff";
    c.fillRect(134, 136, 32, 21);
    c.strokeStyle = "#e8532a";
    c.lineWidth = 2;
    c.strokeRect(144, 145, 12, 9);
    c.fillRect(145, 156, 10, 2);
    for (const [x, k] of [[106, "#b3261e"], [122, "#1f5f8f"], [174, "#e3b23c"], [190, "#2e8b57"]] as const) {
      c.fillStyle = k;
      c.fillRect(x - 6, 104, 12, 20);
    }
    for (let i = 0; i < 4; i++)
      for (const d of [-1, 1]) {
        const [y, dx, s] = [88 - i * 24, (24 + i * 24) * d, 4 + i * 3];
        for (const q of [c, g]) {
          q.fillStyle = "#fff";
          q.fillRect(150 + dx - s, y, s * 2, s * 0.7);
        }
      }
    // Two playing, one waiting.
    for (const [x, y, s, k] of [[120, 232, 1, "#b3261e"], [172, 224, 0.9, "#f4f4f0"], [226, 250, 1.25, "#27324f"]] as const) {
      c.fillStyle = "rgba(60,34,14,0.35)";
      c.beginPath();
      c.ellipse(x, y, 11 * s, 3 * s, 0, 0, 7);
      c.fill();
      c.fillStyle = "#20242c";
      c.fillRect(x - 5 * s, y - 22 * s, 4 * s, 22 * s);
      c.fillRect(x + 1 * s, y - 22 * s, 4 * s, 22 * s);
      c.fillStyle = k;
      c.fillRect(x - 7 * s, y - 42 * s, 14 * s, 22 * s);
      c.fillStyle = "#6f442d";
      c.beginPath();
      c.arc(x, y - 47 * s, 5.5 * s, 0, 7);
      c.fill();
    }
  });
  const gymName = a.slot(520, 72, (c, g, w, h) => {
    c.fillStyle = "#d9cbb2";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "rgba(90,70,50,0.35)";
    c.fillRect(0, h - 6, w, 6);
    text(c, "THE OLD GYM", w / 2, h * 0.54, SIGN(54), "#5a2f22");
    glows(g, 0, 0, w, h, 0.16);
  });
  // (In two lines for over the gym's door: in the ring an upright phone sees about 14 ft of the wall, up to 20 ft high.)
  const gymBoard = a.slot(352, 132, (c, g, w, h) => {
    c.fillStyle = "#d9cbb2";
    c.fillRect(0, 0, w, h);
    c.strokeStyle = "#5a2f22";
    c.lineWidth = 6;
    c.strokeRect(7, 7, w - 14, h - 14);
    text(c, "THE", w / 2, h * 0.29, SIGN(40), "#5a2f22");
    text(c, "OLD GYM", w / 2, h * 0.67, SIGN(64), "#5a2f22");
    glows(g, 0, 0, w, h, 0.16);
  });
  const arch = a.slot(64, 64, (c, _g, w, h) => {
    // The iron of the gate: painted, chipped.
    c.fillStyle = "#24506a";
    c.fillRect(0, 0, w, h);
    c.strokeStyle = "rgba(255,255,255,0.12)";
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(0, h);
    c.lineTo(w, 0);
    c.stroke();
    worn(c, w, h, 71, 0.7);
  });
  const winner = a.slot(150, 200, (c, _g, w, h) => {
    c.fillStyle = "#6d4a2c";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#25302c";
    c.fillRect(9, 9, w - 18, h - 18);
    text(c, "WINNER", w / 2, 38, HAND(30), "#f4f0e4");
    text(c, "STAYS", w / 2, 70, HAND(30), "#f4f0e4");
    text(c, "4", w / 2, 128, HAND(74), "#f0b84a");
    text(c, "in a row", w / 2, 178, TEXT(20), "#cfd8d2");
  });
  const next = a.slot(150, 90, (c, _g, w, h) => {
    c.fillStyle = CREAM;
    c.fillRect(0, 0, w, h);
    text(c, "GOT NEXT?", w / 2, 34, HAND(32), "#b3261e");
    text(c, "Sit here.", w / 2, 68, TEXT(22), INK);
  });
  // Shootaround: a small floor, one basket lit, a rack of balls.
  const shoot = a.slot(380, 210, (c, g, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, "#5d6a72");
    gr.addColorStop(0.62, "#93a0a4");
    gr.addColorStop(0.63, "#d39a58");
    gr.addColorStop(1, "#b67c40");
    c.fillStyle = gr;
    c.fillRect(0, 0, w, h);
    const lamp = g.createRadialGradient(w * 0.56, h * 0.42, 8, w * 0.56, h * 0.5, 170);
    lamp.addColorStop(0, "#fff");
    lamp.addColorStop(1, "#1a1a1a");
    g.fillStyle = lamp;
    g.fillRect(0, 0, w, h);
    c.fillStyle = "#1f8f95";
    c.beginPath();
    c.moveTo(w * 0.47, h * 0.66);
    c.lineTo(w * 0.65, h * 0.66);
    c.lineTo(w * 0.78, h);
    c.lineTo(w * 0.34, h);
    c.fill();
    c.fillStyle = "#fff";
    c.fillRect(w * 0.49, h * 0.22, w * 0.14, h * 0.17);
    c.strokeStyle = "#e8532a";
    c.lineWidth = 3;
    c.strokeRect(w * 0.535, h * 0.28, w * 0.05, h * 0.08);
    c.beginPath();
    c.ellipse(w * 0.56, h * 0.4, 13, 4, 0, 0, 7);
    c.stroke();
    c.fillStyle = "#3a3f48";
    c.fillRect(w * 0.555, h * 0.39, 3, h * 0.27);
    // The rack: three rows of balls.
    c.fillStyle = "#2b2f36";
    c.fillRect(30, h * 0.44, 92, 5);
    c.fillRect(30, h * 0.6, 92, 5);
    c.fillRect(30, h * 0.76, 92, 5);
    c.fillRect(28, h * 0.4, 5, h * 0.44);
    c.fillRect(119, h * 0.4, 5, h * 0.44);
    for (let i = 0; i < 12; i++) {
      c.fillStyle = i % 5 === 3 ? "#d9d2c0" : "#e08038";
      c.beginPath();
      c.arc(46 + (i % 4) * 21, h * (0.39 + Math.floor(i / 4) * 0.16), 9.5, 0, 7);
      c.fill();
      c.strokeStyle = "rgba(40,20,8,0.7)";
      c.lineWidth = 1.4;
      c.stroke();
    }
  });
  const shootName = a.slot(380, 56, (c, g, w, h) => {
    c.fillStyle = TEAL;
    c.fillRect(0, 0, w, h);
    for (const x of [c, g]) text(x, "SHOOTAROUND", w / 2, h * 0.55, SIGN(42), x === g ? "#fff" : CREAM);
  });
  const drying = a.slot(96, 64, (c, _g, w, h) => {
    c.fillStyle = "#fbf6e8";
    c.fillRect(0, 0, w, h);
    text(c, "FLOOR", w / 2, 22, HAND(24), INK);
    text(c, "DRYING", w / 2, 46, HAND(24), INK);
  });
  const asks = a.slot(200, 150, (c, g, w, h) => {
    c.fillStyle = "#24506a";
    c.fillRect(0, 0, w, h);
    c.strokeStyle = CREAM;
    c.lineWidth = 4;
    c.strokeRect(14, 14, w - 28, h - 28);
    c.beginPath();
    c.moveTo(w / 2, 14);
    c.lineTo(w / 2, h - 14);
    c.stroke();
    c.fillStyle = "#24506a";
    c.fillRect(w / 2 - 34, 30, 68, h - 60);
    text(c, "?", w / 2, h * 0.54, SIGN(88), SUN);
    glows(g, 0, 0, w, h, 0.25);
  });
  // Your team's arena: a long bowl of glass bands with its lights on.
  const arena = a.slot(512, 200, (c, g, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, "#dfe5ea");
    gr.addColorStop(0.3, "#8fa6b8");
    gr.addColorStop(1, "#5b6b7c");
    c.fillStyle = gr;
    c.fillRect(0, 0, w, h);
    for (let y = 52; y < h - 20; y += 34) {
      c.fillStyle = "#33485c";
      c.fillRect(0, y, w, 20);
      for (let x = 3; x < w; x += 13) {
        c.fillStyle = `rgba(255,226,170,${0.15 + ((x * 7 + y) % 11) * 0.03})`;
        c.fillRect(x, y + 2, 10, 16);
        if ((x * 5 + y * 3) % 7 < 5) glows(g, x, y + 2, 10, 16, 0.45 + ((x + y) % 5) * 0.1);
      }
    }
    c.fillStyle = "#1f8f95";
    c.fillRect(0, 18, w, 22);
    glows(g, 0, 18, w, 22, 0.9);
  });
  const plate = (name: string) =>
    a.slot(240, 56, (c, _g, w, h) => {
      c.fillStyle = "#1d5c48";
      rr(c, 0, 0, w, h, 6);
      c.fill();
      c.strokeStyle = "#f4f0e4";
      c.lineWidth = 3;
      c.strokeRect(5, 5, w - 10, h - 10);
      text(c, name, w / 2, h * 0.55, SIGN(34), "#f4f0e4");
    });
  const [streetA, streetB] = [plate("HOOPS ST"), plate("GYM ST")];
  const tramHoops = a.slot(200, 60, (c, g, w, h) => {
    c.fillStyle = TEAL;
    c.fillRect(0, 0, w, h);
    text(c, "RING LINE", w * 0.5, 17, TEXT(17), CREAM);
    text(c, "HOOPS", w * 0.5, 41, SIGN(30), "#fff");
    glows(g, 0, 0, w, h, 0.7);
  });
  const shutter = a.slot(240, 150, (c, _g, w, h) => {
    plaster(c, w, h, 81, "#c9a06a");
    c.fillStyle = TEAL;
    c.fillRect(16, 26, w - 32, h - 26);
    // Painted by somebody from the street: two bands of the sun, a ball, the name of the day the court fills.
    c.save();
    c.beginPath();
    c.rect(16, 26, w - 32, h - 26);
    c.clip();
    c.fillStyle = "#f0b84a";
    (c.beginPath(), c.moveTo(16, h), c.lineTo(110, 26), c.lineTo(146, 26), c.lineTo(52, h), c.fill());
    c.fillStyle = "#e8735a";
    (c.beginPath(), c.moveTo(58, h), c.lineTo(152, 26), c.lineTo(170, 26), c.lineTo(76, h), c.fill());
    c.fillStyle = "#e8803a";
    (c.beginPath(), c.arc(178, 82, 36, 0, 7), c.fill());
    c.strokeStyle = INK;
    c.lineWidth = 3;
    (c.beginPath(), c.moveTo(142, 82), c.lineTo(214, 82), c.moveTo(178, 46), c.lineTo(178, 118), c.stroke());
    for (const s of [-1, 1]) (c.beginPath(), c.moveTo(178 + s * 25, 56), c.quadraticCurveTo(178 + s * 4, 82, 178 + s * 25, 108), c.stroke());
    text(c, "RUN IT", 72, 52, SIGN(30), CREAM);
    text(c, "BACK", 72, 80, SIGN(30), CREAM);
    c.restore();
    for (let y = 26; y < h; y += 7) {
      c.fillStyle = "rgba(20,26,32,0.3)";
      c.fillRect(16, y, w - 32, 2);
    }
    worn(c, w, h, 83, 0.8);
  });
  return { boss: bossWall, hoops, cage, cageBoard, gymWall, gymDoors, gymName, gymBoard, arch, winner, next, shoot, shootName, drying, asks, arena, streetA, streetB, tramHoops, shutter };
}
