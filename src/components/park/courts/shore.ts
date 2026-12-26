/**
 * Park · courts — the Shore: courts on a promenade by the water, in full sun. Three on three against people, winner
 * stays. Sea-green paint with a coral lane, a low fence people lean on, palms, a white rail, then open water with
 * sails on it and a town across the bay. Everything the Cage isn't: bright, wide open, long shadows.
 *
 * Scenery only. Draws: the ground and the water (2), everything built (1), people (3), the sky (1), each hoop (4).
 */
import * as THREE from "three";
import { CT } from "@/lib/rebuild/nba/play/court";
import { halfPaint, layGround, lines } from "./ground";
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

export const FINISH = finish({
  cool: "-0.012, 0.004, 0.03",
  warm: "0.02, 0.012, -0.012",
  edge: "0.62, 0.74, 0.95",
  edgeK: 0.45,
  sat: 1.16,
  punch: 0.3,
});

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

const GROUND_HEAD = `uniform float uT; uniform vec2 uPlay;`;
const GROUND_BODY = `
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
  }
  vec3 shade = vec3(0.34, 0.44, 0.66);
  vec3 lit = vec3(1.06, 0.98, 0.84);
  // Shade under the palms along the sideline: the shape of the fronds, moving a little in the wind.
  float leaf = 0.0;
  for (int i = 0; i < 4; i++) {
    vec2 q = vFl.xz - vec2(19.0, -6.0 + float(i) * 33.0 + (i == 1 ? 2.5 : 0.0));
    float a = atan(q.y, q.x) + sin(uT * 0.7 + float(i) * 1.7) * 0.06;
    leaf = max(leaf, 1.0 - smoothstep(0.8, 1.0, length(q) / (7.5 + 4.2 * cos(a * 9.0 + float(i) * 2.0))));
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
    // Water: deep near the wall, pale at the far shore, with bands of light that slide and a path of sun.
    float d = e - ${RAIL}.0;
    vec3 w = mix(vec3(0.02, 0.36, 0.66), vec3(0.3, 0.68, 0.9), 1.0 - exp(-d * 0.006));
    float band = sin(vFl.x * 0.11 + sin(d * 0.07 + uT * 0.5) * 2.4 + uT * 0.35) * sin(d * 0.21 - uT * 0.8 + vFl.x * 0.03);
    w += vec3(0.16, 0.2, 0.2) * smoothstep(0.55, 0.75, band);
    w -= vec3(0.02, 0.05, 0.08) * smoothstep(-0.5, -0.8, band);
    // Light on the waves: a bright lip on every crest, glitter that comes and goes, foam at the wall, and the far
    // water going pale into the haze.
    float spark = step(0.8, fract(sin(dot(floor(vec2(vFl.x * 0.7, d * 0.3) + vec2(uT * 0.9, uT * 0.3)), vec2(12.9898, 78.233))) * 43758.5453));
    w += vec3(1.0, 0.98, 0.9) * (smoothstep(0.86, 0.95, band) * 0.4 + spark * smoothstep(0.1, 0.7, band) * 0.5);
    w = mix(w, vec3(1.0), smoothstep(3.5, 0.0, d) * (0.45 + 0.4 * sin(vFl.x * 0.7 + uT * 1.4)));
    w = mix(w, vec3(0.8, 0.91, 0.98), 1.0 - exp(-d * 0.0018));
    outgoingLight = w;
  }
  float out2 = max(length(vFl.xz - vec2(0.0, 47.0)) - 90.0, 0.0);
  outgoingLight = mix(outgoingLight, vec3(${HAZE.r.toFixed(3)}, ${HAZE.g.toFixed(3)}, ${HAZE.b.toFixed(3)}), (1.0 - exp(-out2 * 0.0016)) * 0.85);
`;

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
        {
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
      GROUND_BODY,
      "park-shore-ground",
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
      const wc = col("#f4f6fa");
      const tip = col("#aab4c4");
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
    const bk = new Baker({
      shade: col("#5a6f9c"),
      top: col("#3c4a5a"),
      sun: { from: SUN, c: col("#fff0d4").multiplyScalar(0.95) },
      haze: HAZE,
      thick: 0.0022,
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

    /** A palm: a trunk that leans, in fat rings, and a crown of fronds that droop. */
    const palm = (x: number, z: number, tall: number, lean: number, k = 1) => {
      const trunk = col("#b98a58");
      for (let i = 0; i < 7; i++) {
        const u = i / 7;
        m.add(
          new THREE.CylinderGeometry(0.62 - u * 0.2, 0.74 - u * 0.2, tall / 7 + 0.1, 7),
          bk.lit(i % 2 ? trunk : mixed(trunk, col("#7a5632"), 0.4)),
          at(x + lean * u * u * 5, tall * (u + 0.5 / 7), z, 0, 0, -lean * u * 0.5),
        );
      }
      const [cx, cy] = [x + lean * 5, tall];
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU + rnd();
        const len = (8.5 + rnd() * 3) * k;
        // Each frond: a long leaf in three bends.
        for (let s = 0; s < 3; s++) {
          const r0 = (s / 3) * len;
          const r1 = ((s + 1) / 3) * len;
          const drop = (r: number) => 1.6 - (r / len) ** 2 * 6;
          const p = (r: number, side: number) =>
            new THREE.Vector3(
              cx + Math.cos(a) * r - Math.sin(a) * side,
              cy + drop(r),
              z + Math.sin(a) * r + Math.cos(a) * side,
            );
          const wide = (r: number) => 1.5 * Math.sin(Math.min(1, r / len + 0.12) * Math.PI);
          const green = bk.at(col(i % 2 ? "#2f9a3c" : "#49b848"), cx, cy, z, 0, 1, 0);
          m.quad(
            p(r0, -wide(r0)),
            p(r0, wide(r0)),
            p(r1, wide(r1)),
            p(r1, -wide(r1)),
            green,
            green.clone().multiplyScalar(0.8),
          );
        }
      }
      m.add(new THREE.SphereGeometry(1.1, 7, 5), bk.lit(col("#6a4a2a")), at(cx, cy + 0.6, z));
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
        m.add(new THREE.SphereGeometry(1.1, 10, 7), bk.lit(white), at(x, 13.6, z(RAIL - 1.5)));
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
      palm(sx * -15.5, z(15), 11.5, sx * 0.2, 0.68);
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
      box(6.6, 2.6, 0.2, col("#3d5a6c"), sx * 26, 4.6, z(18.45));
      // Sunshades on the promenade with a lounger under each, striped like the kiosk.
      for (const [x, d, c2] of [
        [-10, 17.5, CORAL],
        [4, 19, col("#ffc23a")],
        [-38, 16.5, col("#2fb7b4")],
      ] as const) {
        const ux = sx * x;
        const uz = z(d);
        box(0.26, 7.6, 0.26, white, ux, 3.8, uz);
        m.add(
          new THREE.ConeGeometry(4.8, 1.7, 10, 1, true),
          (p, n, out) =>
            bk.lit(
              Math.floor(((Math.atan2(p.x - ux, p.z - uz) + Math.PI) / TAU) * 10) % 2 ? c2 : white,
            )(p, n, out),
          at(ux, 8, uz),
        );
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
          (_p, n, out) => out.setRGB(1, 1, 1).lerp(col("#b9d6f2"), Math.max(0, -n.y) * 0.8 + 0.08),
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
        size: 0.86 + rnd() * 0.26,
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
            rnd() < 0.6 ? 2 : 0,
          );
        x += 1 + rnd() * 2.4;
      }
      // A thinner second row looking over their shoulders.
      for (let x2 = -30; x2 <= 30; x2 += 3.3)
        if (rnd() < 0.5) add(x2, 0, z(FEN + 4.3), turn, 0, { far: true });
      for (const bx of [-25.5, -23, 10.5, 13]) add((end ? -1 : 1) * bx, 0.25, z(15.5), turn, 1);
      // Under the sunshades.
      for (const ux of [-11.4, 2.6, -39.4])
        add((end ? -1 : 1) * ux, 0.55, z(ux < -30 ? 16.5 : ux < 0 ? 17.5 : 19), turn, 1);
      // On the sand by the water: threes on their towels, knees up, watching.
      for (const cx of [-27, -7, 14, 35])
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
    this.people = new People(
      ctx.lite ? all.filter((_, i) => i % 2 === 0) : all,
      {
        key: new THREE.Vector4(...new THREE.Vector3(...SUN).normalize().toArray(), 0),
        keyC: col("#fff0d8").multiplyScalar(0.95),
        reach: 1,
        // (Enough from the sky that a face with the sun behind it is still a face.)
        shade: col("#6a7fa8").multiplyScalar(1.05),
        rim: col("#d8ecff").multiplyScalar(0.18),
        haze: HAZE,
        thick: 0.0022,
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
    lights: {
      key: { c: "#fff1d8", i: 3.5, at: [SUN[0] * 0.6, SUN[1] * 0.75, SUN[2] * 0.6 - 20] },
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
