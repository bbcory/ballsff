/**
 * Draws Gameday's team pictures: each football team's helmet and each basketball team's ball, lit like a
 * product shot, on nothing. Runs in a page from the dev server; portraits.py drives it and saves the files.
 * Team "x" is the opponent nobody has met yet: black with a gold cage (or gold seams).
 */
import * as THREE from "three";
import { APP_TEAMS } from "../../src/lib/rebuild/app-teams";

const srgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
const lum = (hex: string) => {
  const [r, g, b] = srgb(hex);
  return 0.299 * r + 0.587 * g + 0.114 * b;
};
const mix = (a: string, b: string, k: number) => {
  const [x, y] = [srgb(a), srgb(b)];
  return `#${x.map((v, i) => Math.round((v + (y[i]! - v) * k) * 255).toString(16).padStart(2, "0")).join("")}`;
};
const font = () => getComputedStyle(document.documentElement).getPropertyValue("--font-display").trim();
const GOLD = "#d6b25e";
/** What each team's helmet really is: shell, stripe, cage. */
const SHELL: Record<string, [string, string, string]> = {
  ARI: ["#f1f2f4", "#f1f2f4", "#c9ced6"], ATL: ["#101114", "#101114", "#15161a"], BAL: ["#121118", "#241773", "#17161f"], BUF: ["#f1f2f4", "#c60c30", "#f1f2f4"], CAR: ["#a9b0b6", "#101820", "#101114"], CHI: ["#0b162a", "#0b162a", "#0b162a"],
  CIN: ["#fb4f14", "#101114", "#101114"], CLE: ["#ff3c00", "#f1f2f4", "#5a3320"], DAL: ["#b3bac0", "#041e42", "#8d959d"], DEN: ["#fb4f14", "#0a2343", "#0a2343"], DET: ["#aeb5ba", "#0076b6", "#0076b6"], GB: ["#ffb612", "#f1f2f4", "#203731"],
  HOU: ["#03202f", "#03202f", "#03202f"], IND: ["#f1f2f4", "#003a70", "#9aa2aa"], JAX: ["#101114", "#101114", "#101114"], KC: ["#e31837", "#e31837", "#f1f2f4"], LA: ["#0b3fa8", "#ffc21a", "#0b3fa8"], LAC: ["#f1f2f4", "#ffc20e", "#0080c6"],
  LV: ["#a5acaf", "#101114", "#9ba2a6"], MIA: ["#f1f2f4", "#008e97", "#f1f2f4"], MIN: ["#4f2683", "#4f2683", "#17131f"], NE: ["#aab2b8", "#0a2342", "#c60c30"], NO: ["#c9b382", "#101114", "#101114"], NYG: ["#0b2265", "#a71930", "#8f979f"],
  NYJ: ["#115740", "#f1f2f4", "#101114"], PHI: ["#00404a", "#00404a", "#101114"], PIT: ["#101114", "#ffb612", "#101114"], SEA: ["#0a2240", "#69be28", "#0a2240"], SF: ["#b3995d", "#aa0000", "#8f979f"], TB: ["#4a433d", "#4a433d", "#101114"],
  TEN: ["#f1f2f4", "#0c2340", "#f1f2f4"], WAS: ["#5a1414", "#ffb612", "#ffb612"], WSH: ["#5a1414", "#ffb612", "#ffb612"],
};

let R: THREE.WebGLRenderer | null = null;
let env: THREE.Texture | null = null;
/** Strip lights in a black room: what a hard shell reflects is most of what makes it look real. */
function room(): THREE.Scene {
  const s = new THREE.Scene();
  s.background = new THREE.Color(0x030304);
  const panel = (w: number, h: number, x: number, y: number, z: number, k: number, c = 0xffffff) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  panel(5, 1.1, 0, 6, 2.2, 15);
  panel(1, 6, -6, 1.5, -1.5, 13, 0xfff2dc);
  panel(1, 6, 6, 1.5, -1.5, 13, 0xe2ebff);
  panel(2.6, 0.5, -3.4, 3, 5, 6);
  panel(2.6, 0.5, 3.4, 3, 5, 6);
  panel(12, 12, 0, -6, 0, 0.05, 0x8899bb);
  return s;
}
function studio(px: number) {
  if (!R) {
    R = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    R.toneMapping = THREE.ACESFilmicToneMapping;
    R.toneMappingExposure = 1.05;
    R.shadowMap.enabled = true;
    R.shadowMap.type = THREE.PCFSoftShadowMap;
    const pm = new THREE.PMREMGenerator(R);
    env = pm.fromScene(room(), 0.015).texture;
  }
  R.setSize(px, px, false);
  R.setClearColor(0, 0);
  const scene = new THREE.Scene();
  scene.environment = env;
  const light = (c: number, i: number, x: number, y: number, z: number, cast = false) => {
    const l = new THREE.DirectionalLight(c, i);
    l.position.set(x, y, z);
    if (cast) {
      l.castShadow = true;
      l.shadow.mapSize.set(2048, 2048);
      Object.assign(l.shadow.camera, { left: -1.6, right: 1.6, top: 1.6, bottom: -1.6, near: 0.1, far: 12 });
      l.shadow.bias = -0.0008;
      l.shadow.normalBias = 0.015;
      l.shadow.radius = 6;
    }
    scene.add(l);
  };
  return { R, scene, light };
}

// ---------------------------------------------------------------- helmet

