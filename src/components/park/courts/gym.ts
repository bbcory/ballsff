/**
 * Park · courts — the Old Gym: brick walls, tall windows down one side with the afternoon coming through them, wooden
 * bleachers, banners, and a floor that has had every sport's lines painted on it. Five on five pickup, anybody can
 * join. Warm and close where the Cage is dark and the Shore is wide.
 *
 * Scenery only. Draws: the floor (2), the room (1), what glows (1), brick (1), banners and the board (1), people (3),
 * light through the windows (2), each hoop (4).
 */
import * as THREE from "three";
import { CT } from "@/lib/rebuild/nba/play/court";
import { halfPaint, layGround, lines, six } from "./ground";
import { Board } from "./board";
import { Hoops } from "./hoop";
import {
  at,
  Baker,
  canvas,
  chunk,
  col,
  cones,
  leaveOut,
  css,
  dots,
  dress,
  finish,
  Mass,
  mixed,
  People,
  roll,
  Sheet,
  solid,
  star,
  TAU,
  word,
  type Lamp,
  type Person,
} from "./kit";
import { Spot, type Made, type PlaceCtx } from "./spot";

/** The room: half its width, how far the end walls are past the baselines, and the roof. */
const WALL_X = 44;
const WALL_Z = 13;
const ROOF = 36;
/** The windows down the left wall: where the first is, and how far apart. */
const WIN0 = -3;
const WIN_STEP = 20;
const WINS = 6;
const AMBER = col("#ffdca8");

export const FINISH = finish({
  cool: "0.014, 0.004, -0.004",
  warm: "0.022, 0.012, -0.014",
  edge: "0.34, 0.2, 0.14",
  edgeK: 0.8,
  sat: 1.1,
  punch: 0.32,
});

function paintHalf(ctx: PlaceCtx): HTMLCanvasElement {
  const h = halfPaint(ctx.lite ? 12 : 24);
  const { c, px, py, PX, box } = h;
  const { k } = ctx;
  const rnd = roll(33);
  c.fillStyle = "#4a2f22";
  c.fillRect(0, 0, h.cv.width, h.cv.height);
  // Old maple, narrow boards, gone amber under fifty coats of varnish.
  const tones = ["#d39a52", "#c98e48", "#dba660", "#cf9550", "#c28744"];
  const bw = 25 / 34;
  for (let x = -3; x < 53; x += bw) {
    let y = -3 - rnd() * 9;
    let was = -1;
    while (y < CT.half) {
      const len = 7 + rnd() * 6;
      let t = Math.floor(rnd() * tones.length);
      if (t === was) t = (t + 1) % tones.length;
      was = t;
      const a = Math.max(-3, y);
      const b = Math.min(CT.half, y + len);
      if (b > a) {
        c.fillStyle = tones[t]!;
        c.fillRect(px(x), py(a), bw * PX + 1, (b - a) * PX + 1);
        c.fillStyle = "rgba(96,44,10,0.3)";
        c.fillRect(px(x), py(b) - 2, bw * PX, 2);
      }
      y += len;
    }
    c.fillStyle = "rgba(96,44,10,0.26)";
    c.fillRect(px(x) - 0.5, py(-3), 1.5, (CT.half + 3) * PX);
  }
  // The lane and the middle circle in the house color, the paint thin enough that the boards show.
  const L0 = CT.rimX - CT.laneHalf;
  const L1 = CT.rimX + CT.laneHalf;
  c.globalAlpha = 0.86;
  c.fillStyle = css(mixed(k.lane, k.main, 0.1));
  box(L0, 0, L1, CT.ftY);
  c.beginPath();
  c.arc(px(CT.rimX), py(CT.half), 6 * PX, Math.PI, TAU);
  c.fill();
  c.globalAlpha = 1;
  // Other sports' lines, pale, under the game's own.
  c.lineWidth = 0.16 * PX;
  c.strokeStyle = "rgba(60,120,200,0.5)";
  c.strokeRect(px(5), py(8), 40 * PX, 60 * PX);
  c.beginPath();
  c.moveTo(px(5), py(28));
  c.lineTo(px(45), py(28));
  c.stroke();
  c.strokeStyle = "rgba(230,190,40,0.5)";
  c.strokeRect(px(10.5), py(14), 29 * PX, 44 * PX);
  c.beginPath();
  c.moveTo(px(10.5), py(36));
  c.lineTo(px(39.5), py(36));
  c.stroke();
  c.strokeStyle = "#fbf6e8";
  c.fillStyle = "#fbf6e8";
  lines(h, 0.27);
  // Where the varnish is worn through: paler, under the basket, at the line, and where everybody cuts.
  for (const [x, y, rx, ry, a] of [
    [25, 6, 8, 4.5, 0.2],
    [25, 19.5, 7, 2.4, 0.16],
    [12, 24, 7, 9, 0.1],
    [38, 24, 7, 9, 0.1],
  ] as const) {
    const g = c.createRadialGradient(px(x), py(y), 0, px(x), py(y), rx * PX);
    g.addColorStop(0, `rgba(255,236,200,${a})`);
    g.addColorStop(1, "rgba(255,236,200,0)");
    c.save();
    c.translate(0, py(y) * (1 - ry / rx));
    c.scale(1, ry / rx);
    c.fillStyle = g;
    c.fillRect(px(x - rx), py(y) - rx * PX, rx * 2 * PX, rx * 2 * PX);
    c.restore();
  }
  return h.cv;
}

