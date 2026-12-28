/**
 * Park · courts — the Shore: courts on a promenade by the water, in full sun. Three on three against people, winner
 * stays. Sea-green paint with a coral lane, a low fence people lean on, palms, a white rail, then open water with
 * sails on it and a town across the bay. Everything the Cage isn't: bright, wide open, long shadows.
 * After dark (ctx.night) the same place under four floodlights: the moon on the water, lamps along the rail, windows lit in the town across.
 *
 * Scenery only. Draws: the ground and the water (2), everything built (1), people (3), the sky (1), each hoop (4).
 */
import * as THREE from "three";
import { CT } from "@/lib/rebuild/nba/play/court";
import { halfPaint, layGround, lines, six } from "./ground";
import { Hoops } from "./hoop";
import { Board } from "./board";
import {
  at,
  Baker,
  chunk,
  col,
  css,
  dress,
  finish,
  Mass,
  mixed,
  People,
  roll,
  sky,
  solid,
  speed,
  TAU,
  word,
  type Person,
} from "./kit";
import { Spot, type Made, type PlaceCtx } from "./spot";

/** The low fence, the rail at the water's edge, and where the water starts (feet past the baseline). */
const FEN = 10;
const RAIL = 30;
const SUN: [number, number, number] = [34, 62, 46];
const HAZE = col("#bfe2f6");
const CORAL = col("#ff6b4a");
const MOON: [number, number, number] = [-150, 150, -420];
const DARK = col("#17224a");
/** The floodlights by night: across, along (feet), and how high. */
const FLOODS = [[-37, 12], [37, 12], [-37, CT.len - 12], [37, CT.len - 12]] as const;
const TALL = 27;
const LAMP = new THREE.Color(2.6, 1.95, 1.05);

export const FINISH = finish({
  cool: "-0.012, 0.004, 0.03",
  warm: "0.02, 0.012, -0.012",
  edge: "0.62, 0.74, 0.95",
  edgeK: 0.45,
  sat: 1.16,
  punch: 0.3,
});

export const FINISH_NIGHT = finish({
  cool: "-0.012, -0.004, 0.036",
  warm: "0.022, 0.01, -0.012",
  edge: "0.2, 0.26, 0.5",
  edgeK: 0.7,
  sat: 1.14,
  punch: 0.28,
});

/** Wear: black sole marks where people stop and turn, chips out of the lines, cracks in the stone. */
function wear(h: ReturnType<typeof halfPaint>) {
  const { c, px, py, PX } = h;
  const q = roll(31);
  c.lineCap = "round";
  for (const [x, y, rx, ry, n] of [[25, 6, 8, 5, 46], [25, 19, 8, 3, 30], [8, 14, 6, 8, 16], [42, 14, 6, 8, 16], [25, 30, 14, 6, 18]] as const)
    for (let i = 0; i < n; i++) {
      const [X, Y, a] = [px(x + (q() - 0.5) * 2 * rx), py(y + (q() - 0.5) * 2 * ry), q() * TAU];
      c.strokeStyle = `rgba(14,32,52,${0.1 + q() * 0.16})`;
      c.lineWidth = (0.07 + q() * 0.14) * PX;
      c.beginPath();
      c.arc(X, Y, (0.4 + q() * 0.9) * PX, a, a + 0.5 + q() * 1.1);
      c.stroke();
    }
  // Chips: the paint under shows through the white.
  for (let i = 0; i < 260; i++) {
    const [x, y] = q() < 0.5 ? [q() < 0.5 ? 0 : CT.w, q() * CT.half] : [q() * CT.w, q() < 0.6 ? CT.ftY : 0];
    c.fillStyle = q() < 0.5 ? "rgba(18,128,142,0.85)" : "rgba(214,190,140,0.8)";
    c.beginPath();
    c.arc(px(x + (q() - 0.5) * 0.3), py(y + (q() - 0.5) * 0.3), (0.04 + q() * 0.11) * PX, 0, TAU);
    c.fill();
  }
  c.strokeStyle = "rgba(96,72,44,0.45)";
  c.lineWidth = 0.09 * PX;
  for (let i = 0; i < 16; i++) {
    let [x, y] = [-9 + q() * 68, -9 + q() * 7];
    if (i > 8) [x, y] = [q() < 0.5 ? -8 + q() * 5 : 53 + q() * 5, q() * 44];
    c.beginPath();
    c.moveTo(px(x), py(y));
    for (let k = 0; k < 4; k++) c.lineTo(px((x += (q() - 0.4) * 1.6)), py((y += (q() - 0.5) * 1.2)));
    c.stroke();
  }
}

