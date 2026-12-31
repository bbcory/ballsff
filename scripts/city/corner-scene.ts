/**
 * City · the first street corner of Banner Bay (slice 0 of CITY-PLAN.md: pictures only, nothing in the app).
 * Coral Street runs from the camera down to the sea; Gull Lane crosses it with the Ring Line's tram on it. On the left:
 * THE SHOE WALL in brick, then the coral house (Number 14's flats, DRIP SHOP under its drop, FRESH CUTS on the corner),
 * then across the lane the cream block with PACK DAY under it. On the right: Lou's stand on its tiled square, the court
 * behind its fence, the paper stand, then sand and the whole bay (corner-far.ts). Fronts one will walk into have a pane
 * set back in the wall, a step, a handle and light on the pavement after dark (corner-shops.ts paints them).
 * Built once, lit twice. Feet; x across the street, y up, the sea toward -z.
 */
import { TRY } from "./try";
import { WalkShade } from "./walk-shade";
import { wholes } from "./whole";
import { FINE } from "./pace";
import * as THREE from "three";
import { at, chunk, col, cones, dots, People, roll, softDot, TAU, type Keep, type Lamp, type PeopleLight, type Person } from "@/components/park/courts/kit";
import { Atlas, Faces, Hours, Twin, type Box, type UV, type V3 } from "./corner-kit";
import { rounded, type Surf, Surfaces, surfacesReady } from "./surface";
import { bay } from "./coral-water";
import { behind, laneEnds } from "./coral-behind";
import { coralSky, MOON_SEEN } from "./coral-sky";
import { DAY, FAR, LAMP, NIGHT, skyOf, NIGHT_ROAD } from "./town-light";
import { daylight, peopleNow, plain, shadeTint, skyNow, whenDark, type DayLook } from "./town-day";
import { ground, seaY, type Caster, type Slab } from "./corner-ground";
import { cat } from "./street-bits";
import { BUOY, FERRY, buoyOn, farShore, ferryAt, type FarLook } from "./corner-far";
import { cuts, walls } from "./corner-paint";
import { planeAt, planeLamps, planeWinks } from "./corner-plane";
import { CUTS_AT, DRIP, SHOE, type Pane } from "./corner-shops";
import { coralBold } from "./coral-bold";
import { palmTrunk } from "./palm";
import { fineCorner } from "./corner-fine";
import { FIGURES, type FigureLook, type FigurePose } from "./people";
import { MORE_AT } from "./crowd-full";
import type { Swap } from "./near-far";
import { facedSpot, CityFigures, standsAs, strideOf, type Spot } from "./figures";
import type { WayName } from "./stances";
import { SPEAKER } from "./corner-speaker";
import { Comings } from "./comings";
import { ofWalkers, weather, type Under } from "./rain";
import { shower } from "./day-parts";
import { type Body2, Strollers, WIDE } from "./strollers";
import { free } from "./walk-map";
import { PELL_NIGHT } from "./board-edges";
import { tighten } from "./tight";
import { LID } from "./life";
import { louCounter } from "./lou-counter";
import { louStand } from "./lou-stand";
import { Shine, shines } from "./shine";
import { WALLS } from "./walls";
import { creamFront } from "./cream-front";
import { streetLife } from "./street-life";
import { closedEnds } from "./ends";
import { takeSolidsSoft } from "./solids";
import { HOOP, NEWS, QUEUE, SKATER, STREET } from "./walk-map";
import { tramLife } from "./tram-life";

export const SUN: V3 = [0.5, 0.27, -0.83];
// (Beside the arena and higher, not behind it: two bright round things on one spot were one white blob.)
export const MOON: V3 = [0.36, 0.3, -0.88];
const c3 = (r: number, g: number, b: number) => new THREE.Color(r, g, b);
/** Who does what together (stances.ts), by where they stand: one tells and the other laughs, one shows the phone and the other looks, one waits for the tram. */
const TOGETHER: readonly [number, number, WayName][] = [[-18, -106, "tells"], [-16, -104.5, "laughs"], [15.4, -98.4, "shows"], [17.5, -98.1, "peeks"], [-19.4, -67.9, "waits"]];
/** After dark: the twins' hand game, somebody with a phone, somebody with a cup. */
const LATE_WAY: Record<string, WayName> = { "twin-a": "claps", "twin-b": "claps", teen: "dances", hooper: "dances", shopkeeper: "cup" };
/** Who of those who only stand has nothing over them when it rains: these put up an umbrella. */
const OPEN = [[15.4, -98.4], [17.5, -98.1], [-19.4, -67.9]] as const;

export interface Corner {
  group: THREE.Group;
  /** Lights for whoever is a full player (everything else carries its own light). */
  lights: THREE.Object3D[];
  tick(t: number): void;
  /** Where the full people stand: x, z, which way they face. */
  spots: Record<string, [number, number, number, number]>;
  /** Those who stand elsewhere after dark: by day, and by night. */
  hours: Record<string, readonly [[number, number, number, number], [number, number, number, number]]>;
  /** The two who stand elsewhere when the phone is held upright: where they stand in the wide view and in the upright one. */
  both: Record<string, [[number, number, number, number], [number, number, number, number]]>;
  /** How far each of the full ones turns the head, to look at you (degrees, to their left +). */
  looks: Record<string, number>;
  counts: { people: number; wallsUsed: number; cutsUsed: number };
  /** Where the street's plain people stand still (x, z): walking, one goes round them. */
  stood: [number, number][];
  swaps: Swap[];
  /** Where those who walk are at a moment (x, z). */
  walkers(t: number): [number, number][];
  /** Those who walk, and who else they have to go round. */
  strollers: Strollers;
  about: { more: () => readonly Body2[] };
  /** Those made in full who are out walking: an umbrella for each of them too. */
  dry: { more: () => readonly Under[] };
  /** Who comes and goes with the hour. Once a picture `tick` it; whoever else changes puts himself in. */
  comings: Comings;
}

/** `shared`: the town's own pictures, painted once for all its streets (hoops-sheets.ts); without it the corner paints its own. `rest`: called between its pieces, for
 *  a street that is built while another is walked in. */
