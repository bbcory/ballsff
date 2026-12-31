/** City · the football part: what is painted. The ground of Field Street, the cars' lot and the Lot, and the signs. */
import { Atlas, type UV } from "./corner-kit";
import type { Area } from "./corner-ground";
import { CORAL, CREAM, HAND, INK, joints, NAVY, rr, SAND, SIGN, streaks, SUN, TEAL, TEXT, text, worn, brick, plaster } from "./corner-paint";
import { CARS_AT, FIELD_ST, LOT_AT, RAMP, RING } from "./football-map";
import { roll } from "@/components/park/courts/kit";
import { pigskin, word, underfoot } from "./corner-road";
import { WALLS } from "./walls";
import { chalkPlays } from "./street-catch";
import { chalkFront } from "./street-front";

type C2 = CanvasRenderingContext2D;
/** What the ground's painting covers. */
export const FIELD_AREA: Area = { x0: -92, z0: -266, w: 372, d: 318 };
const [ROAD, WALK, PAINT] = ["#fff", "#a8a8a8", "#545454"];

/** The ground: second sheet as on Coral Street (white road, two thirds pavement, one third smooth paint). */
export function fieldGround(): Atlas {
  const a = new Atlas(2048, 2048);
  a.slot(2048, 2048, (c, g) => {
    const A = FIELD_AREA;
    const both = (f: (x: C2) => void) => (f(c), f(g));
    both((x) => (x.save(), x.setTransform(2048 / A.w, 0, 0, 2048 / A.d, -A.x0 * (2048 / A.w), -A.z0 * (2048 / A.d))));
    const area = (x0: number, z0: number, x1: number, z1: number, color: string, stuff: string) => {
      c.fillStyle = color;
      g.fillStyle = stuff;
      both((x) => x.fillRect(Math.min(x0, x1), Math.min(z0, z1), Math.abs(x1 - x0), Math.abs(z1 - z0)));
    };
    const rnd = roll(77);
    area(A.x0, A.z0, A.x0 + A.w, A.z0 + A.d, "#57514c", ROAD);
    // The road: warm grey, patched, a broken line down the middle.
    area(-FIELD_ST.road, A.z0, FIELD_ST.road, A.z0 + A.d, "#3f3937", ROAD);
    for (let i = 0; i < 34; i++) {
      const [x, z, w, d] = [-11 + rnd() * 20, A.z0 + rnd() * A.d, 2 + rnd() * 5, 2 + rnd() * 9];
      c.fillStyle = `rgba(${rnd() < 0.5 ? "30,30,36" : "120,116,112"},${0.06 + rnd() * 0.1})`;
      c.fillRect(x, z, w, d);
    }
    // Near enough to be looked at: gutters, patches, cracks, grit. Under every line and number.
    underfoot(c, roll(53), FIELD_ST.road, -215, 56);
    for (let z = 20; z > A.z0; z -= 14) if (Math.abs(z) > 6) area(-0.3, z, 0.3, z - 6, "#d9d3c2", PAINT);
    for (const s of [-1, 1]) area(s * 11.4, A.z0, s * 11.7, A.z0 + A.d, "#8f8a80", ROAD);
    // Under the gate: a goal line across the road, as wide as the uprights, and the ten beside it.
    area(-12, -1.4, 12, 1.4, "#efe8d6", PAINT);
    const big = (s: string, x: number, z: number, size: number, ink: string, turn = 0) =>
      both((k) => {
        k.save();
        k.translate(x, z);
        k.rotate(turn);
        k.fillStyle = k === c ? ink : PAINT;
        k.font = SIGN(size);
        k.textAlign = "center";
        k.textBaseline = "middle";
        k.fillText(s, 0, 0);
        k.restore();
      });
    // Yard numbers on the road, down to the Lot: ten, twenty, thirty.
    [["10", -34], ["20", -70], ["30", -100], ["40", -146], ["50", -184]].forEach(([s, z]) => {
      area(-12, (z as number) + 7, 12, (z as number) + 7.7, "rgba(239,232,214,0.85)", PAINT);
      big(s as string, 0, z as number, 9, "rgba(239,232,214,0.85)");
    });
    word(c, "FIELD ST", 0, -16, 19, 8);
    pigskin(c, 0, -52, 8.4);
    chalkPlays(c);
    chalkFront(c, "field");
    // Behind where one arrives (he stands at z 33), the lower half of an upright picture: the end of a playing field painted
    // on the tar, big enough for a phone. A yard line, its number, hash marks; an iron drain and leaves. Worn.
    c.fillStyle = "rgba(239,232,214,0.55)";
    c.fillRect(-11.4, 35, 22.8, 0.9);
    for (let z = 36.6; z <= 48; z += 1.8) for (const x of [-4.4, 4.8]) c.fillRect(x, z, 2.2, 0.55);
    big("40", 1.5, 39.8, 6, "rgba(239,232,214,0.5)");
    c.fillStyle = "#121014";
    c.fillRect(7.4, 29, 2.6, 3.6);
    c.fillStyle = "#6a635a";
    for (let i = 0; i < 6; i++) c.fillRect(7.7, 29.35 + i * 0.55, 2, 0.24);
    // The pavements.
    for (const [x0, x1] of [[-FIELD_ST.walk, -FIELD_ST.road], [FIELD_ST.road, FIELD_ST.walk + 1]] as const) area(x0, A.z0, x1, A.z0 + A.d, "#b9b1a2", WALK);
    // The pavements have been walked: the kerb painted in the club's colors by turns, slabs laid again darker,
    // iron covers, a ball stenciled where the crowd comes by.
    for (const s of WALLS ? [-1, 1] : []) {
      const kerb = s * FIELD_ST.road;
      for (let z = 38, i = 0; z > -110; z -= 3, i++) area(kerb, z, kerb + s * 0.8, z - 3, i % 2 ? "#d9a23c" : "#27466f", PAINT);
      for (let z = 30, i = 0; z > -110; z -= 17, i++) {
        const x = kerb + s * (2 + (i % 3));
        area(x, z, x + s * 4, z - 4.5, "rgba(84,76,66,0.6)", WALK);
        c.fillStyle = "#3a3634";
        (c.beginPath(), c.arc(kerb + s * 5.5, z - 9, 1.5, 0, 7), c.fill());
        c.strokeStyle = "#7d766a";
        c.lineWidth = 0.3;
        (c.beginPath(), c.arc(kerb + s * 5.5, z - 9, 1.0, 0, 7), c.stroke());
      }
    }
    for (const [x, z] of WALLS ? ([[-15.5, 14], [15.5, -4], [-15.5, -40]] as const) : []) pigskin(c, x, z, 2.4);
    // Grass behind the side's low fences (x0, z0, x1, z1), tufted, so it does not end in bare ground.
    for (const [x0, z0, x1, z1] of [[-92, -30, -58, -12], [-92, -118, -58, -98], [41, -58, 142, 24], [142.5, -214, 262, -58]] as const) {
      area(x0, z0, x1, z1, "#5d7a42", WALK);
      for (let i = Math.round((x1 - x0) * (z1 - z0) / 26); i > 0; i--) {
        c.fillStyle = `rgba(${rnd() < 0.5 ? "52,84,40" : "140,164,84"},${0.35 + rnd() * 0.35})`;
        c.beginPath();
        c.ellipse(x0 + rnd() * (x1 - x0), z0 + rnd() * (z1 - z0), 0.3 + rnd() * 0.9, 0.2 + rnd() * 0.6, rnd() * 3, 0, 7);
        c.fill();
      }
    }
    // The lot outside the Lot: old tarmac, bays in white, oil where cars have stood.
    area(CARS_AT.x0 - 2, CARS_AT.z0, CARS_AT.x1, CARS_AT.z1, "#57514c", ROAD);
    for (let z = CARS_AT.z1 - 4; z > CARS_AT.z0; z -= 13) area(CARS_AT.x0, z, CARS_AT.x0 + 18, z - 0.4, "#ddd6c6", PAINT);
    for (let x = -60; x < -24; x += 13) area(x, CARS_AT.z0, x + 0.4, CARS_AT.z0 + 18, "#ddd6c6", PAINT);
    for (let i = 0; i < 12; i++) {
      c.fillStyle = `rgba(24,22,26,${0.12 + rnd() * 0.16})`;
      c.beginPath();
      c.ellipse(CARS_AT.x0 + 6 + rnd() * 46, CARS_AT.z0 + 4 + rnd() * 60, 1 + rnd() * 2.4, 0.8 + rnd() * 1.6, rnd() * 3, 0, 7);
      c.fill();
    }
    // The Lot: football on tarmac. The old parking numbers show through; the field's lines are fresh over them.
    const L = LOT_AT;
    area(L.fence, L.z0, L.x1 + 6, L.z1, "#3f4350", ROAD);
    for (let k = 0; k < 14; k++) area(L.field.x0 - 6, L.z1 - 8 - k * 10.6, L.x1, L.z1 - 8.25 - k * 10.6, "rgba(196,190,176,0.2)", ROAD);
    const F = L.field;
    area(F.x0, F.z0, F.x1, F.z1, "#2c4a7c", PAINT);
    // (End zones across the short sides, a line each five yards of its seventy.)
    area(F.x0, F.z0, F.x1, F.z0 + 20, "#c8503f", PAINT);
    area(F.x0, F.z1 - 20, F.x1, F.z1, "#e6a93a", PAINT);
    for (let z = F.z0 + 20; z <= F.z1 - 19; z += 10) area(F.x0, z - 0.25, F.x1, z + 0.25, "#f1ead9", PAINT);
    for (const x of [F.x0, F.x1]) area(x - 0.5, F.z0, x + 0.5, F.z1, "#f1ead9", PAINT);
    for (const z of [F.z0, F.z1]) area(F.x0, z - 0.5, F.x1, z + 0.5, "#f1ead9", PAINT);
    for (let z = F.z0 + 22; z < F.z1 - 20; z += 2) for (const x of [F.x0 + 32, F.x1 - 32]) area(x - 1, z - 0.12, x + 1, z + 0.12, "#e9e2d0", PAINT);
    big("NIGHT", (F.x0 + F.x1) / 2, F.z0 + 10, 15, "#f1ead9");
    big("CLASS", (F.x0 + F.x1) / 2, F.z1 - 10, 15, "#1f2740");
    for (const [i, z] of [F.z0 + 40, F.z0 + 60, F.z0 + 80, F.z0 + 100].entries()) for (const x of [F.x0 + 14, F.x1 - 14]) big(["10", "20", "20", "10"][i]!, x, z, 9, "#f1ead9", x > 80 ? -Math.PI / 2 : Math.PI / 2);
    // Ramp Street, from the corner to the sea: its road, the pavements, the numbers one runs down past, and an arrow.
    {
      const [r0, r1] = RAMP.road, [w0, w1] = RAMP.walk, x1 = RAMP.x1;
      area(-12, w0, x1, w1, "#b9b1a2", WALK);
      area(-12, r0, x1, r1, "#3f3937", ROAD);
      area(-12, r1, 12, w1, "#3f3937", ROAD);
      for (let i = 0; i < 16; i++) {
        c.fillStyle = `rgba(${rnd() < 0.5 ? "30,30,36" : "120,116,112"},${0.06 + rnd() * 0.1})`;
        c.fillRect(20 + rnd() * 230, r0 + rnd() * 22, 3 + rnd() * 9, 2 + rnd() * 5);
      }
      for (let x = 34; x < x1 - 10; x += 14) area(x, -236.3, x + 6, -235.7, "#d9d3c2", PAINT);
      for (const z of [r0 + 0.4, r1 - 0.7]) area(24, z, x1, z + 0.3, "#8f8a80", ROAD);
      for (const [k, x] of [84, 132, 180, 228].entries()) {
        area(x - 9, r0, x - 8.3, r1, "rgba(239,232,214,0.85)", PAINT);
        big(["10", "20", "30", "40"][k]!, x, -236, 11, "rgba(239,232,214,0.85)", Math.PI / 2);
      }
      // The crossing at the corner: a hash of planks across Field Street.
      for (let x = -10.4; x < 11; x += 3) area(x, w1 - 0.6, x + 1.5, w1 - 6, "#e4dccb", PAINT);
      // Past the rail: sand.
      area(x1, A.z0, A.x0 + A.w, w1 + 60, "#e2cfa2", WALK);
    }
    // The ring before the gate.
    c.strokeStyle = "#f0b84a";
    g.strokeStyle = PAINT;
    both((x) => {
      x.lineWidth = 0.7;
      x.beginPath();
      x.arc(RING.x, RING.z, RING.r - 0.6, 0, 7);
      x.stroke();
    });
    // Wear: dust along the walls, tyre marks into the cars' lot.
    c.strokeStyle = "rgba(26,24,28,0.16)";
    c.lineWidth = 0.9;
    for (const o of [0, 5.2]) {
      c.beginPath();
      c.moveTo(-4, -44 - o);
      c.bezierCurveTo(-14, -56 - o, -22, -60 - o * 0.6, -40, -60 - o * 0.6);
      c.stroke();
    }
    both((x) => x.restore());
  });
  return a;
}