const ss = (x: number, lo: number, hi: number) => {
  const u = Math.max(0, Math.min(1, (x - lo) / (hi - lo)));
  return u * u * (3 - 2 * u);
};
const HR = [0.84, 0.93, 1.02] as const;
/** The edge of the shell at each angle round the head (0 = the face), as an elevation. */
const hem = (a: number) => {
  const k = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
  return 0.36 - ss(k, 0.6, 0.86) * 0.5 - ss(k, 0.74, 1.0) * 0.86 + ss(k, 1.5, 2.3) * 0.3;
};
function at(a: number, el: number, grow = 1): [number, number, number] {
  const [ce, se] = [Math.cos(el), Math.sin(el)];
  const back = 1 + 0.09 * Math.max(0, -Math.cos(a)) * ce;
  const k = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
  // Jaw flaps run forward and in; the crown is a little flat on top.
  const low = Math.max(0, -se);
  const jaw = low * Math.exp(-(((k - 1.0) / 0.5) ** 2));
  const wide = 1 - 0.1 * low;
  // A ridge either side of the middle.
  const ridge = 1 + 0.018 * Math.exp(-(((Math.abs(Math.sin(a) * ce) - 0.3) / 0.07) ** 2)) * Math.max(0, se);
  return [Math.sin(a) * ce * HR[0] * wide * grow * ridge, se * HR[1] * grow * ridge, (Math.cos(a) * ce * HR[2] * back + jaw * 0.24) * grow];
}
function shell(grow = 1): THREE.BufferGeometry {
  const [NA, NE] = [220, 90];
  const [pos, uv, idx]: [number[], number[], number[]] = [[], [], []];
  for (let i = 0; i <= NE; i++)
    for (let k = 0; k <= NA; k++) {
      const a = (k / NA) * Math.PI * 2 - Math.PI;
      const el = Math.PI / 2 + (hem(a) - Math.PI / 2) * (i / NE);
      pos.push(...at(a, el, grow));
      uv.push(k / NA, 0.5 + el / Math.PI);
    }
  for (let i = 0; i < NE; i++)
    for (let k = 0; k < NA; k++) {
      const [p, q] = [i * (NA + 1) + k, (i + 1) * (NA + 1) + k];
      idx.push(p, q, p + 1, p + 1, q, q + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
class Loop extends THREE.Curve<THREE.Vector3> {
  constructor(private f: (t: number) => [number, number, number]) {
    super();
  }
  override getPoint(t: number, out = new THREE.Vector3()) {
    return out.set(...this.f(t));
  }
}
function paint(base: string, stripe: string, side: string, mark: string, ink: string, edge: string): THREE.CanvasTexture {
  const [W, H] = [4096, 2048];
  const cv = Object.assign(document.createElement("canvas"), { width: W, height: H });
  const c = cv.getContext("2d")!;
  c.fillStyle = base;
  c.fillRect(0, 0, W, H);
  // Front to back over the crown, the same width all the way.
  const band = (from: number, to: number, col: string) => {
    c.fillStyle = col;
    for (let y = 0; y < H; y++) {
      const r = Math.max(0.0001, Math.cos((1 - y / H - 0.5) * Math.PI) * HR[0]);
      const a = (v: number) => (Math.asin(Math.min(1, v / r)) / (Math.PI * 2)) * W;
      for (const m of [0, W / 2, W]) for (const s of [-1, 1]) {
        const [x0, x1] = [a(from), a(to)];
        c.fillRect(Math.min(m + s * x0, m + s * x1), y, Math.abs(x1 - x0) + 1, 1);
      }
    }
  };
  band(0, 0.085, stripe);
  band(0.105, 0.14, side);
  c.font = `800 370px ${font()}`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.lineJoin = "round";
  for (const s of [-1, 1]) {
    c.save();
    c.translate(W / 2 + s * W * 0.222, H * 0.46);
    c.scale(Math.min(1.05, 400 / Math.max(1, c.measureText(mark).width)), 1);
    c.lineWidth = 46;
    c.strokeStyle = edge;
    c.strokeText(mark, 0, 0);
    c.fillStyle = ink;
    c.fillText(mark, 0, 0);
    c.restore();
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16;
  return t;
}

export function helmet(i: number, dir: 1 | -1, px: number): string {
  const t = APP_TEAMS.nfl[i];
  const { R, scene, light } = studio(px);
  let [base, stripe, cage, side, ink, edge] = ["#0b0b0e", "#0b0b0e", GOLD, GOLD, GOLD, "#0b0b0e"];
  if (t) {
    [base, stripe, cage] = SHELL[t.ab] ?? [t.c, t.c2, t.c2];
    side = base === stripe ? base : lum(base) > 0.55 ? (lum(stripe) < 0.3 ? "#f1f2f4" : "#15171c") : "#f1f2f4";
    // Letters in whichever team color stands out from the shell, with the other round the edge.
    const two = [t.c, t.c2].sort((x, y) => Math.abs(lum(y) - lum(base)) - Math.abs(lum(x) - lum(base)));
    ink = Math.abs(lum(two[0]!) - lum(base)) > 0.3 ? two[0]! : lum(base) > 0.5 ? "#101217" : "#ffffff";
    edge = lum(ink) > 0.5 ? mix(base, "#000000", 0.65) : "#ffffff";
  }
  light(0xfff4e2, 2.4, dir * 2.2, 3.4, 3.6, true);
  light(0xffffff, 7, -dir * 3.4, 2.2, -2.8);
  light(0xdfe8ff, 6, dir * 3.6, 2.4, -2.8);
  const root = new THREE.Group();
  const add = (g: THREE.BufferGeometry, m: THREE.Material) => {
    const x = new THREE.Mesh(g, m);
    x.castShadow = x.receiveShadow = true;
    root.add(x);
    return x;
  };
  const tube = (pts: [number, number, number][], r: number, m: THREE.Material) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 90, r, 14), m);
  add(shell(), new THREE.MeshPhysicalMaterial({ map: paint(base, stripe, side, t?.ab ?? "", ink, edge), roughness: t ? 0.3 : 0.2, metalness: t ? 0.1 : 0.35, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 0.95 }));
  const pad = new THREE.MeshStandardMaterial({ color: 0x0a0a0d, roughness: 0.85, side: THREE.DoubleSide, envMapIntensity: 0.4 });
  add(shell(0.955), pad);
  // Rubber round the edge.
  add(new THREE.TubeGeometry(new Loop((u) => at(u * Math.PI * 2, hem(u * Math.PI * 2), 0.982)), 360, 0.027, 12, true), new THREE.MeshStandardMaterial({ color: 0x101114, roughness: 0.55 }));
  // Cheek pads and a dark head inside.
  for (const s of [-1, 1]) {
    const p = add(new THREE.SphereGeometry(1, 32, 24), pad);
    p.scale.set(0.16, 0.34, 0.34);
    p.position.set(s * 0.56, -0.5, 0.42);
  }
  const inside = add(new THREE.SphereGeometry(1, 48, 32), new THREE.MeshStandardMaterial({ color: 0x050507, roughness: 1, envMapIntensity: 0 }));
  inside.scale.set(0.66, 0.84, 0.72);
  // Visor: a smooth curved sheet, wider than it is tall.
  const [VN, VM] = [80, 20];
  const [vp, vi]: [number[], number[]] = [[], []];
  for (let y = 0; y <= VM; y++)
    for (let k = 0; k <= VN; k++) {
      const a = (k / VN - 0.5) * 2.02;
      const v = y / VM;
      const drop = 0.3 - v * (0.52 - 0.12 * Math.abs(a));
      vp.push(Math.sin(a) * 0.835, drop, Math.cos(a) * (0.99 + 0.05 * Math.sin(v * Math.PI)));
    }
  for (let y = 0; y < VM; y++) for (let k = 0; k < VN; k++) {
    const [p, q] = [y * (VN + 1) + k, (y + 1) * (VN + 1) + k];
    vi.push(p, q, p + 1, p + 1, q, q + 1);
  }
  const vg = new THREE.BufferGeometry();
  vg.setAttribute("position", new THREE.Float32BufferAttribute(vp, 3));
  vg.setIndex(vi);
  vg.computeVertexNormals();
  add(vg, new THREE.MeshPhysicalMaterial({ color: 0x08090c, roughness: 0.04, metalness: 0.92, clearcoat: 1, iridescence: 0.7, iridescenceIOR: 1.6, iridescenceThicknessRange: [180, 420], envMapIntensity: 1.35, side: THREE.DoubleSide })).castShadow = false;
  // The cage.
  const bar = new THREE.MeshPhysicalMaterial({ color: cage, roughness: 0.22, metalness: t ? 0.25 : 0.95, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.2 });
  const arc = (y: number, out: number, wide: number, span: number, up: number): [number, number, number][] =>
    Array.from({ length: 17 }, (_, n) => {
      const a = (n / 8 - 1) * span;
      const e = Math.abs(n / 8 - 1) ** 2.4;
      return [Math.sin(a) * wide, y + up * e, Math.cos(a) * out];
    });
  tube(arc(-0.3, 1.27, 0.87, 1.22, 0.1), 0.034, bar);
  tube(arc(-0.53, 1.31, 0.87, 1.24, 0.13), 0.034, bar);
  tube(arc(-0.77, 1.24, 0.82, 1.24, 0.17), 0.038, bar);
  for (const s of [-1, 1]) {
    tube([[s * 0.15, 0.4, 0.99], [s * 0.18, 0.2, 1.13], [s * 0.2, -0.05, 1.21], [s * 0.2, -0.3, 1.245], [s * 0.2, -0.53, 1.285], [s * 0.18, -0.77, 1.225]], 0.034, bar);
    tube([[s * 0.62, -0.27, 0.9], [s * 0.64, -0.5, 0.9], [s * 0.6, -0.73, 0.84]], 0.032, bar);
    // What holds it on.
    const clip = add(new THREE.CapsuleGeometry(0.05, 0.1, 8, 20), new THREE.MeshStandardMaterial({ color: 0x17181c, roughness: 0.4 }));
    clip.position.set(s * 0.14, 0.42, 0.965);
    clip.rotation.z = Math.PI / 2;
    // Ear hole, and the snap for the chin strap.
    const [ex, ey, ez] = at(s * 1.56, -0.42, 1.0);
    const ear = add(new THREE.TorusGeometry(0.075, 0.018, 16, 48), new THREE.MeshStandardMaterial({ color: 0x101114, roughness: 0.5 }));
    ear.position.set(ex, ey, ez);
    ear.lookAt(ex * 3, ey, ez);
    const hole = add(new THREE.CircleGeometry(0.072, 40), new THREE.MeshBasicMaterial({ color: 0x020203 }));
    hole.position.set(ex + s * 0.012, ey, ez);
    hole.lookAt(ex * 3, ey, ez);
    for (const [a, el] of [[1.18, -0.62], [1.72, -0.16]] as const) {
      const [x, y, z] = at(s * a, el, 1.012);
      const snap = add(new THREE.SphereGeometry(0.032, 24, 16), new THREE.MeshStandardMaterial({ color: 0xc9ced6, roughness: 0.25, metalness: 1 }));
      snap.position.set(x, y, z);
    }
  }
  root.rotation.set(0.05, dir * 0.86, 0);
  scene.add(root);
  const cam = new THREE.PerspectiveCamera(22, 1, 0.1, 40);
  cam.position.set(0, 0.32, 6.5);
  cam.lookAt(0, -0.03, 0);
  R.render(scene, cam);
  return R.domElement.toDataURL("image/png");
}

// ---------------------------------------------------------------- ball

export function ball(i: number, _dir: number, px: number): string {
  const t = APP_TEAMS.nba[i];
  const { R, scene, light } = studio(px);
  light(0xfff4e2, 2.3, 2.2, 3.6, 3.4, true);
  light(0xffffff, 3.6, -3.4, 1.6, -2.4);
  light(0xdfe8ff, 2.6, 3.6, 1.4, -2.6);
  const [a, b] = t ? [t.c, lum(t.c2) > 0.9 || Math.abs(lum(t.c) - lum(t.c2)) > 0.08 ? (lum(t.c2) > 0.9 ? "#eef0f3" : t.c2) : "#eef0f3"] : ["#0d0d10", "#141419"];
  const [W, H] = [4096, 2048];
  const col = document.createElement("canvas");
  const bmp = document.createElement("canvas");
  for (const c of [col, bmp]) Object.assign(c, { width: W, height: H });
  const [cx, bx] = [col.getContext("2d")!, bmp.getContext("2d")!];
  const [ci, bi] = [cx.createImageData(W, H), bx.createImageData(W, H)];
  const seam = t ? (lum(a) < 0.18 && lum(b) < 0.3 ? srgb("#c9ced6") : [0.045, 0.045, 0.05]) : srgb(GOLD);
  const [ca, cb] = [srgb(a), srgb(b)];
  for (let y = 0; y < H; y++) {
    const el = Math.PI * (0.5 - (y + 0.5) / H);
    const [ce, se] = [Math.cos(el), Math.sin(el)];
    for (let x = 0; x < W; x++) {
      const an = ((x + 0.5) / W) * Math.PI * 2;
      const [px_, pz] = [-Math.cos(an) * ce, Math.sin(an) * ce];
      const d = Math.min(Math.abs(px_), Math.abs(se), Math.abs(Math.abs(px_) - 0.66) * 1.33);
      const flip = Math.sign(px_) * Math.sign(se) * (Math.abs(px_) > 0.66 ? -1 : 1) * (pz < 0 ? -1 : 1);
      const k = ss(d, 0.013, 0.019);
      const q = (y * W + x) * 4;
      const base = flip > 0 ? ca : cb;
      for (let n = 0; n < 3; n++) ci.data[q + n] = 255 * (seam[n]! * (1 - k) + base[n]! * k);
      bi.data[q] = bi.data[q + 1] = bi.data[q + 2] = 255 * (0.18 + 0.5 * ss(d, 0.006, 0.034));
      ci.data[q + 3] = bi.data[q + 3] = 255;
    }
  }
  cx.putImageData(ci, 0, 0);
  bx.putImageData(bi, 0, 0);
  // Pebbles, evenly spread over the ball (not over the flat map).
  const N = 26000;
  for (let n = 0; n < N; n++) {
    const y = 1 - (2 * (n + 0.5)) / N;
    const an = (n * 2.399963) % (Math.PI * 2);
    const r = Math.sqrt(1 - y * y);
    const [X, Y] = [(an / (Math.PI * 2)) * W, (Math.acos(y) / Math.PI) * H];
    const px_ = -Math.cos(an) * r;
    if (Math.min(Math.abs(px_), Math.abs(y), Math.abs(Math.abs(px_) - 0.66)) < 0.034) continue;
    const [rx, ry] = [Math.min(200, 5.4 / Math.max(0.03, r)), 5.4];
    bx.fillStyle = "rgba(255,255,255,.6)";
    bx.beginPath();
    bx.ellipse(X, Y, rx, ry, 0, 0, Math.PI * 2);
    bx.fill();
  }
  if (t) {
    // The team's letters, on the front of the ball above the middle seam.
    const on = lum(b) > 0.5 || lum(a) > 0.5 ? "#101217" : "#ffffff";
    cx.font = `800 290px ${font()}`;
    cx.textAlign = "center";
    cx.textBaseline = "middle";
    cx.lineJoin = "round";
    cx.save();
    cx.translate(W * 0.193, H * 0.375);
    cx.scale(Math.min(1.1, 400 / cx.measureText(t.ab).width), 1);
    cx.lineWidth = 26;
    cx.strokeStyle = on === "#ffffff" ? "rgba(0,0,0,.55)" : "rgba(255,255,255,.92)";
    cx.strokeText(t.ab, 0, 0);
    cx.fillStyle = on;
    cx.fillText(t.ab, 0, 0);
    cx.restore();
  }
  const tex = (c: HTMLCanvasElement, s = false) => {
    const x = new THREE.CanvasTexture(c);
    if (s) x.colorSpace = THREE.SRGBColorSpace;
    x.anisotropy = 16;
    x.wrapS = THREE.RepeatWrapping;
    return x;
  };
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 160, 100), new THREE.MeshPhysicalMaterial({ map: tex(col, true), bumpMap: tex(bmp), bumpScale: 3.4, roughness: 0.42, metalness: t ? 0 : 0.3, clearcoat: 0.35, clearcoatRoughness: 0.35, envMapIntensity: 0.75 }));
  m.rotation.set(0.24, 0.16, -0.2);
  scene.add(m);
  const cam = new THREE.PerspectiveCamera(20, 1, 0.1, 40);
  cam.position.set(0, 0, 6.5);
  R.render(scene, cam);
  return R.domElement.toDataURL("image/png");
}

