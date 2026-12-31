/**
 * Rebuild NBA · Gameday — the arcade building (arcade-scene.ts makes it instead of arena3d.ts when the arcade look is
 * on). Chunky fans in sections with a life of their own, lit boards, two decks, big screens, beams through the haze.
 *
 * Scenery only: it never reads the game. The whole shell is one painted draw, every lamp another; the crowd is a few
 * instanced draws that move on the graphics chip. Feet: X across (0 = middle), Y up, Z along the floor (0 to 94).
 */
import { emptied } from "@/components/rebuild/gameday/let-go";
import * as THREE from "three";
import { glassOnly } from "../../glass";
import { BOARD_X, BOARD_Z } from "./arcade-floor";
import { six } from "./arcade-six";
import { houseSays } from "../../gameday/audio/house";
import { lightUp, RING, ROOM, type Room, type Style } from "./arcade-light";
import {
  at,
  badge,
  canvas,
  css,
  INK,
  Mass,
  MID,
  mixed,
  NIGHT,
  roll,
  speed,
  star,
  TAU,
  word,
  type ArcadeKit,
  type Colors,
} from "./arcade-kit";

const A0 = RING.a;
const B0 = RING.b;
const R0 = RING.r;
const DEEP = 2.9;
/** The lower bowl, then the second deck behind the first ribbon. */
const LOW = { rows: 5, o: 0, y: 2.1, up: 1.65 };
const TOP = { rows: 5, o: 17, y: 14.8, up: 1.95 };
const AISLES = 26;

type Along = [number, number, number];
/** A point `d` feet along a rounded rectangle (half sizes a, b, corner r): x, z, and the way it faces (inward). */
function along(d: number, a: number, b: number, r: number): Along {
  const sx = 2 * (a - r);
  const sz = 2 * (b - r);
  const q = (Math.PI / 2) * r;
  const total = 2 * sx + 2 * sz + 4 * q;
  let t = ((d % total) + total) % total;
  if (t < sx) return [-a + r + t, -b, 0];
  t -= sx;
  if (t < q) return [a - r + Math.sin(t / r) * r, -b + r - Math.cos(t / r) * r, -t / r];
  t -= q;
  if (t < sz) return [a, -b + r + t, -Math.PI / 2];
  t -= sz;
  if (t < q)
    return [a - r + Math.cos(t / r) * r, b - r + Math.sin(t / r) * r, -Math.PI / 2 - t / r];
  t -= q;
  if (t < sx) return [a - r - t, b, Math.PI];
  t -= sx;
  if (t < q) return [-a + r - Math.sin(t / r) * r, b - r + Math.cos(t / r) * r, Math.PI - t / r];
  t -= q;
  if (t < sz) return [-a, b - r - t, Math.PI / 2];
  t -= sz;
  return [-a + r - Math.cos(t / r) * r, -b + r - Math.sin(t / r) * r, Math.PI / 2 - t / r];
}
const lap = (a: number, b: number, r: number) => 4 * (a - r) + 4 * (b - r) + TAU * r;
const ringAt = (u: number, o: number): Along =>
  along(u * lap(A0 + o, B0 + o, R0 + o), A0 + o, B0 + o, R0 + o);

const _white = new THREE.Color("#ffffff");
const SKINS = ["#f0b98d", "#d99b6c", "#b57a4c", "#8f5a36", "#6b4027", "#f5c9a4"];
const HAIRS = ["#1d1730", "#3a2130", "#5b2f22", "#14112a", "#c98a3a", "#8a4a26"];
const SHIRTS = [
  "#eef0ff",
  "#5a63d8",
  "#2fb4c8",
  "#f2b63c",
  "#8a56d6",
  "#3a3f86",
  "#e8e4f8",
  "#4a7be0",
];

/** Six down from the roof, four up from behind the basket. */
const BEAMS = 10;

const THEIRS = new THREE.Color("#5a58d8");

interface Fan {
  x: number;
  y: number;
  z: number;
  turn: number;
  shirt: THREE.Color;
  /** How lively he is, and whether he is on his feet. */
  k: number;
  up: number;
  size: number;
  /** Has the boards right in front of him: nothing in his hands. */
  front?: boolean;
  /** Which block between two aisles he sits in. */
  b?: number;
}

export interface ArcadeOpts {
  away: Colors;
  awayName: string;
  awayAb: string;
  /** No crowd, house lights: the empty building for a shootaround. */
  quiet: boolean;
  /** Bright things may be brighter than white (there is a glow pass). */
  bright: boolean;
  room: Room;
  style: Style;
}
/** What the game is up to, as far as the building cares. */
export interface Mood {
  /** 1 = the lights-out show before the tip. */
  show: number;
  /** The last two minutes. */
  late: boolean;
  /** Free throws: everybody holds their breath. */
  hush: boolean;
  /** The visitor is at the line: the seats behind that basket wave. */
  wag?: boolean;
  /** Somebody is running with it: they lean in. */
  run: boolean;
}

/** What the fans' boards say, one under the other: words that fit any game (no names: nobody's career is this one, as far as the building knows). */
function signWords(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 256;
  const x = c.getContext("2d")!;
  x.fillStyle = "#000";
  x.fillRect(0, 0, 128, 256);
  x.fillStyle = "#fff";
  x.textAlign = "center";
  x.textBaseline = "middle";
  ["LET'S GO", "LOUD", "HI MOM", "DEFENSE"].forEach((w, i) => {
    x.font = `900 ${w.length > 4 ? 34 : 52}px Impact, "Arial Black", sans-serif`;
    x.fillText(w, 64, i * 64 + 34, 116);
  });
  return new THREE.CanvasTexture(c);
}

export class ArcadeArena {
  readonly group = new THREE.Group();
  private trash: { dispose(): void }[] = [];
  private u = {
    t: { value: 0 },
    loud: { value: 0 },
    /** Seconds since the home side's last big play (a dunk, a block, a basket on the buzzer): the rows rise for it. */
    surge: { value: 99 },
    /** Round 6: behind which basket that was (0 or 1). */
    slamEnd: { value: 0 },
    gasp: { value: 9 },
    wag: { value: 0 },
    lineEnd: { value: 0 },
    /** Seconds since each bench was up for something of its own (the visitors', ours), and how much it was (bench-ups.ts). */
    benchT: { value: new THREE.Vector2(99, 99) },
    benchK: { value: new THREE.Vector2(0, 0) },
    /** Seconds since each side last put somebody in (the visitors', ours). */
    subT: { value: new THREE.Vector2(99, 99) },
    /** 1 while the visitors are on a run: everybody sits still. */
    still: { value: 0 },
    wave: { value: 9 },
    night: { value: NIGHT },
    haze: { value: new THREE.Color() },
    warm: { value: new THREE.Color("#ffd9ae") },
    rim: { value: new THREE.Color() },
    lean: { value: 0 },
    hush: { value: 0 },
    dark: { value: 0 },
  };
  /** Round 6 (arcade-six.ts). */
  private readonly six = six();
  mood: Mood = { show: 0, late: false, hush: false, run: false };
  private hype = 0;
  private shoutT = 0;
  private sweep = 0;
  private crowd: THREE.InstancedMesh[] = [];
  private led: { cv: HTMLCanvasElement; t: THREE.CanvasTexture };
  private low: { cv: HTMLCanvasElement; t: THREE.CanvasTexture };
  private screen: { cv: HTMLCanvasElement; t: THREE.CanvasTexture };
  private score = { home: 0, away: 0, q: 1, time: "" };
  private scoreText = "";
  private call: { text: string; mine: boolean } | null = null;
  private lit: { m: THREE.MeshBasicMaterial; k: number }[] = [];
  private neon!: THREE.MeshBasicMaterial;
  private wall!: THREE.MeshBasicMaterial;
  private beams: THREE.Mesh | null = null;
  private beamU = {
    from: { value: [] as THREE.Vector3[] },
    targets: { value: Array.from({ length: BEAMS }, () => new THREE.Vector3()) },
    /** How thick the light from the roof is, and the light standing behind the basket. */
    k: { value: 0.2 },
    back: { value: 0.2 },
  };
  private paper: THREE.Mesh;
  private paperU = { t0: { value: 99 }, rain: { value: 0 }, end: { value: 0 } };
  private paperLeft = 0;
  private winning = 0;
  /** Where the roaming lights land (x, z, radius, strength): the floor paints them (arcade-floor.ts). */
  readonly spots = [0, 1, 2, 3].map(() => new THREE.Vector4(0, 47, 9, 0));
  readonly spill = new THREE.Color();

  constructor(
    private readonly kit: ArcadeKit,
    private readonly k: Colors,
    private readonly o: ArcadeOpts,
  ) {
    this.beamU.from.value = this.rigSpots();
    this.u.haze.value.copy(k.haze);
    // A pale color throws far more light than a deep one; every home should be as dark in the stands.
    const g = k.glow;
    this.throwK = Math.min(1, 0.24 / (0.2126 * g.r + 0.7152 * g.g + 0.0722 * g.b));
    this.u.rim.value.copy(mixed(k.glow, new THREE.Color("#8f9bff"), 0.55));
    this.shell();
    const text = (w: number, h: number) => {
      const [cv] = canvas(w, h);
      const t = this.keep(new THREE.CanvasTexture(cv));
      t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = THREE.RepeatWrapping;
      t.anisotropy = 4;
      return { cv, t };
    };
    this.led = text(2048, 64);
    this.low = text(2048, 64);
    this.screen = text(1024, 448);
    this.boards();
    this.screens();
    this.people();
    this.light();
    this.paper = this.confetti();
    this.paintAll();
  }

  private keep = <T extends { dispose(): void }>(o: T): T => {
    this.trash.push(o);
    return o;
  };
  private glow(m: THREE.MeshBasicMaterial, k: number) {
    this.lit.push({ m, k });
    m.color.setScalar(this.o.bright ? k : 1);
    return m;
  }

  // ── the shell ─────────────────────────────────────────────────────────────