const GROUND_HEAD = `uniform vec2 uPlay; uniform float uCourt;`;
const GROUND_BODY = `
  float e = abs(vFl.z - 47.0) - 47.0;
  float ax = abs(vFl.x);
  bool wood = ax < 28.0 && e < 3.0;
  if (ax > 35.0 || e > 11.0) paint = vec3(0.07, 0.045, 0.035);
  // Lamps overhead, even and warm; darker out toward the walls.
  float far = length((vFl.xz - uPlay) * vec2(1.0, 0.8));
  float pool = 1.0 - smoothstep(14.0, 60.0, far);
  vec3 shade = vec3(0.26, 0.16, 0.13);
  vec3 lit = vec3(0.86, 0.72, 0.56) * (0.7 + 0.3 * pool);
  outgoingLight = paint * mix(shade, lit, sun) * uCourt;
  // The afternoon through the windows: six long patches of gold lying across the floor.
  float along = vFl.z - ${WIN0}.0 - (vFl.x + ${WALL_X}.0) * 0.36;
  float cell = mod(along + ${WIN_STEP / 2}.0, ${WIN_STEP}.0) - ${WIN_STEP / 2}.0;
  float gold = smoothstep(3.7, 3.4, abs(cell)) * smoothstep(-27.0, -26.5, vFl.x) * smoothstep(-7.5, -8.0, vFl.x);
  // (The window's bars lie in it too.)
  float panes = smoothstep(0.1, 0.22, abs(abs(cell) - 1.23)) * smoothstep(0.47, 0.44, abs(fract((vFl.x + 26.5) / 4.625) - 0.5));
  outgoingLight = mix(outgoingLight, paint * vec3(1.8, 1.42, 0.86) * (0.45 + 0.55 * sun) * uCourt, gold * (0.25 + 0.65 * panes));
  // Old varnish: the windows lie in it as long bright streaks, and so does whoever stands on it.
  vec3 r = reflect(-v, vec3(0.0, 1.0, 0.0));
  r.y = max(r.y, 0.03);
  float fr = 0.07 + 0.93 * pow(1.0 - clamp(v.y, 0.0, 1.0), 3.0);
  float run = (-${WALL_X}.0 - vFl.x) / (r.x > -0.02 ? -0.02 : r.x);
  vec2 hit = vec2(vFl.z + r.z * run, r.y * run);
  float wz = mod(hit.x - ${WIN0}.0 + ${WIN_STEP / 2}.0, ${WIN_STEP}.0) - ${WIN_STEP / 2}.0;
  float glass = smoothstep(4.4, 3.4, abs(wz)) * smoothstep(15.0, 17.0, hit.y) * smoothstep(31.0, 28.0, hit.y);
  // And the end wall's high windows, for whoever looks straight down the floor.
  float zr = r.z < 0.0 ? -${WALL_Z}.0 : ${CT.len + WALL_Z}.0;
  float run2 = (zr - vFl.z) / (abs(r.z) < 0.02 ? 0.02 : r.z);
  vec2 hit2 = vec2(vFl.x + r.x * run2, r.y * run2);
  glass += 0.25 * smoothstep(3.6, 2.8, abs(abs(hit2.x) - 22.0)) * smoothstep(18.0, 20.0, hit2.y) * smoothstep(31.0, 29.0, hit2.y);
  float gloss = wood ? 1.0 : 0.4;
  outgoingLight += vec3(1.0, 0.82, 0.55) * glass * fr * 0.8 * gloss * uCourt;
  if (uReflK > 0.0) {
    vec3 rf = mirror(1.5);
    outgoingLight = mix(outgoingLight, outgoingLight * 0.6 + min(rf, vec3(1.2)) * 0.75, uReflK * (0.34 + fr * 0.55) * gloss * smoothstep(0.02, 0.3, max(rf.r, max(rf.g, rf.b))));
  }
`;

/**
 * Round 6 (`?court6=0` shows the floor without it): cooler shade against the windows' gold, the gold patches brighter,
 * the hanging lamps standing in the varnish, and boards that are boards: each its own tone, scuffed where they play.
 */
const GROUND_SIX = GROUND_BODY + `
  if (wood) {
    float board = floor(vFl.x / 0.85);
    float cut = floor((vFl.z + 7.3 * fract(board * 0.37)) / 7.0);
    float tone = fract(sin(board * 12.9898 + cut * 78.233) * 43758.5453) - 0.5;
    float near = clamp(1.7 - distance(cameraPosition, vFl) / 80.0, 0.0, 1.0);
    outgoingLight *= 1.0 + tone * 0.17 * near;
    float seam = 1.0 - smoothstep(0.02, 0.07, abs(fract(vFl.x / 0.85) - 0.5) * -0.85 + 0.425);
    outgoingLight *= 1.0 - seam * 0.16 * near;
  }
  // Out of the sun the hall is dim and cool; in it the boards burn. The beams run on past the lane's near edge.
  float on2 = smoothstep(3.9, 2.4, abs(cell)) * smoothstep(-9.0, -7.0, vFl.x) * (1.0 - smoothstep(2.0, 27.0, vFl.x));
  outgoingLight *= mix(vec3(0.7, 0.68, 0.8), vec3(1.0), clamp(gold + on2, 0.0, 1.0));
  outgoingLight += paint * vec3(0.95, 0.62, 0.24) * on2 * sun * uCourt;
  // The windows' side is warm and the far side cool; the patches of sun are gold.
  outgoingLight *= mix(vec3(1.16, 1.02, 0.82), vec3(0.8, 0.84, 1.02), smoothstep(-20.0, 24.0, vFl.x) * (1.0 - gold));
  outgoingLight += paint * vec3(0.95, 0.66, 0.26) * gold * panes * uCourt;
  // The lamps overhead, standing in the varnish as hot spots drawn a little long toward whoever looks.
  float spot = 0.0;
  for (int i = 0; i < 6; i++) {
    vec3 l = normalize(vec3(i < 3 ? -16.0 : 16.0, 28.8, 8.0 + float(i < 3 ? i : i - 3) * 39.0) - vFl);
    float a = max(dot(normalize(r.xz), normalize(l.xz)), 0.0);
    spot += pow(a, 700.0) * exp(-pow((r.y - l.y) / 0.17, 2.0));
  }
  outgoingLight += vec3(1.0, 0.86, 0.6) * spot * 1.4 * gloss * uCourt;
`;