function paintHalf(ctx: PlaceCtx): HTMLCanvasElement {
  const h = halfPaint(ctx.lite ? 12 : 24);
  const { c, px, py, PX, box } = h;
  const rnd = roll(19);
  // The promenade: pale warm stone in big squares.
  c.fillStyle = "#e9dcc0";
  c.fillRect(0, 0, h.cv.width, h.cv.height);
  for (let x = -10; x < 60; x += 5)
    for (let y = -11; y < 47; y += 5) {
      if (x >= 0 && x < 50 && y >= 0) continue;
      c.fillStyle = rnd() < 0.5 ? "rgba(255,255,255,0.1)" : "rgba(150,110,60,0.07)";
      box(x + 0.08, y + 0.08, x + 4.92, y + 4.92);
    }
  // A band of the coral round the court, then the court: deep sea green outside the line, lighter inside.
  c.fillStyle = css(CORAL);
  box(-2.2, -2.2, CT.w + 2.2, CT.half);
  c.fillStyle = "#12808e";
  box(0, 0, CT.w, CT.half);
  c.save();
  c.beginPath();
  h.inside();
  c.closePath();
  c.clip();
  const g = c.createLinearGradient(0, py(0), 0, py(30));
  g.addColorStop(0, "#2fb7b4");
  g.addColorStop(1, "#27a6a8");
  c.fillStyle = g;
  box(0, 0, CT.w, CT.half);
  // Waves across it, a shade lighter: the court's own mark.
  c.strokeStyle = "rgba(255,255,255,0.1)";
  c.lineWidth = 0.9 * PX;
  for (let y = 22; y < 44; y += 4.4) {
    c.beginPath();
    for (let x = 0; x <= 50; x += 1) c.lineTo(px(x), py(y + Math.sin(x * 0.42) * 1.1));
    c.stroke();
  }
  c.restore();
  const L0 = CT.rimX - CT.laneHalf;
  const L1 = CT.rimX + CT.laneHalf;
  const lane = c.createLinearGradient(0, py(0), 0, py(CT.ftY));
  lane.addColorStop(0, "#123f6e");
  lane.addColorStop(1, "#1a5a8c");
  c.fillStyle = lane;
  box(L0, 0, L1, CT.ftY);
  c.beginPath();
  c.arc(px(CT.rimX), py(CT.ftY), 6 * PX, 0, Math.PI);
  c.fill();
  c.beginPath();
  c.arc(px(CT.rimX), py(CT.half), 6 * PX, Math.PI, TAU);
  c.fillStyle = "#ffc23a";
  c.fill();
  c.save();
  c.beginPath();
  c.rect(px(L0), py(0), (L1 - L0) * PX, CT.ftY * PX);
  c.clip();
  speed(c, px(L0), py(8), (L1 - L0) * PX, 11 * PX, "rgba(255,255,255,0.07)", 4.4 * PX, 0.5);
  c.restore();
  // Sun and salt: the paint is paler where everybody plays, under the basket and at the line.
  for (const [x, y, rx, ry, a] of [
    [25, 6.5, 7.5, 4.6, 0.16],
    [25, 19.5, 6.5, 2.4, 0.14],
    [10, 14, 6, 7, 0.08],
    [40, 14, 6, 7, 0.08],
  ] as const) {
    const wg = c.createRadialGradient(px(x), py(y), 0, px(x), py(y), rx * PX);
    wg.addColorStop(0, `rgba(255,255,255,${a})`);
    wg.addColorStop(1, "rgba(255,255,255,0)");
    c.save();
    c.translate(0, py(y) * (1 - ry / rx));
    c.scale(1, ry / rx);
    c.fillStyle = wg;
    c.fillRect(px(x - rx), py(y) - rx * PX, rx * 2 * PX, rx * 2 * PX);
    c.restore();
  }
  c.strokeStyle = "#fffdf4";
  c.fillStyle = "#fffdf4";
  lines(h, 0.34);
  if (six()) wear(h);
  // Its name on the stone behind the basket.
  // Sand, blown in off the beach and lying in the corners and along the edges: real drifts, pale on top.
  const drift = (x: number, y: number, rx: number, ry: number, seed: number) => {
    const q = roll(seed);
    for (const [ink, k, blur] of [
      ["rgba(214,190,140,0.9)", 1, 0.3],
      ["#eadab4", 0.86, 0.22],
      ["#f6ead0", 0.5, 0.3],
    ] as const) {
      c.beginPath();
      for (let i = 0; i <= 16; i++) {
        const a = (i / 16) * TAU;
        const w = 0.72 + q() * 0.42;
        const [X, Y] = [
          px(x) + Math.cos(a) * rx * k * w * PX,
          py(y) + Math.sin(a) * ry * k * w * PX,
        ];
        if (i) c.lineTo(X, Y);
        else c.moveTo(X, Y);
      }
      c.closePath();
      c.filter = `blur(${blur * PX}px)`;
      c.fillStyle = ink;
      c.fill();
    }
    c.filter = "none";
  };
  drift(1.2, 1, 5.2, 2.6, 1);
  drift(49.4, 0.8, 4.6, 2.3, 2);
  drift(-1.4, 22, 2.2, 7, 3);
  drift(51.5, 33, 2.4, 8, 4);
  drift(15, -1.7, 6, 1.3, 5);
  drift(36, -1.8, 5, 1.2, 6);
  drift(2.5, 45, 4.4, 2.2, 7);
  word(c, "THE SHORE", px(CT.rimX - 15.8), py(-5.6), 3 * PX, "#12808e", { max: 16 * PX });
  word(c, "WINNER STAYS", px(CT.rimX + 15.8), py(-5.6), 3 * PX, css(CORAL), { max: 16 * PX });
  return h.cv;
}

const GROUND_HEAD = `uniform float uT; uniform vec2 uPlay;
  float sn(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    vec4 h = fract(sin(vec4(0.0, 1.0, 57.0, 58.0) + dot(i, vec2(1.0, 57.0))) * 43758.5453);
    return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y);
  }`;
export const GROUND_BODY = `
  float e = abs(vFl.z - 47.0) - 47.0;
  float ax = abs(vFl.x);
  bool inPaint = ax < 35.0 && e < 11.0;
  float sea = 0.0;
  if (!inPaint) {
    paint = vec3(0.82, 0.72, 0.52);
    // A strip of beach between the walk and the sea wall.
    if (e > 23.0 && e <= ${RAIL}.0) paint = vec3(0.95, 0.86, 0.64);
    // Grass either side, a second court beyond it, then the sea wall and the water.
    if (ax > 40.0 && ax < 52.0) paint = vec3(0.3, 0.62, 0.2);
    if (ax > 60.0 && ax < 110.0 && e < 0.0) paint = mix(vec3(0.07, 0.42, 0.5), vec3(1.0, 0.36, 0.22), step(abs(ax - 85.0), 8.0) * step(-19.0, e) + step(e, -75.0) * step(abs(ax - 85.0), 8.0));
    if (ax > 118.0) paint = vec3(0.3, 0.62, 0.2);
    if (e > ${RAIL}.0) sea = 1.0;
    // Sand has a grain and low dunes, and is dark and wet along the wall.
    if (sea < 0.5 && paint.r > 0.7) paint *= 0.8 + 0.26 * sn(vFl.xz * 0.16) + 0.14 * sn(vFl.xz * 1.7);
    if (e > 27.0 && e <= ${RAIL}.0) paint *= vec3(0.74, 0.7, 0.66);
  }
  vec3 shade = vec3(0.27, 0.36, 0.7);
  vec3 lit = vec3(1.12, 0.99, 0.79);
  // Shade under the palms along the sideline: the shape of the fronds, moving a little in the wind.
  float leaf = 0.0;
  for (int i = 0; i < 4; i++) {
    vec2 q = vFl.xz - vec2(19.0, -6.0 + float(i) * 33.0 + (i == 1 ? 2.5 : 0.0));
    float a = atan(q.y, q.x) + sin(uT * 0.7 + float(i) * 1.7) * 0.06;
    leaf = max(leaf, 1.0 - smoothstep(0.8, 1.0, length(q) / (7.5 + 4.2 * cos(a * 9.0 + float(i) * 2.0))));
  }
  // And of the palms behind both ends, thrown across the walk.
  for (int i = 0; i < 4; i++) {
    float side = i < 2 ? 1.0 : -1.0;
    vec2 q = vec2(vFl.x - side * (i < 2 ? 23.0 : 17.0), e - (i == 1 || i == 2 ? 17.0 : 6.0));
    float a = atan(q.y, q.x) + sin(uT * 0.6 + float(i) * 2.3) * 0.05;
    leaf = max(leaf, (1.0 - smoothstep(0.75, 1.0, length(q) / (5.5 + 3.4 * cos(a * 8.0 + float(i) * 1.3)))) * step(0.5, e));
  }
  sun *= 1.0 - 0.72 * leaf;
  outgoingLight = paint * mix(shade, lit, sun);
  // The court's own gloss: a little of the sky, and who stands on it.
  float fr = 0.03 + 0.5 * pow(1.0 - clamp(v.y, 0.0, 1.0), 3.0);
  if (inPaint) {
    outgoingLight += vec3(0.6, 0.8, 1.0) * fr * 0.5;
    if (uReflK > 0.0) outgoingLight = mix(outgoingLight, outgoingLight * 0.8 + mirror(2.0) * 0.5, uReflK * fr * 0.9);
  }
  if (sea > 0.5) {
    // Water: turquoise by the wall, deep blue further out, moving, with glitter in the sun's path and foam that rolls in.
    float d = e - ${RAIL}.0;
    vec3 w = mix(vec3(0.005, 0.46, 0.46), vec3(0.008, 0.17, 0.5), smoothstep(6.0, 110.0, d));
    float n1 = sn(vFl.xz * vec2(0.08, 0.2) + vec2(uT * 0.3, uT * 0.5));
    float n2 = sn(vFl.xz * vec2(0.22, 0.55) - vec2(uT * 0.55, uT * 0.1));
    w *= 0.72 + 0.56 * n1;
    w += vec3(0.08, 0.24, 0.22) * smoothstep(0.6, 0.85, n2) * exp(-d * 0.006);
    float path = exp(-pow((vFl.x - 14.0 - d * 0.25) / (22.0 + d * 0.3), 2.0));
    float glint = smoothstep(0.72, 0.9, sn(vFl.xz * vec2(0.8, 1.3) + uT * vec2(1.2, -0.8))) * smoothstep(0.35, 0.7, n2);
    w += vec3(1.5, 1.38, 1.0) * glint * (0.12 + path) * exp(-d * 0.004);
    float run = fract(d / 11.0 + uT * 0.11 + sn(vec2(vFl.x * 0.05, 3.0)) * 0.5);
    float lip = (1.0 - smoothstep(0.03, 0.12, abs(run - 0.5))) * clamp(1.0 - d / 30.0, 0.0, 1.0) * smoothstep(0.3, 0.6, sn(vFl.xz * 0.3 + uT * 0.2));
    float wall = smoothstep(4.0, 1.0, d - sn(vec2(vFl.x * 0.4 + uT, 1.0)) * 2.0);
    w = mix(w, vec3(1.05), clamp(lip + wall, 0.0, 1.0) * 0.9);
    w = mix(w, vec3(0.66, 0.86, 0.97), 1.0 - exp(-d * 0.0015));
    outgoingLight = w;
  }
  float out2 = max(length(vFl.xz - vec2(0.0, 47.0)) - 90.0, 0.0);
  outgoingLight = mix(outgoingLight, vec3(${HAZE.r.toFixed(3)}, ${HAZE.g.toFixed(3)}, ${HAZE.b.toFixed(3)}), (1.0 - exp(-out2 * 0.0016)) * 0.85);
`;

