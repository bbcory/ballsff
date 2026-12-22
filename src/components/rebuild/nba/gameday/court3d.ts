/**
 * Rebuild NBA · Gameday — the 3D floor. It only READS the game (lib/rebuild/nba/play/sim.ts) and draws it: a
 * hardwood court, a real hoop, jointed players and the ball, in a practice gym. Nothing here decides anything.
 *
 * Floor feet map straight onto the scene: scene X = x − 25 (sideline to sideline), Y = up, Z = y (away from the
 * basket). The camera sits behind half court looking at the rim, so "up" on the screen is "toward the basket".
 *
 * Phone budget (the reason this is one file with shared geometry and materials): one shadow light, no
 * post-processing, textures painted once on a canvas, and the picture steps itself down when a phone can't keep up.
 * Colors in here are paint, not app theme, so they are fixed values (the same rule as canvas exports).
 */
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { CORNER_Y, CT, clamp, smooth } from "@/lib/rebuild/nba/play/court";
import { Arena } from "./arena3d";
import { lookOf, PLAIN, type Look } from "./looks";
import type { Ent, Ev, HoopSim } from "@/lib/rebuild/nba/play/sim";

export interface CourtKit {
  /** Team colors and words painted on the floor and walls. */
  c: string;
  c2: string;
  ab: string;
  city: string;
  name: string;
}

const X = (x: number) => x - CT.rimX;
const TAU = Math.PI * 2;

/** A small repeatable random for paint (so the floor looks the same every time). */
function paintRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

const lumOf = (c: THREE.Color) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;

/** Team colors made safe to paint with: a main color that isn't near-black or near-white, and a trim that reads on it. */
function paints(kit: CourtKit) {
  const a = new THREE.Color(kit.c);
  const b = new THREE.Color(kit.c2);
  let main = a;
  let trim = b;
  if (lumOf(a) < 0.02 || lumOf(a) > 0.8) [main, trim] = [b, a];
  if (Math.abs(lumOf(main) - lumOf(trim)) < 0.08) trim = new THREE.Color(lumOf(main) > 0.3 ? "#101216" : "#f2f2f2");
  return { main, trim, mainCss: `#${main.getHexString()}`, trimCss: `#${trim.getHexString()}` };
}

// ── the floor ───────────────────────────────────────────────────────────────

const FX0 = -10;
const FX1 = 60;
const FY0 = -10;
const FY1 = CT.half;
const PX = 16;

function paintFloor(kit: CourtKit): HTMLCanvasElement {
  const cv = document.createElement("canvas");
  cv.width = (FX1 - FX0) * PX;
  cv.height = (FY1 - FY0) * PX;
  const c = cv.getContext("2d")!;
  const px = (x: number) => (x - FX0) * PX;
  const py = (y: number) => (y - FY0) * PX;
  const { mainCss, trimCss, main } = paints(kit);
  const rnd = paintRng(hash(kit.ab) + 7);

  // Run-off around the court in the team's color.
  c.fillStyle = mainCss;
  c.fillRect(0, 0, cv.width, cv.height);
  c.fillStyle = "rgba(0,0,0,0.28)";
  c.fillRect(0, 0, cv.width, cv.height);

  // Hardwood: narrow boards running the length of the floor, each a slightly different shade, with end joints.
  const boards = (x0: number, y0: number, x1: number, y1: number, tone: [number, number, number]) => {
    const bw = 0.27;
    for (let x = x0; x < x1 - 0.001; x += bw) {
      let y = y0 - rnd() * 6;
      while (y < y1) {
        const len = 5 + rnd() * 5;
        const k = 0.93 + rnd() * 0.14;
        c.fillStyle = `rgb(${Math.round(tone[0] * k)},${Math.round(tone[1] * k)},${Math.round(tone[2] * k)})`;
        const a = Math.max(y, y0);
        const b = Math.min(y + len, y1);
        if (b > a) c.fillRect(px(x), py(a), Math.ceil(Math.min(bw, x1 - x) * PX), Math.ceil((b - a) * PX));
        y += len;
      }
    }
    // Board seams.
    c.strokeStyle = "rgba(60,34,10,0.16)";
    c.lineWidth = 1;
    c.beginPath();
    for (let x = x0; x <= x1; x += bw) {
      c.moveTo(Math.round(px(x)) + 0.5, py(y0));
      c.lineTo(Math.round(px(x)) + 0.5, py(y1));
    }
    c.stroke();
  };
  boards(-0.01, 0, CT.w, FY1, [214, 164, 104]);

  // The lane, painted.
  const lane = `rgb(${Math.round(main.r * 255)},${Math.round(main.g * 255)},${Math.round(main.b * 255)})`;
  c.fillStyle = lane;
  c.fillRect(px(CT.rimX - CT.laneHalf), py(0), CT.laneHalf * 2 * PX, CT.ftY * PX);
  c.fillStyle = "rgba(0,0,0,0.10)";
  c.fillRect(px(CT.rimX - CT.laneHalf), py(0), CT.laneHalf * 2 * PX, CT.ftY * PX);
  // Wood grain shows faintly through the paint.
  c.strokeStyle = "rgba(0,0,0,0.07)";
  c.beginPath();
  for (let x = CT.rimX - CT.laneHalf; x <= CT.rimX + CT.laneHalf; x += 0.27) {
    c.moveTo(Math.round(px(x)) + 0.5, py(0));
    c.lineTo(Math.round(px(x)) + 0.5, py(CT.ftY));
  }
  c.stroke();

  // Center circle and the team's letters.
  c.save();
  c.beginPath();
  c.arc(px(CT.rimX), py(CT.half), 6 * PX, 0, TAU);
  c.fillStyle = lane;
  c.fill();
  c.restore();
  // Lines.
  c.strokeStyle = "#f6f3ea";
  c.lineWidth = Math.max(2, 0.17 * PX);
  c.lineCap = "butt";
  c.strokeRect(px(0), py(0), CT.w * PX, (CT.len - 0) * PX + 40);
  c.strokeRect(px(CT.rimX - CT.laneHalf), py(0), CT.laneHalf * 2 * PX, CT.ftY * PX);
  // Free-throw circle (the half inside the lane is dashed).
  c.beginPath();
  c.arc(px(CT.rimX), py(CT.ftY), 6 * PX, 0, Math.PI);
  c.stroke();
  c.save();
  c.setLineDash([0.9 * PX, 0.9 * PX]);
  c.beginPath();
  c.arc(px(CT.rimX), py(CT.ftY), 6 * PX, Math.PI, TAU);
  c.stroke();
  c.restore();
  // Three-point line: straight in the corners, then the arc.
  const a0 = Math.atan2(CORNER_Y - CT.rimY, CT.corner);
  c.beginPath();
  c.moveTo(px(CT.rimX + CT.corner), py(0));
  c.lineTo(px(CT.rimX + CT.corner), py(CORNER_Y));
  c.arc(px(CT.rimX), py(CT.rimY), CT.arc * PX, a0, Math.PI - a0);
  c.lineTo(px(CT.rimX - CT.corner), py(0));
  c.stroke();
  // Restricted area, half-court line, center circle, lane marks.
  c.beginPath();
  c.arc(px(CT.rimX), py(CT.rimY), CT.restricted * PX, 0, Math.PI);
  c.stroke();
  c.beginPath();
  c.moveTo(px(0), py(CT.half));
  c.lineTo(px(CT.w), py(CT.half));
  c.stroke();
  c.beginPath();
  c.arc(px(CT.rimX), py(CT.half), 6 * PX, 0, TAU);
  c.stroke();
  for (const y of [7, 8, 11, 14, 17]) {
    for (const s of [-1, 1]) {
      c.beginPath();
      c.moveTo(px(CT.rimX + s * CT.laneHalf), py(y));
      c.lineTo(px(CT.rimX + s * (CT.laneHalf + 0.7)), py(y));
      c.stroke();
    }
  }

  // Team name along the baseline run-off.
  c.save();
  c.translate(px(CT.rimX), py(-4.6));
  c.fillStyle = trimCss;
  c.globalAlpha = 0.92;
  c.font = `900 ${Math.round(3.6 * PX)}px ui-sans-serif, system-ui, sans-serif`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText(kit.name.toUpperCase(), 0, 0, 44 * PX);
  c.restore();

  // Light from the rafters: brighter in the middle of the floor, falling away to the walls.
  const g = c.createRadialGradient(px(CT.rimX), py(20), 6 * PX, px(CT.rimX), py(22), 52 * PX);
  g.addColorStop(0, "rgba(255,244,220,0.16)");
  g.addColorStop(0.5, "rgba(255,244,220,0)");
  g.addColorStop(1, "rgba(0,0,0,0.42)");
  c.fillStyle = g;
  c.fillRect(0, 0, cv.width, cv.height);
  return cv;
}