export interface CornerOf { night: boolean; keep: Keep; aniso: number; lite?: boolean; upright?: boolean; live?: boolean; far?: FarLook; rest?: () => Promise<void>; /** Takes what may be made after the street can be walked. */ later?: (job: (rest: () => Promise<void> | void) => Promise<void>) => void; shared?: { sheet: Atlas; holes: Atlas; L: ReturnType<typeof walls>; K: ReturnType<typeof cuts>; tex: [THREE.Texture, THREE.Texture] } }
export async function corner(o: CornerOf): Promise<Corner> {
  const { night, keep } = o;
  const rest = o.rest ?? (() => undefined);
  const group = new THREE.Group();
  // (The hour is the whole town's: `daylight`. Whoever built this street at night or by day only said who is on it and what they do.)
  const u = { n: daylight.n, t: { value: 0 } };
  /** Told each time the numbers move. */
  const tells: ((l: DayLook) => void)[] = [];
  const rnd = roll(2026);

  // ── the light ────────────────────────────────────────────────────────────
  const WARM = c3(2.6, 1.7, 0.85);
  const COOL = c3(1.5, 1.7, 2.0);
  const lamps: Lamp[] = [
    { at: [-11.2, 12.4, 4], c: WARM.clone().multiplyScalar(1.25), r: 15 },
    { at: [11.2, 12.4, -46], c: WARM.clone().multiplyScalar(1.1), r: 15 },
    { at: [-11.2, 12.4, -130], c: WARM.clone(), r: 15 },
    { at: [11.2, 12.4, -165], c: WARM.clone(), r: 15 },
    { at: [18, 9, 7], c: c3(2.6, 1.6, 0.7), r: 18 },
    { at: [34, 25, -18], c: COOL.clone(), r: 30 },
    { at: [34, 25, -58], c: COOL.clone(), r: 30 },
    { at: [0, 13.5, 6], c: c3(0.7, 0.46, 0.22), r: 10 },
    { at: [0, 14.5, -32], c: c3(0.7, 0.46, 0.22), r: 10 },
    { at: [0, 15, -61], c: c3(0.7, 0.46, 0.22), r: 10 },
    { at: [4, 4, -83], c: c3(1.6, 1.5, 1.2), r: 11 },
    { at: [-18, 6, -112], c: c3(1.8, 1.2, 0.6), r: 12 },
  ];
  const H = new Hours({ sun: SUN, sunC: DAY.sunC, dayShade: DAY.shade, dayTop: DAY.top, dayHaze: DAY.haze, moon: MOON, moonC: NIGHT.moonC, nightShade: NIGHT.shade, nightTop: NIGHT.top, nightHaze: NIGHT.haze, lamps, ...FAR });
  const moon = new THREE.Vector3(...MOON).normalize();

  await rest();
  // ── what things are made with ────────────────────────────────────────────
  let T = new Twin(H);
  let F = new Faces(H);
  const C = new Faces(H);
  /** Awnings and what hangs over a counter: they thin away when they stand between the camera and him. */
  const ROOF = new Faces(H);
  const X = new Faces(H);
  const sheet = o.shared?.sheet ?? new Atlas(2048, 2048);
  const L = o.shared?.L ?? walls(sheet);
  const holes = o.shared?.holes ?? new Atlas(1024, 512);
  const K = o.shared?.K ?? cuts(holes);
  const casters: Caster[] = [];
  const halos: Parameters<typeof dots>[0] = [];
  const beams: Parameters<typeof cones>[0] = [];
  const bulb = LAMP.bulb;
  const paleBulb = c3(0.95, 0.9, 0.78);

  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: THREE.Color, more: Parameters<Twin["add"]>[3] = {}) =>
    T.add(chunk(x1 - x0, y1 - y0, z1 - z0, 0.07), c, at((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), more);
  const tube = (x: number, z: number, y0: number, y1: number, r0: number, r1: number, c: THREE.Color, more: Parameters<Twin["add"]>[3] = {}) =>
    T.add(new THREE.CylinderGeometry(r1, r0, y1 - y0, 8), c, at(x, (y0 + y1) / 2, z), more);
  const up = new THREE.Vector3(0, 1, 0);
  const bar = (a: V3, b: V3, r: number, c: THREE.Color, r2 = r, glow?: THREE.Color, sides = 6) => {
    const [va, vb] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
    const d = vb.clone().sub(va);
    const m = new THREE.Matrix4().compose(va.clone().add(vb).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(up, d.clone().normalize()), new THREE.Vector3(1, 1, 1));
    // (A wire is a hair on the screen: three sides are all of it anybody sees.)
    T.add(new THREE.CylinderGeometry(r2, r, d.length(), Math.max(r, r2) < 0.07 ? 3 : sides, 1, Math.max(r, r2) < 0.07), c, m, glow ? { glow } : {});
  };
  const ball = (x: number, y: number, z: number, r: number, c: THREE.Color, more: Parameters<Twin["add"]>[3] = {}, fine = 1) => T.add(new THREE.IcosahedronGeometry(r, y > 12 && r < 0.75 ? 0 : fine), c, at(x, y, z), more);
  // Painted metal and wood out of the one kit (surface.ts): all of it one more draw.
  const S = new Surfaces(H);
  const mbox = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: THREE.Color, s: Surf = "metal") => {
    S.add(rounded(x1 - x0, y1 - y0, z1 - z0, 0.07), s, c, at((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2));
  };
  const mtube = (x: number, z: number, y0: number, y1: number, r0: number, r1: number, c: THREE.Color) => {
    S.add(new THREE.CylinderGeometry(r1, r0, y1 - y0, 8), "metal", c, at(x, (y0 + y1) / 2, z));
  };
  const mbar = (a: V3, b: V3, r: number, c: THREE.Color, r2 = r) => {
    const [va, vb] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
    const d = vb.clone().sub(va);
    S.add(new THREE.CylinderGeometry(r2, r, d.length(), 6), "metal", c, new THREE.Matrix4().compose(va.clone().add(vb).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(up, d.clone().normalize()), new THREE.Vector3(1, 1, 1)));
  };
  /** Something solid that stands in the sun's way, and throws a shadow on the ground. */
  const block = (b: Box, onGround = true) => {
    H.blocks.push(b);
    if (onGround) casters.push({ box: { x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1 }, h: b.y1, y0: b.y0 });
  };
  const sub = (uv: UV, u0: number, u1: number, v0 = 0, v1 = 1): UV => [uv[0] + (uv[2] - uv[0]) * u0, uv[1] + (uv[3] - uv[1]) * v0, uv[0] + (uv[2] - uv[0]) * u1, uv[1] + (uv[3] - uv[1]) * v1];
  /** A point a share of the way from a to b. */
  const mid = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  /** Floors of flats over a shop: `n` bays a floor from a to b (left to right as you face it), each one of `looks`. */
  const flats = (a: V3, b: V3, y: number, floors: number, tall: number, n: number, looks: UV[], warm: number, cell = 4) => {
    for (let f = 0; f < floors; f++)
      for (let i = 0; i < n; i++) {
        const [p, q] = [mid(a, b, i / n), mid(a, b, (i + 1) / n)];
        const lit = rnd() < warm;
        const k = 0.7 + rnd() * 0.8;
        F.wall([p[0], y + f * tall, p[2]], [q[0], y + f * tall, q[2]], tall, looks[Math.floor(rnd() * looks.length)]!, { cell, glow: lit ? (rnd() < 0.15 ? c3(1.6 * k, 2.2 * k, 3.4 * k) : c3(3.4 * k, 2.7 * k, 1.9 * k)) : c3(0, 0, 0) });
      }
  };
  /** A plain block, no rounded edges (small things, and many of them). */
  const slab = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: THREE.Color, more: Parameters<Twin["add"]>[3] = {}) =>
    T.add(new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)), c, at((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), more);
  /** Something that stands out of a wall along its line a to b (left to right as you face it): from `o0` to `o1` feet out, `y0` to `y1` up. */
  const ledge = (a: V3, b: V3, y0: number, y1: number, o0: number, o1: number, c: THREE.Color, more: Parameters<Twin["add"]>[3] = {}) => {
    const d = new THREE.Vector3(b[0] - a[0], 0, b[2] - a[2]).normalize();
    const out = new THREE.Vector3().crossVectors(d, up);
    const xs = [a[0] + out.x * o0, a[0] + out.x * o1, b[0] + out.x * o0, b[0] + out.x * o1];
    const zs = [a[2] + out.z * o0, a[2] + out.z * o1, b[2] + out.z * o0, b[2] + out.z * o1];
    slab(Math.min(...xs), Math.max(...xs), y0, y1, Math.min(...zs), Math.max(...zs), c, more);
  };
  /** A pane set back into a wall: where it is on the wall (shares of its width and height), how deep, and what is seen in it. */
  type Inset = { u0: number; u1: number; v0: number; v1: number; deep: number; uv?: UV; glow?: THREE.Color };
  /** One of a painted front's panes (corner-shops.ts gives them in dots), to be set back. */
  const pane = (of: { w: number; h: number; panes: Pane[] }, i: number, deep: number, glow?: THREE.Color): Inset => {
    const [x, y, w, h] = of.panes[i]!;
    return { u0: x / of.w, u1: (x + w) / of.w, v0: 1 - (y + h) / of.h, v1: 1 - y / of.h, deep, ...(glow ? { glow } : {}) };
  };
  /**
   * A wall from a to b whose panes stand back in it, so the wall has a thickness: the picture is cut round each pane, the pane goes `deep` feet
   * in with cheeks, a sill and a head round it. The low sun and the lamps then have edges to catch, and what is behind the glass moves against the frame.
   */
  const pushed = (a: V3, b: V3, tall: number, uv: UV, sets: Inset[], o: { cell?: number; glow?: THREE.Color; cheek?: THREE.Color } = {}) => {
    const d = new THREE.Vector3(b[0] - a[0], 0, b[2] - a[2]);
    const len = d.length();
    d.normalize();
    const out = new THREE.Vector3().crossVectors(d, up);
    const P = (u: number, v: number, deep = 0): V3 => [a[0] + d.x * len * u - out.x * deep, a[1] + tall * v, a[2] + d.z * len * u - out.z * deep];
    const piece = (u0: number, u1: number, v0: number, v1: number, deep = 0, look: UV = sub(uv, u0, u1, v0, v1), glow = o.glow) => {
      if (u1 - u0 < 1e-4 || v1 - v0 < 1e-4) return;
      F.quad(P(u0, v0, deep), P(u1, v0, deep), P(u1, v1, deep), P(u0, v1, deep), look, { cell: o.cell ?? 3, ...(glow ? { glow } : {}) });
    };
    const cheek = o.cheek ?? col("#d9cdb8");
    let u = 0;
    for (const s of [...sets].sort((p, q) => p.u0 - q.u0)) {
      piece(u, s.u0, 0, 1);
      piece(s.u0, s.u1, 0, s.v0);
      piece(s.u0, s.u1, s.v1, 1);
      piece(s.u0, s.u1, s.v0, s.v1, s.deep, s.uv ?? sub(uv, s.u0, s.u1, s.v0, s.v1), s.glow ?? o.glow);
      const side = { cell: 9, tint: cheek };
      F.quad(P(s.u0, s.v0), P(s.u0, s.v0, s.deep), P(s.u0, s.v1, s.deep), P(s.u0, s.v1), L.white, side);
      F.quad(P(s.u1, s.v0, s.deep), P(s.u1, s.v0), P(s.u1, s.v1), P(s.u1, s.v1, s.deep), L.white, side);
      F.quad(P(s.u0, s.v1, s.deep), P(s.u1, s.v1, s.deep), P(s.u1, s.v1), P(s.u0, s.v1), L.white, { cell: 9, tint: cheek.clone().multiplyScalar(0.7) });
      F.quad(P(s.u0, s.v0), P(s.u1, s.v0), P(s.u1, s.v0, s.deep), P(s.u0, s.v0, s.deep), L.white, side);
      u = s.u1;
    }
    piece(u, 1, 0, 1);
  };
  /** Cloth out over a shopfront from the wall line a to b, `out` feet into the street: full over its frame, sagging between the ribs, a scalloped edge. */
  const awning = (a: V3, b: V3, out: V3, drop: number, uv: UV, short = 1) => {
    const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const n = Math.max(1, Math.round(len / 4.6));
    const far = Math.hypot(out[0], out[2]);
    const rod = col("#2b3038");
    /** A point of the cloth: `s` along the front (0 to n), `d` from the wall (0) to the edge (1). */
    const at3 = (s: number, d: number): V3 => {
      const p = mid(a, b, s / n);
      const belly = Math.sin(Math.PI * d) * 0.2 * far * 0.22;
      const sag = Math.sin(Math.PI * (s - Math.floor(Math.min(s, n - 1e-6)))) * (0.2 + 0.07 * (Math.floor(s) % 3)) * d;
      return [p[0] + out[0] * d, p[1] - drop * d + belly - sag, p[2] + out[2] * d];
    };
    for (let i = 0; i < n; i++) {
      const whole = sub(uv, (i % 2) * 0.5, (i % 2) * 0.5 + 0.5, 0, 1);
      for (let u = 0; u < 4; u++) {
        const [s0, s1] = [i + u / 4, i + (u + 1) / 4];
        const strip = sub(whole, u / 4, (u + 1) / 4, 0, 1);
        for (let v = 0; v < 3; v++) {
          const [d0, d1] = [v / 3, (v + 1) / 3];
          ROOF.quad(at3(s0, d1), at3(s1, d1), at3(s1, d0), at3(s0, d0), sub(strip, 0, 1, 1 - d1, 1 - d0), { cell: 9, k: 1.2 - 0.09 * v });
          if (WALLS) {
            // (Its underside: the same cloth in its own shade, seen from the pavement.)
            const low = (s: number, d: number): V3 => { const p = at3(s, d); return [p[0], p[1] - 0.06, p[2]]; };
            F.quad(low(s1, d1), low(s0, d1), low(s0, d0), low(s1, d0), sub(strip, 0, 1, 1 - d1, 1 - d0), { cell: 9, tint: col("#6f6572") });
          }
        }
        const [p, q] = [at3(s0, 1), at3(s1, 1)];
        const hang = (k: number) => (0.55 + 0.4 * Math.sin((Math.PI * k) / 4)) * short;
        ROOF.quad([p[0], p[1] - hang(u), p[2]], [q[0], q[1] - hang(u + 1), q[2]], q, p, sub(strip, 0, 1, 0.55, 1), { cell: 9, sway: [0.03, 0.03] });
      }
    }
    // (Its frame: a round front rail, and an arm down to the wall at each end and every other rib.)
    // (No arms at FRESH CUTS, hung 13.9 up, nor at THE SHOE WALL, hung 14: they would cross the names.)
    for (let i = 0; i < n; i++) bar(at3(i, 1), at3(i + 1, 1), 0.09, rod);
    for (let i = 0; a[1] > 10 && a[1] !== 13.9 && a[1] !== 14 && i <= n; i += 2) {
      const [w, e] = [at3(Math.min(i, n), 0), at3(Math.min(i, n), 1)];
      bar([w[0], w[1] - drop - 1.3, w[2]], e, 0.06, rod);
    }
    casters.push({ sheet: [at3(0, 0), at3(n, 0), at3(n, 1), at3(0, 1)] });
    H.blocks.push({ x0: Math.min(a[0], a[0] + out[0], b[0]), x1: Math.max(a[0], a[0] + out[0], b[0]), y0: a[1] - drop, y1: a[1], z0: Math.min(a[2], b[2], a[2] + out[2]), z1: Math.max(a[2], b[2], a[2] + out[2]) });
  };
  /** A line of small lamps slung from a to b; `flags` hangs pennants on it instead. */
  const slung = (a: V3, b: V3, sag: number, n: number, flags = false) => {
    const pt = (k: number): V3 => {
      const p = mid(a, b, k);
      return [p[0], p[1] - sag * 4 * k * (1 - k), p[2]];
    };
    for (let i = 0; i < 10; i++) bar(pt(i / 10), pt((i + 1) / 10), 0.018, col("#575b66"));
    const cloth = [col("#e8735a"), col("#f3e6cc"), col("#1f8f95"), col("#f0b84a")];
    for (let i = 0; i < n; i++) {
      const p = pt((i + 0.5) / n);
      if (flags) {
        const d = new THREE.Vector3(b[0] - a[0], 0, b[2] - a[2]).normalize().multiplyScalar(0.7);
        C.quad([p[0] - d.x, p[1] - 1.75, p[2] - d.z], [p[0] + d.x, p[1] - 1.75, p[2] + d.z], [p[0] + d.x, p[1], p[2] + d.z], [p[0] - d.x, p[1], p[2] - d.z], [K.pennant[0], K.pennant[1], K.pennant[2], K.pennant[3]], { tint: cloth[i % 4]!, cell: 9, sway: [0.09, 0.09], k: 1.2 });
      } else {
        ball(p[0], p[1] - 0.22, p[2], 0.17, paleBulb, { glow: bulb, dayGlow: paleBulb }, 0);
        halos.push({ at: [p[0], p[1] - 0.22, p[2]], size: LAMP.smallSize, kind: 0, c: LAMP.small });
      }
    }
  };
  /** A lamp post with its arm over the road (`side` 1: the arm points toward +x). */
  const post = (x: number, z: number, side: number, plain = false) => {
    const iron = col("#23302f");
    mbox(x - 0.55, x + 0.55, 0.5, 1.5, z - 0.55, z + 0.55, iron);
    mtube(x, z, 1.5, 13.2, 0.21, 0.13, iron);
    mbar([x, 13, z], [x + side * 2, 13.7, z], 0.1, iron);
    mbar([x, 11.2, z], [x + side * 1.4, 13.4, z], 0.05, iron);
    const lx = x + side * 2;
    box(lx - 0.55, lx + 0.55, 11.7, 13.1, z - 0.55, z + 0.55, paleBulb, { glow: LAMP.head, dayGlow: c3(0.9, 0.88, 0.8) });
    mbox(lx - 0.7, lx + 0.7, 13.1, 13.35, z - 0.7, z + 0.7, iron);
    casters.push({ pole: [x, z], h: 13.5, r: 0.3 });
    {
      halos.push({ at: [lx, 12.4, z], size: LAMP.size, kind: 0, c: LAMP.halo });
      beams.push({ from: [lx, 11.8, z], to: [lx, 0.4, z], r0: 0.5, r1: 8.5, c: c3(1.0, 0.7, 0.36) });
      // (`plain`: no moths round it, and so no throw of the dice: whatever is built after it stays where it is.)
      if (!plain) for (let i = 0; i < 6; i++) halos.push({ at: [lx + (rnd() - 0.5) * 3, 11 + rnd() * 3, z + (rnd() - 0.5) * 3], size: 0.22, kind: 2, c: c3(1.4, 1.2, 0.8) });
    }
  };
  const pits: [number, number][] = [];
  /** A palm: a trunk ringed and scaled with old leaf stumps, and a head of folded leaves the wind moves, the light coming through them. */
  const palm = (x: number, z: number, h: number, lean: [number, number], pit = true, skirt = false) => {
    const top: V3 = [x + lean[0], h, z + lean[1]];
    const at2 = (k: number): V3 => [x + lean[0] * k * k, 0.4 + (h - 0.4) * k, z + lean[1] * k * k];
    // (One you never come near is drawn with a third of it.)
    const near = z > -100 && Math.abs(x) < 30;
    palmTrunk(T, rnd, at2, h, near, true);
    bar([x, 0.3, z], at2(0.05), 0.92, col("#8d7054"), 0.56, undefined, near ? 6 : 4);
    ball(top[0], top[1] - 0.3, top[2], 0.85, col("#6a7a32"), {}, 0);
    for (let j = 0; near && j < 4; j++) ball(top[0] + Math.cos(j * 1.7) * 0.75, top[1] - 1.1 - (j % 2) * 0.3, top[2] + Math.sin(j * 1.7) * 0.75, 0.44, col(j % 2 ? "#8a6a2c" : "#a88a34"));
    const n = near ? 15 : 10;
    for (let i = 0; i < n; i++) {
      const an = (i / n) * TAU + rnd() * 0.4;
      // (Young ones stand up and are pale; old ones hang, and the oldest are straw.)
      const age = i % 5 === 4 ? 2 : i % 3 === 0 ? 0 : 1;
      const len = (age === 0 ? 8.5 : 10.5) + rnd() * 3.5;
      const dir = new THREE.Vector3(Math.cos(an), 0, Math.sin(an));
      const side = new THREE.Vector3().crossVectors(dir, up).normalize();
      const rise = age === 0 ? 1.05 + rnd() * 0.3 : age === 1 ? 0.55 + rnd() * 0.45 : 0.05;
      const sp = (s: number) => new THREE.Vector3(top[0], top[1], top[2]).addScaledVector(dir, len * s * 0.9).add(new THREE.Vector3(0, (s * rise - s * s * 1.45) * len * 0.62, 0));
      const tint = age === 2 ? c3(2.1, 1.25, 0.55) : age === 0 ? c3(1.9 + rnd() * 0.4, 1.75 + rnd() * 0.3, 0.75) : c3(0.95 + rnd() * 0.45, 1.05 + rnd() * 0.35, 0.65 + rnd() * 0.3);
      const parts = near ? 4 : 2;
      for (let k = 0; k < parts; k++) {
        const [p, q] = [sp(k / parts), sp((k + 1) / parts)];
        const sway: [number, number] = [0.26 * k, 0.26 * (k + 1)];
        // (Folded along its spine like a roof: one half takes the light, the other shines through.)
        for (const s of [-1, 1]) {
          const wing = side.clone().multiplyScalar(s * 2.35).add(new THREE.Vector3(0, -1.0, 0));
          const half = sub(K.frond, k / parts, (k + 1) / parts, s < 0 ? 0 : 0.5, s < 0 ? 0.5 : 1);
          const spine: [V3, V3] = [[p.x, p.y, p.z], [q.x, q.y, q.z]];
          const edge: [V3, V3] = [[p.x + wing.x, p.y + wing.y, p.z + wing.z], [q.x + wing.x, q.y + wing.y, q.z + wing.z]];
          const t = s < 0 ? tint : tint.clone().multiply(c3(1.35, 1.3, 0.8));
          if (s < 0) C.quad(edge[0], edge[1], spine[1], spine[0], half, { tint: t, cell: 99, sway });
          else C.quad(spine[0], spine[1], edge[1], edge[0], half, { tint: t, cell: 99, sway });
        }
      }
    }
    // (A skirt of dry leaves under the crown, on the two one walks by: straw, the hem torn into hanging points, each its own length.)
    if (near && skirt) {
      const g = new THREE.CylinderGeometry(0.36, 1.45, 3.4, 16, 1, true);
      const p = g.getAttribute("position");
      for (let v = 0; v < p.count; v++) {
        if (p.getY(v) > 0) continue;
        // (By its place round the trunk, so the seam's two corners agree.)
        const i = v % 17 % 16;
        const out = [1.2, 0.6, 1.05, 0.55, 1.3, 0.7][i % 6]!;
        p.setXYZ(v, p.getX(v) * out, [-1.7, 1.5, -0.6, 1.9, -1.2, 1.1, -2.1, 1.7][i % 8]!  + p.getY(v), p.getZ(v) * out);
      }
      T.add(g, col("#b3904a"), new THREE.Matrix4().makeTranslation(top[0] - lean[0] * 0.1, h - 2.9, top[2] - lean[1] * 0.1));
    }
    casters.push({ pole: [x, z], h, r: 0.6 }, { crown: [x + lean[0], z + lean[1]], h, r: 9 });
    if (pit) pits.push([x, z]);
  };

  // A cat on an upturned crate against the Shoe Wall.
  slab(-23.9, -22.2, 0.5, 2.3, 5.2, 7.1, col("#b0844f"));
  slab(-22.19, -22.15, 0.9, 1.9, 5.45, 6.85, col("#7a5a34"));
  cat({ bar, ball }, [-23, 2.3, 6.15], 1.4, "#4a4e59");
  await rest();
  // ── the left side of Coral Street ───────────────────────────────────────
  const CREAM = col("#eacca3");
  const STONE = col("#e6dccb");
  await rest();
  // THE SHOE WALL: brick, three floors. The shop is two of them: the windows below and a second wall of boxes above.
  F.wall([-24, 0.5, 40], [-24, 0.5, 22], 12.5, L.brickPlain, { cell: 3 });
  pushed([-24, 0.5, 22], [-24, 0.5, -18], 12.5, L.railFront, [pane(SHOE, 0, 2.2), pane(SHOE, 1, 1.3), pane(SHOE, 2, 2.2)], { cell: 2.5, glow: c3(1.45, 1.3, 1.05) });
  {
    // (The boxes of one window, as they lie on the sheet: the upper floor shows them again.)
    const [px, py, pw, ph] = SHOE.panes[2]!;
    const boxes = sub(L.railFront, px / SHOE.w, (px + pw) / SHOE.w, 1 - (py + ph) / SHOE.h, 1 - py / SHOE.h);
    const part = (z0: number, z1: number, look: UV) => F.wall([-24, 13, z0], [-24, 13, z1], 10.5, look, { cell: 3, glow: c3(1.9, 1.5, 1.05) });
    part(40, 28.4, L.brickBay[1]!);
    part(28.4, 16.8, L.brickBay[0]!);
    pushed([-24, 13, 16.8], [-24, 13, -18], 10.5, L.brickPlain, [{ u0: 0.03, u1: 0.485, v0: 0.12, v1: 0.9, deep: 1.1, uv: boxes, glow: c3(1.25, 1.1, 0.9) }, { u0: 0.515, u1: 0.97, v0: 0.12, v1: 0.9, deep: 1.1, uv: boxes, glow: c3(1.25, 1.1, 0.9) }], { cell: 3 });
    for (const z of [16.8, -0.6, -18]) ledge([-24, 0, z + 0.5], [-24, 0, z - 0.5], 14.2, 22.5, 0, 0.3, col("#8f4a38"));
    ledge([-24, 0, 16.8], [-24, 0, -18], 22.45, 23, 0, 0.5, STONE);
    ledge([-24, 0, 16.8], [-24, 0, -18], 13.9, 14.3, 0, 0.45, STONE);
  }
  await rest();
  // The top floor: flats, each window with a stone head and a sill that stand out of the wall.
  for (let i = 0; i < 5; i++) {
    const [z0, z1] = [40 - i * 11.6, 40 - (i + 1) * 11.6];
    const k = [1, 2, 0, 2, 0][i]!;
    F.wall([-24, 23.5, z0], [-24, 23.5, z1], 10.5, L.brickBay[k]!, { cell: 3, glow: k === 1 ? c3(0, 0, 0) : k === 2 ? c3(0.9, 1.3, 2.1) : c3(1.9, 1.5, 1.05) });
    const [w0, w1] = [z0 - 11.6 * 0.26, z0 - 11.6 * 0.74];
    ledge([-24, 0, w0], [-24, 0, w1], 23.5 + 10.5 * 0.2, 23.5 + 10.5 * 0.235, 0, 0.5, STONE);
    ledge([-24, 0, w0], [-24, 0, w1], 23.5 + 10.5 * 0.82, 23.5 + 10.5 * 0.87, 0, 0.35, STONE);
    if (i === 3) {
      // (Somebody's cooler, hung under the window, dripping.)
      slab(-24, -22.7, 24.3, 25.65, w0 - 1.6, w0 - 3.9, col("#c9cdd2"));
      slab(-22.7, -22.62, 24.45, 25.5, w0 - 1.75, w0 - 3.75, col("#6a6c72"));
    }
  }
  slab(-25, -23.6, 33.4, 34.8, -18, 40, STONE);
  for (let z = 39; z > -18; z -= 2.3) slab(-24, -23.45, 32.6, 33.4, z - 0.5, z + 0.5, col("#cfc3ad"));
  block({ x0: -64, x1: -24, y0: 0, y1: 34, z0: -18, z1: 40 }, false);
  awning([-24, 14, 22], [-24, 14, -18], [5.5, 0, 0], 2, L.awnCoral);
  for (const z of [21.6, 8, -5, -17.6]) bar([-24, 15.2, z], [-18.6, 12.1, z], 0.06, col("#2b2f36"));
  [0, 3, 1].forEach((k, i) => {
    const [y, z0, z1] = [3.2 + (i % 2) * 0.3, 37 - i * 3.6, 34.6 - i * 3.6];
    // (A corner of each has come unstuck and curls off the brick.)
    const low = WALLS && i !== 1 ? 0.75 : 0, high = WALLS && i === 1 ? 0.7 : 0;
    F.quad([-23.9, y, z0], [-23.9 + low, y + low * 0.8, z1 + low * 0.3], [-23.9 + high, y + 3.4 - high * 0.8, z1 + high * 0.3], [-23.9, y + 3.4, z0], L.posters[k]!, { cell: 5 });
  });
  if (WALLS) {
    // Depth on the first house: jambs round the top windows and a shadowed head, pipes, the meters.
    for (let i = 0; i < 5; i++) {
      const z0 = 40 - i * 11.6, [w0, w1] = [z0 - 11.6 * 0.26, z0 - 11.6 * 0.74];
      for (const z of [w0, w1]) slab(-24, -23.55, 25.6, 32.1, z - 0.22, z + 0.22, STONE);
      slab(-24, -23.3, 32.1, 32.45, w1 - 0.5, w0 + 0.5, col("#b9a58c"));
    }
    tube(-23.6, 22.6, 0.5, 33.4, 0.24, 0.24, col("#8b8f8a"));
    for (const y of [4, 13.6, 23]) slab(-24, -23.3, y, y + 0.3, 22.2, 23, col("#4a4540"));
    for (const [z, h] of [[25.4, 2.1], [27.3, 1.5]] as const) {
      slab(-24, -23.4, 0.9, 0.9 + h, z, z + 1.5, col("#8a9096"));
      slab(-23.4, -23.34, 0.9 + h * 0.55, 0.9 + h * 0.82, z + 0.35, z + 1.15, col("#d7dde2"));
    }
  }
  await rest();
  // Its sign over the pavement: a shoebox with the lid off, on an iron arm.
  bar([-24, 27.6, -9], [-18.2, 27.6, -9], 0.11, col("#23302f"));
  bar([-24, 25.4, -9], [-21, 27.5, -9], 0.06, col("#23302f"));
  for (const x of [-21.6, -19]) bar([x, 27.6, -9], [x, 26.4, -9], 0.03, col("#23302f"));
  slab(-22.6, -18, 24.4, 26.4, -10.1, -7.9, col("#e8735a"));
  slab(-22.6, -18, 25.0, 25.5, -10.14, -7.86, col("#f3e6cc"));
  T.add(new THREE.BoxGeometry(4.9, 0.4, 2.5), col("#f3e6cc"), new THREE.Matrix4().compose(new THREE.Vector3(-20.1, 26.9, -9), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), 0.22), new THREE.Vector3(1, 1, 1)));
  ball(-19.4, 26.6, -9, 0.7, col("#1f8f95"), {}, 0);
  await rest();
  // The step at its door, the handle, a pipe down the corner of the house.
  ledge([-24, 0, 4.6], [-24, 0, -0.9], 0.5, 0.8, 0, 1.3, col("#8a8782"));
  slab(-25.34, -25.22, 4.2, 6.6, 0.3, 0.55, col("#f0b84a"));
  tube(-23.62, -17.6, 0.5, 33.4, 0.2, 0.2, col("#7d6a5c"));
  for (const y of [6, 16, 26]) slab(-24, -23.4, y, y + 0.25, -17.9, -17.3, col("#5d4c40"));
  await rest();
  // Things on its roof: a tank on legs, a vent, an aerial.
  tube(-40, 10, 37.5, 45, 3.4, 3.4, col("#8a5a44"));
  T.add(new THREE.ConeGeometry(3.8, 2.4, 10), col("#6d4a35"), at(-40, 46.2, 10));
  for (const [dx, dz] of [[-2.4, -2.4], [2.4, -2.4], [-2.4, 2.4], [2.4, 2.4]] as const) tube(-40 + dx, 10 + dz, 34, 37.5, 0.18, 0.18, col("#3a3f48"));
  box(-32, -29, 34, 36.4, 26, 29, col("#9aa0a6"));
  bar([-30, 34, -8], [-30, 42, -8], 0.06, col("#3a3f48"));
  bar([-31.5, 40.5, -8], [-28.5, 40.5, -8], 0.04, col("#3a3f48"));
  await rest();
  // Planters either side of its door, and the town's flag over it.
  for (const z of [6.6, -3.4]) {
    box(-23.7, -22.5, 0.5, 2.1, z - 1, z + 1, col("#c06a4a"));
    C.wall([-22.4, 1.9, z + 1.4], [-22.4, 1.9, z - 1.4], 2.3, K.bush, { cell: 9, sway: [0.02, 0.04], k: 1.1 });
  }
  bar([-24, 17.5, 2], [-19.6, 20.2, 2], 0.09, col("#d9cdb8"));
  C.quad([-19.9, 16.6, 2], [-19.9, 16.6, -2.4], [-19.9, 19.8, -2.4], [-19.9, 19.8, 2], K.flag, { cell: 9, sway: [0.02, 0.3], k: 1.2 });

  await rest();
  // The coral house, Number 14: the way in to the flats, DRIP SHOP, and FRESH CUTS on the corner.
  pushed([-24, 0.5, -18], [-24, 0.5, -42], 12.5, L.door, [pane(DRIP, 0, 3.4, c3(1.5, 1.8, 2.0)), pane(DRIP, 1, 1.2, c3(0.95, 1.2, 1.4))], { cell: 3, glow: c3(1.8, 2.0, 2.2) });
  pushed([-24, 0.5, -42], [-24, 0.5, -66], 12.5, L.barber, [pane(CUTS_AT, 0, 4.96, c3(2.3, 1.75, 1.15)), pane(CUTS_AT, 1, 3, c3(2.4, 1.9, 1.3))], { cell: 3, glow: c3(1.45, 1.4, 1.35), cheek: col("#c47f50") });
  await rest();
  // Where a foot of the street's z lies in each of the two pictures (20 dots a foot).
  const dz = (px: number) => -18 - px / 20;
  const bz = (px: number) => -42 - px / 20;
  const fy = (py: number) => 0.5 + 12.5 * (1 - py / 260);
  await rest();
  // Number 14: a step, a round lamp over the arch.
  ledge([-24, 0, dz(36)], [-24, 0, dz(136)], 0.5, 0.82, 0, 1.2, col("#d9cdb8"));
  bar([-24, fy(34), dz(86)], [-23, fy(34), dz(86)], 0.05, col("#23302f"));
  ball(-22.9, fy(34) - 0.45, dz(86), 0.42, paleBulb, { glow: c3(9, 6.4, 3), dayGlow: paleBulb }, 0);
  halos.push({ at: [-22.9, fy(34) - 0.45, dz(86)], size: 4.5, kind: 0, c: c3(1.0, 0.66, 0.3) });
  await rest();
  // DRIP SHOP: in the window a figure on a stand wears today's piece; a step and a long handle at the door.
  {
    const [mz, mx, y0] = [dz(DRIP.panes[0]![0] + 132), -25.9, fy(DRIP.panes[0]![1] + DRIP.panes[0]![3])];
    const pale = col("#f4f1ea");
    tube(mx, mz, y0, y0 + 0.3, 1.0, 1.0, col("#0e2236"));
    for (const s of [-0.28, 0.28]) tube(mx, mz + s, y0 + 0.3, y0 + 3.0, 0.2, 0.26, col("#27324f"));
    tube(mx, mz, y0 + 2.9, y0 + 5.0, 0.52, 0.74, col("#f0b84a"));
    for (const s of [-1, 1]) bar([mx, y0 + 4.85, mz + s * 0.7], [mx + 0.2, y0 + 3.3, mz + s * 0.95], 0.17, pale, 0.13);
    for (const s of [-1, 1]) bar([mx, y0 + 4.9, mz + s * 0.62], [mx, y0 + 4.3, mz + s * 0.86], 0.24, col("#f0b84a"), 0.2);
    tube(mx, mz, y0 + 5.0, y0 + 5.3, 0.16, 0.16, pale);
    ball(mx, y0 + 5.7, mz, 0.42, pale, {}, 1);
    const [d0, d1] = [dz(DRIP.panes[1]![0]), dz(DRIP.panes[1]![0] + DRIP.panes[1]![2])];
    ledge([-24, 0, d0 + 0.3], [-24, 0, d1 - 0.3], 0.5, 0.8, 0, 1.3, col("#cfe4ea"));
    slab(-25.24, -25.1, 3.2, 6.6, d1 + 0.5, d1 + 0.75, col("#f4f8fa"));
  }
  await rest();
  // Its sign: a drop of water as tall as a man, hung out over the pavement, lit from inside; small ones run down the wall under the arm.
  {
    const [sx, sz] = [-18.6, -30.6];
    const iron = col("#23302f");
    bar([-24, 22.4, sz], [sx + 2.3, 22.4, sz], 0.13, iron);
    bar([-24, 19.4, sz], [-21.2, 22.3, sz], 0.07, iron);
    for (const x of [sx - 1.9, sx + 1.9]) bar([x, 22.4, sz], [x, 20.5, sz], 0.045, iron);
    // (The board and its frame.)
    slab(sx - 2.6, sx + 2.6, 14.3, 20.5, sz - 0.14, sz + 0.14, col("#0e2236"));
    for (const y of [14.2, 20.5]) slab(sx - 2.8, sx + 2.8, y - 0.14, y + 0.14, sz - 0.24, sz + 0.24, col("#d9a441"));
    for (const x of [sx - 2.7, sx + 2.7]) slab(x - 0.14, x + 0.14, 14.2, 20.5, sz - 0.24, sz + 0.24, col("#d9a441"));
    const pts = ([[0, 0], [1.1, 0.25], [1.95, 1.0], [2.3, 2.1], [2.1, 3.2], [1.5, 4.3], [0.85, 5.4], [0.32, 6.3], [0, 6.9]] as const).map(([r, y]) => new THREE.Vector2(r, y));
    const water = c3(0.06, 0.5, 0.86);
    T.add(new THREE.LatheGeometry(pts, 18), water, new THREE.Matrix4().compose(new THREE.Vector3(sx, 16.2, sz), new THREE.Quaternion(), new THREE.Vector3(0.55, 0.55, 0.3)), { glow: c3(0.05, 0.42, 0.8), dayGlow: c3(0.1, 0.62, 1.05) });
    T.add(new THREE.IcosahedronGeometry(1, 1), col("#ffffff"), new THREE.Matrix4().compose(new THREE.Vector3(sx - 0.55, 17.7, sz + 0.72), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), 0.5), new THREE.Vector3(0.16, 0.48, 0.06)), { glow: c3(3, 4, 4.5), dayGlow: c3(1.5, 1.6, 1.65) });
    for (const [z, turn] of [[sz + 0.2, 1], [sz - 0.2, -1]] as const) F.wall([sx - 2.4 * turn, 14.5, z], [sx + 2.4 * turn, 14.5, z], 1.35, L.dripSign, { cell: 9, glow: c3(1.3, 2.6, 3.4) });
    [[19.2, 0.3], [17.4, 0.24], [15.9, 0.18], [14.7, 0.13]].forEach(([y, r]) => T.add(new THREE.IcosahedronGeometry(r!, 1), water, at(-23.82, y!, sz - 1.4).scale(new THREE.Vector3(0.6, 1.5, 1)), { glow: c3(0.3, 1.4, 2.2), dayGlow: c3(0.36, 1.02, 1.3) }));
    {
      halos.push({ at: [sx, 17.4, sz + 1.2], size: 5, kind: 0, c: c3(0.02, 0.1, 0.17) });
      for (const y of [19.2, 17.4, 15.9]) halos.push({ at: [-23.6, y, sz - 1.4], size: 1.4, kind: 2, c: c3(0.4, 1.2, 1.6) });
    }
  }
  await rest();
  // FRESH CUTS: three chairs inside, the door standing open into the street.
  for (const px of [78, 173, 268]) {
    const [z, x] = [bz(px), -27.2];
    tube(x, z, 0.5, 2.2, 0.5, 0.16, col("#c9cdd2"));
    slab(x - 0.9, x + 0.9, 2.2, 2.75, z - 0.95, z + 0.95, col("#b23a48"));
    slab(x - 1.05, x - 0.7, 2.75, 5.6, z - 0.9, z + 0.9, col("#b23a48"));
    slab(x - 1.0, x + 0.6, 3.5, 3.75, z - 1.15, z - 0.95, col("#c9cdd2"));
    slab(x - 1.0, x + 0.6, 3.5, 3.75, z + 0.95, z + 1.15, col("#c9cdd2"));
  }
  {
    const hinge = bz(CUTS_AT.panes[1]![0] + CUTS_AT.panes[1]![2]);
    // (A real door leaf: two stiles, three rails, a tall pane with a bar across it, a brass handle and a kick plate.)
    const [wood, brass, top] = [col("#1f6f74"), col("#f0b84a"), fy(CUTS_AT.panes[1]![1])];
    const part = (x0: number, x1: number, y0: number, y1: number, c: THREE.Color = wood, fat = 0.1) => slab(x0, x1, y0, y1, hinge - 0.12 - fat, hinge - 0.12 + fat, c);
    part(-24, -23.6, 0.6, top);
    part(-20.7, -20.3, 0.6, top);
    for (const [y0, y1] of [[0.6, 2.9], [5.6, 5.9], [top - 0.55, top]] as const) part(-23.6, -20.7, y0, y1);
    part(-23.6, -20.7, 2.9, top - 0.55, col("#bfe0ea"), 0.03);
    part(-23.4, -23.2, 6.4, top - 0.9, col("#f4fbff"), 0.05);
    part(-23.4, -20.9, 0.8, 1.5, brass, 0.13);
    part(-21.15, -20.9, 4.4, 5.5, brass, 0.24);
    ledge([-24, 0, bz(340)], [-24, 0, bz(456)], 0.5, 0.78, 0, 1.2, col("#d9cdb8"));
  }
  await rest();
  // The flats: twelve windows, every one a different life.
  const lives: [0 | 1 | 2, string][][] = [
    [[2, "bike"], [0, "flowers"], [1, "towel"], [2, "plants"]],
    [[1, "cat"], [2, "line"], [0, "warm"], [1, "cooler"]],
    [[0, "set"], [1, "blind"], [2, "ball"], [1, "flowers"]],
  ];
  lives.forEach((row, f) =>
    row.forEach(([k, life], i) => {
      const [z0, z1, y] = [-18 - i * 12, -30 - i * 12, 13 + f * 10];
      const glow = life === "set" ? c3(0.9, 1.4, 2.3) : life === "blind" || k === 1 ? c3(0, 0, 0) : c3(1.9, 1.5, 1.05).multiplyScalar(0.8 + rnd() * 0.4);
      F.wall([-24, y, z0], [-24, y, z1], 10, L.coralBay[k]!, { cell: 3, glow });
      const zw = (u: number) => z0 - 12 * u;
      if (k === 2) {
        // A balcony that is really there: a slab, an iron rail, and what is kept on it.
        const [b0, b1, out] = [zw(0.2), zw(0.8), 3.1];
        slab(-24, -24 + out, y + 0.15, y + 0.5, b1, b0, col("#e9dcc6"));
        const iron = col("#2b2f36");
        const rail = (a: V3, b: V3) => {
          bar([a[0], y + 3.7, a[2]], [b[0], y + 3.7, b[2]], 0.07, iron);
          bar([a[0], y + 0.9, a[2]], [b[0], y + 0.9, b[2]], 0.04, iron);
          const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.9));
          for (let q = 0; q <= n; q++) bar([a[0] + ((b[0] - a[0]) * q) / n, y + 0.5, a[2] + ((b[2] - a[2]) * q) / n], [a[0] + ((b[0] - a[0]) * q) / n, y + 3.7, a[2] + ((b[2] - a[2]) * q) / n], 0.035, iron);
        };
        rail([-24, 0, b0], [-24 + out, 0, b0]);
        rail([-24 + out, 0, b0], [-24 + out, 0, b1]);
        rail([-24 + out, 0, b1], [-24, 0, b1]);
        if (life === "bike") {
          for (const z of [b0 - 1.7, b0 - 4.9]) T.add(new THREE.TorusGeometry(1.05, 0.07, 4, 14).rotateY(Math.PI / 2), col("#20242c"), at(-22.4, y + 1.6, z));
          bar([-22.4, y + 1.6, b0 - 1.7], [-22.4, y + 2.9, b0 - 2.9], 0.06, col("#c8423a"));
          bar([-22.4, y + 2.9, b0 - 2.9], [-22.4, y + 1.6, b0 - 4.9], 0.06, col("#c8423a"));
          bar([-22.4, y + 2.9, b0 - 2.9], [-22.4, y + 2.75, b0 - 4.4], 0.06, col("#c8423a"));
          bar([-22.4, y + 2.75, b0 - 4.4], [-22.4, y + 3.3, b0 - 4.5], 0.05, col("#20242c"));
        } else if (life === "plants") {
          for (const [z, h] of [[b0 - 0.9, 2.2], [b0 - 2.4, 1.4], [b1 + 1, 2.8]] as const) {
            tube(-21.7, z, y + 0.5, y + 1.3, 0.42, 0.55, col("#c06a4a"));
            C.wall([-21.7, y + 1.2, z + 0.8], [-21.7, y + 1.2, z - 0.8], h, K.bush, { cell: 9, sway: [0.02, 0.05], k: 1.1 });
          }
        } else if (life === "ball") {
          ball(-21.9, y + 0.92, b0 - 1.2, 0.42, col("#d9722e"), {}, 1);
          tube(-22.2, b1 + 1.4, y + 0.5, y + 6.2, 0.05, 0.05, col("#3a3f48"));
          T.add(new THREE.ConeGeometry(2.3, 0.9, 8), col("#f0b84a"), at(-22.2, y + 6.4, b1 + 1.4));
        } else {
          // A line of washing from this balcony to the next window along.
          const [p, q]: [V3, V3] = [[-21.05, y + 5.6, b1 + 0.3], [-23.7, y + 5.2, z1 - 5.5]];
          bar(p, q, 0.02, col("#d9cdb8"));
          ["#e8735a", "#f6efe2", "#3f6f9a", "#f0b84a", "#f6efe2"].forEach((tone, n) => {
            const m = mid(p, q, 0.12 + n * 0.19);
            const w2 = n % 2 ? 0.75 : 1.05;
            C.quad([m[0], m[1] - (n % 2 ? 1.5 : 2.3), m[2] + w2], [m[0], m[1] - (n % 2 ? 1.5 : 2.3), m[2] - w2], [m[0], m[1], m[2] - w2], [m[0], m[1], m[2] + w2], K.cloth, { tint: col(tone), cell: 9, sway: [0.1, 0.16], k: 1.2 });
          });
        }
        return;
      }
      // A sill that stands out, and what is on it.
      const [w0, w1, sy] = [zw(0.3), zw(0.7), y + 10 * 0.25];
      ledge([-24, 0, w0 + 0.4], [-24, 0, w1 - 0.4], sy - 0.3, sy, 0, 0.55, col("#f6efe2"));
      ledge([-24, 0, w0 + 0.3], [-24, 0, w1 - 0.3], y + 7.85, y + 8.2, 0, 0.3, col("#f6efe2"));
      if (life === "flowers") {
        slab(-23.9, -23.1, sy, sy + 0.7, w1 - 0.2, w0 + 0.2, col("#7a4a34"));
        C.wall([-23.1, sy + 0.5, w0 + 0.5], [-23.1, sy + 0.5, w1 - 0.5], 1.5, K.bush, { cell: 9, sway: [0.02, 0.04], k: 1.15 });
      } else if (life === "towel") C.quad([-23.4, sy - 2.6, w0 - 0.5], [-23.4, sy - 2.6, w0 - 2.6], [-23.4, sy + 0.05, w0 - 2.6], [-23.4, sy + 0.05, w0 - 0.5], K.cloth, { tint: col("#3fa8b8"), cell: 9, sway: [0.03, 0.07], k: 1.2 });
      else if (life === "cat") {
        // The cat that owns the sill.
        const fur = col("#d9a25a");
        const cz = w0 - 2.1;
        T.add(new THREE.IcosahedronGeometry(1, 1), fur, at(-23.6, sy + 0.42, cz).scale(new THREE.Vector3(0.36, 0.42, 0.72)));
        ball(-23.55, sy + 0.86, cz - 0.62, 0.3, fur, {}, 1);
        for (const s of [-0.14, 0.14]) T.add(new THREE.ConeGeometry(0.1, 0.22, 4), fur, at(-23.55, sy + 1.2, cz - 0.62 + s));
        bar([-23.6, sy + 0.2, cz + 0.6], [-23.45, sy - 0.5, cz + 0.9], 0.07, fur, 0.04);
      } else if (life === "cooler") {
        slab(-24, -22.7, sy - 1.75, sy - 0.35, w0 - 0.8, w0 - 3.1, col("#c9cdd2"));
        slab(-22.7, -22.62, sy - 1.6, sy - 0.5, w0 - 0.95, w0 - 2.95, col("#6a6c72"));
      } else if (life === "blind") F.wall([-23.82, sy + 0.1, w0 + 0.1], [-23.82, sy + 0.1, w1 - 0.1], 5.2, L.white, { cell: 9, tint: col("#d9cdb8") });
    }),
  );
  await rest();
  coralBold({
    night,
    slab: (x0, x1, y0, y1, z0, z1, c, glow) => slab(x0, x1, y0, y1, z0, z1, c, glow ? { glow, dayGlow: c } : {}),
    bar: (a, b, r, c) => bar(a, b, r, c),
    ball: (x, y, z, r, c) => ball(x, y, z, r, c, {}, 1),
    bush: (x, y, z, h) => C.wall([x, y, z + h * 0.45], [x, y, z - h * 0.45], h, K.bush, { cell: 9, sway: [0.02, 0.05], k: 1.15 }),
    cloth: (x, top, z, wide, long, c) => C.quad([x, top - long, z + wide / 2], [x, top - long, z - wide / 2], [x, top, z - wide / 2], [x, top, z + wide / 2], K.cloth, { tint: c, cell: 9, sway: [0.08, 0.14], k: 1.2 }),
  });
  await rest();
  // The gable over the shoe store's roof: the town's name, lettered by hand a long time ago (seen with the phone upright, and coming down the street).
  F.wall([-64, 34, -18], [-52, 34, -18], 9, L.coralPlain, { cell: 6 });
  F.wall([-52, 34, -18], [-24, 34, -18], 9, L.bayWall, { cell: 6 });
  box(-25.1, -23.6, 42.5, 44, -66, -18, STONE);
  for (let z = -20; z > -66; z -= 6) slab(-24, -23.3, 41.3, 42.5, z - 0.35, z + 0.35, col("#d9cdb8"));
  slab(-24.5, -23.8, 12.7, 13.3, -66, -18, STONE);
  tube(-23.62, -65.4, 0.5, 42.5, 0.2, 0.2, col("#7d6a5c"));
  block({ x0: -64, x1: -24, y0: 0, y1: 43, z0: -66, z1: -18 }, false);
  awning([-24, 13.9, -42], [-24, 13.9, -66], [3, 0, 0], 1.2, L.awnRed); // (Above the sign board, or from the side it hid the name.)
  for (const z of [-43.4, -54.5, -65.6]) bar([-24, 14.6, z], [-19.1, 11.7, z], 0.06, col("#2b2f36"));
  await rest();
  // On its roof: somebody's garden with a sunshade, a dish, and a kite that got caught on the aerial.
  for (const z of [-22, -27, -32]) {
    slab(-27.5, -25.6, 44, 45.3, z - 2, z + 2, col("#8a5a44"));
    C.wall([-26.5, 45.1, z + 2.2], [-26.5, 45.1, z - 2.2], 2.6, K.bush, { cell: 9, sway: [0.03, 0.06], k: 1.15 });
  }
  tube(-29, -37.5, 44, 51, 0.07, 0.07, col("#3a3f48"));
  T.add(new THREE.ConeGeometry(4, 1.5, 8), col("#e8735a"), at(-29, 51.3, -37.5));
  T.add(new THREE.SphereGeometry(1.7, 10, 4, 0, TAU, 0, 1.0), col("#d9dde0"), new THREE.Matrix4().compose(new THREE.Vector3(-27, 46.2, -50), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -1.9), new THREE.Vector3(1, 1, 1)));
  tube(-27, -50, 44, 46, 0.08, 0.08, col("#3a3f48"));
  bar([-26.5, 44, -60], [-26.5, 55, -60], 0.07, col("#3a3f48"));
  for (const y of [52, 53.4]) bar([-26.5, y, -61.6], [-26.5, y, -58.4], 0.035, col("#3a3f48"));
  C.quad([-26.3, 52.2, -60], [-26.3, 54.4, -57.6], [-26.3, 57.4, -59.4], [-26.3, 55.2, -61.8], K.cloth, { tint: col("#f0b84a"), cell: 9, sway: [0.1, 0.3], k: 1.25 });
  C.quad([-26.3, 49, -59.4], [-26.3, 49, -59.9], [-26.3, 52.4, -60.3], [-26.3, 52.4, -59.8], K.cloth, { tint: col("#c8423a"), cell: 9, sway: [0.5, 0.1], k: 1.25 });
  await rest();
  // The barber's pole, turning.
  tube(-23.3, -42, 4.6, 7.6, 0.34, 0.34, col("#f6efe2"), { glow: c3(1.5, 1.45, 1.35), dayGlow: col("#f6efe2") });
  for (let k = 0; k < 5; k++) tube(-23.3, -42, 4.8 + k * 0.56, 5.08 + k * 0.56, 0.36, 0.36, col(k % 2 ? "#27324f" : "#c8423a"));
  ball(-23.3, 7.8, -42, 0.42, col("#c9cdd2"), {}, 0);
  ball(-23.3, 4.4, -42, 0.42, col("#c9cdd2"), {}, 0);
  await rest();
  // A bench outside it, a balcony slab or two above.
  const seat = (x0: number, x1: number, z0: number, z1: number, backX: number) => {
    const woods = [col("#b07c52"), col("#9a6a48"), col("#a87450"), col("#8d5f40")];
    const iron = col("#2b2f36");
    // (Slats with their edges rounded off, no two the same brown.)
    const w = (x1 - x0) / 4;
    for (let i = 0; i < 4; i++) box(x0 + i * w + 0.03, x0 + (i + 1) * w - 0.03, 1.55, 1.72, z0, z1, woods[(i + Math.abs(Math.round(z0))) % 4]!);
    const lean = backX < (x0 + x1) / 2 ? -1 : 1;
    for (let i = 0; i < 3; i++) box(backX + lean * i * 0.07 - 0.08, backX + lean * i * 0.07 + 0.08, 2.05 + i * 0.47, 2.42 + i * 0.47, z0, z1, woods[(i + 2) % 4]!);
    for (const z of [z0 + 0.45, z1 - 0.45]) {
      for (const [lx, to] of [[x0 + 0.2, x0 + 0.05], [x1 - 0.2, x1 - 0.05]] as const) mbar([to, 0.5, z], [lx, 1.55, z], 0.09, iron, 0.07);
      mbar([x0 + 0.1, 1.45, z], [x1 - 0.1, 1.45, z], 0.07, iron);
      mbar([backX - lean * 0.06, 1.5, z], [backX + lean * 0.22, 3.4, z], 0.07, iron);
      const front = lean < 0 ? x1 - 0.15 : x0 + 0.15;
      mbar([front, 1.7, z], [front, 2.35, z], 0.06, iron);
      bar([front, 2.35, z], [backX, 2.45, z], 0.075, col("#9a6a48"));
    }
  };
  seat(-23.3, -21.7, -53, -47, -23.3);
  // (Past YOUR PLACE's door, not before it: the skateboard pulled up at it, coming from the road.)
  seat(-14.4, -12.8, -32.5, -26.5, -12.8);
  // The green cabinet: a plinth, a body with its corners eased, a door let into it with a handle and slots, a capped lid.
  {
    const [green, deep] = [col("#2f5a4a"), col("#23302f")];
    box(-13.65, -12.35, 0.5, 0.72, -12.45, -11.15, col("#8d8a84"));
    S.add(rounded(1.2, 2.55, 1.2, 0.16), "metal", green, at(-13, 2.0, -11.8));
    S.add(rounded(0.08, 2.1, 0.92, 0.03), "metal", col("#386b59"), at(-12.39, 1.98, -11.8));
    for (let i = 0; i < 4; i++) box(-12.37, -12.33, 2.55 + i * 0.13, 2.61 + i * 0.13, -12.12, -11.48, deep);
    box(-12.37, -12.28, 1.7, 2.05, -11.52, -11.44, col("#c9cdd2"));
    S.add(rounded(1.42, 0.22, 1.42, 0.1), "metal", deep, at(-13, 3.38, -11.8));
  }
  await rest();
  // A hydrant, and the busker's crate at the corner.
  tube(-12.9, 14, 0.5, 2.4, 0.36, 0.3, col("#e8735a"));
  ball(-12.9, 2.5, 14, 0.36, col("#e8735a"), {}, 0);
  box(-13.5, -12.3, 1.5, 1.9, 13.8, 14.2, col("#c8423a"));
  box(-15.7, -14.3, 0.5, 1.6, -61.4, -60, col("#b98a55"));
  await rest();
  // The corner's names on a pole.
  tube(-13.2, -65, 0.5, 11, 0.12, 0.12, col("#8a9096"));
  F.wall([-15, 9.6, -64.9], [-11.4, 9.6, -64.9], 0.84, L.street[0]!, { cell: 9 });
  F.wall([-13.3, 8.6, -63.2], [-13.3, 8.6, -66.8], 0.84, L.street[1]!, { cell: 9 });

  await rest();
  // Across Gull Lane: the cream block, PACK DAY under it. Its tall sign hangs off the corner over the pavement, bulbs all round, facing up the street.
  pushed([-24, 0.5, -100], [-24, 0.5, -135], 11.5, L.cafe, [{ u0: 22 / 420, u1: 72 / 420, v0: 1 - 160 / 180, v1: 1 - 64 / 180, deep: 1.2, glow: c3(2.6, 2.2, 1.5) }, { u0: 96 / 420, u1: 406 / 420, v0: 1 - 162 / 180, v1: 1 - 62 / 180, deep: 1.6, glow: c3(2.4, 2.0, 1.4) }], { cell: 5, glow: c3(1.9, 1.6, 1.2), cheek: col("#f0b84a") });
  ledge([-24, 0, -100.6], [-24, 0, -105], 0.5, 0.8, 0, 1.3, col("#d9cdb8"));
  {
    const [x0, x1, y0, y1, z] = [-23.2, -15.6, 12.6, 31.2, -100.4];
    const iron = col("#23302f");
    slab(x0 - 0.15, x1 + 0.15, y0 - 0.15, y1 + 0.15, z - 0.5, z - 0.05, col("#1b2140"));
    F.wall([x0, y0, z], [x1, y0, z], y1 - y0, L.packTall, { cell: 9, k: 1.7, flat: c3(1.2, 1.05, 0.85), glow: c3(1.3, 1.15, 0.85) });
    for (const y of [y0 + 2, y1 - 2]) bar([-24.4, y, z - 0.3], [x0, y, z - 0.3], 0.12, iron);
    halos.push({ at: [(x0 + x1) / 2, 22, z + 0.6], size: 17, kind: 0, c: c3(0.45, 0.33, 0.16) });
  }
  F.wall([-24, 0.5, -135], [-24, 0.5, -190], 11.5, L.white, { cell: 6, tint: CREAM });
  flats([-24, 12, -100], [-24, 12, -190], 12, 2, 10, 8, L.creamBay, 0.7, 5);
  F.wall([-64, 0.5, -100], [-24, 0.5, -100], 11.5, L.white, { cell: 5, tint: CREAM });
  flats([-64, 12, -100], [-24, 12, -100], 12, 2, 10, 3, L.creamBay, 0.7, 5);
  // Its windows stand out of the wall: a sill and a head of stone round each, a box of flowers under some, a band between the floors.
  for (const [a, b, n] of [[[-24, 0, -100], [-24, 0, -190], 8], [[-64, 0, -100], [-24, 0, -100], 3]] as [V3, V3, number][]) {
    for (let f = 0; f < 2; f++)
      for (let i = 0; i < n; i++) {
        const [p, r] = [mid(a, b, (i + 0.29) / n), mid(a, b, (i + 0.71) / n)];
        const y = 12 + f * 10;
        ledge(p, r, y + 1.95, y + 2.3, 0, 0.55, STONE);
        ledge(p, r, y + 7.9, y + 8.35, 0, 0.35, STONE);
        if ((i + f * 2) % 3 === 0) {
          const [u, v] = [mid(a, b, (i + 0.33) / n), mid(a, b, (i + 0.67) / n)];
          ledge(u, v, y + 1.1, y + 1.95, 0.05, 0.75, col("#c06a4a"));
          const out = new THREE.Vector3(b[0] - a[0], 0, b[2] - a[2]).normalize().cross(up).multiplyScalar(0.8);
          C.wall([u[0] + out.x, y + 1.8, u[2] + out.z], [v[0] + out.x, y + 1.8, v[2] + out.z], 1.15, K.bush, { cell: 9, sway: [0.02, 0.03], k: 1.15 });
        }
      }
    for (let f = 0; f < 2; f++)
      for (let i = 0; i < n; i++) {
        const [p, r] = [mid(a, b, (i + 0.24) / n), mid(a, b, (i + 0.76) / n)];
        const y = 12 + f * 10;
        const out = new THREE.Vector3(b[0] - a[0], 0, b[2] - a[2]).normalize().cross(up);
        if ((i + f) % 2 === 0) awning([p[0], y + 9.3, p[2]], [r[0], y + 9.3, r[2]], [out.x * 1.9, 0, out.z * 1.9], 1.2, i % 4 < 2 ? L.awnTeal : L.awnCoral);
        else if (f === 1) {
          ledge(p, r, y + 1.2, y + 1.55, 0, 1.6, col("#e9dcc6"));
          ledge(p, r, y + 3.9, y + 4.1, 1.45, 1.6, col("#2b2f36"));
          for (let q = 0; q <= 6; q++) {
            const at6 = mid(p, r, q / 6);
            bar([at6[0] + out.x * 1.52, y + 1.55, at6[2] + out.z * 1.52], [at6[0] + out.x * 1.52, y + 3.9, at6[2] + out.z * 1.52], 0.05, col("#2b2f36"));
          }
        }
      }
    ledge(a, b, 11.55, 12.05, 0, 0.6, STONE);
    ledge(a, b, 21.8, 22.15, 0, 0.3, STONE);
  }
  [4, 2, 5].forEach((k, i) => F.wall([-52 + i * 4, 3.4, -99.9], [-49.6 + i * 4, 3.4, -99.9], 3.4, L.posters[k]!, { cell: 5 }));
  box(-25.1, -23.6, 31.6, 33, -190, -100, STONE);
  box(-64, -23.6, 31.6, 33, -100.9, -99.6, STONE);
  block({ x0: -64, x1: -24, y0: 0, y1: 32, z0: -190, z1: -100 }, false);
  awning([-24, 12.4, -100], [-24, 12.4, -135], [6, 0, 0], 2.1, L.awnTeal);
  creamFront({ group, night, slab, ledge, cloth: (a, b, c, d, tint) => C.quad(a, b, c, d, K.cloth, { tint, cell: 9, sway: [0.35, 0.08], k: 1.2 }) });
  awning([-24, 11.9, -137], [-24, 11.9, -154], [2.6, 0, 0], 1.0, L.awnCoral);

  await rest();
  if (WALLS) {
    // Where one house ends and the next begins: a rain pipe in its collars. A stone band over the shops, coolers on
    // brackets, a lamp by each door.
    for (const z of [-42.2, -65.8, -99.6, -135.4]) {
      tube(-23.55, z, 0.5, 31, 0.24, 0.24, col("#6f7a80"));
      for (const y of [3.2, 12.4, 21.6]) slab(-24, -23.25, y, y + 0.3, z - 0.34, z + 0.34, col("#2b2f36"));
    }
    ledge([-24, 0, -18.4], [-24, 0, -65.6], 12.5, 12.95, 0, 0.5, STONE);
    for (const [z, y] of [[-25, 14.2], [-49, 23.6], [-106, 14.4], [-128, 24.4]] as const) {
      slab(-24, -22.9, y, y + 1.2, z - 2, z, col("#c9cdd2"));
      slab(-22.9, -22.82, y + 0.18, y + 1.02, z - 1.8, z - 0.2, col("#565a62"));
      for (const dz2 of [-1.8, -0.3]) slab(-24, -23, y - 0.14, y, z + dz2, z + dz2 + 0.14, col("#2b2f36"));
    }
    for (const z of [-19.6, -43.4, -101.4]) {
      slab(-24, -23.3, 9.4, 9.55, z - 0.1, z + 0.1, col("#23302f"));
      slab(-23.5, -23.05, 8.7, 9.4, z - 0.25, z + 0.25, col("#f6e2b0"), { glow: c3(6, 4.2, 2) });
    }
  }
  // ── the right side ──────────────────────────────────────────────────────
  // HOT HAND, the stand: tiles to the counter, four posts, a sign all round, a striped roof edge.
  const [sx0, sx1, sz0, sz1] = [15, 25, -4, 6];
  const glossy = shines() ? new Shine(H) : undefined;
  const louSmoke = louCounter({ T, S: glossy, group, night, sx0, sx1, sz0, sz1 });
  if (glossy) group.add(glossy.mesh(keep));
  mbox(sx0 - 0.5, sx1 + 0.3, 4, 4.3, sz0 - 0.3, sz1 + 0.5, c3(0.9, 0.88, 0.86), "wood");
  box(sx1 - 0.4, sx1, 4.3, 8.5, sz0, sz1, col("#b9a27c"));
  box(sx0, sx1, 4.3, 8.5, sz0, sz0 + 0.4, col("#b9a27c"));
  louStand({ slab, group, night, sx0, sx1, sz0, sz1 });
  for (const [x, z] of [[sx0 + 0.2, sz0 + 0.2], [sx0 - 0.15, sz1 + 0.15], [sx1 - 0.2, sz1 - 0.2]] as const) mtube(x, z, 4.3, 8.5, 0.16, 0.16, col("#2b2f36"));
  ROOF.wall([sx0 - 0.2, 8.5, sz0 - 0.2], [sx0 - 0.2, 8.5, sz1 + 0.2], 2.3, L.standSign, { cell: 4, glow: c3(1.5, 1.3, 1.0) });
  ROOF.wall([sx0 - 0.2, 8.5, sz1 + 0.2], [sx1 + 0.2, 8.5, sz1 + 0.2], 2.3, L.standSign, { cell: 4, glow: c3(1.5, 1.3, 1.0) });
  ROOF.wall([sx1 + 0.2, 8.5, sz1 + 0.2], [sx1 + 0.2, 8.5, sz0 - 0.2], 2.3, L.standSign, { cell: 4, glow: c3(1.5, 1.3, 1.0) });
  ROOF.wall([sx1 + 0.2, 8.5, sz0 - 0.2], [sx0 - 0.2, 8.5, sz0 - 0.2], 2.3, L.standSign, { cell: 4, glow: c3(1.5, 1.3, 1.0) });
  // (The signs' own backs, seen from the counter: a dark lining, so no name reads backwards inside.)
  for (const [x0, x1, z0, z1] of [[sx0 - 0.17, sx0 - 0.1, sz0 - 0.15, sz1 + 0.15], [sx1 + 0.1, sx1 + 0.17, sz0 - 0.15, sz1 + 0.15], [sx0 - 0.15, sx1 + 0.15, sz1 + 0.1, sz1 + 0.17], [sx0 - 0.15, sx1 + 0.15, sz0 - 0.17, sz0 - 0.1]] as const)
    slab(x0, x1, 8.52, 10.8, z0, z1, col("#2a2f3a"));
  box(sx0 - 0.5, sx1 + 0.5, 10.8, 11.1, sz0 - 0.5, sz1 + 0.5, col("#1f8f95"));
  awning([sx0 - 0.2, 8.5, sz0 - 0.2], [sx0 - 0.2, 8.5, sz1 + 0.2], [-2, 0, 0], 0.3, L.awnRed, 0.6);
  awning([sx0 - 0.2, 8.5, sz1 + 0.2], [sx1 + 0.2, 8.5, sz1 + 0.2], [0, 0, 2], 0.3, L.awnRed, 0.6);
  block({ x0: sx0, x1: sx1, y0: 0, y1: 11, z0: sz0, z1: sz1 });
  casters.push({ box: { x0: sx0 - 2, x1: sx0, z0: sz0, z1: sz1 }, y0: 8, h: 8.5 }, { box: { x0: sx0, x1: sx1, z0: sz1, z1: sz1 + 2 }, y0: 8, h: 8.5 });
  await rest();
  // Inside: the grill, a row of bottles, a lamp; a pipe through the roof with the smoke coming out.
  box(21, 24, 4.3, 5.1, -3, 0, col("#23262c"));
  for (let i = 0; i < 7; i++) tube(16.2 + i * 0.5, 5.5, 4.3, 5.2, 0.14, 0.1, col(["#e8735a", "#f0b84a", "#58a85a", "#c8423a"][i % 4]!));
  ball(20, 8, 1, 0.45, paleBulb, { glow: c3(9, 6, 2.6), dayGlow: paleBulb }, 1);
  mtube(23.5, -2.5, 11, 13.4, 0.35, 0.35, col("#6a6c72"));
  T.add(new THREE.ConeGeometry(0.7, 0.5, 8), col("#55585e"), at(23.5, 13.9, -2.5));
  halos.push({ at: [20, 8, 1], size: 4, kind: 0, c: c3(0.6, 0.36, 0.14) });
  await rest();
  // What it puts out on the pavement: the board with today's food, a high table, crates, a mast with the flag.
  // (It stands on the road itself, not on a kerb's height: it hung in the air. A leg behind holds it up.)
  F.quad([8, 0.02, 9.8], [10.3, 0.02, 9.8], [10.3, 3.22, 9.0], [8, 3.22, 9.0], L.standMenu, { cell: 5, glow: c3(1.2, 1.2, 1.2) });
  for (const x of [8.1, 10.05]) box(x, x + 0.15, 0, 2.6, 8.35, 8.5, col("#8a6a44"));
  await rest();
  // Tonight's game, on a board at the kerb across the street (clear of THE SHOE WALL's door: one walks straight at it); somebody at a window over the barber's; a ball somebody let roll.
  F.quad([-17.4, 0.5, 7.0], [-14.4, 0.5, 7.0], [-14.4, 4.7, 6.1], [-17.4, 4.7, 6.1], L.tonight, { cell: 5, glow: c3(1.5, 1.4, 1.2) });
  box(-17.3, -14.5, 0.5, 4.5, 5.9, 6.1, col("#3a3f48"));
  ball(1.4, 0.42, 9.5, 0.42, col("#d9722e"), {}, 1);
  casters.push({ crown: [1.4, 9.5], h: 0.7, r: 0.5 });
  tube(17.6, 12.6, 0.5, 4.0, 0.14, 0.14, col("#3a3f48"));
  tube(17.6, 12.6, 4.0, 4.16, 1.35, 1.35, col("#f3e6cc"));
  tube(17.6, 12.6, 0.5, 0.62, 0.8, 0.8, col("#3a3f48"));
  box(25.3, 27, 0.5, 1.9, 2.4, 4, col("#b98a55"));
  box(25.5, 26.9, 1.9, 3.2, 2.6, 3.9, col("#9a6a48"));
  box(25.4, 27.2, 0.5, 2.3, 4.4, 6.2, col("#2c9aa0"));
  // Crates stacked in the corner by the fence, so nobody gets wedged in there.
  box(23.2, 25.9, 0.5, 2.6, 6.2, 9.4, col("#b98a55"));
  box(23.6, 25.7, 2.6, 4.2, 6.4, 8.6, col("#9a6a48"));
  box(20.8, 23.2, 0.5, 2.2, 6.2, 8.2, col("#9a6a48"));

  await rest();
  // The court behind its fence: posts, wire, two baskets, the lamps that make it an island at night.
  const [cx0, cx1, cz0, cz1] = [26, 80, -66, -10];
  const steel = col("#8a9096");
  const wire = c3(0.75, 0.78, 0.82);
  const fence = (a: V3, b: V3, tall = 12) => {
    const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const n = Math.max(1, Math.round(len / 6));
    for (let i = 0; i < n; i++) for (let j = 0; j < tall / 6; j++) X.wall(mid([a[0], a[1] + j * 6, a[2]], [b[0], b[1] + j * 6, b[2]], i / n), mid([a[0], a[1] + j * 6, a[2]], [b[0], b[1] + j * 6, b[2]], (i + 1) / n), 6, K.link, { cell: 9, tint: wire });
    for (let i = 0; i <= n; i += 2) {
      const p = mid(a, b, i / n);
      tube(p[0], p[2], 0.3, tall + 0.7, 0.13, 0.13, steel);
    }
    bar([a[0], tall + 0.5, a[2]], [b[0], tall + 0.5, b[2]], 0.09, steel);
    bar([a[0], 0.7, a[2]], [b[0], 0.7, b[2]], 0.07, steel);
    casters.push({ line: [a[0], a[2], b[0], b[2]], h: tall + 0.5, a: 0.3 });
  };
  await rest();
  // (Low along the street, so the street sees the game.)
  fence([cx0, 0.5, cz0], [cx0, 0.5, -34], 6);
  fence([cx0, 0.5, -28], [cx0, 0.5, cz1], 6);
  fence([cx0, 0.5, cz1], [cx1, 0.5, cz1]);
  fence([cx1, 0.5, cz0], [cx0, 0.5, cz0]);
  // (Where the street stops, one sees why: ends.ts.)
  closedEnds({ slab, bar, col, fence, group, keep, night });
  // (Seen from beside Lou's the hoarding was one empty blue board: bills pasted along it.)
  if (WALLS) for (const [i, z] of [-9, -4.6, -0.2, 4.2, 8.6].entries()) F.wall([31.55, 1.8 + (i % 2) * 0.5, z], [31.55, 1.8 + (i % 2) * 0.5, z + 3.8], 5.2, L.posters[(i * 5 + 1) % 6]!, { cell: 5, tint: c3(1.5, 1.45, 1.35) });
  F.wall([cx0 - 0.1, 3.2, -62], [cx0 - 0.1, 3.2, -46], 2.6, L.banner, { cell: 5, sway: [0.03, 0.03] });
  const hoop = (mx: number, z: number, face: number) => {
    mtube(mx, z - face * HOOP.pole, 0, 11.6, HOOP.r, 0.24, steel);
    mbar([mx, 11.4, z - face * HOOP.pole], [mx, 11.4, z - face * 0.2], 0.16, steel);
    const [l, r]: [V3, V3] = face > 0 ? [[mx - 3, 9.6, z], [mx + 3, 9.6, z]] : [[mx + 3, 9.6, z], [mx - 3, 9.6, z]];
    F.wall(l, r, 3.5, L.board, { cell: 9 });
    T.add(new THREE.TorusGeometry(0.76, 0.06, 5, 14).rotateX(Math.PI / 2), col("#e8532a"), at(mx, 10, z + face * 0.95));
    C.wall([mx - 0.76, 8.5, z + face * 0.95], [mx + 0.76, 8.5, z + face * 0.95], 1.5, K.net, { cell: 9 });
    C.wall([mx, 8.5, z + face * 0.19], [mx, 8.5, z + face * 1.71], 1.5, K.net, { cell: 9 });
    casters.push({ pole: [mx, z - face * HOOP.pole], h: 11.6, r: 0.35 });
  };
  hoop(53, cz0 + 5, 1);
  hoop(53, cz1 - 5, -1);
  await rest();
  // The street's own hoop, on the wide pavement by the court. (No ball in the air over it: standing still, it only hung there.)
  hoop(HOOP.x, HOOP.z, 1);
  for (const [x, z] of [[cx0, cz1], [cx0, cz0]] as const) {
    tube(x, z, 0.5, 26, 0.3, 0.2, steel);
    box(x - 0.2, x + 2.4, 25, 26.2, z - 1.3, z + 1.3, col("#3a3f48"));
    box(x + 0.2, x + 2.2, 24.8, 25, z - 1.1, z + 1.1, paleBulb, { glow: c3(9, 10, 12), dayGlow: c3(0.8, 0.82, 0.86) });
    casters.push({ pole: [x, z], h: 26, r: 0.4 });
    {
      halos.push({ at: [x + 1.2, 24.8, z], size: 9, kind: 0, c: c3(0.6, 0.7, 0.9) });
      beams.push({ from: [x + 1.2, 24.6, z], to: [x + 16, 0.3, z + (z > -30 ? -12 : 12)], r0: 1, r1: 17, c: c3(0.45, 0.52, 0.66) });
    }
  }
  seat(27.4, 29, -44, -36, 27.4);
  await rest();
  // The wall behind the court, painted, with a tank on its roof.
  F.wall([84, 0, -80], [84, 0, -66], 38, L.brickPlain, { cell: 6 });
  F.wall([84, 0, -66], [84, 0, -6], 30, L.mural, { cell: 6 });
  F.wall([84, 30, -66], [84, 30, -6], 8, L.brickPlain, { cell: 6 });
  F.wall([84, 0, -6], [84, 0, 0], 38, sub(L.brickPlain, 0, 0.5), { cell: 6 });
  box(83.4, 85, 37.4, 38.8, -80, 0, STONE);
  block({ x0: 84, x1: 130, y0: 0, y1: 38, z0: -80, z1: 0 });
  tube(100, -30, 41, 49, 4, 4, col("#8a5a44"));
  T.add(new THREE.ConeGeometry(4.4, 2.6, 10), col("#6d4a35"), at(100, 50.3, -30));
  for (const [dx, dz] of [[-2.8, -2.8], [2.8, -2.8], [-2.8, 2.8], [2.8, 2.8]] as const) tube(100 + dx, -30 + dz, 38, 41, 0.2, 0.2, col("#3a3f48"));
  await rest();
  // Past Gull Lane on the right the town stops: sand, the boardwalk, and the whole bay to look at.

  await rest();
  // ── the street's own things ─────────────────────────────────────────────
  // (Its arm toward the houses: over the road its head hung before DRIP SHOP's blue drop, from the start and from the crossing.)
  post(-13.2, 4, -1);
  // One on Gull Lane, by the tram's rails: after dark the lane is somewhere, not a black gap.
  post(-46, -73, 1, true);
  post(13.2, -46, -1);
  post(-13.2, -130, 1);
  post(13.2, -165, -1);
  // (On its post: that had been moved, and the bush hung in the air.)
  C.wall([-14.3, 9.2, 4.1], [-12.1, 9.2, 4.1], 1.8, K.bush, { cell: 9, sway: [0.03, 0.03] });
  // (Short and upright beside tall and leaning: no two alike.)
  palm(14.6, -22, 22, [2.2, -1]);
  await rest();
  palm(14.6, -58, 34, [-2.6, 2.8], true, true);
  await rest();
  palm(-14.6, -49, 29, [3.2, 1.2], true, true);
  await rest();
  palm(14.6, -120, 25, [0.5, 1]);
  await rest();
  palm(-14.6, -150, 34, [-3, -2.5]);
  await rest();
  palm(14.6, -182, 25, [2.6, 0]);
  await rest();
  for (const x of [40, 62, 96, 124]) (palm(x, -70, 24 + ((x * 7) % 9), [((x * 3) % 5) - 2, 1], false), await rest());
  for (let x = -150; x <= -20; x += 34) (palm(x, -197 - ((x * 5) % 7), 24 + ((x * 11) % 8), [((x * 3) % 5) - 2, -1], false), await rest());
  // Behind the hoarding beside Lou's, where everybody begins: three houses with their lit windows and two palms (there was only sky over a fence). Far
  // enough apart that the hills still show between.
  for (const [z0, z1, floors, front] of [[-7, 4.6, 2, L.creamBay[0]!], [6.4, 18, 3, L.coralBay[0]!], [22.5, 34.1, 2, L.brickBay[1]!]] as const) {
    const top = 6 + floors * 10.5;
    F.wall([38, 0, z0], [38, 0, z1], 6, L.brickPlain, { cell: 6 });
    for (let i = 0; i < floors; i++) F.wall([38, 6 + i * 10.5, z0], [38, 6 + i * 10.5, z1], 10.5, front, { cell: 5, glow: c3(1.7, 1.4, 1.05) });
    box(37.6, 44, top, top + 0.8, z0 - 0.3, z1 + 0.3, col("#e6dccb"));
    box(38.05, 43.6, 0, top, z0 + 0.05, z1 - 0.05, col("#a9745c"));
    await rest();
  }
  palm(34.5, 5.6, 27, [-1.4, 0.8], false);
  palm(34.5, 20.4, 21, [-1, -1.2], false);
  await rest();
  slung([-24, 16.5, 12], [15, 11.2, 5], 2.9, 12);
  slung([-24, 18, -30], [26, 16, -34], 3.8, 16);
  slung([-24, 21, -46], [26, 20, -48], 2.6, 15, true);
  slung([-24, 15, -112], [28, 15.5, -108], 3, 14);
  await rest();
  // The tram on Gull Lane, number 7 of the Ring Line: a rounded nose with one big lamp, doors, people inside, a bow up to the wire.
  // A piece of its own, so it can come, stand at the stop and go (`tramAt`).
  const tx = -5;
  const [street, streetF] = [T, F];
  T = new Twin(H);
  F = new Faces(H);
  {
    const [nx, cz, R] = [tx - 4, -83, 4];
    const dark = col("#23262c");
    F.wall([tx - 34, 1.2, -79], [nx, 1.2, -79], 9, L.tram, { cell: 6, glow: c3(2.4, 2.0, 1.4) });
    // The nose: its picture laid round half a circle.
    const N = 8;
    for (let i = 0; i < N; i++) {
      const [a0, a1] = [(Math.PI * i) / N, (Math.PI * (i + 1)) / N];
      const p = (a: number, y: number): V3 => [nx + R * Math.sin(a), y, cz + R * Math.cos(a)];
      F.quad(p(a0, 1.2), p(a1, 1.2), p(a1, 10.2), p(a0, 10.2), sub(L.tramFront, i / N, (i + 1) / N), { cell: 6, glow: c3(3.0, 2.7, 2.0) });
    }
    const half = (y0: number, y1: number, r: number, c: THREE.Color) => T.add(new THREE.CylinderGeometry(r, r, y1 - y0, 10, 1, false, 0, Math.PI), c, at(nx, (y0 + y1) / 2, cz));
    // Roof: a cream lid, a raised middle with the coolers on it; the dark skirt and the wheels under.
    slab(tx - 34, nx, 10.2, 10.75, -87, -79, col("#d9cdb8"));
    half(10.2, 10.75, R + 0.05, col("#d9cdb8"));
    slab(tx - 32, nx - 1, 10.75, 11.35, -85.6, -80.4, col("#b9b2a2"));
    for (const x of [tx - 28, tx - 10]) slab(x - 2.4, x + 2.4, 11.35, 12.1, -85, -81, col("#8a9096"));
    slab(tx - 33.5, nx, 0.45, 1.25, -86.7, -79.3, dark);
    half(0.45, 1.25, R - 0.3, dark);
    for (const x of [tx - 27, tx - 9]) for (const dx of [-1.6, 1.6]) T.add(new THREE.CylinderGeometry(1.05, 1.05, 0.5, 10).rotateX(Math.PI / 2), col("#3a3f48"), at(x + dx, 1.25, -79.25));
    // A bumper, the lamp in the middle of the nose, the bell under the roof's edge.
    T.add(new THREE.TorusGeometry(R + 0.12, 0.16, 4, 10, Math.PI).rotateX(Math.PI / 2).rotateY(-Math.PI / 2), col("#c9cdd2"), at(nx, 1.9, cz));
    ball(nx + R + 0.02, 3.5, cz, 0.62, paleBulb, { glow: c3(10, 9, 6.5), dayGlow: c3(1.5, 1.45, 1.3) }, 1);
    T.add(new THREE.TorusGeometry(0.68, 0.1, 4, 10).rotateY(Math.PI / 2), col("#c9cdd2"), at(nx + R + 0.05, 3.5, cz));
    ball(nx + 1.2, 11.0, cz, 0.34, col("#f0b84a"), {}, 0);
    // The bow to the wire.
    const iron = col("#2b2f36");
    for (const s of [-1, 1]) {
      bar([tx - 19, 12.1 - 0.75, cz + s * 0.9], [tx - 16, 14.4, cz + s * 0.9], 0.07, iron);
      bar([tx - 16, 14.4, cz + s * 0.9], [tx - 18.6, 16.95, cz + s * 0.6], 0.07, iron);
    }
    bar([tx - 18.6, 16.95, cz - 1.6], [tx - 18.6, 16.95, cz + 1.6], 0.09, iron);
    bar([tx - 16, 14.4, cz - 0.9], [tx - 16, 14.4, cz + 0.9], 0.05, iron);
  }
  const [tramT, tramF] = [T, F];
  T = street;
  F = streetF;
  await rest();
  // The rails themselves, steel standing a finger out of the setts (paint alone is too thin to see from the corner).
  for (const z of [-85.35, -80.65]) {
    slab(-64, 64, 0.0, 0.07, z - 0.13, z + 0.13, col("#dfe3e6"), { glow: c3(0.5, 0.48, 0.42) });
    slab(-64, 64, 0.0, 0.03, z - 0.5, z + 0.5, col("#2a2b2e"));
  }
  await rest();
  // ── three things that move, each a small piece of its own ──
  const own = (build: () => void): Twin => {
    const street = T;
    T = new Twin(H);
    build();
    const mine = T;
    T = street;
    return mine;
  };
  await rest();
  // The neon round the barber's window: it buzzes, and every few seconds it drops out for a blink (grey glass stays when it does).
  const NEON = { z0: -43.1, z1: -58.2, y0: 1.25, y1: 9.25, x: -23.78 };
  const tubes = (r: number, c: THREE.Color, more: Parameters<Twin["add"]>[3] = {}) => {
    const { z0, z1, y0, y1, x } = NEON;
    slab(x - r, x + r, y0 - r, y0 + r, z1, z0, c, more);
    slab(x - r, x + r, y1 - r, y1 + r, z1, z0, c, more);
    slab(x - r, x + r, y0, y1, z0 - r, z0 + r, c, more);
    slab(x - r, x + r, y0, y1, z1 - r, z1 + r, c, more);
  };
  tubes(0.06, col("#b9a6ac"));
  const neonT = own(() => tubes(0.085, c3(1.0, 0.4, 0.5), { glow: c3(3.8, 0.9, 1.5), dayGlow: c3(1.45, 0.55, 0.7) }));
  halos.push({ at: [-23.2, 5.2, -50.6], size: 10, kind: 0, c: c3(0.17, 0.04, 0.07) });
  await rest();
  // DRIP SHOP's door: a glass leaf on the wall line that swings out over the step now and then, as if somebody had just gone in.
  const HINGE: V3 = [-23.92, 0, -18 - (DRIP.panes[1]![0] + DRIP.panes[1]![2]) / 20];
  const doorT = own(() => {
    const [x, z1, z0] = [HINGE[0], HINGE[2], -18 - DRIP.panes[1]![0] / 20];
    const [y0, y1] = [0.82, 0.5 + 12.5 * (1 - DRIP.panes[1]![1] / 260)];
    const blue = col("#39c6ea");
    slab(x - 0.09, x + 0.09, y0, y0 + 0.3, z1, z0, blue);
    slab(x - 0.09, x + 0.09, y1 - 0.3, y1, z1, z0, blue);
    slab(x - 0.09, x + 0.09, y0, y1, z1, z1 + 0.3, blue);
    slab(x - 0.09, x + 0.09, y0, y1, z0 - 0.3, z0, blue);
    slab(x + 0.09, x + 0.26, 3.4, 6.4, z0 - 0.75, z0 - 0.55, col("#f4f8fa"));
  });
  await rest();
  // A few pigeons on the road by the square: every so often something startles them, they go up, round over the street and come down again.
  // (At the road: their feet are at nought of their own, so any height here is air under them.)
  const FLOCK: V3 = [9.5, 0.04, -15];
  const gulls = (() => {
    // (Two pieces: the bodies, which never change shape, and the wings, folded small on the ground and beating in the air.)
    const made = [{ v: [] as number[], c: [] as number[] }, { v: [] as number[], c: [] as number[] }] as const;
    // (For every corner of a wing: how far out along it, and whose it is, so each bird beats in its own time.)
    const wing: [number, number][] = [];
    // (For every corner of everything: where its bird is, so that one right before the lens can be left out whole.)
    const home: [number[], number[]] = [[], []];
    const r2 = roll(77), dim = 1;
    for (let i = 0; i < 7; i++) {
      const [ox, oz, turn, s] = [(r2() - 0.5) * 7, (r2() - 0.5) * 6, (r2() - 0.5) * 0.8, 0.8 + r2() * 0.4];
      const place = (x: number, y: number, z: number): V3 => [ox + (x * Math.cos(turn) + z * Math.sin(turn)) * s, y * s, oz + (z * Math.cos(turn) - x * Math.sin(turn)) * s];
      const tri = (part: 0 | 1, hex: string, a: V3, b: V3, d: V3, lit = 1) => {
        const k = new THREE.Color(hex).multiplyScalar(lit * dim);
        for (const p of [a, b, d]) made[part].v.push(...place(...p)), made[part].c.push(k.r, k.g, k.b);
      };
      /** A rounded lump, lighter on top than beneath: the light runs smoothly over it, so that no face stands out as a facet. */
      const lump = (hex: string, at3: V3, rx: number, ry: number, rz: number, fine = 1) => {
        const g = new THREE.IcosahedronGeometry(1, fine);
        const p = g.getAttribute("position");
        for (let j = 0; j < p.count; j++) {
          made[0].v.push(...place(at3[0] + p.getX(j) * rx, at3[1] + p.getY(j) * ry, at3[2] + p.getZ(j) * rz));
          const k = new THREE.Color(hex).multiplyScalar((0.82 + 0.28 * p.getY(j)) * dim);
          made[0].c.push(k.r, k.g, k.b);
        }
        g.dispose();
      };
      // Three greys and no more: a pale body, dark wings and tail against it, a darker head on a neck of its own with a bright beak. Four near greys
      // in lumps one inside the next were crumpled paper.
      lump("#a9b2c2", [0, 0.37, -0.02], 0.25, 0.22, 0.4);
      lump("#465066", [0, 0.54, 0.26], 0.13, 0.22, 0.15);
      lump("#465066", [0, 0.72, 0.35], 0.14, 0.13, 0.16);
      tri(0, "#f0a840", [0, 0.79, 0.47], [0, 0.66, 0.47], [0, 0.68, 0.7]);
      tri(0, "#2c313d", [-0.17, 0.42, -0.34], [0.17, 0.42, -0.34], [0, 0.36, -0.82]);
      for (const side of [-1, 1]) {
        // (The folded wing, one long leaf along the flank.)
        tri(0, "#4f5668", [side * 0.22, 0.52, 0.18], [side * 0.3, 0.3, -0.06], [side * 0.23, 0.47, -0.32]);
        tri(0, "#2c313d", [side * 0.23, 0.47, -0.32], [side * 0.3, 0.3, -0.06], [side * 0.04, 0.44, -0.7]);
        tri(0, "#f0a840", [side * 0.138, 0.8, 0.4], [side * 0.14, 0.755, 0.43], [side * 0.14, 0.76, 0.37]);
        tri(0, "#c4625a", [side * 0.1, 0.18, 0.04], [side * 0.16, 0, 0.16], [side * 0.07, 0, 0.0]);
        tri(1, "#c6cbd4", [side * 0.16, 0.5, 0.26], [side * 0.16, 0.46, -0.26], [side * 0.95, 0.48, -0.08]);
        tri(1, "#3f4552", [side * 0.95, 0.48, -0.08], [side * 0.16, 0.46, -0.26], [side * 1.35, 0.46, -0.45]);
        for (const out of [0, 0, 0.8, 0.8, 0, 1.2]) wing.push([out * s, i]);
      }
      for (const part of [0, 1] as const) while (home[part].length < made[part].v.length) home[part].push(...place(0, 0.4, 0));
    }
    const flock = new THREE.Group();
    const mat = keep(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    // (No bird within a few feet of the camera: that one is not drawn at all, every corner of it in one spot. Never half of one.)
    mat.onBeforeCompile = (sh) => void (sh.vertexShader = "attribute vec3 aHome;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n  if (distance((modelMatrix * vec4(aHome, 1.0)).xyz, cameraPosition) < 9.0) transformed = aHome;"));
    mat.customProgramCacheKey = () => "pigeons";
    made.forEach((m, part) => {
      const g = keep(new THREE.BufferGeometry());
      g.setAttribute("aHome", new THREE.Float32BufferAttribute(home[part]!, 3));
      g.setAttribute("position", new THREE.Float32BufferAttribute(m.v, 3));
      g.setAttribute("color", new THREE.Float32BufferAttribute(m.c, 3));
      const mesh = new THREE.Mesh(g, mat);
      mesh.frustumCulled = false;
      flock.add(mesh);
    });
    const pale = new THREE.Color(1, 1, 1), dark = new THREE.Color(0.5, 0.5, 0.5);
    tells.push((l) => void mat.color.copy(pale).multiply(new THREE.Color(...l.tint)).lerp(dark, l.n));
    flock.position.set(...FLOCK);
    flock.children[1]!.visible = false;
    flock.rotation.y = Math.PI / 2;
    // The wings in the air: up and down at the tips, a shallow V between strokes. Flat ones that only spread were a line seen edge on, and the birds grey lumps.
    const spread = (flock.children[1] as THREE.Mesh).geometry.getAttribute("position") as THREE.BufferAttribute;
    const flat = Float32Array.from(spread.array);
    flock.userData["beat"] = (t: number) => {
      for (let i = 0; i < wing.length; i++) {
        const [out, who] = wing[i]!;
        spread.setY(i, flat[i * 3 + 1]! + out * (0.3 + 0.75 * Math.sin(t * 13 + who * 2.1)));
      }
      spread.needsUpdate = true;
    };
    const [white, dusk] = [new THREE.Color(1, 1, 1), new THREE.Color(0.17, 0.2, 0.29)];
    tells.push((l) => void mat.color.copy(white).multiply(new THREE.Color(...l.tint)).lerp(dusk, l.n));
    return flock;
  })();
  await rest();
  // The wire over the rails, hung from arms on posts; and the stop on the corner: its sign, its timetable, a bench.
  bar([-700, 17, -83], [700, 17, -83], 0.04, col("#2b2f36"));
  for (const x of [-15, 15.5]) {
    mtube(x, -75.4, 0.5, 19.5, 0.22, 0.16, col("#2f5a4a"));
    mbar([x, 18.6, -75.4], [x, 18.6, -84.4], 0.08, col("#2f5a4a"));
    mbar([x, 19.4, -75.4], [x, 18.65, -81], 0.035, col("#2b2f36"));
    mbar([x, 18.6, -83], [x, 17, -83], 0.03, col("#2b2f36"));
    ball(x, 19.7, -75.4, 0.26, col("#2f5a4a"), {}, 0);
  }
  mtube(-17.6, -74.6, 0.5, 9.6, 0.1, 0.1, col("#8a9096"));
  F.wall([-19.2, 5.6, -74.5], [-16, 5.6, -74.5], 4, L.stop, { cell: 9, glow: c3(1.2, 1.2, 1.1) });
  T.add(new THREE.CylinderGeometry(1.1, 1.1, 0.12, 14).rotateX(Math.PI / 2), col("#1f8f95"), at(-17.6, 10.4, -74.6));
  T.add(new THREE.CylinderGeometry(0.8, 0.8, 0.14, 14).rotateX(Math.PI / 2), col("#f3e6cc"), at(-17.6, 10.4, -74.58));
  await rest();
  // The paper stand on the other corner: its one big page faces up the street. (Clear of the hoop's pole: walk-map.ts.)
  {
    const { x0: kx0, x1: kx1, z0: kz0, z1: kz1 } = NEWS;
    const green = col("#2f5a4a");
    mbox(kx0, kx1, 0.5, 3.4, kz0, kz1, green);
    F.wall([kx0, 3.4, kz1], [kx1, 3.4, kz1], 4.4, L.news, { cell: 9, glow: c3(1.5, 1.4, 1.1) });
    mbox(kx0, kx1, 3.4, 7.8, kz0, kz1 - 0.05, green);
    mbox(kx0 - 0.5, kx1 + 0.5, 7.8, 8.3, kz0 - 0.3, kz1 + 2.2, col("#23302f"));
    mbox(kx0 - 0.5, kx1 + 0.5, 7.2, 7.8, kz1 + 2.1, kz1 + 2.2, col("#f3e6cc"));
    mbox(kx0 + 0.3, kx1 - 0.3, 3.3, 3.5, kz1, kz1 + NEWS.shelf, c3(0.95, 0.95, 0.95), "wood");
    halos.push({ at: [(kx0 + kx1) / 2, 6, kz1 + 0.8], size: 9, kind: 0, c: c3(0.8, 0.66, 0.4) });
  }
  await rest();
  // After dark the cover in the road lets its steam go.
  for (const [y, size] of [[1.4, 4], [3.6, 6], [6.4, 8]] as const) halos.push({ at: [-5 + y * 0.12, y, -38], size, kind: 1, c: c3(0.14, 0.14, 0.15) });
  const tramHalos: Parameters<typeof dots>[0] = [];
  const tramBeams: Parameters<typeof cones>[0] = [];
  {
    tramHalos.push({ at: [tx + 0.4, 3.5, -83], size: 6, kind: 0, c: c3(1.0, 0.95, 0.75) });
    // (Where the bow rubs the wire, now and then a blue-white spark.)
    tramHalos.push({ at: [tx - 18.6, 17, -83], size: 2.2, kind: 2, c: c3(1.2, 1.6, 2.4) });
    tramBeams.push({ from: [tx + 0.3, 3.5, -83], to: [tx + 34, 0.3, -83], r0: 0.8, r1: 6, c: c3(0.7, 0.66, 0.5) });
  }

  await rest();
  // ── far off ──────────────────────────────────────────────────────────────
  // The boardwalk's rail, the pier, the hills across the bay, sails, gulls.
  for (let x = -200; x <= 220; x += 8) tube(x, -213, 0.5, 4, 0.14, 0.14, col("#f3e6cc"));
  bar([-200, 4, -213], [220, 4, -213], 0.12, col("#f3e6cc"));
  bar([-200, 2.3, -213], [220, 2.3, -213], 0.07, col("#f3e6cc"));
  const hill = (x: number, z: number, w: number, h: number, d: number, c: string) => T.add(new THREE.IcosahedronGeometry(1, 2), col(c), new THREE.Matrix4().compose(new THREE.Vector3(x, seaY(z) - 3, z), new THREE.Quaternion(), new THREE.Vector3(w, h, d)));
  hill(1500, -2900, 1500, 210, 400, "#2a4f4a");
  hill(700, -3300, 900, 150, 300, "#34605a");
  hill(-1900, -3100, 1400, 260, 400, "#2a4f4a");
  hill(-600, -3600, 700, 120, 300, "#3a625c");
  const boats: [number, number, number][] = [[-10, -640, 26], [70, -900, 22], [-90, -1300, 20], [240, -560, 28], [330, -1100, 20], [-240, -820, 22]];
  for (const [x, z, s] of boats) {
    C.wall([x - s * 0.33, seaY(z), z], [x + s * 0.33, seaY(z), z], s, K.sail, { cell: 99, k: 1.2, sway: [0.05, 0.05] });
    {
      box(x - s * 0.3, x + s * 0.3, seaY(z), seaY(z) + 2, z - 2, z + 2, col("#1a2030"));
      halos.push({ at: [x, seaY(z) + 9, z], size: 3, kind: 2, c: c3(1.0, 0.8, 0.5) });
    }
  }
  {
    const birds: [number, number, number, number][] = [[22, 34, -150, 3], [34, 40, -190, 2.6], [8, 46, -260, 2.4], [60, 52, -330, 2.4], [-14, 38, -230, 2.2], [48, 30, -120, 3.2], [90, 44, -260, 2.6]];
    birds.forEach(([x, y, z, s], i) => C.wall([x - s, y, z], [x + s, y, z], s, K.gull[i % 2]!, { cell: 99, flat: c3(1.25, 1.1, 0.95), flatNight: c3(0.03, 0.045, 0.09), sway: [0.25, 0.25] }));
  }
  for (let i = 0; i < 26; i++) halos.push({ at: [-1900 + rnd() * 3600, seaY(-2850) + 6 + rnd() * 70, -2700 - rnd() * 300], size: 9, kind: 2, c: c3(1.0, 0.75, 0.4) });
  {
    // Stars that wink. (The moon is in the sky itself: coral-sky.ts.)
    for (let i = 0; i < 140; i++) {
      const [a, e] = [rnd() * TAU, 0.12 + rnd() * 1.2];
      halos.push({ at: [Math.cos(a) * Math.cos(e) * 5200, Math.sin(e) * 5200, Math.sin(a) * Math.cos(e) * 5200], size: 14 + rnd() * 16, kind: 2, c: c3(0.9, 0.95, 1.1) });
    }
  }
  await rest();
  // Across the bay: the lighthouse, the next town, and whichever of the big things is being tried.
  // The ferry across the bay (built where it crosses; it only slides along) and the buoy's red lamp, which blinks.
  const ferryT = own(() => {
    const [z, y] = [FERRY.z, seaY(FERRY.z)];
    slab(-78, 78, y - 2, y + 14, z - 17, z + 17, col("#f6efe2"));
    slab(-78, 78, y - 2, y + 3, z - 17.5, z + 17.5, col("#27324f"));
    slab(-60, 56, y + 14, y + 27, z - 14, z + 14, col("#f6efe2"));
    slab(-34, 30, y + 27, y + 37, z - 11, z + 11, col("#f3e6cc"));
    slab(-64, 60, y + 27, y + 28.5, z - 15, z + 15, col("#1f8f95"));
    for (const fx of [-12, 12]) tube(fx, z, y + 37, y + 54, 4.6, 4.2, col("#e8735a"));
    // (Two rows of windows down its side, yellow after dark.)
    for (let i = 0; i < 15; i++) slab(-56 + i * 7.6, -51 + i * 7.6, y + 17.5, y + 23, z + 14, z + 14.4, col("#9fd3e6"), { glow: c3(7, 5.2, 2.2) });
    for (let i = 0; i < 16; i++) slab(-72 + i * 9.2, -66.5 + i * 9.2, y + 6, y + 10.5, z + 17, z + 17.4, col("#9fd3e6"), { glow: c3(6, 4.5, 1.9) });
    slab(-24, 22, y + 30, y + 34.5, z + 11, z + 11.4, col("#9fd3e6"), { glow: c3(5, 5.4, 5.6) });
  });
  const buoyT = own(() => T.add(new THREE.IcosahedronGeometry(1.5, 1), col("#ff5a48"), at(BUOY[0], seaY(BUOY[2]) + 9.2, BUOY[2]), { glow: c3(14, 1.6, 1.1), dayGlow: c3(1.3, 0.5, 0.45) }));
  behind({ night: true, T, halos, sun: H.sun });
  laneEnds({ night: true, T, halos, sun: H.sun });
  const shore = farShore({ night: true, T, F, X, halos, beams, rnd, farBlock: L.farBlock, tower: L.tower, cloud: K.cloud, bar }, o.far ?? "ab");
  await rest();
  // Downtown: the tower, and lower blocks round it and behind the cream one.
  const quay = (x0: number, x1: number, z: number) => {
    const y = seaY(z + 9);
    slab(x0, x1, y - 6, y + 4.6 + -z * 0.004, z - 30, z + 9, col("#b3a58e"));
    slab(x0 - 0.4, x1 + 0.4, y - 6, y + 1.3 + -z * 0.0014, z - 30, z + 9.6, col("#1d3b42"));
  };
  // (Each its own stone, its face to the street in the cool and its flank in the low sun; the farther ones paler and bluer, through more air.)
  const far = (x0: number, x1: number, z: number, h: number, k: number, deep = 40, dye = [1, 1, 1]) => {
    const air = Math.min(0.45, Math.max(0, (-z - 250) / 1300)), pale = c3(1.08, 1.14, 1.3);
    const stone = c3(dye[0]!, dye[1]!, dye[2]!);
    const cool = stone.clone().multiply(c3(0.86, 0.82, 0.92)).lerp(pale, air), gold = stone.clone().multiply(c3(2.3, 1.6, 0.9)).lerp(pale, air * 0.6);
    const block = (xa: number, xb: number, y0: number, up: number, za: number, back: number, uv: UV) => {
      // (The corner toward the low sun is cut off, so the gold is seen from up the street too.)
      const cut = xa + (xb - xa) * 0.64, turn = (xb - xa) * 0.2;
      F.wall([xa, y0, za], [cut, y0, za], up, sub(uv, 0, 0.64), { cell: 40, glow: c3(2.4, 2.0, 1.4), tint: cool });
      F.wall([cut, y0, za], [xb, y0, za - turn], up, sub(uv, 0.64, 1), { cell: 40, glow: c3(2.4, 2.0, 1.4), tint: gold });
      F.wall([xb, y0, za - turn], [xb, y0, za - back], up, L.farBlock[(k + 1) % 2]!, { cell: 40, glow: c3(2.4, 2.0, 1.4), tint: gold });
    };
    block(x0, x1, 0, h, z, deep, sub(L.farBlock[k % 2]!, 0, 1, 0, 1));
    if (h > 100) {
      // A step back near the top, then a pointed roof, a rounded one or a plant room; and a few windows the sun is on.
      const w = x1 - x0, in1 = w * 0.18, up = h * (0.1 + 0.05 * (Math.round(h / 10) % 3)), [mx, mz] = [x0 + w / 2, z - deep * 0.5];
      block(x0 + in1, x1 - in1, h, up, z - in1, deep - in1 * 2, L.farBlock[k % 2]!);
      box(x0 - 1.5, x1 + 1.5, h - 3, h + 1, z - deep - 1.5, z + 1.5, col("#efe4cf"));
      box(x0 + in1 - 1, x1 - in1 + 1, h + up - 2, h + up + 1, z - deep + in1 - 1, z - in1 + 1, col("#efe4cf"));
      const top = Math.round(h / 10) % 3;
      if (top === 2) tube(mx, mz, h + up, h + up + w * 0.3, w * 0.22, 0.5, col("#4f8f86"));
      else if (top === 0) ball(mx, h + up, mz, w * 0.16, col("#b8644a"));
      else box(mx - w * 0.14, mx + w * 0.12, h + up, h + up + w * 0.1, mz - w * 0.1, mz + w * 0.1, col("#8a9096"));
      for (let i = 0; i < 6; i++) {
        const y = h * (0.45 + 0.085 * i + 0.02 * (k % 2)), back = deep * (0.15 + 0.65 * (((i * 5 + k * 3) % 7) / 7));
        T.add(new THREE.PlaneGeometry(deep * 0.1, 7), col("#c9b79a"), new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(x1 + 0.8, y, z - back), { dayGlow: c3(1.5, 1.22, 0.8) });
      }
    }
    // (Built up out of the water on a quay, a dark wet line along its foot.)
    if (z < -214) quay(x0 - 7, x1 + 9, z);
  };
  far(-150, -96, -150, 52, 0, 40, [1.04, 0.86, 0.74]);
  far(-128, -74, -236, 64, 1, 40, [0.84, 0.98, 0.96]);
  far(-210, -160, -300, 78, 0, 40, [1.08, 0.98, 0.86]);
  far(-260, -150, -640, 120, 1, 80, [1.08, 0.8, 0.72]);
  far(-420, -300, -720, 150, 0, 80, [0.8, 0.98, 0.98]);
  far(-190, -120, -820, 170, 1, 80, [1.08, 0.98, 0.84]);
  quay(-104, -36, -900);
  F.wall([-95, 0, -900], [-63, 0, -900], 262, sub(L.tower, 0, 0.64), { cell: 60, glow: c3(2.0, 1.25, 0.6), tint: c3(1.02, 0.94, 0.98) });
  F.wall([-63, 0, -900], [-45, 0, -910], 262, sub(L.tower, 0.64, 1), { cell: 60, glow: c3(2.0, 1.25, 0.6), tint: c3(2.3, 1.62, 0.9) });
  F.wall([-45, 0, -910], [-45, 0, -950], 262, L.tower, { cell: 60, glow: c3(2.0, 1.25, 0.6), tint: c3(1.6, 1.3, 0.95) });
  box(-88, -52, 262, 276, -944, -906, col("#9fb8c8"));
  tube(-70, -925, 276, 318, 1.6, 0.4, col("#c9cdd2"));
  ball(-70, 319, -925, 2.2, col("#c8423a"), { glow: c3(14, 1.5, 1.0) }, 0);
  halos.push({ at: [-70, 319, -925], size: 26, kind: 2, c: c3(1.0, 0.12, 0.08) });

  await rest();
  // ── the people ───────────────────────────────────────────────────────────
  const R = Math.PI / 2;
  await rest();
  // Half of them are on their way somewhere, caught in a step.
  // (`day`, `night`: the same one is somewhere else then. Where one walks both are there, and one of the two is not drawn: comings.ts.)
  type Seen = [id: FigureLook["id"], x: number, z: number, turn: number, y: number, pose?: FigurePose];
  const day: Seen[] = [
    SKATER,
    ["twin-a", 6, -70, -R, 0, "walk"],
    ["twin-b", 6, -72, -R, 0, "walk"],
    ["painter", -13.4, -36, Math.PI - 0.1, 0.5, "carry"],
    ["teen", -15.2, -52, 0.1, 0.5, "walk"],
    ["shopkeeper", -22, -46, Math.PI, 0.5, "carry"],
  ];
  const late: Seen[] = [
    ["skater", -14.6, -38, 0.1, 0.5, "walk"],
    // (The twins play a hand game while their mother is not looking.)
    ["twin-a", -12.6, -75.6, R, 0.5],
    ["twin-b", -10.2, -75.6, -R, 0.5],
    ["painter", -19, -120, Math.PI - 0.1, 0.5, "carry"],
    // (Two dance by the speaker at the court.)
    ["teen", 19.8, -41.0, 0.5, 0.5],
    ["hooper", 19.2, -36.8, 2.4, 0.5],
    ["shopkeeper", -19, -106, 0.2, 0.5],
  ];
  const seen: Seen[] = [
    ["grandpa", -19.5, -112, 0.05, 0.5, "walk"],
    ["runner", 15, -104, Math.PI, 0.5, "walk"],
    // (Nobody stands in the line of sight behind your head: two there read as one body in another.)
    ["student", -2.5, -75, R, 0, "walk"],
    ["fisher", 9, -206, R, 0.5, "walk"],
  ];
  const cast: (Person & { lamp: number })[] = [];
  const nearest = (x: number, z: number) => lamps.reduce((best, l, i) => (Math.hypot(l.at[0] - x, l.at[2] - z) < Math.hypot(lamps[best]!.at[0] - x, lamps[best]!.at[2] - z) ? i : best), 0);
  const stand = (x: number, y: number, z: number, turn: number, shirt: string, legs: string, pose: 0 | 1 | 2, size: number, more: Partial<Person> = {}) => {
    cast.push({ x, y, z, turn, shirt: col(shirt), legs: col(legs), k: 0.35, pose, size, lamp: nearest(x, z), ...more });
    if (pose !== 1) casters.push({ pole: [x, z], h: 5.6 * size, r: 0.75 });
  };
  const spots: Spot[] = [];
  /** The same ones, for whoever comes near to be made in full (near-far.ts). */
  const swaps: Swap[] = [];
  for (const [[id, x, z, turn, y, pose], when] of [...seen.map((s) => [s, undefined] as const), ...(o.live || !night ? day : []).map((s) => [s, false] as const), ...(o.live || night ? late : []).map((s) => [s, true] as const)]) {
    const f = FIGURES.find((q) => q.id === id)!;
    const way = pose ? undefined : LATE_WAY[id];
    spots.push({ look: f, x, y, z, turn, ...(pose ? { pose } : {}), ...(way ? { way } : {}), ...(when === undefined ? {} : { night: when }) });
    if (o.live) swaps.push({ look: f, figs: null, i: 0, box: pose === "carry", ...(pose === "walk" ? { pose } : {}), way: standsAs(spots.at(-1)!), ...(when === undefined ? {} : { away: when !== night }) });
    // (Live, those who walk throw no long shadow: it is painted into the ground once and would stay behind.)
    const goes = !!o.live && (pose === "walk" || pose === "carry");
    if (!goes && !(o.live && when) && (pose || !f.pose.startsWith("sit"))) casters.push({ pole: [x, z], h: 5.6 * f.size, r: 0.75 });
  }
  // Where one comes onto the street, somebody waves.
  {
    const f = { ...FIGURES.find((q) => q.id === "teen")!, shirt: "#6b5a8e" };
    spots.push({ look: f, x: 7.2, y: 0, z: 3, turn: -0.25, way: "waves" });
    if (o.live) swaps.push({ look: f, figs: null, i: 0, box: false, way: "waves" });
    casters.push({ pole: [7.2, 3], h: 5.6 * f.size, r: 0.75 });
  }
  await rest();
  // A speaker with its back to the court's fence, a crate under it: in the evening somebody always dances here.
  {
    const { x, z } = SPEAKER;
    slab(x - 0.7, x + 0.7, 0.5, 1.5, z - 0.95, z + 0.95, col("#9a6f42"));
    slab(x - 0.6, x + 0.6, 1.5, 4.1, z - 0.8, z + 0.8, col("#20262e"));
    for (const [y, r] of [[2.25, 0.56], [3.4, 0.34]] as const) T.add(new THREE.CylinderGeometry(r, r, 0.08, 14).rotateZ(Math.PI / 2), col("#4a5564"), at(x - 0.62, y, z)), T.add(new THREE.CylinderGeometry(r * 0.4, r * 0.4, 0.1, 10).rotateZ(Math.PI / 2), col("#e8735a"), at(x - 0.64, y, z), { glow: c3(1.5, 0.6, 0.35) });
    slab(x - 0.08, x + 0.08, 4.1, 4.25, z - 0.5, z + 0.5, col("#4a5564"));
    casters.push({ pole: [x, z], h: 4.2, r: 0.8 });
  }
  // More of the street: a friend who talks with his hands, somebody out with the dog, people on the far corner.
  stand(-18, 0.5, -106, 1.2, "#e8735a", "#3a3a4a", 0, 0.95);
  stand(-16, 0.5, -104.5, -1.8, "#f3e6cc", "#27324f", 0, 1.0);
  // (One shows the other something on the phone. And one at the stop, who looks down the track.)
  stand(15.4, 0.5, -98.4, 0.2, "#1f8f95", "#d8c39a", 0, 0.96);
  stand(17.5, 0.5, -98.1, -0.6, "#f0b84a", "#3c4466", 0, 0.9);
  stand(-19.4, 0.5, -67.9, Math.PI, "#f4f4f0", "#4a6f9e", 0, 0.96);
  await rest();
  // ── the small things that make it somebody's street ──
  await rest();
  await rest();
  // On her balcony over the barber's, Mrs. upstairs waters the pots: the can tipped, a thread of water.
  stand(-22.6, 13.5, -59.2, 0.5, "#e8735a", "#d8c39a", 0, 0.92);
  {
    const tin = col("#7fa8b0");
    tube(-21.9, -58.1, 16.4, 17.3, 0.3, 0.34, tin);
    bar([-21.8, 16.9, -57.8], [-21.5, 16.5, -57.1], 0.07, tin, 0.04);
    bar([-21.5, 16.5, -57.1], [-21.6, 15.2, -57.0], 0.025, c3(0.75, 0.9, 1.0));
  }
  await rest();
  // The delivery bike on its stand at the kerb, the warm box on the back; a scooter two places down.
  {
    const [bx, bz] = [-10.6, -37];
    const [tyre, frame] = [col("#20242c"), col("#c8423a")];
    // (On its stand, two legs down to the road: parked, and seen to be. After dark its rims catch the lamps.)
    for (const s of [-1, 1]) bar([bx, 1.15, bz + 0.6], [bx + s * 0.75, 0.04, bz + 1.0], 0.07, col("#aeb4bc"), 0.05, undefined, 4);
    for (const z of [bz - 1.9, bz + 1.9]) {
      T.add(new THREE.TorusGeometry(1.05, 0.11, 4, 22).rotateY(Math.PI / 2), tyre, at(bx, 1.1, z));
      T.add(new THREE.TorusGeometry(0.93, 0.06, 3, 20).rotateY(Math.PI / 2), col("#c9cdd2"), at(bx, 1.1, z), { glow: c3(0.5, 0.52, 0.6) });
      for (let i = 0; i < 4; i++) {
        const an = (i / 4) * Math.PI + 0.3;
        bar([bx, 1.1 - Math.sin(an) * 0.92, z - Math.cos(an) * 0.92], [bx, 1.1 + Math.sin(an) * 0.92, z + Math.cos(an) * 0.92], 0.018, col("#aeb4bc"), 0.018, undefined, 3);
      }
      T.add(new THREE.CylinderGeometry(0.14, 0.14, 0.34, 6).rotateZ(Math.PI / 2), col("#c9cdd2"), at(bx, 1.1, z));
      // (A mudguard over it.)
      for (let i = 0; i < 4; i++) {
        const [a0, a1] = [0.35 + (i / 4) * 2.4, 0.35 + ((i + 1) / 4) * 2.4];
        bar([bx, 1.1 + Math.sin(a0) * 1.25, z + Math.cos(a0) * 1.25], [bx, 1.1 + Math.sin(a1) * 1.25, z + Math.cos(a1) * 1.25], 0.1, frame, 0.1, undefined, 4);
      }
    }
    T.add(new THREE.TorusGeometry(0.34, 0.05, 3, 10).rotateY(Math.PI / 2), col("#c9cdd2"), at(bx + 0.14, 1.2, bz + 0.2));
    bar([bx + 0.18, 1.2, bz + 0.2], [bx + 0.3, 0.8, bz + 0.45], 0.05, tyre);
    bar([bx, 1.1, bz + 1.9], [bx, 2.6, bz + 0.5], 0.07, frame);
    bar([bx, 2.6, bz + 0.5], [bx, 2.5, bz - 1.1], 0.07, frame);
    bar([bx, 2.5, bz - 1.1], [bx, 1.1, bz - 1.9], 0.07, frame);
    bar([bx, 1.1, bz + 1.9], [bx, 1.2, bz + 0.2], 0.07, frame);
    bar([bx, 1.2, bz + 0.2], [bx, 2.6, bz + 0.5], 0.07, frame);
    bar([bx, 1.2, bz + 0.2], [bx, 2.5, bz - 1.1], 0.07, frame);
    bar([bx, 2.5, bz - 1.1], [bx, 3.5, bz - 1.0], 0.05, tyre);
    bar([bx - 0.8, 3.5, bz - 1.0], [bx + 0.8, 3.5, bz - 1.0], 0.05, tyre);
    slab(bx - 0.3, bx + 0.3, 2.8, 3.0, bz + 0.3, bz + 1.1, tyre);
    T.add(chunk(1.7, 1.7, 1.7, 0.2), col("#c8423a"), at(bx, 3.45, bz + 2.15));
    slab(bx - 0.88, bx + 0.88, 3.3, 3.6, bz + 1.27, bz + 3.03, col("#f0b84a"));
    // (A lid, two straps over it, and the stand's mark: a ball.)
    box(bx - 0.94, bx + 0.94, 4.3, 4.62, bz + 1.22, bz + 3.08, col("#8e2f2a"));
    for (const x of [bx - 0.5, bx + 0.5]) slab(x - 0.09, x + 0.09, 2.62, 4.68, bz + 1.2, bz + 3.1, col("#20242c"));
    T.add(new THREE.CylinderGeometry(0.34, 0.34, 0.08, 14).rotateX(Math.PI / 2), col("#f3e6cc"), at(bx, 3.95, bz + 3.04));
    T.add(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 12).rotateX(Math.PI / 2), col("#d9722e"), at(bx, 3.95, bz + 3.08));
    casters.push({ pole: [bx, bz + 2], h: 4.3, r: 1.2 });
    const [sx, sz] = [-10.9, -9];
    for (const z of [sz - 1.5, sz + 1.5]) {
      T.add(new THREE.TorusGeometry(0.55, 0.19, 5, 14).rotateY(Math.PI / 2), tyre, at(sx, 0.74, z));
      T.add(new THREE.CylinderGeometry(0.28, 0.28, 0.36, 12).rotateZ(Math.PI / 2), col("#c9cdd2"), at(sx, 0.74, z));
    }
    T.add(chunk(0.82, 0.3, 2.2, 0.12), col("#8fd0cc"), at(sx, 0.96, sz + 0.1));
    T.add(chunk(1.05, 1.25, 1.55, 0.45), col("#8fd0cc"), at(sx, 1.68, sz + 1.2));
    T.add(chunk(0.82, 0.32, 1.65, 0.14), tyre, at(sx, 2.38, sz + 1.05));
    T.add(chunk(0.8, 1.3, 0.34, 0.15), col("#8fd0cc"), at(sx, 1.6, sz - 1.02));
    bar([sx, 0.8, sz - 1.4], [sx, 3.4, sz - 1.0], 0.1, col("#8fd0cc"));
    bar([sx - 0.8, 3.4, sz - 1.0], [sx + 0.8, 3.4, sz - 1.0], 0.05, tyre);
    ball(sx, 2.9, sz - 1.25, 0.24, paleBulb, { glow: c3(5, 4.4, 3), dayGlow: paleBulb }, 0);
  }
  await rest();
  // Paper on things: a lost-cat notice and a show on the green box, one taped round the stop's pole.
  F.wall([-13.55, 1.5, -11.15], [-12.45, 1.5, -11.15], 1.5, L.posters[2]!, { cell: 9 });
  F.wall([-12.35, 1.3, -11.3], [-12.35, 1.3, -12.3], 1.4, L.posters[5]!, { cell: 9 });
  F.wall([-18.1, 2.6, -74.45], [-17.1, 2.6, -74.45], 1.4, L.posters[4]!, { cell: 9 });
  await rest();
  // At the shop windows and on the court: made in full (crowd-full.ts). Their painted shadows are here from the start.
  for (const [x, , z] of Object.values(MORE_AT)) casters.push({ pole: [x, z], h: 5.6, r: 0.8 });
  const lit = (i: number): PeopleLight => {
    const l = lamps[i]!;
    // (Sun by day, the lamp they stand by after dark: the same light, moved.)
    const light = { key: new THREE.Vector4(), keyC: new THREE.Color(), shade: new THREE.Color(), rim: new THREE.Color(), haze: new THREE.Color() };
    const tell = (d: DayLook) => peopleNow(d, SUN, l, light);
    tell(daylight.look);
    tells.push(tell);
    return { ...light, reach: l.r * NIGHT.reach, thick: FAR.thick, fade: [1.5, 2.5], mid: [0, 0, FAR.clear] };
  };
  await rest();
  // Nobody he can walk up to is painted with no face: each is one of the plain ones instead, on the street, at a window or on a balcony.
  for (let i = cast.length - 1, n = 0; i >= 0; i--) {
    const p = cast[i]!;
    if (Math.abs(p.x) >= 60) continue;
    const sp = facedSpot(p, n++), with_ = TOGETHER.find(([x, z]) => Math.hypot(p.x - x, p.z - z) < 0.6);
    if (with_) sp.way = with_[2];
    spots.push(sp);
    if (o.live) swaps.push({ look: sp.look, figs: null, i: 0, box: false, pose: sp.pose, way: standsAs(sp) });
    cast.splice(i, 1);
  }
  // The sixteen, in groups by the lamp nearest to them: after dark each group stands in the light of its own.
  const sets = new Map<number, Spot[]>();
  for (const sp of spots) {
    const i = nearest(sp.x, sp.z);
    (sets.get(i) ?? sets.set(i, []).get(i)!).push(sp);
  }
  /** Those who walk when the corner is live: out along the way they face and back, the step from how far they have come. */
  // (strollers.ts: they step round him and each other. `about.more`: who else is on the street, corner.ts knows.)
  const about: { more: () => readonly Body2[] } = { more: () => [] };
  let stands: Body2[] = [];
  const goers = new Strollers(free, () => [...stands, ...about.more()]);
  const goerSpot: number[] = [];
  /** Whoever is out only by day, or only by night: how to show him and take him away. */
  const hourly = new Map<Spot, (on: boolean) => void>(), isOut = new Map<Spot, boolean>(), out = (sp: Spot) => sp.night === undefined || (isOut.get(sp) ?? sp.night === night);
  const byLamp = new Map<number, Person[]>();
  for (const p of cast) (byLamp.get(p.lamp) ?? byLamp.set(p.lamp, []).get(p.lamp)!).push(p);
  let seed = 11;
  const crowds: People[] = [];
  // (`later`: they come once the street can be walked, a few at a time; their shadows and the dark under them are there from the start.)
  const folk = async (rest: () => Promise<void> | void) => {
  for (const [i, list] of sets) {
    const figs = await CityFigures.of(list, lit(i), keep, night, !!o.live, rest);
    group.add(figs.group);
    list.forEach((sp, k) => {
      const s = swaps[spots.indexOf(sp)];
      if (s) (s.figs = figs), (s.i = k);
    });
    if (o.live)
      list.forEach((sp, k) => {
        if (sp.night !== undefined) {
          hourly.set(sp, (on) => (figs.here(k, on), goers.here(figs, k, on)));
        }
        if (sp.pose !== "walk" && sp.pose !== "carry") return;
        const [fx, fz] = [Math.sin(sp.turn), Math.cos(sp.turn)];
        // On the road they cross to the other kerb; on a pavement they go 24 ft along it.
        const far = (sp.y ?? 0) === 0 && Math.abs(fx) > 0.7 ? Math.max(6, (fx > 0 ? 9.5 - sp.x : sp.x + 9.5) / Math.abs(fx)) : 24;
        const stride = strideOf(sp.look);
        goerSpot.push(spots.indexOf(sp));
        const way = { figs, i: k, x: sp.x, z: sp.z, turn: sp.turn, far, pace: stride * (sp.look.size < 0.8 ? 1.2 : 0.95), stride, off: rnd() * far };
        // (The twins go side by side, at one pace and in one step, and talk.)
        const friend = sp.look.id === "twin-b" ? goers.all.find((w) => w.figs === figs && spots[goerSpot[goers.all.indexOf(w)]!]?.look.id === "twin-a") : undefined;
        goers.add(friend ? { ...way, pace: way.pace, off: friend.went, pal: friend.i } : way);
        if (friend) {
          friend.pal = k;
          for (const q of [spots.indexOf(sp), goerSpot[goers.all.indexOf(friend)]!]) if (swaps[q]) swaps[q]!.pal = true;
        }
      });
    for (const sp of list) hourly.get(sp)?.(out(sp));
  }
  for (const [i, list] of byLamp) {
    await rest();
    crowds.push(new People(list, lit(i), keep, seed++));
    group.add(crowds.at(-1)!.group);
  }
  };
  if (o.later) o.later(folk);
  else await folk(rest);
  let under: THREE.BufferAttribute | null = null;
  /** The dark under one of `spots`, where he is now. (None of it: he isn't out.) */
  const foot = (spot: number, x: number, z: number, on: boolean) => {
    if (!under) return;
    const r = on ? 1.7 * spots[spot]!.look.size : 0, y = (spots[spot]!.y ?? 0) + 0.05;
    under.setXYZ(spot * 4, x - r, y, z + r);
    under.setXYZ(spot * 4 + 1, x + r, y, z + r);
    under.setXYZ(spot * 4 + 2, x + r, y, z - r);
    under.setXYZ(spot * 4 + 3, x - r, y, z - r);
    under.needsUpdate = true;
  };
  await rest();
  // A soft dark spot under everybody, so nobody floats (one draw for all of them).
  {
    const feet: [number, number, number, number][] = [...spots.map((q) => [q.x, q.y ?? 0, q.z, out(q) ? 1.7 * q.look.size : 0] as [number, number, number, number]), ...cast.map((q) => [q.x, q.y, q.z, 1.7 * q.size] as [number, number, number, number]), ...Object.values(MORE_AT).map(([x, y, z]) => [x, y, z, 1.7] as [number, number, number, number])];
    const [pos, uv, ix]: [number[], number[], number[]] = [[], [], []];
    feet.forEach(([x, y, z, r], i) => {
      pos.push(x - r, y + 0.05, z + r, x + r, y + 0.05, z + r, x + r, y + 0.05, z - r, x - r, y + 0.05, z - r);
      uv.push(0, 0, 1, 0, 1, 1, 0, 1);
      ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    });
    const g = keep(new THREE.BufferGeometry());
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(ix);
    under = g.getAttribute("position") as THREE.BufferAttribute;
    const dark = new THREE.Mesh(g, keep(new THREE.MeshBasicMaterial({ map: softDot(keep), color: 0x04060f, transparent: true, opacity: 0.42, depthWrite: false })));
    tells.push((l) => void (dark.material.opacity = 0.42 + 0.18 * l.n));
    dark.renderOrder = -1;
    dark.frustumCulled = false;
    group.add(dark);
  }

  await rest();
  // ── together ─────────────────────────────────────────────────────────────
  const walks: Slab[] = [
    { x0: -24, x1: -12, z0: -74, z1: 44 },
    { x0: -64, x1: -24, z0: -74, z1: -66 },
    { x0: -24, x1: -12, z0: -190, z1: -92 },
    { x0: -64, x1: -24, z0: -100, z1: -92 },
    { x0: 12, x1: 26, z0: -74, z1: 44 },
    { x0: 26, x1: 84, z0: -74, z1: -66 },
    { x0: 26, x1: 84, z0: -10, z1: 44 },
    { x0: 12, x1: 28, z0: -190, z1: -92 },
    { x0: 28, x1: 64, z0: -104, z1: -92 },
  ];
  const amb = DAY.shade.clone().add(DAY.top), groundLight = { n: u.n, t: u.t, sunC: DAY.groundC.clone(), dayAmb: amb.clone(), nightAmb: NIGHT_ROAD.clone(), moon, moonC: NIGHT.moonC, hazeDay: DAY.haze.clone(), hazeNight: NIGHT.haze, ...FAR };
  // (The low sun lies on the road longest; its long shadows fade before it goes.)
  tells.push((l) => {
    const tint = new THREE.Color(...l.tint);
    groundLight.sunC.copy(DAY.groundC).multiply(tint).multiplyScalar((0.25 + 0.75 * l.sun ** 0.5) * (1 + 0.22 * l.glow) * (1 - 0.85 * (l.gray ?? 0)));
    groundLight.dayAmb.copy(amb).multiply(new THREE.Color(...shadeTint(l))).multiplyScalar(1 + 0.35 * (l.gray ?? 0));
    groundLight.hazeDay.copy(DAY.haze).multiply(tint);
  });
  group.add(
    await ground(
      {
        walks,
        court: { x0: cx0, x1: cx1 + 4, z0: cz0, z1: cz1 },
        plaza: { x0: 26, x1: 64, z0: -10, z1: 30 },
        boards: { x0: -700, x1: 700, z0: -214, z1: -190 },
        sand: { x0: 28, x1: 64, z0: -190, z1: -104 },
        pits,
        casters,
        lamps,
        spills: [
          // (Under each lamp a warm pool, and one where a string of bulbs crosses the road: he walks from light to light.)
          { at: [-8.5, 4], rx: 15, rz: 13, c: c3(2.3, 1.42, 0.62) },
          { at: [8.5, -46], rx: 15, rz: 13, c: c3(2.3, 1.42, 0.62) },
          { at: [-1, -22], rx: 14, rz: 9, c: c3(1.35, 0.84, 0.37) },
          { at: [-3, -66], rx: 15, rz: 9, c: c3(1.35, 0.84, 0.37) },
          { at: [-20, 12], rx: 9, rz: 9, c: c3(1.33, 0.98, 0.56) },
          { at: [-43, -74], rx: 17, rz: 12, c: c3(2.3, 1.42, 0.62) },
          { at: [-20, -8], rx: 9, rz: 9, c: c3(1.33, 0.98, 0.56) },
          { at: [-20, 2], rx: 7, rz: 6, c: c3(1.19, 0.91, 0.56) },
          // (Light falls out of every door that will open, the color of its shop.)
          { at: [-19.5, -51], rx: 9.5, rz: 9.5, c: c3(1.75, 1.0, 0.6) },
          { at: [-20.5, -62], rx: 7, rz: 3.2, c: c3(1.5, 1.1, 0.6) },
          { at: [-20, -32], rx: 7, rz: 5.5, c: c3(0.6, 1.0, 1.3) },
          { at: [-20.5, -39.4], rx: 7.5, rz: 2.6, c: c3(0.5, 1.2, 1.7) },
          { at: [-21.5, -22.4], rx: 4, rz: 3, c: c3(1.05, 0.77, 0.49) },
          { at: [-20.5, -102.8], rx: 7, rz: 3, c: c3(1.5, 1.15, 0.6) },
          { at: [-19, -28], rx: 5, rz: 6, c: c3(0.2, 0.7, 1.0) },
          { at: [-19, -116], rx: 9, rz: 16, c: c3(1.19, 0.84, 0.49) },
          { at: [13, 2], rx: 8, rz: 9, c: c3(1.40, 0.91, 0.42) },
          { at: [20, 10], rx: 9, rz: 7, c: c3(1.40, 0.91, 0.42) },
          { at: [10, -83], rx: 18, rz: 5, c: c3(1.05, 0.98, 0.77) },
          { at: [24, -128], rx: 8, rz: 14, c: c3(1.12, 0.91, 0.56) },
        ],
        sun: H.sun,
      },
      groundLight,
      keep,
      o.aniso,
      rest,
    ),
  );
  group.add(
    bay(
      {
        n: u.n,
        t: u.t,
        sun: H.sun,
        sunC: c3(5, 3.4, 1.9),
        tint: daylight.tint,
        // The lights over the water, each with its streak: the arena's band, two of its masts, the lighthouse, downtown, the moon, the buoy's shore.
        streaks: [
          { at: [215, -1300], wide: 0.05, c: c3(0.09, 0.46, 0.41) },
          { at: [451, -1460], wide: 0.008, c: c3(0.5, 0.5, 0.46) },
          { at: [-21, -1460], wide: 0.008, c: c3(0.5, 0.5, 0.46) },
          { at: [14, -1000], wide: 0.007, c: c3(0.75, 0.5, 0.2) },
          { at: [-160, -1250], wide: 0.03, c: c3(0.22, 0.17, 0.09) },
          { at: [MOON_SEEN[0] * 6000, MOON_SEEN[2] * 6000], wide: 0.022, c: c3(0.2, 0.25, 0.34) },
        ],
      },
      keep,
    ),
  );
  const sky = skyOf(night, SUN, MOON), [disc, big] = [{ value: 0 }, { value: 0.99985 }];
  sky.orb = [...sky.orb];
  tells.push((l) => {
    skyNow(l, SUN, MOON, sky);
    // (The sun is only looked at while it is low and red; the moon as it was.)
    big.value = l.n < 0.5 ? 0.9993 : 0.99985;
    disc.value = l.n < 0.5 ? 2.2 * l.glow * (1 - l.n * 2) : 2.2 * Math.max(0, (l.n - 0.55) / 0.45);
  });
  group.add(
    coralSky(sky, u.t, keep, disc, big),
  );
  const [wallTex, cutTex] = o.shared?.tex ?? [sheet.solid(keep, o.aniso), holes.cut(keep, o.aniso)];
  await rest();
  // The small stories: the man with the hand truck, the kids with their chalk, the guitar (street-life.ts).
  const life = await streetLife({ rest, group, hours: H, keep, night, stays: !!o.live, n: u.n, light: lit(nearest(4, 6)), still: T, soft: (x, z) => shadowOf(x, z, night, keep) });
  await rest();
  // The view back up the street, past the hoarding: a house front with its windows on each side, a palm before each, and between them the road goes
  // on (coral-behind.ts). One more house across the middle made it a painted set. Nobody gets there: no solids.
  {
    const Z = 58, stone = col("#d9cdb8"), brick = col("#fff2ee").multiplyScalar(1.15);
    for (const [x1, x0, floors, plain, bays, real] of [[34, 13, 2, L.brickPlain, L.brickBay, true], [-13, -32, 2, L.coralPlain, L.creamBay, false]] as const) {
      // (`a` to `b`: left to right as you face it, looking back up the street.)
      const a: V3 = [x1, 0, Z], b: V3 = [x0, 0, Z], top = 13 + floors * 10.5;
      F.wall([x1, 0.5, Z], [x0, 0.5, Z], 12.5, plain, { cell: 6 });
      flats([x1 - 1, 0, Z - 0.05], [x0 + 1, 0, Z - 0.05], 2.5, 1, 8.5, 2, bays, 0.6, 6);
      flats(a, b, 13, floors, 10.5, 2, bays, 0.5, 6);
      ledge(a, b, 12.6, 13.2, 0, 0.6, stone);
      ledge(a, b, top, top + 1.4, 0, 0.9, stone);
      if (real) S.wall([x1, 0.5, Z - 0.1], [x0, 0.5, Z - 0.1], 1.9, "brick", brick, { cell: 4, foot: 0.5 });
    }
    palm(-14, Z - 5, 27, [1.6, -0.8], false);
    palm(15, Z - 4, 31, [-1.4, -1], false);
  }
  await surfacesReady(rest);
  group.add(T.mesh(keep, u.n, daylight, true), S.mesh(keep, u, o.aniso, true));
  await rest();
  group.add(F.mesh(wallTex, "solid", keep, u, daylight, "whole"), ROOF.mesh(wallTex, "solid", keep, u, daylight, true));
  await rest();
  group.add(C.mesh(cutTex, "cut", keep, u, daylight, "whole"), X.mesh(cutTex, "blend", keep, u, daylight));
  // (What stands blocks, and only that: solids.ts.)
  await takeSolidsSoft(group, STREET, rest, true);
  // (A bench, a board, a palm: each one thing, for when it stands before the camera.)
  await wholes(group, keep, rest);
  await tighten(group, rest);
  // (The corner from DRIP SHOP to FRESH CUTS, finished: corner-fine.ts. After the solids: nothing of it stands in his way.)
  group.add(...(await fineCorner({ H, u, keep, aniso: o.aniso, bays: lives.map((row) => row.map((l) => l[0])), rest })));
  await rest();
  /** Not drawn while it is light. */
  const dark9: THREE.Object3D[] = [];
  // Smoke off the grill by day and night; the lamps' glow and the light in the air after dark.
  const smoke: Parameters<typeof dots>[0] = [];
  for (let i = 0; i < 16; i++) smoke.push({ at: [23.5, 14, -2.5], size: 3.2, kind: 1, c: c3(1.5, 1.3, 1.1), rise: 20 });
  for (let i = 0; i < 6; i++) smoke.push({ at: [22.5, 5.2, -1.5], size: 1.4, kind: 1, c: c3(1.3, 1.2, 1.1), rise: 4 });
  for (const at of louSmoke) for (let i = 0; i < 4; i++) smoke.push({ at, size: 1.1, kind: 1, c: c3(1.35, 1.25, 1.15), rise: 3.5 });
  await rest();
  // (Out of the lid in the road, after dark.)
  const steam: typeof smoke = [];
  for (let i = 0; i < 26; i++) steam.push({ at: [LID.x + 0.9 * Math.sin(i * 2.4), 0.2, LID.z + 0.9 * Math.cos(i * 2.4)], size: 4 + (i % 4), kind: 1, c: c3(0.16, 0.15, 0.15), rise: 7 + (i % 5) * 1.6 });
  // (The grill's smoke is grey after dark: only the coals light it.)
  const grill = dots(smoke, keep, u.t, false), grey = grill.material as THREE.ShaderMaterial;
  grey.uniforms["dim"] = { value: 1 };
  grey.vertexShader = grey.vertexShader.replace("void main() {", "uniform float dim; void main() {").replace("vC = aC;", "vC = aC * dim;");
  tells.push((l) => void (grey.uniforms["dim"]!.value = 1 - 0.78 * l.n));
  const lid = whenDark(dots(steam, keep, u.t, false), "n");
  dark9.push(lid);
  group.add(grill, lid);
  const neon = neonT.mesh(keep, u.n, daylight);
  const leaf = new THREE.Group();
  leaf.position.set(...HINGE);
  const leafMesh = doorT.mesh(keep, u.n, daylight);
  leafMesh.position.set(-HINGE[0], 0, -HINGE[2]);
  leaf.add(leafMesh);
  const ferry = ferryT.mesh(keep, u.n, daylight);
  const buoy = buoyT.mesh(keep, u.n, daylight);
  group.add(neon, leaf, gulls, ferry, buoy);
  await rest();
  // The tram: its body, its lamps, and the dark it throws on the road (long toward us by day, under it at night).
  const tram = new THREE.Group();
  tram.add(tramT.mesh(keep, u.n, daylight), tramF.mesh(wallTex, "solid", keep, u, daylight));
  /** Light in the air, as strong as there are lamps on. */
  const air = (list: typeof beams): THREE.Object3D => {
    const c = cones(list, keep, u.t, 0.2), k = (c.material as THREE.ShaderMaterial).uniforms["k"]!;
    tells.push((l) => void (k.value = 0.2 * l.lamps));
    dark9.push(c);
    return c;
  };
  const shine = whenDark(dots(tramHalos, keep, u.t));
  dark9.push(shine);
  tram.add(shine);
  if (!o.lite) tram.add(air(tramBeams));
  {
    const sun = new THREE.Vector3(...SUN).normalize();
    const reach = 10.8 / Math.tan(Math.asin(sun.y));
    // (By day long, toward us; after dark round, under it: both, the one fades as the other comes.)
    for (const late of [false, true]) {
    const [dx, dz] = late ? [0, 0] : [(-sun.x / Math.hypot(sun.x, sun.z)) * reach, (-sun.z / Math.hypot(sun.x, sun.z)) * reach];
    // (A soft sheet from the tram's foot to where its roof's shadow ends, a little wider than the tram.)
    const [x0, x1, z0, z1] = [tx - 37, tx + 3, late ? -89 : -85, late ? -77 : -79];
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([x0, 0.08, z0, x1, 0.08, z0, x1 + dx, 0.08, z1 + dz, x0 + dx, 0.08, z1 + dz], 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    g.setIndex([0, 2, 1, 0, 3, 2]);
    const dark = new THREE.Mesh(keep(g), keep(new THREE.MeshBasicMaterial({ map: softDot(keep), color: late ? 0x000000 : 0x060a18, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide })));
    dark.renderOrder = -1;
    tells.push((l) => ((dark.material.opacity = 0.62 * (late ? l.n : l.sun ** 0.5 * (1 - l.n))), (dark.visible = dark.material.opacity > 0.01)));
    tram.add(dark);
    }
  }
  group.add(tram);
  await rest();
  // Its door, and whoever gets on and off (tram-life.ts).
  const riders = o.live ? await tramLife({ rest, group, tram, hours: H, keep, night, n: u.n, light: lit(nearest(-14, -72)) }) : null;
  // (A plane's light over the hills, after dark: one white that stays on, one red that winks. corner-plane.ts.)
  const plane = new THREE.Group();
  const planeRed = dots(planeLamps()[1], keep, u.t);
  plane.add(dots(planeLamps()[0], keep, u.t), planeRed);
  group.add(plane);
  /** Where the tram is at a moment (feet along the lane from its stop), or null while it is away: 50 seconds a round, 8 of them standing. */
  const tramAt = (t: number): number | null => {
    const p = ((t % 50) + 50) % 50;
    if (p < 22) return null;
    if (p < 34) return -210 * ((34 - p) / 12) ** 2;
    if (p < 42) return 0;
    return 170 * ((p - 42) / 8) ** 2;
  };
  const glows = whenDark(dots(halos, keep, u.t));
  dark9.push(glows);
  group.add(glows);
  await rest();
  // The lighthouse's lamp goes round: two long beams, one behind the other.
  const sweep = new THREE.Group();
  sweep.position.set(...shore.lamp);
  if (!o.lite) {
    sweep.add(air([{ from: [0, 0, 0], to: [900, -6, 0], r0: 3, r1: 70, c: c3(0.5, 0.42, 0.24) }, { from: [0, 0, 0], to: [-900, -6, 0], r0: 3, r1: 70, c: c3(0.5, 0.42, 0.24) }]));
    group.add(sweep);
  }
  const shafts = beams.length && !o.lite ? air(beams) : null;
  if (shafts) group.add(shafts);

  await rest();
  // Light for the full players: the low sun and the sky, or the nearest lamp and the night.
  const key = new THREE.DirectionalLight("#ffe2b4", DAY.key), fill = new THREE.HemisphereLight("#cfe0ff", "#b08a6a", 1.25), back = new THREE.DirectionalLight("#ffd6a0", 0.8);
  key.userData["key"] = true;
  {
    const [sunC, lampC, skyD, skyN, lowD, lowN, backD, backN] = ["#ffe2b4", "#ffc58a", "#cfe0ff", "#5f7fc0", "#b08a6a", "#3a2a30", "#ffd6a0", "#7fa0e0"].map((c) => new THREE.Color(c)) as [THREE.Color, THREE.Color, THREE.Color, THREE.Color, THREE.Color, THREE.Color, THREE.Color, THREE.Color];
    // (The sun moves over to the lamp while neither shines.)
    tells.push((l) => {
      const sun = l.n < 0.5, tint = new THREE.Color(...l.tint);
      if (sun) key.position.set(SUN[0] * 40, SUN[1] * 40, SUN[2] * 40), key.color.copy(sunC).multiply(tint);
      else key.position.set(-9, 12, -24), key.color.copy(lampC);
      key.intensity = sun ? DAY.key * Math.min(1, (0.5 - l.n) / 0.35) : 2.4 * Math.min(1, (l.n - 0.5) / 0.4);
      fill.color.copy(skyD).multiply(new THREE.Color(...shadeTint(l))).lerp(skyN, l.n);
      fill.groundColor.copy(lowD).multiply(tint).lerp(lowN, l.n);
      fill.intensity = 1.25 - 0.5 * l.n;
      back.color.copy(backD).multiply(tint).lerp(backN, l.n);
      back.intensity = 0.8 + 0.1 * l.n;
    });
  }
  // ── who comes and goes with the hour (comings.ts) ──
  const comings = new Comings(), stood: [number, number][] = [];
  let kids = !night;
  const restand = () => {
    stood.splice(0, stood.length, ...(kids ? life.sits : []), ...Object.values(MORE_AT).map(([x, , z]): [number, number] => [x, z]), ...cast.map((c): [number, number] => [c.x, c.z]), ...spots.filter((q) => q.pose !== "walk" && q.pose !== "carry" && out(q)).map((q): [number, number] => [q.x, q.z]));
    stands = stood.map(([x, z]) => ({ x, z, r: WIDE }));
  };
  if (o.live) {
    const placeOf = (sp: Spot): V3 => {
      const k = goerSpot.indexOf(spots.indexOf(sp)), w = k < 0 ? null : goers.all[k];
      return w ? [w.px, sp.y ?? 0, w.pz] : [sp.x, sp.y ?? 0, sp.z];
    };
    for (const id of new Set([...day, ...late].map(([who]) => who))) {
      const both = spots.filter((q) => q.look.id === id && q.night !== undefined);
      comings.add({
        at: () => both.map(placeOf),
        turn: (dark) => {
          for (const sp of both) isOut.set(sp, sp.night === dark), (swaps[spots.indexOf(sp)]!.away = sp.night !== dark), hourly.get(sp)?.(sp.night === dark), foot(spots.indexOf(sp), placeOf(sp)[0], placeOf(sp)[2], sp.night === dark);
          restand();
        },
      }, night);
    }
    comings.add({ at: () => life.sits.map(([x, z]): V3 => [x, 0, z]), want: (dark) => dark || weather.fall.value > 0.3 || (!kids && weather.soak.value > 0.1), turn: (dark) => ((kids = !dark), life.kids?.(kids), restand()) }, night);
    comings.add({ at: () => [], busy: () => !!life.porter?.out(), turn: (dark) => life.porter?.here(!dark) }, night);
    life.kids?.(kids), life.porter?.here(!night);
  }
  restand();
  const dry: Corner["dry"] = { more: () => [] }, open = spots.filter((c) => (c.y ?? 0) < 2 && OPEN.some(([x, z]) => Math.hypot(c.x - x, c.z - z) < 1)).map((c): Under => ({ x: c.x, y: c.y ?? 0, z: c.z, turn: c.turn, size: c.look.size }));
  const rains = o.live ? shower(group, keep, 32, () => [...open, ...ofWalkers(goers.all, (k) => spots[goerSpot[k]!]?.y ?? 0), ...dry.more()]) : null;
  // (try=shadow: a soft dark oval under whoever walks.)
  const under9 = o.live && TRY.has("shadow") ? new WalkShade(32, keep, daylight.n) : null;
  if (under9) group.add(under9.mesh);
  back.position.set(8, 6, 12);
  const HOURS_AT: Corner["hours"] = {
    "city-dad": [[-6.5, 0, -36, 0.9], [4.5, 0, -44, -0.9]],
    "city-renata": [[-18.4, 0.5, -4.6, R], [QUEUE.renata[0], 0, QUEUE.renata[1], -R]],
    "city-moe": [[-14.9, 0.5, -4.4, -R + 0.5], [QUEUE.moe[0], 0, QUEUE.moe[1], R]],
    "city-pell": [[9.4, 0, -22, 0.12], [PELL_NIGHT, 0, -30, 0.12]],
  };
  const YOU: [[number, number, number, number], [number, number, number, number]] = [[-2.6, 0, 17, Math.PI - 0.5], [3, 0, 19, Math.PI + 0.2]];
  const JUNIE: [[number, number, number, number], [number, number, number, number]] = [[-7.4, 0, 11.5, 0.72], [-1.6, 0, 13, 0.6]];
  tells.push((l) => {
    for (const d of dark9) d.visible = l.lamps > 0.002;
  });
  const told = (l: DayLook) => tells.forEach((f) => f(l));
  daylight.told.add(told);
  keep({ dispose: () => void daylight.told.delete(told) });
  told(daylight.look);
  return {
    group,
    lights: [key, fill, back],
    about,
    dry,
    comings,
    strollers: goers,
    walkers: (t) => [
      ...goers.at(),
      ...life.movers(t),
      ...(riders?.movers(t) ?? []),
    ],
    tick(t) {
      if (shafts) shafts.visible = FINE.beams && daylight.lamps.value > 0.002;
      u.t.value = t;
      goers.step(t);
      rains?.(t);
      under9?.tick(ofWalkers(goers.all, (k) => spots[goerSpot[k]!]?.y ?? 0));
      for (const [k, { px: x, pz: z, away }] of goers.all.entries()) {
        if (away) continue;
        foot(goerSpot[k]!, x, z, true);
      }
      sweep.rotation.y = t * 0.5;
      // The ferry: ninety seconds from shore to shore and back. The buoy: red, one second in three (by day its lamp is just a red ball).
      ferry.position.x = ferryAt(t).x;
      buoy.visible = u.n.value < 0.5 || buoyOn(t);
      const pl = u.n.value > 0.6 ? planeAt(t) : null;
      plane.visible = !!pl;
      if (pl) plane.position.set(...pl);
      planeRed.visible = planeWinks(t);
      // The neon: three short drop-outs every seven seconds.
      const nb = ((t % 7) + 7) % 7;
      neon.visible = !((nb > 5 && nb < 5.07) || (nb > 5.2 && nb < 5.3) || (nb > 5.5 && nb < 5.85));
      // The door: out in a second, held two, back in a second, every nineteen.
      const dp = ((t % 19) + 19) % 19;
      const open = Math.min(1, Math.max(0, Math.min(dp - 12, 16 - dp)));
      leaf.rotation.y = 1.25 * open * open * (3 - 2 * open);
      // The gulls: eighteen seconds on the ground, seven in the air.
      const gs = Math.min(1, Math.max(0, ((((t % 26) + 26) % 26) - 18) / 7));
      const ga = gs * TAU;
      gulls.position.set(FLOCK[0] + 15 * Math.sin(ga), FLOCK[1] + 16 * Math.sin(Math.PI * gs) ** 0.8, FLOCK[2] - 15 * (1 - Math.cos(ga)));
      gulls.rotation.set(0, Math.atan2(Math.cos(ga), -Math.sin(ga)), gs > 0 && gs < 1 ? 0.3 * Math.sin(Math.PI * gs) : 0);
      // (Wings out and beating in the air only: folded ones squeezed toward the middle of the flock stood about on their own as grey shards.)
      const up2 = gs > 0 && gs < 1;
      gulls.children[1]!.visible = up2;
      if (up2) (gulls.userData["beat"] as (t: number) => void)(t);
      const dx = tramAt(t);
      tram.visible = dx !== null;
      tram.position.x = dx ?? 0;
      life.tick(t);
      riders?.tick(t);
      for (const p of crowds) p.tick(t, 0.05, 0);
    },
    spots: {
      // (Held upright the phone sees a narrower street: you and Junie stand nearer its middle.)
      you: YOU[o.upright ? 1 : 0],
      "city-lou": [16.4, 0.5, 2, -R],
      "city-dee": [QUEUE.dee[0], 0.5, QUEUE.dee[1], R],
      "city-amos": [28.2, 0.5, -41.5, R],
      "city-junie": JUNIE[o.upright ? 1 : 0],
      // (After dark the store is shut and quiet: Renata and Moe stand in the queue at Lou's, Dad comes home the other way.)
      ...Object.fromEntries(Object.entries(HOURS_AT).map(([id, at]) => [id, [...at[night ? 1 : 0]]])),
      ...MORE_AT,
    },
    hours: HOURS_AT,
    both: { you: YOU, "city-junie": JUNIE },
    looks: night ? { "city-dad": 45 } : { "city-dad": -47, "city-pell": -36, "city-moe": 75 },
    counts: { people: cast.length + Object.keys(MORE_AT).length + spots.length, wallsUsed: sheet.used, cutsUsed: holes.used },
    swaps,
    stood,
  };
}