// ---------------------------------------------------------------- baseball, puck, trophy

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const texOf = (c: HTMLCanvasElement, color = true) => {
  const x = new THREE.CanvasTexture(c);
  if (color) x.colorSpace = THREE.SRGBColorSpace;
  x.anisotropy = 16;
  return x;
};
const sheet = (w: number, h: number) => {
  const cv = Object.assign(document.createElement("canvas"), { width: w, height: h });
  return [cv, cv.getContext("2d")!] as const;
};
const word = (c: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, most: number, ink: string, edge: string, line: number) => {
  c.save();
  c.font = `800 ${size}px ${font()}`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.lineJoin = "round";
  c.translate(x, y);
  c.scale(Math.min(1.1, most / c.measureText(text).width), 1);
  c.lineWidth = line;
  c.strokeStyle = edge;
  c.strokeText(text, 0, 0);
  c.fillStyle = ink;
  c.fillText(text, 0, 0);
  c.restore();
};

/** Leather in the team's color, stitched in the other one. */
export function baseball(i: number, _d: number, px: number): string {
  const t = APP_TEAMS.mlb[i];
  const { R, scene, light } = studio(px);
  light(0xfff4e2, 2.4, 2.2, 3.6, 3.4, true);
  light(0xffffff, 4.5, -3.4, 1.6, -2.4);
  light(0xdfe8ff, 3.4, 3.6, 1.4, -2.6);
  const base = t ? t.c : "#0d0d10";
  const stitch = !t ? GOLD : Math.abs(lum(t.c2) - lum(t.c)) > 0.22 ? t.c2 : lum(t.c) > 0.5 ? "#15171c" : "#f4f5f7";
  const [cv, c] = sheet(4096, 2048);
  c.fillStyle = base;
  c.fillRect(0, 0, 4096, 2048);
  if (t) word(c, t.ab, 1000, 1050, 430, 760, lum(base) > 0.55 ? "#101217" : "#ffffff", lum(base) > 0.55 ? "rgba(255,255,255,.85)" : "rgba(0,0,0,.45)", 40);
  const [bv, b] = sheet(1024, 512);
  b.fillStyle = "#808080";
  b.fillRect(0, 0, 1024, 512);
  for (let n = 0; n < 26000; n++) {
    b.fillStyle = Math.random() > 0.5 ? "rgba(255,255,255,.16)" : "rgba(0,0,0,.16)";
    b.fillRect(Math.random() * 1024, Math.random() * 512, 1.6, 1.6);
  }
  const g = new THREE.Group();
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 160, 100), new THREE.MeshPhysicalMaterial({ map: texOf(cv), bumpMap: texOf(bv, false), bumpScale: 1.2, roughness: 0.46, metalness: t ? 0 : 0.25, clearcoat: 0.45, clearcoatRoughness: 0.3, envMapIntensity: 0.8 }));
  m.receiveShadow = true;
  g.add(m);
  // The seam: one closed curve, turned so the letters sit between its two arms.
  const seam = new THREE.Group();
  const at = (u: number) => {
    const s = u * Math.PI * 4;
    const A = 0.44;
    const f = Math.PI / 2 - (Math.PI / 2 - A) * Math.cos(s);
    const h = s / 2 + A * Math.sin(2 * s);
    return V(Math.sin(f) * Math.cos(h), Math.sin(f) * Math.sin(h), Math.cos(f));
  };
  class Seam extends THREE.Curve<THREE.Vector3> {
    override getPoint(u: number, o = new THREE.Vector3()) {
      return o.copy(at(u)).multiplyScalar(0.998);
    }
  }
  seam.add(new THREE.Mesh(new THREE.TubeGeometry(new Seam(), 700, 0.011, 8, true), new THREE.MeshStandardMaterial({ color: mix(base, "#000000", 0.55), roughness: 0.9 })));
  const thread = new THREE.MeshPhysicalMaterial({ color: stitch, roughness: t ? 0.5 : 0.25, metalness: t ? 0 : 0.95, envMapIntensity: 1 });
  const cap = new THREE.CapsuleGeometry(0.0135, 0.082, 6, 10);
  const N = 116;
  for (let n = 0; n < N; n++) {
    const p = at(n / N);
    const tan = at((n + 0.2) / N).sub(at((n - 0.2) / N)).normalize();
    const side = p.clone().cross(tan).normalize();
    for (const s of [-1, 1]) {
      const dir = side.clone().multiplyScalar(s).addScaledVector(tan, 0.62).normalize();
      const k = new THREE.Mesh(cap, thread);
      k.position.copy(p).addScaledVector(dir, 0.052).normalize().multiplyScalar(1.006);
      k.quaternion.setFromUnitVectors(V(0, 1, 0), dir.clone().addScaledVector(k.position, -dir.dot(k.position)).normalize());
      k.castShadow = true;
      seam.add(k);
    }
  }
  seam.rotation.set(0, 0, Math.PI / 2);
  const turn = new THREE.Group();
  turn.add(seam);
  g.add(turn);
  g.rotation.set(0.16, 0.12, -0.2);
  scene.add(g);
  const cam = new THREE.PerspectiveCamera(20, 1, 0.1, 40);
  cam.position.set(0, 0, 6.5);
  R.render(scene, cam);
  return R.domElement.toDataURL("image/png");
}

