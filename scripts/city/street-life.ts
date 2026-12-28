/**
 * City · the small stories of Coral Street, drawn (life.ts has them as numbers): by day a man with a hand truck brings three crates to Lou's, and two kids
 * draw on the road with chalk; the man between two songs has his guitar and an open case. Five draws by day at most, none more by night.
 */
import { goesWith } from "./ghost";
import * as THREE from "three";
import { at, col, type Keep, type PeopleLight } from "@/components/park/courts/kit";
import { chalkAt, DROP, PICTURE, porterAt } from "./life";
import { Patience } from "./strollers";
import { CityFigures, strideOf, type Spot } from "./figures";
import { Hours, Twin, type V3 } from "./corner-kit";
import { FIGURES, type FigureLook } from "./people";

const like = (id: string, o: Partial<FigureLook>): FigureLook => ({ ...FIGURES.find((f) => f.id === id)!, ...o });
const PORTER = like("shopkeeper", { id: "porter", head: "cap", size: 1, shirt: "#a5533c", second: "#f3e6cc", legs: "#27324f" });
const KIDS = [like("twin-a", { id: "chalk-a", size: 0.64, shirt: "#f0b84a", legs: "#4a6f9e" }), like("twin-b", { id: "chalk-b", size: 0.7, shirt: "#e8735a", legs: "#1f8f95", skin: "#e5bb9d", hair: "#94693a" })];

/** What they draw: the sun over the bay, a ball, a star, a boat. Every stroke is painted with the moment it is drawn (red), which of three chalks (blue), and grain (alpha). */
function chalk(keep: Keep): THREE.Texture {
  const N = 512, cv = Object.assign(document.createElement("canvas"), { width: N, height: N }), g = cv.getContext("2d")!;
  const strokes: { c: 0 | 1 | 2; p: [number, number][] }[] = [];
  const arc = (c: 0 | 1 | 2, x: number, y: number, r: number, a: number, b: number, n = 26, sy = 1) => strokes.push({ c, p: Array.from({ length: n + 1 }, (_, k) => [x + r * Math.cos(a + ((b - a) * k) / n), y + r * sy * Math.sin(a + ((b - a) * k) / n)]) });
  const line = (c: 0 | 1 | 2, ...p: [number, number][]) => strokes.push({ c, p });
  const T = Math.PI * 2;
  arc(1, 150, 150, 62, 0, T);
  for (let k = 0; k < 9; k++) line(1, [150 + 78 * Math.cos((k / 9) * T), 150 + 78 * Math.sin((k / 9) * T)], [150 + 116 * Math.cos((k / 9) * T), 150 + 116 * Math.sin((k / 9) * T)]);
  arc(1, 128, 140, 5, 0, T, 8), arc(1, 172, 140, 5, 0, T, 8), arc(1, 150, 156, 28, 0.4, 2.74, 12);
  arc(2, 366, 168, 78, 0, T), line(2, [288, 168], [444, 168]), line(2, [366, 90], [366, 246]);
  arc(2, 262, 168, 60, -0.75, 0.75, 14), arc(2, 470, 168, 60, 2.39, 3.89, 14);
  for (let k = 0; k < 3; k++) strokes.push({ c: 0, p: Array.from({ length: 40 }, (_, i) => [30 + i * 11.6, 330 + k * 34 + 9 * Math.sin(i * 0.8 + k)]) });
  line(0, [120, 316], [200, 316], [184, 344], [138, 344], [120, 316]), line(0, [160, 316], [160, 250], [204, 304], [160, 304]);
  line(1, ...Array.from({ length: 11 }, (_, k): [number, number] => { const r = k % 2 ? 18 : 44, a = -Math.PI / 2 + (k / 10) * T; return [398 + r * Math.cos(a), 302 + r * Math.sin(a)]; }));
  line(0, [60, 478], [60, 440], [88, 440], [92, 458], [60, 458], [94, 460], [94, 478], [60, 478]);
  line(2, [116, 478], [116, 440], [144, 440], [148, 458], [116, 458], [150, 460], [150, 478], [116, 478]);
  const long = strokes.map((s) => s.p.slice(1).reduce((a, q, i) => a + Math.hypot(q[0] - s.p[i]![0], q[1] - s.p[i]![1]), 0) + 26), all = long.reduce((a, b) => a + b, 0);
  let done = 0;
  g.lineCap = g.lineJoin = "round";
  strokes.forEach((s, k) => {
    let d = done;
    for (let i = 1; i < s.p.length; i++) {
      const [a, b] = [s.p[i - 1]!, s.p[i]!], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(l / 9));
      for (let j = 0; j < n; j++) {
        const at_ = (u: number) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u] as const, [x0, y0] = at_(j / n), [x1, y1] = at_((j + 1) / n);
        g.strokeStyle = `rgb(${Math.round(((d + (l * j) / n) / all) * 250)}, 255, ${s.c * 100})`;
        g.lineWidth = 15 + 3 * Math.sin(d * 0.05 + j);
        g.beginPath(), g.moveTo(x0, y0), g.lineTo(x1, y1), g.stroke();
      }
      d += l;
    }
    done += long[k]!;
  });
  const map = keep(new THREE.CanvasTexture(cv));
  map.minFilter = map.magFilter = THREE.LinearFilter;
  map.generateMipmaps = false;
  return map;
}