/**
 * The dark a full player throws on the ground: long and away from the sun by day, round under a lamp at night. Both lie in the one shape, each with its own strength, so that
 * the one can go as the other comes and it is still one draw for everybody (fewer.ts).
 */
export function shadowOf(x: number, z: number, night: boolean, keep: Keep, y = 0): THREE.Mesh {
  const s = new THREE.Vector3(...SUN).normalize(), len = 6.2 / Math.tan(Math.asin(s.y));
  const round = new THREE.PlaneGeometry(3.4, 3.4).rotateX(-Math.PI / 2), long = new THREE.PlaneGeometry(2.6, len).rotateX(-Math.PI / 2).translate(0, 0, -len / 2 + 0.8).rotateY(Math.atan2(s.x, s.z));
  const g = keep(new THREE.BufferGeometry()), put = (name: string, k: number) => g.setAttribute(name, new THREE.Float32BufferAttribute([round, long].flatMap((o) => [...o.getAttribute(name).array]), k));
  put("position", 3), put("uv", 2);
  g.setAttribute("aLate", new THREE.Float32BufferAttribute([1, 1, 1, 1, 0, 0, 0, 0], 1));
  g.setIndex([...round.getIndex()!.array, ...[...long.getIndex()!.array].map((i) => i + 4)]);
  const much = { value: new THREE.Vector2() };
  const m = keep(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { map: { value: softDot(keep) }, much },
      vertexShader: `attribute float aLate; uniform vec2 much; varying vec2 vUv; varying float vA;
      void main() { vUv = uv; vA = mix(much.x, much.y, aLate); vec4 p = vec4(position, 1.0);
        #ifdef USE_INSTANCING
        p = instanceMatrix * p;
        #endif
        gl_Position = projectionMatrix * modelViewMatrix * p; }`,
      fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying float vA; void main() { gl_FragColor = vec4(vec3(0.002, 0.003, 0.008), texture2D(map, vUv).a * vA); }`,
    }),
  );
  const mesh = new THREE.Mesh(g, m);
  mesh.userData["shade"] = true;
  mesh.renderOrder = -1;
  mesh.position.set(x, y + 0.06, z);
  const tell = (l: DayLook) => void much.value.set(0.5 * l.sun ** 0.5 * (1 - l.n), 0.55 * l.n);
  tell(plain(night));
  // (The town's day moves them all; where nothing moves the hour they stay as they are.)
  daylight.told.add(tell);
  keep({ dispose: () => void daylight.told.delete(tell) });
  return mesh;
}