const BW = 1024;
const BH = 512;
const part = (x: number, y: number, w: number, h: number): [number, number, number, number] => [
  (x + 1) / BW,
  1 - (y + h - 1) / BH,
  (x + w - 1) / BW,
  1 - (y + 1) / BH,
];
const WON = [
  "CITY CHAMPS",
  "LEAGUE CHAMPS",
  "RIVER CUP",
  "CITY CHAMPS",
  "UNBEATEN",
  "LEAGUE CHAMPS",
];
const YEARS = ["1974", "1981", "1988", "1989", "1996", "2003"];

class Gym extends Spot {
  private people!: People;
  private bk: Baker;
  private air: THREE.Object3D[] = [];
  /** Nothing is drawn nearer the near end than x, further along than y, or higher than z (see `seen`). */
  private leave = { value: new THREE.Vector4(-1e9, 1e9, 1e9, 1e9) };
  private lampDots: THREE.Object3D | null = null;
  /**
   * The five-on-five camera follows the ball 40 to 50 feet behind it and turns high over the middle: at a baseline it
   * is outside the end wall, and on its way round it is up among the trusses. Whatever the camera has gone behind or
   * above is left out: that end wall with what hangs on it and stands against it, or the roof, its trusses and lamps.
   */
  private split(mesh: THREE.Mesh) {
    leaveOut(mesh.material as THREE.Material, this.leave);
    this.group.add(mesh);
  }
  private noAir = false;
  /** Told which end wall is out of sight, for whoever hung something on it (the hoops). */
  onWall?: (end: number, gone: boolean) => void;
  private seen(eye: THREE.Vector3) {
    const [near, far, top] = [eye.z < -WALL_Z + 1.5, eye.z > CT.len + WALL_Z - 1.5, eye.y > 27];
    // (Up among the trusses the roof boards themselves stay, so the top of the picture is the dark roof and not nothing;
    // only a camera above the roof loses them.)
    this.leave.value.set(
      near ? -WALL_Z + 3.2 : -1e9,
      far ? CT.len + WALL_Z - 3.2 : 1e9,
      top ? 27.8 : 1e9,
      eye.y > ROOF - 0.5 ? 1e9 : ROOF - 0.5,
    );
    if (this.lampDots) this.lampDots.visible = !top && !this.noAir;
    this.onWall?.(0, near);
    this.onWall?.(1, far);
    this.people.between(near ? -WALL_Z + 5.4 : -1e9, far ? CT.len + WALL_Z - 5.4 : 1e9);
  }
  private lampMat: THREE.MeshBasicMaterial[] = [];
  /** The old bulb board, over the door right of each basket: the score, or the call of the moment. */
  private board!: Board;
  private slam = 0;
  private bright = true;
  private fire = 0;
  /** The net answers a big one too: set by whoever made the hoops. */
  onBig: ((end: number) => void) | null = null;
  readonly ground = {
    uArc: this.arcU,
    uPlay: { value: new THREE.Vector2(0, 20) },
    uCourt: { value: 1 },
  };
  private letter: THREE.Mesh | null = null;

  constructor(private readonly ctx: PlaceCtx) {
    super();
    const lamps: Lamp[] = [];
    for (const z of [8, 47, 86])
      for (const x of [-16, 16])
        lamps.push({ at: [x, 29, z], c: col("#ffe2b4").multiplyScalar(0.9), r: 34 });
    for (let i = 0; i < WINS; i++)
      lamps.push({
        at: [-WALL_X + 6, 22, WIN0 + i * WIN_STEP],
        c: col("#ffe9c4").multiplyScalar(0.8),
        r: 22,
      });
    lamps.push(
      { at: [0, 3, 20], c: col("#c89868").multiplyScalar(0.6), r: 30 },
      { at: [0, 3, 74], c: col("#c89868").multiplyScalar(0.6), r: 30 },
    );
    this.bk = new Baker({
      shade: col("#2e221e"),
      top: col("#1c1512"),
      lamps,
      haze: col("#2a1c16"),
      thick: 0,
      clear: 999,
    });
    layGround(
      this.group,
      paintHalf(ctx),
      this.keep,
      ctx.aniso,
      ctx.shine,
      this.ground,
      GROUND_HEAD,
      six() ? GROUND_SIX : GROUND_BODY,
      `park-gym-ground${six() ? "-6" : ""}`,
      140,
    );
    this.room();
    this.crowd();
    this.split(this.board.mesh);
    // The house's letter in the middle circle: one whole picture (two painted halves made a Q into an O).
    const [lc, l] = canvas(256, 256);
    word(l, ctx.kit.ab.toUpperCase().slice(0, 1), 128, 128, 150, css(ctx.k.letter), {
      out: "#3a1c10",
      outW: 0.14,
      lean: 0,
    });
    const lt = this.keep(new THREE.CanvasTexture(lc));
    lt.colorSpace = THREE.SRGBColorSpace;
    const letter = (this.letter = new THREE.Mesh(
      this.keep(new THREE.PlaneGeometry(11, 11)),
      this.keep(
        new THREE.MeshBasicMaterial({
          map: lt,
          transparent: true,
          depthWrite: false,
          fog: false,
          color: 0xbfae98,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        }),
      ),
    ));
    letter.rotation.x = -Math.PI / 2;
    letter.position.set(0, 0.014, CT.half);
    letter.renderOrder = -1;
    this.group.add(letter);
    if (!ctx.lite) this.light();
  }