export function puck(i: number, _d: number, px: number): string {
  const t = APP_TEAMS.nhl[i];
  const { R, scene, light } = studio(px);
  light(0xfff4e2, 2.6, 2.4, 3.4, 3.8, true);
  light(0xffffff, 6, -3.4, 2.2, -2.4);
  light(0xdfe8ff, 5, 3.6, 1.4, -2.6);
  const [a, b] = t ? [t.c, t.c2] : ["#0d0d10", GOLD];
  const [cv, c] = sheet(2048, 2048);
  c.fillStyle = "#0c0c0f";
  c.fillRect(0, 0, 2048, 2048);
  const disc = (r: number, col: string) => {
    c.fillStyle = col;
    c.beginPath();
    c.arc(1024, 1024, r, 0, Math.PI * 2);
    c.fill();
  };
  const ring = Math.abs(lum(b) - lum(a)) > 0.15 ? b : "#eef0f3";
  disc(890, ring);
  disc(846, "#0c0c0f");
  disc(820, a);
  if (t) word(c, t.ab, 1024, 1064, 760, 1300, lum(a) > 0.55 ? "#101217" : "#ffffff", lum(a) > 0.55 ? "rgba(255,255,255,.7)" : lum(b) < 0.5 ? mix(b, "#000000", 0.2) : "rgba(0,0,0,.45)", 46);
  const g = new THREE.Group();
  const rubber = new THREE.MeshPhysicalMaterial({ color: 0x121216, roughness: 0.55, clearcoat: 0.3, clearcoatRoughness: 0.5, envMapIntensity: 1.1 });
  const prof: [number, number][] = [[0, -0.33], [0.95, -0.33], [0.985, -0.315], [1, -0.28], [1, 0.28], [0.985, 0.315], [0.95, 0.33], [0, 0.33]];
  const body = new THREE.Mesh(new THREE.LatheGeometry(prof.map(([x, y]) => new THREE.Vector2(x, y)), 220), rubber);
  body.castShadow = body.receiveShadow = true;
  g.add(body);
  // The diamond grip round the edge.
  const nub = new THREE.OctahedronGeometry(0.036, 0);
  const grip = new THREE.InstancedMesh(nub, rubber, 104 * 5);
  const o = new THREE.Object3D();
  for (let n = 0; n < 104; n++) for (let r = 0; r < 5; r++) {
    const an = ((n + (r % 2) / 2) / 104) * Math.PI * 2;
    o.position.set(Math.cos(an) * 1.0, -0.2 + r * 0.1, Math.sin(an) * 1.0);
    o.rotation.set(0, -an, 0);
    o.scale.set(0.5, 1.3, 0.85);
    o.updateMatrix();
    grip.setMatrixAt(n * 5 + r, o.matrix);
  }
  g.add(grip);
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.948, 160), new THREE.MeshPhysicalMaterial({ map: texOf(cv), roughness: 0.36, metalness: t ? 0 : 0.3, clearcoat: 0.7, clearcoatRoughness: 0.18, envMapIntensity: 0.8 }));
  face.rotation.x = -Math.PI / 2;
  face.position.y = 0.3315;
  g.add(face);
  const tilt = new THREE.Group();
  tilt.add(g);
  tilt.rotation.set(1.12, 0, 0);
  const turn = new THREE.Group();
  turn.add(tilt);
  turn.rotation.set(0.05, -0.5, 0.1);
  scene.add(turn);
  const cam = new THREE.PerspectiveCamera(20, 1, 0.1, 40);
  cam.position.set(0, 0, 6.5);
  R.render(scene, cam);
  return R.domElement.toDataURL("image/png");
}