export interface StreetLife {
  tick(t: number): void;
  /** Whoever of it moves about, to be walked round. */
  movers(t: number): [number, number][];
  /** Who sits there. */
  sits: [number, number][];
  /** By day they are here, after dark they have gone home: the kids with their picture, and the man with his truck once his round is over. */
  kids?(here: boolean): void;
  porter?: { here(on: boolean): void; out(): boolean };
}
export async function streetLife(o: { rest?: () => Promise<void> | void; group: THREE.Group; hours: Hours; keep: Keep; night: boolean; stays?: boolean; n: { value: number }; light: PeopleLight; still: Twin; soft: (x: number, z: number) => THREE.Mesh }): Promise<StreetLife> {
  const { group, keep, night, n } = o;
  const [steel, wood, wood2, red, dark, gold] = ["#c9cdd2", "#b98a55", "#9a6f42", "#c8423a", "#20242c", "#f0b84a"].map((c) => col(c)) as [THREE.Color, THREE.Color, THREE.Color, THREE.Color, THREE.Color, THREE.Color];
  const box = (T: Twin, w: number, h: number, d: number, x: number, y: number, z: number, c: THREE.Color) => T.add(new THREE.BoxGeometry(w, h, d), c, at(x, y, z));
  const pole = (T: Twin, a: V3, b: V3, r: number, c: THREE.Color) => {
    const [p, q] = [new THREE.Vector3(...a), new THREE.Vector3(...b)], g = new THREE.CylinderGeometry(r, r, p.distanceTo(q), 5);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.clone().sub(p).normalize()));
    T.add(g, c, at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2));
  };
  // The guitar across his lap, the case open in front of him with what people threw in.
  {
    const T = o.still, [x, z] = [-14.7, -59.9];
    T.add(new THREE.CylinderGeometry(0.62, 0.62, 0.3, 14).rotateX(Math.PI / 2), wood, at(x - 0.1, 2.6, z + 0.55));
    T.add(new THREE.CylinderGeometry(0.45, 0.45, 0.3, 14).rotateX(Math.PI / 2), wood, at(x + 0.45, 2.85, z + 0.55));
    T.add(new THREE.CylinderGeometry(0.17, 0.17, 0.32, 10).rotateX(Math.PI / 2), dark, at(x + 0.12, 2.7, z + 0.56));
    pole(T, [x + 0.6, 2.92, z + 0.6], [x + 2.1, 3.65, z + 0.6], 0.09, wood2);
    box(T, 2.7, 0.14, 1.1, x + 0.1, 0.6, z + 2.6, dark), box(T, 2.5, 0.05, 0.9, x + 0.1, 0.69, z + 2.6, red), box(T, 2.7, 0.9, 0.12, x + 0.1, 1.0, z + 2.0, dark);
    for (const [a, b] of [[-0.6, 0.1], [-0.2, -0.2], [0.3, 0.2], [0.8, -0.1], [0.5, 0.05]] as const) T.add(new THREE.CylinderGeometry(0.09, 0.09, 0.04, 7), gold, at(x + a, 0.74, z + 2.6 + b));
  }
  if (night && !o.stays) return { tick() {}, movers: () => [], sits: [] };

  // ── the kids and their picture ───────────────────────────────────────────
  const { x: px, z: pz, size } = PICTURE;
  const spots: Spot[] = [
    { look: PORTER, x: 0, z: 0, turn: 0, pose: "push" },
    { look: KIDS[0]!, x: px - size * 0.56, y: 0, z: pz + 0.6, turn: Math.PI / 2 + 0.2, pose: "sitG" },
    { look: KIDS[1]!, x: px + size * 0.5, y: 0, z: pz - 1.8, turn: -Math.PI / 2 + 0.5, pose: "sitG" },
  ];
  const figs = await CityFigures.of(spots, o.light, keep, false, true, o.rest ?? (() => undefined));
  group.add(figs.group);
  const softs: THREE.Mesh[] = [];
  let [kids, works] = [true, true];
  spots.slice(1).forEach((s, i) => (figs.walker(i + 1, s.x, s.z, s.turn, -1), group.add((softs[i] = o.soft(s.x, s.z)))));
  const u = { map: { value: chalk(keep) }, k: { value: 0 }, much: { value: 1 } };
  const art = new THREE.Mesh(
    keep(new THREE.PlaneGeometry(size, size)),
    keep(new THREE.ShaderMaterial({
      uniforms: u, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      vertexShader: "varying vec2 v; void main() { v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      // (Chalk is on the tops of the grains only.)
      fragmentShader: `uniform sampler2D map; uniform float k; uniform float much; varying vec2 v;
        float h(vec2 p) { return fract(sin(dot(p, vec2(12.9, 78.2))) * 43758.5); }
        void main() { vec4 s = texture2D(map, v); if (s.a < 0.3 || s.r / max(s.a, 0.01) > k) discard;
          vec3 c = s.b < 0.2 ? vec3(1.15, 1.25, 1.35) : s.b < 0.6 ? vec3(1.6, 1.2, 0.35) : vec3(1.6, 0.62, 0.42);
          gl_FragColor = vec4(c, s.a * much * (0.62 + 0.38 * h(floor(v * 190.0)))); }`,
    })),
  );
  art.rotation.x = -Math.PI / 2;
  art.position.set(px, 0.06, pz);
  group.add(art);

  // ── the man, his truck, the crates ───────────────────────────────────────
  // (Built standing, its wheels at 0, the man behind it at -z; it is tipped about the axle.)
  const T = new Twin(o.hours);
  for (const s of [-1, 1]) T.add(new THREE.CylinderGeometry(0.42, 0.42, 0.18, 12).rotateZ(Math.PI / 2), dark, at(s * 0.72, 0.42, 0)), pole(T, [s * 0.5, 0.3, 0.12], [s * 0.5, 4.3, 0.12], 0.07, red), pole(T, [s * 0.5, 4.3, 0.12], [s * 0.5, 4.5, -0.45], 0.07, dark);
  for (const y of [1.2, 2.2, 3.2]) pole(T, [-0.5, y, 0.12], [0.5, y, 0.12], 0.05, red);
  box(T, 1.5, 0.08, 1.2, 0, 0.1, 0.75, steel);
  const crate = (C: Twin, x: number, y: number, z: number, fill: THREE.Color) => {
    for (const [i, c] of [[0, wood], [1, wood2], [2, wood]] as const) box(C, 1.5, 0.3, 1.15, x, y + 0.18 + i * 0.34, z, c);
    for (let k = 0; k < 6; k++) C.add(new THREE.IcosahedronGeometry(0.24, 0), fill, at(x - 0.45 + (k % 3) * 0.45, y + 1.05, z - 0.25 + Math.floor(k / 3) * 0.5));
  };
  const fills = [col("#7fb04a"), col("#f0b84a"), col("#7fb04a")];
  const load = new Twin(o.hours), left = new Twin(o.hours);
  fills.forEach((f, i) => crate(load, 0, 0.15 + i * 1.08, 0.78, f));
  crate(left, 0, 0, 0, fills[0]!), crate(left, 0.1, 1.08, 0.05, fills[1]!), crate(left, -0.2, 0, 1.5, fills[2]!);
  const rig = new THREE.Group(), body = new THREE.Group(), [truck, on, down] = [T, load, left].map((q) => q.mesh(keep, n)) as [THREE.Mesh, THREE.Mesh, THREE.Mesh];
  body.add(truck, on), rig.add(body), group.add(rig, down);
  // (Truck and man go together when they come before the camera: ghost.ts.)
  const with_ = goesWith(rig);
  // (He walks off with it: where it is built is nobody's wall, solids.ts.)
  rig.userData["moves"] = true;
  down.position.set(DROP.x, DROP.y, DROP.z);
  const shade = o.soft(0, 0);
  group.add(shade);
  const step = strideOf(PORTER);
  // (With somebody in his way he waits: the truck is ahead of him.)
  const porter = new Patience(porterAt, 2.4);
  return {
    tick(t) {
      const c = chalkAt(t), p = works ? porterAt(porter.time(t)) : null;
      u.k.value = c.drawn * 0.985, u.much.value = 0.92 * c.strong;
      art.visible = kids && c.strong > 0.01;
      rig.visible = shade.visible = !!p;
      down.visible = !!p?.set;
      if (!p) return void figs.walker(0, 0, 900, 0, -1);
      figs.walker(0, p.x, p.z, p.turn, p.gone / step, p.how);
      figs.lift(0, p.y);
      const [s, k] = [Math.sin(p.turn), Math.cos(p.turn)];
      with_(p.x, p.z);
      rig.position.set(p.x + s * 1.75, p.y, p.z + k * 1.75);
      rig.rotation.y = p.turn;
      body.rotation.x = -0.42 * p.tip;
      on.visible = p.on;
      shade.position.set(p.x + s * 0.6, p.y + 0.05, p.z + k * 0.6);
    },
    movers() {
      const p = works ? porterAt(porter.now) : null;
      return p ? [[p.x, p.z], [p.x + Math.sin(p.turn) * 1.9, p.z + Math.cos(p.turn) * 1.9]] : [];
    },
    sits: spots.slice(1).map((s) => [s.x, s.z]),
    kids(here) {
      kids = here;
      for (const [i, s] of softs.entries()) (s.visible = here), figs.here(i + 1, here);
    },
    porter: { here: (on) => void (works = on), out: () => works && !!porterAt(porter.now) },
  };
}