  private room() {
    const { bk, ctx } = this;
    const { k, kit } = ctx;
    const hard = new Mass();
    const lamp = new Mass();
    const brick = new Sheet();
    const cloth = new Sheet();
    const white = col("#ffffff");
    const woodC = col("#a8703a");
    const steel = col("#3a3632");
    const box = (
      m: Mass,
      w: number,
      h: number,
      d: number,
      c: THREE.Color,
      x: number,
      y: number,
      z: number,
      o: { r?: number; rx?: number; ry?: number; rz?: number; glow?: boolean } = {},
    ) =>
      m.add(
        chunk(w, h, d, o.r ?? 0.1),
        o.glow ? c : bk.lit(c),
        at(x, y, z, o.rx ?? 0, o.ry ?? 0, o.rz ?? 0),
      );
    const boards: { a: [number, number, number]; b: [number, number, number]; h: number }[] = [];
    const Z0 = -WALL_Z;
    const Z1 = CT.len + WALL_Z;
    const L = Z1 - Z0;

    // Brick: four walls, in pieces so each takes the light where it stands. A course of pale stone at the top.
    const wall = (a: [number, number], b: [number, number], nx: number, nz: number) => {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const n = Math.ceil(len / 12);
      for (let i = 0; i < n; i++)
        for (let j = 0; j < 3; j++) {
          const p = (u: number): [number, number, number] => [
            a[0] + (b[0] - a[0]) * u,
            j * 12,
            a[1] + (b[1] - a[1]) * u,
          ];
          const [p0, p1] = [p(i / n), p((i + 1) / n)];
          const mid = [(p0[0] + p1[0]) / 2, (p0[2] + p1[2]) / 2] as const;
          brick.put(
            p0,
            p1,
            12,
            [(len * (i / n)) / 8, (j * 12) / 8, (len * ((i + 1) / n)) / 8, ((j + 1) * 12) / 8],
            // (Held well under the players: old brick drinks the light, and more of it the higher it goes.)
            bk.at(white, mid[0], j * 12 + 1, mid[1], nx, 0.15, nz, 0.92 - j * 0.1),
            bk.at(white, mid[0], j * 12 + 12, mid[1], nx, 0.15, nz, 0.82 - j * 0.1),
          );
        }
    };
    wall([-WALL_X, Z0], [WALL_X, Z0], 0, 1);
    wall([WALL_X, Z1], [-WALL_X, Z1], 0, -1);
    wall([-WALL_X, Z1], [-WALL_X, Z0], 1, 0);
    wall([WALL_X, Z0], [WALL_X, Z1], -1, 0);

    // The roof: dark boards, steel trusses across, lamps hanging in tin shades.
    hard.quad(
      new THREE.Vector3(-WALL_X, ROOF, Z0),
      new THREE.Vector3(WALL_X, ROOF, Z0),
      new THREE.Vector3(WALL_X, ROOF, Z1),
      new THREE.Vector3(-WALL_X, ROOF, Z1),
      col("#1a120e"),
    );
    for (let z = Z0 + 10; z < Z1; z += 20) {
      box(hard, WALL_X * 2, 1, 0.7, steel, 0, 33, z);
      box(hard, WALL_X * 2, 0.6, 0.6, steel, 0, 30, z);
      for (let x = -40; x <= 40; x += 8)
        box(hard, 0.4, 3.4, 0.4, steel, x, 31.5, z, { rz: x % 16 ? 0.5 : -0.5 });
    }
    for (const z of [8, 47, 86])
      for (const x of [-16, 16]) {
        box(hard, 0.2, 5, 0.2, steel, x, 32.5, z);
        hard.add(
          new THREE.ConeGeometry(2.6, 1.8, 10, 1, true),
          bk.lit(col("#4a5a4a")),
          at(x, 29.6, z),
        );
        lamp.add(new THREE.SphereGeometry(1, 8, 6), AMBER, at(x, 28.9, z));
      }

    // Windows: tall, arched, six down the left wall with the sun behind them, the same on the right in shade, two high
    // in each end wall.
    const window = (
      x: number,
      z: number,
      facing: number,
      c: THREE.Color,
      w = 7.4,
      y0 = 16,
      y1 = 30,
    ) => {
      const M = at(x, 0, z, 0, facing);
      const put = (
        m: Mass,
        g: THREE.BufferGeometry,
        cc: THREE.Color | ReturnType<Baker["lit"]>,
        px: number,
        py: number,
        pz: number,
      ) => m.add(g, cc, M.clone().multiply(at(px, py, pz)));
      put(lamp, chunk(w, y1 - y0 - w / 2, 0.1, 0.05), c, 0, (y0 + y1 - w / 2) / 2, 0.12);
      put(lamp, new THREE.CircleGeometry(w / 2, 14, 0, Math.PI), c, 0, y1 - w / 2, 0.17);
      // Its stone sill, and the bars across the glass.
      put(hard, chunk(w + 1.6, 0.7, 1, 0.1), bk.lit(col("#cdbfa6")), 0, y0 - 0.35, 0.4);
      for (const dx of [-w / 6, w / 6])
        put(hard, chunk(0.22, y1 - y0, 0.2, 0.04), bk.lit(col("#2c2420")), dx, (y0 + y1) / 2, 0.28);
      for (let y = y0 + 3; y < y1 - 1; y += 3.2)
        put(hard, chunk(w, 0.22, 0.2, 0.04), bk.lit(col("#2c2420")), 0, y, 0.28);
    };
    for (let i = 0; i < WINS; i++) {
      window(-WALL_X, WIN0 + i * WIN_STEP, Math.PI / 2, col("#fff1cc"));
      window(WALL_X, WIN0 + i * WIN_STEP, -Math.PI / 2, col("#9fc4e8").multiplyScalar(0.7));
    }
    for (const x of [-22, 22]) {
      window(x, Z0, 0, col("#dfe8f0").multiplyScalar(0.8), 5.6, 19, 30);
      window(x, Z1, Math.PI, col("#dfe8f0").multiplyScalar(0.8), 5.6, 19, 30);
    }

    for (const end of [0, 1]) {
      const z = (d: number) => (end ? CT.len + d : -d);
      const sx = end ? -1 : 1;
      const face = end ? -1 : 1;
      // Pads along the foot of the end wall in the house color, with a strip of the trim.
      for (let x = -40; x <= 40; x += 4) {
        if (Math.abs(Math.abs(x) - 34) < 3.9) continue;
        box(
          hard,
          3.8,
          6.4,
          0.7,
          x % 8 ? mixed(k.deep, col("#2a1410"), 0.35) : mixed(k.deep, col("#2a1410"), 0.5),
          x,
          3.3,
          z(WALL_Z - 0.4),
          { r: 0.3 },
        );
        // Years of backs and shoes: a scuffed band low down, and tape over a tear on one pad in three.
        box(hard, 3.5, 1.5, 0.74, mixed(k.deep, col("#1a0f0c"), 0.7), x, 1, z(WALL_Z - 0.4), {
          r: 0.2,
        });
        if ((x / 4) % 3 === 0)
          box(hard, 1.5, 0.3, 0.76, col("#b8b09a"), x + 0.6, 3.9 + (x % 8) * 0.1, z(WALL_Z - 0.4), {
            r: 0.05,
          });
      }
      box(hard, 62, 0.4, 0.5, k.trim, 0, 6.7, z(WALL_Z - 0.3));
      // Double doors in both corners, a lit sign over each.
      for (const s of [-1, 1]) {
        box(hard, 6.4, 8, 0.4, col("#5a3a26"), s * 34, 4, z(WALL_Z - 0.2), { r: 0.08 });
        box(hard, 0.2, 7.6, 0.5, col("#2a1a10"), s * 34, 3.9, z(WALL_Z - 0.25));
        // Dented kick plates and a push bar on each leaf.
        for (const dx of [-1.6, 1.6]) {
          box(hard, 2.8, 1.5, 0.46, col("#8a8478"), s * 34 + dx, 0.85, z(WALL_Z - 0.2), {
            r: 0.05,
          });
          box(hard, 2.4, 0.22, 0.6, col("#b0aa9c"), s * 34 + dx, 3.5, z(WALL_Z - 0.2), { r: 0.06 });
        }
        for (const dx of [-1.6, 1.6])
          box(
            lamp,
            1.4,
            2,
            0.1,
            col("#cfe0e8").multiplyScalar(0.5),
            s * 34 + dx,
            5.6,
            z(WALL_Z - 0.45),
            { glow: true },
          );
        box(lamp, 2.6, 0.9, 0.2, col("#4dff8a"), s * 34, 8.9, z(WALL_Z - 0.3), { glow: true });
      }
      // Banners: three either side of the basket, hung where the eye lands.
      for (let i = 0; i < 6; i++) {
        // (Right of the basket the board has the wall; two banners hang beyond it, higher, over the door.)
        if (i === 5) continue;
        const x = (i < 3 ? -24.5 + i * 6.2 : 27 + (i - 3) * 5.6) * sx;
        const up = i < 3 ? 7.3 : 9.7;
        const a: [number, number, number] = [x - 2.3 * face, up, z(WALL_Z - 0.6)];
        const b: [number, number, number] = [x + 2.3 * face, up, z(WALL_Z - 0.6)];
        cloth.put(
          a,
          b,
          8.6,
          part(i * 150, 0, 150, 282),
          bk.at(white, x, 12, z(WALL_Z - 1), 0, 0.2, face, 0.62),
        );
      }
      // The old board over one door, and the house's shield over the other.
      boards.push({
        a: [sx * 17 - 6.4 * face, 9.3, z(WALL_Z - 0.7)],
        b: [sx * 17 + 6.4 * face, 9.3, z(WALL_Z - 0.7)],
        h: 4.6,
      });
      box(hard, 13.4, 5.2, 0.5, col("#241a14"), sx * 17, 11.6, z(WALL_Z - 0.4), { r: 0.2 });
      // A rack of balls and a mop bucket: somebody still looks after this floor.
      for (let i = 0; i < 4; i++)
        hard.add(
          new THREE.SphereGeometry(0.42, 8, 6),
          bk.lit(col("#d9692a")),
          at(sx * (-37 + i * 0.95), 2.2, z(WALL_Z - 3)),
        );
      box(hard, 4.4, 0.16, 1.2, steel, sx * -35.6, 1.7, z(WALL_Z - 3));
      for (const dx of [-2, 2])
        box(hard, 0.16, 1.7, 1, steel, sx * -35.6 + dx, 0.85, z(WALL_Z - 3));
    }

    // Bleachers down both sides: five rows of worn wood, pulled out.
    for (const s of [-1, 1])
      for (let r = 0; r < 5; r++) {
        const x = s * (28.8 + r * 2.3);
        box(
          hard,
          1.5,
          0.24,
          84,
          r % 2 ? woodC : mixed(woodC, col("#c98a4a"), 0.5),
          x,
          1.5 + r * 1.2,
          CT.half,
          { r: 0.06 },
        );
        box(
          hard,
          0.16,
          1.2,
          84,
          mixed(woodC, col("#2a1a10"), 0.55),
          x - s * 0.7,
          0.9 + r * 1.2,
          CT.half,
        );
        box(
          hard,
          1.1,
          0.14,
          84,
          mixed(woodC, col("#2a1a10"), 0.35),
          x + s * 1.1,
          0.3 + r * 1.2,
          CT.half,
        );
      }

    this.bright = ctx.bright;
    this.board = new Board(
      {
        title: kit.name.toUpperCase(),
        band: [k.main, k.deep],
        letter: k.letter,
        dark: "#1b1410",
        home: "#ffb52e",
        away: "#f2e6c8",
        star: k.glow,
      },
      boards,
      this.keep,
      ctx.bright ? 1.15 : 1,
    );
    this.split(solid(hard, this.keep));
    const glow = solid(lamp, this.keep);
    this.lampMat.push(glow.material as THREE.MeshBasicMaterial);
    (glow.material as THREE.MeshBasicMaterial).color.setScalar(ctx.bright ? 1.7 : 1);
    this.split(glow);
    // (The glow is always drawn, so it is the one that is asked where the camera is.)
    const eye = new THREE.Vector3();
    glow.onBeforeRender = (_r, _s, camera) =>
      this.seen(this.group.worldToLocal(camera.getWorldPosition(eye)));

    // Brick: fat courses, four tones, pale mortar.
    const [bc, b] = canvas(256, 256);
    const rnd = roll(5);
    b.fillStyle = "#8f7c68";
    b.fillRect(0, 0, 256, 256);
    const tones = ["#7e3c2c", "#6f3326", "#8a4632", "#74382a", "#5e2c22", "#83503c"];
    for (let r = 0; r < 8; r++)
      for (let i = -1; i < 4; i++) {
        b.fillStyle = tones[Math.floor(rnd() * tones.length)]!;
        b.fillRect(i * 64 + (r % 2) * 32 + 2, r * 32 + 2, 60, 28);
        if (i === 3 && r % 2) b.fillRect(-32 + 2, r * 32 + 2, 60, 28);
      }
    // Age: a few bricks replaced in a paler clay, soot in soft patches, a run of damp down from a sill.
    b.fillStyle = "#a8684a";
    for (const [bx, by] of [
      [66, 34],
      [194, 130],
      [34, 194],
    ] as const)
      b.fillRect(bx, by, 60, 28);
    for (const [sx0, sy0, sr] of [
      [60, 70, 70],
      [190, 200, 80],
      [230, 40, 50],
    ] as const) {
      const sg = b.createRadialGradient(sx0, sy0, 0, sx0, sy0, sr);
      sg.addColorStop(0, "rgba(20,10,8,0.34)");
      sg.addColorStop(1, "rgba(20,10,8,0)");
      b.fillStyle = sg;
      b.fillRect(0, 0, 256, 256);
    }
    b.fillStyle = "rgba(20,12,10,0.22)";
    b.fillRect(118, 0, 14, 256);
    const bt = this.keep(new THREE.CanvasTexture(bc));
    bt.colorSpace = THREE.SRGBColorSpace;
    bt.wrapS = bt.wrapT = THREE.RepeatWrapping;
    bt.anisotropy = Math.min(4, ctx.aniso);
    const bm = new THREE.Mesh(
      this.keep(brick.build()),
      this.keep(
        new THREE.MeshBasicMaterial({
          map: bt,
          vertexColors: true,
          fog: false,
          side: THREE.DoubleSide,
        }),
      ),
    );
    bm.frustumCulled = false;
    this.split(bm);

    // Banners and the board.
    const [cv, c] = canvas(BW, BH);
    for (let i = 0; i < 6; i++) {
      const x0 = i * 150;
      const base =
        i % 2 ? mixed(k.letter, col("#e8dcc0"), 0.6) : mixed(k.deep, col("#2a1c16"), 0.25);
      const ink =
        i % 2 ? css(mixed(k.main, k.deep, 0.5)) : css(mixed(k.letter, col("#ffffff"), 0.3));
      c.save();
      c.beginPath();
      c.moveTo(x0 + 6, 0);
      c.lineTo(x0 + 144, 0);
      c.lineTo(x0 + 144, 236);
      c.lineTo(x0 + 75, 282);
      c.lineTo(x0 + 6, 236);
      c.closePath();
      c.clip();
      const g = c.createLinearGradient(0, 0, 0, 282);
      g.addColorStop(0, css(base));
      g.addColorStop(1, css(mixed(base, col("#3a1c10"), 0.3)));
      c.fillStyle = g;
      c.fillRect(x0, 0, 150, 282);
      c.strokeStyle = ink;
      c.lineWidth = 6;
      c.strokeRect(x0 + 15, 9, 120, 300);
      const [w1, w2] = WON[i]!.split(" ");
      word(c, w1!, x0 + 75, 46, 30, ink, { max: 104, lean: 0 });
      if (w2) word(c, w2, x0 + 75, 82, 30, ink, { max: 104, lean: 0 });
      star(c, x0 + 75, 128, 18, ink);
      word(c, YEARS[i]!, x0 + 75, 184, 52, ink, { max: 108, lean: 0 });
      c.restore();
    }
    // The board: black tin, the house and the guests, bulbs for the numbers.
    c.fillStyle = "#1b1410";
    c.fillRect(0, 290, 448, 200);
    c.strokeStyle = "#8a6a3a";
    c.lineWidth = 8;
    c.strokeRect(6, 296, 436, 188);
    word(c, "HOME", 112, 330, 34, "#f2e6c8", { max: 160, lean: 0 });
    word(c, "GUESTS", 336, 330, 34, "#f2e6c8", { max: 160, lean: 0 });
    word(c, "21", 112, 412, 100, "#ffb52e", { max: 170, lean: 0 });
    word(c, "18", 336, 412, 100, "#ffb52e", { max: 170, lean: 0 });
    word(c, kit.name.toUpperCase(), 224, 468, 22, css(k.glow), { max: 300, lean: 0 });
    const ct = this.keep(new THREE.CanvasTexture(cv));
    ct.colorSpace = THREE.SRGBColorSpace;
    ct.anisotropy = Math.min(4, ctx.aniso);
    const cm = new THREE.Mesh(
      this.keep(cloth.build()),
      this.keep(
        new THREE.MeshBasicMaterial({
          map: ct,
          vertexColors: true,
          fog: false,
          alphaTest: 0.5,
          side: THREE.DoubleSide,
        }),
      ),
    );
    cm.frustumCulled = false;
    this.split(cm);
  }