const metal = (color: string, rough = 0.2, more: THREE.MeshPhysicalMaterialParameters = {}) => new THREE.MeshPhysicalMaterial({ color, emissive: color, emissiveIntensity: 0.1, metalness: 0.72, roughness: rough, clearcoat: 0.6, clearcoatRoughness: 0.12, envMapIntensity: 1.25, ...more });

/** Rebuild's trophy: a plain cup of its own on a black base. */
export function trophy(_i: number, _d: number, px: number): string {
  const { R, scene, light } = studio(px);
  light(0xfff0d2, 2.6, 2.2, 3.6, 3.4, true);
  light(0xffffff, 5, -3.4, 2, -2.4);
  light(0xffe3b0, 4, 3.6, 1.6, -2.6);
  const g = new THREE.Group();
  const gold = metal(GOLD, 0.16);
  const lathe = (pts: [number, number][], m: THREE.Material) => {
    const s = new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    const k = new THREE.Mesh(new THREE.LatheGeometry(s.getPoints(140), 160), m);
    k.castShadow = k.receiveShadow = true;
    g.add(k);
  };
  lathe([[0.07, 0.06], [0.2, 0.16], [0.46, 0.42], [0.6, 0.8], [0.655, 1.24], [0.69, 1.38], [0.72, 1.4], [0.7, 1.43], [0.64, 1.38], [0.59, 1.1], [0.5, 0.74], [0.3, 0.42], [0, 0.3]], gold);
  lathe([[0.09, 0.1], [0.13, 0.02], [0.17, -0.02], [0.12, -0.07], [0.08, -0.18], [0.075, -0.36], [0.12, -0.5], [0.26, -0.6], [0.42, -0.66], [0.44, -0.7], [0.42, -0.74], [0, -0.74]], gold);
  for (const s of [-1, 1]) {
    const c = new THREE.CatmullRomCurve3([V(s * 0.63, 1.16, 0), V(s * 0.86, 1.24, 0), V(s * 1.02, 1.02, 0), V(s * 0.93, 0.7, 0), V(s * 0.66, 0.5, 0), V(s * 0.48, 0.5, 0)]);
    const k = new THREE.Mesh(new THREE.TubeGeometry(c, 90, 0.048, 18), gold);
    k.castShadow = true;
    g.add(k);
  }
  const dark = new THREE.MeshPhysicalMaterial({ color: 0x0c0c10, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1 });
  const box = (w: number, h: number, y: number, m: THREE.Material) => {
    const k = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.97, w, h, 160), m);
    k.position.y = y;
    k.castShadow = k.receiveShadow = true;
    g.add(k);
  };
  box(0.56, 0.44, -0.96, dark);
  box(0.6, 0.045, -0.755, gold);
  box(0.62, 0.06, -1.2, gold);
  box(0.7, 0.16, -1.3, dark);
  // A plate on the front and the ribs round the cup.
  const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.562, 0.571, 0.2, 60, 1, true, -0.42, 0.84), metal("#e9cd84", 0.28, { side: THREE.DoubleSide }));
  pl.position.y = -0.965;
  g.add(pl);
  const star = new THREE.Mesh(new THREE.ExtrudeGeometry(starShape(0.21), { depth: 0.03, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 5 }), metal("#f4dc9a", 0.12));
  star.position.set(0, 0.95, 0.6);
  star.rotation.x = 0.13;
  g.add(star);
  g.rotation.set(0.04, 0.32, 0);
  scene.add(g);
  const cam = new THREE.PerspectiveCamera(24, 1, 0.1, 40);
  cam.position.set(0, 0.35, 7.6);
  cam.lookAt(0, 0.04, 0);
  R.render(scene, cam);
  return R.domElement.toDataURL("image/png");
}