/** After dark: the floodlights' pool on the court and round it, the lamps by the rail, and the water black with the moon and the town's lights in it. */
export const NIGHT_BODY = GROUND_BODY.replace(/ {2}vec3 shade = [\s\S]*?mix\(shade, lit, sun\);\n/, `
  vec2 off = max(abs(vFl.xz - vec2(0.0, 47.0)) - vec2(25.0, 47.0), 0.0);
  float pool = (1.0 / (1.0 + dot(off, off) / 85.0)) * (0.7 + 0.3 * exp(-ax * ax / 420.0));
  vec2 post = vec2(ax - 44.0, e - 28.5);
  float walk = 1.0 / (1.0 + dot(post, post) / 90.0);
  outgoingLight = paint * (vec3(0.075, 0.1, 0.24) + vec3(0.72, 0.63, 0.47) * pool * mix(0.34, 1.0, sun) + vec3(0.9, 0.58, 0.28) * walk * 0.8);
`)
  .replace("outgoingLight += vec3(0.6, 0.8, 1.0) * fr * 0.5;", "outgoingLight += vec3(0.5, 0.62, 1.0) * fr * 0.22;")
  .replace(/ {4}vec3 w = mix[\s\S]*?outgoingLight = w;\n/, `
    vec3 w = mix(vec3(0.01, 0.045, 0.12), vec3(0.035, 0.085, 0.2), 1.0 - exp(-d * 0.006));
    float band = sin(vFl.x * 0.11 + sin(d * 0.07 + uT * 0.5) * 2.4 + uT * 0.35) * sin(d * 0.21 - uT * 0.8 + vFl.x * 0.03);
    w += vec3(0.03, 0.05, 0.1) * smoothstep(0.55, 0.75, band);
    float spark = step(0.8, fract(sin(dot(floor(vec2(vFl.x * 0.7, d * 0.3) + vec2(uT * 0.9, uT * 0.3)), vec2(12.9898, 78.233))) * 43758.5453));
    // The moon's path (only on its side of town), and long warm streaks under the lit town.
    float path = vFl.z < 0.0 ? exp(-pow((vFl.x + 0.357 * d + 4.0) / (7.0 + d * 0.09), 2.0)) : 0.0;
    w += vec3(0.62, 0.72, 0.95) * path * (0.16 + 0.5 * smoothstep(0.0, 0.7, band) + spark * 0.18);
    float town = smoothstep(0.62, 1.0, sin(vFl.x * 0.142) * sin(vFl.x * 0.067 + 1.3)) * smoothstep(60.0, 420.0, d);
    w += vec3(0.85, 0.5, 0.2) * town * (0.18 + 0.3 * smoothstep(0.2, 0.8, band));
    // The rail's lamps lie on the water by the wall.
    w += vec3(0.9, 0.55, 0.24) * exp(-pow((ax - 44.0) / 3.4, 2.0)) * exp(-d * 0.045) * (0.35 + 0.35 * band);
    w = mix(w, vec3(0.42, 0.5, 0.7), smoothstep(3.5, 0.0, d) * (0.25 + 0.2 * sin(vFl.x * 0.7 + uT * 1.4)));
    outgoingLight = w;
`)
  .replace(`vec3(${HAZE.r.toFixed(3)}, ${HAZE.g.toFixed(3)}, ${HAZE.b.toFixed(3)})`, `vec3(${DARK.r.toFixed(3)}, ${DARK.g.toFixed(3)}, ${DARK.b.toFixed(3)})`);