  private crowd() {
    const { ctx } = this;
    const rnd = roll(77);
    const all: Person[] = [];
    for (const s of [-1, 1])
      for (let r = 0; r < 5; r++)
        for (let z = 6; z <= 88; z += 2.4) {
          if (rnd() < 0.38 + r * 0.06) continue;
          const [shirt, legs] = dress(rnd, ctx.k.main, 0.4);
          all.push({
            x: s * (28.8 + r * 2.3) + (rnd() - 0.5) * 0.3,
            y: 0.2 + r * 1.2,
            z: z + (rnd() - 0.5) * 0.5,
            turn: -s * (Math.PI / 2) + (rnd() - 0.5) * 0.5,
            shirt,
            legs,
            k: 0.45 + rnd() * 0.55,
            pose: 1,
            // (The two rows by the floor are the ones anybody looks at.)
            far: r >= 2,
            size: 0.93 + rnd() * 0.17,
          });
        }
    // Standing room: a row along each end wall in front of the pads, leaning in, with a gap left under the basket.
    for (const end of [0, 1])
      for (let x = -31; x <= 31; x += 2.3) {
        if (Math.abs(x) < 7.5 || rnd() < 0.12) continue;
        const [shirt, legs] = dress(rnd, ctx.k.main, 0.3, 0.9);
        all.push({
          x: x + (rnd() - 0.5) * 0.5,
          y: 0,
          z: end ? CT.len + WALL_Z - 2.2 - rnd() * 0.5 : -WALL_Z + 2.2 + rnd() * 0.5,
          turn: (end ? Math.PI : 0) + (rnd() - 0.5) * 0.5 - x * 0.012 * (end ? -1 : 1),
          shirt,
          legs,
          k: 0.5 + rnd() * 0.5,
          pose: 0,
          size: 0.8 + rnd() * 0.38,
        });
      }
    // A second row against the pads, up on the bottom bench, gaps between. (From a roll of its own: nobody above moves.)
    const back = roll(78);
    for (const end of [0, 1])
      for (let x = -30; x <= 30; x += 2.8) {
        if (Math.abs(x) < 8.5 || back() < 0.35) continue;
        const [shirt, legs] = dress(back, ctx.k.main, 0.3, 0.7);
        all.push({
          x: x + (back() - 0.5) * 0.6,
          y: 0.6,
          z: end ? CT.len + WALL_Z - 0.9 : -WALL_Z + 0.9,
          turn: (end ? Math.PI : 0) + (back() - 0.5) * 0.6,
          shirt,
          legs,
          k: 0.5 + back() * 0.5,
          pose: 0,
          far: true,
          size: 0.85 + back() * 0.3,
        });
      }
    // A few on their feet by the doors.
    for (const end of [0, 1])
      for (const x of [-30, -27.5, 29, 31.5, 38]) {
        const [shirt, legs] = dress(rnd, ctx.k.main, 0.3);
        all.push({
          x,
          y: 0,
          z: end ? CT.len + WALL_Z - 3 - rnd() * 2 : -WALL_Z + 3 + rnd() * 2,
          turn: (end ? Math.PI : 0) + (rnd() - 0.5),
          shirt,
          legs,
          k: 0.5,
          pose: 0,
          size: 1,
        });
      }
    this.people = new People(
      ctx.lite ? all.filter((_, i) => i % 2 === 0) : all,
      {
        key: new THREE.Vector4(0, 26, CT.half, 1),
        keyC: col("#ffe0b0").multiplyScalar(1.25),
        reach: 70,
        shade: col("#3a2a24"),
        rim: col("#ffe9c4").multiplyScalar(0.22),
        haze: col("#2a1c16"),
        thick: 0,
      },
      this.keep,
      5,
      ctx.lite,
    );
    this.group.add(this.people.group);
  }