  /** Stands, walls, roof and rig: one draw, its light painted in. Lamps and tubes: another. */
  private shell() {
    const { k } = this;
    const solid = new Mass();
    const lamp = new Mass();
    const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
    const N = 112;
    const night = NIGHT;
    // Paint only: the light on it is worked out as it is drawn (arcade-light.ts).
    const reach = (c: THREE.Color, _y: number) => mixed(night, c, 0.85);
    const band = (
      m: Mass,
      o0: number,
      y0: number,
      o1: number,
      y1: number,
      c0: THREE.Color,
      c1: THREE.Color = c0,
      n = N,
    ) => {
      for (let i = 0; i < n; i++) {
        const [ax, az] = ringAt(i / n, o0);
        const [bx, bz] = ringAt((i + 1) / n, o0);
        const [cx, cz] = ringAt((i + 1) / n, o1);
        const [dx, dz] = ringAt(i / n, o1);
        m.quad(
          v(ax, y0, az + MID),
          v(bx, y0, bz + MID),
          v(cx, y1, cz + MID),
          v(dx, y1, dz + MID),
          c0,
          c1,
        );
      }
    };
    // The slab under everything, dark past the apron.
    const slab = mixed(night, k.deep, 0.35);
    solid.quad(
      v(-140, -0.08, 210),
      v(140, -0.08, 210),
      v(140, -0.08, -110),
      v(-140, -0.08, -110),
      slab,
    );
    // A walkway between the boards and the stands, then the padded wall.
    band(solid, -1, 0, -1, 2.1, reach(k.deep, 0), reach(k.main, 0));
    band(lamp, -1.02, 1.95, -1.02, 2.15, k.glow);
    const step = new THREE.Color("#4b4aa8");
    const seat = mixed(new THREE.Color("#3a3a92"), k.deep, 0.2);
    for (const d of [LOW, TOP]) {
      for (let r = 0; r < d.rows; r++) {
        const o = d.o + r * DEEP - 1;
        const y = d.y + r * d.up;
        band(solid, o, y, o + DEEP, y, reach(step, y * 0.8), reach(step, y).multiplyScalar(0.3));
        // The step's rounded front edge catches the light.
        band(
          solid,
          o + DEEP - 0.16,
          y + d.up + 0.02,
          o + DEEP + 0.12,
          y + d.up + 0.05,
          new THREE.Color("#a9a8ff"),
        );
        band(
          solid,
          o + DEEP,
          y,
          o + DEEP,
          y + d.up,
          reach(seat, y).multiplyScalar(0.25),
          reach(seat, y),
        );
        // A small warm lamp on every aisle step.
        for (let i = 0; i < AISLES; i++) {
          const [x, z, turn] = ringAt((i + 0.095) / AISLES, o + DEEP - 0.06);
          const cx = Math.cos(turn) * 1.15;
          const cz = -Math.sin(turn) * 1.15;
          const warm = new THREE.Color("#ffb65c").multiplyScalar(d === LOW ? 0.6 : 0.4);
          const [px, pz] = ringAt((i + 0.095) / AISLES, o + 0.4);
          const tread = reach(new THREE.Color("#8f8ff0"), y);
          solid.quad(
            v(px - cx, y + 0.02, pz - cz + MID),
            v(px + cx, y + 0.02, pz + cz + MID),
            v(x + cx, y + 0.02, z + cz + MID),
            v(x - cx, y + 0.02, z - cz + MID),
            tread,
          );
          lamp.quad(
            v(x - cx, y + 0.3, z - cz + MID),
            v(x + cx, y + 0.3, z + cz + MID),
            v(x + cx, y + 0.5, z + cz + MID),
            v(x - cx, y + 0.5, z - cz + MID),
            warm,
          );
        }
      }
    }
    // Between the decks: a lip for the ribbon board, and a row of lit boxes behind it.
    const lowTop = LOW.y + LOW.rows * LOW.up;
    const lo = LOW.o + LOW.rows * DEEP - 1;
    const black = mixed(night, k.deep, 0.2).multiplyScalar(0.6);
    band(solid, lo, lowTop, lo, 15.6, black);
    band(solid, lo, 15.6, TOP.o - 1, TOP.y, black);
    const hi = TOP.o + TOP.rows * DEEP - 1;
    const hiY = TOP.y + TOP.rows * TOP.up;
    band(solid, hi, hiY, hi, hiY + 6.4, black, mixed(night, k.main, 0.2));
    // Boxes: warm windows with somebody in them.
    const L = 96;
    for (let i = 0; i < L; i++) {
      if (i % 4 === 3) continue;
      const [ax, az] = ringAt((i + 0.1) / L, hi - 0.05);
      const [bx, bz] = ringAt((i + 0.9) / L, hi - 0.05);
      const c =
        (i * 7) % 5 === 0
          ? k.glow.clone().multiplyScalar(0.6)
          : new THREE.Color("#ff9d4a").multiplyScalar(0.34 + ((i * 13) % 7) * 0.05);
      lamp.quad(
        v(ax, hiY + 0.9, az + MID),
        v(bx, hiY + 0.9, bz + MID),
        v(bx, hiY + 2.9, bz + MID),
        v(ax, hiY + 2.9, az + MID),
        c.clone().multiplyScalar(0.5),
        c,
      );
    }
    // The roof goes to haze.
    const haze = k.haze.clone().multiplyScalar(0.8);
    band(
      solid,
      hi + 30,
      hiY + 24,
      hi + 18,
      66,
      mixed(night, haze, 0.6),
      night.clone().multiplyScalar(0.55),
      48,
    );
    band(
      solid,
      hi + 18,
      66,
      -30,
      70,
      night.clone().multiplyScalar(0.55),
      night.clone().multiplyScalar(0.3),
      48,
    );

    // The rig: chunky trusses with lamps in them, and a lit ring over center court.
    const truss = night.clone().multiplyScalar(0.55);
    const slim = (
      w: number,
      h: number,
      d: number,
      x: number,
      y: number,
      z: number,
      c: THREE.Color,
      m = solid,
      ry = 0,
    ) => m.add(new THREE.BoxGeometry(w, h, d), c, at(x, y, z, 0, ry));
    const bulb = new THREE.Color("#fff0d4");
    if (this.o.style.rig === 1) {
      // A ring of light that follows the floor.
      for (const [o, y] of [
        [-20, 54],
        [-13, 57],
      ] as const) {
        band(solid, o - 0.9, y, o + 0.9, y, truss, truss, 48);
        band(solid, o - 0.9, y, o - 0.9, y + 1.6, truss, truss, 48);
        band(lamp, o - 0.7, y - 0.08, o + 0.7, y - 0.08, o < -15 ? bulb : k.glow, undefined, 48);
      }
    } else if (this.o.style.rig === 2) {
      // Crossed trusses.
      for (const s of [-1, 1])
        for (const z of [8, 47, 86]) {
          slim(76, 1.5, 1.5, 0, 55, z, truss, solid, s * 0.62);
          for (let i = -3; i <= 3; i++)
            slim(
              3.2,
              0.5,
              2,
              i * 10.4 * Math.cos(0.62),
              54,
              z - s * i * 10.4 * Math.sin(0.62),
              i % 2 ? k.glow : bulb,
              lamp,
              s * 0.62,
            );
        }
    } else {
      for (const z of [-14, 8, 30, 64, 86, 108]) {
        slim(84, 1.5, 1.5, 0, 55, z, truss);
        for (let x = -36; x <= 36; x += 9) slim(3.4, 0.5, 2, x, 54, z, bulb, lamp);
      }
      for (const x of [-34, 34]) slim(1.5, 1.5, 130, x, 56.5, MID, truss);
    }
    // The board over center court.
    const cube = new THREE.CylinderGeometry(13.6, 11.4, 1.3, 8).rotateY(Math.PI / 8);
    solid.add(cube, night.clone().multiplyScalar(0.7), at(0, 41, MID));
    solid.add(
      new THREE.CylinderGeometry(12.4, 13.4, 1.3, 8).rotateY(Math.PI / 8),
      night.clone().multiplyScalar(0.7),
      at(0, 52.6, MID),
    );
    lamp.add(
      new THREE.CylinderGeometry(13.8, 13.8, 0.35, 8, 1, true).rotateY(Math.PI / 8),
      k.glow,
      at(0, 41.9, MID),
    );
    lamp.add(
      new THREE.CylinderGeometry(13.6, 13.6, 0.35, 8, 1, true).rotateY(Math.PI / 8),
      k.glow,
      at(0, 51.8, MID),
    );

    // Benches either side of the scorer's table, and what the front row sits on.
    for (const z of [19, 75]) {
      // (The seat is 1.6 feet up, a quarter of an ordinary man: how the sitting moves are made.)
      slim(1.6, 0.5, 27, 32.4, 1.37, z, mixed(k.main, night, 0.25));
      slim(0.5, 2, 27, 33.3, 2.3, z, mixed(k.main, night, 0.35));
      slim(0.7, 0.3, 27.4, 33.3, 3.4, z, mixed(k.trim, night, 0.15));
    }
    const plat = mixed(night, k.deep, 0.4);
    slim(4.2, 0.9, 112, -33.4, 0.45, MID, plat);
    for (const z of [MID - 59.3 + 0.6, MID + 59.3 - 0.6]) slim(62, 0.9, 2, 0, 0.45, z, plat);

    const g = this.keep(solid.build());
    const m = new THREE.Mesh(
      g,
      (this.wall = lightUp(
        this.keep(
          new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }),
        ),
        this.o.room,
      )),
    );
    m.frustumCulled = false;
    const g2 = this.keep(lamp.build());
    this.neon = this.glow(
      this.keep(
        new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }),
      ),
      1.9,
    );
    const m2 = new THREE.Mesh(g2, this.neon);
    m2.frustumCulled = false;
    this.group.add(m, m2);
  }

  // ── boards ────────────────────────────────────────────────────────────────

  private strip(
    paths: { a: Along[]; y0: number; y1: number; u0: number; u1: number; lean?: number }[],
    mat: THREE.Material,
  ) {
    const pos: number[] = [];
    const uv: number[] = [];
    for (const s of paths) {
      const n = s.a.length - 1;
      let run = 0;
      const total = s.a
        .slice(1)
        .reduce((t, p, i) => t + Math.hypot(p[0] - s.a[i]![0], p[1] - s.a[i]![1]), 0);
      for (let i = 0; i < n; i++) {
        const [ax, az] = s.a[i]!;
        const [bx, bz] = s.a[i + 1]!;
        const d = Math.hypot(bx - ax, bz - az);
        const p = s.u0 + ((s.u1 - s.u0) * run) / total;
        const q = s.u0 + ((s.u1 - s.u0) * (run + d)) / total;
        run += d;
        for (const [x, z, y, uu, vv] of [
          [ax, az, s.y0, p, 0],
          [bx, bz, s.y0, q, 0],
          [bx, bz, s.y1, q, 1],
          [ax, az, s.y0, p, 0],
          [bx, bz, s.y1, q, 1],
          [ax, az, s.y1, p, 1],
        ] as const) {
          pos.push(x, y, z);
          uv.push(uu, vv);
        }
      }
    }
    const g = this.keep(new THREE.BufferGeometry());
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    const m = new THREE.Mesh(g, mat);
    m.frustumCulled = false;
    this.group.add(m);
    return m;
  }

  private boards() {
    // Floor level: baselines, the left sideline and the scorer's table. The benches are left open.
    const low = this.glow(
      this.keep(
        new THREE.MeshBasicMaterial({ map: this.low.t, fog: false, side: THREE.DoubleSide }),
      ),
      1.05,
    );
    const z0 = -BOARD_Z;
    const z1 = 2 * MID + BOARD_Z;
    const X = BOARD_X;
    const c = 3;
    const size = (a: Along[]) =>
      a.slice(1).reduce((t, p, i) => t + Math.hypot(p[0] - a[i]![0], p[1] - a[i]![1]), 0);
    // One run from the near right corner round to the far right one, so no word is cut where two boards meet.
    const near: Along[] = [
      [X, 92, 0],
      [X, z1 - c, 0],
      [X - 0.9, z1 - 0.9, 0],
      [X - c, z1, 0],
      [0, z1, 0],
    ];
    const side: Along[] = [
      [0, z1, 0],
      [-X + c, z1, 0],
      [-X + 0.9, z1 - 0.9, 0],
      [-X, z1 - c, 0],
      [-X, MID, 0],
      [-X, z0 + c, 0],
      [-X + 0.9, z0 + 0.9, 0],
      [-X + c, z0, 0],
      [0, z0, 0],
    ];
    const far: Along[] = [
      [0, z0, 0],
      [X - c, z0, 0],
      [X - 0.9, z0 + 0.9, 0],
      [X, z0 + c, 0],
      [X, 3, 0],
    ];
    // Two full turns of the words from basket to basket: both baskets stand in the gap between two of them.
    const T = size(side) / 2;
    const put = (a: Along[], u0: number) => ({ a, y0: 0.25, y1: 2.75, u0, u1: u0 + size(a) / T });
    const paths = [
      put(near, 0.5 - size(near) / T),
      put(side, 0.5),
      put(far, 0.5),
      put(
        [
          [X, 35, 0],
          [X, 59, 0],
        ],
        0.375 - 12 / T,
      ),
    ];
    this.strip(paths, low);
    // Their cases: a lit line along the top edge, and a dark back so nobody reads them from behind.
    const cap = new Mass();
    const top = new Mass();
    const ink = mixed(NIGHT, this.k.deep, 0.3).multiplyScalar(0.8);
    const dark = ink.clone().multiplyScalar(0.6);
    for (const p of paths) {
      // Away from the floor: to the right of the way the words run is inside, so out is the other side.
      const out = p.a.map(([x, z], i): [number, number] => {
        const [ax, az] = p.a[Math.max(0, i - 1)]!;
        const [bx, bz] = p.a[Math.min(p.a.length - 1, i + 1)]!;
        const d = Math.hypot(bx - ax, bz - az);
        return [x + ((bz - az) / d) * 0.55, z - ((bx - ax) / d) * 0.55];
      });
      for (let i = 0; i < p.a.length - 1; i++) {
        const [ax, az] = p.a[i]!;
        const [bx, bz] = p.a[i + 1]!;
        const [cx, cz] = out[i + 1]!;
        const [dx, dz] = out[i]!;
        const v = (x: number, y: number, z: number) => ({ x, y, z });
        top.quad(v(ax, 2.72, az), v(bx, 2.72, bz), v(bx, 3, bz), v(ax, 3, az), this.k.glow);
        cap.quad(v(ax, 3, az), v(bx, 3, bz), v(cx, 3, cz), v(dx, 3, dz), ink);
        cap.quad(v(dx, 0, dz), v(cx, 0, cz), v(cx, 3, cz), v(dx, 3, dz), dark);
        cap.quad(v(ax, 0, az), v(bx, 0, bz), v(bx, 0.3, bz), v(ax, 0.3, az), dark);
      }
    }
    this.group.add(
      new THREE.Mesh(
        this.keep(cap.build()),
        this.keep(
          new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }),
        ),
      ),
      new THREE.Mesh(this.keep(top.build()), this.neon),
    );

    // The ribbons: one on the lip between the decks, one at the top.
    const rib = this.glow(
      this.keep(
        new THREE.MeshBasicMaterial({ map: this.led.t, fog: false, side: THREE.DoubleSide }),
      ),
      1.2,
    );
    const ring = (o: number): Along[] =>
      Array.from({ length: 97 }, (_, i) => {
        const [x, z] = ringAt(i / 96, o);
        return [x, z + MID, 0];
      });
    const hi = TOP.o + TOP.rows * DEEP - 1.1;
    const hiY = TOP.y + TOP.rows * TOP.up;
    this.strip(
      [
        { a: ring(LOW.rows * DEEP - 1.4), y0: 12.9, y1: 15.6, u0: 0, u1: 4 },
        { a: ring(hi), y0: hiY + 3.6, y1: hiY + 6.2, u0: 0, u1: 5 },
      ],
      rib,
    );
  }

  /** The big screens over both ends, the four faces over center court, and the upper deck behind them. */
  private screens() {
    const m = this.glow(
      this.keep(
        new THREE.MeshBasicMaterial({ map: this.screen.t, fog: false, side: THREE.DoubleSide }),
      ),
      1.15,
    );
    const face = (
      x0: number,
      z0: number,
      x1: number,
      z1: number,
      y0: number,
      y1: number,
      u0 = 0,
      u1 = 1,
    ) => ({
      a: [
        [x0, z0, 0],
        [x1, z1, 0],
      ] as Along[],
      y0,
      y1,
      u0,
      u1,
    });
    const zf = MID - B0 - 29;
    const zn = MID + B0 + 29;
    this.strip(
      [
        face(-21, zf, 21, zf, 31, 49.4),
        face(21, zn, -21, zn, 31, 49.4),
        face(-9.4, MID + 9.4, 9.4, MID + 9.4, 42.6, 50.8),
        face(9.4, MID - 9.4, -9.4, MID - 9.4, 42.6, 50.8),
        face(9.4, MID + 9.4, 9.4, MID - 9.4, 42.6, 50.8),
        face(-9.4, MID - 9.4, -9.4, MID + 9.4, 42.6, 50.8),
      ],
      m,
    );
    const rim = new Mass();
    for (const [z, d] of [
      [zf, -0.6],
      [zn, 0.6],
    ] as const) {
      rim.add(new THREE.BoxGeometry(43.6, 0.5, 0.8), this.k.glow, at(0, 49.8, z + d * 0.2));
      rim.add(new THREE.BoxGeometry(43.6, 0.5, 0.8), this.k.glow, at(0, 30.6, z + d * 0.2));
      for (const s of [-1, 1])
        rim.add(
          new THREE.BoxGeometry(0.5, 19.6, 0.8),
          this.k.glow,
          at(s * 21.6, 40.2, z + d * 0.2),
        );
    }
    this.group.add(new THREE.Mesh(this.keep(rim.build()), this.neon));

    // The upper deck: far enough away to be a painting that sways.
    const [cv, c] = canvas(1024, 512);
    const rnd = roll(5);
    const base = c.createLinearGradient(0, 512, 0, 0);
    base.addColorStop(0, css(mixed(NIGHT, this.k.main, 0.3)));
    base.addColorStop(1, css(this.k.haze.clone().multiplyScalar(0.8)));
    c.fillStyle = base;
    c.fillRect(0, 0, 1024, 512);
    if (!this.o.quiet)
      for (let r = 7; r >= 0; r--) {
        const y = 512 - r * 64;
        c.fillStyle = "rgba(10,8,34,0.4)";
        c.fillRect(0, y - 8, 1024, 8);
        for (let i = 0; i < 32; i++) {
          if (i % 16 === 0 || rnd() < 0.06) continue;
          const x = i * 32 + 16 + (rnd() - 0.5) * 8;
          const f = 0.15 - r * 0.012;
          const s =
            rnd() < 0.5 ? this.k.main : new THREE.Color(SHIRTS[Math.floor(rnd() * SHIRTS.length)]!);
          c.fillStyle = css(mixed(NIGHT, s, f));
          c.beginPath();
          c.roundRect(x - 12, y - 40, 24, 46, 10);
          c.fill();
          c.fillStyle = css(
            mixed(NIGHT, new THREE.Color(SKINS[Math.floor(rnd() * SKINS.length)]!), f + 0.03),
          );
          c.beginPath();
          c.ellipse(x, y - 48, 9, 13, 0, 0, TAU);
          c.fill();
        }
      }
    const t = this.keep(glassOnly(new THREE.CanvasTexture(cv)));
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    const dm = this.keep(
      new THREE.MeshBasicMaterial({ map: t, fog: false, side: THREE.DoubleSide }),
    );
    dm.onBeforeCompile = (sh) => {
      sh.uniforms["uT"] = this.u.t;
      sh.uniforms["uL"] = this.u.loud;
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform float uT;\nuniform float uL;")
        .replace(
          "#include <map_fragment>",
          "vec2 q = vMapUv;\nq.y += (0.004 + uL * 0.022) * sin(uT * (2.0 + uL * 7.0) + floor(q.x * 32.0) * 1.7 + floor(q.y * 8.0) * 2.3);\ndiffuseColor *= texture2D(map, q);",
        );
    };
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    const o0 = TOP.o + TOP.rows * DEEP - 1;
    const y0 = TOP.y + TOP.rows * TOP.up + 6.4;
    for (let i = 0; i <= 96; i++) {
      const [x, z] = ringAt(i / 96, o0);
      const [x2, z2] = ringAt(i / 96, o0 + 30);
      pos.push(x, y0, z + MID, x2, y0 + 18, z2 + MID);
      uv.push((i / 96) * 9, 0, (i / 96) * 9, 1);
      if (i < 96) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
    }
    const g = this.keep(new THREE.BufferGeometry());
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    const deck = new THREE.Mesh(g, dm);
    deck.frustumCulled = false;
    this.group.add(deck);
  }

  // ── people ────────────────────────────────────────────────────────────────

  private people() {
    const rnd = roll(77);
    const { k, o } = this;
    const chairs: { x: number; y: number; z: number; turn: number }[] = [];
    const near: Fan[] = [];
    const far: Fan[] = [];
    // Every block of seats has its own crowd: all in the home color, all in white, a mix, the few who travelled.
    const blocks = Array.from({ length: AISLES }, (_, i) => {
      const r = (i * 7 + 3) % 10;
      return {
        kind: r < 4 ? "home" : r < 6 ? "trim" : r === 6 ? "away" : "mix",
        k: 0.55 + rnd() * 0.6,
      };
    });
    const shirt = (b: (typeof blocks)[number]) => {
      const r = rnd();
      if (b.kind === "home" && r < 0.8) return k.main.clone().multiplyScalar(0.8 + rnd() * 0.4);
      if (b.kind === "trim" && r < 0.72)
        return mixed(k.trim, new THREE.Color("#ffffff"), rnd() * 0.3);
      if (b.kind === "away" && r < 0.45) return o.away.main.clone();
      if (r < 0.3) return k.main.clone();
      return new THREE.Color(SHIRTS[Math.floor(rnd() * SHIRTS.length)]!);
    };
    for (const [d, list] of [
      [LOW, near],
      [TOP, far],
    ] as const) {
      for (let r = 0; r < d.rows; r++) {
        const off = d.o + r * DEEP + 0.5;
        const y = d.y + r * d.up;
        const n = Math.floor(lap(A0 + off, B0 + off, R0 + off) / 2.5);
        for (let i = 0; i < n; i++) {
          const u = i / n;
          const s = (u * AISLES) % 1;
          if (s < 0.19) continue;
          const b = blocks[Math.floor(u * AISLES)]!;
          const [x, z, turn] = ringAt(u, off);
          chairs.push({ x, y, z: z + MID, turn });
          if (o.quiet || rnd() < 0.05) continue;
          const up = rnd() < (b.k > 0.95 ? 0.4 : 0.12) ? 1 : 0;
          (d === LOW && r > 2 ? far : list).push({
            x: x + (rnd() - 0.5) * 0.35,
            y,
            z: z + MID + (rnd() - 0.5) * 0.35,
            turn: turn + (rnd() - 0.5) * 0.5,
            shirt: shirt(b),
            k: b.k * (0.7 + rnd() * 0.6),
            up,
            size: 0.9 + rnd() * 0.22,
            b: Math.floor(u * AISLES),
          });
        }
      }
    }
    if (!o.quiet) {
      // The front row, behind the boards so every word shows; the benches in the two gaps.
      const front = (x: number, z: number, turn: number) =>
        near.push({
          x,
          y: 0.7,
          z,
          turn: turn + (rnd() - 0.5) * 0.4,
          shirt: shirt(blocks[Math.floor(rnd() * AISLES)]!),
          k: 0.5 + rnd() * 0.5,
          up: 0,
          size: 0.95 + rnd() * 0.15,
          front: true,
        });
      for (let z = -4; z <= 98; z += 2.7) front(-33.2, z, Math.PI / 2);
      for (const [z, turn] of [
        [-12.3, 0],
        [2 * MID + 12.3, Math.PI],
      ] as const)
        for (let x = -26; x <= 26; x += 2.7) front(x, z, turn);
      const suit = new THREE.Color("#4a4fb0");
      for (const [z, c] of [
        [19, mixed(new THREE.Color("#ffffff"), o.away.main, 0.25)],
        [75, k.main],
      ] as const) {
        // (The seat next to the table is left free on both: a career's own player sits there, bench-show.ts. And the one beside it, a
        // great dark head right behind his, is there but of no size: everybody after him in the deal stays who he was.)
        for (let i = 0; i < 9; i++)
          if (i !== (z === 19 ? 8 : 0)) near.push({
            x: 32.3,
            y: 0.45,
            z: z - 11.2 + i * 2.8,
            turn: -Math.PI / 2,
            shirt: i < 6 ? c : suit,
            k: 0.7,
            up: 0,
            front: true,
            size: i === (z === 19 ? 7 : 1) ? 0 : 1.12,
          });
        near.push({
          x: 31.2,
          y: 0,
          z: z + (z === 19 ? -14.6 : 14.6),
          turn: -Math.PI / 2,
          shirt: suit,
          k: 0.15,
          front: true,
          up: 1,
          size: 1.1,
        });
      }
      for (let z = 38; z <= 56; z += 3.6)
        near.push({
          x: 33.4,
          y: 0.7,
          z,
          turn: -Math.PI / 2,
          shirt: suit,
          k: 0.1,
          up: 0,
          size: 1,
          front: true,
        });
    }

    const mat = this.crowdMat(false);
    const flatMat = this.crowdMat(true);
    // Three casts, so no two neighbors are cut from the same mold.
    const deal = (all: Fan[], fine: boolean) => {
      const hands: Fan[][] = [[], [], []];
      for (const f of all)
        hands[f.front ? Math.floor(rnd() * 1.99) : Math.min(2, Math.floor(rnd() * 2.7))]!.push(f);
      hands.forEach((h, i) => {
        // Shuffled: a phone that must draw fewer loses a few from everywhere, not a whole side.
        for (let j = h.length - 1; j > 0; j--) {
          const q = Math.floor(rnd() * (j + 1));
          [h[j], h[q]] = [h[q]!, h[j]!];
        }
        if (h.length) this.cast(fine ? this.fan(i, true) : this.flatFan(i), fine ? mat : flatMat, h, rnd);
      });
    };
    deal(near, true);
    deal(far, false);

    // Seats: rounded backs in the building's blue.
    const s = new THREE.Shape();
    s.moveTo(-0.98, 0);
    s.lineTo(-0.98, 1.3);
    s.quadraticCurveTo(-0.98, 1.85, -0.45, 1.85);
    s.lineTo(0.45, 1.85);
    s.quadraticCurveTo(0.98, 1.85, 0.98, 1.3);
    s.lineTo(0.98, 0);
    const back = new THREE.ExtrudeGeometry(s, {
      depth: 0.24,
      curveSegments: 1,
      bevelEnabled: false,
    }).translate(0, 0.5, -0.95);
    const seatC = o.style.seat;
    const g = this.keep(
      new Mass()
        .add(back, (_p, n, out) =>
          // (The rounded top edge catches the light.)
          n.y > 0.4
            ? out.copy(seatC).lerp(_white, 0.35)
            : out.copy(seatC).multiplyScalar(n.z > 0.5 ? 0.85 : 0.35),
        )
        .build(),
    );
    const im = new THREE.InstancedMesh(
      g,
      lightUp(
        this.keep(new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })),
        o.room,
        true,
      ),
      chairs.length,
    );
    const m4 = new THREE.Matrix4();
    const c = new THREE.Color();
    chairs.forEach((h, i) => {
      im.setMatrixAt(i, m4.makeRotationY(h.turn).setPosition(h.x, h.y, h.z));
      im.setColorAt(i, c.setScalar(0.9 + ((i * 37) % 11) * 0.02));
    });
    im.frustumCulled = false;
    this.trash.push(im);
    this.group.add(im);
  }

  /**
   * One fan: big head, bean body, fat arms. Which part a corner belongs to rides along so each one gets his own paint:
   * 0 shirt, 1 skin, 2 hair, 3 trousers, 4 the thing in his hand, 5 eyes.
   */
  private fan(cast: number, fine: boolean): THREE.BufferGeometry {
    const pos: number[] = [];
    const nor: number[] = [];
    const part: number[] = [];
    const arm: number[] = [];
    const put = (g0: THREE.BufferGeometry, p: number, side = 0) => {
      const g = g0.index ? g0.toNonIndexed() : g0;
      pos.push(...(g.getAttribute("position").array as unknown as number[]));
      nor.push(...(g.getAttribute("normal").array as unknown as number[]));
      const n = g.getAttribute("position").count;
      for (let i = 0; i < n; i++) {
        part.push(p);
        arm.push(side);
      }
      if (g !== g0) g.dispose();
      g0.dispose();
    };
    const V = (x: number, y: number) => new THREE.Vector2(x, y);
    const seg = fine ? 8 : 6;
    // Body: narrow at the seat, round shoulders.
    put(
      new THREE.LatheGeometry(
        fine
          ? [V(0.5, 0), V(0.64, 0.45), V(0.8, 1.15), V(0.66, 1.6), V(0.3, 1.8)]
          : [V(0.55, 0), V(0.8, 1.1), V(0.3, 1.8)],
        seg,
      )
        .scale(1.12, 1, 0.8)
        .translate(0, 0.95, 0),
      0,
    );
    const ball = (r: number, w = seg, h = fine ? 6 : 4) => new THREE.SphereGeometry(r, w, h);
    put(ball(0.62).scale(0.95, 1.05, 0.95).translate(0, 3.2, 0.06), 1);
    if (cast === 0)
      put(
        new THREE.SphereGeometry(0.67, seg, fine ? 3 : 2, 0, TAU, 0, Math.PI * 0.5)
          .scale(1, 1.08, 1)
          .rotateX(-0.35)
          .translate(0, 3.27, 0),
        2,
      );
    else if (cast === 1) {
      // Big hair.
      put(
        ball(0.8, seg, fine ? 6 : 4)
          .scale(1.05, 1, 0.85)
          .translate(0, 3.5, -0.24),
        2,
      );
    } else {
      // A cap in the team's color, bill forward.
      put(
        new THREE.SphereGeometry(0.67, seg, fine ? 3 : 2, 0, TAU, 0, Math.PI * 0.5).translate(
          0,
          3.32,
          0.02,
        ),
        4,
      );
      put(new THREE.BoxGeometry(0.86, 0.12, 0.6).translate(0, 3.42, 0.8), 4);
    }
    if (fine)
      for (const s of [-1, 1])
        put(new THREE.CircleGeometry(0.095, 5).scale(1, 1.4, 1).translate(s * 0.22, 3.2, 0.665), 5);
    if (fine) {
      // The rows right behind the play have faces: brows (not under a cap), a mouth, a glint in each eye, a nose, ears.
      // (Dark on every face, no whites and no teeth: on a dark face they make a caricature.)
      for (const s of [-1, 1]) {
        if (cast !== 2)
          put(new THREE.PlaneGeometry(0.2, 0.055).rotateZ(s * 0.12).translate(s * 0.22, 3.43, 0.635), 5);
        put(new THREE.CircleGeometry(0.035, 4).translate(s * 0.22 + 0.03, 3.25, 0.676), 9);
        put(new THREE.OctahedronGeometry(0.14).scale(0.6, 1, 0.8).translate(s * 0.62, 3.18, 0.04), 1);
      }
      put(new THREE.RingGeometry(0.11, 0.15, 6, 1, Math.PI * 1.2, Math.PI * 0.6).translate(0, 3.06, 0.645), 5);
      put(new THREE.OctahedronGeometry(0.085).scale(0.9, 1.1, 1).translate(0, 3.08, 0.66), 1);
      // Fuller hair: down past the ears on one, at the temples on another.
      for (const s of [-1, 1])
        if (cast === 1) put(new THREE.OctahedronGeometry(0.3, 1).scale(0.7, 1.7, 0.9).translate(s * 0.6, 2.92, -0.12), 2);
        else if (cast === 0) put(new THREE.OctahedronGeometry(0.2).scale(0.6, 1.3, 1).translate(s * 0.55, 3.34, 0.14), 2);
    }
    for (const s of [-1, 1]) {
      const sleeve = new THREE.CapsuleGeometry(0.24, 0.5, 1, fine ? 6 : 4).translate(0, -0.3, 0);
      const fore = new THREE.CapsuleGeometry(0.19, 0.62, 1, fine ? 6 : 4).translate(0, -0.95, 0);
      const pose = (g: THREE.BufferGeometry) =>
        g
          .rotateX(-0.75)
          .rotateZ(s * 0.16)
          .translate(s * 0.86, 2.42, 0.08);
      put(pose(sleeve), 0, s);
      put(pose(fore), 1, s);
      if (fine) put(pose(new THREE.SphereGeometry(0.23, 5, 3).scale(0.9, 1.15, 0.8).translate(0, -1.52, 0)), 1, s);
      if (cast === 2 && s === 1) {
        // The foam hand.
        put(pose(new THREE.BoxGeometry(0.72, 0.85, 0.3).translate(0, -1.75, 0)), 4, s);
        put(pose(new THREE.BoxGeometry(0.26, 0.8, 0.28).translate(0.1, -2.5, 0)), 4, s);
      } else if (cast === 0 && s === 1) {
        // A towel: hanging when it's calm, swung round when it isn't.
        put(pose(new THREE.BoxGeometry(1.15, 1.5, 0.05, 1, 3, 1).translate(0.1, -2.05, 0)), 6, s);
      } else if (cast === 1 && s === 1) {
        // A sign, for the few who brought one.
        put(new THREE.BoxGeometry(2.1, 1.35, 0.08).translate(0, 3.1, 1.15), 7);
        // What it says is painted on the board's face (signWords).
        put(new THREE.PlaneGeometry(1.86, 1.2).translate(0, 3.1, 1.2), 8);
      }
    }
    if (fine) put(new THREE.BoxGeometry(1.3, 0.55, 1.15).translate(0, 0.95, 0.55), 3);
    const g = this.keep(new THREE.BufferGeometry());
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute("aPart", new THREE.Float32BufferAttribute(part, 1));
    g.setAttribute("aArm", new THREE.Float32BufferAttribute(arm, 1));
    return g;
  }

  /**
   * A fan from the fourth row up: a flat shape of the same man, some forty triangles for two hundred. Round in the light (his normals lean
   * out to his edges), three kinds by his hair, and the same arms, towel, foam hand and board.
   */
  private flatFan(cast: number): THREE.BufferGeometry {
    const pos: number[] = [];
    const nor: number[] = [];
    const part: number[] = [];
    const arm: number[] = [];
    /** A many-cornered flat piece round (cx, cy), at depth z. */
    const fan = (pts: readonly (readonly [number, number])[], cx: number, cy: number, z: number, p: number, side = 0) => {
      for (let i = 0; i < pts.length; i++)
        for (const [x, y] of [[cx, cy], pts[i]!, pts[(i + 1) % pts.length]!] as const) {
          pos.push(x, y, z);
          const [dx, dy] = [x - cx, y - cy];
          const d = Math.hypot(dx, dy);
          const out = d > 0 ? 0.75 / Math.max(d, 0.6) : 0;
          const len = Math.hypot(dx * out, dy * out, 1);
          nor.push((dx * out) / len, (dy * out) / len, 1 / len);
          part.push(p);
          arm.push(side);
        }
    };
    const ring = (x: number, y: number, rx: number, ry: number, n: number, from = 0, to = TAU) =>
      Array.from({ length: to - from >= TAU ? n : n + 1 }, (_, i) => {
        const a = from + ((to - from) * i) / n;
        return [x + Math.cos(a) * rx, y + Math.sin(a) * ry] as const;
      });
    const bar = (x0: number, y0: number, x1: number, y1: number, w: number, z: number, p: number, side = 0) => {
      const d = Math.hypot(x1 - x0, y1 - y0);
      const [nx, ny] = [(-(y1 - y0) / d) * w, ((x1 - x0) / d) * w];
      const c = [
        [x0 + nx, y0 + ny],
        [x0 - nx, y0 - ny],
        [x1 - nx, y1 - ny],
        [x1 + nx, y1 + ny],
      ] as const;
      for (const i of [0, 1, 2, 0, 2, 3]) {
        pos.push(c[i]![0], c[i]![1], z);
        nor.push(0, 0, 1);
        part.push(p);
        arm.push(side);
      }
    };
    fan([[-0.62, 0.95], [0.62, 0.95], [0.9, 2.1], [0.72, 2.56], [0.32, 2.75], [-0.32, 2.75], [-0.72, 2.56], [-0.9, 2.1]], 0, 1.9, 0, 0);
    fan(ring(0, 3.2, 0.6, 0.64, 8), 0, 3.2, 0.04, 1);
    if (cast === 1) {
      // Big hair, round the back of the head.
      fan(ring(0, 3.42, 0.86, 0.8, 9), 0, 3.42, -0.02, 2);
      // The few who brought a board.
      bar(-1.05, 3.1, 1.05, 3.1, 0.68, 0.2, 7);
      const at = [[-0.93, 2.5], [0.93, 2.5], [0.93, 3.7], [-0.93, 3.7]] as const;
      for (const i of [0, 1, 2, 0, 2, 3]) {
        pos.push(at[i]![0], at[i]![1], 0.22);
        nor.push(0, 0, 1);
        part.push(8);
        arm.push(0);
      }
    } else {
      const cap = cast === 2;
      fan(ring(0, cap ? 3.34 : 3.3, 0.66, cap ? 0.62 : 0.6, 6, 0, Math.PI), 0, 3.5, 0.06, cap ? 4 : 2);
      if (cap) bar(-0.5, 3.38, 0.5, 3.38, 0.07, 0.08, 4);
    }
    for (const s of [-1, 1]) {
      bar(s * 0.74, 2.5, s * 0.98, 1.85, 0.22, -0.01, 0, s);
      bar(s * 0.98, 1.9, s * 0.92, 1.05, 0.17, 0.01, 1, s);
    }
    if (cast === 2) bar(0.92, 1.1, 0.95, 0.15, 0.3, 0.03, 4, 1);
    if (cast === 0) bar(0.95, 1.1, 1.05, -0.3, 0.5, 0.03, 6, 1);
    const g = this.keep(new THREE.BufferGeometry());
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute("aPart", new THREE.Float32BufferAttribute(part, 1));
    g.setAttribute("aArm", new THREE.Float32BufferAttribute(arm, 1));
    return g;
  }

  private crowdMat(flat: boolean) {
    return this.keep(
      new THREE.ShaderMaterial({
        defines: { ...(flat ? { FLAT: "" } : {}), ...(this.six ? { SIX: "" } : {}) },
        uniforms: { ...this.u, ...this.o.room, foam: { value: this.k.glow }, words: { value: this.keep(signWords()) } },
        vertexShader: `
        uniform float t; uniform float loud; uniform float wave; uniform float lean; uniform float hush; uniform float surge; uniform float still; uniform vec3 foam;
        uniform float gasp; uniform float wag; uniform float lineEnd;
        ${ROOM}
        attribute float aPart; attribute float aArm; attribute vec3 aSkin; attribute vec3 aHair; attribute vec3 aShirt; attribute vec4 aMood;
        varying vec3 vC; varying vec3 vN; varying vec3 vL; varying vec3 vW; varying vec4 vG; varying float vO; varying vec3 vSign; varying vec2 vShirt;
#ifdef SIX
        varying float vBeam; varying float vBlk; varying float vBench; uniform float slamEnd; uniform vec2 benchT; uniform vec2 benchK; uniform vec2 subT;
#endif
        void main() {
          vec3 p = position; vec3 n = normal;
          vec3 seat = instanceMatrix[3].xyz;
          // (On the bench, close to the camera beside real players, their heads are a player's size, not the crowd's.)
          if (step(30.5, seat.x) * step(seat.y, 0.6) > 0.5 && position.y > 2.55 && abs(aArm) < 0.5 && aPart < 5.5 && (aPart > 0.5 || position.y > 2.8)) p = vec3(0.0, 2.7, 0.04) + (p - vec3(0.0, 2.7, 0.04)) * 0.72;
          if (step(30.5, seat.x) * step(seat.y, 0.6) > 0.5 && aPart > 8.5) p = vec3(0.0, 2.7, 0.04) + (p - vec3(0.0, 2.7, 0.04)) * 0.72;
          float ph = aMood.y * 6.2832;
          // Loud, or the wave coming round: up they go.
          float turn = atan(seat.x, seat.z - 47.0);
          float d = abs(mod(turn - wave + 9.4248, 6.2832) - 3.1416);
          float jump = clamp(aMood.x * loud * 1.25 + exp(-d * d * 9.0) * step(wave, 8.0), 0.0, 1.25) * (1.0 - hush);
          float beat = abs(sin(t * (2.6 + loud * 3.4) + aMood.w * 1.3 + aMood.y * (0.7 + loud))) * (1.0 - hush * 0.95);
          float stand = aMood.z * (1.0 - hush * 0.6);
          float lit = 0.0;
          // A big play: up row by row, the front first, hold three seconds, and down again the same way.
          if (surge < 6.0) {
            float since = surge - min(ringOut(seat.xz) * 0.09, 1.9) - aMood.y * 0.14;
            float rise = smoothstep(0.0, 0.28, since) * (1.0 - smoothstep(3.0, 3.5, since));
            jump = rise;
            stand = rise * 1.35;
            // (Everybody waits in his seat for his row's turn, and the ones on their feet catch the light: that is what makes it a wave to look at.)
            lit = rise;
          }
          // The visitors are running: nobody moves.
          jump *= 1.0 - still;
          stand *= 1.0 - still;
          beat *= 1.0 - still * 0.9;
#ifdef SIX
          // The benches (the lowest seats, right of the floor): they are nobody's crowd. Up for their own, one after the other, and down on their elbows for the others'.
          float bench = step(30.5, seat.x) * step(seat.y, 0.6);
          float sag = 0.0;
          // (The two on their feet at the ends of the benches are the coaches: nobody else stands at floor height.)
          float coach = bench * step(seat.y, 0.2), mad = 0.0, pump = 0.0, checks = 0.0, gone = 0.0;
          if (bench > 0.5) {
            vec2 mine = seat.z > 47.0 ? vec2(benchT.y, benchK.y) : benchT.xx * vec2(1.0, 0.0) + vec2(0.0, benchK.x);
            float other = seat.z > 47.0 ? benchT.x : benchT.y;
            float since = mine.x - aMood.y * 0.4;
            float k = smoothstep(0.0, 0.2, since) * (1.0 - smoothstep(1.5 + mine.y + aMood.w * 0.05, 2.1 + mine.y + aMood.w * 0.05, since)) * step(aMood.y, mine.y + 0.1);
            float sat = aMood.z;
            jump = k * mine.y;
            stand = max(sat, k * 1.35);
            lit = 0.0;
            beat = mix(beat * 0.2, abs(sin(t * 6.5 + ph)), k);
            sag = smoothstep(0.15, 0.6, other) * (1.0 - smoothstep(2.2, 3.2, other)) * (1.0 - k) * (1.0 - sat);
            if (coach > 0.5) {
              // Theirs: arms out to the officials and a shake of the head. Ours: a fist, and a hop.
              mad = smoothstep(0.15, 0.45, other) * (1.0 - smoothstep(1.9, 2.6, other)) * (1.0 - k);
              pump = k;
              jump = k * 0.55;
              stand = 1.0;
              beat = k * abs(sin(t * 9.0));
            } else {
              // One man, a few seats from the table, gets up, comes along to it, waits, and sits again.
              float since2 = seat.z > 47.0 ? subT.y : subT.x;
              float his = step(abs(seat.z - (seat.z > 47.0 ? 69.4 : 24.6)), 0.6);
              checks = his * smoothstep(0.0, 0.5, since2) * (1.0 - smoothstep(3.6, 4.4, since2));
              gone = his * smoothstep(0.35, 1.5, since2) * (1.0 - smoothstep(3.0, 4.2, since2));
              jump *= 1.0 - checks;
              stand = max(stand, checks * 1.35);
              beat *= 1.0 - checks;
              sag *= 1.0 - checks;
            }
          }
#endif
          float up = clamp(max(jump, stand * 0.35), 0.0, 1.0);
#ifdef SIX
          // (Forward on their elbows, and every so often some of them clap.)
          up = max(up, bench * (1.0 - sag) * 0.42 * step(0.62, fract(t * 0.09 + fract(seat.z * 0.37))) * (0.7 + 0.3 * sin(t * 12.0 + ph)) * (1.0 - hush));
#endif
          // A shot rims out: half up out of their seats, hands coming up, and down again. The benches are not in it.
          float aside = 1.0 - step(30.5, seat.x) * step(seat.y, 0.6);
          float half_ = smoothstep(0.0, 0.16, gasp) * (1.0 - smoothstep(0.65, 1.1, gasp)) * step(aMood.y, 0.85) * aside * (1.0 - hush);
          stand = max(stand, half_ * 0.75);
          up = max(up, half_ * 0.5);
          // The visitor at the line: behind that basket, on their feet and both arms going.
          float fan = wag * mix(step(seat.z, 0.0), step(94.0, seat.z), step(0.5, lineEnd)) * step(0.2, aMood.y) * aside;
          stand = max(stand, fan * 0.9);
          up = max(up, fan);
#ifndef FLAT
          // Close enough to be somebody: each holds their own head (turned, tipped, their own size) and has their own shoulders.
          float h1 = fract(aMood.y * 13.7), h2 = fract(aMood.y * 29.3), h3 = fract(aMood.y * 47.9);
          // (Cheering, the mouth opens.)
          if (aPart > 4.5 && aPart < 5.5 && position.y < 3.02 && position.z > 0.6) p.y = 3.0 + (p.y - 3.0) * (1.0 + up * 1.4);
          if (aArm == 0.0 && ((aPart > 0.5 && aPart < 2.5) || (aPart > 3.5 && aPart < 5.5) || aPart > 8.5)) {
            vec3 neck = vec3(0.0, 2.7, 0.04);
            float yaw = (h1 - 0.5) * 0.95 + sin(t * 0.45 + ph * 3.0) * 0.14 * (1.0 - up);
            float cy = cos(yaw), sy = sin(yaw), tip = (h3 - 0.5) * 0.26, cz = cos(tip), sz = sin(tip);
            p -= neck;
            p *= 0.92 + 0.15 * h2;
            p.xy = vec2(p.x * cz - p.y * sz, p.x * sz + p.y * cz);
            n.xy = vec2(n.x * cz - n.y * sz, n.x * sz + n.y * cz);
            p.xz = vec2(p.x * cy + p.z * sy, p.z * cy - p.x * sy);
            n.xz = vec2(n.x * cy + n.z * sy, n.z * cy - n.x * sy);
            p += neck;
          } else if (aPart < 5.5) p.x *= 0.9 + 0.2 * h2;
#endif
          if (aPart > 5.5 && aPart < 6.5) {
            // Towels: only some have one, and it whips.
            float has = step(0.62, fract(aMood.y * 7.31));
            float q = clamp((2.42 - position.y) * 0.5, 0.0, 1.4);
            p.x += sin(t * 11.0 + ph + q * 2.4) * 0.55 * q * up;
            p.z += sin(t * 9.0 + ph + q * 2.0) * 0.3 * q * up;
            p = mix(vec3(0.86, 2.0, 0.1), p, has);
          }
          if (aPart > 6.5 && aPart < 8.5) {
            float has = step(0.86, fract(aMood.y * 5.17));
            p.y += up * 2.1 + (1.0 - up) * -0.4;
            p = mix(vec3(0.0, 2.0, 0.0), p, has);
          }
          if (aArm != 0.0) {
            // Arms swing up over the head, each a little differently.
            float a = up * (0.75 + 0.25 * sin(t * 7.0 + ph)) * (aMood.y > 0.75 && aArm < 0.0 ? 0.35 : 1.0) * 2.1;
#ifdef SIX
            a *= (1.0 - coach) * (1.0 - checks);
            a += coach * pump * (aArm > 0.0 ? 2.45 + 0.6 * sin(t * 11.0) : 1.3 + 0.5 * sin(t * 11.0));
#endif
#ifdef FLAT
            vec2 pv = vec2(aArm * 0.78, 2.42);
            float cs = cos(aArm * a * 1.2), sn = sin(aArm * a * 1.2);
            p.xy -= pv;
            p.xy = vec2(p.x * cs - p.y * sn, p.x * sn + p.y * cs);
            n.xy = vec2(n.x * cs - n.y * sn, n.x * sn + n.y * cs);
            p.xy += pv;
#else
            vec3 pv = vec3(aArm * 0.86, 2.42, 0.08);
            float cs = cos(-a), sn = sin(-a);
            p -= pv;
            p.yz = vec2(p.y * cs - p.z * sn, p.y * sn + p.z * cs);
            n.yz = vec2(n.y * cs - n.z * sn, n.y * sn + n.z * cs);
            p += pv;
#endif
          }
#ifdef SIX
          if (mad > 0.0 && aArm != 0.0) {
            vec2 sh = vec2(aArm * 0.86, 2.42);
            float cm = cos(aArm * mad * 1.25), sm = sin(aArm * mad * 1.25);
            p.xy -= sh;
            p.xy = vec2(p.x * cm - p.y * sm, p.x * sm + p.y * cm);
            n.xy = vec2(n.x * cm - n.y * sm, n.x * sm + n.y * cm);
            p.xy += sh;
          }
          // (The head: everything above the neck that is not an arm or something held.)
          if (mad > 0.0 && aArm == 0.0 && position.y > 2.55 && aPart > 0.5 && (aPart < 6.0 || aPart > 8.5)) {
            float sw = sin(t * 8.0) * 0.42 * mad, cw = cos(sw), dw = sin(sw);
            p.xz = vec2(p.x * cw + p.z * dw, p.z * cw - p.x * dw);
            n.xz = vec2(n.x * cw + n.z * dw, n.z * cw - n.x * dw);
          }
          // Along to the table: the seats face the floor, so a man's own left and right run along the sideline.
          p.x += sign(47.0 - seat.z) * gone * 3.6;
          p.z += gone * 2.4;
          p.y += gone * (1.0 - gone) * abs(sin(t * 9.0)) * 0.7;
#endif
          // Somebody is away with it: they come forward off their seats.
          float fwd = lean * (0.55 + 0.45 * aMood.x);
          p.z += max(p.y - 0.9, 0.0) * 0.34 * fwd;
          p.y += fwd * 0.45;
#ifdef SIX
          p.z += max(p.y - 0.9, 0.0) * (0.2 + 0.3 * sag) * bench * (1.0 - clamp(jump + stand, 0.0, 1.0));
          p.y -= max(p.y - 1.6, 0.0) * 0.16 * sag;
#endif
          // Swaying in their seats; bouncing when it is good.
          float sway = sin(t * 1.5 + ph) * 0.05 * (1.0 - hush * 0.7) + sin(t * 4.0 + aMood.w) * 0.09 * up;
          p.x += p.y * (sway + sin(t * 7.0 + aMood.w * 3.0) * 0.16 * fan);
          p.y += beat * (0.07 * aMood.x + jump * 0.95) + max(stand, jump) * 0.85;
#ifdef FLAT
          // A flat man always shows the camera his face of it, so he never goes thin from the side.
          vec2 to = normalize(cameraPosition.xz - seat.xz);
          vec3 fwd3 = vec3(to.x, 0.0, to.y), right = vec3(to.y, 0.0, -to.x);
          float wide = length(instanceMatrix[0].xyz), tall = length(instanceMatrix[1].xyz);
          vec4 w = vec4(seat + right * (p.x * wide) + vec3(0.0, p.y * tall, 0.0) + fwd3 * (p.z * wide), 1.0);
          vW = w.xyz;
          vN = normalize(right * n.x + vec3(0.0, n.y, 0.0) + fwd3 * n.z);
#else
          vec4 w = instanceMatrix * vec4(p, 1.0);
          vW = w.xyz;
          vN = normalize(mat3(instanceMatrix) * n);
#endif
          // The floor is the lamp they are lit by.
          vL = normalize(vec3(clamp(w.x, -14.0, 14.0), 9.0, clamp(w.z, 18.0, 76.0)) - w.xyz);
          vC = aPart < 0.5 ? aShirt : aPart < 1.5 ? aSkin : aPart < 2.5 ? aHair : aPart < 3.5 ? vec3(0.03, 0.03, 0.1) : aPart < 4.5 ? foam : aPart < 5.5 ? vec3(0.02, 0.01, 0.06) : aPart < 7.5 ? vec3(0.6, 0.62, 0.72) : aPart < 8.5 ? vec3(0.6, 0.62, 0.72) : vec3(0.7, 0.66, 0.62);
          // Which of the names is on his board, and where on it this corner is.
          vSign = aPart > 7.5 && aPart < 8.5 ? vec3(position.x / 1.86 + 0.5, (position.y - 3.1) / 1.2 + 0.5, floor(fract(aMood.y * 13.7) * 4.0)) : vec3(-1.0);
          // What his shirt is like: plain, a band across the chest, or darker below (his sleeves stay plain).
          vShirt = aPart < 0.5 && aArm == 0.0 ? vec2(position.y, fract(aMood.y * 9.7)) : vec2(0.0);
          vO = ringOut(seat.xz);
          vG = vec4(throwOff(w.xyz, vO), bounce(seat));
          // Dark where he meets his seat.
          vC *= 0.45 + 0.55 * smoothstep(0.7, 2.1, position.y);
          // From the third row up they sit further back in the dark, so the play and the faces near it stand out.
          vC *= mix(1.0, 0.62, smoothstep(4.2, 5.2, seat.y));
          vC *= 1.0 + 0.8 * lit * (1.0 - still);
#ifdef SIX
          // Round 6: the house in blocks, one lighter, the next darker; faces and hands by the floor in its light.
          // (Stage lights on every second block, from aisle to aisle; the ones between wait in the dark. The first rows and the bench have the floor's light.)
          float first = 1.0 - smoothstep(0.5, 4.5, vO);
          vBench = bench;
          vBlk = max(mod(aMood.w + step(12.0, seat.y), 2.0) * (1.0 - 0.35 * step(12.0, seat.y)), first * 0.85);
          vC *= mix(0.45, 1.0, max(vBlk, bench));
          // A dunk, a win: two beams run round the stands in the home color.
          float run = pow(max(cos(turn - t * 1.5), 0.0), 26.0) + pow(max(cos(turn + t * 1.15 + 2.0), 0.0), 26.0);
          // At the slam itself the whole end behind the basket is lit, and from there it runs round the house both ways.
          float off = acos(clamp(cos(turn - (slamEnd > 0.5 ? 0.0 : 3.14159)), -1.0, 1.0));
          float slam = surge < 2.6 ? smoothstep(1.15, 0.35, off) * exp(-surge * 2.2) * 1.5 + exp(-pow((off - surge * 1.7) * 2.6, 2.0)) * smoothstep(0.1, 0.35, surge) * (1.0 - surge / 2.6) * 1.3 : 0.0;
          vBeam = (run * smoothstep(0.35, 0.9, loud) + slam) * (1.0 - still);
#endif
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
        fragmentShader: `
        uniform float loud; uniform float dark; uniform vec3 rim; uniform sampler2D words;
        ${ROOM}
        varying vec3 vC; varying vec3 vN; varying vec3 vL; varying vec3 vW; varying vec4 vG; varying float vO; varying vec3 vSign; varying vec2 vShirt;
#ifdef SIX
        varying float vBeam; varying float vBlk; varying float vBench; uniform vec3 foam; uniform float surge;
#endif
        void main() {
          vec3 n = normalize(vN);
          vec3 v = normalize(cameraPosition - vW);
          float k = smoothstep(0.0, 0.45, dot(n, vL));
          vec3 base = vC;
          if (vShirt.y > 0.72) base = mix(base, vec3(0.55, 0.57, 0.66), step(1.95, vShirt.x) * step(vShirt.x, 2.25));
          else if (vShirt.y > 0.5) base *= 0.4 + 0.6 * step(1.9, vShirt.x);
          if (vSign.x >= 0.0) base = mix(base, base * 0.08, texture2D(words, vec2(vSign.x, (vSign.y + 3.0 - floor(vSign.z + 0.5)) * 0.25)).r);
          // Cloth: two soft steps, nothing shines. Warm off the floor in front, the boards' color where they are near.
          vec3 c = base * (vec3(0.035, 0.035, 0.1) + vec3(1.0, 0.76, 0.66) * k * vG.w * 0.8 + vG.rgb * (0.2 + 0.34 * max(n.y, 0.0)));
          c *= 1.0 + 0.8 * (1.0 - smoothstep(0.0, 4.0, vO));
          // The rig behind them draws a line round heads and shoulders.
          float edge = pow(1.0 - abs(dot(n, v)), 2.6) * smoothstep(-0.1, 0.7, n.y);
          c += (rim * 0.5 + vG.rgb * 0.5) * edge * (0.24 + loud * 0.25) * (0.35 + 0.65 * uHouse + dark * 0.4);
          c = air(c, vW, vO);
#ifdef SIX
          float round6 = 0.4 + 0.6 * smoothstep(-0.2, 0.8, n.y + 0.4 * k);
          c += base * vec3(1.0, 0.86, 0.7) * vBlk * round6 * (0.12 + 0.88 * uHouse / 0.27) * 0.42;
          c += (base * 0.9 + 0.04) * mix(vec3(1.0, 0.92, 0.8), foam, 0.65) * vBeam * round6;
          // The bench sits in the floor's own light, close to the camera or not.
          c += base * vec3(1.0, 0.9, 0.78) * vBench * round6 * 0.75 * uCourt;
#endif
          // Whoever sits right by the camera is only a shape.
          float by = smoothstep(16.0, 52.0, distance(cameraPosition, vW));
#ifdef SIX
          by = max(by, vBench);
#endif
          c *= 0.3 + 0.7 * by;
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      }),
    );
  }

  private cast(g: THREE.BufferGeometry, mat: THREE.Material, fans: Fan[], rnd: () => number) {
    const n = fans.length;
    const im = new THREE.InstancedMesh(g, mat, n);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const shirt = new Float32Array(n * 3);
    const skin = new Float32Array(n * 3);
    const hair = new Float32Array(n * 3);
    const mood = new Float32Array(n * 4);
    const c = new THREE.Color();
    fans.forEach((f, i) => {
      const wide = f.size * (0.94 + rnd() * 0.2);
      im.setMatrixAt(
        i,
        m4.compose(
          new THREE.Vector3(f.x, f.y, f.z),
          q.setFromAxisAngle(up, f.turn),
          new THREE.Vector3(wide, f.size, wide),
        ),
      );
      f.shirt.toArray(shirt, i * 3);
      c.set(SKINS[Math.floor(rnd() * SKINS.length)]!).toArray(skin, i * 3);
      c.set(HAIRS[Math.floor(rnd() * HAIRS.length)]!).toArray(hair, i * 3);
      // (Nothing in the hands of the front row: it would hang over the boards.)
      mood.set(
        [
          f.k,
          f.front ? 0.02 + rnd() * 0.06 : rnd(),
          f.up,
          this.six && f.b !== undefined ? f.b : Math.floor((Math.atan2(f.x, f.z - MID) / TAU) * AISLES),
        ],
        i * 4,
      );
    });
    g.setAttribute("aShirt", new THREE.InstancedBufferAttribute(shirt, 3));
    g.setAttribute("aSkin", new THREE.InstancedBufferAttribute(skin, 3));
    g.setAttribute("aHair", new THREE.InstancedBufferAttribute(hair, 3));
    g.setAttribute("aMood", new THREE.InstancedBufferAttribute(mood, 4));
    im.frustumCulled = false;
    this.trash.push(im);
    this.crowd.push(im);
    this.group.add(im);
  }

  /** Where the roof's beams start: the four corners and the sides, or round the ring. */
  private rigSpots(): THREE.Vector3[] {
    const wide = this.o.style.rig === 1 ? 20 : 34;
    return [
      [-1, -14],
      [1, -14],
      [-1, 108],
      [1, 108],
      [-1, 40],
      [1, 54],
      [0, 0],
      [0, 0],
      [0, 0],
      [0, 0],
    ].map(([s, z]) => new THREE.Vector3(s! * wide, 54, z));
  }

  // ── light in the air ──────────────────────────────────────────────────────

  private light() {
    if (this.o.quiet) return;
    // Six cones from the rig to wherever their light is landing, and four more standing up out of the floor behind the
    // basket being attacked: those are the ones a wide screen sees.
    const N0 = BEAMS;
    const cone = new THREE.CylinderGeometry(1, 1, 1, 16, 1, true).translate(0, 0.5, 0);
    const g = this.keep(new THREE.InstancedBufferGeometry());
    g.setIndex(cone.getIndex());
    g.setAttribute("position", cone.getAttribute("position"));
    g.setAttribute(
      "aI",
      new THREE.InstancedBufferAttribute(
        new Float32Array(Array.from({ length: N0 }, (_, i) => i)),
        1,
      ),
    );
    const cs = this.o.style.beams;
    g.setAttribute(
      "aC",
      new THREE.InstancedBufferAttribute(
        new Float32Array([0, 1, 1, 0, 1, 0, 0, 1, 1, 0].flatMap((i) => cs[i]!.toArray())),
        3,
      ),
    );
    g.instanceCount = N0;
    const m = this.keep(
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: { ...this.beamU, t: this.u.t },
        vertexShader: `uniform vec3 targets[${N0}]; uniform vec3 from[${N0}]; attribute float aI; attribute vec3 aC; varying float vY; varying vec3 vC; varying vec3 vN; varying vec3 vV; varying vec3 vW; varying float vUp; varying float vTwo;
        void main() {
          int i = int(aI + 0.5);
          vec3 a = from[i], to = targets[i];
          vec3 ax = normalize(to - a);
          vec3 sx = normalize(cross(ax, vec3(0.0, 0.0, 1.0)));
          vec3 sz = cross(sx, ax);
          vUp = step(5.5, aI);
          vTwo = abs(aI - 7.5) > 1.0 ? 1.0 : 0.0;
          vY = position.y; vC = aC;
          vec3 ring = sx * position.x + sz * position.z;
          vW = mix(a, to, vY) + ring * mix(vUp > 0.5 ? 0.6 : 0.7, vUp > 0.5 ? 3.2 : 7.5, vY);
          vN = ring; vV = cameraPosition - vW;
          gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
        }`,
        fragmentShader: `uniform float k; uniform float back; uniform float t; varying float vY; varying vec3 vC; varying vec3 vN; varying vec3 vV; varying vec3 vW; varying float vUp; varying float vTwo;
        void main() {
          float e = abs(dot(normalize(vN), normalize(vV)));
          // Haze hanging in the light, drifting.
          float h = sin(vW.x * 0.31 + t * 0.5 + sin(vW.y * 0.23 - t * 0.37) * 1.7) * sin(vW.y * 0.27 - t * 0.31 + vW.z * 0.12);
          float a = e * e * (0.72 + 0.38 * h) * smoothstep(0.0, 0.05, vY);
          a *= vUp > 0.5 ? (1.0 - smoothstep(0.15, 1.0, vY)) * back * 2.6 * vTwo : mix(1.0, 0.16, smoothstep(0.3, 0.8, vY)) * (1.0 - smoothstep(0.93, 1.0, vY)) * k;
          gl_FragColor = vec4(vC * a, a);
          #include <colorspace_fragment>
        }`,
      }),
    );
    const o = new THREE.Mesh(g, m);
    o.frustumCulled = false;
    o.renderOrder = 6;
    this.beams = o;
    this.group.add(o);

    // Lamps' halos, phones winking in the stands (held up and steady when it is dark), and dust in the light.
    const N = 400;
    const pos = new Float32Array(N * 3);
    const info = new Float32Array(N * 2);
    const rnd = roll(31);
    let i = 0;
    for (const z of [-14, 8, 86, 108])
      for (let x = -36; x <= 36; x += 9) {
        pos.set([x, 53.6, z], i * 3);
        info.set([9, -1], i * 2);
        i++;
      }
    for (; i < 120; i++) {
      pos.set([(rnd() - 0.5) * 66, 2 + rnd() * 30, -14 + rnd() * 122], i * 3);
      info.set([0.16 + rnd() * 0.2, -2 - rnd()], i * 2);
    }
    for (; i < N; i++) {
      const high = rnd() < 0.6;
      const d = high ? TOP : LOW;
      const r = Math.floor(rnd() * d.rows);
      const [x, z] = ringAt(rnd(), d.o + r * DEEP);
      pos.set([x, d.y + r * d.up + 3.6 + rnd(), z + MID], i * 3);
      info.set([1.5 + rnd() * 1.4, rnd()], i * 2);
    }
    const pg = this.keep(new THREE.BufferGeometry());
    pg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    pg.setAttribute("aI", new THREE.BufferAttribute(info, 2));
    const pm = this.keep(
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { t: this.u.t, loud: this.u.loud, dark: this.u.dark, h: { value: 600 }, clear: this.clear },
        vertexShader: `attribute vec2 aI; uniform float t; uniform float loud; uniform float dark; uniform float h; uniform float clear; varying float vA; varying float vS;
        void main() {
          vec3 q = position;
          vS = 1.0;
          float size = aI.x;
          if (aI.y < -1.5) {
            // Dust, wandering.
            q += vec3(sin(t * 0.21 + aI.y * 31.0) * 3.0, mod(t * 0.35 + aI.y * 17.0, 6.0) - 3.0, cos(t * 0.17 + aI.y * 47.0) * 3.0);
            vA = (0.5 + 0.3 * sin(t * 0.8 + aI.y * 60.0)) * (1.0 - clear);
            vS = 0.0;
          } else if (aI.y < 0.0) vA = 0.42 * (1.0 - dark * 0.6);
          else {
            float w = floor(t * 7.0 + aI.y * 13.0);
            float wink = step(1.0 - 0.012 - loud * 0.3, fract(sin(w * 12.9898 + aI.y * 78.233) * 43758.5453));
            // Lights down: they hold their phones up and sway.
            float held = step(fract(aI.y * 9.7), dark * 0.9) * 0.55;
            float phone = step(0.9, fract(aI.y * 23.3)) * 0.6;
            q.x += held * sin(t * 1.7) * 0.5;
            q.y += held * 0.9;
            vA = max(max(wink, held), phone);
            if (wink < 0.5) { size *= phone > 0.0 ? 0.42 : 0.62; vS = 0.25; }
          }
          vec4 p = modelViewMatrix * vec4(q, 1.0);
          gl_PointSize = max(size * h * projectionMatrix[1][1] / -p.z, 1.5);
          gl_Position = projectionMatrix * p;
          if (vA < 0.01) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        }`,
        fragmentShader: `varying float vA; varying float vS;
        void main() {
          vec2 q = gl_PointCoord * 2.0 - 1.0;
          float d = max(0.0, 1.0 - length(q));
          float s = (max(0.0, 1.0 - abs(q.x) * 9.0) * d + max(0.0, 1.0 - abs(q.y) * 9.0) * d) * vS;
          float a = (d * d * d * 1.4 + s * 0.6) * vA;
          gl_FragColor = vec4(vec3(1.0, 0.94, 0.86) * a * 1.5, a);
          #include <colorspace_fragment>
        }`,
      }),
    );
    const pts = new THREE.Points(pg, pm);
    pts.frustumCulled = false;
    pts.renderOrder = 5;
    const size = new THREE.Vector2();
    pts.onBeforeRender = (r) =>
      void ((pm.uniforms["h"] as THREE.IUniform).value = r.getDrawingBufferSize(size).y * 0.5);
    this.group.add(pts);
  }

  /** Paper: shot from four cannons at the basket for a big one, raining from the roof for a win. Moved on the chip. */
  private confetti() {
    const N = 600;
    const quad = new THREE.PlaneGeometry(0.5, 0.8);
    const g = this.keep(new THREE.InstancedBufferGeometry());
    g.setIndex(quad.getIndex());
    g.setAttribute("position", quad.getAttribute("position"));
    const rnd = roll(9);
    const seed = new Float32Array(N * 4);
    const col = new Float32Array(N * 3);
    const cs = [
      this.k.main,
      this.k.trim,
      new THREE.Color("#ffffff"),
      new THREE.Color("#ffc531"),
      this.k.glow,
    ];
    for (let i = 0; i < N; i++) {
      seed.set([rnd(), rnd(), rnd(), rnd()], i * 4);
      cs[i % cs.length]!.toArray(col, i * 3);
    }
    g.setAttribute("aS", new THREE.InstancedBufferAttribute(seed, 4));
    g.setAttribute("aC", new THREE.InstancedBufferAttribute(col, 3));
    g.instanceCount = N;
    const m = this.keep(
      new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        uniforms: { ...this.paperU, t: this.u.t },
        vertexShader: `uniform float t0; uniform float rain; uniform float end; attribute vec4 aS; attribute vec3 aC; varying vec3 vC;
        void main() {
          vec3 c; float a;
          if (rain > 0.5) {
            a = t0 - aS.w * 3.5 + 1.8;
            c = vec3((aS.x - 0.5) * 70.0, 54.0 - a * (10.0 + aS.z * 5.0), 47.0 + (aS.y - 0.5) * 112.0);
            c.x += sin(a * 1.6 + aS.z * 20.0) * 1.8;
          } else {
            a = t0 - aS.w * 0.18;
            // Four cannons, two each side of the basket.
            float s = aS.x < 0.5 ? -1.0 : 1.0;
            float o = fract(aS.x * 2.0) < 0.5 ? 13.0 : 27.0;
            vec3 v = vec3(-s * (aS.y * 40.0 - 12.0), 20.0 + aS.z * 27.0, fract(aS.y * 7.3) * 26.0 - 3.0);
            float dr = (1.0 - exp(-a * 1.5)) / 1.5;
            c = vec3(s * o, 2.5, -9.5) + v * dr;
            c.y -= 7.0 * a * a * 0.55;
            c.x += sin(a * 4.0 + aS.z * 30.0) * 0.5 * a;
            if (end > 0.5) c.z = 94.0 - c.z;
          }
          float lie = step(c.y, 0.06);
          c.y = max(c.y, 0.06);
          float f = mix(t0 * (5.0 + aS.z * 6.0) + aS.y * 20.0, 1.5708, lie);
          float h = aS.x * 40.0 + t0 * 2.0 * (1.0 - lie);
          vec3 p = vec3(position.x, position.y * cos(f), position.y * sin(f));
          p = vec3(p.x * cos(h) + p.z * sin(h), p.y, p.z * cos(h) - p.x * sin(h));
          vC = aC * (0.72 + 0.4 * abs(cos(f)));
          float size = step(0.0, a) * (rain > 0.5 ? 1.0 : 1.0 - smoothstep(2.6, 3.4, a));
          // Never a big flap of paper across the lens.
          size *= smoothstep(10.0, 34.0, distance(cameraPosition, c));
          gl_Position = projectionMatrix * viewMatrix * vec4(c + p * size, 1.0);
        }`,
        fragmentShader: `varying vec3 vC;
        void main() {
          gl_FragColor = vec4(vC, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      }),
    );
    const o = new THREE.Mesh(g, m);
    o.frustumCulled = false;
    o.visible = false;
    this.group.add(o);
    return o;
  }

  // ── what the boards say ───────────────────────────────────────────────────

  private paintAll() {
    this.paintStrip(this.led, true);
    this.paintStrip(this.low, false);
    this.paintScreen();
  }

  private paintStrip(b: { cv: HTMLCanvasElement; t: THREE.CanvasTexture }, ribbon: boolean) {
    const c = b.cv.getContext("2d")!;
    const { k, kit } = this;
    const W = 2048;
    const H = 64;
    const call = this.call;
    const theirs = call && !call.mine;
    const words: [string, string][] = call
      ? [0, 1, 2, 3].map((i) => [call.text, i % 2 ? "b" : "a"])
      : ribbon
        ? [
            [kit.name.toUpperCase(), "a"],
            [this.o.quiet ? "PUT IN THE WORK" : "MAKE SOME NOISE", "b"],
            [kit.city.toUpperCase(), "a"],
            ["BB SPORTS", "b"],
          ]
        : [
            [kit.city.toUpperCase(), "a"],
            ["BB SPORTS", "b"],
            [kit.name.toUpperCase(), "a"],
            ["GAMEDAY", "b"],
          ];
    const w = W / words.length;
    words.forEach(([t, kind], i) => {
      const x = i * w;
      const g = c.createLinearGradient(0, 0, 0, H);
      const [a, z, ink] = theirs
        ? ["#3b3a86", INK, "#ffffff"]
        : kind === "a"
          ? [css(k.main), css(k.deep), css(k.trim)]
          : [css(mixed(NIGHT, k.deep, 0.35)), INK, "#ffffff"];
      g.addColorStop(0, a);
      g.addColorStop(1, z);
      c.fillStyle = g;
      c.fillRect(x, 0, w, H);
      const bar = theirs
        ? "rgba(255,255,255,0.14)"
        : kind === "a"
          ? "rgba(255,255,255,0.2)"
          : css(k.main);
      speed(c, x, 0, 78, H, bar, 26);
      speed(c, x + w - 78, 0, 78, H, bar, 26);
      word(c, t, x + w / 2, H / 2, 40, ink, { max: w - 190 });
    });
    b.t.needsUpdate = true;
  }

  private paintScreen() {
    const c = this.screen.cv.getContext("2d")!;
    const { k, kit, o } = this;
    const W = 1024;
    const H = 448;
    const back = (a: string, b: string) => {
      const g = c.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, 620);
      g.addColorStop(0, a);
      g.addColorStop(1, b);
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);
    };
    if (this.call) {
      const mine = this.call.mine;
      back(css(mine ? k.glow : new THREE.Color("#4a49a8")), css(mine ? k.deep : NIGHT));
      c.save();
      c.translate(W / 2, H / 2);
      c.fillStyle = "rgba(255,255,255,0.16)";
      for (let i = 0; i < 16; i++) {
        c.rotate(TAU / 16);
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(900, -90);
        c.lineTo(900, 90);
        c.fill();
      }
      c.restore();
      word(c, this.call.text, W / 2, H / 2, 190, mine ? css(k.letter) : "#ffffff", {
        max: W - 90,
        out: INK,
        outW: 0.24,
        drop: INK,
      });
    } else {
      back(css(mixed(NIGHT, k.main, 0.55)), INK);
      speed(c, 0, H - 40, W, 40, css(k.main), 34);
      if (o.quiet) {
        c.save();
        c.translate(W / 2, H / 2 - 14);
        badge(c, 190, kit, k);
        c.restore();
      } else {
        const s = this.score;
        const side = (x: number, col: Colors, ab: string, pts: number) => {
          const g = c.createLinearGradient(0, 30, 0, 380);
          g.addColorStop(0, css(col.main));
          g.addColorStop(1, css(col.deep));
          c.fillStyle = g;
          c.beginPath();
          c.roundRect(x - 175, 26, 350, 356, 30);
          c.fill();
          word(c, ab, x, 84, 74, css(col.trim), { max: 310 });
          word(c, String(pts), x, 250, 190, "#ffffff", { max: 310, out: INK, outW: 0.14 });
        };
        side(205, k, kit.ab.toUpperCase(), s.home);
        side(W - 205, o.away, o.awayAb.toUpperCase(), s.away);
        word(c, s.time ? (s.q > 4 ? "OT" : `Q${s.q}`) : "BB", W / 2, 116, 84, "#ffc531", {
          max: 210,
        });
        word(c, s.time || "SPORTS", W / 2, 236, 80, "#ffffff", { max: 215 });
        star(c, W / 2, 338, 34, css(k.trim));
      }
    }
    c.strokeStyle = "rgba(255,255,255,0.35)";
    c.lineWidth = 8;
    c.strokeRect(4, 4, W - 8, H - 8);
    this.screen.t.needsUpdate = true;
  }

  // ── what the game tells it (the same calls arena3d.ts takes) ──────────────

  /** Put a call on every board for a couple of seconds. The home team's come with lights and paper. */
  shout(text: string, mine = true) {
    this.shoutT = 2.4;
    this.call = { text, mine };
    this.paintAll();
    if (!mine) return;
    this.sweep = 2.6;
    if (/DUNK|OOP|THREE/.test(text) && this.winning <= 0) {
      this.paperU.t0.value = 0;
      this.paperU.rain.value = 0;
      this.paperLeft = 3.5;
      this.paper.visible = true;
    }
  }

  /** A dunk, a block or a basket on the buzzer by the home side: the stands come up row by row from the front, and sit again. */
  /** A miss that had them: half up and back. */
  gasp() {
    this.gasped = this.u.t.value;
  }
  private gasped = -99;
  surge() {
    this.rose = this.u.t.value;
    this.u.surge.value = 0;
    this.u.slamEnd.value = this.end;
    houseSays("lift");
  }
  /** All of them up, row by row, and they stay up as long as this is said (once a picture). */
  ovation() {
    if (!this.up) this.rose = this.u.t.value;
    this.up = 2;
    // (Nor paper from the roof: single pieces of it were dark specks before the light he walks into.)
    this.paperLeft = 0;
    this.paper.visible = false;
  }
  private up = 0;
  /** No dust in the air while they are up: over the dark of the tunnel it was specks. */
  private readonly clear = { value: 0 };
  /** One bench is off its seats. `team` 0: ours. */
  bench(team: 0 | 1, k: number) {
    this.benchUp[1 - team] = this.u.t.value;
    this.u.benchK.value.setComponent(1 - team, k);
    this.u.benchT.value.setComponent(1 - team, 0);
  }
  private readonly benchUp = [-99, -99];
  /** That side has put a man in: one on its bench goes to the table. `team` 0: ours. */
  subIn(team: 0 | 1) {
    this.cameOn[1 - team] = this.u.t.value;
  }
  private readonly cameOn = [-99, -99];
  /** When they last rose, by the game's clock (in arcade play this building is ticked twice a frame: counting up here would run double). */
  private rose = -99;
  /** The visitors' points since the home side last scored. */
  private theirs = 0;

  setScore(home: number, away: number, q: number, time: string) {
    const text = `${home}|${away}|${q}|${time}`;
    if (text === this.scoreText) return;
    this.scoreText = text;
    this.theirs = home > this.score.home || away < this.score.away ? 0 : this.theirs + (away - this.score.away);
    this.score = { home, away, q, time };
    if (!this.call) this.paintScreen();
  }

  get noise() {
    return this.loud;
  }
  private get loud() {
    return this.u.loud.value;
  }
  cheer(v: number) {
    if (v > 0.9 && this.u.wave.value > 8 && this.hype < 0.3) this.u.wave.value = -3.6;
    this.hype = Math.max(this.hype, v);
  }
  win() {
    this.winning = 14;
    this.sweep = 14;
    this.paperU.t0.value = 0;
    this.paperU.rain.value = 1;
    this.paperLeft = 14;
    this.paper.visible = true;
    this.cheer(1);
  }

  /** Which basket is being attacked and where the ball is: the paper and the lights follow it. */
  follow(end: number, x: number, z: number) {
    if (this.paperU.t0.value === 0) this.paperU.end.value = end;
    this.ball.set(x, z);
    this.end = end;
  }
  private ball = new THREE.Vector2(0, 20);
  private end = 0;
  private throwK = 1;

  tick(dt: number, clock: number) {
    const u = this.u;
    u.t.value = clock;
    if (this.winning > 0) {
      this.winning -= dt;
      this.hype = Math.max(this.hype, 0.85);
    }
    this.hype = Math.max(0, this.hype - dt * 0.34);
    u.loud.value += (Math.min(1, this.hype * 1.3) - u.loud.value) * Math.min(1, dt * 6);
    if (u.wave.value < 8 && (u.wave.value += dt * 2.6) > 3.6) u.wave.value = 9;
    const L = u.loud.value;
    // The night's mood: lights out before the tip, down low for the last two minutes, a hush at the line.
    const md = this.mood;
    const ease = (now: number, to: number, rate: number) =>
      now + (to - now) * Math.min(1, dt * rate);
    const low = Math.max(md.show, md.late ? 0.55 : 0);
    u.dark.value = ease(u.dark.value, low, 3);
    u.lean.value = ease(u.lean.value, md.run ? 1 : 0, md.run ? 4 : 1.6);
    u.hush.value = ease(u.hush.value, md.hush ? 1 : 0, 2.2);
    u.surge.value = Math.min(this.up > 0 ? 2.6 : 99, Math.max(0, clock - this.rose));
    this.clear.value = this.up > 0 ? 1 : 0;
    if (this.up > 0) this.up--;
    u.gasp.value = Math.min(9, Math.max(0, clock - this.gasped));
    u.wag.value = ease(u.wag.value, md.wag ? 1 : 0, 4);
    u.lineEnd.value = this.end;
    for (const i of [0, 1]) {
      u.benchT.value.setComponent(i, Math.min(99, Math.max(0, clock - this.benchUp[i]!)));
      u.subT.value.setComponent(i, Math.min(99, Math.max(0, clock - this.cameOn[i]!)));
    }
    u.still.value = ease(u.still.value, this.theirs >= 6 ? 1 : 0, 2.5);
    const rm = this.o.room;
    // (The stands sit in the dusk, so the floor is the bright thing in the room.)
    rm.uHouse.value = (1 - u.dark.value * 0.86) * 0.27;
    rm.uCourt.value = 1 - md.show * (this.six ? 0.83 : 0.74);
    // Round 6: a win lights the house, and the floor a little less, so that the spotlights show on it.
    const won = this.six && this.winning > 0 ? Math.min(1, this.winning, 14 - this.winning) : 0;
    if (won > 0) (rm.uHouse.value *= 1 + won * 1.6), (rm.uCourt.value *= 1 - won * 0.12);
    rm.uCall.value = ease(rm.uCall.value, this.call ? 1 : 0, 8);
    rm.uBoard.value
      .copy(this.call && !this.call.mine ? THEIRS : this.k.glow)
      .multiplyScalar(this.throwK);
    rm.uScreen.value.copy(this.call ? rm.uBoard.value : this.k.main);
    this.led.t.offset.x = (this.led.t.offset.x + dt * (this.shoutT > 0 ? 0.05 : 0.014)) % 1;
    this.low.t.offset.x =
      this.shoutT > 0
        ? (this.low.t.offset.x + dt * 0.09) % 1
        : Math.max(0, this.low.t.offset.x - dt * 0.6);
    if (this.shoutT > 0 && (this.shoutT -= dt) <= 0) {
      this.call = null;
      this.paintAll();
    }
    // Everything lit pulses with a big moment.
    this.sweep = Math.max(0, this.sweep - dt);
    const s = Math.max(Math.min(1, this.sweep), md.show);
    const pulse = s * (0.5 + 0.5 * Math.sin(clock * 15));
    if (this.o.bright)
      for (const l of this.lit)
        l.m.color.setScalar(l.k * (1 + pulse * 0.22) * (1 - md.show * 0.35));
    this.spill
      .copy(this.call && !this.call.mine ? NIGHT : this.k.glow)
      .multiplyScalar(0.55 + pulse * 0.5);
    // The roaming lights: slow figures when it is calm, on the basket and swinging when it is not.
    const rim = this.end ? 88.75 : 5.25;
    const dir = this.end ? -1 : 1;
    for (let i = 0; i < 4; i++) {
      const p = this.spots[i]!;
      const a = clock * (0.35 + s * 2.2) + i * 1.57;
      const calmX = Math.sin(a) * 19 * (i % 2 ? 1 : -1);
      const calmZ = MID + (i < 2 ? -1 : 1) * 26 + Math.cos(a * 0.8) * 12;
      p.x = calmX * (1 - s) + s * Math.sin(a * 1.6) * 17;
      p.y = calmZ * (1 - s) + s * (rim + dir * (11 + Math.cos(a * 1.3) * 13));
      p.z = 8;
      p.w = this.beams?.visible
        ? 0.1 + u.dark.value * 0.12 + Math.min(1, this.sweep) * 0.2 + md.show * 1.1
        : 0;
      if (this.six && (md.show > 0 || won > 0)) {
        // Round 6: before the tip two of them hold the middle of the floor and two walk along it; after a win all four go round the men there.
        const k = Math.max(md.show, won), b = clock * (won > 0 ? 0.9 : 0.5) + i * 1.57, r = won > 0 ? 15 : i < 2 ? 3 : 17;
        p.x += (Math.sin(b) * r - p.x) * k;
        p.y += (MID + Math.cos(b * (i < 2 ? 1 : 0.7)) * (won > 0 ? 13 : i < 2 ? 3 : 24) - p.y) * k;
        p.z = 8 + (won > 0 ? 1 : i < 2 ? 5 : 1) * k;
        if (this.beams?.visible) p.w = Math.max(p.w, (won > 0 ? 1.25 : i < 2 ? 0.8 : 1.3) * k);
      }
      if (this.six && i === 0 && u.surge.value < 0.9) {
        // Round 6: a slam, and the floor flashes once in the home color, out from under the basket.
        const w = u.surge.value / 0.9;
        p.set(0, u.slamEnd.value ? 88.75 : 5.25, 20 + 34 * w, 1.15 * (1 - w) ** 1.6);
      }
      this.beamU.targets.value[i]!.set(p.x, 0, p.y);
    }
    for (const i of [4, 5])
      this.beamU.targets.value[i]!.set(
        this.ball.x * 0.4 + (i === 4 ? -10 : 10) + Math.sin(clock * 0.5 + i) * 6,
        0,
        this.ball.y,
      );
    this.beamU.k.value = 0.08 + L * 0.05 + s * 0.12 + u.dark.value * 0.16 + (this.six ? Math.max(md.show * 0.2, won * 0.12) : 0);
    this.beamU.back.value = 0.16 + L * 0.12 + s * 0.2 + u.dark.value * 0.18;
    const zb = this.end ? 2 * MID + 13.2 : -13.2;
    for (let i = 0; i < 4; i++) {
      const x = [-30, -13, 13, 30][i]!;
      const a = clock * (0.32 + s * 1.7) + i * 1.9;
      this.beamU.from.value[6 + i]!.set(x, 1.5, zb);
      this.beamU.targets.value[6 + i]!.set(
        x * 0.55 + Math.sin(a) * 17,
        42,
        zb - dir * (9 + Math.cos(a * 0.8) * 5),
      );
    }
    if (this.paperLeft > 0) {
      this.paperLeft -= dt;
      this.paperU.t0.value += dt;
      if (this.paperLeft <= 0) this.paper.visible = false;
    }
  }

  // ── for a phone that can't keep up ────────────────────────────────────────

  noBeams() {
    if (this.beams) this.beams.visible = false;
  }
  /** No glow pass any more: lit things go back to ordinary brightness. */
  plain() {
    this.o.bright = false;
    for (const l of this.lit) l.m.color.setScalar(1);
  }
  thin(part: number) {
    for (const m of this.crowd) m.count = Math.floor(m.instanceMatrix.count * part);
  }

  dispose() {
    for (const o of this.trash) (o.dispose(), emptied(o));
  }
}