/** Where Round 6 goes in: the last line of either light (the haze). */
const LAST = "  float out2 = max(";
/** Day: the court's acrylic has a grain, the stone is speckled, and slow cloud shadows go over all of it and the sea. */
export const GROUND_SIX = GROUND_BODY.replace(LAST, `
  if (sea < 0.5) {
    float near = clamp(1.6 - distance(cameraPosition, vFl) / 90.0, 0.0, 1.0);
    if (ax < 25.0 && e < 0.0) {
      outgoingLight *= 1.0 + (sn(vFl.xz * 5.0) - 0.5) * 0.2 * near;
      vec2 hot = (vFl.xz - vec2(9.0, e < -28.0 ? vFl.z : 16.0)) / vec2(13.0, 17.0);
      outgoingLight += vec3(0.2, 0.15, 0.07) * exp(-dot(hot, hot)) * sun;
    } else {
      float g = sn(vFl.xz * 3.6);
      outgoingLight *= 1.0 + ((g - 0.5) * 0.16 - step(0.82, sn(vFl.xz * 7.0)) * 0.14) * near;
    }
  }
  // Three palms' shadows across the court, from the sun's side: the crown's ragged star and the trunk back to where it
  // stands. Kept off the paint under the rim, where the ball must read.
  float hz = 47.0 - abs(vFl.z - 47.0);
  float shadeP = 0.0;
  ${[[13.5, 31, 0.6], [-17, 22, 2.1], [20, 8, 4.0]].map(([x, z, t]) => `{ vec2 q = vec2(vFl.x, hz) - vec2(${x!.toFixed(1)}, ${z!.toFixed(1)}); float a = atan(q.y, q.x) + sin(uT * 0.6 + ${t!.toFixed(1)}) * 0.05;
    float crown = 1.0 - smoothstep(0.7, 1.06, length(q) / (5.0 + 3.6 * pow(abs(cos(a * 4.0 + ${t!.toFixed(1)})), 3.0)));
    vec2 b = vec2(26.0, 7.0); float u = clamp(dot(q, b) / dot(b, b), 0.0, 1.0);
    float trunk = (1.0 - smoothstep(0.5, 1.1, length(q - b * u))) * (0.8 + 0.2 * step(0.35, fract(u * 9.0)));
    shadeP = max(shadeP, max(crown, trunk)); }`).join("\n  ")}
  if (sea < 0.5) {
    float side = smoothstep(-30.0, 30.0, vFl.x);
    outgoingLight *= mix(vec3(0.9, 0.95, 1.07), vec3(1.17, 1.03, 0.8), side * (1.0 - shadeP));
    outgoingLight *= mix(vec3(1.0), vec3(0.6, 0.71, 0.96), shadeP * (inPaint && e < 0.0 ? 0.74 : 0.92));
    if (inPaint) outgoingLight *= 0.88 + 0.24 * sn(vFl.xz * 0.085 + 7.0);
  }
  float cloud = smoothstep(0.5, 0.74, sn(vFl.xz * 0.028 + uT * vec2(0.07, 0.03)));
  outgoingLight *= mix(vec3(1.0), vec3(0.72, 0.79, 0.99), cloud);
` + LAST);
/** Night: the floodlights and the rail's lamps stand in the floor, broken by its grain, and move as he does. */
export const NIGHT_SIX = NIGHT_BODY.replace(LAST, `
  if (sea > 0.5) {
    float d = e - ${RAIL}.0;
    outgoingLight *= 0.68;
    float path = vFl.z < 0.0 ? exp(-pow((vFl.x + 0.357 * d + 4.0) / (5.0 + d * 0.07), 2.0)) : 0.0;
    outgoingLight += vec3(0.78, 0.86, 1.0) * path * (0.22 + 0.55 * smoothstep(0.45, 0.85, sn(vFl.xz * vec2(0.14, 0.7) + uT * vec2(0.4, 0.9))));
  }
  if (sea < 0.5) {
    // Under the strings of lights: warm, one pool to a span.
    float under = exp(-pow((e - 11.5) / 4.6, 2.0)) * step(ax, 37.0);
    outgoingLight += paint * vec3(1.25, 0.72, 0.3) * under * (0.55 + 0.45 * cos(vFl.x * 0.37));
    if (inPaint && ax < 26.0 && e < 0.0) outgoingLight *= 1.1;
    outgoingLight *= 1.0 + (sn(vFl.xz * 5.0) - 0.5) * 0.18;
    vec3 r = vec3(-v.x, v.y, -v.z);
    vec2 rd = normalize(r.xz);
    float grain = 0.55 + 0.45 * sn(vFl.xz * vec2(2.6, 1.1));
    vec3 glow = vec3(0.0);
    ${FLOODS.map(([x, z]) => `{ vec3 l = normalize(vec3(${(x * 0.8).toFixed(1)}, ${TALL}.0, ${z.toFixed(1)}) - vFl); float a = max(dot(rd, normalize(l.xz)), 0.0); glow += vec3(1.0, 0.86, 0.62) * (pow(a, 900.0) * 0.55 + pow(a, 90.0) * 0.12) * exp(-pow((r.y - l.y) / 0.3, 2.0)); }`).join("\n    ")}
    {
      vec3 l = normalize(vec3(sign(vFl.x) * 44.0, 13.6, vFl.z < 47.0 ? -28.5 : ${(CT.len + 28.5).toFixed(1)}) - vFl);
      float a = max(dot(rd, normalize(l.xz)), 0.0);
      glow += vec3(1.0, 0.62, 0.28) * pow(a, 700.0) * 0.7 * exp(-pow((r.y - l.y) / 0.34, 2.0));
    }
    outgoingLight += glow * grain * (inPaint ? 1.0 : 0.45);
  }
` + LAST);

class Shore extends Spot {
  private people!: People;
  private board: Board;
  private fire = 0;
  /** Gulls off the sea wall: two pictures of the same flock, wings up and wings down. */
  private gulls: THREE.Mesh[] = [];
  private gullT = -1;
  /** The net answers a big one too: set by whoever made the hoops. */
  onBig: ((end: number) => void) | null = null;
  readonly ground = {
    uArc: this.arcU,
    uT: this.u.t,
    uPlay: { value: new THREE.Vector2(0, 20) },
  };