  /** The sun through six windows, standing in the dust; and the dust. */
  private light() {
    const list = [];
    for (let i = 0; i < WINS; i++) {
      const z = WIN0 + i * WIN_STEP;
      list.push({
        from: [-WALL_X + 0.5, 23, z] as [number, number, number],
        to: (six() ? [-5, 0, z + 14] : [-17, 0, z + 9.7]) as [number, number, number],
        r0: 3.6,
        r1: 6.4,
        c: col("#ffd89a"),
      });
    }
    const shafts = cones(list, this.keep, this.u.t, six() ? 0.56 : 0.32);
    const rnd = roll(3);
    const motes: Parameters<typeof dots>[0] = [];
    for (let i = 0; i < 70; i++)
      motes.push({
        at: [-38 + rnd() * 26, 2 + rnd() * 18, -8 + rnd() * 110],
        size: 0.5 + rnd() * 0.5,
        kind: 2,
        c: col("#ffe6b8").multiplyScalar(0.5),
      });
    const halos: Parameters<typeof dots>[0] = [];
    for (const z of [8, 47, 86])
      for (const x of [-16, 16])
        halos.push({ at: [x, 28.8, z], size: 11, kind: 0, c: AMBER.clone().multiplyScalar(0.5) });
    const d = dots(motes, this.keep, this.u.t);
    // (The lamps' halos go with the lamps when the camera is above them.)
    const h = dots(halos, this.keep, this.u.t);
    this.lampDots = h;
    this.air.push(shafts, d, h);
    this.group.add(shafts, d, h);
  }