// ---------------------------------------------------------------- emblems

function starShape(r: number, inner = 0.46, n = 5): THREE.Shape {
  const s = new THREE.Shape();
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2 + Math.PI / 2;
    const k = i % 2 ? r * inner : r;
    s[i ? "lineTo" : "moveTo"](Math.cos(a) * k, Math.sin(a) * k);
  }
  s.closePath();
  return s;
}
const poly = (pts: [number, number][]) => {
  const s = new THREE.Shape();
  pts.forEach(([x, y], i) => s[i ? "lineTo" : "moveTo"](x, y));
  s.closePath();
  return s;
};
const mirror = (half: [number, number][]) => poly([...half, ...half.slice().reverse().filter(([x]) => Math.abs(x) > 1e-4).map(([x, y]): [number, number] => [-x, y])]);
const scaled = (s: THREE.Shape, k: number, dy = 0) => new THREE.Shape(s.getPoints(24).map((p) => new THREE.Vector2(p.x * k, p.y * k + dy)));
const ngon = (n: number, r: number, off = 0) => poly(Array.from({ length: n }, (_, i) => [Math.cos((i / n) * Math.PI * 2 + off) * r, Math.sin((i / n) * Math.PI * 2 + off) * r]));
const SHIELD = mirror([[0, 1.0], [0.34, 0.9], [0.8, 0.84], [0.84, 0.2], [0.7, -0.4], [0.36, -0.82], [0, -1.08]]);
const CREST = mirror([[0, 1.1], [0.2, 0.92], [0.5, 1.0], [0.92, 0.86], [0.84, 0.44], [0.94, 0.05], [0.74, -0.5], [0.4, -0.84], [0, -1.16]]);