  constructor(private readonly ctx: PlaceCtx) {
    super();
    this.group.add(
      sky(
        ctx.night ? { low: col("#2a3a72"), mid: col("#16204e"), high: col("#070b22"), orb: MOON, orbC: col("#dfe8ff").multiplyScalar(1.1), orbSize: 0.0008, stars: ctx.lite ? 0 : 0.9 } : {
          low: col("#e6f3fb"),
          mid: col("#8fd0f8"),
          high: col("#2580e0"),
          orb: SUN,
          orbC: col("#fff4d0").multiplyScalar(1.6),
          orbSize: 0.0009,
          stars: 0,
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
      ctx.night ? (six() ? NIGHT_SIX : NIGHT_BODY) : six() ? GROUND_SIX : GROUND_BODY,
      `park-shore-ground${ctx.night ? "-night" : ""}${six() ? "-6" : ""}`,
      900,
    );
    this.built();
    this.board = new Board(
      {
        title: "THE SHORE",
        band: [CORAL, col("#d94a30")],
        letter: col("#fff6e4"),
        dark: "#103a58",
        home: "#ffc23a",
        away: "#f2f0e6",
        star: col("#2fb7b4"),
      },
      [
        { a: [11.5, 6.6, -FEN - 0.6], b: [25.5, 6.6, -FEN - 0.6], h: 4.3 },
        { a: [-11.5, 6.6, CT.len + FEN + 0.6], b: [-25.5, 6.6, CT.len + FEN + 0.6], h: 4.3 },
      ],
      this.keep,
    );
    this.group.add(this.board.mesh);
    // The flock that goes up off the wall at a dunk.
    const g = roll(55);
    const birds = Array.from(
      { length: 14 },
      () => [(g() - 0.5) * 44, g() * 5, (g() - 0.5) * 8, 0.8 + g() * 0.5] as const,
    );
    for (const wing of [0.9, -0.45]) {
      const fm = new Mass();
      const wc = col(ctx.night ? "#8b97b8" : "#f4f6fa");
      const tip = col(ctx.night ? "#4c5878" : "#aab4c4");
      for (const [bx, by, bz, k] of birds) {
        fm.add(new THREE.SphereGeometry(0.34 * k, 6, 4).scale(1, 0.8, 2.2), wc, at(bx, by, bz));
        for (const s of [-1, 1]) {
          const P = (dx: number, dy: number, dz: number) =>
            new THREE.Vector3(bx + s * dx * k, by + dy * k, bz + dz * k);
          fm.quad(P(0, 0, -0.4), P(0, 0, 0.5), P(2.6, wing, 0.2), P(2.4, wing, -0.5), wc, tip);
        }
      }
      const mesh = solid(fm, this.keep);
      mesh.visible = false;
      this.gulls.push(mesh);
      this.group.add(mesh);
    }
    this.crowd();
  }

  private built() {
    const night = !!this.ctx.night;
    const bk = new Baker(night ? {
      shade: col("#1c2450"),
      top: col("#121a40"),
      sun: { from: MOON, c: col("#5a74b8").multiplyScalar(0.5) },
      lamps: [
        ...FLOODS.map(([x, z]) => ({ at: [x * 0.8, TALL, z] as [number, number, number], c: col("#ffe6bd").multiplyScalar(0.62), r: 24 })),
        ...[-28.5, CT.len + 28.5].flatMap((z) => [-44, 44].map((x) => ({ at: [x, 13, z] as [number, number, number], c: col("#ffb766").multiplyScalar(1.3), r: 11 }))),
      ],
      haze: DARK,
      thick: 0.0022,
      clear: 110,
    } : {
      shade: col("#5a6f9c"),
      top: col("#3c4a5a"),
      sun: { from: SUN, c: col("#fff0d4").multiplyScalar(0.95) },
      haze: HAZE,
      thick: six() ? 0.0009 : 0.0022,
      clear: 110,
    });
    const m = new Mass();
    const white = col("#f6f4ee");
    const rnd = roll(71);
    const box = (
      w: number,
      h: number,
      d: number,
      c: THREE.Color,
      x: number,
      y: number,
      z: number,
      o: { r?: number; rx?: number; ry?: number; rz?: number } = {},
    ) => m.add(chunk(w, h, d, o.r ?? 0.1), bk.lit(c), at(x, y, z, o.rx ?? 0, o.ry ?? 0, o.rz ?? 0));

    /** A palm: a ringed trunk that curves, and a round head of folded, ragged leaves: young ones up, old ones hanging. */
    const palm = (x: number, z: number, tall: number, lean: number, k = 1) => {
      const trunk = col("#b98a58");
      for (let i = 0; i < 11; i++) {
        const u = i / 11;
        m.add(
          new THREE.CylinderGeometry(0.66 - u * 0.24, 0.62 - u * 0.2, tall / 11 + 0.1, 7),
          bk.lit(i % 2 ? trunk : mixed(trunk, col("#6a4a2c"), 0.55)),
          at(x + lean * u * u * 5, tall * (u + 0.5 / 11), z, 0, 0, -lean * u * 0.5),
        );
      }
      const [cx, cy] = [x + lean * 5, tall];
      const leaves = 17;
      for (let i = 0; i < leaves; i++) {
        const age = i % 5 === 4 ? 2 : i % 3 === 0 ? 0 : 1;
        const a = (i / leaves) * TAU + rnd() * 0.4;
        const len = ((age === 0 ? 7.5 : 9.5) + rnd() * 2.6) * k;
        const rise = age === 0 ? 1.1 + rnd() * 0.3 : age === 1 ? 0.6 + rnd() * 0.4 : 0.1;
        const [dx, dz] = [Math.cos(a), Math.sin(a)];
        const spine = (s: number) =>
          new THREE.Vector3(cx + dx * len * s * 0.9, cy + (s * rise - s * s * 1.45) * len * 0.62, z + dz * len * s * 0.9);
        const wing = (s: number, side: number, out: number) => {
          const w = 1.7 * k * Math.sin(Math.min(1, s * 0.9 + 0.1) * Math.PI) * out;
          return spine(s).add(new THREE.Vector3(-dz * side * w, -0.45 * w, dx * side * w));
        };
        const base = col(age === 0 ? "#7fd04c" : age === 1 ? (i % 2 ? "#2f9440" : "#4cb548") : "#8f9e3c");
        for (let part = 0; part < 8; part++) {
          const [s0, s1] = [part / 8, (part + 1) / 8];
          for (const side of [-1, 1]) {
            // (One half of the fold takes the sun, the other is in its own shade.)
            const green = bk.at(base, cx, cy, z, 0, 1, 0).multiplyScalar(side < 0 ? 0.72 : 1.08);
            m.quad(spine(s0), wing(s0 + 0.07, side, 1.25), wing(s1 + 0.02, side, 0.55), spine(s1), green, green.clone().multiplyScalar(0.82));
          }
        }
      }
      for (let j = 0; j < 4; j++)
        m.add(new THREE.SphereGeometry(0.55 * k, 6, 4), bk.lit(col(j % 2 ? "#7a5426" : "#c0902e")), at(cx + Math.cos(j * 1.7) * 0.8, cy - 0.5 - (j % 2) * 0.3, z + Math.sin(j * 1.7) * 0.8));
    };

    for (const end of [0, 1]) {
      const z = (d: number) => (end ? CT.len + d : -d);
      const sx = end ? -1 : 1;
      // The low fence behind the basket: posts, two rails, a mesh panel.
      for (let x = -34; x <= 34; x += 8.5) box(0.36, 4.4, 0.36, white, x, 2.2, z(FEN));
      for (const y of [4.3, 3, 1.75, 0.5])
        box(68, y > 4 ? 0.34 : 0.2, 0.26, y > 4 ? CORAL : white, 0, y, z(FEN));
      // The rail at the water, with lamp posts.
      for (let x = -150; x <= 150; x += 7.5) box(0.4, 3.8, 0.4, white, x, 1.9, z(RAIL));
      for (const y of [3.8, 2]) box(300, 0.3, 0.3, white, 0, y, z(RAIL));
      box(300, 1.2, 1.6, col("#cfc3a8"), 0, 0.3, z(RAIL + 0.8));
      for (const x of [-44, 44]) {
        box(0.5, 13, 0.5, col("#3f5d6e"), x, 6.5, z(RAIL - 1.5));
        m.add(new THREE.SphereGeometry(1.1, 10, 7), night ? (_p, _n, out) => out.copy(LAMP) : bk.lit(white), at(x, 13.6, z(RAIL - 1.5)));
      }
      // The board's two posts and its back.
      for (const x of [12.5, 24.5]) box(0.4, 6.8, 0.4, white, sx * x, 3.4, z(FEN + 0.75));
      box(14.7, 4.9, 0.3, col("#2a5a72"), sx * 18.5, 8.75, z(FEN + 0.82), { r: 0.14 });
      // Palms either side, never right behind the rim.
      for (const [x, d, t, l] of [
        [-30, 20, 24, 0.5],
        [-17, 24, 19, -0.3],
        [19, 23, 22, 0.4],
        [33, 19, 26, -0.5],
        [-58, 22, 27, 0.3],
        [60, 24, 23, -0.2],
      ] as const)
        palm(sx * x, z(d), t, sx * l);
      // Two young ones just behind the fence, low enough to be in the picture when the phone is on its side: one at the
      // right edge, one left of the basket, neither over the rim nor up in the score's corner.
      palm(sx * 34, z(13.5), 10.5, sx * -0.25, 0.72);
      palm(sx * -27, z(15), 11.5, sx * 0.2, 0.68);
      // A step behind the fence, for the second row.
      if (six())
        for (let i = 0; i < 33; i++)
          box(1.9, 0.9, 2.4, col(["#c98a4a", "#b3773c", "#d69a58"][(i * 7) % 3]!), -32 + i * 2, 0.45, z(FEN + 4.3), { r: 0.03 });
      else box(66, 0.9, 2.4, col("#c98a4a"), 0, 0.45, z(FEN + 4.3));
      // After dark: strings of warm bulbs from pole to pole behind the fence, and the kiosk open as a bar.
      if (night && six()) {
        for (let p = -34; p <= 34; p += 17) box(0.22, 10.6, 0.22, col("#3f5d6e"), p, 5.3, z(FEN + 2.6));
        for (let i = 0; i <= 80; i++) {
          const x = -34 + i * 0.85;
          const u = ((x + 34) % 17) / 17;
          const y = 10.4 - 1.5 * 4 * u * (1 - u);
          box(0.9, 0.05, 0.05, col("#1c2450"), x, y + 0.2, z(FEN + 2.6), { r: 0.01 });
          if (i % 2 === 0) m.add(new THREE.OctahedronGeometry(0.21), (_p, _n, out) => out.setRGB(3.2, 2.2, 0.95), at(x, y, z(FEN + 2.6)));
        }
        const bar = (w: number, h: number, dp: number, rgb: [number, number, number], y: number, d: number) =>
          m.add(chunk(w, h, dp, 0.04), (_p, _n, out) => out.setRGB(...rgb), at(sx * 26, y, z(d)));
        bar(9.2, 0.25, 0.2, [3, 1.7, 0.6], 7.7, 18.3);
        bar(8.6, 0.3, 0.9, [2.2, 1.3, 0.55], 3.2, 18.2);
        for (let i = -3; i <= 3; i++)
          m.add(new THREE.CylinderGeometry(0.16, 0.2, 0.9, 6), (_p, _n, out) => out.setRGB(...([[0.5, 1.8, 1.4], [2.2, 0.6, 0.7], [1.9, 1.4, 0.4]] as [number, number, number][])[(i + 3) % 3]!), at(sx * 26 + i * 0.95, 3.8, z(18.2)));
      }
      // Towels on the sand.
      for (const [cx, c2] of [
        [-27, CORAL],
        [-7, col("#ffc23a")],
        [14, col("#2fb7b4")],
        [35, white],
      ] as const)
        box(7.4, 0.08, 3.2, c2, sx * cx + 2.2, 0.05, z(RAIL - 4.4), { r: 0.02 });
      // Benches facing the court, a kiosk with a striped roof, a rack of boards.
      for (const x of [-24, 12]) {
        box(7, 0.3, 1.6, col("#c98a4a"), sx * x, 1.6, z(15.5));
        box(7, 1.4, 0.3, col("#c98a4a"), sx * x, 2.6, z(16.3), { rx: 0.15 });
        for (const dx of [-3, 3]) box(0.3, 1.6, 1.4, col("#3f5d6e"), sx * x + dx, 0.8, z(15.6));
      }
      box(9, 8, 7, col("#fff6e4"), sx * 26, 4, z(22), { r: 0.4 });
      for (let i = 0; i < 6; i++)
        box(1.9, 0.5, 9.4, i % 2 ? white : CORAL, sx * 26 - 4.75 + i * 1.9, 8.6, z(21), {
          rx: -0.12 * (end ? -1 : 1),
        });
      if (night) m.add(chunk(6.6, 2.6, 0.2, 0.05), (_p, _n, out) => out.setRGB(1.7, 1.15, 0.55), at(sx * 26, 4.6, z(18.45)));
      else box(6.6, 2.6, 0.2, col("#3d5a6c"), sx * 26, 4.6, z(18.45));
      // Sunshades on the promenade with a lounger under each, striped like the kiosk. (Taken in after dark.)
      for (const [x, d, c2] of [
        [-10, 17.5, CORAL],
        [4, 19, col("#ffc23a")],
        [-38, 16.5, col("#2fb7b4")],
      ] as const) {
        if (night) break;
        const ux = sx * x;
        const uz = z(d);
        // Straw: two tiers, a ragged hem in the colour of its lounger's towel.
        box(0.3, 7.6, 0.3, col("#8a6236"), ux, 3.8, uz);
        const straw = (tone: THREE.Color) => (p: THREE.Vector3, n: THREE.Vector3, out: THREE.Color) =>
          bk.lit(Math.floor(((Math.atan2(p.x - ux, p.z - uz) + Math.PI) / TAU) * 16) % 2 ? tone : mixed(tone, col("#8a6a30"), 0.35))(p, n, out);
        m.add(new THREE.ConeGeometry(5.2, 2.1, 16, 1, true), straw(col("#e8c46a")), at(ux, 7.8, uz));
        m.add(new THREE.ConeGeometry(2.8, 1.5, 16, 1, true), straw(col("#f2d488")), at(ux, 9, uz));
        m.add(new THREE.CylinderGeometry(5.2, 5.45, 0.55, 16, 1, true), straw(c2), at(ux, 6.55, uz));
        box(2.3, 0.5, 6, col("#d9b888"), ux + sx * 1.6, 0.9, uz + (end ? -1 : 1) * 0.5, { r: 0.2 });
      }
      // On the water close in: a line of floats, and two small boats at their moorings.
      for (let x = -66; x <= 66; x += 12)
        m.add(
          new THREE.SphereGeometry(0.95, 8, 6),
          bk.lit(x % 24 ? CORAL : white),
          at(x, 0.25, z(RAIL + 20)),
        );
      for (const [x, d, c2] of [
        [-15, 36, col("#2fb7b4")],
        [23, 56, CORAL],
      ] as const) {
        // A real hull: round-bottomed, a colored band at the gunwale, a seat across.
        m.add(
          new THREE.SphereGeometry(1, 12, 6, 0, TAU, Math.PI / 2, Math.PI / 2).scale(4.6, 1.6, 1.7),
          bk.lit(white),
          at(sx * x, 1.3, z(RAIL + d), 0, 0.3),
        );
        m.add(
          new THREE.CylinderGeometry(1, 1, 0.26, 12, 1, true).scale(4.64, 1, 1.74),
          bk.lit(c2),
          at(sx * x, 1.22, z(RAIL + d), 0, 0.3),
        );
        box(1.1, 0.2, 3, col("#c98a4a"), sx * x, 1.05, z(RAIL + d), { ry: 0.3 });
      }
      // A pier, out from the wall on one side.
      box(9, 1, 150, col("#b88d5c"), sx * -70, 0.8, z(RAIL + 75));
      for (let d = 12; d < 150; d += 16)
        for (const dx of [-4, 4]) box(0.9, 6, 0.9, col("#7a5a3a"), sx * -70 + dx, -1, z(RAIL + d));
      box(16, 9, 16, col("#fff6e4"), sx * -70, 5.8, z(RAIL + 142), { r: 0.6 });
      m.add(
        new THREE.ConeGeometry(13.5, 6, 4).rotateY(Math.PI / 4),
        bk.lit(CORAL),
        at(sx * -70, 13.3, z(RAIL + 142)),
      );
      // Sails on the water.
      for (const [x, d, s] of [
        [-22, 150, 1],
        [38, 240, 1.3],
        [90, 120, 0.9],
        [-120, 300, 1.5],
        [4, 420, 1.7],
      ] as const) {
        const bx = sx * x;
        box(15 * s, 2.4 * s, 4.6 * s, white, bx, 1 * s, z(RAIL + d), { r: 0.9 * s });
        const p = (dx: number, y: number) => new THREE.Vector3(bx + dx * s, y * s, z(RAIL + d));
        const sail = bk.at(white, bx, 10, z(RAIL + d), 0.3, 0.5, 0.6);
        m.quad(p(-0.4, 2.6), p(-7.4, 3), p(-0.4, 22), p(-0.4, 22), sail);
        const jib = bk.at(d > 200 ? col("#ffc23a") : CORAL, bx, 10, z(RAIL + d), 0.3, 0.5, 0.6);
        m.quad(p(0.5, 2.6), p(6.4, 3), p(0.5, 17), p(0.5, 17), jib);
        box(0.3 * s, 23 * s, 0.3 * s, col("#6a5a4a"), bx, 11.5 * s, z(RAIL + d));
      }
      // Across the bay: low hills, and a town in pale blocks.
      for (let i = -7; i <= 7; i++) {
        const x = i * 150 + ((i * 53) % 40);
        m.add(
          new THREE.SphereGeometry(1, 10, 6).scale(
            150 + ((i * 31 + 99) % 60),
            34 + ((i * 17 + 50) % 30),
            60,
          ),
          bk.lit(col("#5fae6a")),
          at(x, -4, z(1500)),
        );
      }
      for (let i = -14; i <= 14; i++) {
        const tall = 26 + ((i * 37 + 200) % 9) * (Math.abs(i) < 5 ? 13 : 5);
        box(
          30,
          tall,
          30,
          i % 3 ? col("#f2ede4") : col("#ffd9c2"),
          i * 44 + ((i * 29) % 12),
          tall / 2,
          z(1240 + ((i * 13 + 60) % 5) * 12),
          { r: 1 },
        );
        // Lit windows, toward the court: a few a floor, the taller the house the more.
        if (night) {
          const [wx, wz, q] = [i * 44 + ((i * 29) % 12), z(1240 + ((i * 13 + 60) % 5) * 12 - 15.6), roll(300 + i)];
          for (let y = 7; y < tall - 5; y += 9)
            for (const dx of [-10, -3.4, 3.4, 10]) {
              if (q() > 0.45) continue;
              const c = q() < 0.7 ? new THREE.Color(1.5, 1.05, 0.5) : new THREE.Color(0.8, 1, 1.3);
              const P = (a: number, b: number) => new THREE.Vector3(wx + dx + a, y + b, wz);
              m.quad(P(-1.9, 0), P(1.9, 0), P(1.9, 4.4), P(-1.9, 4.4), c);
            }
        }
      }
    }
    // Along both sides: a seat-high wall people sit on, hedges, more palms, a second court's hoops.
    for (const s of [-1, 1]) {
      box(1.6, 1.5, 78, col("#f0e6d0"), s * 33.5, 0.75, CT.half, { r: 0.2 });
      for (let zz = -4; zz <= 98; zz += 17)
        m.add(
          new THREE.SphereGeometry(3.4, 8, 6).scale(1.5, 0.8, 2.2),
          bk.lit(col(zz % 2 ? "#3fa64a" : "#58bc50")),
          at(s * 46, 1.6, zz),
        );
      for (const [zz, t] of [
        [6, 25],
        [40, 21],
        [72, 26],
      ] as const)
        palm(s * (47 + (zz % 5)), zz, t, s * 0.35);
      for (const zz of [4, 90]) {
        box(0.7, 11, 0.7, white, s * 85, 5.5, zz < 47 ? zz - 8 : zz + 8);
        box(6, 3.6, 0.3, white, s * 85, 11.4, zz, { r: 0.3 });
      }
    }
    // The floodlights: four white poles at the corners, two lamps each, turned in to the court.
    if (night)
      for (const [x, zz] of FLOODS) {
        const s = Math.sign(x);
        box(0.7, TALL, 0.7, white, x, TALL / 2, zz, { r: 0.2 });
        box(1.2, 0.5, 7, white, x - s * 0.4, TALL, zz);
        for (const dz of [-2, 2]) {
          box(1, 2, 3, col("#3f4a66"), x - s * 0.9, TALL + 0.9, zz + dz, { rz: s * 0.5 });
          m.add(chunk(0.2, 1.6, 2.6, 0.08), (_p, _n, out) => out.setRGB(3, 2.7, 2.1), at(x - s * 1.45, TALL + 0.65, zz + dz, 0, 0, s * 0.5));
        }
      }
    // Clouds: fat, flat-bottomed, far out over the water.
    for (const [x, y, zz, s] of [
      [-300, 210, -900, 1.4],
      [240, 260, -1100, 1.9],
      [-40, 320, -1300, 2.3],
      [520, 190, -700, 1.2],
      [-560, 240, -600, 1.5],
      [260, 240, 1100, 1.8],
      [-240, 280, 1000, 2],
    ] as const)
      for (const [dx, r] of [
        [-46, 30],
        [0, 44],
        [48, 32],
        [86, 20],
      ] as const)
        m.add(
          new THREE.SphereGeometry(r * s, 9, 6).scale(1.5, 0.62, 1),
          (_p, n, out) => (night ? out.set("#26325f").lerp(col("#141c42"), Math.max(0, -n.y) * 0.8 + 0.08) : out.setRGB(1, 1, 1).lerp(col("#b9d6f2"), Math.max(0, -n.y) * 0.8 + 0.08)),
          at(x + dx * s, y, zz),
        );
    this.group.add(solid(m, this.keep));
  }

  private crowd() {
    const { ctx } = this;
    const rnd = roll(203);
    const all: Person[] = [];
    const add = (
      x: number,
      y: number,
      z: number,
      turn: number,
      pose: 0 | 1 | 2,
      o: { far?: boolean; ground?: boolean } = {},
    ) => {
      const [shirt, legs] = dress(rnd, CORAL, 0.1, 0.88, true);
      all.push({
        x: x + (rnd() - 0.5) * 0.3,
        y,
        z: z + (rnd() - 0.5) * 0.4,
        turn: turn + (rnd() - 0.5) * 0.4,
        shirt,
        legs,
        k: 0.5 + rnd() * 0.5,
        pose,
        size: 0.8 + rnd() * 0.38,
        ...o,
      });
    };
    for (const end of [0, 1]) {
      const z = (d: number) => (end ? CT.len + d : -d);
      const turn = end ? Math.PI : 0;
      // At the rail in twos, threes and fours, shoulder to shoulder and turned a little to each other, gaps between.
      let x = -33;
      while (x < 33) {
        const n = 2 + Math.floor(rnd() * 3);
        for (let i = 0; i < n && x < 33; i++, x += 1.95)
          add(
            x,
            0,
            z(FEN + 1.25 + rnd() * 0.4),
            turn - (i - (n - 1) / 2) * 0.2,
            rnd() < 0.5 ? 2 : 0,
          );
        x += 3 + rnd() * 4;
      }
      // A second row up on a step, looking over their shoulders, gaps between.
      for (let x2 = -31; x2 <= 31; x2 += 4.6)
        if (rnd() < 0.6) add(x2 + rnd() * 0.8, 0.9, z(FEN + 4.3), turn + (rnd() - 0.5) * 0.5, 0, { far: true });
      for (const bx of [-25.5, -23, 10.5, 13]) add((end ? -1 : 1) * bx, 0.25, z(15.5), turn, 1);
      // Under the sunshades, and on the sand by the water: threes on their towels, knees up, watching. (After dark they have gone home.)
      if (!ctx.night) for (const ux of [-11.4, 2.6, -39.4])
        add((end ? -1 : 1) * ux, 0.55, z(ux < -30 ? 16.5 : ux < 0 ? 17.5 : 19), turn, 1);
      if (!ctx.night) for (const cx of [-27, -7, 14, 35])
        for (let i = 0; i < 3; i++)
          if (rnd() > 0.15)
            add((end ? -1 : 1) * cx + i * 2.2, 0.06, z(RAIL - 4.6), turn + (rnd() - 0.5) * 0.7, 1, {
              ground: true,
            });
      for (let i = 0; i < 6; i++)
        add(-70 + rnd() * 140, 0, z(RAIL - 1.6 - rnd() * 1.5), rnd() * TAU, 0, { far: true });
    }
    for (const s of [-1, 1])
      for (let z = 10; z <= 84; z += 2.4)
        if (rnd() > 0.28) add(s * 33.4, 0.18, z, -s * (Math.PI / 2), 1);
    // (A few phones up after dark, from a roll of its own.)
    if (ctx.night && six()) {
      const who = roll(431);
      for (const p of all) if (p.pose === 0 && who() < 0.22) p.pose = 3;
    }
    this.people = new People(
      ctx.lite ? all.filter((_, i) => i % 2 === 0) : all,
      ctx.night ? {
        key: new THREE.Vector4(0, 26, CT.half, 1),
        keyC: col("#ffd9a4").multiplyScalar(six() ? 1.35 : 0.95),
        reach: six() ? 58 : 40,
        shade: col(six() ? "#5a5486" : "#1c2450"),
        rim: col("#8fa8e8").multiplyScalar(0.3),
        haze: DARK,
        thick: 0.0022,
      } : {
        key: new THREE.Vector4(...new THREE.Vector3(...SUN).normalize().toArray(), 0),
        keyC: col("#ffe2ae").multiplyScalar(1.12),
        reach: 1,
        // (Enough from the sky that a face with the sun behind it is still a face.)
        shade: col("#5567a4"),
        rim: col("#d8ecff").multiplyScalar(0.18),
        haze: HAZE,
        thick: six() ? 0.0009 : 0.0022,
      },
      this.keep,
      9,
      ctx.lite,
      true,
    );
    this.group.add(this.people.group);
  }

  override shout(text: string, mine = true) {
    this.board.shout(text, mine);
    // (A squad on fire: a warm glow on the players, nothing else.)
    if (/ON FIRE/.test(text)) this.fire = 10;
    if (/DUNK|OOP|GLASS/.test(text)) {
      this.gullT = 0;
      this.onBig?.(this.end);
      this.hype = Math.max(this.hype, 1);
    }
  }
  override setScore(home: number, away: number) {
    this.board.setScore(home, away);
  }
  protected live(dt: number) {
    this.ground.uPlay.value.set(this.ball.x * 0.5, this.ball.y);
    this.people.tick(this.u.t.value, this.u.loud.value, this.u.hush.value);
    this.board.tick(dt);
    this.fire = Math.max(0, this.fire - dt);
    this.heat += (Math.min(1, this.fire) - this.heat) * Math.min(1, dt * 2.5) * 0.6;
    // The gulls: up off the wall behind that basket, out over the water, gone in three seconds.
    if (this.gullT >= 0) {
      const t = (this.gullT += dt);
      const out = this.end ? 1 : -1;
      const up = Math.floor(t * 9) % 2;
      this.gulls.forEach((m, i) => {
        m.visible = t < 3.2 && i === up;
        m.position.set(
          -out * t * 5,
          4.2 + t * (9 - t * 1.2),
          (this.end ? CT.len + RAIL : -RAIL) + out * t * t * 7,
        );
      });
      if (t >= 3.2) this.gullT = -1;
    }
  }
  override thin(part: number) {
    this.people.thin(part);
  }
}

export function make(ctx: PlaceCtx): Made {
  const spot = new Shore(ctx);
  const hoops = new Hoops(
    { kind: "goose", main: CORAL, trim: col("#12808e"), net: "cord", shade: col("#6a8fb8") },
    ctx.keep,
  );
  spot.onBig = (end) => hoops.whip(end);
  return {
    spot,
    hoops,
    lights: ctx.night ? {
      key: { c: "#ffe4b8", i: 3.7, at: [24, 36, 15] },
      fixed: false,
      sky: { up: "#8ea6ff", down: "#ffcf9a", i: 1.4 },
      back: [
        { c: "#b8ccff", i: 2.5, at: [-26, 24, -34] },
        { c: "#ffdcae", i: 1.7, at: [28, 20, -30] },
      ],
      fog: null,
      blob: { c: "#060a1e", a: 0.8 },
      edge: [0.4, 0.5, 0.7],
    } : six() ? {
      key: { c: "#ffd59a", i: 4.3, at: [34, 27, 12] },
      edge: [0.3, 0.22, 0.13],
      fixed: true,
      sky: { up: "#a8ccff", down: "#f0cc8e", i: 1.25 },
      back: [
        { c: "#8fb6ff", i: 1.5, at: [-30, 20, -14] },
        { c: "#fff0d0", i: 0.55, at: [-12, 24, 40] },
      ],
      fog: null,
      blob: { c: "#0f2a4a", a: 0.55 },
    } : {
      key: { c: "#fff1d8", i: 3.5, at: [SUN[0] * 0.6, SUN[1] * 0.75, SUN[2] * 0.6 - 20] },
      edge: [0.2, 0.19, 0.16],
      fixed: true,
      sky: { up: "#bfe2ff", down: "#f2d6a2", i: 2 },
      back: [
        { c: "#d6ecff", i: 1.5, at: [-26, 24, -34] },
        { c: "#fff0d0", i: 0.9, at: [28, 20, -30] },
      ],
      fog: null,
      blob: { c: "#0f2a4a", a: 0.5 },
    },
  };
}