  // Three answers and no more: the net and the bleachers on a dunk, the hanging lamps shaken by it, and a glow on
  // the players while a squad is on fire.
  override shout(text: string, mine = true) {
    this.board.shout(text, mine);
    if (/ON FIRE/.test(text)) this.fire = 10;
    if (/DUNK|OOP|GLASS/.test(text)) {
      this.slam = 1;
      this.onBig?.(this.end);
      this.hype = Math.max(this.hype, 1);
    }
  }
  override setScore(home: number, away: number) {
    this.board.setScore(home, away);
  }
  protected live(dt: number, clock: number) {
    this.ground.uPlay.value.set(this.ball.x * 0.5, this.ball.y);
    this.people.tick(this.u.t.value, this.u.loud.value, this.u.hush.value);
    this.board.tick(dt);
    // The middle letter turns with the camera, so it reads the right way up from both baskets.
    if (this.letter) this.letter.rotation.z = this.turn;
    this.slam = Math.max(0, this.slam - dt * 0.7);
    this.fire = Math.max(0, this.fire - dt);
    this.heat += (Math.min(1, this.fire) - this.heat) * Math.min(1, dt * 2.5);
    // The lamps flicker as the floor shakes, and the whole hall dips and comes back with them.
    const jolt = this.slam * this.slam * (0.5 + 0.5 * Math.sin(clock * 31));
    if (this.bright) for (const m of this.lampMat) m.color.setScalar(1.7 * (1 - jolt * 0.45));
    this.ground.uCourt.value = (1 - this.mood.show * 0.7) * (1 - jolt * 0.22);
  }
  override noBeams() {
    this.noAir = true;
    for (const o of this.air) o.visible = false;
  }
  override plain() {
    this.bright = false;
    for (const m of this.lampMat) m.color.setScalar(1);
  }
  override thin(part: number) {
    this.people.thin(part);
  }
}