function paintWall(kit: CourtKit, w: number, h: number, words: boolean): HTMLCanvasElement {
  const cv = document.createElement("canvas");
  cv.width = 1024;
  cv.height = Math.round((1024 * h) / w);
  const c = cv.getContext("2d")!;
  const { mainCss, trimCss } = paints(kit);
  const k = cv.height / h;
  c.fillStyle = "#1b1f27";
  c.fillRect(0, 0, cv.width, cv.height);
  // Painted block wall: faint courses.
  c.strokeStyle = "rgba(255,255,255,0.035)";
  c.lineWidth = 1;
  for (let y = 0; y < cv.height; y += k * 0.67) {
    c.beginPath();
    c.moveTo(0, Math.round(y) + 0.5);
    c.lineTo(cv.width, Math.round(y) + 0.5);
    c.stroke();
  }
  // A wide band in the team's color, with a thin trim line.
  const top = cv.height - k * 17;
  c.fillStyle = mainCss;
  c.fillRect(0, top, cv.width, k * 7);
  c.fillStyle = "rgba(0,0,0,0.22)";
  c.fillRect(0, top, cv.width, k * 7);
  c.fillStyle = trimCss;
  c.fillRect(0, top + k * 7, cv.width, k * 0.35);
  c.fillRect(0, top - k * 0.35, cv.width, k * 0.35);
  if (words) {
    c.fillStyle = trimCss;
    c.font = `900 ${Math.round(k * 4.4)}px ui-sans-serif, system-ui, sans-serif`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(`${kit.city} ${kit.name}`.toUpperCase(), cv.width / 2, top + k * 3.6, cv.width * 0.9);
  }
  // Padding along the bottom of the wall.
  c.fillStyle = mainCss;
  c.fillRect(0, cv.height - k * 6, cv.width, k * 6);
  c.fillStyle = "rgba(0,0,0,0.35)";
  c.fillRect(0, cv.height - k * 6, cv.width, k * 6);
  c.strokeStyle = "rgba(0,0,0,0.35)";
  for (let x = 0; x < cv.width; x += (cv.width / w) * 4) {
    c.beginPath();
    c.moveTo(Math.round(x) + 0.5, cv.height - k * 6);
    c.lineTo(Math.round(x) + 0.5, cv.height);
    c.stroke();
  }
  // Darker toward the rafters.
  const g = c.createLinearGradient(0, 0, 0, cv.height);
  g.addColorStop(0, "rgba(0,0,0,0.72)");
  g.addColorStop(0.55, "rgba(0,0,0,0.12)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  c.fillStyle = g;
  c.fillRect(0, 0, cv.width, cv.height);
  return cv;
}

function paintBall(): HTMLCanvasElement {
  const cv = document.createElement("canvas");
  cv.width = 256;
  cv.height = 128;
  const c = cv.getContext("2d")!;
  c.fillStyle = "#d9692a";
  c.fillRect(0, 0, 256, 128);
  // Pebbled leather.
  const rnd = paintRng(3);
  for (let i = 0; i < 2600; i++) {
    c.fillStyle = rnd() < 0.5 ? "rgba(0,0,0,0.07)" : "rgba(255,200,150,0.07)";
    c.fillRect(rnd() * 256, rnd() * 128, 1.5, 1.5);
  }
  c.strokeStyle = "#1c120c";
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(0, 64);
  c.lineTo(256, 64);
  for (const x of [0, 128, 256]) {
    c.moveTo(x, 0);
    c.lineTo(x, 128);
  }
  c.stroke();
  // The two curved seams.
  for (const x0 of [64, 192]) {
    c.beginPath();
    for (let y = 0; y <= 128; y += 4) {
      const x = x0 + Math.sin((y / 128) * Math.PI) * 30 * (x0 === 64 ? 1 : -1) - (x0 === 64 ? 15 : -15);
      if (y === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.stroke();
  }
  return cv;
}

function paintBoard(): HTMLCanvasElement {
  const cv = document.createElement("canvas");
  cv.width = 384;
  cv.height = 224;
  const c = cv.getContext("2d")!;
  c.clearRect(0, 0, 384, 224);
  c.fillStyle = "rgba(210,230,245,0.10)";
  c.fillRect(0, 0, 384, 224);
  c.strokeStyle = "#f4f4f4";
  c.lineWidth = 7;
  c.strokeRect(4, 4, 376, 216);
  // The shooter's square above the rim.
  c.lineWidth = 6;
  c.strokeRect(192 - 64, 224 - 32 - 96, 128, 96);
  return cv;
}

/** A jersey unrolled: the front is the middle of the picture, the back is its two ends joined. */
function paintJersey(body: string, edge: string, ink: string, num: string, word: string, name: string): HTMLCanvasElement {
  const cv = document.createElement("canvas");
  cv.width = 512;
  cv.height = 256;
  const c = cv.getContext("2d")!;
  c.fillStyle = body;
  c.fillRect(0, 0, 512, 256);
  // Side panels, a hem and a collar line in the trim color.
  c.fillStyle = edge;
  for (const x of [128, 384]) c.fillRect(x - 13, 0, 26, 256);
  c.fillRect(0, 246, 512, 10);
  c.fillRect(0, 0, 512, 7);
  // Fabric falls darker under the arms and lighter across the chest.
  for (const [x, w] of [[128, 60], [384, 60]] as const) {
    const g = c.createLinearGradient(x - w, 0, x + w, 0);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(0.5, "rgba(0,0,0,0.24)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = g;
    c.fillRect(x - w, 0, w * 2, 256);
  }
  c.textAlign = "center";
  c.textBaseline = "middle";
  const text = (t: string, x: number, y: number, px: number, max: number) => {
    c.font = `900 ${px}px ui-sans-serif, system-ui, sans-serif`;
    c.lineJoin = "round";
    c.lineWidth = px * 0.1;
    c.strokeStyle = edge === ink ? body : edge;
    if (px > 60) c.strokeText(t, x, y, max);
    c.fillStyle = ink;
    c.fillText(t, x, y, max);
  };
  text(word, 256, 62, 34, 150);
  text(num, 256, 136, 92, 130);
  for (const x of [0, 512]) {
    text(name, x, 50, 30, 190);
    text(num, x, 134, 120, 160);
  }
  return cv;
}

// ── a player ────────────────────────────────────────────────────────────────

/** Geometry every player shares (made once). */
class Parts {
  limb = new THREE.CapsuleGeometry(1, 1, 3, 8);
  ball = new THREE.SphereGeometry(1, 14, 10);
  /** Waist to shoulders, radius 1 at the chest, one unit tall. */
  torso = new THREE.LatheGeometry(
    [[0.8, 0], [0.79, 0.12], [0.84, 0.35], [0.96, 0.62], [1, 0.78], [0.95, 0.9], [0.72, 0.98], [0.34, 1.03], [0.28, 1.06]].map(([x, y]) => new THREE.Vector2(x, y)),
    18,
  );
  shorts = new THREE.CylinderGeometry(0.84, 1.08, 1, 12, 1);
  cap = new THREE.SphereGeometry(1, 14, 8, 0, TAU, 0, Math.PI * 0.56);
  band = new THREE.CylinderGeometry(1, 1, 1, 14, 1, true);
  shoe = new THREE.BoxGeometry(1, 1, 1);
  plate = new THREE.PlaneGeometry(1, 1);
  blob = new THREE.CircleGeometry(1, 20);
  dispose() {
    for (const g of [this.limb, this.ball, this.torso, this.shorts, this.shoe, this.plate, this.blob, this.cap, this.band]) g.dispose();
  }
}

interface TeamLook {
  /** Jersey, trim and lettering colors for the wrap, and the word on the chest. */
  body: string;
  edge: string;
  word: string;
  jersey: THREE.MeshStandardMaterial;
  shorts: THREE.MeshStandardMaterial;
  trim: THREE.MeshStandardMaterial;
  ink: string;
}

class Rig {
  readonly root = new THREE.Group();
  readonly blob: THREE.Mesh;
  private hips = new THREE.Group();
  private chest = new THREE.Group();
  private head = new THREE.Group();
  private armL = new THREE.Group();
  private armR = new THREE.Group();
  private foreL = new THREE.Group();
  private foreR = new THREE.Group();
  private legL = new THREE.Group();
  private legR = new THREE.Group();
  private shinL = new THREE.Group();
  private shinR = new THREE.Group();
  /** Height in feet, and the lengths that follow from it. */
  readonly H: number;
  private hipH: number;
  private thigh: number;
  private shin: number;
  private upper: number;
  private fore: number;
  private torsoLen: number;
  private phase = 0;
  private own: (THREE.Material | THREE.Texture)[] = [];
  private gone = false;
  /** A short acted moment over the top of whatever he is doing. */
  private bit: { k: "pass" | "cheer" | "slam" | "sad"; t: number; T: number } | null = null;
  /** Where his shooting hand is, in the scene (so the ball can sit in it). */
  readonly hand = new THREE.Vector3();
  private handR = new THREE.Object3D();
  private handL = new THREE.Object3D();

  constructor(e: Ent, parts: Parts, look: TeamLook, shadowMat: THREE.Material) {
    const H = (this.H = e.pl.ht / 12);
    const h = hash(e.pl.id);
    const bulk = 0.92 + ((h >>> 8) % 100) / 500 + (e.pl.p === "C" ? 0.12 : e.pl.p === "PF" ? 0.07 : 0);
    const skin = new THREE.MeshStandardMaterial({ color: PLAIN.skin, roughness: 0.55 });
    const hair = new THREE.MeshStandardMaterial({ color: PLAIN.hair, roughness: 0.95 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: (h >>> 6) % 3 === 0 ? "#16181d" : "#f1f1f1", roughness: 0.45 });
    const eye = new THREE.MeshBasicMaterial({ color: "#120d0a" });
    this.own.push(skin, hair, shoeMat, eye);
    this.hipH = H * 0.5;
    this.thigh = H * 0.245;
    this.shin = H * 0.255;
    this.torsoLen = H * 0.3;
    this.upper = H * 0.17;
    this.fore = H * 0.155;
    const sh = H * 0.112 * bulk;

    const mesh = (g: THREE.BufferGeometry, m: THREE.Material, sx: number, sy: number, sz: number, y = 0, cast = true) => {
      const o = new THREE.Mesh(g, m);
      o.scale.set(sx, sy, sz);
      o.position.y = y;
      o.castShadow = cast;
      return o;
    };
    /** A limb hanging down from its joint: `len` long, `r` thick. */
    const limb = (m: THREE.Material, len: number, r: number) => {
      const o = new THREE.Mesh(parts.limb, m);
      // CapsuleGeometry(1, 1): radius 1, straight part 1 → total 3 tall before scaling.
      o.scale.set(r, len / 3, r);
      o.position.y = -len / 2;
      o.castShadow = true;
      return o;
    };

    this.root.add(this.hips);
    this.hips.position.y = this.hipH;
    // Shorts: a waistband in the trim color, then the seat of them.
    this.hips.add(mesh(parts.shorts, look.shorts, sh * 0.98, H * 0.125, sh * 0.72, -H * 0.03));
    this.hips.add(mesh(parts.band, look.trim, sh * 0.86, H * 0.018, sh * 0.63, H * 0.034, false));
    // Chest: the jersey wrap, neck, head.
    this.hips.add(this.chest);
    this.chest.position.y = H * 0.03;
    const wrap = new THREE.CanvasTexture(paintJersey(look.body, look.edge, look.ink, (e.pl.j || "0").slice(0, 2), look.word, (e.pl.n.split(" ").slice(1).join(" ") || e.pl.n).replace(/ (Jr\.?|Sr\.?|II|III|IV)$/, "").toUpperCase()));
    wrap.colorSpace = THREE.SRGBColorSpace;
    wrap.wrapS = THREE.RepeatWrapping;
    // The lathe's seam is at the front; the picture's middle is the front.
    wrap.offset.x = 0.5;
    wrap.anisotropy = 4;
    const cloth = new THREE.MeshStandardMaterial({ map: wrap, roughness: 0.78 });
    this.own.push(wrap, cloth);
    this.chest.add(mesh(parts.torso, cloth, sh * 1.08, this.torsoLen, sh * 0.7));
    // Shoulders (bare, the jersey is sleeveless).
    for (const sd of [-1, 1]) {
      const d = mesh(parts.ball, skin, H * 0.036 * bulk, H * 0.034, H * 0.036 * bulk, this.torsoLen * 0.93);
      d.position.x = sd * sh * 1.05;
      this.chest.add(d);
    }
    this.chest.add(mesh(parts.limb, skin, H * 0.027, H * 0.024, H * 0.027, this.torsoLen + H * 0.04));
    this.chest.add(this.head);
    this.head.position.y = this.torsoLen + H * 0.1;
    this.head.add(mesh(parts.ball, skin, H * 0.05, H * 0.066, H * 0.056));
    const jaw = mesh(parts.ball, skin, H * 0.04, H * 0.036, H * 0.044, -H * 0.034);
    jaw.position.z = H * 0.008;
    this.head.add(jaw);
    for (const sd of [-1, 1]) {
      const ear = mesh(parts.ball, skin, H * 0.01, H * 0.016, H * 0.012, 0, false);
      ear.position.x = sd * H * 0.05;
      const ey = mesh(parts.ball, eye, H * 0.0065, H * 0.0055, H * 0.004, H * 0.008, false);
      ey.position.set(sd * H * 0.019, H * 0.008, H * 0.053);
      this.head.add(ear, ey);
    }
    const nose = mesh(parts.ball, skin, H * 0.009, H * 0.014, H * 0.012, -H * 0.006, false);
    nose.position.z = H * 0.056;
    this.head.add(nose);
    // Hair and beard come from his own photo once it has loaded.
    lookOf(e.pl.id).then((k: Look) => {
      if (this.gone) return;
      skin.color.set(k.skin);
      hair.color.set(k.hair);
      if (k.top > 0) {
        const big = k.top === 2;
        const cap = mesh(parts.cap, hair, H * (big ? 0.066 : 0.053), H * (big ? 0.084 : 0.071), H * (big ? 0.07 : 0.06), H * 0.004);
        cap.position.z = -H * 0.005;
        cap.rotation.x = -0.24;
        this.head.add(cap);
      }
      if (k.beard) {
        const b = mesh(parts.ball, hair, H * 0.043, H * 0.031, H * 0.044, -H * 0.041);
        b.position.z = H * 0.009;
        this.head.add(b);
      }
    });
    // Arms.
    for (const [arm, fore, hand, side] of [
      [this.armL, this.foreL, this.handL, -1],
      [this.armR, this.foreR, this.handR, 1],
    ] as const) {
      arm.position.set(side * sh * 1.14, this.torsoLen * 0.93, 0);
      arm.add(limb(skin, this.upper, H * 0.029 * bulk));
      // Some wear a sleeve or a wristband (by the same small number every time).
      if (side === 1 && (h >>> 12) % 4 === 0) arm.add(mesh(parts.limb, look.trim, H * 0.031 * bulk, H * 0.036, H * 0.031 * bulk, -this.upper * 0.72, false));
      if ((h >>> 14) % 3 === 0) fore.add(mesh(parts.band, look.trim, H * 0.0265 * bulk, H * 0.018, H * 0.0265 * bulk, -this.fore * 0.86, false));
      fore.position.y = -this.upper;
      fore.add(limb(skin, this.fore, H * 0.024 * bulk));
      hand.position.y = -this.fore - H * 0.02;
      fore.add(hand);
      fore.add(mesh(parts.ball, skin, H * 0.024, H * 0.03, H * 0.016, -this.fore - H * 0.018));
      arm.add(fore);
      this.chest.add(arm);
    }
    // Legs.
    for (const [leg, shin, side] of [
      [this.legL, this.shinL, -1],
      [this.legR, this.shinR, 1],
    ] as const) {
      leg.position.set(side * sh * 0.5, -H * 0.03, 0);
      leg.add(limb(skin, this.thigh, H * 0.043 * bulk));
      // Shorts leg, over the top of the thigh.
      leg.add(mesh(parts.shorts, look.shorts, H * 0.056 * bulk, this.thigh * 0.8, H * 0.06 * bulk, -this.thigh * 0.36));
      leg.add(mesh(parts.band, look.trim, H * 0.0612 * bulk, H * 0.01, H * 0.0655 * bulk, -this.thigh * 0.74, false));
      shin.position.y = -this.thigh;
      shin.add(limb(skin, this.shin, H * 0.031 * bulk));
      // Sock and shoe.
      shin.add(mesh(parts.limb, shoeMat, H * 0.027 * bulk, H * 0.018, H * 0.027 * bulk, -this.shin * 0.8));
      const shoe = mesh(parts.limb, shoeMat, H * 0.03, H * 0.046, H * 0.03, -this.shin - H * 0.002);
      shoe.rotation.x = Math.PI / 2;
      shoe.scale.set(H * 0.03, H * 0.046, H * 0.026);
      shoe.position.z = H * 0.03;
      const sole = mesh(parts.shoe, look.trim, H * 0.056, H * 0.012, H * 0.135, -this.shin - H * 0.024, false);
      sole.position.z = H * 0.03;
      shin.add(shoe, sole);
      leg.add(shin);
      this.hips.add(leg);
    }
    this.blob = new THREE.Mesh(parts.blob, shadowMat);
    this.blob.rotation.x = -Math.PI / 2;
    this.blob.renderOrder = 1;
  }

  /** Pose him for this frame. `clock` is seconds of drawn time; `has` = the ball is in his hands. */
  update(e: Ent, dt: number, clock: number, has: boolean, guard = false, flip = false) {
    const H = this.H;
    const sp = Math.hypot(e.vx, e.vy);
    this.phase += sp * dt * (0.95 / (H / 6.5));
    const run = clamp(sp / 13, 0, 1);
    const sw = Math.sin(this.phase);
    const cw = Math.cos(this.phase);
    const wx = flip ? -X(e.x) : X(e.x);
    const wz = flip ? CT.len - e.y : e.y;
    this.root.position.set(wx, e.z, wz);
    this.root.rotation.y = Math.PI / 2 - e.dir + (flip ? Math.PI : 0);

    // Standing with the ball he sits low; running he leans into it.
    let crouch = has ? 0.2 : 0.08;
    let lean = run * 0.3 + (has ? 0.12 : 0.04);
    let thL = sw * run * 0.95;
    let thR = -sw * run * 0.95;
    let knL = Math.max(0, -cw) * run * 1.5;
    let knR = Math.max(0, cw) * run * 1.5;
    // Arms: [swing forward(−)/back(+), out to the side, elbow bend].
    let aL: [number, number, number] = [-sw * run * 0.9 + 0.1, 0.12, 0.5 + run * 0.7];
    let aR: [number, number, number] = [sw * run * 0.9 + 0.1, 0.12, 0.5 + run * 0.7];
    let headUp = 0;
    let twist = 0;

    if (has && e.act === "idle") {
      // Dribbling with the right hand: the forearm pumps with the ball.
      const beat = (clock * (1.9 + run * 1.3)) % 1;
      const push = Math.sin(beat * Math.PI);
      aR = [-0.35 - run * 0.2, 0.18, 0.75 - push * 0.45];
      aL = [-0.2 + (run ? -sw * 0.4 : 0), 0.3, 0.9];
    }

    const s = e.shot;
    const follow = e.since < 34;
    if (s) {
      const up = smooth((s.t - s.lift * 0.35) / (s.ideal - s.lift * 0.35));
      const dip = Math.sin(clamp(s.t / s.lift, 0, 1) * Math.PI);
      if (s.kind === "jumper") {
        crouch = 0.2 + dip * 0.3;
        lean = 0.05 - up * 0.1;
        thL = thR = 0;
        knL = knR = e.z > 0.2 ? 0.25 : 0;
        if (s.rel < 0) {
          // Ball from the hip to above the forehead; the off hand rides the side of it.
          aR = [-0.55 - up * 1.2, 0.1, 1.9 - up * 0.5];
          aL = [-0.55 - up * 1.05, -0.2, 1.9 - up * 0.35];
          headUp = up * 0.12;
        }
      } else {
        // Lay-up or dunk: one knee drives, the ball goes up in the right hand (both hands on a dunk).
        crouch = 0.12 + dip * 0.2;
        lean = 0.18;
        thL = -1.15 * smooth(s.t / s.ideal);
        knL = 1.5 * smooth(s.t / s.ideal);
        thR = 0.2;
        knR = 0.1;
        aR = [-0.6 - up * 2.2, 0.1, 1.4 - up * 1.3];
        aL = s.kind === "dunk" ? [-0.6 - up * 2.2, -0.1, 1.4 - up * 1.3] : [-0.4, 0.3, 1.2];
        headUp = up * 0.25;
        if (s.rel >= 0 && s.kind === "dunk") {
          const slam = clamp((s.t - s.rel) / 8, 0, 1);
          aR = [-2.8 + slam * 1.5, 0.1, 0.1 + slam * 0.9];
          aL = [-2.8 + slam * 1.5, -0.1, 0.1 + slam * 0.9];
        }
      }
    }
    if (follow && (!s || s.rel >= 0) && (!s || s.kind !== "dunk")) {
      // Follow-through: the shooting arm stays up, wrist snapped, until the ball is nearly there.
      const f = 1 - smooth((e.since - 16) / 18);
      aR = [lerpN(aR[0], -2.55, f), lerpN(aR[1], 0.06, f), lerpN(aR[2], 0.1, f)];
      aL = [lerpN(aL[0], -1.5, f * 0.6), aL[1], lerpN(aL[2], 0.8, f * 0.6)];
      headUp = 0.14 * f;
    }
    if (guard && !s) {
      // Defensive stance: low, wide, hands out. In the air he goes straight up with both arms; beaten, he stumbles.
      const shuffle = Math.sin(clock * 9 + this.H * 3) * 0.06 * run;
      crouch = 0.3 - run * 0.1;
      lean = 0.16 + run * 0.12;
      aL = [-0.7 + shuffle, 0.55, 0.85];
      aR = [-0.7 - shuffle, 0.55, 0.85];
      thL *= 0.55;
      thR *= 0.55;
      if (e.jump > 0) {
        aL = [-2.85, 0.12, 0.1];
        aR = [-2.85, 0.12, 0.1];
        crouch = 0.05;
        lean = 0.02;
        headUp = 0.15;
      } else if (e.stun > 0) {
        const w = Math.sin(clock * 22) * 0.5;
        lean = -0.22;
        crouch = 0.34;
        aL = [0.5 + w, 1.2, 0.3];
        aR = [0.5 - w, 1.2, 0.3];
        twist = w * 0.3;
      }
    } else if (!has && !s && !follow && sp < 1) {
      // Hands ready for the pass back.
      const br = Math.sin(clock * 2.2 + this.H) * 0.03;
      aL = [-0.75 + br, 0.05, 1.3];
      aR = [-0.75 - br, 0.05, 1.3];
      crouch = 0.14;
    }

    if (!guard && e.jump > 0 && !s) {
      // Up for a rebound.
      aL = [-2.8, 0.1, 0.15];
      aR = [-2.8, 0.1, 0.15];
      crouch = 0.04;
      lean = 0.02;
      headUp = 0.2;
    }
    if (e.mv > 0 && has) {
      // Mid-move: low, shoulder down, off arm out.
      crouch = 0.42;
      lean = 0.32;
      aL = [-0.5, 0.9, 0.5];
      twist = Math.sin((e.mv / 13) * Math.PI) * 0.4;
    }
    const bit = this.bit;
    if (bit) {
      bit.t += dt;
      const u = bit.t / bit.T;
      if (u >= 1) this.bit = null;
      else {
        const f = Math.sin(Math.min(1, u * 1.6) * Math.PI * (bit.k === "pass" ? 1 : 0.5)) * (u > 0.8 ? (1 - u) * 5 : 1);
        if (bit.k === "pass") {
          aL = [lerpN(aL[0], -1.5, f), lerpN(aL[1], 0.02, f), lerpN(aL[2], 0.1, f)];
          aR = [lerpN(aR[0], -1.5, f), lerpN(aR[1], 0.02, f), lerpN(aR[2], 0.1, f)];
          lean += 0.18 * f;
        } else if (bit.k === "cheer") {
          // A fist pump on the way back.
          const pump = Math.abs(Math.sin(bit.t * 9)) * 0.4;
          aR = [lerpN(aR[0], -2.1 + pump, f), lerpN(aR[1], 0.35, f), lerpN(aR[2], 1.5, f)];
          headUp += 0.12 * f;
        } else if (bit.k === "slam") {
          aL = [lerpN(aL[0], -0.4, f), lerpN(aL[1], 1.15, f), lerpN(aL[2], 1.7, f)];
          aR = [lerpN(aR[0], -0.4, f), lerpN(aR[1], 1.15, f), lerpN(aR[2], 1.7, f)];
          headUp += 0.3 * f;
        } else {
          aL = [lerpN(aL[0], -2.3, f), lerpN(aL[1], 0.5, f), lerpN(aL[2], 2.2, f)];
          aR = [lerpN(aR[0], -2.3, f), lerpN(aR[1], 0.5, f), lerpN(aR[2], 2.2, f)];
          lean += 0.2 * f;
        }
      }
    }

    const drop = crouch * H * 0.09 + Math.abs(sw) * run * H * 0.012;
    this.hips.position.y = this.hipH - drop;
    this.hips.rotation.y = twist;
    this.chest.rotation.x = lean;
    this.head.rotation.x = -lean * 0.7 - headUp;
    // Knees bend to take up the drop.
    const bend = Math.acos(clamp(1 - drop / (this.thigh + this.shin), -1, 1)) * 1.05;
    this.legL.rotation.x = -thL - bend;
    this.legR.rotation.x = -thR - bend;
    this.shinL.rotation.x = knL + bend * 2;
    this.shinR.rotation.x = knR + bend * 2;
    this.armL.rotation.set(aL[0], 0, -aL[1] - 0.06);
    this.armR.rotation.set(aR[0], 0, aR[1] + 0.06);
    this.foreL.rotation.x = -aL[2];
    this.foreR.rotation.x = -aR[2];

    this.blob.position.set(wx, 0.025, wz);
    const k = 1 / (1 + e.z * 0.35);
    this.blob.scale.set(H * 0.2 * (1 + e.z * 0.12), H * 0.16 * (1 + e.z * 0.12), 1);
    (this.blob.material as THREE.MeshBasicMaterial).opacity = 0.34;
    this.blob.visible = true;
    this.blob.scale.multiplyScalar(0.9 + k * 0.1);
    this.root.updateMatrixWorld(true);
    this.handR.getWorldPosition(this.hand);
  }

  act(k: "pass" | "cheer" | "slam" | "sad") {
    this.bit = { k, t: 0, T: k === "pass" ? 0.34 : k === "slam" ? 1.5 : 1.7 };
  }

  dispose() {
    this.gone = true;
    for (const o of this.own) o.dispose();
  }
}
const lerpN = (a: number, b: number, t: number) => a + (b - a) * t;

// ── the whole scene ─────────────────────────────────────────────────────────

const GRADE_COLOR: Record<"perfect" | "good" | "ok" | "early" | "late", number> = { perfect: 0x35e08a, good: 0xb9e84a, ok: 0xffffff, early: 0xff8a3d, late: 0xff5a4d };

export class Court3D {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(30, 2, 1, 400);
  private parts = new Parts();
  private rigs: Rig[] = [];
  private rigFor: string[] = [];
  private looks: TeamLook[] = [];
  private shadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.34, depthWrite: false });
  private ball: THREE.Mesh;
  private ballBlob: THREE.Mesh;
  private nets: THREE.Mesh[] = [];
  private netT = 9;
  private rims: THREE.Group[] = [];
  private rimT = 9;
  /** The game keeps the floor in the attacking team's view; the scene doesn't turn, so away-team trips are mirrored. */
  private flip = false;
  private end = 0;
  private swing = 9;
  /** Camera angle still to turn after the ball changes ends (0 = settled). */
  private yaw = 0;
  private ringOut: THREE.Mesh;
  private ringIn: THREE.Mesh;
  private ringMat: THREE.MeshBasicMaterial;
  private mark: THREE.Mesh;
  private job: THREE.Mesh;
  private markMat: THREE.MeshBasicMaterial;
  private ringInMat: THREE.MeshBasicMaterial;
  private flashT = 9;
  private flashColor = 0xffffff;
  private flashAt = new THREE.Vector3();
  private sun: THREE.DirectionalLight;
  private clock = 0;
  private camPos = new THREE.Vector3(0, 21, 70);
  private camLook = new THREE.Vector3(0, 4, 14);
  private snap = true;
  private w = 2;
  private h = 1;
  private pr = 1;
  private slow = 0;
  private quality = 0;
  private spin = 0;
  private disposables: { dispose(): void }[] = [];
  private tmp = new THREE.Vector3();

  private arena: Arena | null = null;
  private trail: THREE.Mesh[] = [];
  private trailOn = 0;
  private punch = 0;
  private clockTex: THREE.CanvasTexture | null = null;
  private clockText = "";
  private clockFace: THREE.MeshBasicMaterial | null = null;

  /** With `away` it is game night in the arena; without, the practice gym. */
  constructor(canvas: HTMLCanvasElement, kit: CourtKit, away?: CourtKit | undefined, private readonly angle: () => string = () => "standard") {
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" }));
    r.setClearColor(0x07090d);
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.02;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.pr = Math.min(2, typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1);
    r.setPixelRatio(this.pr);
    this.scene.fog = new THREE.Fog(0x07090d, away ? 130 : 90, away ? 260 : 190);

    const pm = new THREE.PMREMGenerator(r);
    const env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = env;
    this.scene.environmentIntensity = 0.32;
    pm.dispose();
    this.disposables.push(env);

    this.scene.add(new THREE.HemisphereLight(0xe6ecff, 0x4a3520, 0.72));
    const sun = (this.sun = new THREE.DirectionalLight(0xfff1dc, 1.75));
    sun.position.set(9, 46, 34);
    sun.target.position.set(0, 0, 20);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    const sc = sun.shadow.camera;
    sc.left = -34;
    sc.right = 34;
    sc.top = 34;
    sc.bottom = -34;
    sc.near = 5;
    sc.far = 110;
    sc.updateProjectionMatrix();
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.04;
    this.scene.add(sun, sun.target);
    const rim = new THREE.DirectionalLight(0xa9c4ff, 0.5);
    rim.position.set(-20, 26, -18);
    this.scene.add(rim);

    if (away) {
      const { main, trim, mainCss, trimCss } = paints(kit);
      this.arena = new Arena({ main, trim, mainCss, trimCss, name: kit.name, city: kit.city, ab: kit.ab, away: paints(away).main, awayName: away.name });
      this.scene.add(this.arena.group);
      this.disposables.push(this.arena);
    }
    this.build(kit);

    // Ball.
    const ballTex = new THREE.CanvasTexture(paintBall());
    ballTex.colorSpace = THREE.SRGBColorSpace;
    const ballMat = new THREE.MeshStandardMaterial({ map: ballTex, roughness: 0.7 });
    const ballGeo = new THREE.SphereGeometry(CT.ballR, 20, 14);
    this.ball = new THREE.Mesh(ballGeo, ballMat);
    this.ball.castShadow = true;
    this.scene.add(this.ball);
    this.ballBlob = new THREE.Mesh(this.parts.blob, this.shadowMat);
    this.ballBlob.rotation.x = -Math.PI / 2;
    this.scene.add(this.ballBlob);
    this.disposables.push(ballTex, ballMat, ballGeo);

    const tGeo = new THREE.SphereGeometry(1, 8, 6);
    this.disposables.push(tGeo);
    for (let i = 0; i < 12; i++) {
      const m = new THREE.MeshBasicMaterial({ color: 0x35e08a, transparent: true, opacity: 0.5 * (1 - i / 12), depthWrite: false });
      const o = new THREE.Mesh(tGeo, m);
      o.scale.setScalar(CT.ballR * (0.85 - i * 0.05));
      o.visible = false;
      this.trail.push(o);
      this.scene.add(o);
      this.disposables.push(m);
    }

    // Release cue: a ring on the floor that closes on a fixed ring at the shooter's feet.
    this.ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide });
    this.ringInMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide });
    const outGeo = new THREE.RingGeometry(0.9, 1, 56);
    const inGeo = new THREE.RingGeometry(0.84, 1, 56);
    this.ringOut = new THREE.Mesh(outGeo, this.ringMat);
    this.ringIn = new THREE.Mesh(inGeo, this.ringInMat);
    for (const m of [this.ringOut, this.ringIn]) {
      m.rotation.x = -Math.PI / 2;
      m.visible = false;
      m.renderOrder = 2;
      this.scene.add(m);
    }
    // Your player: a ring under his feet.
    this.markMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide });
    const markGeo = new THREE.RingGeometry(1.25, 1.45, 40);
    this.mark = new THREE.Mesh(markGeo, this.markMat);
    this.mark.rotation.x = -Math.PI / 2;
    this.mark.renderOrder = 2;
    this.mark.visible = false;
    this.scene.add(this.mark);
    const jobMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide });
    const jobGeo = new THREE.RingGeometry(0.75, 0.95, 28);
    this.job = new THREE.Mesh(jobGeo, jobMat);
    this.job.rotation.x = -Math.PI / 2;
    this.job.renderOrder = 2;
    this.job.visible = false;
    this.scene.add(this.job);
    this.disposables.push(jobMat, jobGeo);
    this.disposables.push(this.ringMat, this.ringInMat, outGeo, inGeo, this.shadowMat, this.markMat, markGeo);

  }

  /** The practice gym: painted block walls, banners, rafters and a rack of balls. */
  private gym(kit: CourtKit, keep: <T extends { dispose(): void }>(o: T) => T, tex: (cv: HTMLCanvasElement) => THREE.CanvasTexture) {
    const { main, trim } = paints(kit);
    // Walls of the gym: behind the basket and down both sides.
    const wallH = 34;
    const wall = (w: number, words: boolean) => {
      const g = keep(new THREE.PlaneGeometry(w, wallH));
      const m = keep(new THREE.MeshStandardMaterial({ map: tex(paintWall(kit, w, wallH, words)), roughness: 0.9 }));
      const o = new THREE.Mesh(g, m);
      o.position.y = wallH / 2;
      return o;
    };
    const FZ1 = CT.len - FY0;
    const back = wall(FX1 - FX0, true);
    back.position.set(X((FX0 + FX1) / 2), wallH / 2, FY0);
    const front = wall(FX1 - FX0, true);
    front.rotation.y = Math.PI;
    front.position.set(X((FX0 + FX1) / 2), wallH / 2, FZ1);
    const left = wall(FZ1 - FY0, false);
    left.rotation.y = Math.PI / 2;
    left.position.set(X(FX0), wallH / 2, (FY0 + FZ1) / 2);
    const right = wall(FZ1 - FY0, false);
    right.rotation.y = -Math.PI / 2;
    right.position.set(X(FX1), wallH / 2, (FY0 + FZ1) / 2);
    this.scene.add(back, front, left, right);

    // Banners high on the back wall.
    const bannerGeo = keep(new THREE.PlaneGeometry(3.4, 6));
    const bannerA = keep(new THREE.MeshStandardMaterial({ color: main, roughness: 0.85 }));
    const bannerB = keep(new THREE.MeshStandardMaterial({ color: trim, roughness: 0.85 }));
    for (let i = 0; i < 8; i++) {
      const b = new THREE.Mesh(bannerGeo, i % 2 ? bannerB : bannerA);
      b.position.set(-24.5 + i * 7, 26.5, FY0 + 0.15);
      this.scene.add(b);
    }

    // Rafter lights: bright panels overhead (they glow; the real light is the one sun above).
    const panelGeo = keep(new THREE.PlaneGeometry(7, 2.2));
    const panelMat = keep(new THREE.MeshBasicMaterial({ color: 0xfff6e2 }));
    const trussMat = keep(new THREE.MeshStandardMaterial({ color: 0x14171c, roughness: 0.8 }));
    const trussGeo = keep(new THREE.BoxGeometry(FX1 - FX0, 0.7, 0.7));
    for (let z = 2; z <= 92; z += 15) {
      const truss = new THREE.Mesh(trussGeo, trussMat);
      truss.position.set(0, 33.2, z);
      this.scene.add(truss);
      for (const x of [-22, -7.5, 7.5, 22]) {
        const p = new THREE.Mesh(panelGeo, panelMat);
        p.rotation.x = Math.PI / 2;
        p.position.set(x, 32.7, z);
        this.scene.add(p);
      }
    }

    // A rack of balls by the sideline.
    const rackMat = keep(new THREE.MeshStandardMaterial({ color: 0x23272e, roughness: 0.5, metalness: 0.6 }));
    const rackGeo = keep(new THREE.BoxGeometry(5.2, 0.12, 1.1));
    const rackLeg = keep(new THREE.BoxGeometry(0.12, 3.2, 0.12));
    const spare = keep(new THREE.SphereGeometry(CT.ballR, 12, 8));
    const spareMat = keep(new THREE.MeshStandardMaterial({ color: 0xd9692a, roughness: 0.7 }));
    const rack = new THREE.Group();
    for (const y of [1.1, 2.3, 3.5]) {
      const s = new THREE.Mesh(rackGeo, rackMat);
      s.position.y = y - 0.45;
      rack.add(s);
      for (let i = 0; i < 5; i++) {
        const b = new THREE.Mesh(spare, spareMat);
        b.position.set(-1.9 + i * 0.95, y, 0);
        b.castShadow = true;
        rack.add(b);
      }
    }
    for (const x of [-2.55, 2.55]) {
      const l = new THREE.Mesh(rackLeg, rackMat);
      l.position.set(x, 1.6, 0);
      rack.add(l);
    }
    rack.position.set(X(-5.5), 0, 21);
    rack.rotation.y = Math.PI / 2;
    this.scene.add(rack);
  }

  /** Floor, walls, lights and the hoop. */
  private build(kit: CourtKit) {
    const { main } = paints(kit);
    const keep = <T extends { dispose(): void }>(o: T) => {
      this.disposables.push(o);
      return o;
    };
    const tex = (cv: HTMLCanvasElement) => {
      const t = keep(new THREE.CanvasTexture(cv));
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
      return t;
    };

    // Floor.
    const floorGeo = keep(new THREE.PlaneGeometry(FX1 - FX0, FY1 - FY0));
    const floorMat = keep(new THREE.MeshStandardMaterial({ map: tex(paintFloor(kit)), roughness: 0.36, metalness: 0, envMapIntensity: 1.5 }));
    // One painted half, laid down twice end to end.
    for (const far of [false, true]) {
      const floor = new THREE.Mesh(floorGeo, floorMat);
      floor.rotation.x = -Math.PI / 2;
      floor.rotation.z = far ? Math.PI : 0;
      floor.position.set(X((FX0 + FX1) / 2), 0, far ? CT.len - (FY0 + FY1) / 2 : (FY0 + FY1) / 2);
      floor.receiveShadow = true;
      this.scene.add(floor);
    }

    if (!this.arena) this.gym(kit, keep, tex);

    // The hoops, one at each end.
    for (const far of [false, true]) {
    const hoop = new THREE.Group();
    const rimGroup = new THREE.Group();
    const pad = keep(new THREE.MeshStandardMaterial({ color: main, roughness: 0.75 }));
    const steel = keep(new THREE.MeshStandardMaterial({ color: 0x1a1d22, roughness: 0.45, metalness: 0.7 }));
    const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, rx = 0) => {
      const g = keep(new THREE.BoxGeometry(w, h, d));
      const o = new THREE.Mesh(g, m);
      o.position.set(x, y, z);
      o.rotation.x = rx;
      o.castShadow = true;
      hoop.add(o);
      return o;
    };
    box(3.4, 4.2, 4.4, pad, 0, 2.1, -6.2); // padded base
    box(0.9, 8.5, 0.9, steel, 0, 6.4, -6.0, 0); // post
    box(0.75, 0.75, 8.6, steel, 0, 11.3, -2.0, -0.33); // arm out to the board
    box(0.5, 0.5, 5.4, steel, 0, 9.3, -3.4, -0.72); // brace
    // Backboard: glass with the white outline, padding along the bottom edge.
    const glassGeo = keep(new THREE.PlaneGeometry(6, 3.5));
    const boardTex = tex(paintBoard());
    const glass = new THREE.Mesh(glassGeo, keep(new THREE.MeshStandardMaterial({ map: boardTex, transparent: true, roughness: 0.08, metalness: 0.1, side: THREE.DoubleSide, envMapIntensity: 2.2 })));
    glass.position.set(0, 10.75, CT.boardY);
    hoop.add(glass);
    box(6.1, 0.22, 0.22, pad, 0, 8.98, CT.boardY);
    // Shot clock box on top (lit in games; dark in the gym).
    box(2.3, 1.25, 0.5, steel, 0, 13.3, CT.boardY - 0.3);
    if (this.arena) {
      if (!this.clockTex) {
        const cv = document.createElement("canvas");
        cv.width = 128;
        cv.height = 72;
        this.clockTex = tex(cv);
        this.clockFace = keep(new THREE.MeshBasicMaterial({ map: this.clockTex, toneMapped: false }));
      }
      const f = new THREE.Mesh(keep(new THREE.PlaneGeometry(2.1, 1.1)), this.clockFace!);
      f.position.set(0, 13.3, CT.boardY - 0.03);
      hoop.add(f);
    }
    // Rim, its neck, and the net.
    const rimGeo = keep(new THREE.TorusGeometry(CT.rimR, 0.045, 8, 28));
    const rimMat = keep(new THREE.MeshStandardMaterial({ color: 0xe8502a, roughness: 0.4, metalness: 0.35 }));
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.castShadow = true;
    rimGroup.add(rim);
    rimGroup.position.set(0, CT.rimH, CT.rimY);
    hoop.add(rimGroup);
    // Net: a tapered open tube drawn as its wires.
    const netGeo = keep(new THREE.CylinderGeometry(CT.rimR, CT.rimR * 0.62, 1.45, 14, 4, true));
    const netMat = keep(new THREE.MeshBasicMaterial({ color: 0xf3f3f3, wireframe: true, transparent: true, opacity: 0.85 }));
    const net = new THREE.Mesh(netGeo, netMat);
    net.position.set(0, -0.74, 0);
    rimGroup.add(net);
    this.nets.push(net);
    this.rims.push(rimGroup);
    const neckGeo = keep(new THREE.BoxGeometry(0.42, 0.1, 0.55));
    const neck = new THREE.Mesh(neckGeo, rimMat);
    neck.position.set(0, CT.rimH - 0.03, CT.boardY + 0.28);
    hoop.add(neck);
    if (far) {
      hoop.rotation.y = Math.PI;
      hoop.position.z = CT.len;
    }
    this.scene.add(hoop);
    }
  }

  /** A spot in the game's view, in the scene. */
  private wx(x: number) {
    return this.flip ? -X(x) : X(x);
  }
  private wz(y: number) {
    return this.flip ? CT.len - y : y;
  }

  resize(w: number, h: number) {
    this.w = Math.max(2, w);
    this.h = Math.max(2, h);
    this.renderer.setSize(this.w, this.h, false);
    this.cam.aspect = this.w / this.h;
    // Wide enough to see sideline to sideline whichever way the screen is turned.
    const hfov = this.cam.aspect >= 1.3 ? 62 : 46;
    this.cam.fov = (2 * Math.atan(Math.tan((hfov * Math.PI) / 360) / this.cam.aspect) * 180) / Math.PI;
    if (this.cam.aspect < 1.3) this.cam.fov = Math.min(64, this.cam.fov);
    this.cam.updateProjectionMatrix();
  }

  /** Make (or remake) the players when who is on the floor changes. */
  private sync(sim: HoopSim, kits: [CourtKit, CourtKit]) {
    const key = sim.ents.map((e) => `${e.pl.id}:${e.team}`);
    if (key.length === this.rigFor.length && key.every((k, i) => k === this.rigFor[i])) return;
    if (!this.looks.length) {
      this.looks = kits.map((kit, side) => {
        const { main, trim } = paints(kit);
        // Home wears the color, visitors wear white.
        const body = side === 0 ? main : new THREE.Color("#f3f3f0");
        const edge = side === 0 ? trim : main.clone();
        // White jerseys need a dark number: a pale team color is deepened until it reads.
        for (let k = 0; side === 1 && k < 6 && edge.r * 0.21 + edge.g * 0.72 + edge.b * 0.07 > 0.16; k++) edge.multiplyScalar(0.7);
        return {
          body: `#${body.getHexString()}`,
          edge: `#${edge.getHexString()}`,
          word: kit.ab,
          jersey: new THREE.MeshStandardMaterial({ color: body, roughness: 0.78 }),
          shorts: new THREE.MeshStandardMaterial({ color: body, roughness: 0.82 }),
          trim: new THREE.MeshStandardMaterial({ color: edge, roughness: 0.8 }),
          ink: `#${edge.getHexString()}`,
        };
      });
    }
    // Only the men who changed are rebuilt (a substitution), so a sub never drops a frame.
    const first = !this.rigs.length || this.rigs.length !== sim.ents.length;
    if (first) {
      for (const r of this.rigs) {
        this.scene.remove(r.root, r.blob);
        r.dispose();
      }
      this.rigs = [];
      this.snap = true;
    }
    sim.ents.forEach((e, i) => {
      const old = this.rigs[i];
      if (old && this.rigFor[i] === key[i]) return;
      if (old) {
        this.scene.remove(old.root, old.blob);
        old.dispose();
      }
      const rig = new Rig(e, this.parts, this.looks[e.team]!, this.shadowMat);
      this.scene.add(rig.root, rig.blob);
      this.rigs[i] = rig;
    });
    this.rigFor = key;
  }

  /** React to what just happened in the game (net, rim, release flash). */
  events(sim: HoopSim, evs: readonly Ev[]) {
    for (const ev of evs) {
      this.react(sim, ev);
      if (ev.k === "make") {
        this.netT = 0;
        if (!ev.swish) this.rimT = 0;
      } else if (ev.k === "miss" && !ev.air) this.rimT = 0;
      else if (ev.k === "release" && !ev.auto && ev.kind !== "dunk") {
        const e = sim.ents[ev.e]!;
        this.flashT = 0;
        this.flashColor = GRADE_COLOR[ev.grade] ?? 0xffffff;
        this.flashAt.set(this.wx(e.x), 0.05, this.wz(e.y));
      }
    }
  }

  /** The building and the players answer: boards, crowd, a fist pump, hands on heads. */
  private react(sim: HoopSim, ev: Ev) {
    const a = this.arena;
    // The crowd is the home team's (team 0 in a game, the offense on the practice floor).
    const home = (i: number) => (sim.ents[i]?.team ?? 0) === 0;
    if (ev.k === "pass") this.rigs[ev.e]?.act("pass");
    else if (ev.k === "release") this.trailOn = ev.grade === "perfect" && ev.kind !== "ft" ? 1 : 0;
    else if (ev.k === "make") {
      const big = ev.kind === "dunk" || ev.pts === 3;
      this.rigs[ev.e]?.act(ev.kind === "dunk" ? "slam" : "cheer");
      if (ev.kind === "dunk") this.punch = 1;
      if (big) a?.shout(ev.kind === "dunk" ? "SLAM DUNK" : "THREE!", home(ev.e));
      if (home(ev.e)) a?.cheer(big ? 0.95 : 0.5);
    } else if (ev.k === "block") {
      this.punch = 0.7;
      a?.shout("BLOCKED!", home(ev.by));
      if (home(ev.by)) a?.cheer(0.9);
      this.rigs[ev.by]?.act("cheer");
    } else if (ev.k === "steal") {
      a?.shout("STEAL!", home(ev.by));
      if (home(ev.by)) a?.cheer(0.75);
    } else if (ev.k === "foul") this.rigs[ev.by]?.act("sad");
    else if (ev.k === "final" && !sim.opts.start && sim.score[0] > sim.score[1]) this.win();
  }

  /** The home team won it: confetti. */
  win() {
    this.arena?.win();
    this.arena?.shout("FINAL", true);
  }

  /** Where a spot in the game lands on the screen: [x, y] in pixels of the canvas box, or null if behind the camera. */
  project(x: number, y: number, z: number): [number, number] | null {
    this.tmp.set(this.wx(x), z, this.wz(y)).project(this.cam);
    if (this.tmp.z > 1) return null;
    return [(this.tmp.x * 0.5 + 0.5) * this.w, (-this.tmp.y * 0.5 + 0.5) * this.h];
  }

  /** Top of a player's head on the screen. */
  headOf(e: Ent): [number, number] | null {
    return this.project(e.x, e.y, e.z + e.pl.ht / 12 + 0.5);
  }

  /** Move everything along without drawing (screenshots settle the camera this way). */
  pose(sim: HoopSim, dt: number) {
    if (this.kitsNow) this.frame(sim, this.kitsNow, dt, sim.handler()?.i ?? 0, false);
  }
  private kitsNow: [CourtKit, CourtKit] | null = null;

  frame(sim: HoopSim, kits: [CourtKit, CourtKit], dt: number, focus: number, draw = true) {
    this.kitsNow = kits;
    this.sync(sim, kits);
    this.clock += dt;
    const b = sim.ball;
    const flip = sim.game && sim.offTeam === 1;
    if (flip !== this.flip) {
      this.swing = 0;
      // Same picture as a moment ago, then swing round to the other basket.
      this.yaw += flip ? -Math.PI : Math.PI;
      if (this.snap) this.yaw = 0;
    }
    this.flip = flip;
    this.end = flip ? 1 : 0;
    this.swing += dt;

    for (let i = 0; i < sim.ents.length; i++) {
      const e = sim.ents[i]!;
      this.rigs[i]!.update(e, dt, this.clock, b.state === "held" && b.holder === i, sim.mode === "half" && e.side === 1, flip);
    }

    // Ball: in a hand while held (dribbled when he isn't shooting), otherwise where the game says.
    // Worked out in the game's view (x across from the middle, z away from the basket), then placed in the scene.
    const vx = (v: THREE.Vector3) => (flip ? -v.x : v.x);
    const vz = (v: THREE.Vector3) => (flip ? CT.len - v.z : v.z);
    let bx = X(b.x);
    let by = b.z;
    let bz = b.y;
    if (b.state === "held") {
      const e = sim.ents[b.holder]!;
      const rig = this.rigs[b.holder]!;
      if (e.act === "idle") {
        const sp = Math.hypot(e.vx, e.vy);
        const beat = (this.clock * (1.9 + clamp(sp / 13, 0, 1) * 1.3)) % 1;
        const top = rig.H * 0.47;
        const up = Math.sin(beat * Math.PI);
        // Out in front of the right hand, further ahead the faster he goes.
        const fx = Math.cos(e.dir);
        const fy = Math.sin(e.dir);
        const side = rig.H * 0.2;
        const ahead = rig.H * 0.12 + sp * 0.05;
        bx = X(e.x) + fx * ahead + fy * side;
        bz = e.y + fy * ahead - fx * side;
        by = CT.ballR + (top - CT.ballR) * up;
      } else {
        bx = vx(rig.hand);
        by = rig.hand.y + CT.ballR * 0.7;
        bz = vz(rig.hand);
      }
      this.spin += dt * 6;
    } else if (b.state === "shot" && b.fl && b.fl.t < 5) {
      // Blend out of the hand over the first few steps so the release doesn't pop.
      const rig = this.rigs[b.fl.shooter]!;
      const u = b.fl.t / 5;
      bx = lerpN(vx(rig.hand), bx, u);
      by = lerpN(rig.hand.y + CT.ballR, by, u);
      bz = lerpN(vz(rig.hand), bz, u);
      this.spin -= dt * 9;
    } else this.spin -= dt * (b.state === "shot" ? 9 : 3);
    const wbx = flip ? -bx : bx;
    const wbz = flip ? CT.len - bz : bz;
    this.ball.position.set(wbx, by, wbz);
    this.ball.rotation.x = this.spin;
    this.ballBlob.position.set(wbx, 0.03, wbz);
    // The one shadow light travels with the ball so both ends are lit the same.
    this.sun.position.set(9, 46, wbz + 14);
    this.sun.target.position.set(0, 0, wbz);
    const bs = CT.ballR * (1 + by * 0.06);
    this.ballBlob.scale.set(bs, bs, 1);

    // Net and rim shake.
    this.netT += dt;
    this.rimT += dt;
    const nk = this.netT < 0.5 ? Math.sin(this.netT * 22) * (1 - this.netT / 0.5) : 0;
    const net = this.nets[this.end]!;
    net.scale.set(1 + nk * 0.12, 1 + Math.abs(nk) * 0.34, 1 + nk * 0.12);
    net.position.y = -0.74 - Math.abs(nk) * 0.24;
    const rk = this.rimT < 0.4 ? Math.sin(this.rimT * 46) * (1 - this.rimT / 0.4) : 0;
    this.rims[this.end]!.rotation.x = rk * 0.045;

    // Release cue.
    const me = sim.ents[focus];
    // On offense the cue is on your shooter. On defense it is on the man shooting near you: jump so you are at the
    // top as the ring closes.
    let cueOn = me && me.shot && me.shot.rel < 0 && !me.shot.auto && me.shot.kind !== "dunk" ? me : null;
    const guarding = !cueOn && !!me && me.side === 1 && sim.human[1];
    if (guarding && me) {
      for (const o of sim.ents) {
        if (o.side === 0 && o.shot && o.shot.rel < 0 && o.shot.kind !== "dunk" && Math.hypot(o.x - me.x, o.y - me.y) < 10) cueOn = o;
      }
    }
    const s = cueOn?.shot;
    this.flashT += dt;
    if (cueOn && s) {
      const me = cueOn;
      const left = s.ideal - s.t;
      const target = 2.1;
      const r = Math.max(0.5, target + left * 0.13);
      const inWin = Math.abs(left) <= s.pw;
      this.ringOut.visible = this.ringIn.visible = true;
      this.ringOut.position.set(this.wx(me.x), 0.045, this.wz(me.y));
      this.ringIn.position.set(this.wx(me.x), 0.04, this.wz(me.y));
      this.ringOut.scale.set(r, r, 1);
      this.ringIn.scale.set(target, target, 1);
      this.ringMat.color.setHex(guarding ? (inWin ? GRADE_COLOR.late : GRADE_COLOR.early) : inWin ? GRADE_COLOR.perfect : left < 0 ? GRADE_COLOR.late : 0xffffff);
      this.ringInMat.color.setHex(guarding ? GRADE_COLOR.early : inWin ? GRADE_COLOR.perfect : 0xffffff);
      this.ringInMat.opacity = inWin ? 1 : 0.6;
      this.ringMat.opacity = 0.95;
    } else if (this.flashT < 0.45) {
      // The answer: the ring bursts outward in the grade's color.
      const u = this.flashT / 0.45;
      const r = 2.1 + u * 2.6;
      this.ringOut.visible = true;
      this.ringIn.visible = false;
      this.ringOut.position.copy(this.flashAt);
      this.ringOut.scale.set(r, r, 1);
      this.ringMat.color.setHex(this.flashColor);
      this.ringMat.opacity = 0.95 * (1 - u);
    } else {
      this.ringOut.visible = this.ringIn.visible = false;
    }

    // Your player's ring (five on five only, and not while the release cue is on him).
    this.mark.visible = sim.mode === "half" && !!me && !(this.ringOut.visible && cueOn === me);
    // Your job on defense: a faint ring where the computer would stand.
    this.job.visible = guarding && !!me && Math.hypot(me.tx - me.x, me.ty - me.y) > 2.2;
    if (me && this.job.visible) this.job.position.set(this.wx(me.tx), 0.03, this.wz(me.ty));
    if (me && this.mark.visible) {
      this.mark.position.set(this.wx(me.x), 0.035, this.wz(me.y));
      this.markMat.opacity = 0.6 + Math.sin(this.clock * 5) * 0.2;
    }

    // Camera: behind the play, backing off as he moves out, sliding a little with him. Five on five it stays wider
    // and follows the ball, so all ten are in the picture.
    const five = sim.mode === "half";
    const f = five ? { x: (b.x + (me?.x ?? b.x)) / 2, y: Math.min(sim.game ? 80 : 40, (b.y + (me?.y ?? b.y)) / 2) } : (me ?? sim.ents[0]!);
    const wide = this.cam.aspect >= 1.3;
    const pick = this.angle();
    const near = pick === "zoom" ? -7 : pick === "wide" ? 8 : pick === "sky" ? 4 : 0;
    const rise = pick === "zoom" ? -2.5 : pick === "wide" ? 3 : pick === "sky" ? 13 : 0;
    // How far behind the ball the camera hangs; further back when it is a long way from the basket.
    const deep = clamp(f.y, 14, 80);
    // Bringing it up, the ball handler's feet stay in the picture.
    const back = clamp(Math.max(deep, b.y), 14, 80);
    const far = Math.max(0, back - 28);
    const cz = (five ? Math.max(back + (wide ? 31 : 40) + far * 0.3, wide ? 57 : 68) : clamp(f.y + (wide ? 36 : 46), wide ? 50 : 62, 90)) + near;
    const cy = Math.min(33, (wide ? 17.5 : 22) + (cz - 57) * 0.3 + rise);
    const lookZ = (five ? deep * 0.62 + 4 - far * 0.02 : clamp(f.y * 0.62 + 2, 6, 30)) + (pick === "sky" ? 3 : 0);
    const k = this.snap ? 1 : 1 - Math.exp(-dt * (this.swing < 1.2 ? 4.5 : 3));
    this.camPos.lerp(this.tmp.set(X(f.x) * 0.36, cy, cz), k);
    this.camLook.lerp(this.tmp.set(X(f.x) * 0.55, 3.6, lookZ), k);
    this.snap = false;
    // Everything above is in the attacking team's view; turn it to face the right basket (about center court).
    this.yaw *= Math.exp(-dt * 5.2);
    if (Math.abs(this.yaw) < 0.002) this.yaw = 0;
    const turn = (flip ? Math.PI : 0) + this.yaw;
    const cs = Math.cos(turn);
    const sn = Math.sin(turn);
    const place = (v: THREE.Vector3) => this.tmp.set(v.x * cs + (v.z - CT.half) * sn, v.y, -v.x * sn + (v.z - CT.half) * cs + CT.half);
    this.cam.position.copy(place(this.camPos));
    // A dunk or a block lands with a short push in and a shake.
    this.punch = Math.max(0, this.punch - dt * 2.6);
    if (this.punch > 0) {
      this.cam.position.y += Math.sin(this.clock * 70) * 0.22 * this.punch;
      this.cam.position.x += Math.cos(this.clock * 61) * 0.16 * this.punch;
    }
    this.cam.zoom = 1 + this.punch * 0.07;
    this.cam.updateProjectionMatrix();
    this.cam.lookAt(place(this.camLook));

    // A perfect release leaves a clean trail behind the ball.
    const live = this.trailOn > 0 && b.state === "shot";
    if (!live && this.trailOn > 0 && b.state !== "shot" && b.state !== "held") this.trailOn = Math.max(0, this.trailOn - dt * 3);
    for (let i = this.trail.length - 1; i > 0; i--) this.trail[i]!.position.copy(this.trail[i - 1]!.position);
    this.trail.forEach((m, i) => {
      if (i === 0 || !live) m.position.copy(this.ball.position);
      m.visible = live && i > 1;
    });

    if (this.arena) {
      this.arena.tick(dt, this.clock);
      const txt = sim.game ? `${Math.max(0, Math.ceil(sim.clock / 60))}` : `${Math.max(0, Math.ceil(sim.clock / 60))}`;
      if (this.clockTex && txt !== this.clockText) {
        this.clockText = txt;
        const c = (this.clockTex.image as HTMLCanvasElement).getContext("2d")!;
        c.fillStyle = "#05070b";
        c.fillRect(0, 0, 128, 72);
        c.fillStyle = Number(txt) <= 5 ? "#ff4a3d" : "#ffb347";
        c.font = "900 64px ui-sans-serif, system-ui, sans-serif";
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.fillText(txt, 64, 40);
        this.clockTex.needsUpdate = true;
      }
    }

    if (!draw) return;
    this.renderer.render(this.scene, this.cam);
    this.adapt(dt);
  }

  /** Step the picture down when frames run long: fewer pixels first, then no shadow map. */
  private adapt(dt: number) {
    if (dt > 0.034) this.slow += dt;
    else this.slow = Math.max(0, this.slow - dt * 0.5);
    if (this.slow < 2.5 || this.quality >= 3) return;
    this.slow = 0;
    this.quality++;
    if (this.quality === 1) this.renderer.setPixelRatio(Math.min(this.pr, 1.5));
    else if (this.quality === 2) this.renderer.setPixelRatio(1);
    else {
      this.arena?.thin(0.55);
      this.sun.castShadow = false;
      this.renderer.shadowMap.enabled = false;
      this.scene.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.Material | undefined;
        if (m) m.needsUpdate = true;
      });
    }
    this.renderer.setSize(this.w, this.h, false);
  }

  dispose() {
    for (const r of this.rigs) r.dispose();
    for (const l of this.looks) {
      l.jersey.dispose();
      l.shorts.dispose();
      l.trim.dispose();
    }
    for (const d of this.disposables) d.dispose();
    this.parts.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}

export function canCourt(): boolean {
  try {
    const cv = document.createElement("canvas");
    return !!(cv.getContext("webgl2") || cv.getContext("webgl"));
  } catch {
    return false;
  }
}