interface Emblem {
  /** Rim, face, what's raised on it. */
  rim: string;
  face: string;
  mark: string;
  shape: THREE.Shape;
  rough?: number;
  gem?: boolean;
  wings?: number;
  rays?: number;
  pips?: number;
  star?: boolean;
}
export function emblem(e: Emblem, px: number): string {
  const { R, scene, light } = studio(px);
  light(0xfff3de, 2.2, 1.8, 3.4, 4, true);
  light(0xffffff, 3.4, -3.4, 2.4, -1.4);
  light(0xffffff, 1.4, 0.5, -1, 4);
  const g = new THREE.Group();
  const put = (s: THREE.Shape, depth: number, bevel: number, m: THREE.Material, z: number) => {
    const k = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 8, curveSegments: 60 }), m);
    k.position.z = z;
    k.castShadow = k.receiveShadow = true;
    g.add(k);
    return k;
  };
  const rim = metal(e.rim, e.rough ?? 0.2);
  const face = e.gem ? new THREE.MeshPhysicalMaterial({ color: e.face, roughness: 0.3, metalness: 0.3, clearcoat: 0.25, clearcoatRoughness: 0.4, iridescence: 0.6, iridescenceIOR: 1.6, iridescenceThicknessRange: [200, 600], flatShading: true, envMapIntensity: 1.5 }) : metal(e.face, 0.34, { metalness: 0.75 });
  if (e.rays) {
    const s = new THREE.Shape();
    const n = e.rays;
    for (let i = 0; i < n * 2; i++) {
      const a = (i / (n * 2)) * Math.PI * 2 + Math.PI / 2;
      const k = i % 2 ? 0.98 : 1.32;
      s[i ? "lineTo" : "moveTo"](Math.cos(a) * k, Math.sin(a) * k);
    }
    s.closePath();
    put(s, 0.05, 0.03, rim, -0.22);
  }
  for (let w = 0; w < (e.wings ?? 0); w++)
    for (const s of [-1, 1]) {
      const y = 0.5 - w * 0.3;
      const L = 1.42 - w * 0.17;
      put(poly([[s * 0.5, y], [s * L, y + 0.26], [s * (L - 0.1), y + 0.04], [s * 0.62, y - 0.24]].map((p) => p as [number, number])), 0.06, 0.03, rim, -0.14 - w * 0.015);
    }
  put(e.shape, 0.16, 0.06, rim, -0.08);
  put(scaled(e.shape, 0.86), 0.02, 0.025, new THREE.MeshStandardMaterial({ color: 0x07070a, roughness: 0.6 }), 0.115);
  if (e.gem) {
    // Cut like a stone: facets rising to a flat table.
    const pts = scaled(e.shape, 0.79).getPoints();
    const [pos, z0, z1] = [[] as number[], 0.15, 0.3];
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const [p, q] = [pts[i]!, pts[(i + 1) % n]!];
      const [a, b] = [p.clone().multiplyScalar(0.62), q.clone().multiplyScalar(0.62)];
      pos.push(p.x, p.y, z0, q.x, q.y, z0, a.x, a.y, z1, q.x, q.y, z0, b.x, b.y, z1, a.x, a.y, z1, 0, 0, z1 + 0.02, a.x, a.y, z1, b.x, b.y, z1);
    }
    const f = new THREE.BufferGeometry();
    f.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    f.computeVertexNormals();
    face.side = THREE.DoubleSide;
    g.add(new THREE.Mesh(f, face));
  } else put(scaled(e.shape, 0.79), 0.03, 0.03, face, 0.12);
  const mark = metal(e.mark, 0.24, { metalness: 0.45, emissiveIntensity: 0.16 });
  const z = e.gem ? 0.34 : 0.2;
  if (e.star) put(starShape(0.43), 0.05, 0.045, mark, z).position.y = e.pips ? 0.17 : 0.02;
  if (e.pips) for (let i = 0; i < e.pips; i++) {
    const y = -0.42 - i * 0;
    const x = (i - (e.pips - 1) / 2) * 0.27;
    put(poly([[x - 0.085, y - 0.1], [x + 0.055, y - 0.1], [x + 0.085, y + 0.1], [x - 0.055, y + 0.1]]), 0.04, 0.025, mark, z);
  }
  g.rotation.set(-0.1, -0.24, 0);
  scene.add(g);
  const cam = new THREE.PerspectiveCamera(22, 1, 0.1, 40);
  cam.position.set(0, 0, 7.6);
  R.render(scene, cam);
  return R.domElement.toDataURL("image/png");
}
/** Gameday's ranks: six tiers, one to three bars for the division. */
export const RANKS: Record<string, Omit<Emblem, "pips">> = {
  none: { rim: "#3a3b42", face: "#1b1c21", mark: "#55575f", shape: SHIELD, star: true, rough: 0.4 },
  bronze: { rim: "#b9713c", face: "#5a3019", mark: "#e2a06a", shape: SHIELD, star: true },
  silver: { rim: "#c6ccd4", face: "#5b626c", mark: "#f3f6fa", shape: SHIELD, star: true },
  gold: { rim: "#e2b545", face: "#74500f", mark: "#ffe49a", shape: SHIELD, star: true, wings: 1 },
  platinum: { rim: "#a9d6d8", face: "#1d5c63", mark: "#e4fbfb", shape: SHIELD, star: true, wings: 2 },
  diamond: { rim: "#d8d2f2", face: "#6a7dff", mark: "#ffffff", shape: CREST, star: true, wings: 3, gem: true },
  elite: { rim: "#d6b25e", face: "#0c0c10", mark: "#ffe8a8", shape: CREST, star: true, wings: 3, rays: 24 },
};
/** BB Level's tiers. The number is set over the middle by the app, so the face stays empty. */
const HEX = ngon(6, 1.02, Math.PI / 2);
const OCT = ngon(8, 1.04, Math.PI / 8);
export const LEVELS: Record<string, Omit<Emblem, "mark">> = {
  rookie: { rim: "#7d818c", face: "#23252c", shape: HEX, rough: 0.36 },
  starter: { rim: "#b9713c", face: "#472614", shape: HEX },
  pro: { rim: "#c2c9d2", face: "#3c434d", shape: SHIELD },
  allstar: { rim: "#e2b545", face: "#17325f", shape: SHIELD, wings: 1 },
  mvp: { rim: "#e8bd50", face: "#6d1420", shape: SHIELD, wings: 2 },
  legend: { rim: "#c9d6e4", face: "#4a2c86", shape: CREST, wings: 2 },
  halloffame: { rim: "#f1ead8", face: "#7a5a16", shape: CREST, wings: 2, rays: 16 },
  icon: { rim: "#ee9440", face: "#c23a14", shape: OCT, rays: 20, gem: true },
  immortal: { rim: "#f3b3bd", face: "#c21742", shape: CREST, wings: 3, gem: true },
  titan: { rim: "#b4c0cf", face: "#2479b8", shape: OCT, wings: 3, gem: true },
  mythic: { rim: "#8fe6c8", face: "#0f9c82", shape: CREST, wings: 3, rays: 18, gem: true },
  eternal: { rim: "#cdbcff", face: "#6f3cf0", shape: CREST, wings: 3, rays: 26, gem: true },
  goat: { rim: "#f0ca66", face: "#0b0b0f", shape: CREST, wings: 3, rays: 32 },
};
export const crest = (key: string, _n: number, px: number) => emblem({ ...LEVELS[key]!, mark: GOLD }, px);