export interface FieldLooks {
  gate: UV;
  back: UV;
  lot: UV;
  board: UV;
  mural: UV;
  target: UV;
  plate: UV;
  tarp: UV;
  score: UV;
  banner: UV;
  gear: UV;
  roof: UV;
  sand: UV;
}
/** The signs of this part, on their own sheet. */
export function fieldSigns(a: Atlas): FieldLooks {
  const plate = (c: C2, w: number, h: number, ground: string, edge: string) => {
    c.fillStyle = ground;
    c.fillRect(0, 0, w, h);
    c.strokeStyle = edge;
    c.lineWidth = Math.max(3, h * 0.045);
    c.strokeRect(h * 0.07, h * 0.07, w - h * 0.14, h - h * 0.14);
  };
  const shine = (g: C2, w: number, h: number, k = 1) => {
    g.fillStyle = `rgba(255,255,255,${k})`;
    g.fillRect(0, 0, w, h);
  };
  /** A football lying across. */
  const ball = (c: C2, x: number, y: number, s: number, turn = -0.35) => {
    c.save();
    c.translate(x, y);
    c.rotate(turn);
    c.fillStyle = "#8a4a28";
    c.beginPath();
    c.moveTo(-s, 0);
    c.quadraticCurveTo(0, -s * 0.92, s, 0);
    c.quadraticCurveTo(0, s * 0.92, -s, 0);
    c.fill();
    c.strokeStyle = "#f6efe2";
    c.lineWidth = s * 0.07;
    c.beginPath();
    c.moveTo(-s * 0.34, 0);
    c.lineTo(s * 0.34, 0);
    for (let i = -2; i <= 2; i++) (c.moveTo(i * s * 0.14, -s * 0.12), c.lineTo(i * s * 0.14, s * 0.12));
    c.stroke();
    c.restore();
  };
  return {
    gate: a.slot(1000, 190, (c, g, w, h) => {
      plate(c, w, h, NAVY, SUN);
      text(c, "FIELD STREET", w * 0.5, h * 0.52, SIGN(118), CREAM);
      ball(c, w * 0.09, h * 0.5, 44);
      ball(c, w * 0.91, h * 0.5, 44, 0.35);
      worn(c, w, h, 5, 0.4);
      shine(g, w, h, 0.8);
    }),
    back: a.slot(780, 150, (c, g, w, h) => {
      plate(c, w, h, NAVY, SUN);
      text(c, "CORAL ST", w * 0.5, h * 0.54, SIGN(104), CREAM);
      shine(g, w, h, 0.8);
    }),
    lot: a.slot(760, 300, (c, g, w, h) => {
      plate(c, w, h, "#16203a", SUN);
      text(c, "THE LOT", w * 0.5, h * 0.56, SIGN(172), SUN);
      text(c, "FIVE ON FIVE  ·  ASPHALT", w * 0.5, h * 0.83, TEXT(44), CREAM);
      worn(c, w, h, 6, 0.4);
      // (After dark the letters shine, the board only a little.)
      shine(g, w, h, 0.14);
      text(g, "THE LOT", w * 0.5, h * 0.56, SIGN(172), "#fff");
      text(g, "FIVE ON FIVE  ·  ASPHALT", w * 0.5, h * 0.83, TEXT(44), "#fff");
    }),
    board: a.slot(300, 420, (c, g, w, h) => {
      c.fillStyle = "#1c2230";
      c.fillRect(0, 0, w, h);
      c.strokeStyle = "#8a6a45";
      c.lineWidth = 16;
      c.strokeRect(8, 8, w - 16, h - 16);
      text(c, "TONIGHT", w / 2, 96, HAND(66), SUN);
      text(c, "NIGHT CLASS", w / 2, 168, SIGN(50), CREAM);
      text(c, "UNDER THE", w / 2, 246, TEXT(34), CREAM);
      text(c, "LIGHTS", w / 2, 316, HAND(76), "#8fd0cc");
      text(c, "WHO'S GOT FIVE?", w / 2, 382, TEXT(28), CORAL);
      shine(g, w, h, 0.25);
    }),
    // The long wall across from the houses: a runner going clear, painted by many hands.
    mural: a.slot(1600, 300, (c, _g, w, h) => {
      brick(c, w, h, 31, [196, 178, 150]);
      const sky2 = c.createLinearGradient(0, 0, w, 0);
      [[0, "#f0b84a"], [0.35, "#e8735a"], [0.7, "#1f8f95"], [1, "#27324f"]].forEach(([k, v]) => sky2.addColorStop(k as number, v as string));
      c.globalAlpha = 0.86;
      c.fillStyle = sky2;
      c.fillRect(24, 22, w - 48, h - 44);
      c.globalAlpha = 1;
      c.strokeStyle = "rgba(246,239,226,0.55)";
      c.lineWidth = 5;
      for (let i = 0; i < 13; i++) (c.beginPath(), c.moveTo(60 + i * 122, h - 22), c.lineTo(120 + i * 122, h * 0.62), c.stroke());
      // (The runner, three times: starts, goes, is gone.)
      const runner = (x: number, s: number, ink: string, k: number) => {
        c.save();
        c.translate(x, h - 30);
        c.scale(s, s);
        c.rotate(0.2);
        c.fillStyle = ink;
        // (Two tones: its own shadow painted behind it, so it reads from across the street.)
        c.shadowColor = "#101830";
        c.shadowOffsetX = 14;
        c.shadowOffsetY = 6;
        // (Wide at the thigh, narrow at the ankle, as a man is: each piece a wedge between two round ends.)
        const part = (ax: number, ay: number, ra: number, bx: number, by: number, rb: number) => {
          const [dx, dy] = [bx - ax, by - ay], l = Math.hypot(dx, dy) || 1, [nx, ny] = [-dy / l, dx / l];
          c.beginPath();
          c.moveTo(ax + nx * ra, ay + ny * ra);
          c.lineTo(bx + nx * rb, by + ny * rb);
          c.lineTo(bx - nx * rb, by - ny * rb);
          c.lineTo(ax - nx * ra, ay - ny * ra);
          c.fill();
          for (const [x2, y2, r2] of [[ax, ay, ra], [bx, by, rb]] as const) (c.beginPath(), c.arc(x2, y2, r2, 0, 7), c.fill());
        };
        const [f, b] = [34 * k, 40 * k];
        part(0, -92, 17, f, -78, 13);
        part(f, -78, 12, f + 6, -36, 7);
        part(f + 6, -36, 7, f + 24, -32, 6);
        part(-2, -92, 17, -b * 0.6, -58, 12);
        part(-b * 0.6, -58, 11, -b * 1.5, -64, 7);
        part(-b * 1.5, -64, 7, -b * 1.62, -82, 5);
        part(0, -94, 17, 6, -146, 25);
        part(-10, -152, 13, -34, -126, 9);
        part(-34, -126, 9, -26, -98, 7);
        part(20, -150, 13, 40, -124, 9);
        part(40, -124, 9, 60, -142, 8);
        part(10, -160, 11, 14, -174, 10);
        c.beginPath();
        c.ellipse(17, -186, 17, 19, 0.2, 0, 7);
        c.fill();
        c.restore();
      };
      runner(620, 1.0, "#d9b98c", 0.7);
      runner(860, 1.12, "#ecd2ab", 0.9);
      runner(1130, 1.24, "#f6efe2", 1.1);
      ball(c, 1204, 118, 27, -0.5);
      text(c, "ROOM TO RUN", 200, 118, HAND(82), "#16203a", "left");
      // Built of big blocks, and the paint lies on them: every block a shade of its own, the joints deep with a lit lip under.
      const r3 = roll(67), [bw, bh] = [78, 50];
      for (let y = 0, row = 0; y < h; y += bh, row++)
        for (let x = row % 2 ? -bw / 2 : 0; x < w; x += bw) {
          const k = r3() - 0.5;
          c.fillStyle = k > 0 ? `rgba(255,244,222,${k * 0.3})` : `rgba(10,12,22,${-k * 0.34})`;
          c.fillRect(x, y, bw, bh);
          c.fillStyle = "rgba(14,14,24,0.6)";
          c.fillRect(x, y, bw, 5);
          c.fillRect(x, y, 5, bh);
          c.fillStyle = "rgba(255,240,215,0.22)";
          c.fillRect(x + 5, y + 5, bw - 5, 3);
        }
      // Bills pasted up and coming off: a corner of each has fallen forward and shows its pale back.
      for (const [x, y, ink, word] of [[330, 70, "#e8735a", "TRYOUTS"], [442, 96, "#f3e6cc", "FISH FRY"], [1330, 62, "#f0b84a", "SUNDAY"], [1442, 92, "#1f8f95", "GAME DAY"]] as const) {
        c.fillStyle = "rgba(10,10,18,0.35)";
        c.fillRect(x + 7, y + 9, 100, 140);
        c.fillStyle = ink;
        c.beginPath();
        (c.moveTo(x, y), c.lineTo(x + 100, y), c.lineTo(x + 100, y + 104), c.lineTo(x + 64, y + 140), c.lineTo(x, y + 140), c.fill());
        c.fillStyle = "#efe6d2";
        c.beginPath();
        (c.moveTo(x + 100, y + 104), c.lineTo(x + 64, y + 140), c.lineTo(x + 58, y + 96), c.fill());
        text(c, word, x + 50, y + 40, SIGN(30), "#16203a", "center", 88);
        c.fillStyle = "#16203a";
        for (let i = 0; i < 3; i++) c.fillRect(x + 14, y + 66 + i * 14, i === 2 ? 40 : 62, 5);
      }
      streaks(c, 30, 24, w - 60, 90, 9, 0.08);
      worn(c, w, h, 12, 0.7);
    }),
    // What the machine throws at, on the wall in the corner.
    target: a.slot(300, 300, (c, _g, w, h) => {
      plaster(c, w, h, 14, "#d9cdb8");
      [[130, CORAL], [98, CREAM], [66, TEAL], [32, SUN]].forEach(([r, v]) => ((c.fillStyle = v as string), c.beginPath(), c.arc(w / 2, h / 2, r as number, 0, 7), c.fill()));
      worn(c, w, h, 15, 1);
    }),
    plate: a.slot(170, 90, (c, _g, w, h) => {
      c.fillStyle = CREAM;
      rr(c, 2, 2, w - 4, h - 4, 12);
      c.fill();
      text(c, "1ST & 10", w / 2, h * 0.68, SIGN(44), NAVY);
    }),
    tarp: a.slot(64, 64, (c, _g, w, h) => {
      c.fillStyle = "#e9dcc0";
      c.fillRect(0, 0, w, h);
      c.fillStyle = CORAL;
      for (let i = 0; i < 4; i += 2) c.fillRect((i * w) / 4, 0, w / 4, h);
    }),
    // The old scoreboard over the tram's stop at the end.
    score: a.slot(700, 220, (c, g, w, h) => {
      plate(c, w, h, "#20242c", "#4a5160");
      text(c, "HOME", 120, 74, TEXT(40), CREAM);
      text(c, "GUEST", w - 130, 74, TEXT(40), CREAM);
      for (const [s, x] of [["21", 120], ["20", w - 130], ["0:07", w / 2]] as const) {
        text(c, s, x, 172, SIGN(100), "#ffb63d");
        text(g, s, x, 172, SIGN(100), "#fff");
      }
      text(c, "FOOTBALL", w / 2, 70, SIGN(52), SAND);
    }),
    // Over the garage's way up, and the board at the rail: places one can't go into yet.
    roof: a.slot(640, 150, (c, g, w, h) => {
      plate(c, w, h, "#27324f", SUN);
      text(c, "THE ROOF", w * 0.4, h * 0.7, SIGN(98), CREAM);
      c.strokeStyle = SUN;
      c.lineWidth = 13;
      c.beginPath();
      for (let i = 0; i <= 40; i++) {
        const k = i / 40, an = k * 11 - 1.4;
        c.lineTo(w * 0.84 + Math.cos(an) * (46 - k * 14), h * 0.76 - k * h * 0.5 + Math.sin(an) * 11);
      }
      c.stroke();
      shine(g, w, h, 0.12);
      text(g, "THE ROOF", w * 0.4, h * 0.7, SIGN(98), "#fff");
    }),
    sand: a.slot(420, 170, (c, _g, w, h) => {
      c.fillStyle = "#c9a06a";
      c.fillRect(0, 0, w, h);
      for (let i = 1; i < 4; i++) ((c.fillStyle = "rgba(70,44,20,0.28)"), c.fillRect(0, (i * h) / 4, w, 3));
      text(c, "THE SAND", w / 2, h * 0.52, HAND(76), "#27324f");
      text(c, "SHOES OFF. BALL UP.", w / 2, h * 0.84, TEXT(34), "#27324f");
      worn(c, w, h, 21, 0.8);
    }),
    // Over the counter in the long wall.
    gear: a.slot(620, 158, (c, g, w, h) => {
      plate(c, w, h, "#16203a", SUN);
      text(c, "GAME DAY GEAR", w * 0.5, h * 0.68, SIGN(86), CREAM);
      ball(c, w * 0.075, h * 0.5, 30), ball(c, w * 0.925, h * 0.5, 30, 0.35);
      worn(c, w, h, 8, 0.35);
      shine(g, w, h, 0.12);
      text(g, "GAME DAY GEAR", w * 0.5, h * 0.68, SIGN(86), "#fff");
    }),
    banner: a.slot(120, 300, (c, _g, w, h) => {
      c.fillStyle = TEAL;
      c.fillRect(0, 0, w, h);
      c.fillStyle = CREAM;
      c.fillRect(0, h - 40, w, 14);
      ball(c, w / 2, 96, 42);
      c.save();
      c.translate(w / 2 + 16, 236);
      c.rotate(-Math.PI / 2);
      text(c, "GO LONG", 0, 0, SIGN(48), CREAM, "left", 150);
      c.restore();
      c.fillStyle = INK;
      c.globalAlpha = 0.05;
      c.fillRect(0, 0, w, h);
      c.globalAlpha = 1;
    }),
  };
}