export function make(ctx: PlaceCtx): Made {
  const spot = new Gym(ctx);
  const hoops = new Hoops(
    {
      kind: "wall",
      main: ctx.k.main,
      trim: ctx.k.letter,
      net: "cord",
      shade: col("#6a4a3a"),
      wall: WALL_Z,
    },
    ctx.keep,
  );
  spot.onBig = (end) => hoops.whip(end);
  spot.onWall = (end, gone) => hoops.noStruts(end, gone);
  return {
    spot,
    hoops,
    lights: {
      // (The windows' side: low and gold, so each of them has a sunny and a shady side.)
      key: six() ? { c: "#ffd391", i: 3.5, at: [-34, 26, 8] } : { c: "#ffe6bc", i: 2.7, at: [-24, 36, 15] },
      fixed: false,
      sky: six() ? { up: "#c4ccf0", down: "#c07a44", i: 0.95 } : { up: "#ffe2bc", down: "#c07a44", i: 1.25 },
      back: [
        // (From the sides, level with the play, not from behind the camera: five on five looks straight down the floor,
        // and two lamps at the lens's back lit every man's back flat and pale.)
        { c: "#fff4dc", i: 1.2, at: [-36, 24, -6] },
        { c: "#ffc890", i: 1.1, at: [32, 18, -6] },
      ],
      fog: null,
      blob: { c: "#1c0903", a: 0.75 },
      edge: [0.12, 0.11, 0.1],
    },
  };
}