/** A BB Point: a gold coin on its edge. */
export function coin(_i: number, _d: number, px: number): string {
  const { R, scene, light } = studio(px);
  light(0xfff0d2, 2.6, 2.2, 3.6, 3.4, true);
  light(0xffffff, 5, -3.4, 2, -2.4);
  const g = new THREE.Group();
  const edge = metal("#dcae3f", 0.24);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.2, 180), edge);
  body.rotation.x = Math.PI / 2;
  g.add(body);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.93, 0.07, 24, 180), metal("#f0c964", 0.16));
  rim.position.z = 0.1;
  g.add(rim);
  for (let n = 0; n < 90; n++) {
    const a = (n / 90) * Math.PI * 2;
    const k = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.035, 0.18), edge);
    k.position.set(Math.cos(a) * 1.005, Math.sin(a) * 1.005, 0);
    k.rotation.z = a;
    g.add(k);
  }
  const [cv, c] = sheet(1024, 1024);
  const [bv, b] = sheet(1024, 1024);
  c.fillStyle = "#e0aa3c";
  c.fillRect(0, 0, 1024, 1024);
  b.fillStyle = "#404040";
  b.fillRect(0, 0, 1024, 1024);
  word(c, "BB", 512, 545, 780, 760, "#fff0bd", "#6e4a0c", 40);
  word(b, "BB", 512, 545, 780, 760, "#ffffff", "#000000", 34);
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.9, 160), metal("#ffffff", 0.3, { map: texOf(cv), bumpMap: texOf(bv, false), bumpScale: 5, emissiveIntensity: 0, metalness: 0.55 }));
  face.position.z = 0.105;
  g.add(face);
  g.rotation.set(-0.12, -0.46, 0.08);
  scene.add(g);
  const cam = new THREE.PerspectiveCamera(20, 1, 0.1, 40);
  cam.position.set(0, 0, 6.6);
  R.render(scene, cam);
  return R.domElement.toDataURL("image/png");
}
export const rank = (key: string, pips: number, px: number) => emblem({ ...RANKS[key]!, pips }, px);
export { CREST, SHIELD, ngon, starShape };
