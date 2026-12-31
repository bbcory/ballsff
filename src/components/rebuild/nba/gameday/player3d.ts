/**
 * Rebuild NBA · Gameday — one player on the floor. A single skinned body (one draw call, one painted texture: jersey
 * with his name and number, shorts, face, shoes) on a small skeleton, posed every frame from what the game says he
 * is doing. Arms and legs are solved to targets (a hand ON the ball, feet ON the floor, a dunk AT the rim), and
 * everything eases between poses, so nothing snaps.
 *
 * It only reads the game. Colors in here are paint, not app theme, so they are fixed values.
 *
 * Player space: +z is the way he faces, +y is up, the origin is the floor between his feet. Lengths are feet.
 */
import { called } from "@/lib/rebuild/called";
import { emptied } from "@/components/rebuild/gameday/let-go";
import * as THREE from "three";
import { CT, clamp, smooth } from "@/lib/rebuild/nba/play/court";
import { MOVES, type Ent } from "@/lib/rebuild/nba/play/sim";
import { arcadeAppearance } from "./arcade-looks";
import { inkOfLook } from "@/components/rebuild/athlete/arcade";
import { appearanceOf, knownLook, type Appearance, type Sides } from "@/lib/rebuild/nba/play/appearance";
import { shapeFace } from "@/lib/rebuild/nba/play/face-shape";
import { dress } from "@/components/career/nba/world/gear3d";
import { headwear } from "./hair";
import { lookOf, PLAIN, type Look } from "./looks";
import { arcadeMoves, Athlete, BI, bodyOf, Drive, fromStanding, hostOf, infoOf, shaper, toStanding, type Build, type HandShape } from "@/components/rebuild/athlete/athlete";
import { BONES, type Move } from "@/components/rebuild/athlete/athlete-data";
import { EARNED, plainFinish, roll, type Finish } from "./finishes";
import { DUNKED, type Fall, fallAt, type Falls, startFall } from "./falls";
import { Feel, HANGS, slamOf, threeOf } from "./feel";
import { Keen } from "./keen";
import { gaitOf, runCheerOf, whyOf, type Why } from "./runs";
import { boardOf, contestOf, EMOTES, emoteOf, HANDS, passOf, stanceOf } from "./acts";
import { has as here, ready } from "@/components/rebuild/athlete/packs";
import { armsLeftUp, contestBy, DOWN, fallAt as lieAt, lostTo, RISE, type Rise, riseAt, riseTo, laneOf, moveTell, netAt, passTell, throwIn, tellAt, guardOf, HELD, KIN, LEFTWARD, oneOf, passFlip, passPool, type Pool, slideOf, standOf, takePool, TWO_HANDS, parkPass, parkTake, type Moment, overHim } from "./acts2";
import { DUO } from "./duo";
import type { Skills } from "../../gameday/fit";
import { fineOf } from "@/lib/rebuild/nba/play/career";
import { skillsOf } from "./finishes";
import { dribbleOf, handleOf } from "./handle";
import { GIVES, GivesWay, stillAhead } from "./gives-way";
import { clears, letGo, NET } from "./off-net";
import { onHips } from "./idle-hands";
import { across, beyond, HOOKS, ownSide, PostActs, postLoops, stanceOf as postStance } from "./post-moves";
import { ComesOut } from "./guarding";
import type { Body } from "./habits";
import { BIG, bigLean } from "./big";
import { leanOver } from "./over";
import { SAID, showOf } from "./street";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { street } from "@/components/rebuild/athlete/arcade";
import { heroReady, makeHero } from "@/components/rebuild/athlete/hero";
import type { Sway } from "@/components/rebuild/athlete/sway";
import { gearOf } from "@/components/rebuild/athlete/hero-look";
import { addClip, M, MO_N, realReady, strideOf, type ClipId } from "./mocap";

const TAU = Math.PI * 2;
const X = (x: number) => x - CT.rimX;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

export function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** What a team wears. */
export interface TeamLook {
  body: string;
  edge: string;
  ink: string;
  word: string;
}

/** What the scene tells a player each frame (scene coordinates). */
export interface RigCtx {
  dt: number;
  clock: number;
  flip: boolean;
  /** He has the ball in his hands. */
  has: boolean;
  /** He is defending. */
  guard: boolean;
  /** A shot is up and he has nobody to box out (rebound-stance.ts): his arms stay his own. */
  narrow?: boolean;
  /** A free throw is being shot. */
  atLine?: boolean;
  /** Where the game says the ball is, and what it is doing. */
  ball: THREE.Vector3;
  /** Arcade: where it was drawn last. */
  shown?: THREE.Vector3 | undefined;
  /** How far it goes in the next tenth of a second, while it is a shot. */
  goes?: THREE.Vector3 | undefined;
  ballState: "held" | "shot" | "pass" | "loose" | "net";
  /** A pass on its way to him: 0…1 along its flight, else −1. */
  incoming: number;
  /** He guards the man with the ball. */
  onBall: boolean;
  /** That man is going up with a jump shot, right in front of him. */
  face?: boolean;
  /** What is on its way to him was thrown up for him to finish. */
  lob?: boolean;
  /** The other team's man with the ball and how he is going (scene feet): nobody is drawn inside him. */
  runs?: { x: number; z: number; vx: number; vz: number; ball: THREE.Vector3; chest: THREE.Vector3 } | null;
  /** The half second after a shot: whoever it is he is not to be drawn inside of as the shooter comes down (that man's chest). */
  under?: THREE.Vector3 | null;

  /** Where a pass that is on its way to him is going to be caught. */
  meet?: THREE.Vector3 | undefined;
  /** The rim the offense is attacking. */
  rim: THREE.Vector3;
  /** The nearest opponent, for keeping the ball away from him (scene coordinates), or null. */
  threat: THREE.Vector3 | null;
  /** That man as he is drawn: his hips, his head and his knees (arcade moves only). */
  wall?: readonly [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3] | null;
  /** The play is over (a basket, a whistle, somebody else at the line), the last step of play before that, and the step it is now. */
  dead?: boolean;
  /** Arcade rules: he is winding up (which way, on the scene's floor; how far in, of how long, in steps; its name). Never whether he means it. */
  tell?: { k: "move" | "pass"; /** Which move it is: a drive and a crossover ask the man guarding him for different things. */ move?: string; x: number; z: number; t: number; T: number; n: number } | null;
  /** Arcade rules: he is the one taking it out of the net and throwing it in (steps since the basket, or since he had it). */
  out?: { t: number; taken: boolean } | null;
  stop?: number | undefined;
  n?: number;
  /** This is the park. */
  park?: boolean;
  /** One on one at the Cage: the one way he stands (habits.ts). */
  habit?: Body | null;
  /** The park, after a basket: he takes it up top, and nothing is live yet. */
  carry?: boolean;
  /** The park: he stands there with the ball and nobody presses him. */
  show?: boolean;
}

// ── the painted texture ─────────────────────────────────────────────────────

const AW = 1024;
const AH = 512;
type Rect = [number, number, number, number];
const R_JERSEY: Rect = [0, 0, 512, 304];
const R_SHORTS: Rect = [0, 304, 512, 208];
const R_HEAD: Rect = [512, 0, 384, 384];
const R_SHOE: Rect = [896, 0, 128, 128];
/** Tattooed arms: round the arm across, shoulder at the top. */
const R_INK: Rect = [896, 128, 128, 256];
/** His own left is the rig's +x. */
const onSide = (s: Sides, sd: number) => s === "both" || s === (sd > 0 ? "left" : "right");
const SW = { skin: 0, sock: 1, sleeve: 2, band: 3, hair: 4, palm: 5, tights: 6, white: 7 } as const;
const swRect = (i: number): Rect => [512 + 64 * (i % 8), 384 + 64 * Math.floor(i / 8), 64, 64];

/** A spot inside a painted region: s across (0…1), t up (0…1). */
const uvIn = (r: Rect, s: number, t: number, pad = 3): [number, number] => [(r[0] + pad + s * (r[2] - pad * 2)) / AW, 1 - (r[1] + pad + (1 - t) * (r[3] - pad * 2)) / AH];
const flat = (i: number) => {
  const p = uvIn(swRect(i), 0.5, 0.5);
  return () => p;
};

function shade(hex: string, k: number): string {
  const c = new THREE.Color(hex);
  if (k <= 1) c.multiplyScalar(k);
  else c.lerp(new THREE.Color("#ffffff"), k - 1);
  return `#${c.getHexString()}`;
}

interface Style {
  shoe: string;
  sole: string;
  accent: string;
  sock: string;
  sleeve: boolean;
  wrist: number;
  tights: boolean;
  headband: boolean;
  kneePad: boolean;
}

function styleOf(h: number, look: TeamLook): Style {
  const shoes = ["#f4f4f2", "#15171c", look.body === "#f3f3f0" ? look.edge : look.body, "#f4f4f2", "#e8452c", "#15171c", "#35d0c0", "#f6c843"];
  const shoe = shoes[(h >>> 5) % shoes.length]!;
  return {
    shoe,
    sole: shoe === "#f4f4f2" ? "#e9e6dd" : "#f4f4f2",
    accent: [look.edge, "#f4f4f2", "#ff5a3c", "#15171c"][(h >>> 9) % 4]!,
    sock: (h >>> 3) % 4 === 0 ? "#15171c" : "#f4f4f2",
    sleeve: (h >>> 12) % 5 === 0,
    wrist: (h >>> 14) % 4,
    tights: (h >>> 17) % 7 === 0,
    headband: (h >>> 19) % 6 === 0,
    kneePad: (h >>> 22) % 5 === 0,
  };
}

/** The face for the modelled head: eyes, brows, nose, lips, and whatever hair is short enough to be painted. */
function paintFace(c: CanvasRenderingContext2D, ap: Appearance, seed: number) {
  const [x0, y0, w, h] = R_HEAD;
  const cx = w / 2;
  const skin = ap.skin;
  const hairCol = ap.hair.color;
  const faceCol = ap.face.color;
  c.save();
  c.translate(x0, y0);
  c.beginPath();
  c.rect(0, 0, w, h);
  c.clip();
  c.fillStyle = skin;
  c.fillRect(0, 0, w, h);
  // A little life in the skin: warmer cheeks, cooler jaw.
  for (const sd of [-1, 1]) {
    const g = c.createRadialGradient(cx + sd * w * 0.09, h * 0.54, 2, cx + sd * w * 0.09, h * 0.54, 34);
    g.addColorStop(0, "rgba(190,70,50,0.13)");
    g.addColorStop(1, "rgba(190,70,50,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  }
  const long = ap.hair.style === "wavy" || ap.hair.style === "long";
  const line = (x: number) => {
    const d = Math.abs(x / w - 0.5);
    if (d < 0.1) return h * (0.262 + d * 0.22);
    if (d < 0.17) return h * lerp(0.285, 0.49, smooth((d - 0.1) / 0.07));
    if (d < 0.22) return h * lerp(0.49, 0.42, smooth((d - 0.17) / 0.05));
    return h * lerp(0.42, long ? 0.78 : 0.7, smooth((d - 0.22) / 0.2));
  };
  const cap = (alpha: number, grow: number) => {
    c.globalAlpha = alpha;
    c.fillStyle = hairCol;
    c.beginPath();
    c.moveTo(0, 0);
    for (let x = 0; x <= w; x += 4) c.lineTo(x, line(x) + grow);
    c.lineTo(w, 0);
    c.closePath();
    c.fill();
    c.globalAlpha = 1;
  };
  if (ap.hair.style === "bald") cap(0.05, 0);
  else {
    // A fade: soft at the edge, solid above it.
    cap(0.16, 14);
    cap(0.3, 7);
    cap(ap.hair.style === "buzz" ? 0.72 : 0.95, 0);
  }
  const f = ap.face.style;
  const jaw = (alpha: number, blur: number) => {
    c.globalAlpha = alpha;
    c.fillStyle = faceCol;
    c.shadowColor = faceCol;
    c.shadowBlur = blur;
    c.beginPath();
    c.moveTo(cx - w * 0.172, h * 0.45);
    c.bezierCurveTo(cx - w * 0.21, h * 0.62, cx - w * 0.19, h * 0.76, cx - w * 0.1, h * 0.815);
    c.lineTo(cx + w * 0.1, h * 0.815);
    c.bezierCurveTo(cx + w * 0.19, h * 0.76, cx + w * 0.21, h * 0.62, cx + w * 0.172, h * 0.45);
    c.quadraticCurveTo(cx + w * 0.152, h * 0.735, cx + w * 0.072, h * 0.66);
    c.lineTo(cx + w * 0.056, h * 0.612);
    c.quadraticCurveTo(cx, h * 0.588, cx - w * 0.056, h * 0.612);
    c.lineTo(cx - w * 0.072, h * 0.66);
    c.quadraticCurveTo(cx - w * 0.152, h * 0.735, cx - w * 0.172, h * 0.45);
    c.fill();
    c.shadowBlur = 0;
    c.globalAlpha = 1;
  };
  const tash = (alpha: number, t: number) => {
    c.globalAlpha = alpha;
    c.strokeStyle = faceCol;
    c.lineWidth = t;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(cx - 21, h * 0.622);
    c.quadraticCurveTo(cx - 9, h * 0.594, cx, h * 0.602);
    c.quadraticCurveTo(cx + 9, h * 0.594, cx + 21, h * 0.622);
    c.stroke();
    c.globalAlpha = 1;
  };
  const chin = (alpha: number, rx: number, ry: number) => {
    c.globalAlpha = alpha;
    c.fillStyle = faceCol;
    c.shadowColor = faceCol;
    c.shadowBlur = 5;
    c.beginPath();
    c.ellipse(cx, h * 0.755, rx, ry, 0, 0, TAU);
    c.fill();
    c.fillRect(cx - 3.5, h * 0.678, 7, 14);
    c.shadowBlur = 0;
    c.globalAlpha = 1;
  };
  if (f === "stubble") {
    jaw(0.14, 10);
    tash(0.4, 5);
  } else if (f === "goatee") {
    jaw(0.08, 10);
    tash(0.35, 4);
    chin(0.95, 17, 20);
  } else if (f === "circle") {
    jaw(0.12, 10);
    tash(0.92, 6.5);
    chin(0.95, 21, 21);
    c.strokeStyle = faceCol;
    c.lineWidth = 5;
    for (const sd of [-1, 1]) {
      c.beginPath();
      c.moveTo(cx + sd * 22, h * 0.622);
      c.quadraticCurveTo(cx + sd * 27, h * 0.68, cx + sd * 18, h * 0.735);
      c.stroke();
    }
  } else if (f !== "none") {
    jaw(f === "beard" ? 0.66 : 0.96, 8);
    tash(f === "beard" ? 0.8 : 1, f === "beard" ? 6 : 8);
  }

  // Eyes: open, level, looking where he's going.
  const ey = h * 0.437;
  const brow = 4.6 + (seed % 5) * 0.45;
  const arch = ((seed >>> 3) % 5) - 1;
  for (const sd of [-1, 1]) {
    const ex = cx + sd * w * 0.06;
    const sock = c.createRadialGradient(ex + sd * 2, ey - 6, 2, ex + sd * 2, ey - 5, 14);
    sock.addColorStop(0, "rgba(0,0,0,0.17)");
    sock.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = sock;
    c.fillRect(ex - 22, ey - 22, 44, 42);
    c.save();
    c.beginPath();
    c.moveTo(ex - 9.6, ey + 0.6);
    c.quadraticCurveTo(ex, ey - 8.6, ex + 9.6, ey + 0.2);
    c.quadraticCurveTo(ex, ey + 6.6, ex - 9.6, ey + 0.6);
    c.clip();
    c.fillStyle = "#eee7dd";
    c.fillRect(ex - 12, ey - 10, 24, 20);
    c.fillStyle = "#2e1c11";
    c.beginPath();
    c.arc(ex, ey - 0.6, 4.3, 0, TAU);
    c.fill();
    c.fillStyle = "#080505";
    c.beginPath();
    c.arc(ex, ey - 0.6, 2.1, 0, TAU);
    c.fill();
    c.fillStyle = "rgba(0,0,0,0.28)";
    c.fillRect(ex - 12, ey - 10, 24, 7.4);
    c.fillStyle = "rgba(255,255,255,0.85)";
    c.beginPath();
    c.arc(ex + 1.8, ey - 2, 1.1, 0, TAU);
    c.fill();
    c.restore();
    c.strokeStyle = "#120c09";
    c.lineCap = "round";
    c.lineWidth = 2.3;
    c.beginPath();
    c.moveTo(ex - 9.8, ey + 0.4);
    c.quadraticCurveTo(ex, ey - 8.8, ex + 9.8, ey);
    c.stroke();
    c.strokeStyle = "rgba(0,0,0,0.22)";
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(ex - 8, ey + 4);
    c.quadraticCurveTo(ex, ey + 8.4, ex + 8, ey + 3.6);
    c.stroke();
    c.strokeStyle = ap.hair.color === "#d9cdb0" ? faceCol : shade(hairCol, 0.85);
    c.lineWidth = brow;
    c.beginPath();
    c.moveTo(ex - sd * 9.5, ey - 13);
    c.quadraticCurveTo(ex + sd * 2, ey - 18 - arch, ex + sd * 15.5, ey - 12.5);
    c.stroke();
  }
  // Nose: the sides and the nostrils, no outline.
  const wide = 9.5 + ((seed >>> 7) % 4);
  c.fillStyle = "rgba(0,0,0,0.16)";
  c.beginPath();
  c.ellipse(cx, h * 0.566, wide + 2, 4, 0, 0, TAU);
  c.fill();
  c.fillStyle = "rgba(20,5,0,0.55)";
  for (const sd of [-1, 1]) {
    c.beginPath();
    c.ellipse(cx + sd * wide * 0.52, h * 0.554, 2.7, 1.6, sd * 0.35, 0, TAU);
    c.fill();
  }
  // Lips: two shapes, not a line.
  const lipW = 17 + ((seed >>> 11) % 4);
  const full = 4.4 + ((seed >>> 14) % 4) * 0.7;
  const my = h * 0.645;
  const lip = new THREE.Color(skin).lerp(new THREE.Color("#8c3f38"), 0.42);
  c.fillStyle = `#${lip.clone().multiplyScalar(0.72).getHexString()}`;
  c.beginPath();
  c.moveTo(cx - lipW, my);
  c.quadraticCurveTo(cx - 6, my - full * 1.35, cx, my - full * 0.8);
  c.quadraticCurveTo(cx + 6, my - full * 1.35, cx + lipW, my);
  c.closePath();
  c.fill();
  c.fillStyle = `#${lip.getHexString()}`;
  c.beginPath();
  c.moveTo(cx - lipW, my);
  c.quadraticCurveTo(cx, my + full * 2.5, cx + lipW, my);
  c.closePath();
  c.fill();
  c.strokeStyle = shade(skin, 0.32);
  c.lineWidth = 2.1;
  c.beginPath();
  c.moveTo(cx - lipW - 1, my - 0.5);
  c.quadraticCurveTo(cx, my + 2, cx + lipW + 1, my - 0.5);
  c.stroke();
  c.restore();
}

/** Ink down the arms: made-up shapes in a darker skin tone. Nobody's real tattoos. */
function paintInk(c: CanvasRenderingContext2D, skin: string, seed: number) {
  const [x0, y0, w, h] = R_INK;
  const r = paintRand(seed);
  c.save();
  c.translate(x0, y0);
  c.beginPath();
  c.rect(0, 0, w, h);
  c.clip();
  c.fillStyle = skin;
  c.fillRect(0, 0, w, h);
  c.strokeStyle = c.fillStyle = shade(skin, 0.36);
  c.globalAlpha = 0.78;
  c.lineCap = "round";
  for (let i = 0; i < 26; i++) {
    const x = r() * w;
    const y = h * 0.06 + r() * h * 0.86;
    const s = 7 + r() * 15;
    c.lineWidth = 1.6 + r() * 2.6;
    c.beginPath();
    const k = Math.floor(r() * 5);
    if (k === 0) c.arc(x, y, s, r() * TAU, r() * TAU + 3.6);
    else if (k === 1) for (let q = 0; q < 6; q++) c.lineTo(x + Math.cos(q * 2.5) * s, y + Math.sin(q * 2.5) * s);
    else if (k === 2) {
      c.moveTo(x - s, y);
      c.bezierCurveTo(x - s, y - s * 1.6, x + s, y + s * 1.6, x + s, y);
    } else if (k === 3) for (let q = 0; q < 4; q++) (c.moveTo(x - s, y + q * 4), c.lineTo(x + s, y + q * 4));
    else c.ellipse(x, y, s, s * 0.45, r() * 3, 0, TAU);
    c.stroke();
    if (k === 4) c.fill();
  }
  c.restore();
}
const paintRand = (seed: number) => {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
};

function paintAtlas(cv: HTMLCanvasElement, team: TeamLook, st: Style, look: Look, num: string, name: string, real = false, ap: Appearance | null = null) {
  const c = cv.getContext("2d")!;
  c.clearRect(0, 0, AW, AH);
  const skin = ap ? ap.skin : look.skin;
  const skinDark = shade(skin, 0.72);
  const text = (t: string, x: number, y: number, px: number, max: number, fill: string, stroke?: string) => {
    c.font = `900 ${px}px "Arial Narrow", "Helvetica Neue", ui-sans-serif, system-ui, sans-serif`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.lineJoin = "round";
    if (stroke) {
      c.lineWidth = Math.max(3, px * 0.11);
      c.strokeStyle = stroke;
      c.strokeText(t, x, y, max);
    }
    c.fillStyle = fill;
    c.fillText(t, x, y, max);
  };

  // Jersey: left side at x = 0, front at a quarter, right side at half, back at three quarters. Top is the neck.
  {
    const [x0, y0, w, h] = R_JERSEY;
    c.save();
    c.translate(x0, y0);
    c.beginPath();
    c.rect(0, 0, w, h);
    c.clip();
    c.fillStyle = team.body;
    c.fillRect(0, 0, w, h);
    // Side panels.
    c.fillStyle = team.edge;
    for (const x of [0, w / 2, w]) c.fillRect(x - 15, 0, 30, h);
    c.fillStyle = team.body;
    for (const x of [0, w / 2, w]) c.fillRect(x - 7, 0, 14, h);
    // The cloth is darker under the arms and where it tucks in.
    for (const x of [0, w / 2, w]) {
      const g = c.createLinearGradient(x - 70, 0, x + 70, 0);
      g.addColorStop(0, "rgba(0,0,0,0)");
      g.addColorStop(0.5, "rgba(0,0,0,0.26)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = g;
      c.fillRect(x - 70, 0, 140, h);
    }
    const low = c.createLinearGradient(0, h * 0.62, 0, h);
    low.addColorStop(0, "rgba(0,0,0,0)");
    low.addColorStop(1, "rgba(0,0,0,0.22)");
    c.fillStyle = low;
    c.fillRect(0, 0, w, h);
    const outline = team.edge === team.ink ? team.body : team.edge;
    text(team.word, w * 0.25, h * 0.34, 34, 150, team.ink, outline);
    text(num, w * 0.25, h * 0.6, 92, 120, team.ink, outline);
    text(name, w * 0.75, h * 0.29, 27, 180, team.ink);
    text(num, w * 0.75, h * 0.61, 122, 150, team.ink, outline);
    // Arm holes (skin shows through), and the neck: a V in front, a scoop behind.
    c.lineWidth = 9;
    c.strokeStyle = team.edge;
    c.fillStyle = skin;
    // On the new bodies those are real holes: the cloth is cut away and he is underneath.
    const cut = () => {
      if (real) {
        c.globalCompositeOperation = "destination-out";
        c.fill();
        c.globalCompositeOperation = "source-over";
      } else c.fill();
      c.stroke();
    };
    if (!real) for (const x of [0, w / 2, w]) {
      c.beginPath();
      c.ellipse(x, h * (real ? 0.17 : 0.2), w * (real ? 0.095 : 0.062), h * (real ? 0.34 : 0.27), 0, 0, TAU);
      cut();
    }
    if (!real) {
    c.beginPath();
    c.moveTo(w * 0.25 - 50, -4);
    c.quadraticCurveTo(w * 0.25 - 30, h * 0.12, w * 0.25, h * 0.2);
    c.quadraticCurveTo(w * 0.25 + 30, h * 0.12, w * 0.25 + 50, -4);
    c.closePath();
    cut();
    c.beginPath();
    c.ellipse(w * 0.75, 0, 46, h * 0.1, 0, 0, TAU);
    cut();
    }
    c.restore();
  }

  // Shorts: same wrap. The top third is the seat, the rest is a leg (its outer seam at x = 0).
  {
    const [x0, y0, w, h] = R_SHORTS;
    c.save();
    c.translate(x0, y0);
    c.beginPath();
    c.rect(0, 0, w, h);
    c.clip();
    c.fillStyle = team.body;
    c.fillRect(0, 0, w, h);
    c.fillStyle = team.edge;
    for (const x of [0, w / 2, w]) c.fillRect(x - 20, 0, 40, h);
    c.fillStyle = team.body;
    for (const x of [0, w / 2, w]) c.fillRect(x - 9, 0, 18, h);
    c.fillStyle = team.edge;
    c.fillRect(0, 0, w, 14);
    c.fillRect(0, h - 12, w, 12);
    c.fillStyle = "rgba(0,0,0,0.18)";
    c.fillRect(0, 14, w, 5);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "rgba(0,0,0,0.1)");
    g.addColorStop(0.4, "rgba(0,0,0,0)");
    g.addColorStop(1, "rgba(0,0,0,0.2)");
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    // (On the new bodies one leg wears the wrap backwards, so no words.)
    if (!ap) text(team.word, w * 0.2, h * 0.72, 24, 90, team.ink);
    c.restore();
  }

  // Head: the face is in the middle, the back of the head at both edges; top of the head at the top.
  if (ap) paintFace(c, ap, hash(name + num));
  else {
    const [x0, y0, w, h] = R_HEAD;
    c.save();
    c.translate(x0, y0);
    c.beginPath();
    c.rect(0, 0, w, h);
    c.clip();
    c.fillStyle = skin;
    c.fillRect(0, 0, w, h);
    const cx = w / 2;
    // Soft modelling: cheeks and brow catch light, the jaw and temples fall off.
    const lit = c.createRadialGradient(cx, h * 0.46, 10, cx, h * 0.5, w * 0.34);
    lit.addColorStop(0, "rgba(255,235,215,0.16)");
    lit.addColorStop(1, "rgba(0,0,0,0.16)");
    c.fillStyle = lit;
    // (A modelled face catches its own light.)
    if (!real) c.fillRect(0, 0, w, h);
    const under = c.createLinearGradient(0, h * 0.72, 0, h);
    under.addColorStop(0, "rgba(0,0,0,0)");
    under.addColorStop(1, "rgba(0,0,0,0.38)");
    c.fillStyle = under;
    if (!real) c.fillRect(0, 0, w, h);
    const hairCol = look.hair;
    /** Where the hair stops, down from the top, at a spot across the head. */
    const line = (x: number) => {
      const d = Math.abs(x / w - 0.5);
      if (d < 0.1) return h * (0.265 + d * 0.25);
      if (d < 0.17) return h * lerp(0.29, 0.5, smooth((d - 0.1) / 0.07));
      if (d < 0.22) return h * lerp(0.5, 0.42, smooth((d - 0.17) / 0.05));
      return h * lerp(0.42, 0.7, smooth((d - 0.22) / 0.2));
    };
    const cap = (alpha: number, grow: number) => {
      c.globalAlpha = alpha;
      c.fillStyle = hairCol;
      c.beginPath();
      c.moveTo(0, 0);
      for (let x = 0; x <= w; x += 6) c.lineTo(x, line(x) + grow);
      c.lineTo(w, 0);
      c.closePath();
      c.fill();
      c.globalAlpha = 1;
    };
    if (look.top === 0) cap(0.3, 0);
    else {
      // A fade: soft at the edge, solid above it.
      cap(0.28, 16);
      cap(0.5, 8);
      cap(1, 0);
    }
    if (st.headband) {
      c.fillStyle = team.body === "#f3f3f0" ? team.edge : "#f4f4f2";
      c.fillRect(0, h * 0.25, w, h * 0.075);
      c.fillStyle = "rgba(0,0,0,0.25)";
      c.fillRect(0, h * 0.32, w, 3);
    }
    if (look.beard) {
      c.fillStyle = hairCol;
      c.shadowColor = hairCol;
      c.shadowBlur = 7;
      c.beginPath();
      c.moveTo(cx - w * 0.165, h * 0.47);
      c.quadraticCurveTo(cx - w * 0.16, h * 0.74, cx - w * 0.07, h * 0.83);
      c.lineTo(cx + w * 0.07, h * 0.83);
      c.quadraticCurveTo(cx + w * 0.16, h * 0.74, cx + w * 0.165, h * 0.47);
      c.quadraticCurveTo(cx + w * 0.115, h * 0.62, cx + w * 0.062, h * 0.585);
      c.quadraticCurveTo(cx, h * 0.555, cx - w * 0.062, h * 0.585);
      c.quadraticCurveTo(cx - w * 0.115, h * 0.62, cx - w * 0.165, h * 0.47);
      c.fill();
      c.shadowBlur = 0;
    }
    const ey = h * 0.435;
    for (const sd of [-1, 1]) {
      const ex = cx + sd * w * 0.06;
      c.fillStyle = "rgba(0,0,0,0.2)";
      c.beginPath();
      c.ellipse(ex, ey + 1, 12, 6.5, 0, 0, TAU);
      c.fill();
      c.fillStyle = "#f6f1e9";
      c.beginPath();
      c.ellipse(ex, ey, 8.8, 4.6, 0, 0, TAU);
      c.fill();
      c.fillStyle = "#2a1a10";
      c.beginPath();
      c.arc(ex, ey + 0.3, 4.4, 0, TAU);
      c.fill();
      c.fillStyle = "#0a0706";
      c.beginPath();
      c.arc(ex, ey + 0.3, 2.2, 0, TAU);
      c.fill();
      c.fillStyle = "rgba(255,255,255,0.9)";
      c.beginPath();
      c.arc(ex + 2.4, ey - 2, 1.6, 0, TAU);
      c.fill();
      c.strokeStyle = "#140d09";
      c.lineWidth = 3.4;
      c.lineCap = "round";
      c.beginPath();
      c.moveTo(ex - 11.5, ey - 2.5);
      c.quadraticCurveTo(ex, ey - 9, ex + 11.5, ey - 2.5);
      c.stroke();
      // Brow: low and set.
      c.strokeStyle = shade(hairCol, 0.8);
      c.lineWidth = 7;
      c.beginPath();
      c.moveTo(ex - sd * 13, ey - 12);
      c.quadraticCurveTo(ex + sd * 2, ey - 19, ex + sd * 16, ey - 15);
      c.stroke();
    }
    c.strokeStyle = skinDark;
    c.lineWidth = 3.5;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(cx - 11, h * 0.545);
    c.quadraticCurveTo(cx, h * 0.57, cx + 11, h * 0.545);
    c.stroke();
    c.fillStyle = "rgba(0,0,0,0.5)";
    for (const sd of [-1, 1]) {
      c.beginPath();
      c.ellipse(cx + sd * 6.5, h * 0.548, 3, 2, 0, 0, TAU);
      c.fill();
    }
    // Mouth.
    c.strokeStyle = shade(skin, 0.45);
    c.lineWidth = 3.6;
    c.beginPath();
    c.moveTo(cx - 19, h * 0.635);
    c.quadraticCurveTo(cx, h * 0.648, cx + 19, h * 0.635);
    c.stroke();
    c.strokeStyle = "rgba(120,60,50,0.35)";
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(cx - 13, h * 0.652);
    c.quadraticCurveTo(cx, h * 0.668, cx + 13, h * 0.652);
    c.stroke();
    c.restore();
  }

  if (ap && ap.tattoos !== "none") paintInk(c, skin, hash(name + num));

  // Shoe: sole at the bottom, the upper, a stripe, the collar on top.
  {
    const [x0, y0, w, h] = R_SHOE;
    c.fillStyle = st.shoe;
    c.fillRect(x0, y0, w, h);
    c.fillStyle = st.accent;
    c.fillRect(x0, y0 + h * 0.4, w, h * 0.14);
    c.fillStyle = shade(st.shoe, 0.78);
    c.fillRect(x0, y0, w, h * 0.16);
    c.fillStyle = st.sole;
    c.fillRect(x0, y0 + h * 0.74, w, h * 0.26);
    c.fillStyle = "rgba(0,0,0,0.3)";
    c.fillRect(x0, y0 + h * 0.72, w, 3);
  }

  const sw = (i: number, col: string) => {
    const [x, y, w, h] = swRect(i);
    c.fillStyle = col;
    c.fillRect(x, y, w, h);
  };
  sw(SW.skin, skin);
  sw(SW.sock, st.sock);
  sw(SW.sleeve, st.tights || (ap && ap.legSleeve !== "none") ? "#15171c" : team.body === "#f3f3f0" ? "#f4f4f2" : "#15171c");
  sw(SW.band, team.body === "#f3f3f0" ? team.edge : "#f4f4f2");
  sw(SW.hair, ap ? ap.hair.color : look.hair);
  sw(SW.palm, shade(skin, 1.12));
  sw(SW.tights, "#15171c");
  sw(SW.white, "#f4f4f2");
}

// ── the body ────────────────────────────────────────────────────────────────

const B = { root: 0, hips: 1, chest: 2, head: 3, armL: 4, foreL: 5, handL: 6, armR: 7, foreR: 8, handR: 9, legL: 10, shinL: 11, footL: 12, legR: 13, shinR: 14, footR: 15 } as const;
type W3 = [number, number, number];
interface Ring {
  /** Center, and half-widths across (x) and front to back (z). */
  c: [number, number, number];
  rx: number;
  rz: number;
  /** Two bones and how much of the second. */
  w: W3;
  uv: (f: number) => [number, number];
  /** Nothing below this (toward the back of the ring) — a flat sole. */
  floor?: number;
}

class Geo {
  p: number[] = [];
  n: number[] = [];
  uv: number[] = [];
  bi: number[] = [];
  bw: number[] = [];
  ix: number[] = [];
  private v(x: number, y: number, z: number, nx: number, ny: number, nz: number, uv: [number, number], w: W3) {
    this.p.push(x, y, z);
    const l = Math.hypot(nx, ny, nz) || 1;
    this.n.push(nx / l, ny / l, nz / l);
    this.uv.push(uv[0], uv[1]);
    this.bi.push(w[0], w[1], 0, 0);
    this.bw.push(1 - w[2], w[2], 0, 0);
    return this.p.length / 3 - 1;
  }
  private quad(a: number, b: number, c: number, d: number) {
    // Wound so the face looks the way its corners' normals do.
    const P = this.p;
    const N = this.n;
    const ux = P[b * 3]! - P[a * 3]!, uy = P[b * 3 + 1]! - P[a * 3 + 1]!, uz = P[b * 3 + 2]! - P[a * 3 + 2]!;
    const vx = P[d * 3]! - P[a * 3]!, vy = P[d * 3 + 1]! - P[a * 3 + 1]!, vz = P[d * 3 + 2]! - P[a * 3 + 2]!;
    const gx = uy * vz - uz * vy, gy = uz * vx - ux * vz, gz = ux * vy - uy * vx;
    const nx = N[a * 3]! + N[c * 3]!, ny = N[a * 3 + 1]! + N[c * 3 + 1]!, nz = N[a * 3 + 2]! + N[c * 3 + 2]!;
    if (gx * nx + gy * ny + gz * nz >= 0) this.ix.push(a, b, d, b, c, d);
    else this.ix.push(a, d, b, b, d, c);
  }
  /**
   * A tube through the rings (stacked along y), closed at both ends. `along` turns it to lie along z instead (a
   * shoe): ring "y" runs heel to toe and ring "z" is up.
   */
  tube(rings: Ring[], seg: number, along = false) {
    const rows: number[][] = [];
    rings.forEach((r, i) => {
      const a = rings[Math.max(0, i - 1)]!;
      const b = rings[Math.min(rings.length - 1, i + 1)]!;
      const dy = b.c[1] - a.c[1];
      const slope = Math.abs(dy) > 1e-5 ? -((b.rx + b.rz) / 2 - (a.rx + a.rz) / 2) / dy : 0;
      const row: number[] = [];
      for (let j = 0; j <= seg; j++) {
        const f = j / seg;
        const cs = -Math.cos(f * TAU);
        const sn = Math.sin(f * TAU);
        const x = r.c[0] + cs * r.rx;
        let y = r.c[1];
        let z = r.c[2] + sn * r.rz;
        let nx = cs * r.rz, ny = slope * Math.min(r.rx, r.rz), nz = sn * r.rx;
        if (r.floor !== undefined && z < r.floor) {
          z = r.floor;
          nx *= 0.3;
          nz = -Math.abs(r.rx);
        }
        if (along) {
          [y, z] = [z, y];
          [ny, nz] = [nz, ny];
        }
        row.push(this.v(x, y, z, nx, ny, nz, r.uv(f), r.w));
      }
      rows.push(row);
    });
    for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j < seg; j++) this.quad(rows[i]![j]!, rows[i]![j + 1]!, rows[i + 1]![j + 1]!, rows[i + 1]![j]!);
    // Ends.
    for (const [r, row, dir] of [[rings[0]!, rows[0]!, -1], [rings[rings.length - 1]!, rows[rows.length - 1]!, 1]] as const) {
      const s = Math.sign(rings[rings.length - 1]!.c[1] - rings[0]!.c[1]) * dir;
      const c = along ? this.v(r.c[0], r.c[2], r.c[1], 0, 0, s, r.uv(0.25), r.w) : this.v(r.c[0], r.c[1], r.c[2], 0, s, 0, r.uv(0.25), r.w);
      for (let j = 0; j < seg; j++) {
        const a = row[j]!, b = row[j + 1]!;
        const P = this.p;
        const ux = P[a * 3]! - P[c * 3]!, uy = P[a * 3 + 1]! - P[c * 3 + 1]!, uz = P[a * 3 + 2]! - P[c * 3 + 2]!;
        const vx = P[b * 3]! - P[c * 3]!, vy = P[b * 3 + 1]! - P[c * 3 + 1]!, vz = P[b * 3 + 2]! - P[c * 3 + 2]!;
        const g = along ? ux * vy - uy * vx : uz * vx - ux * vz;
        if (g * s >= 0) this.ix.push(c, a, b);
        else this.ix.push(c, b, a);
      }
    }
  }
  /** A ball stretched to (rx, ry, rz) about a center, shaped by `bump` (which moves a point given where it is on it). */
  ball(c: [number, number, number], rx: number, ry: number, rz: number, w: W3, uv: (u: number, v: number) => [number, number], lat = 8, lon = 10, bump?: (u: number, v: number, p: [number, number, number]) => void) {
    const rows: number[][] = [];
    for (let i = 0; i <= lat; i++) {
      const v = i / lat;
      const a = v * Math.PI;
      const row: number[] = [];
      for (let j = 0; j <= lon; j++) {
        const u = j / lon;
        const f = 0.75 + u;
        const cs = -Math.cos(f * TAU) * Math.sin(a);
        const sn = Math.sin(f * TAU) * Math.sin(a);
        const p: [number, number, number] = [cs * rx, -Math.cos(a) * ry, sn * rz];
        bump?.(u, v, p);
        row.push(this.v(c[0] + p[0], c[1] + p[1], c[2] + p[2], p[0] / (rx * rx), p[1] / (ry * ry), p[2] / (rz * rz), uv(u, v), w));
      }
      rows.push(row);
    }
    for (let i = 0; i < lat; i++) for (let j = 0; j < lon; j++) this.quad(rows[i]![j]!, rows[i]![j + 1]!, rows[i + 1]![j + 1]!, rows[i + 1]![j]!);
  }
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(this.bi, 4));
    g.setAttribute("skinWeight", new THREE.Float32BufferAttribute(this.bw, 4));
    g.setIndex(this.ix);
    return g;
  }
}

/** A light edge on everything that turns away from the camera, so players stand off the floor and the crowd. */
function rimLit(m: THREE.MeshStandardMaterial) {
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace(
      "#include <opaque_fragment>",
      `float rimK = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.2);
       outgoingLight += vec3(0.62, 0.74, 1.0) * rimK * 0.42 * (0.35 + diffuseColor.rgb * 0.9);
       #include <opaque_fragment>`,
    );
  };
  m.customProgramCacheKey = () => "nb-rim-lit";
}

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();
const _d = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _e = new THREE.Euler();
const UP = new THREE.Vector3(0, 1, 0);

/**
 * Two bones to a target. `t` and `pole` are in the upper bone's parent space, measured from its joint; the middle
 * joint (elbow, knee) is turned toward `pole`. `sign` +1 bends forward (an elbow), −1 back (a knee).
 */
function reach(upper: THREE.Object3D, lower: THREE.Object3D, t: THREE.Vector3, pole: THREE.Vector3, L1: number, L2: number, sign: number) {
  const d = clamp(t.length(), Math.abs(L1 - L2) + 0.02, (L1 + L2) * 0.999);
  const cos = clamp((d * d - L1 * L1 - L2 * L2) / (2 * L1 * L2), -1, 1);
  const th = Math.acos(cos);
  _a.set(0, -L1 - L2 * cos, sign * L2 * Math.sin(th)).normalize();
  _b.copy(t).normalize();
  _q.setFromUnitVectors(_a, _b);
  _c.set(0, -1, 0).applyQuaternion(_q);
  _c.addScaledVector(_b, -_c.dot(_b));
  _d.copy(pole).addScaledVector(_b, -pole.dot(_b));
  if (_c.lengthSq() > 1e-6 && _d.lengthSq() > 1e-6) {
    _c.normalize();
    _d.normalize();
    let a = Math.acos(clamp(_c.dot(_d), -1, 1));
    if (_a.crossVectors(_c, _d).dot(_b) < 0) a = -a;
    _q.premultiply(_q2.setFromAxisAngle(_b, a));
  }
  upper.quaternion.copy(_q);
  lower.rotation.set(-sign * th, 0, 0);
}

/** (Career adds the chosen celebrations: shrug, quiet, point, salute, rock.) */
export type Bit = "pass" | "cheer" | "three" | "slam" | "sad" | "clap" | "reach" | "swat" | "what" | "shrug" | "quiet" | "point" | "salute" | "rock" | "wall" | "stop" | "lane" | "pick" | "show" | "blocked" | "dive" | "bump" | "open";
const BIT_T: Record<Bit, number> = { bump: 0.5, open: 0.6, pass: 0.42, cheer: 1.5, three: 1.9, slam: 1.7, sad: 1.6, clap: 1.1, reach: 0.3, swat: 0.45, what: 1.5, shrug: 1.7, quiet: 1.9, point: 1.5, salute: 1.6, rock: 2, wall: 0.4, stop: 0.75, lane: 0.4, pick: 0.45, show: 0.3, blocked: 0.7, dive: 0.95 };

/**
 * The jump shot, the way it is coached, for a man whose shooting side is +x (mirrored for the rest). Each row is a
 * moment; everything is in body heights or radians.
 *   k: 0 = SHOOT pressed, 1 = feet leave the floor, 2 = the top, ball gone; past 2 = after it is gone (2.35 ≈ 9 steps)
 *   ball x y z · wrist from the ball x y z · bend of the shooting wrist (+ back, − snapped) · elbow points x y z ·
 *   guide hand from the ball x y z · hips drop · hips lean · back lean · turn · heels up
 */
const SHOT_KEYS: number[][] = [
  [0.0, 0.07, 0.53, 0.165, 0.035, -0.03, -0.075, 0.5, 0.5, -0.6, -0.6, -0.072, -0.005, -0.045, 0.05, 0.1, 0.14, -0.14, 0],
  [0.55, 0.07, 0.485, 0.17, 0.028, -0.05, -0.066, 0.8, 0.45, -0.6, -0.6, -0.072, -0.005, -0.045, 0.105, 0.2, 0.18, -0.16, 0],
  [1.0, 0.07, 0.74, 0.175, 0.012, -0.082, -0.03, 1.05, 0.35, -0.95, 0.05, -0.074, -0.01, -0.035, 0.012, 0.05, 0.03, -0.15, 0.55],
  [1.4, 0.064, 0.985, 0.172, 0.004, -0.09, 0.006, 1.2, 0.16, -0.7, 0.7, -0.075, -0.02, -0.02, 0, 0, -0.03, -0.13, 0.85],
  [1.74, 0.062, 1.035, 0.168, 0.002, -0.09, 0.012, 1.25, 0.12, -0.65, 0.75, -0.077, -0.025, -0.015, 0, -0.01, -0.045, -0.12, 0.9],
  [2.0, 0.066, 1.15, 0.225, 0.004, -0.092, -0.03, 0.5, 0.12, -0.6, 0.75, -0.115, -0.085, -0.03, 0, -0.02, -0.035, -0.1, 0.9],
  [2.2, 0.08, 1.2, 0.27, 0.004, -0.095, -0.06, -0.9, 0.12, -0.6, 0.75, -0.155, -0.185, -0.055, 0, -0.01, 0, -0.09, 0.85],
  [2.6, 0.08, 1.195, 0.275, 0.004, -0.095, -0.06, -1.15, 0.12, -0.6, 0.75, -0.17, -0.235, -0.07, 0.005, 0.02, 0.03, -0.08, 0.7],
];
const _sk = new Float32Array(SHOT_KEYS[0]!.length);
/** The jump shot at moment `k`, smooth through every row (Catmull-Rom on uneven times). */
function shotAt(k: number): Float32Array {
  const n = SHOT_KEYS.length;
  k = clamp(k, SHOT_KEYS[0]![0]!, SHOT_KEYS[n - 1]![0]!);
  let i = 0;
  while (i < n - 2 && k > SHOT_KEYS[i + 1]![0]!) i++;
  const a = SHOT_KEYS[Math.max(0, i - 1)]!;
  const b = SHOT_KEYS[i]!;
  const c = SHOT_KEYS[i + 1]!;
  const d = SHOT_KEYS[Math.min(n - 1, i + 2)]!;
  const h = c[0]! - b[0]!;
  const u = (k - b[0]!) / h;
  const u2 = u * u;
  const u3 = u2 * u;
  for (let q = 1; q < _sk.length; q++) {
    const m0 = i > 0 ? ((c[q]! - a[q]!) / (c[0]! - a[0]!)) * h : 0;
    const m1 = i < n - 2 ? ((d[q]! - b[q]!) / (d[0]! - b[0]!)) * h : 0;
    _sk[q] = b[q]! * (2 * u3 - 3 * u2 + 1) + m0 * (u3 - 2 * u2 + u) + c[q]! * (3 * u2 - 2 * u3) + m1 * (u3 - u2);
  }
  return _sk;
}

/** His build as the athlete's joints take it (appearance.ts measures it against the old body). */
const buildOf = (b: Appearance["build"]): Build => ({ shoulders: b.shoulders, chest: b.chest, waist: b.waist, neck: b.neck, arms: b.arms, legs: b.legs, reach: b.reach });

/**
 * Puts the modelled athlete (skin, head, clothes, shoes) into a player's geometry, standing with his arms down, which is
 * the pose faces, tattoos and gear were made for. `settle` takes the finished geometry back to the mesh's own pose, in
 * his build. Returns each corner's baked shade.
 */
function addBody(g: Geo, u: number, ap: Appearance, kneeSide: number): number[] {
  const d = bodyOf("nba");
  const BODY = d;
  const skin = uvIn(swRect(SW.skin), 0.5, 0.5);
  const tights = uvIn(swRect(SW.tights), 0.5, 0.5);
  const sleeve = uvIn(swRect(SW.sleeve), 0.5, 0.5);
  const palm = uvIn(swRect(SW.palm), 0.5, 0.5);
  const sock = uvIn(swRect(SW.sock), 0.5, 0.5);
  const tint: number[] = [];
  const at = [0, 0, 0];
  const nm = [0, 0, 0];
  for (let i = 0; i < BODY.v; i++) {
    const zone = d.z[i]!;
    toStanding(d.p[i * 3]! / 30000, d.p[i * 3 + 1]! / 30000, d.p[i * 3 + 2]! / 30000, d.bi, d.bw, i * 4, at);
    toStanding(d.n[i * 3]! / 127, d.n[i * 3 + 1]! / 127, d.n[i * 3 + 2]! / 127, d.bi, d.bw, i * 4, nm, true);
    if (zone === 1 && ap.features) shapeFace(ap.features, at[0]!, at[1]!, at[2]!, at);
    const [x, y, z] = at as [number, number, number];
    let bone = 0;
    let top = -1;
    for (let k = 0; k < 4; k++) {
      const w = d.bw[i * 4 + k]!;
      if (w > top) [top, bone] = [w, d.bi[i * 4 + k]!];
      g.bi.push(d.bi[i * 4 + k]!);
      g.bw.push(w / 255);
    }
    g.p.push(x * u, y * u, z * u);
    g.n.push(nm[0]!, nm[1]!, nm[2]!);
    const s = d.uv[i * 2]! / 20000;
    const t = d.uv[i * 2 + 1]! / 20000;
    let uv: [number, number] = skin;
    if (zone === 1) uv = uvIn(R_HEAD, s, 1 - t, 5);
    else if (zone === 2) uv = uvIn(R_JERSEY, s, t);
    else if (zone === 3) uv = uvIn(R_SHORTS, s, t);
    else if (zone === 4) uv = sock;
    else if (zone === 5) uv = uvIn(R_SHOE, clamp(s, 0.05, 0.95), 0.3 + 0.62 * Math.sin(Math.PI * clamp(t, 0, 1)));
    else if (zone === 6) uv = uvIn(R_SHOE, 0.5, 0.1);
    else {
      const sd = x < 0 ? -1 : 1;
      const b = BONES[hostOf(bone)]!.slice(0, -1);
      const low = b === "thigh" || b === "shin";
      const up = b === "arm";
      const fore = b === "fore" || b === "twist";
      if (low && y > 0.24 && y < 0.335 && kneeSide && (kneeSide === 2 || kneeSide === sd)) uv = sleeve;
      else if (low && y < 0.45 && onSide(ap.legSleeve, sd)) uv = tights;
      else if ((fore || (up && y < 0.735)) && onSide(ap.sleeve, sd)) uv = sleeve;
      else if ((fore || up) && onSide(ap.tattoos, sd)) uv = uvIn(R_INK, Math.abs(Math.atan2(x - sd * 0.133, z)) / Math.PI, clamp((y - 0.488) / 0.33, 0, 1), 4);
      else if ((b === "hand" || b === "fing") && nm[0]! * Math.sign(x) < -0.32) uv = palm;
    }
    g.uv.push(uv[0], uv[1]);
    tint.push(d.c[i]! / 200);
  }
  const inInk = (i: number) => g.uv[i * 2]! > 896 / AW && g.uv[i * 2 + 1]! < 1 - 128 / AH && g.uv[i * 2 + 1]! > 1 - 384 / AH;
  // Skin, palm, sleeve and tights are flat swatches side by side in the atlas: a triangle between two of them would
  // smear across the ones in the middle, so it takes one of them whole (with corners of its own).
  const same = (a: number, b: number) => g.uv[a * 2] === g.uv[b * 2] && g.uv[a * 2 + 1] === g.uv[b * 2 + 1];
  const own = new Map<string, number>();
  for (let t = 0; t < BODY.t; t++) {
    const k = [d.ix[t * 3]!, d.ix[t * 3 + 1]!, d.ix[t * 3 + 2]!];
    if (d.z[k[0]!] === 0 && !(inInk(k[0]!) && inInk(k[1]!) && inInk(k[2]!)) && !(same(k[0]!, k[1]!) && same(k[1]!, k[2]!))) {
      // (Ink meeting plain skin: the inked corners win nothing, they go plain.)
      const plain = k.find((i) => !inInk(i));
      const from = k.some(inInk) && plain !== undefined ? plain : same(k[0]!, k[1]!) || same(k[0]!, k[2]!) ? k[0]! : k[1]!;
      for (let c = 0; c < 3; c++) {
        const i = k[c]!;
        if (same(i, from)) continue;
        const key = `${i}:${g.uv[from * 2]}`;
        let n = own.get(key);
        if (n === undefined) {
          n = g.p.length / 3;
          for (let q = 0; q < 3; q++) (g.p.push(g.p[i * 3 + q]!), g.n.push(g.n[i * 3 + q]!));
          for (let q = 0; q < 4; q++) (g.bi.push(g.bi[i * 4 + q]!), g.bw.push(g.bw[i * 4 + q]!));
          g.uv.push(g.uv[from * 2]!, g.uv[from * 2 + 1]!);
          tint.push(tint[i]!);
          own.set(key, n);
        }
        k[c] = n;
      }
    }
    g.ix.push(k[0]!, k[1]!, k[2]!);
  }
  return tint;
}

/** The finished figure, from standing with his arms down to the mesh's own pose, in his build. */
function settle(geo: THREE.BufferGeometry, u: number, build: Build) {
  const p = geo.getAttribute("position");
  const n = geo.getAttribute("normal");
  const bi = geo.getAttribute("skinIndex").array;
  const bw = geo.getAttribute("skinWeight").array;
  const put = shaper(build);
  const at = [0, 0, 0];
  for (let i = 0; i < p.count; i++) {
    fromStanding(p.getX(i) / u, p.getY(i) / u, p.getZ(i) / u, bi, bw, i * 4, at);
    put(at[0]!, at[1]!, at[2]!, bi, bw, i * 4, at);
    p.setXYZ(i, at[0]! * u, at[1]! * u, at[2]! * u);
    fromStanding(n.getX(i), n.getY(i), n.getZ(i), bi, bw, i * 4, at, true);
    n.setXYZ(i, at[0]!, at[1]!, at[2]!);
  }
}

/** The recorded loops a player's feet can be in, mixed by how fast and which way he is going. */
const LOOPS: ClipId[] = ["ready", "walk", "jog", "run", "back", "side", "side", "dset", "dwalk", "drun", "gset", "slide", "slide"];
const LOOP_FLIP = [6, 12];

/** How quickly a turn may get going (radians a second, a second). */
const TURN_UP = 180;
/** The tattoos he will have when he is made (the court says everybody's before it builds anybody: arcade.ts sayWorn). */
export const inkOfMan = (pl: Ent["pl"]): Record<string, string> => inkOfLook(arcadeAppearance(appearanceOf(pl), pl.id), hash(pl.id));
/** The park, on the ball: a man with a way of his own on it keeps to that; the rest ride along low and wide. */
const onTheBall = (own: string) => (own === "sl_dig" || own === "sl_bar" ? own : "sl_stay");

export class Rig {
  readonly root = new THREE.Group();
  /** The new man: made again when his photo says more about him. */
  private remake: ((a: Appearance) => void) | null = null;

  readonly blob: THREE.Mesh;
  /** Height in feet. */
  readonly H: number;
  /** Where the ball is when he has it (scene coordinates). */
  readonly ballPos = new THREE.Vector3();
  private bones: THREE.Bone[] = [];
  /** Moves like the recordings (mocap.ts) instead of the drawn-by-hand steps. */
  private real = realReady();
  /** Most men shoot right-handed. (The hand-made shot is a lefty's: the rig's "R" side is his left.) */
  righty = true;
  private tint: number[] | null = null;
  private wasShot = false;
  /** Who he looks like (the new players only). */
  private ap: Appearance | null = null;
  private hair: THREE.Mesh | null = null;
  /** Palm turn and wrist bend, eased. */
  private hd = [0.35, 0.35, 0, 0];
  private pose = new Float32Array(MO_N);
  private mix = new Float32Array(LOOPS.length);
  /** How much of the recorded pose shows, in the body and legs, and in each arm. */
  private mw = 0;
  private armR = 0;
  private armL = 0;
  private over: { id: ClipId; t: number; T: number; mirror: boolean } | null = null;
  private wasMv = 0;
  private mesh: THREE.SkinnedMesh;
  /** The body he is really drawn with; the small skeleton in here only says what he should be doing. */
  private ath: Athlete | null = null;
  /** Which feet are down in the picture (athlete.ts); −1 = this body doesn't say. */
  /** His built body, when he has one (a scene's faces). */
  get built(): Athlete | null {
    return this.ath;
  }
  get feet() {
    return this.ath?.feet ?? -1;
  }
  private drive = new Drive();
  private fit: Build | null = null;
  private own: { dispose(): void }[] = [];
  private gone = false;
  private L: { thigh: number; shin: number; upper: number; fore: number; hipY: number; hipX: number; shX: number; shY: number; chestY: number; ankle: number };
  private hsh: number;
  private big: boolean;

  // Motion state.
  private phase = 0;
  private drib = 0;
  private yaw = 0;
  /** How far round he still has to go. */
  private toTurn = 0;
  /** How fast he is turning (radians a second). */
  private turnV = 0;
  private px = 0;
  private pz = 0;
  private pvf = 0;
  private pvr = 0;
  private acf = 0;
  private acr = 0;
  private lastZ = 0;
  private land = 0;
  private fresh = true;
  private side = 1;
  private sideK = 1;
  /** Dribbles that hit the floor since the screen last asked. */
  bounces = 0;
  private hadBall = false;
  /** Seconds left of securing a rebound, and what the ball was doing a frame ago. */
  private grab = 0;
  private lastBall: RigCtx["ballState"] = "held";
  private glueR = 0;
  private glueL = 0;
  private dribK = 0;
  private bit: { k: Bit; t: number; T: number; at: THREE.Vector3 | null; st?: string | undefined; n: number; went?: boolean; ran?: boolean } | null = null;
  /** Smoothed pose: [hipDrop, hipPitch, hipRoll, hipYaw, spinePitch, spineRoll, spineYaw, headYaw, headPitch, wristR, wristL, stance, hipZ]. */
  private ch = new Float32Array(13);
  private handR = new THREE.Vector3();
  private handL = new THREE.Vector3();
  private footR = new THREE.Vector3();
  private footL = new THREE.Vector3();
  private pitchR = 0;
  private pitchL = 0;
  private bl = new THREE.Vector3();
  private cos = 1;
  private sin = 0;

  constructor(e: Ent, team: TeamLook, shadowMat: THREE.Material, blobGeo: THREE.BufferGeometry, maxAniso: number, standing = false, /** The new modelled man (hero.ts); football's menu player keeps the old head in his pads. */ modelled = true) {
    const H = (this.H = e.pl.ht / 12);
    const h = (this.hsh = hash((this.who = e.pl.id)));
    const ap = (this.ap = this.real ? appearanceOf(e.pl) : null);
    this.righty = ap ? ap.hand === "right" : (h >>> 27) % 10 !== 0;
    const hip = ap ? lerp(1, ap.build.waist, 0.7) : 1;
    this.big = e.pl.p === "C" || e.pl.p === "PF";
    const bulk = ap ? 1 : 0.96 + ((h >>> 8) % 100) / 600 + (e.pl.p === "C" ? 0.13 : e.pl.p === "PF" ? 0.08 : e.pl.p === "SF" ? 0.03 : 0);
    const st = styleOf(h, team);
    if (ap) {
      if (ap.shoe) [st.shoe, st.sole] = [ap.shoe, ap.shoe === "#f4f4f2" ? "#e9e6dd" : "#f4f4f2"];
      if (ap.sock) st.sock = ap.sock;
      st.tights = st.sleeve = st.headband = st.kneePad = false;
      st.wrist = 0;
    }
    const L = (this.L = { thigh: H * 0.245, shin: H * 0.235, upper: H * 0.168 * (ap?.build.reach ?? 1), fore: H * 0.152 * (ap?.build.reach ?? 1), hipY: H * 0.56, hipX: H * 0.05 * bulk * hip, shX: H * 0.133 * bulk * (ap ? ap.build.shoulders * 0.965 : 1), shY: H * 0.808, chestY: H * 0.63, ankle: H * 0.045 });

    // Skeleton, standing with his arms at his sides.
    const bone = (parent: THREE.Object3D, x: number, y: number, z: number) => {
      const b = new THREE.Bone();
      b.position.set(x, y, z);
      parent.add(b);
      this.bones.push(b);
      return b;
    };
    const root = bone(this.root, 0, 0, 0);
    const hips = bone(root, 0, L.hipY, 0);
    const chest = bone(hips, 0, L.chestY - L.hipY, 0);
    bone(chest, 0, H * 0.848 - L.chestY, 0);
    for (const sd of [-1, 1]) {
      const arm = bone(chest, sd * L.shX, L.shY - L.chestY, 0);
      const fore = bone(arm, 0, -L.upper, 0);
      bone(fore, 0, -L.fore, 0);
    }
    for (const sd of [-1, 1]) {
      const leg = bone(hips, sd * L.hipX, H * 0.525 - L.hipY, 0);
      const shin = bone(leg, 0, -L.thigh, 0);
      bone(shin, 0, -L.shin, 0);
    }

    // Skin.
    const g = new Geo();
    const u = H;
    const jersey = (v: number) => (f: number) => uvIn(R_JERSEY, f, v);
    const seat = (v: number) => (f: number) => uvIn(R_SHORTS, f, lerp(0.66, 1, v));
    const legCloth = (v: number) => (f: number) => uvIn(R_SHORTS, f, lerp(0, 0.66, v));
    const skin = flat(SW.skin);
    // Where the middle of his head is, and how big it is (the hair is fitted to it).
    const hc = (this.real ? 0.931 : 0.928) * u;
    const hk = this.real ? 0.9 : 0.95;
    const shoeFor = (sd: number) => {
      // Shoe: heel to toe, chunky.
      const footB = sd < 0 ? B.footL : B.footR;
      const shoeUv = (f: number, top: number) => uvIn(R_SHOE, 0.5, clamp(0.5 + Math.sin(f * TAU) * 0.5 * top + (1 - top) * 0.3, 0, 1));
      const k = 1.03;
      const shoe: [number, number, number, number][] = [
        [-0.05, 0.02, 0.02, 0.03],
        [-0.04, 0.032, 0.036, 0.04],
        [-0.012, 0.036, 0.04, 0.042],
        [0.02, 0.037, 0.036, 0.04],
        [0.045, 0.04, 0.03, 0.032],
        [0.08, 0.04, 0.026, 0.027],
        [0.105, 0.034, 0.022, 0.023],
        [0.122, 0.02, 0.015, 0.017],
      ];
      g.tube(
        shoe.map(([z, rx, rz, cz]): Ring => ({ c: [sd * 0.05 * u * bulk * hip, z * u * k, cz * u * k], rx: rx * u * k * (ap ? 0.88 : 1), rz: rz * u * k, w: [footB, footB, 0], uv: (f: number) => shoeUv(f, 1), floor: 0.004 * u })),
        12,
        true,
      );
    };
    if (ap) {
      const [kl, kr] = [onSide(ap.kneePad, 1), onSide(ap.kneePad, -1)];
      this.tint = addBody(g, u, ap, kl && kr ? 2 : kl ? 1 : kr ? -1 : 0);
      for (const sd of [-1, 1]) {
        if (!onSide(ap.wristband, sd)) continue;
        const [foreB, handB] = sd < 0 ? [BI.twistn, BI.handn] : [BI.twistp, BI.handp];
        g.tube(([0.29, 0.285, 0.268, 0.262] as const).map((dy, i): Ring => ({ c: [sd * 0.133 * u, (0.808 - dy) * u, 0.002 * u], rx: (i % 3 ? 0.0235 : 0.02) * u, rz: (i % 3 ? 0.027 : 0.022) * u, w: [foreB, handB, 0], uv: flat(SW.band) })), 12);
      }
    } else {
    // Torso, waist to the base of the neck.
    const torso: [number, number, number, number][] = [
      [0.585, 0.075, 0.058, 0],
      [0.62, 0.073, 0.056, 0.15],
      [0.67, 0.08, 0.06, 0.6],
      [0.72, 0.1, 0.067, 1],
      [0.765, 0.114, 0.071, 1],
      [0.8, 0.121, 0.067, 1],
      [0.822, 0.102, 0.056, 1],
      [0.84, 0.05, 0.044, 1],
      [0.852, 0.036, 0.037, 1],
    ];
    g.tube(
      torso.map(([y, rx, rz, t]): Ring => ({ c: [0, y * u, y > 0.7 ? -0.004 * u : 0], rx: rx * u * bulk, rz: rz * u * bulk, w: [B.hips, B.chest, t], uv: jersey((y - 0.585) / (0.852 - 0.585)) })),
      20,
    );
    // Neck.
    g.tube(
      [0.84, 0.868, 0.892].map((y, i): Ring => ({ c: [0, y * u, 0.002 * u], rx: (0.034 - i * 0.002) * u * bulk, rz: (0.036 - i * 0.002) * u * bulk, w: [B.chest, B.head, i / 2], uv: skin })),
      12,
    );
    // Shorts: the seat, then a loose leg each side.
    g.tube(
      ([[0.475, 0.088, 0.068], [0.52, 0.089, 0.069], [0.565, 0.081, 0.063], [0.598, 0.077, 0.06]] as const).map(([y, rx, rz], i): Ring => ({ c: [0, y * u, -0.003 * u], rx: rx * u * bulk, rz: rz * u * bulk, w: [B.hips, B.chest, 0], uv: seat(i / 3) })),
      20,
    );
    for (const sd of [-1, 1]) {
      const leg = sd < 0 ? B.legL : B.legR;
      g.tube(
        ([[0.352, 0.059, 0.063, 1], [0.4, 0.059, 0.064, 1], [0.46, 0.056, 0.064, 0.75], [0.51, 0.049, 0.061, 0.35]] as const).map(([y, rx, rz, t], i): Ring => ({ c: [sd * (0.05 + (i === 0 ? 0.004 : 0)) * u * bulk, y * u, -0.002 * u], rx: rx * u * bulk, rz: rz * u * bulk, w: [B.hips, leg, t], uv: legCloth(i / 3) })),
        14,
      );
      // Leg: thigh, knee, calf, ankle (with whatever he wears on it).
      const shinB = sd < 0 ? B.shinL : B.shinR;
      const tights = flat(SW.tights);
      const pad = flat(SW.sleeve);
      const sock = flat(SW.sock);
      const cover = st.tights ? tights : skin;
      const knee = st.kneePad && sd > 0 ? pad : cover;
      const sockTop = (h >>> 3) % 3 === 0 ? 0.2 : 0.12;
      const legRings: [number, number, W3, (f: number) => [number, number]][] = [
        [0.41, 0.054, [leg, shinB, 0], cover],
        [0.35, 0.05, [leg, shinB, 0], cover],
        [0.32, 0.046, [leg, shinB, 0.1], cover],
        [0.32, st.kneePad && sd > 0 ? 0.048 : 0.046, [leg, shinB, 0.1], knee],
        [0.295, 0.043, [leg, shinB, 0.35], knee],
        [0.27, 0.041, [leg, shinB, 0.7], knee],
        [0.25, 0.042, [leg, shinB, 1], knee],
        [0.25, 0.042, [leg, shinB, 1], cover],
        [0.215, 0.048, [leg, shinB, 1], cover],
        [sockTop, lerp(0.03, 0.043, (sockTop - 0.1) / 0.11), [leg, shinB, 1], cover],
        [sockTop, lerp(0.03, 0.043, (sockTop - 0.1) / 0.11) + 0.002, [leg, shinB, 1], sock],
        [0.1, 0.03, [leg, shinB, 1], sock],
        [0.06, 0.028, [leg, shinB, 1], sock],
      ];
      g.tube(
        legRings.map(([y, r, w, uv]): Ring => ({ c: [sd * 0.05 * u * bulk, y * u, y < 0.26 && y > 0.15 ? -0.006 * u : 0], rx: r * u * bulk, rz: r * u * bulk * 1.06, w, uv })),
        12,
      );
      shoeFor(sd);
      // Arm: shoulder cap, biceps, elbow, forearm, wrist.
      const arm = sd < 0 ? B.armL : B.armR;
      const fore = sd < 0 ? B.foreL : B.foreR;
      const hand = sd < 0 ? B.handL : B.handR;
      const sleeve = st.sleeve && sd > 0 ? flat(SW.sleeve) : skin;
      const band = flat(SW.band);
      const wb = st.wrist === 1 || (st.wrist === 2 && sd > 0);
      const sy = 0.808;
      const armRings: [number, number, W3, (f: number) => [number, number]][] = [
        [sy + 0.028, 0.014, [B.chest, arm, 1], skin],
        [sy + 0.018, 0.03, [B.chest, arm, 1], skin],
        [sy, 0.04, [B.chest, arm, 1], skin],
        [sy - 0.04, 0.039, [arm, fore, 0], skin],
        [sy - 0.075, 0.0355, [arm, fore, 0], skin],
        [sy - 0.075, st.sleeve && sd > 0 ? 0.0365 : 0.0355, [arm, fore, 0], sleeve],
        [sy - 0.12, 0.029, [arm, fore, 0.1], sleeve],
        [sy - 0.15, 0.026, [arm, fore, 0.35], sleeve],
        [sy - 0.168, 0.0255, [arm, fore, 0.6], sleeve],
        [sy - 0.19, 0.0275, [arm, fore, 0.9], sleeve],
        [sy - 0.225, 0.027, [arm, fore, 1], sleeve],
        [sy - 0.27, 0.0215, [arm, fore, 1], sleeve],
        [sy - 0.27, wb ? 0.0228 : 0.0215, [arm, fore, 1], wb ? band : sleeve],
        [sy - 0.298, wb ? 0.0212 : 0.0195, [arm, fore, 1], wb ? band : sleeve],
        [sy - 0.298, 0.0195, [arm, fore, 1], skin],
        [sy - 0.322, 0.018, [fore, hand, 0.6], skin],
      ];
      g.tube(
        armRings.map(([y, r, w, uv]): Ring => ({ c: [sd * 0.133 * u * bulk, y * u, 0], rx: r * u * bulk, rz: r * u * bulk * 1.04, w, uv })),
        10,
      );
      // Hand: palm, four fingers and a thumb (big, so it reads from across the floor).
      const hx = sd * 0.133 * u * bulk;
      const hy = (sy - 0.322) * u;
      const palm = flat(SW.palm);
      // Big enough to read from across the floor, no bigger (they were paddles).
      g.ball([hx, hy - 0.018 * u, 0.003 * u], 0.0105 * u, 0.021 * u, 0.0205 * u, [hand, hand, 0], skin, 5, 8);
      for (let f = 0; f < 4; f++) {
        const fz = (-0.015 + f * 0.01) * u;
        const len = [0.017, 0.02, 0.021, 0.018][f]! * u;
        g.ball([hx - sd * 0.003 * u, hy - 0.037 * u - len * 0.55, fz + 0.003 * u], 0.0056 * u, len, 0.0052 * u, [hand, hand, 0], f % 2 ? skin : palm, 4, 5);
      }
      g.ball([hx - sd * 0.004 * u, hy - 0.018 * u, 0.027 * u], 0.0062 * u, 0.016 * u, 0.007 * u, [hand, hand, 0], skin, 4, 5);
    }
    // Head: a face painted on a shaped ball, plus ears.
    // A real head is about a seventh and a half of a man. It was a fifth, which is what made them look like toys.
    g.ball(
      [0, hc, 0.004 * u],
      0.056 * u * hk,
      0.078 * u * hk,
      0.066 * u * hk,
      [B.head, B.head, 0],
      (uu, v) => uvIn(R_HEAD, uu, v, 2),
      16,
      24,
      (uu, v, p) => {
        // Jaw narrows to the chin; the nose and brow push out; the back of the head is fuller.
        const jaw = v < 0.5 ? lerp(0.66, 1, smooth(v / 0.5)) : 1;
        p[0] *= jaw;
        p[2] *= v < 0.5 ? lerp(0.8, 1, smooth(v / 0.5)) : 1;
        const du = uu - 0.5;
        const front = Math.exp(-(du * du) / 0.0016);
        p[2] += u * hk * (0.016 * front * Math.exp(-((v - 0.455) ** 2) / 0.0022) + 0.005 * Math.exp(-(du * du) / 0.012) * Math.exp(-((v - 0.585) ** 2) / 0.0012) + 0.006 * front * Math.exp(-((v - 0.36) ** 2) / 0.002));
        if (Math.abs(du) > 0.3 && v > 0.45) p[2] *= 1.06;
      },
    );
    for (const sd of [-1, 1]) g.ball([sd * 0.06 * u * hk, hc - 0.004 * u, -0.004 * u], 0.009 * u, 0.021 * u, 0.014 * u, [B.head, B.head, 0], skin, 4, 6);

    }

    const geo = g.build();
    if (this.tint) {
      // How deep in the shade each bit of him sits (baked), white for everything he puts on.
      const c = new Float32Array(g.p.length).fill(1);
      this.tint.forEach((v, i) => (c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = v));
      geo.setAttribute("color", new THREE.BufferAttribute(c, 3));
    }
    // Career only: what he wears, cut into the same geometry (no extra draw).
    const level = standing ? 0 : e.pl.look && !e.pl.far ? 1 : 2;
    const isNew = modelled && !!ap && heroReady(level);
    if (ap && e.pl.cx?.gear && !isNew) dress(geo, e.pl.cx.gear, { H, reach: 1, righty: this.righty });
    // (The menus dress him themselves, still standing: see `stand`.)
    this.fit = ap ? buildOf(ap.build) : null;
    if (this.fit && !standing) settle(geo, H, this.fit);
    const cv = document.createElement("canvas");
    cv.width = AW;
    cv.height = AH;
    const num = (e.pl.j || "0").slice(0, 2);
    const name = called(e.pl.n, (n) => (n.split(" ").slice(1).join(" ") || n).replace(/ (Jr\.?|Sr\.?|II|III|IV)$/, "")).toUpperCase();
    paintAtlas(cv, team, st, PLAIN, num, name, this.real, ap);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(4, maxAniso);
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.62, metalness: 0, envMapIntensity: 0.9, vertexColors: this.real, side: this.real ? THREE.DoubleSide : THREE.FrontSide });
    rimLit(mat);
    const mesh = (this.mesh = new THREE.SkinnedMesh(geo, mat));
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    mesh.layers.enable(1);
    if (this.fit) {
      this.ath = new Athlete(H, this.fit, isNew ? (arcadeOn() ? "arcade" : "eased") : "flat", arcadeMoves());
      this.root.add(this.ath.root);
      if (!standing) this.ath.bind(mesh);
    } else {
      this.root.add(mesh);
      this.root.updateMatrixWorld(true);
      mesh.bind(new THREE.Skeleton(this.bones));
    }
    this.own.push(geo, tex, mat);

    if (ap) {
      this.wear(ap, h, H);
      // Somebody nobody has looked at yet (a rookie): his photo corrects the made-up look.
      if (!knownLook(e.pl.id) && !e.pl.look)
        lookOf(e.pl.id).then((k: Look) => {
          if (this.gone || k === PLAIN) return;
          const seen = (this.ap = { ...appearanceOf(e.pl, k), build: ap.build });
          if (this.remake) return this.remake(seen);
          paintAtlas(cv, team, st, PLAIN, num, name, true, seen);
          tex.needsUpdate = true;
          this.wear(seen, h, H);
        });
    }
    // His own skin, hair and beard once his photo has been read.
    else lookOf(e.pl.id).then((k0: Look) => {
      if (this.gone) return;
      // (A created player is himself even on the plain body.)
      const l = e.pl.look;
      const k: Look = l ? { ...k0, skin: l.skin ?? k0.skin, hair: l.hair?.color ?? k0.hair, beard: (l.face?.style ?? "none") !== "none", top: l.hair?.style === "bald" ? 0 : /afro|twists|dreads|braids|long/.test(l.hair?.style ?? "") ? 2 : 1 } : k0;
      paintAtlas(cv, team, st, k, num, name, this.real);
      tex.needsUpdate = true;
      if (k.top === 2) {
        const hm = new THREE.MeshStandardMaterial({ color: k.hair, roughness: 0.96 });
        rimLit(hm);
        const kind = (h >>> 25) % 3;
        const hg = kind === 0 ? new THREE.SphereGeometry(1, 14, 10) : kind === 1 ? new THREE.CylinderGeometry(0.92, 1, 1, 14) : new THREE.IcosahedronGeometry(1, this.real ? 3 : 1);
        const hair = new THREE.Mesh(hg, hm);
        if (kind === 0) {
          hair.scale.set(0.072 * u * hk, 0.066 * u * hk, 0.076 * u * hk);
          hair.position.set(0, hc - H * 0.848 + 0.034 * u, -0.006 * u);
        } else if (kind === 1) {
          hair.scale.set((this.real ? 0.063 : 0.056) * u * hk, (this.real ? 0.062 : 0.05) * u, (this.real ? 0.075 : 0.062) * u * hk);
          hair.position.set(0, hc - H * 0.848 + (this.real ? 0.05 : 0.08) * u, (this.real ? -0.004 : -0.002) * u);
        } else {
          hair.scale.set(0.066 * u * hk, 0.07 * u * hk, 0.074 * u * hk);
          hair.position.set(0, hc - H * 0.848 + 0.03 * u, -0.012 * u);
        }
        hair.castShadow = true;
        hair.layers.enable(1);
        this.bones[B.head]!.add(hair);
        this.own.push(hg, hm);
      }
    });

    // The new man, when his files are here: the old body stays only as something to measure by.
    if (isNew && ap && this.ath && this.fit) {
      const gear = { ...gearOf(ap), ...e.pl.cx?.gear, ...street.of?.(e.pl.id) };
      const build = this.fit;
      const kit = { body: team.body, edge: team.edge, ink: team.ink, word: team.word, num, name, shoe: gear["shoeC"] ?? st.shoe, accent: gear["trimC"] ?? st.accent, sole: gear["soleC"] ?? st.sole, sock: gear["sockC"] ?? st.sock, side: [...team.word].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % 5 };
      const make = (a: Appearance) => makeHero(this.ath!, { ap: arcadeOn() ? arcadeAppearance(a, e.pl.id) : a, build, kit, gear, level, seed: h });
      let man = make(ap);
      this.own.push({ dispose: () => man.dispose() });
      this.remake = (a) => {
        man.dispose();
        man = make(a);
      };
      mesh.visible = false;
      if (this.hair) this.hair.visible = false;
      // (The old body is never shown again, so neither is its picture: Safari holds a canvas until its size is nothing.)
      if (arcadeOn()) cv.width = cv.height = 0;
    }

    this.blob = new THREE.Mesh(blobGeo, shadowMat);
    this.blob.rotation.x = -Math.PI / 2;
    this.blob.renderOrder = 1;
    this.footR.set(0.07 * H, L.ankle, 0);
    this.footL.set(-0.07 * H, L.ankle, 0);
    this.handR.set(L.shX + 0.3, H * 0.5, 0.2);
    this.handL.set(-L.shX - 0.3, H * 0.5, 0.2);
  }

  /** Hair, beard, headband. */
  private wear(ap: Appearance, seed: number, H: number) {
    if (this.hair) {
      this.hair.removeFromParent();
      this.hair.geometry.dispose();
      (this.hair.material as THREE.Material).dispose();
      this.hair = null;
    }
    const geo = headwear(ap, seed, H);
    if (!geo) return;
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0, envMapIntensity: 0.55, side: THREE.DoubleSide });
    rimLit(mat);
    this.hair = new THREE.Mesh(geo, mat);
    this.hair.castShadow = true;
    (this.ath?.headAnchor ?? this.bones[B.head]!).add(this.hair);
  }

  hideHair() {
    if (this.hair) this.hair.visible = false;
  }
  /** For the menus: a man made `standing` has been dressed, now put him on his skeleton. */
  finishStanding() {
    if (!this.fit || !this.ath) return;
    settle(this.mesh.geometry, this.H, this.fit);
    this.ath.bind(this.mesh);
  }
  get body() {
    return this.ath;
  }
  get build() {
    return this.fit;
  }
  get skin() {
    return this.mesh;
  }

  /** A point in the scene, in player space. */
  private toLocal(v: THREE.Vector3, out: THREE.Vector3) {
    const dx = v.x - this.root.position.x;
    const dz = v.z - this.root.position.z;
    return out.set(dx * this.cos - dz * this.sin, v.y - this.root.position.y, dx * this.sin + dz * this.cos);
  }
  private toScene(v: THREE.Vector3, out: THREE.Vector3) {
    return out.set(v.x * this.cos + v.z * this.sin + this.root.position.x, v.y + this.root.position.y, -v.x * this.sin + v.z * this.cos + this.root.position.z);
  }

  /** Pose him for this frame. */
  update(e: Ent, cx: RigCtx) {
    if (arcadeMoves()) this.sk = skillsOf(e.pl);
    const H = this.H;
    const L = this.L;
    const dt = Math.min(cx.dt, 0.1);
    const { clock, flip, has, guard } = cx;
    const wx = flip ? -X(e.x) : X(e.x);
    const wz = flip ? CT.len - e.y : e.y;
    const jumped = Math.hypot(wx - this.px, wz - this.pz) > 7;
    const snap = this.fresh || jumped;
    this.fresh = false;
    this.px = wx;
    this.pz = wz;
    if (jumped) {
      // (Moved to the other end: whatever he was in the middle of is over.)
      this.ath?.stop();
      this.bit = null;
    }
    this.hanging(e, wx, wz, dt, snap);
    if (cx.park) this.hammers(e, dt, snap);
    const high = this.up;
    const K = (rate: number) => (snap ? 1 : ease(rate, dt));

    // Facing turns quickly, never instantly.
    // (The game looks the way he goes. Arcade: a step back is made facing the rim and his man, going backwards, until it is over.)
    // (So is a wind-up: he gathers the other way with his eyes on his man. And a man who has run into a wall is still looking at it.)
    // (Only showed it: he is still looking at his man for a moment, in case he shows it again.)
    const told = arcadeMoves() && this.holding(e, cx);
    this.toldK = told ? 0.28 : Math.max(0, Math.min(this.toldK, e.mv > 0 ? 0.034 : 1) - dt);
    const off = arcadeMoves() && has && !e.shot && ((this.trick?.k === "back" && !!this.trick.clip) || told || this.toldK > 0);
    const dir = off ? Math.atan2(CT.rimY - e.y, CT.rimX - e.x) : e.dir;
    let want = this.rimHold ? this.rimHold.yaw : this.downAt ? this.downAt.yaw : this.rooted && this.rooted.t < (this.rooted.hold ?? 0.4) ? this.rooted.yaw : (this.facing ?? Math.PI / 2 - dir + (flip ? Math.PI : 0));
    // (Arcade: a pass on its way to him has his chest turned to it, as far round as he can and still run. It isn't caught through his back.)
    const meets = arcadeMoves() && !has && !e.shot && !this.rimHold && this.facing === null && cx.incoming > 0.05;
    if (meets) {
      const from = cx.shown ?? cx.ball;
      const d = Math.atan2(from.x - this.root.position.x, from.z - this.root.position.z) - want;
      const most = this.going > 7 ? 1.35 : 2.6;
      want += clamp(Math.atan2(Math.sin(d), Math.cos(d)), -most, most);
    }
    let dy = (want - this.yaw) % TAU;
    if (dy > Math.PI) dy -= TAU;
    if (dy < -Math.PI) dy += TAU;
    // (Off the man on his back he goes round the way his shoulders do.)
    const wheel = this.postActs.wheel;
    if (wheel && Math.abs(dy) > 0.9 && dy * wheel < 0) dy += wheel * TAU;
    // (A whole turn takes a man a third of a second, not a tenth.)
    // (Arcade: half a second, unless he has the ball or is after it, so his feet can go round with him.)
    // (Turning to his man for a wind-up, or away again as he goes, he gets up to that speed over a few frames.)
    this.turnT = off === this.wasOff ? this.turnT + dt : 0;
    this.wasOff = off;
    const most = arcadeMoves() && !has && !e.shot && high < 0.05 ? (meets ? 9 : 6.5) : 11 - 8 * (1 - smooth(this.turnT / 0.16));
    // (The park, the man under the thumb: the rules turn him faster than anybody else, and the picture keeps up: keen.ts.)
    const keen = this.keen.step(e.dir, cx.n, dt, !snap && !!cx.park && arcadeMoves() && !off && !e.shot);
    let swing = keen && this.real ? clamp(dy * K(60), -24 * dt, 24 * dt) : this.real ? clamp(dy * K(most), -most * dt - (snap ? 9 : 0), most * dt + (snap ? 9 : 0)) : dy * K(16);
    // (Arcade: as a shot starts he may turn faster, and gets up to that over three or four frames: all at once, it would whip his hands
    // round with him.)
    if (arcadeMoves() && dt > 0) {
      const was = snap ? swing / dt : this.turnV;
      const v = swing / dt;
      if (e.shot && (Math.abs(v) > Math.abs(was) || v * was < 0)) swing = (was + clamp(v - was, -TURN_UP * dt, TURN_UP * dt)) * dt;
      this.turnV = swing / dt;
    }
    this.yaw += swing;
    this.toTurn = dy - swing;
    // (Dunked on in the air: the game has him on the floor at once, he comes down the last of it.)
    this.dropY = snap ? 0 : Math.max(0, this.dropY - dt * 15);
    this.root.position.set(wx + this.slipX + this.aside.x, Math.max(high, this.dropY), wz + this.slipZ + this.aside.z);
    if (this.rise || this.reached.lengthSq() > 0) this.root.position.add(this.reachOut(cx, dt));
    if (arcadeMoves()) this.root.position.add(this.standOff(e, cx, dt, snap));
    this.root.rotation.y = this.yaw;
    if (this.rooted) this.stuck(dt, snap, cx.runs);
    if (arcadeMoves()) (this.gameAt.x = wx), (this.gameAt.z = wz), this.givesWay(e, cx, dt, snap);
    if (arcadeMoves()) this.leanOut(e, cx, dt, snap);
    this.cos = Math.cos(this.yaw);
    this.sin = Math.sin(this.yaw);

    // How he is moving, as he feels it: forward and sideways speed, and how hard he is speeding up or turning.
    const drift = arcadeMoves() ? this.postActs.drift(e, dt) : null;
    const [ux, uz] = drift ?? [e.vx, e.vy];
    const gx = flip ? -ux : ux;
    const gz = flip ? -uz : uz;
    const vr = gx * this.cos - gz * this.sin;
    const vf = gx * this.sin + gz * this.cos;
    const sp = Math.hypot(vf, vr);
    const run = clamp(sp / 13, 0, 1);
    if (snap) {
      this.pvf = vf;
      this.pvr = vr;
    }
    if (dt > 0) {
      this.acf = lerp(this.acf, clamp((vf - this.pvf) / dt, -60, 60), K(9));
      this.acr = lerp(this.acr, clamp((vr - this.pvr) / dt, -60, 60), K(9));
    }
    this.pvf = vf;
    this.pvr = vr;
    const air = high > 0.05;
    if (!air && this.lastZ > 0.05) this.land = clamp(this.lastZ * 6 + 0.35, 0, 1);
    this.lastZ = high;
    this.land *= Math.exp(-dt * 6.5);

    const s = e.shot;
    const follow = e.since < 34 && (!s || s.rel >= 0);
    const moving = sp > 0.6;

    // ── the body ──────────────────────────────────────────────────────────
    let drop = 0.012 * H + run * 0.02 * H;
    let stance = 0.072 * H;
    let hipPitch = 0;
    let hipRoll = clamp(-this.acr * 0.006, -0.22, 0.22);
    let hipYaw = 0;
    let hipZ = 0;
    let spinePitch = 0.05 + clamp(vf / 13, -0.3, 1) * 0.2 + clamp(this.acf * 0.006, -0.16, 0.2);
    let spineRoll = clamp(-this.acr * 0.004, -0.14, 0.14);
    let spineYaw = 0;
    let wristR = 0.2;
    let wristL = 0.2;
    let lookAt: THREE.Vector3 | null = cx.ball;
    let lookK = 0.8;

    // Stride: each foot plants, rides back under him, then swings through. Sideways and backward steps come out
    // of the same thing, so a defender shuffles and backpedals.
    const duty = lerp(0.62, 0.4, run);
    const travel = H * (0.15 + 0.25 * run);
    this.phase += this.real ? 0 : dt * TAU * ((sp * duty) / travel);
    const amp = clamp(sp / 2.2, 0, 1);
    const mx = sp > 0.01 ? vr / sp : 0;
    const mz = sp > 0.01 ? vf / sp : 1;
    const liftH = H * (0.03 + 0.1 * run);
    const fR = _fR.set(0, 0, 0);
    const fL = _fL.set(0, 0, 0);
    let pR = 0;
    let pL = 0;
    const step = (out: THREE.Vector3, ph: number, sd: number) => {
      const uu = ((ph / TAU) % 1 + 1) % 1;
      let k: number;
      let up = 0;
      let pitch = 0;
      if (uu < duty) {
        k = 1 - (2 * uu) / duty;
        pitch = uu > duty * 0.7 ? ((uu - duty * 0.7) / (duty * 0.3)) * 0.55 * run : 0;
      } else {
        const w = (uu - duty) / (1 - duty);
        k = -1 + 2 * smooth(w);
        up = Math.sin(Math.PI * w) ** 0.8 * liftH + Math.sin(Math.PI * Math.min(1, w * 1.7)) * run * run * H * 0.06;
        pitch = run * (0.9 * (1 - w) * (1 - w) - 0.3 * w);
      }
      out.set(sd * stance + mx * k * travel * 0.5 * amp, L.ankle + up * amp, mz * k * travel * 0.5 * amp - 0.01 * H);
      return pitch * amp;
    };
    const bob = Math.cos(this.phase * 2) * H * 0.011 * run * amp;
    hipYaw += Math.sin(this.phase) * 0.13 * run * mz;
    spineYaw -= Math.sin(this.phase) * 0.22 * run * mz;
    hipRoll += Math.sin(this.phase) * 0.035 * amp;

    // ── what he is doing ──────────────────────────────────────────────────
    // Hands are targets in player space; `glue` ties one to the ball.
    const hR = _hR.set(L.shX + 0.03 * H, L.shY - 0.3 * H, 0.05 * H);
    const hL = _hL.set(-L.shX - 0.03 * H, L.shY - 0.3 * H, 0.05 * H);
    const poleR = _pR.set(0.45, -0.5, -0.75);
    const poleL = _pL.set(-0.45, -0.5, -0.75);
    let rateR = 15;
    let rateL = 15;
    if (moving) {
      // Arms pump against the legs.
      const sw = Math.sin(this.phase) * amp;
      const bent = 0.1 + run * 0.14;
      hR.set(L.shX + 0.02 * H, L.shY - (0.3 - bent) * H + Math.max(0, -sw) * 0.05 * H * run, (0.04 + -sw * (0.06 + 0.17 * run)) * H);
      hL.set(-L.shX - 0.02 * H, L.shY - (0.3 - bent) * H + Math.max(0, sw) * 0.05 * H * run, (0.04 + sw * (0.06 + 0.17 * run)) * H);
    } else {
      const br = Math.sin(clock * 1.7 + (this.hsh % 7)) * 0.006 * H;
      hR.y += br;
      hL.y += br;
      drop += br * 0.4 + 0.006 * H;
    }
    // How far each palm is turned over (0 = facing in, 1 = facing down or away), and the wrist's bend toward the palm.
    let palmR = 0.35;
    let palmL = 0.35;
    let bendR = 0;
    let bendL = 0;
    let shotK = -1;
    let ownHands = false;
    let glueR = 0;
    let glueL = 0;
    let ballT: THREE.Vector3 | null = null;
    let ballRate = 26;
    let dribbling = false;
    let legsFree = true;

    // The hand away from the nearest defender keeps the ball.
    if (has && cx.threat && e.mv <= 0 && !(arcadeMoves() && postStance(e) === "back")) {
      const t = this.toLocal(cx.threat, _a);
      if (t.length() < 9 && Math.abs(t.x) > 0.7) this.side = t.x > 0 ? -1 : 1;
    }
    // (One on one, the man who always goes one way has it in that hand, whoever stands where.)
    if (has && cx.habit?.hand && e.mv <= 0) this.side = cx.habit.hand;
    if (has && e.mv > 0) {
      // A dribble move takes the ball the way he is going.
      const lx = (flip ? -e.mvx : e.mvx) * this.cos - (flip ? -e.mvy : e.mvy) * this.sin;
      if (Math.abs(lx) > 0.25) this.side = lx > 0 ? 1 : -1;
    }
    this.sideK = lerp(this.sideK, this.side, K(e.mv > 0 ? 15 : 9));
    const sd = this.sideK;
    const crossing = 1 - Math.abs(sd);

    if (guard && !s) {
      // On defense: low and wide, one hand on the ball, the other in the lane.
      stance = 0.125 * H;
      drop = 0.085 * H - run * 0.02 * H + Math.sin(clock * 7 + this.H * 3) * 0.004 * H;
      spinePitch = 0.24 + run * 0.08;
      hipPitch = 0.1;
      const b = this.toLocal(cx.ball, _a);
      const ballSide = b.x >= 0 ? 1 : -1;
      const near = cx.onBall ? 1 : 0.55;
      const up = clamp((b.y - H * 0.45) / (H * 0.5), 0, 1);
      const hi = ballSide > 0 ? hR : hL;
      const lo = ballSide > 0 ? hL : hR;
      hi.set(ballSide * (L.shX + 0.1 * H), H * lerp(0.56, 0.98, up * near), H * 0.2);
      lo.set(-ballSide * (L.shX + 0.2 * H), H * 0.52, H * 0.12);
      poleR.set(0.8, -0.5, -0.3);
      poleL.set(-0.8, -0.5, -0.3);
      wristR = wristL = -0.5;
      if (e.hands > 0 && e.jump <= 0 && e.stun <= 0) {
        // Hands up, ready to go: taller, both arms high in the shooter's eyes.
        drop = 0.05 * H;
        spinePitch = 0.1;
        hi.set(ballSide * (L.shX + 0.04 * H), H * 1.2, H * 0.17);
        lo.set(-ballSide * (L.shX + 0.08 * H), H * 1.06, H * 0.15);
        poleR.set(0.7, -0.6, 0.2);
        poleL.set(-0.7, -0.6, 0.2);
        wristR = wristL = -0.9;
        rateR = rateL = 24;
      }
      if (e.jump > 0) {
        // Up to contest: the near hand goes straight at the ball.
        _b.copy(b);
        _b.y = Math.max(_b.y, H * 1.15);
        hi.copy(_b);
        lo.set(-ballSide * (L.shX + 0.05 * H), H * 0.62, 0.1 * H);
        drop = 0;
        spinePitch = 0.02;
        hipPitch = 0;
        stance = 0.06 * H;
        legsFree = false;
        (ballSide > 0 ? poleR : poleL).set(ballSide * 0.5, -0.2, -1);
        if (ballSide > 0) rateR = 30;
        else rateL = 30;
      } else if (e.stun > 0) {
        // Beaten by the move: he goes back on his heels, a hand down to catch himself.
        const w = Math.sin(clock * 19);
        // A really bad one puts him on the seat of his shorts.
        const sat = clamp((e.stun - 9) / 9, 0, 1);
        drop = (0.17 + 0.17 * sat) * H;
        spinePitch = -0.26 - 0.22 * sat;
        hipPitch = -0.12;
        hipZ = -0.06 * H;
        hipRoll += 0.16 * this.side;
        hR.set(L.shX + 0.16 * H, H * 0.2, -0.12 * H);
        hL.set(-L.shX - 0.12 * H, H * (0.72 + w * 0.06), 0.1 * H);
        spineYaw = w * 0.14;
        this.phase += dt * 9;
      }
    } else if (!has && !s && !follow) {
      if (cx.incoming >= 0) {
        // The pass is coming: hands go and meet it.
        const k = smooth((cx.incoming - 0.35) / 0.5);
        const b = this.toLocal(cx.ball, _a);
        b.z = Math.max(b.z, 0.5);
        hR.lerp(_b.set(b.x + 0.42, b.y - 0.1, b.z - 0.35), k);
        hL.lerp(_b.set(b.x - 0.42, b.y - 0.1, b.z - 0.35), k);
        rateR = rateL = 22;
        wristR = wristL = -0.7;
      } else if (!moving && !guard) {
        // Ready for it: hands up as a target, and now and then one of them calls for it.
        const call = cx.ballState === "held" && (Math.floor(clock / 2.6) + this.hsh) % 5 === 0;
        const open = this.toLocal(cx.ball, _a).length() < 20;
        if (call) hR.set(L.shX - 0.02 * H, H * 1.12, 0.2 * H);
        else hR.set(L.shX + 0.01 * H, H * (open ? 0.62 : 0.5), (open ? 0.19 : 0.1) * H);
        hL.set(-L.shX - 0.01 * H, H * (open ? 0.6 : 0.5), (open ? 0.19 : 0.1) * H);
        drop = (open ? 0.04 : 0.02) * H;
        spinePitch = open ? 0.12 : 0.06;
        wristR = wristL = -0.6;
      }
      if (!guard && e.jump > 0) {
        // Up for the rebound, both hands to the ball.
        const b = this.toLocal(cx.ball, _a);
        b.y = Math.max(b.y, H * 1.1);
        hR.set(b.x + 0.4, b.y, b.z);
        hL.set(b.x - 0.4, b.y, b.z);
        rateR = rateL = 30;
        drop = 0;
        spinePitch = 0;
        legsFree = false;
        poleR.set(0.6, -0.2, -0.8);
        poleL.set(-0.6, -0.2, -0.8);
      }
    }
    if (!has && !s && !follow && cx.ballState === "shot" && !air && e.jump <= 0 && e.stun <= 0 && this.toLocal(cx.rim, _a).length() < 17) {
      // A shot is up: find a body, get wide, watch it.
      stance = 0.13 * H;
      drop = Math.max(drop, 0.07 * H);
      hR.set(L.shX + 0.2 * H, H * 0.6, -0.02 * H);
      hL.set(-L.shX - 0.2 * H, H * 0.6, -0.02 * H);
      lookK = 1;
    }

    if (!has && !s && ((e.jump > 0 && cx.ballState === "loose") || (cx.ballState === "pass" && e.jump <= 0 && e.z > 0.1))) {
      // Up for the board: both hands go and get it, eyes on the ball, legs long under him.
      const b = this.toLocal(cx.ball, _a);
      const y = clamp(b.y, H * 1.02, H * 1.34);
      const bx = clamp(b.x, -0.22 * H, 0.22 * H);
      const bz = clamp(b.z, 0.02 * H, 0.26 * H);
      hR.set(bx + 0.055 * H, y, bz);
      hL.set(bx - 0.055 * H, y, bz);
      poleR.set(0.7, -0.5, 0.3);
      poleL.set(-0.7, -0.5, 0.3);
      rateR = rateL = 30;
      wristR = wristL = -0.8;
      drop = 0;
      spinePitch = -0.06;
      hipPitch = 0;
      stance = 0.07 * H;
      legsFree = false;
      lookAt = cx.ball;
      lookK = 1;
    }
    if (has && !this.hadBall && this.lastBall === "loose") this.grab = 0.55;
    this.grab = Math.max(0, this.grab - dt);
    this.lastBall = cx.ballState;

    if (has && !s) {
      const held = e.caught < 13 || this.grab > 0;
      if (held) {
        // Just caught it: both hands, ball on the hip away from his man. Off the glass he brings it down to his
        // chin with his elbows out and lands wide.
        const g = clamp(this.grab / 0.55, 0, 1);
        ballT = _bt.set(this.side * 0.1 * H * (1 - g), H * lerp(0.6, 0.82, g), lerp(0.16, 0.13, g) * H);
        glueR = glueL = 1;
        drop = Math.max(drop, (0.05 + 0.07 * g) * H);
        spinePitch += 0.08 + 0.1 * g;
        if (g > 0) {
          stance = 0.13 * H;
          poleR.set(1, 0.1, -0.2);
          poleL.set(-1, 0.1, -0.2);
        }
      } else {
        dribbling = true;
        // Eyes up: on the rim, not on the ball.
        if (this.real) lookAt = cx.rim;
        // Sizing his man up he sits low and wide, the ball out on his hip; on the run he comes up out of it.
        const sit = 1 - run;
        stance = lerp(stance, 0.105 * H, sit);
        drop = Math.max(drop, (0.05 + 0.045 * sit) * H + (e.mv > 0 ? 0.07 * H : 0) + crossing * 0.03 * H);
        spinePitch += 0.1 + 0.1 * sit + (e.mv > 0 ? 0.16 : 0);
        hipPitch += 0.08 * sit;
        if (e.burst > 0 && e.mv <= 0) {
          // Out of the move: shoulder down, gone.
          const k = clamp(e.burst / 36, 0, 1);
          spinePitch += 0.2 * k;
          drop += 0.03 * H * k;
        }
        if (e.mv > 0) {
          const kind = MOVES[e.mk] ?? "cross";
          const k = Math.sin(clamp(e.mv / 14, 0, 1) * Math.PI);
          if (kind === "hesi") {
            // Rises up like the shot is coming, eyes on the rim, then sinks back into it.
            drop -= 0.1 * H * k;
            spinePitch -= 0.3 * k;
            lookAt = cx.rim;
            lookK = 1;
          } else if (kind === "back") {
            // Step back: hips sit behind him, chest stays over the ball.
            hipZ = -0.09 * H * k;
            drop += 0.04 * H * k;
            spinePitch += 0.12 * k;
            hipRoll += -this.side * 0.1 * k;
          } else if (kind === "burst") {
            spinePitch += 0.22 * k;
            hipRoll += -this.side * 0.12 * k;
            spineYaw += this.side * 0.2 * k;
          } else {
            // Crossover: the whole body throws one way and the ball goes the other.
            hipRoll += -this.side * 0.26 * k;
            spineRoll += -this.side * 0.3 * k;
            spineYaw += this.side * 0.38 * k;
            drop += 0.03 * H * k;
          }
        }
      }
    }

    // A right-hander's shot is the same one in a mirror: aim it in the mirror, then flip it at the end.
    const mir = this.real && this.righty && (!!s || (follow && !has));
    const mx1 = mir ? -1 : 1;
    if (s) {
      legsFree = false;
      lookAt = cx.rim;
      lookK = 1;
      const up = smooth((s.t - s.lift * 0.35) / (s.ideal - s.lift * 0.35));
      const dip = Math.sin(clamp(s.t / s.lift, 0, 1) * Math.PI);
      const gone = s.rel >= 0;
      if (this.real && (s.kind === "jumper" || s.kind === "ft")) {
        const lift = s.kind === "ft" ? s.ideal * 0.42 : s.lift;
        shotK = gone ? 2 + (s.t - s.rel) / 26 : s.t < lift ? s.t / lift : Math.min(2, 1 + (s.t - lift) / Math.max(1, s.ideal - lift));
      } else if (s.kind === "jumper" || s.kind === "ft") {
        drop = 0.03 * H + dip * 0.085 * H;
        // (Career: a fadeaway leans back off his man; a floater leans into it.)
        spinePitch = 0.1 * dip - up * (s.st === "fade" ? 0.3 : s.st === "floater" ? -0.04 : 0.09);
        stance = 0.065 * H;
        if (!gone) {
          // Ball from the hip pocket, up past his face to above the forehead, and out.
          const set = smooth(up / 0.72);
          const out = smooth((up - 0.72) / 0.28);
          ballT = _bt.set(lerp(0.09, 0.07, set) * H, lerp(0.5, 0.99, set) * H + out * 0.13 * H, lerp(0.14, 0.085, set) * H + out * 0.1 * H);
          ballRate = 34;
          glueR = 1;
          glueL = 1 - out;
          poleR.set(0.25, -1, 0.35);
          poleL.set(-0.9, -0.6, 0.1);
          wristR = lerp(-0.9, 0.5, out);
        }
      } else if (this.real) {
        ownHands = true;
        const go = s.t / s.ideal;
        const g1 = clamp(go, 0, 1);
        const dunk = s.kind === "dunk";
        // (Career: his chosen dunk; everyone else is one- or two-handed by who he is.)
        const two = dunk && (s.st ? s.st === "two" : (this.hsh >>> 4) % 2 === 0);
        const rim = this.toLocal(cx.rim, _a);
        rim.x *= mx1;
        // Coming down: the legs reach for the floor again.
        const down = smooth((go - 1.25) / 0.6);
        const rise = smooth((g1 - 0.2) / 0.5) * (1 - down);
        drop = (0.03 + 0.07 * Math.sin(clamp(g1 / 0.32, 0, 1) * Math.PI)) * H * (1 - rise);
        lookAt = cx.rim;
        if (dunk) {
          const cock = smooth(g1 / 0.55) * (1 - smooth((g1 - 0.62) / 0.3));
          const slam = smooth((g1 - 0.62) / 0.38);
          hipPitch = -0.12 * cock + 0.1 * slam;
          spinePitch = 0.12 - (s.st === "tomahawk" ? 0.52 : 0.34) * cock + (s.st === "tomahawk" ? 0.3 : 0.2) * slam;
          spineRoll = two ? 0 : 0.14 * cock * mx1;
          spineYaw = two ? 0 : 0.3 * (cock - slam * 0.4) * mx1;
          if (!gone) {
            // Up from the hip, back behind his ear, then down through it.
            const lift = smooth(g1 / 0.5);
            _bt.set((two ? 0 : lerp(0.1, 0.19, lift)) * H, lerp(0.58, two ? 1.16 : 1.17, lift) * H, lerp(0.17, two ? -0.03 : -0.07, smooth((g1 - 0.15) / 0.42)) * H);
            if (s.st === "tomahawk") {
              // All the way back behind his head before it comes down.
              _bt.z -= 0.13 * H * cock;
              _bt.y += 0.04 * H * cock;
            } else if (s.st === "windmill") {
              // Down past his hip and around in a full circle on the way up.
              const a = clamp(g1 / 0.62, 0, 1) * TAU;
              _bt.y -= (1 - Math.cos(a)) * 0.24 * H;
              _bt.z += Math.sin(a) * 0.2 * H;
              _bt.x += 0.05 * H * Math.sin(a * 0.5);
            }
            _b.set(rim.x, rim.y + 0.62 - slam * 0.35, rim.z - 0.1);
            ballT = _bt.lerp(_b, slam);
            ballRate = s.st === "windmill" ? 90 : 60;
            glueR = 1;
            glueL = two ? 1 : 1 - smooth(g1 / 0.3);
          }
          palmR = two ? 0.5 : 1;
          bendR = 0.75 * cock - 0.7 * slam;
          palmL = two ? 0.5 : 0.6;
          bendL = two ? bendR : -0.1;
          // The free arm goes out for balance.
          if (!two) hL.set(-L.shX - 0.17 * H, H * lerp(0.62, 0.8, rise), 0.1 * H);
          poleR.set(0.8, -0.1, -0.35);
          poleL.set(-0.8, -0.3, -0.5);
          // Off one leg: that one trails, the other knee is up. Off two: both heels come up behind him.
          if (two) {
            fR.set(0.075 * H, L.ankle + 0.17 * rise * H, -0.17 * rise * H);
            fL.set(-0.075 * H, L.ankle + 0.2 * rise * H, -0.2 * rise * H);
            pR = pL = 0.95 * rise;
          } else {
            fR.set(0.07 * H, L.ankle + 0.25 * rise * H, (0.02 + 0.13 * rise) * H);
            fL.set(-0.07 * H, L.ankle + 0.1 * rise * H, (-0.02 - 0.24 * rise) * H);
            pR = 0.45 * rise;
            pL = 1.05 * rise;
          }
        } else {
          hipPitch = 0;
          spinePitch = lerp(0.2, s.st === "reverse" ? -0.2 : -0.04, rise);
          spineRoll = 0.17 * rise * mx1;
          // (Career: on a reverse he turns his back to the floor and lays it up over his head.)
          spineYaw = (s.st === "reverse" ? 0.75 : -0.16) * rise * mx1;
          if (!gone) {
            // Two hands out of the dribble, then up on the fingertips of one, laid on the glass.
            const lift = smooth((g1 - 0.08) / 0.72);
            const roll = s.st === "fingerroll";
            _bt.set(lerp(0.08, 0.1, lift) * H, lerp(roll ? 0.42 : 0.55, roll ? 0.82 : 1.1, lift) * H, lerp(0.18, roll ? 0.3 : 0.2, lift) * H);
            _b.set(clamp(rim.x, -0.1 * H, 0.2 * H), Math.min(rim.y + (roll ? 0.3 : 0.8), H * (roll ? 1.2 : 1.3)), clamp(rim.z * (roll ? 0.9 : 0.6), 0.12 * H, (roll ? 0.42 : 0.3) * H));
            ballT = _bt.lerp(_b, smooth((g1 - (roll ? 0.7 : 0.55)) / (roll ? 0.3 : 0.45)));
            ballRate = 60;
            glueR = 1;
            glueL = 1 - smooth((g1 - 0.25) / 0.25);
          }
          palmR = 1;
          // (Career: a finger roll stays underhand and rolls off the fingertips.)
          bendR = s.st === "fingerroll" ? lerp(0.6, -0.35, smooth((g1 - 0.4) / 0.5)) : lerp(0.6, 1.15, smooth(g1 / 0.4)) * (1 - smooth((go - 0.96) / 0.12) * 0.75);
          palmL = 0.7;
          bendL = 0.1;
          // The other forearm keeps the shot blocker off.
          hL.set(-0.13 * H, H * lerp(0.62, 0.84, rise), 0.2 * H);
          poleL.set(-0.9, -0.4, 0.1);
          poleR.set(0.35, -0.7, 0.5);
          fR.set(0.06 * H, L.ankle + 0.27 * rise * H, (0.02 + 0.17 * rise) * H);
          fL.set(-0.055 * H, L.ankle + 0.02 * rise * H, (-0.02 - 0.09 * rise) * H);
          pR = 0.35 * rise;
          pL = 0.95 * rise;
        }
      } else {
        // Driving: one knee comes up, the ball goes at the rim.
        const two = s.kind === "dunk" && (s.st ? s.st === "two" : (this.hsh >>> 4) % 2 === 0);
        const go = smooth(s.t / s.ideal);
        drop = 0.03 * H + dip * 0.07 * H;
        spinePitch = 0.16 - go * 0.1;
        const rim = this.toLocal(cx.rim, _a);
        rim.x *= mx1;
        if (!gone) {
          if (s.kind === "dunk") {
            // Cocked back, then thrown down through it.
            const cock = Math.sin(clamp(go / 0.75, 0, 1) * Math.PI);
            const slam = smooth((go - 0.6) / 0.4);
            _bt.set((two ? 0 : 0.14) * H, lerp(0.62, 1.2, smooth(go / 0.6)) * H, (0.12 - cock * (two ? 0.12 : s.st === "tomahawk" ? 0.36 : 0.2)) * H);
            if (s.st === "windmill") {
              // (Career) Down past his hip and around in a full circle on the way up.
              const a = clamp(go / 0.62, 0, 1) * TAU;
              _bt.y -= (1 - Math.cos(a)) * 0.24 * H;
              _bt.z += Math.sin(a) * 0.2 * H;
            }
            _b.set(rim.x, rim.y + 0.55 - slam * 0.3, rim.z - 0.15);
            ballT = _bt.lerp(_b, slam);
            glueR = 1;
            glueL = two ? 1 : 0;
            spinePitch = 0.1 - cock * (s.st === "tomahawk" ? 0.5 : 0.3) + slam * 0.35;
            if (!two) hL.set(-L.shX - 0.14 * H, H * 0.62, 0.08 * H);
            poleR.set(0.7, -0.3, -0.6);
          } else {
            const roll = s.st === "fingerroll";
            _bt.set(0.13 * H, lerp(roll ? 0.42 : 0.6, roll ? 0.7 : 0.86, go) * H, (roll ? 0.24 : 0.16) * H);
            _b.set(rim.x * (roll ? 0.95 : 0.8), Math.min(rim.y + (roll ? 0.35 : 0.9), H * (roll ? 1.22 : 1.34)), rim.z * (roll ? 0.85 : 0.55));
            ballT = _bt.lerp(_b, smooth((go - (roll ? 0.45 : 0.25)) / (roll ? 0.55 : 0.75)));
            glueR = 1;
            hL.set(-L.shX - 0.1 * H, H * 0.66, 0.12 * H);
            poleR.set(roll ? 0.15 : 0.5, roll ? -1 : -0.8, roll ? 0.6 : 0.2);
            // (Career: a finger roll stays underhand; a reverse turns his back to the floor.)
            wristR = s.st === "fingerroll" ? lerp(-0.8, -1.3, go) : lerp(-0.8, 0.2, go);
            if (s.st === "reverse") {
              spineYaw = 0.75 * go * mx1;
              spinePitch = 0.16 - go * 0.34;
            }
          }
          ballRate = 34;
        }
        // Legs: the off knee drives up on the way; both tuck on a dunk.
        const knee = Math.sin(clamp(go, 0, 1) * Math.PI * 0.85);
        fL.set(-0.07 * H, L.ankle + knee * 0.3 * H, 0.12 * H * knee);
        fR.set(0.07 * H, L.ankle + (s.kind === "dunk" ? knee * 0.16 * H : 0), -0.1 * H * knee);
        pL = 0.5 * knee;
        pR = 0.8 * knee;
      }
      if (s.kind === "jumper" || s.kind === "ft") {
        const hang = air ? 1 : 0;
        fR.set(stance, L.ankle + hang * 0.02 * H, -0.02 * H * hang);
        fL.set(-stance, L.ankle + hang * 0.045 * H, -0.05 * H * hang);
        pR = pL = hang * 0.7;
      }
    }
    if (this.real && shotK < 0 && follow && !s && !has && this.wasShot) shotK = 2 + e.since / 26;
    if (shotK >= 0) {
      this.wasShot = true;
      legsFree = false;
      lookAt = cx.rim;
      lookK = 1;
      const q = shotAt(shotK);
      // After it's gone the arm stays up there until he has watched it a while.
      const keep = 1 - smooth((shotK - 2.75) / 0.55);
      const bx = q[1]! * H;
      const by = q[2]! * H;
      const bz = q[3]! * H;
      const gone = !has;
      if (!gone) {
        ballT = _bt.set(bx, by, bz);
        ballRate = shotK < 0.5 ? 26 : 90;
      }
      hR.lerp(_b.set(bx + q[4]! * H, by + q[5]! * H, bz + q[6]! * H), keep);
      hL.lerp(_b.set(bx + q[11]! * H, by + q[12]! * H, bz + q[13]! * H), keep);
      rateR = rateL = shotK < 0.5 ? 26 : 60;
      poleR.set(q[8]!, q[9]!, q[10]!);
      poleL.set(-0.75, -0.65, 0.15);
      palmR = lerp(0.35, 1, keep);
      palmL = lerp(0.35, 0.1, keep);
      bendR = q[7]! * keep;
      bendL = 0.12 * keep;
      wristR = wristL = 0;
      drop = (q[14]! + (air || shotK < 2 ? 0 : 0.03)) * H + (air ? 0 : this.land * 0.075 * H);
      hipPitch = q[15]!;
      spinePitch = q[16]! + (air ? 0 : this.land * 0.12);
      // (Career: a fadeaway leans back off his man; a hook turns side-on and sweeps the ball over his head.)
      const lean = s && !gone ? smooth(clamp(shotK, 0, 2) / 1.2) : s ? 1 - smooth((shotK - 2) / 0.5) : 0;
      if (s?.st === "fade" || s?.st === "floater") spinePitch -= (s.st === "fade" ? 0.24 : -0.1) * lean;
      if (s?.st === "hook") {
        spineRoll = 0;
        hipYaw += 0.9 * mx1 * lean;
        hR.x += 0.1 * H * lean;
        hR.y += 0.08 * H * lean;
        hL.set(-L.shX - 0.12 * H, H * 0.78, 0.16 * H);
      }
      hipYaw = q[17]! * mx1 * keep;
      spineYaw = 0.04 * mx1;
      hipRoll = spineRoll = 0;
      // Shooting foot a little in front, both pointed at the rim; in the air they hang, toes down.
      const up = air ? 1 : 0;
      const heel = q[18]! * (shotK < 1 || air ? 1 : 0);
      fR.set(0.062 * H, L.ankle + (up * 0.012 + (air ? 0 : heel * 0.03)) * H, (0.028 - up * 0.02) * H);
      fL.set(-0.068 * H, L.ankle + (up * 0.022 + (air ? 0 : heel * 0.03)) * H, (-0.025 - up * 0.03) * H);
      pR = heel * 0.85;
      pL = heel * 0.95;
    } else if (!follow) this.wasShot = false;
    if (follow && shotK < 0 && (!s || s.kind !== "dunk") && !(has && !s)) {
      // Follow-through: the shooting arm stays up, wrist snapped, until the ball is nearly there.
      const f = 1 - smooth((e.since - 18) / 16);
      hR.lerp(_b.set(0.06 * H, H * 1.24, 0.2 * H), f);
      hL.lerp(_b.set(-0.1 * H, H * 0.94, 0.14 * H), f * 0.8);
      poleR.set(0.3, -0.8, 0.5);
      wristR = lerp(wristR, 1.25, f);
      if (ownHands) ((palmR = 1), (bendR = -0.5 * f));
      rateR = 30;
      lookAt = cx.rim;
      if (air) {
        legsFree = false;
        fR.set(stance, L.ankle + 0.02 * H, -0.02 * H);
        fL.set(-stance, L.ankle + 0.04 * H, -0.05 * H);
        pR = pL = 0.6;
      }
    }
    if (s && s.kind === "dunk" && s.rel >= 0 && air) {
      // Hanging on it.
      const rim = this.toLocal(cx.rim, _a);
      rim.x *= mx1;
      hR.set(rim.x + 0.45, rim.y + 0.05, rim.z - 0.55);
      hL.set(rim.x - 0.45, rim.y + 0.05, rim.z - 0.55);
      rateR = rateL = 40;
      fR.set(0.08 * H, L.ankle + 0.1 * H, 0.16 * H);
      fL.set(-0.08 * H, L.ankle + 0.14 * H, 0.22 * H);
      pR = pL = 0.3;
      spinePitch = -0.15;
      if (this.real) {
        // His weight is on the rim: the arm goes long and he swings under it.
        const two = (this.hsh >>> 4) % 2 === 0;
        const sag = clamp(L.shY + 0.275 * H - rim.y, 0, 0.26 * H);
        const swing = smooth((s.t - s.rel) / 14);
        drop = sag;
        hR.set(rim.x + (two ? 0.42 : 0.1), rim.y + 0.02, rim.z - 0.72);
        if (two) hL.set(rim.x - 0.42, rim.y + 0.02, rim.z - 0.72);
        else hL.set(-L.shX - 0.12 * H, H * 0.6 - sag, 0.06 * H);
        poleR.set(0.5, -0.8, 0.1);
        poleL.set(-0.5, -0.8, 0.1);
        palmR = 1;
        palmL = two ? 1 : 0.4;
        bendR = -0.9;
        bendL = two ? -0.9 : -0.1;
        spinePitch = -0.06;
        hipPitch = -0.16 * swing;
        spineYaw = 0;
        const floor = L.ankle - e.z;
        fR.set(0.07 * H, Math.max(floor, L.ankle + 0.07 * H - sag), 0.16 * swing * H);
        fL.set(-0.07 * H, Math.max(floor, L.ankle + 0.13 * H - sag), 0.1 * swing * H);
        pR = pL = 0.5;
      }
    }

    if (this.real && shotK < 0 && !ownHands) {
      // The old wrists only nodded: a hand held up or out turns its palm to what it is for.
      palmR = Math.abs(wristR) > 0.25 ? 0.9 : 0.35;
      palmL = Math.abs(wristL) > 0.25 ? 0.9 : 0.35;
      bendR = -wristR * 0.75;
      bendL = -wristL * 0.75;
      wristR = wristL = 0;
    }
    if (ownHands) wristR = wristL = 0;

    if (mir) {
      const swap = (a: THREE.Vector3, b: THREE.Vector3) => {
        _b.copy(a);
        a.set(-b.x, b.y, b.z);
        b.set(-_b.x, _b.y, _b.z);
      };
      swap(hR, hL);
      swap(poleR, poleL);
      if (!legsFree) {
        swap(fR, fL);
        [pR, pL] = [pL, pR];
      }
      [glueR, glueL] = [glueL, glueR];
      [wristR, wristL] = [wristL, wristR];
      [palmR, palmL] = [palmL, palmR];
      [bendR, bendL] = [bendL, bendR];
      [rateR, rateL] = [rateL, rateR];
      if (ballT) ballT.x = -ballT.x;
    }

    // A short acted moment over the top.
    const bit = this.bit;
    if (bit) {
      // (He does his dance when he is back on the floor.)
      // (Arcade: what he feels about his shot waits till he is through with it, or a dunker never gets to it.)
      const still = arcadeMoves() && !bit.went && bit.t >= 0 && bit.k in EMOTES && (!!e.shot || /^[dljf]_/.test(this.ath?.playing ?? ""));
      bit.t += this.rimHold || still ? 0 : dt;
      const uu = bit.t / bit.T;
      if (uu >= 1) this.bit = null;
      else {
        const f = smooth(uu / 0.18) * (1 - smooth((uu - 0.72) / 0.28));
        const at = bit.at ? this.toLocal(bit.at, _a) : null;
        if (bit.k === "pass" && at) {
          // Both hands through the ball toward the man it went to.
          at.y = 0;
          at.normalize();
          if (bit.st === "behind") {
            // Behind the back: the hand on the far side wraps it around his hips.
            const side = at.x >= 0 ? -1 : 1;
            (side > 0 ? hR : hL).lerp(_b.set(-side * 0.12 * H, H * 0.52, -0.13 * H), f);
            (side > 0 ? hL : hR).lerp(_b.set(-side * (L.shX + 0.06 * H), H * 0.6, 0.1 * H), f * 0.6);
            (side > 0 ? poleR : poleL).set(side, -0.2, -0.8);
            spinePitch += 0.05 * f;
            spineYaw += clamp(at.x, -1, 1) * 0.25 * f;
            rateR = rateL = 38;
          } else if (bit.st === "onehand" || bit.st === "nolook") {
            // One hand, off the dribble side, wrist snapped at him.
            const hand = at.x >= 0 ? hR : hL;
            hand.lerp(_b.set(at.x * 0.42 * H, H * 0.7, Math.max(0.1, at.z) * 0.34 * H + 0.05 * H), f);
            spinePitch += 0.1 * f;
            spineYaw += clamp(-at.x, -1, 1) * 0.3 * f;
            if (at.x >= 0) wristR = 1.1 * f;
            else wristL = 1.1 * f;
            rateR = rateL = 38;
          } else {
            hR.lerp(_b.set(at.x * 0.3 * H + 0.06 * H, H * 0.74, Math.max(0.1, at.z) * 0.3 * H + 0.04 * H), f);
            hL.lerp(_b.set(at.x * 0.3 * H - 0.06 * H, H * 0.74, Math.max(0.1, at.z) * 0.3 * H + 0.04 * H), f);
            spinePitch += 0.16 * f;
            spineYaw += clamp(-at.x, -1, 1) * 0.35 * f;
            wristR = wristL = 0.9 * f;
            rateR = rateL = 34;
          }
          // No-look: his eyes stay on the rim while the ball goes the other way.
          lookAt = bit.st === "nolook" ? cx.rim : bit.at;
        } else if (this.ath && bit.k in EMOTES) {
          // (acts.ts: he has a real one.)
        } else if (bit.k === "cheer") {
          const pump = Math.abs(Math.sin(bit.t * 9)) * 0.1 * H;
          hR.lerp(_b.set(L.shX + 0.03 * H, H * 0.9 + pump, 0.14 * H), f);
          poleR.set(0.6, -0.7, 0.2);
          spinePitch -= 0.06 * f;
        } else if (bit.k === "three") {
          // Three fingers to the sky on the way back.
          hR.lerp(_b.set(L.shX + 0.06 * H, H * 1.22, 0.04 * H), f);
          hL.lerp(_b.set(-L.shX - 0.06 * H, H * 0.56, 0.06 * H), f);
          spinePitch -= 0.08 * f;
        } else if (bit.k === "slam") {
          // Flex.
          const sh = Math.sin(bit.t * 16) * 0.012 * H;
          hR.lerp(_b.set(L.shX + 0.1 * H, H * 0.86 + sh, 0.04 * H), f);
          hL.lerp(_b.set(-L.shX - 0.1 * H, H * 0.86 - sh, 0.04 * H), f);
          poleR.set(1, -0.4, -0.2);
          poleL.set(-1, -0.4, -0.2);
          spinePitch -= 0.2 * f;
          drop += 0.05 * H * f;
          stance = lerp(stance, 0.12 * H, f);
        } else if (bit.k === "clap") {
          const c = Math.abs(Math.sin(bit.t * 11)) * 0.07 * H;
          hR.lerp(_b.set(0.02 * H + c, H * 0.72, 0.2 * H), f);
          hL.lerp(_b.set(-0.02 * H - c, H * 0.72, 0.2 * H), f);
        } else if (bit.k === "sad") {
          hR.lerp(_b.set(0.07 * H, H * 0.99, 0.04 * H), f);
          hL.lerp(_b.set(-0.07 * H, H * 0.99, 0.04 * H), f);
          poleR.set(1, 0.1, 0.2);
          poleL.set(-1, 0.1, 0.2);
          spinePitch += 0.12 * f;
        } else if (bit.k === "shrug") {
          // Palms up, shoulders up: what did you expect.
          hR.lerp(_b.set(L.shX + 0.16 * H, H * 0.7, 0.12 * H), f);
          hL.lerp(_b.set(-L.shX - 0.16 * H, H * 0.7, 0.12 * H), f);
          poleR.set(0.4, -1, 0.1);
          poleL.set(-0.4, -1, 0.1);
          wristR = wristL = -1.2 * f;
          drop -= 0.012 * H * f;
        } else if (bit.k === "quiet") {
          // One finger to the lips, walking back.
          hR.lerp(_b.set(0.012 * H, H * 0.905, 0.105 * H), f);
          hL.lerp(_b.set(-L.shX - 0.05 * H, H * 0.52, 0.03 * H), f);
          poleR.set(0.9, -0.5, 0.2);
          rateR = 26;
        } else if (bit.k === "point") {
          // Points to the man who found him.
          hR.lerp(_b.set(L.shX + 0.05 * H, H * 0.98, 0.36 * H), f);
          hL.lerp(_b.set(-L.shX - 0.05 * H, H * 0.52, 0.03 * H), f);
          poleR.set(0.5, -0.8, 0);
          spinePitch -= 0.04 * f;
        } else if (bit.k === "salute") {
          hR.lerp(_b.set(0.085 * H, H * 0.965, 0.075 * H), f);
          hL.lerp(_b.set(-L.shX - 0.03 * H, H * 0.5, 0), f);
          poleR.set(1, 0.15, -0.1);
          spinePitch -= 0.07 * f;
          rateR = 30;
        } else if (bit.k === "rock") {
          // Rocks the baby.
          const sw = Math.sin(bit.t * 7) * 0.06 * H;
          hR.lerp(_b.set(0.05 * H + sw, H * 0.64, 0.17 * H), f);
          hL.lerp(_b.set(-0.07 * H + sw, H * 0.61, 0.15 * H), f);
          poleR.set(1, -0.5, 0);
          poleL.set(-1, -0.5, 0);
          spineRoll += (sw / H) * 1.6 * f;
        } else if (bit.k === "what") {
          hR.lerp(_b.set(L.shX + 0.2 * H, H * 0.62, 0.14 * H), f);
          hL.lerp(_b.set(-L.shX - 0.2 * H, H * 0.62, 0.14 * H), f);
          wristR = wristL = -1;
          spinePitch -= 0.06 * f;
        } else if ((bit.k === "reach" || bit.k === "swat") && at) {
          // A hand goes and gets it.
          const hand = at.x >= 0 ? hR : hL;
          if (bit.k === "swat") at.y -= uu * H * 0.35;
          hand.lerp(at, Math.sin(Math.min(1, uu * 1.4) * Math.PI));
          if (at.x >= 0) rateR = 40;
          else rateL = 40;
          spinePitch += 0.2 * f;
          spineYaw += (at.x >= 0 ? -0.3 : 0.3) * f;
        }
      }
    }

    if (air && legsFree) {
      fR.set(stance, L.ankle + 0.03 * H, -0.03 * H);
      fL.set(-stance, L.ankle + 0.05 * H, -0.06 * H);
      pR = pL = 0.7;
      legsFree = false;
    }
    drop += this.land * 0.075 * H;
    spinePitch += this.land * 0.14;

    // ── the recorded movement ─────────────────────────────────────────────
    const mo = this.pose;
    let mw = 0;
    let toeR = 0.14;
    let toeL = -0.14;
    let freeR = false;
    let freeL = false;
    if (this.real) {
      const v = sp / H;
      const still = 1 - smooth((v - 0.05) / 0.4);
      const go = 1 - still;
      const ff = mz > 0 ? mz * mz : 0;
      const bb = mz < 0 ? mz * mz : 0;
      const ss = mx * mx;
      const quick = smooth((v - 0.7) / 0.9);
      const flat2 = smooth((v - 1.7) / 0.9);
      const tgt = _mix.fill(0);
      const dr = has && dribbling;
      const gd = guard && !has;
      tgt[dr ? 7 : gd ? 10 : 0] = still;
      if (dr) {
        tgt[8] = go * ff * (1 - quick);
        tgt[9] = go * ff * quick;
      } else {
        tgt[1] = go * ff * (1 - quick);
        tgt[2] = go * ff * quick * (1 - flat2);
        tgt[3] = go * ff * quick * flat2;
      }
      tgt[4] = go * bb;
      const lat = gd ? 11 : 5;
      tgt[mx >= 0 ? lat : lat + 1] = go * ss;
      let sum = 0;
      const kw = K(9);
      for (let i = 0; i < LOOPS.length; i++) sum += this.mix[i] = lerp(this.mix[i]!, tgt[i]!, kw);
      // One stride of the mix carries him this far; the feet turn over at the rate that keeps them planted.
      let far = 0;
      let moveW = 0;
      for (let i = 0; i < LOOPS.length; i++) {
        const sd2 = strideOf(LOOPS[i]!);
        if (sd2 < 0.01) continue;
        far += sd2 * this.mix[i]!;
        moveW += this.mix[i]!;
      }
      if (moveW > 0.01) this.phase += dt * TAU * Math.min(2.6, v / Math.max(0.3, far / moveW));
      mo.fill(0);
      const ph = this.phase / TAU;
      for (let i = 0; i < LOOPS.length; i++) if (this.mix[i]! > 0.004) addClip(mo, LOOPS[i]!, ph, this.mix[i]! / (sum || 1), LOOP_FLIP.includes(i));

      // Nobody stands like a photograph: he breathes, and his weight goes from one foot to the other.
      {
        const b = still * Math.sin(clock * 2.1 + (this.hsh % 9));
        const q = still * Math.sin(clock * 0.9 + (this.hsh % 13));
        mo[M.hy] = mo[M.hy]! + b * 0.0035 - (dr ? still * 0.006 * Math.cos(TAU * this.drib * 2) : 0);
        mo[M.cp] = mo[M.cp]! + b * 0.018;
        mo[M.hr] = mo[M.hr]! + q * 0.03;
        mo[M.cr] = mo[M.cr]! - q * 0.035;
        mo[M.cw] = mo[M.cw]! + q * 0.05;
        for (const k of [M.hRy, M.hLy]) mo[k] = mo[k]! + b * 0.006;
        if (guard && e.stun <= 0) {
          // On defense he never settles: feet chopping, hands working.
          const f = clock * 10.5 + (this.hsh % 11);
          const c = Math.sin(f) * still;
          mo[M.fRy] = mo[M.fRy]! + Math.max(0, c) * 0.017;
          mo[M.fLy] = mo[M.fLy]! + Math.max(0, -c) * 0.017;
          mo[M.hr] = mo[M.hr]! + c * 0.028;
          mo[M.hy] = mo[M.hy]! - Math.abs(c) * 0.007;
          mo[M.hRy] = mo[M.hRy]! + Math.sin(f * 0.43) * still * 0.022;
          mo[M.hLy] = mo[M.hLy]! + Math.sin(f * 0.37 + 2) * still * 0.022;
        }
      }

      // A dribble move plays the recorded one over the top.
      if (has && e.mv > 0 && this.wasMv === 0) {
        const kind = MOVES[e.mk] ?? "cross";
        if (kind === "cross") this.over = { id: "cross", t: 0, T: 0.62, mirror: this.side < 0 };
        else if (kind === "burst") this.over = { id: "cross2", t: 0, T: 0.6, mirror: this.side > 0 };
      }
      this.wasMv = e.mv;
      if (this.over && !has) this.over = null;
      if (this.over) {
        const o = this.over;
        o.t += dt;
        const uu = o.t / o.T;
        if (uu >= 1) this.over = null;
        else {
          const w = smooth(uu / 0.16) * (1 - smooth((uu - 0.68) / 0.32)) * 0.9;
          for (let i = 0; i < MO_N; i++) mo[i] = mo[i]! * (1 - w);
          addClip(mo, o.id, uu, w, o.mirror, false);
        }
      }
      const acting = !this.ath && !!bit && (bit.k === "slam" || bit.k === "sad" || bit.k === "what");
      mw = legsFree && !s && !air && e.stun <= 0 && e.jump <= 0 && !acting ? 1 : 0;
      // Which arms are his own to swing, and which the game is using.
      const busy = (!!bit && !(this.ath && bit.k in EMOTES)) || !!s || follow || cx.incoming >= 0 || e.hands > 0 || (has && !dribbling);
      // (A real dribbler's arms and hands are the recording's; the ball follows them.)
      const own2 = dr && this.real;
      freeR = mw > 0 && !busy && (own2 || !(dr && sd >= 0));
      freeL = mw > 0 && !busy && (own2 || !(dr && sd < 0));
      if (!guard && !has && !moving && cx.ballState === "shot") freeR = freeL = false;
    }
    this.mw = snap ? mw : lerp(this.mw, mw, K(s ? 20 : 11));
    this.armR = snap ? +freeR : lerp(this.armR, +freeR, K(12));
    this.armL = snap ? +freeL : lerp(this.armL, +freeL, K(12));

    // ── ease the body there, and stand it up ──────────────────────────────
    const ch = this.ch;
    const quick = (shotK >= 0 && shotK < 3) || ownHands;
    const kb = K(quick ? 34 : 13);
    const kf = K(24);
    ch[0] = lerp(ch[0]!, drop, K(quick ? 40 : s ? 26 : 13));
    ch[1] = lerp(ch[1]!, hipPitch, kb);
    ch[2] = lerp(ch[2]!, hipRoll, kb);
    ch[3] = lerp(ch[3]!, hipYaw, kf);
    ch[4] = lerp(ch[4]!, spinePitch, kb);
    ch[5] = lerp(ch[5]!, spineRoll, kb);
    ch[6] = lerp(ch[6]!, spineYaw, kf);
    ch[9] = lerp(ch[9]!, wristR, kf);
    ch[10] = lerp(ch[10]!, wristL, kf);
    ch[11] = lerp(ch[11]!, stance, K(10));
    ch[12] = lerp(ch[12]!, hipZ, kb);
    stance = ch[11]!;
    if (legsFree) {
      pR = step(fR, this.phase, 1);
      pL = step(fL, this.phase + Math.PI, -1);
    }
    const bn = this.bones;
    const hips = bn[B.hips]!;
    const chest = bn[B.chest]!;
    const W = this.mw;
    // Leaning into a cut and coming down from a jump are the game's; the rest is the recording's.
    const lean = clamp(-this.acr * 0.004, -0.16, 0.16);
    const b0 = lerp(L.hipY - ch[0]! + bob, mo[M.hy]! * H - this.land * 0.06 * H, W);
    const b1 = lerp(ch[1]!, mo[M.hp]! + clamp(this.acf * 0.003, -0.1, 0.12), W);
    const b2 = lerp(ch[2]!, mo[M.hr]! + lean, W);
    const b3 = lerp(ch[3]!, mo[M.hw]!, W);
    const b4 = lerp(ch[4]!, mo[M.cp]! + this.land * 0.1, W);
    const b5 = lerp(ch[5]!, mo[M.cr]! + lean * 0.5, W);
    const b6 = lerp(ch[6]!, mo[M.cw]!, W);
    hips.position.set(0, b0, ch[12]! * (1 - W));
    hips.rotation.set(b1, b3, b2, "YXZ");
    chest.rotation.set(b4, b6, b5, "YXZ");
    this.root.updateMatrixWorld(true);

    // (The man he has just put on the floor.)
    const down = this.admire && this.admire.t > 0.05 && has && !e.shot ? this.admire : null;
    if (down) [lookAt, lookK] = [this.admireAt.copy(down.at).setY(H * 0.25), 1];
    // Head: eyes on the ball (or the rim, or the man he threw it to).
    let hy = 0;
    let hp = 0;
    if (lookAt) {
      const t = this.toLocal(lookAt, _a);
      t.y -= H * 0.93;
      // (Running with an eye on it, he looks right back over his shoulder.)
      const far = this.why.why && !has ? 1.4 : 1.1;
      hy = clamp(Math.atan2(t.x, Math.max(0.4, t.z)), -far, far) * (far > 1.1 ? 1 : lookK);
      hp = clamp(-Math.atan2(t.y, Math.hypot(t.x, t.z)), -0.7, 0.5) * lookK;
    }
    ch[7] = lerp(ch[7]!, hy - b6 - b3, K(9));
    ch[8] = lerp(ch[8]!, hp - b4 - b1, K(9));
    bn[B.head]!.rotation.set(ch[8]!, ch[7]!, 0, "YXZ");

    // ── the ball in his hands ─────────────────────────────────────────────
    if (has) {
      if (!this.hadBall || snap) {
        this.ath?.takeBall(cx.habit?.hand ? -cx.habit.hand : this.toLocal(cx.ball, _a).x > 0 ? -1 : 1);
        this.toLocal(cx.ball, this.bl);
        this.dribK = 0;
      }
      this.dribK = lerp(this.dribK, dribbling ? 1 : 0, K(11));
      if (dribbling) {
        // Bounce: off the floor sharp, soft at the hand. Lower and quicker while he changes hands.
        const was = this.drib % 1;
        this.drib += dt * (1.9 + run * 1.3 + crossing * 2.2 + (e.mv > 0 ? 1.2 : 0));
        const beat = this.drib % 1;
        // The ball meets the floor half way through the beat: the screen plays the bounce.
        if (was < 0.5 && beat >= 0.5 && !this.ath) this.bounces++;
        const top = H * (0.44 - crossing * 0.14 - (e.mv > 0 ? 0.06 : 0));
        const y = CT.ballR + (top - CT.ballR) * Math.abs(Math.cos(Math.PI * beat)) ** 1.25;
        _bt.set(sd * 0.2 * H, y, 0.09 * H + clamp(vf, -4, 14) * 0.05 + crossing * 0.07 * H);
        this.bl.x = lerp(this.bl.x, _bt.x, K(20));
        this.bl.z = lerp(this.bl.z, _bt.z, K(20));
        this.bl.y = lerp(lerp(this.bl.y, _bt.y, K(26)), y, this.dribK);
        // The hand rides the ball through the top of the bounce and waits for it there.
        const ride = Math.max(this.bl.y, top * 0.74);
        const hand = sd >= 0 ? hR : hL;
        const off = sd >= 0 ? hL : hR;
        const hs = sd >= 0 ? 1 : -1;
        hand.set(this.bl.x + hs * 0.05, ride + CT.ballR * 0.9, this.bl.z - 0.22);
        (sd >= 0 ? poleR : poleL).set(hs * 0.4, -0.3, -0.9);
        if (sd >= 0) {
          glueR = this.dribK;
          wristR = this.real ? 0 : 0.9 - (this.bl.y / top) * 0.9;
          palmR = 1;
          bendR = 0.55 - (this.bl.y / top) * 0.75;
        } else {
          glueL = this.dribK;
          wristL = this.real ? 0 : 0.9 - (this.bl.y / top) * 0.9;
          palmL = 1;
          bendL = 0.55 - (this.bl.y / top) * 0.75;
        }
        // The other arm keeps his man off.
        // The other arm keeps his man off: forearm across in front of him, elbow down.
        off.set(-hs * (L.shX * 0.75), (L.shY - ch[0]!) - 0.2 * H, (0.2 + 0.03 * run) * H);
        (sd >= 0 ? poleL : poleR).set(-hs * 0.55, -0.85, -0.25);
        if (sd >= 0) wristL = -0.4;
        else wristR = -0.4;
      } else if (ballT) {
        // Never further than he can reach.
        const sh = _c.set(L.shX * 0.4 * mx1, L.shY - ch[0]!, 0);
        _d.copy(ballT).sub(sh);
        const far = (L.upper + L.fore) * 0.97 + (shotK >= 0 || ownHands ? 0.1 * H : 0) + (s && s.kind !== "jumper" ? CT.ballR : 0);
        if (_d.length() > far) ballT = _bt.copy(sh).addScaledVector(_d.normalize(), far);
        this.bl.lerp(ballT, K(ballRate));
      }
      if (!dribbling && shotK >= 0) {
        // The table places both hands on it; they move with the ball as it really is.
        const q = shotAt(shotK);
        const g = smooth(shotK / 0.4);
        (mir ? hL : hR).lerp(_b.set(this.bl.x + q[4]! * H * mx1, this.bl.y + q[5]! * H, this.bl.z + q[6]! * H), 1);
        (mir ? hR : hL).lerp(_b.set(this.bl.x + q[11]! * H * mx1, this.bl.y + q[12]! * H, this.bl.z + q[13]! * H), 1);
        glueR = glueL = g;
      } else if (!dribbling && ownHands && s) {
        // Under it on the way up; on a dunk the hand gets on top of it as it goes through.
        const g1 = clamp(s.t / s.ideal, 0, 1);
        const sh = mir ? hL : hR;
        const of = mir ? hR : hL;
        const two = s.kind === "dunk" && (s.st ? s.st === "two" : (this.hsh >>> 4) % 2 === 0);
        const top = s.kind === "dunk" ? smooth((g1 - 0.66) / 0.3) : 0;
        const ox = two ? 0.058 * H : 0;
        sh.set(this.bl.x + ox * mx1, this.bl.y + lerp(two ? -0.045 : -0.088, 0.035, top) * H, this.bl.z + lerp(two ? -0.05 : 0.004, -0.085, top) * H);
        const go = mir ? glueR : glueL;
        if (go > 0) of.lerp(_b.set(this.bl.x - (two ? 0.058 : 0.075) * H * mx1, this.bl.y + (two ? lerp(-0.045, 0.035, top) : -0.01) * H, this.bl.z - (two ? lerp(0.05, 0.085, top) : 0.03) * H), go);
      } else if (!dribbling) {
        // Shooting hand under and behind it, the guide hand on its side.
        const under = mir ? hL : hR;
        const guide = mir ? hR : hL;
        const gu = mir ? glueL : glueR;
        const gg = mir ? glueR : glueL;
        if (gu > 0) under.lerp(_b.set(this.bl.x + 0.1 * mx1, this.bl.y - CT.ballR * 0.75, this.bl.z - CT.ballR * 0.85), gu);
        if (gg > 0) guide.lerp(_b.set(this.bl.x - (CT.ballR + 0.12) * mx1, this.bl.y - 0.05, this.bl.z - 0.1), gg);
      }
      this.toScene(this.bl, this.ballPos);
    }
    this.hadBall = has;

    // Hands ease to where they are going; a hand on the ball stays on it.
    this.glueR = lerp(this.glueR, glueR, K(18));
    this.glueL = lerp(this.glueL, glueL, K(18));
    this.handR.lerp(hR, Math.max(K(rateR), this.glueR));
    this.handL.lerp(hL, Math.max(K(rateL), this.glueL));
    this.footR.lerp(fR, K(legsFree ? 34 : 20));
    this.footL.lerp(fL, K(legsFree ? 34 : 20));
    this.pitchR = lerp(this.pitchR, pR, K(22));
    this.pitchL = lerp(this.pitchL, pL, K(22));

    // The recorded arms and feet are placed, not eased: easing is what turns a stride into a shuffle.
    _mR.copy(this.handR);
    _mL.copy(this.handL);
    _nR.copy(this.footR);
    _nL.copy(this.footL);
    let tR = this.pitchR;
    let tL = this.pitchL;
    if (W > 0.001) {
      if (this.armR > 0.001) {
        _mR.lerp(_b.set(mo[M.hRx]! * H, mo[M.hRy]! * H, mo[M.hRz]! * H), this.armR);
        poleR.normalize().lerp(_b.set(mo[M.eRx]!, mo[M.eRy]!, mo[M.eRz]!).normalize(), this.armR);
      }
      if (this.armL > 0.001) {
        _mL.lerp(_b.set(mo[M.hLx]! * H, mo[M.hLy]! * H, mo[M.hLz]! * H), this.armL);
        poleL.normalize().lerp(_b.set(mo[M.eLx]!, mo[M.eLy]!, mo[M.eLz]!).normalize(), this.armL);
      }
      _nR.lerp(_b.set(mo[M.fRx]! * H, mo[M.fRy]! * H, mo[M.fRz]! * H), W);
      _nL.lerp(_b.set(mo[M.fLx]! * H, mo[M.fLy]! * H, mo[M.fLz]! * H), W);
      tR = lerp(tR, mo[M.pR]!, W);
      tL = lerp(tL, mo[M.pL]!, W);
      toeR = lerp(toeR, clamp(mo[M.tR]!, -0.7, 0.9), W);
      toeL = lerp(toeL, clamp(mo[M.tL]!, -0.9, 0.7), W);
    }

    // ── solve the arms and legs ───────────────────────────────────────────
    const hd = this.hd;
    const kh = K(quick ? 60 : 22);
    hd[0] = lerp(hd[0]!, palmR, kh);
    hd[1] = lerp(hd[1]!, palmL, kh);
    hd[2] = lerp(hd[2]!, bendR, kh);
    hd[3] = lerp(hd[3]!, bendL, kh);
    for (const [arm, fore, hand, tgt, pole, sx, wr, palm, bend] of [
      [bn[B.armR]!, bn[B.foreR]!, bn[B.handR]!, _mR, poleR, L.shX, ch[9]!, hd[0]!, hd[2]!],
      [bn[B.armL]!, bn[B.foreL]!, bn[B.handL]!, _mL, poleL, -L.shX, ch[10]!, hd[1]!, hd[3]!],
    ] as const) {
      chest.worldToLocal(this.toScene(tgt, _c));
      _c.x -= sx;
      _c.y -= L.shY - L.chestY;
      // The pole is a direction: turn it into the chest's space.
      _e.set(-b4 - b1, -b6 - b3, 0, "XYZ");
      _d.copy(pole).applyEuler(_e);
      reach(arm, fore, _c, _d, L.upper, L.fore, 1);
      if (this.real) {
        // The forearm turns the palm over, half of it above the wrist so the skin doesn't wring; then the wrist bends.
        const m = sx > 0 ? 1 : -1;
        fore.quaternion.multiply(_qp.setFromAxisAngle(UP, -m * palm * 0.75));
        hand.rotation.set(wr * (1 - palm), -m * palm * 0.82, m * bend, "YZX");
      } else hand.rotation.set(wr, 0, 0);
    }
    _q2.setFromAxisAngle(UP, this.yaw);
    for (const [leg, shin, foot, tgt, sx, pitch, toe, kn] of [
      [bn[B.legR]!, bn[B.shinR]!, bn[B.footR]!, _nR, L.hipX, tR, toeR, M.kRx],
      [bn[B.legL]!, bn[B.shinL]!, bn[B.footL]!, _nL, -L.hipX, tL, toeL, M.kLx],
    ] as const) {
      hips.worldToLocal(this.toScene(tgt, _c));
      _c.x -= sx;
      _c.y -= H * 0.525 - L.hipY;
      _d.set(sx > 0 ? 0.16 : -0.16, 0.1, 1);
      if (W > 0.001) {
        _b.set(mo[kn]!, mo[kn + 1]!, mo[kn + 2]!);
        // A nearly straight leg says nothing about which way its knee points.
        const k = W * smooth(_b.length() / 0.04);
        _d.normalize().lerp(_b.normalize().applyEuler(_e.set(-b1, -b3, 0, "XYZ")), k);
      }
      reach(leg, shin, _c, _d, L.thigh, L.shin, -1);
      // The foot stays level with the floor (toe down by `pitch`), whatever the shin is doing.
      leg.updateWorldMatrix(true, true);
      shin.getWorldQuaternion(_q).invert();
      foot.quaternion.copy(_q).multiply(_q2).multiply(_qp.setFromAxisAngle(XA, pitch)).multiply(_qp.setFromAxisAngle(UP, toe));
    }
    this.root.updateMatrixWorld(true);
    if (this.ath) this.embody(this.ath, e, cx, dt, snap, vf, vr, guard && !has && !s, has && dribbling && !(arcadeMoves() && (this.holding(e, cx) || (this.bit?.k === "pick" && this.bit.t < 0.36 && e.mv <= 0))), s && s.rel < 0 ? s.t / s.ideal : s ? s.t / s.ideal : -1, clock, guard, cx.ballState === "held");

    // (The arcade ways of waiting and guarding have their own calls and jabs: a hand pulled out of one of them goes through him.)
    if (this.ath && !snap && !arcadeMoves()) this.small(this.ath, e, cx, dt, sp);

    // A soft dark patch under him (the real shadow comes from the light).
    if (this.laid) this.blob.position.copy(this.root.position).setY(0.025);
    else this.blob.position.set(wx + this.slipX, 0.025, wz + this.slipZ);
    const k = 1 / (1 + high * 0.5);
    this.blob.scale.set(H * 0.2 * k, H * 0.15 * k, 1);
  }

  /** Where he is in the shot, layup or dunk he is in (frames of it). */
  private shotF = 0;
  /** The dunk or layup he will do next (court3d.ts says, from the game's events), and the one he is in. */
  finish: Finish | null = null;
  /** What hangs on him comes along a moment later (athlete/sway.ts). Null: it is part of him, as ever. */
  sway: Sway | null = null;
  private now: Finish | null = null;
  /** How high he is, which is what the game says except while he hangs on the rim, and how far off his spot that has him. */
  up = 0;
  /** How far aside he is drawn, so wide men don't stand inside each other (room.ts; feet). */
  readonly aside = { x: 0, z: 0, vx: 0, vz: 0 };
  /** Turned to a teammate (duo.ts), whatever the game says. */
  facing: number | null = null;
  /** The park, once it is over: how he walks off (street.ts). */
  walks = "";
  /** The park: on fire, or about the best there is at it. A shot he blocks goes into the fence, and shows it. */
  wild = false;
  /** The park's check: whether the ball is in his hands, though the game has it elsewhere. Null when he is in no check. */
  grips: boolean | null = null;
  /** The same: how much his near hand goes to the ball where it is, and how far up (or down) both of his are moved to meet the other man's (feet). */
  picks = 0;
  lift = 0;
  /** Nothing has him: he can be asked into something. */
  /** What he is making of something, if he is. */
  get glad(): string {
    const on: string = this.ath?.playing ?? "";
    return /^er?_/.test(on) ? on : "";
  }
  get idle() {
    return !!this.ath && !this.ath.playing && !this.bit && !this.rimHold && this.up < 0.05;
  }
  /** Up there in one of the park's own (finishes.ts EARNED), until it is through. */
  get burns() {
    return this.up > 0.5 && !this.rimHold && !!this.now && EARNED.some((x) => x.id === this.now!.id);
  }
  /** Both feet on the floor and his hands off the rim: he can be walked somewhere, whatever his arms are doing. */
  get down() {
    return !this.rimHold && this.up < 0.05;
  }
  get pace() {
    return this.going;
  }
  /** How high the game had him a step ago, and what is left of a height it took from him all at once (feet). */
  private zWas = 0;
  private airLeft = 0;
  private slipX = 0;
  private slipZ = 0;
  private rimHold: { t: number; T: number; x: number; z: number; yaw: number; low: number; v: number; from: number } | null = null;
  /** It went in: he keeps hold of the rim for a moment. Only how it looks; the game has him down already. */
  hangOn(over = false) {
    const f = this.now;
    if (this.quick && arcadeMoves() && this.ath) this.slam = true;
    if (!f?.hang || !this.ath || this.ath.playing !== f.id || this.rimHold) return;
    this.rimHold = { t: 0, T: this.quick && arcadeMoves() ? (over ? HANGS.over : HANGS.rule) : arcadeMoves() ? Math.max(0.75, f.hang * 1.8) : f.hang, x: this.root.position.x, z: this.root.position.z, yaw: this.yaw, low: CT.rimH - 1.13 * this.H, v: 0, from: 1 };
  }
  /** The park: a short hang, and a landing that hits. `slam` = he has dunked and isn't down yet. */
  quick = false;
  private slam = false;
  private slams = -1;
  /** Where he came down and how he was turned: he stays so while the landing has him. Only drawn, and never further than a stride from where the game has him. */
  private downAt: { x: number; z: number; yaw: number } | null = null;
  /** The last foot of the way down: the landing has all of him from here, so that his feet go apart in the air and not over the floor. */
  private lands(ath: Athlete, e: Ent, cx: RigCtx): boolean {
    const g = this.rimHold;
    if (this.up <= 0.02 && !this.downAt && ath.playing?.startsWith("ef_slam")) this.downAt = { x: this.root.position.x, z: this.root.position.z, yaw: this.yaw };
    if (!this.slam || (g && g.t < g.T) || this.up > 1.1) return false;
    this.slam = false;
    if (this.slams < 0) this.slams = [...e.pl.id].reduce((n, c) => n + c.charCodeAt(0), 0);
    const id = slamOf(this.slams);
    // (A dunk with his back to it has him turned the other way than the game does: the landing would spin him round on his feet. He comes down as he was.)
    const hips = _bp1.set(0, 0, 1).applyQuaternion(ath.bones[BI.hips]!.getWorldQuaternion(new THREE.Quaternion())), off = Math.atan2(hips.x, hips.z) - this.yaw;
    if (this.fell || cx.has || !here(id, "nba") || Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) > 0.9) return false;
    this.slams++;
    this.now = null;
    this.bit = null;
    // (The shot is over for him, whatever the game still counts of it.)
    this.lost = !!e.shot;
    ath.play(id as Move, (infoOf(id as Move).n - 1) / 30, { in: 0.09, out: 0.2, mirror: !this.righty });
    ath.grounded = this.up > 0;
    return true;
  }
  private hanging(e: Ent, wx: number, wz: number, dt: number, snap: boolean) {
    const g = this.rimHold;
    if (snap || !g) {
      // (Arcade: straight from one jump into the next the game has him on the floor from one step to the next. He is seen to come down to it.)
      const fell = this.zWas - e.z;
      this.zWas = e.z;
      if (snap || !arcadeMoves()) this.airLeft = 0;
      else {
        if (fell > 0.6) this.airLeft += fell;
        // (And the other way: a lob becomes his in the middle of a jump, so the game has him a foot and a half higher from one step to the next, and
        // the ball, still where it was, would be left behind under his hands. He is seen to get up there.)
        else if (fell < -0.6 && e.shot) this.airLeft += fell + 0.25;
        // (Up it is slower: he was brought to the height of the lob before it was his, and goes on from there.)
        this.airLeft *= Math.exp(-dt * (this.airLeft < 0 ? 8 : 14));
        if (Math.abs(this.airLeft) < 0.02) this.airLeft = 0;
      }
      this.up = Math.max(0, e.z + this.airLeft);
      this.rimHold = null;
      const d = this.downAt;
      if (d && !snap && this.ath?.playing?.startsWith("ef_slam") && Math.hypot(d.x - wx, d.z - wz) < 5) {
        this.slipX = d.x - wx;
        this.slipZ = d.z - wz;
        return;
      }
      this.downAt = null;
      const k = snap ? 0 : Math.exp(-dt * 5);
      this.slipX *= k;
      this.slipZ *= k;
      return;
    }
    g.t += dt;
    const [dx, dz] = [g.x - wx, g.z - wz];
    if (g.t < g.T && Math.hypot(dx, dz) < 4) {
      this.up += (g.low - this.up) * (1 - Math.exp(-dt * 10));
      this.slipX = dx;
      this.slipZ = dz;
      g.from = this.up;
      return;
    }
    g.T = Math.min(g.T, g.t);
    g.v -= 32 * dt;
    this.up += g.v * dt;
    this.slipX *= Math.exp(-dt * 5);
    this.slipZ *= Math.exp(-dt * 5);
    if (this.up <= e.z) {
      this.up = this.zWas = e.z;
      this.airLeft = 0;
      this.rimHold = null;
    }
  }
  /** The park sends a man so high that the rim is down by his knees at the top of it. So he comes down with the ball: in the last of the way
   *  there his hand is brought to the rim, and he falls on from where that was. Only drawn. */
  private hammer: { up: number; v: number } | null = null;
  private hammers(e: Ent, dt: number, snap: boolean) {
    const s = e.shot;
    if (this.rimHold || snap) return void (this.hammer = null);
    if (s?.kind === "dunk" && s.t <= s.ideal && this.now?.id.startsWith("d_")) {
      const u = (s.t - s.lift) / Math.max(1, s.ideal - s.lift);
      const to = CT.rimH + 0.35 - 1.12 * this.H;
      const from = this.up;
      if (u > 0.6 && from > to) this.up = lerp(from, to, smooth((u - 0.6) / 0.4));
      this.hammer = { up: this.up, v: 0 };
      return;
    }
    const h = this.hammer;
    if (!h) return;
    h.v += 32 * dt;
    h.up = Math.max(0, h.up - h.v * dt);
    if (h.up >= this.up) this.hammer = null;
    else this.up = h.up;
    if (this.up <= 0) this.hammer = null;
  }
  /** The moves made whole (scripts/athlete/anim/hoops.py, rim.py): body, hands and ball together, steered by the game's own
   *  clock. Returns true while one of them has him. */
  private whole(ath: Athlete, e: Ent, cx: RigCtx, dt: number): boolean {
    const s = e.shot;
    const on = ath.playing;
    // The scene before a game has him (pregame/basketball-show.ts).
    // (Told which catch to make: he makes it by the ball's own clock, like any other.)
    if (this.part?.id === "catch") this.part = null;
    if (this.part) {
      // (The ball is on its way to him: he is his own again.)
      // (And so is a man who stood waiting, once he runs.)
      if (on === this.part.id && (cx.has || cx.incoming > 0.3 || (this.part.waits && Math.hypot(e.vx, e.vy) > 3))) ath.quit(0.2);
      else if (on === this.part.id) {
        this.part.t += dt;
        if (this.part.loop) ath.seek((this.part.from + this.part.t / this.part.loop) % 1);
        ath.grounded = this.up > 0;
        return true;
      }
      this.part = null;
    }
    const g = this.rimHold;
    if (this.lands(ath, e, cx)) return true;
    const f0 = this.now;
    const rim = (f0?.both ? "h_rim" : "h_rim1") as Move;
    if (g && f0 && arcadeMoves() && (on === f0.id || on === rim)) {
      // Swinging on it with his whole weight, then down.
      const [, , m2, m3] = marksOf(f0.id);
      if (g.t < g.T) {
        if (on !== rim) ath.play(rim, 1, { hold: true, in: 0.1, mirror: f0.mirror });
        ath.seek((0.02 + g.t / 0.95) % 1);
      } else {
        if (on !== f0.id) {
          ath.play(f0.id, 1, { hold: true, in: 0.12, mirror: f0.mirror });
          this.shotF = m2 + 5;
        }
        this.shotF = Math.max(this.shotF, lerp(m2 + 5, m3, 1 - clamp(this.up / Math.max(0.1, g.from), 0, 1)));
        ath.seek(this.shotF / (infoOf(f0.id).n - 1));
      }
      ath.grounded = true;
      return true;
    }
    if (g && f0 && on === f0.id) {
      // Swinging under it, then down.
      const [, , m2, m3] = marksOf(f0.id);
      const f = g.t < g.T ? m2 + 5 - 2.5 * Math.cos(Math.min(g.t * 6, Math.PI * 1.5)) : lerp(m2 + 5, m3, 1 - clamp(this.up / Math.max(0.1, g.from), 0, 1));
      this.shotF += clamp(f - this.shotF, -dt * 40, dt * 60);
      ath.seek(this.shotF / (infoOf(f0.id).n - 1));
      ath.grounded = true;
      return true;
    }
    // Arcade rules: his shot has been taken from him. It is over for him until he comes down, and then he may go where he likes.
    const gone = this.bit?.k === "blocked" && arcadeMoves() ? this.bit : null;
    if (gone && !gone.went && !cx.has) {
      gone.went = this.lost = true;
      this.now = null;
      const id = ready<Move>(lostTo(gone.st ?? ""), "nba");
      ath.play(id, (infoOf(id).n - 1) / 30, { in: 0.07, out: 0.2, mirror: !this.righty });
    }
    // (Up again for his own miss: that is what he is doing now.)
    const again = !s && e.jump > 0;
    if (on?.startsWith("v_") && again) ath.quit(0.08);
    else if (on?.startsWith("v_")) {
      ath.grounded = true;
      if (cx.has || (this.up <= 0 && this.going > 3)) ath.quit(0.16);
      return true;
    }
    if (!s) this.lost = false;
    // (Run into, or having run into somebody: that is the end of the dunk he was in.)
    if (this.fell && !s && arcadeMoves()) {
      this.now = null;
      return this.doing(ath, e, cx, dt);
    }
    // (Arcade: up again before he had finished the last one, it is a new one. And his own miss back in his hands is a rebound, not the end of a dunk.)
    if (arcadeMoves()) {
      // (The game puts a copy of itself in its place, at the last whistle and time and again online: the same shot, going on from where it was, is no new one.)
      const same = !!s && !!this.shotOf && s !== this.shotOf && s.kind === this.shotKind && Math.abs(s.t - this.shotT) <= 12 && s.t > 2;
      if (same && this.wentUp === this.shotOf) this.wentUp = s;
      if (s && s !== this.shotOf && !same) this.now = null;
      this.shotOf = s ?? null;
      [this.shotT, this.shotKind] = s ? [s.t, s.kind] : [-1, ""];
    }
    if (s && !this.lost) {
      if (!this.now) {
        // (The two new hooks are a career's: the park keeps the one it has.)
        const f0 = this.finish ?? plainFinish(e.pl, s.kind, this.righty, s.st, s.foot);
        // (And away from the basket with his back to it, he turns into it in the air.)
        const f = cx.park && HOOKS.has(f0.id) ? { ...f0, id: "j_hook" as Move } : f0.id === "j_fade" && this.postActs.fresh ? { ...f0, id: "j_turn" as Move } : f0;
        // (One of the catalogue's, or what it is like until it has come.)
        this.now = arcadeMoves() ? { ...f, id: ready<Move>(f.id, "nba") } : f;
      }
      this.finish = null;
      const id = this.now.id;
      const [m0, m1, m2, m3] = marksOf(id);
      const lift = s.kind === "ft" ? s.ideal * 0.42 : s.lift;
      const rise = Math.max(1, s.ideal - lift);
      // (Steps are taken a little quicker than they were made, so all of them are seen.)
      const from = Math.max(m0, m1 - (s.foot ? lift * 0.78 : lift / 2));
      // (Let go and shown already, and something else had him since, a nod at the check: that shot is behind him. It went off a second time, on the spot.)
      if (arcadeMoves() && on !== id && s.rel >= 0 && this.wentUp === s) {
        this.lost = true;
        this.now = null;
        return this.doing(ath, e, cx, dt);
      }
      if (on !== id) {
        this.wentUp = s;
        ath.play(id, 1, { hold: true, in: 0.1, mirror: this.now.mirror });
        this.shotF = from;
      }
      // Through its marks at an even pace: no gear change as he leaves the floor or lets go.
      const [v1, v2, v3] = [(m1 - from) / lift, (m2 - m1) / rise, (m3 - m2) / rise];
      const f = s.rel >= 0 ? through(m2, m3, both(v2, v3), v3, rise, s.t - s.rel) : s.t < lift ? through(from, m1, v1, both(v1, v2), lift, s.t) : through(m1, m2, both(v1, v2), both(v2, v3), rise, s.t - lift);
      // (Let go early, he still gets there, quickly, instead of jumping to it.)
      this.shotF = clamp(f, this.shotF, this.shotF + dt * 30 * 3.5);
      ath.seek(this.shotF / (infoOf(id).n - 1));
      ath.grounded = true;
      return true;
    }
    if (on && f0 && on === f0.id && arcadeMoves() && cx.has && this.grab > 0) {
      this.now = null;
      ath.quit(0.1);
      return this.doing(ath, e, cx, dt);
    }
    if (on && f0 && on === f0.id) {
      ath.runOut(0.22);
      return true;
    }
    if (!s) this.now = null;
    return this.doing(ath, e, cx, dt);
  }

  /** The act he is in the middle of (acts.ts), how far through it, and where its hand is going. */
  private actT = 0;
  private wasUp = false;
  private wasStun = 0;
  private swat = false;
  private riseL = false;
  /** The shot he is in, as the game has it. */
  private shotOf: unknown = null;
  private shotT = -1;
  private shotKind = "";
  /** The shot whose move has been begun. */
  private wentUp: unknown = null;
  private diveL = false;
  private swatU = 0;
  /** Arcade rules: the jump the game has told him about, a shot that was taken from him, and a look he owes somebody for it. */
  private rise: Rise | null = null;
  private lost = false;
  private owes: { n: number; t: number } | null = null;
  /** He is off the floor at a shot. `hit`: steps until his hand is where the ball will be. `by`: he will be past before there is one. */
  rises(chase: boolean, hit: number, by = false, on: THREE.Vector3 | null = null, rim: THREE.Vector3 | null = null) {
    if (!arcadeMoves()) return;
    this.shortBy = 1;
    this.rise = { chase, hit, t: 0, res: by ? "by" : null, shown: false };
    const x = this.toLocal(this.seen, _bp1).x;
    this.riseL = Math.abs(x) > 0.25 ? x > 0 : !this.righty;
    // (From behind he goes up on the open side of the man, and reaches across with the arm next to him.)
    this.riseOn = chase ? on : null;
    this.riseBy = on ?? null;
    this.riseFar = false;
    if (this.riseOn) {
      const man = this.toLocal(this.riseOn, _bp1).x;
      // (Between where the ball is now and the glass on that side of the rim, where it is going.)
      const aim = rim ? (x + clamp(this.toLocal(rim, _bp1).x, man - 1.6, man + 1.6)) / 2 : x;
      this.riseL = Math.abs(aim - 1.15 - man) > Math.abs(aim + 1.15 - man);
      // (On one side of him already: that side, or he would go through him to get to the other.)
      if (Math.abs(man) > 0.5) this.riseL = man > 0;
    }
  }
  /** How far the drawing takes him past where the game has him, so that hand, ball and glass meet: up beside the man in front, on the side of
   *  his own other arm, and hanging there as long as he holds it on the glass. The same whatever will come of it, until it has: three quarters
   *  of the way, a hand short; the rest is two steps. */
  private readonly reached = new THREE.Vector3();
  private readonly reachTo = new THREE.Vector3();
  private riseOn: THREE.Vector3 | null = null;
  /** Where the man he goes up at is drawn (it moves with him). */
  private riseBy: THREE.Vector3 | null = null;
  /** The ball has been on the far side of that man. */
  private riseFar = false;
  /** How much of the last bit his hand keeps back: all of it until the ball is really his, so that a miss never has a hand on it. */
  private shortBy = 1;
  private reachK = 0;
  private reachOut(cx: RigCtx, dt: number): THREE.Vector3 {
    const r = this.rise;
    const got = !!r && (r.res === "swat" || r.res === "reject" || r.res === "pin");
    const over = r ? r.t - r.hit - (r.res === "pin" ? RISE.pin : 2) : 99;
    if (!(r?.chase || r?.knock) || over > 0) {
      this.reachK = 0;
      // (Down and back at once; over to where he was only after that, or he comes down through the man.)
      const [c, s] = [Math.cos(this.yaw), Math.sin(this.yaw)];
      const v = this.reached;
      const x = (v.x * c - v.z * s) * Math.exp(-dt * 3.5);
      const z = (v.x * s + v.z * c) * Math.exp(-dt * 12);
      v.set(x * c + z * s, v.y * Math.exp(-dt * 13), -x * s + z * c);
      if (this.reached.lengthSq() < 1e-4) this.reached.set(0, 0, 0);
      return this.reached;
    }
    if (r.t <= r.hit || r.res === "pin") {
      const [c, s] = [Math.cos(this.yaw), Math.sin(this.yaw)];
      const at = this.root.position;
      const [dx, dz] = [cx.ball.x - at.x, cx.ball.z - at.z];
      // (Across him and ahead of him: the ball a foot to the side of the arm he reaches with, and a little in front.)
      let x = clamp(dx * c - dz * s - (this.riseL ? 1.15 : -1.15), -1.9, 1.9);
      if (this.riseOn) {
        const man = (this.riseOn.x - at.x) * c - (this.riseOn.z - at.z) * s;
        x = this.riseL ? Math.min(x, man - 1.6) : Math.max(x, man + 1.6);
      }
      const z = clamp(dx * s + dz * c - 0.9, 0, 3);
      this.reachTo.set(x * c + z * s, clamp(cx.ball.y - at.y - this.H * 0.8 - 1.7, 0, 2.6), -x * s + z * c);
    }
    // (From where he is standing up there he can only lean so far.)
    if (r.knock) {
      const far = Math.hypot(this.reachTo.x, this.reachTo.z);
      if (far > 1.7) [this.reachTo.x, this.reachTo.z] = [(this.reachTo.x * 1.7) / far, (this.reachTo.z * 1.7) / far];
    }
    const k = r.knock || (got && r.t >= r.hit - 0.5) ? 1 : 0.72 * smooth(r.t / Math.max(4, r.hit));
    this.reachK = Math.max(this.reachK, Math.min(k, this.reachK + dt * 15));
    return this.reached.copy(this.reachTo).multiplyScalar(this.reachK);
  }
  /** Rules that only say so as the ball is knocked away: his hand has `left` steps to be there. */
  knocks(e: Ent, left: number) {
    if (!arcadeMoves() || e.jump <= 0) return;
    const t = Math.max(1, RISE.steps - e.jump);
    this.shortBy = 1;
    this.riseL = this.toLocal(this.seen, _bp1).x > 0;
    this.riseOn = this.riseBy = null;
    this.reachK = 0;
    this.rise = { chase: false, knock: true, hit: t + left, t, res: "swat", shown: false };
  }
  get knocking() {
    return !!this.rise?.knock;
  }
  get reaching() {
    return !!this.ath?.playing?.startsWith("s_");
  }
  /** His bones as drawn, and whether a dribble of his is in the left hand (post-pairs.ts). */
  get posed() {
    return this.ath ? { bones: this.ath.bones, H: this.H, left: this.side > 0 } : null;
  }
  /** For the ball: where one of his palms has it (its middle), and where his head is. */
  palmAt(h: 0 | 1, out: THREE.Vector3): THREE.Vector3 {
    return this.ath ? this.ath.palm(h, out, _bs).addScaledVector(_bs, CT.ballR) : out.copy(this.root.position).setY(4);
  }
  /** The middle of his hips, as he is drawn. */
  hipsAt(out: THREE.Vector3): THREE.Vector3 {
    return this.ath ? this.ath.bones[BI.hips]!.getWorldPosition(out) : out.copy(this.root.position).setY(this.root.position.y + this.H * 0.5);
  }
  chestAt(out: THREE.Vector3): THREE.Vector3 {
    return this.ath ? this.ath.bones[BI.chest]!.getWorldPosition(out) : this.hipsAt(out);
  }
  headAt(out: THREE.Vector3): THREE.Vector3 {
    return this.ath ? this.ath.bones[BI.head]!.getWorldPosition(out) : out.copy(this.root.position).setY(this.root.position.y + this.H * 0.87);
  }
  /** The park: what is going on as he throws it. */
  moment: Moment | null = null;
  /** The same for the one it is thrown to, and whether it comes to him off the floor. */
  takes: Moment | null = null;
  offBounce = false;
  /** Nobody in the line of the pass he is about to throw. */
  mayBounce = true;
  /** The pass he is throwing goes to the floor first. */
  get offFloor(): boolean {
    return /^p_bounce1?$/.test((this.ath?.playing as string) ?? "");
  }
  kneeAt(h: 0 | 1, out: THREE.Vector3): THREE.Vector3 {
    return this.ath ? this.ath.bones[h ? BI.shinn : BI.shinp]!.getWorldPosition(out) : out.copy(this.root.position).setY(this.root.position.y + this.H * 0.28);
  }
  /** A hand has the ball: it isn't on its way down to the floor or up from it. */
  get carries(): boolean {
    const g = this.ath?.holding();
    return !!g && Math.max(g[0], g[1]) > 0.3;
  }
  /** Does the hand he has out really get to the ball? */
  private touched = false;
  private touches(on: string) {
    if (on[0] === "s") return this.touched;
    const r = this.rise?.res;
    return this.swat || r === "swat" || r === "reject" || r === "pin" || (!this.rise && on[0] === "k");
  }
  /** On the floor, by the game's word: how long, how far into it, which way. */
  private lying: { id: string | null; T: number; t: number; left: boolean } | null = null;
  falls(T: number, x: number, z: number) {
    if (!arcadeMoves()) return;
    this.rise = null;
    this.lying = { id: null, T, t: 0, left: x * this.cos - z * this.sin > 0 };
  }
  /** How badly the last move had him, and when. */
  private beaten = { by: 0, n: -999 };
  beat(by: number, n: number) {
    this.beaten = { by, n };
  }
  /** A dunk: his head stays this side of the ring, however far in the game has let him come. His arm does the rest. */
  private readonly off = new THREE.Vector3();
  /** Higher than the game has him, for a block. */
  private lifted = false;
  private carried = 0;
  /** The park: what he does, with all of him (big.ts); and one on one what he always does (habits.ts), only while he stands or slides. */
  private readonly leaned = { back: 0, side: 0, hop: 0, on: false };
  /** The park, beaten: he stands there on the foot that carries him while the game has him on his way already, and then he runs after. */
  private rooted: { x: number; z: number; yaw: number; t: number; vx: number; vz: number; /** Laid out by a dunk: how long he stays there, how long he takes to be back, and how he slides. */ hold?: number; back?: number; sx?: number; sz?: number; /** Not left behind after all: when he was let go. */ free?: number } | null = null;
  private stuck(dt: number, snap: boolean, runs?: RigCtx["runs"]) {
    const r = this.rooted!, p = this.root.position;
    r.t += dt;
    // (The game has him in front of that man again, a stride from here: he goes there now, or he would stand in the way he is running.)
    if (r.free === undefined && r.hold === undefined && runs && stillAhead(p, r, runs)) r.free = r.t;
    const k = (1 - smooth((r.t - (r.hold ?? 0.4)) / (r.back ?? 0.5))) * (r.free === undefined ? 1 : 1 - smooth((r.t - r.free) / 0.2));
    if (r.sx !== undefined && r.sz !== undefined) (r.x += r.sx * dt), (r.z += r.sz * dt), (r.sx *= Math.exp(-3.7 * dt)), (r.sz *= Math.exp(-3.7 * dt));
    // (Off after him: his legs are his own again first, and then he goes.)
    if ((r.t > 0.32 || r.free !== undefined) && /^x_(lost|wrong|drop)$/.test(this.ath?.playing ?? "")) this.ath!.quit(0.12);
    if (snap || k <= 0) return void (this.rooted = null);
    let [x, z] = [(r.x - p.x) * k, (r.z - p.z) * k];
    const far = Math.hypot(x, z);
    if (far > 2.6 && r.hold === undefined) [x, z] = [(x / far) * 2.6, (z / far) * 2.6];
    // (As fast as he is drawn, not as fast as the game has him: his steps go by that.)
    const [wx, wz] = [this.stuckAt.x, this.stuckAt.y];
    if (dt > 0) (r.vx = (x - wx) / dt), (r.vz = (z - wz) / dt);
    this.stuckAt.set(x, z);
    p.x += x;
    p.z += z;
  }
  private readonly stuckAt = new THREE.Vector2();
  private readonly gives = new GivesWay();
  private readonly gameAt = { x: 0, z: 0 };
  /** What his hand is still short of a ball that is really his, as he gets to it: all of him goes that far. */
  private readonly short = new THREE.Vector3();
  private handTo(cx: RigCtx, dt: number) {
    const r = this.rise, on = !!r && !cx.has && (r.res === "swat" || r.res === "reject") && r.t > r.hit - 3 && r.t < r.hit + 3 && !!cx.shown;
    if (!on) return void (this.short.lengthSq() && this.short.multiplyScalar(Math.exp(-dt * 9)).lengthSq() < 1e-4 && this.short.set(0, 0, 0));
    const [a, b] = [this.palmAt(0, _bp1).distanceTo(cx.shown!), this.palmAt(1, _bp1).distanceTo(cx.shown!)];
    const off = this.palmAt(a < b ? 0 : 1, _bp1).sub(cx.shown!).negate();
    if (off.length() > 0.45) this.short.addScaledVector(off, 1 - Math.exp(-dt * 26)).clampLength(0, 1.5);
  }
  /** How far his hips were from his spot in the last picture (his move carries them). */
  readonly hipOff = new THREE.Vector2();
  private get reeling() {
    return !this.rooted && !this.rise && !!this.ath?.playing?.startsWith("x_");
  }
  keepsHips(under = false) {
    if (under) this.chestAt(this.chestOff).sub(this.root.position);
    if (!this.rooted && !this.rise && !this.reeling) return void this.hipOff.set(0, 0);
    // (Off balance he leans: it is his chest that gets there first.)
    const h = this.reeling ? this.chestAt(_bp1) : this.hipsAt(_bp1);
    this.hipOff.set(h.x - this.root.position.x, h.z - this.root.position.z).clampLength(0, 1.5);
  }
  /** Nobody is drawn inside the man with the ball: beaten he steps out of his way, up in the air he stays on his own side of him (gives-way.ts). */
  private givesWay(e: Ent, cx: RigCtx, dt: number, snap: boolean) {
    const g = this.gives, p = this.root.position, r = this.rise;
    this.handTo(cx, dt);
    p.add(this.short);
    const me = { x: p.x + this.hipOff.x, z: p.z + this.hipOff.y };
    if (r && this.riseBy && !r.knock && e.jump > 0 && !cx.has) {
      if (r.t < 1) g.from(me.x - this.riseBy.x, me.z - this.riseBy.z, r.chase);
      const got = r.res === "swat" || r.res === "reject" || r.res === "pin";
      g.up(me, this.riseBy, smooth(r.t / 4), got ? lerp(GIVES.air, GIVES.block, smooth((r.t - r.hit + 6) / 6)) : GIVES.air, dt);
    } else if (this.rooted?.free !== undefined) g.off(dt, snap);
    else g.run(me, !cx.has && !e.down && this.rooted && this.rooted.hold === undefined ? (cx.runs ?? null) : null, this.gameAt, dt, snap);
    p.x += g.x;
    p.z += g.z;
    const reel = g.reels({ x: me.x + g.x, z: me.z + g.z }, this.reeling && cx.runs && !cx.has && !e.down ? cx.runs.chest : null, dt, snap);
    p.x += reel.x;
    p.z += reel.z;
    // (His hand is on the ball: he stays with it.)
    const busy = e.down || (r && r.t < r.hit + 6 && (r.res === "swat" || r.res === "reject" || r.res === "pin"));
    const low = g.under({ x: p.x + this.chestOff.x, z: p.z + this.chestOff.z }, cx.under && !busy ? cx.under : null, cx.under ? p.y + this.chestOff.y - cx.under.y : 0, dt, snap);
    p.x += low.x;
    p.z += low.z;
    this.root.rotation.y += g.yaw;
  }
  /** Where his chest was from his spot in the last picture. */
  private readonly chestOff = new THREE.Vector3(0, 4.5, 0);
  private leanOut(e: Ent, cx: RigCtx, dt: number, snap: boolean) {
    const [l, b] = [this.leaned, cx.habit];
    const on = this.ath?.playing ?? "", up = e.shot || e.down || e.jump > 0 || this.rimHold || cx.dead;
    const t = cx.tell, [wx, wz] = cx.park && !up ? bigLean({ on, u: this.ath?.through ?? 0, tell: t ? { k: t.k, x: t.x, z: t.z, u: t.t / Math.max(1, t.T) } : null, ball: cx.guard && cx.ballState === "held" ? [cx.ball.x - this.root.position.x, cx.ball.z - this.root.position.z] : null }) : [0, 0];
    const big = wx !== 0 || wz !== 0;
    if (!l.on && !big && !(b && (b.back || b.side || b.toBall || b.hop))) return;
    if (!l.on) (l.on = true), (this.root.rotation.order = "YXZ");
    const free = !!b && !cx.dead && !e.shot && !e.down && e.jump <= 0 && e.mv <= 0 && e.act === "idle" && (cx.has || cx.onBall) && !this.rimHold;
    const k = free && !big ? 1 - smooth((Math.hypot(e.vx, e.vy) - 4) / 5) : 0;
    // (As he has it: forward, and to his left.)
    const [fore, left] = [wx * Math.sin(this.yaw) + wz * Math.cos(this.yaw), wx * Math.cos(this.yaw) - wz * Math.sin(this.yaw)];
    const out = b?.toBall && cx.onBall ? b.toBall * clamp(this.toLocal(cx.ball, _bp1).x / 0.8, -1, 1) : 0;
    const ease = snap ? 1 : 1 - Math.exp(-dt * (big ? BIG.in : cx.park && !up && !b ? BIG.out : free ? 7 : 16));
    l.back += (k * (b?.back ?? 0) - fore - l.back) * ease;
    l.side += (k * ((b?.side ?? 0) + out) + left - l.side) * ease;
    l.hop += (k * (b?.hop ?? 0) - l.hop) * ease;
    // (Upright until all of him is worked out: then he leans, and his feet stay. over.ts)
    this.root.rotation.x = this.root.rotation.z = 0;
    this.root.position.y += l.hop * Math.abs(Math.sin((cx.n ?? 0) * 0.13));
  }
  private standOff(e: Ent, cx: RigCtx, dt: number, snap: boolean): THREE.Vector3 {
    // (Holding on to it, he hangs where he was: that has it in already.)
    if (snap || this.rimHold) return this.off.set(0, 0, 0);
    let [x, z] = [0, 0];
    if (this.now?.id.startsWith("d_") && this.up > 0.4 && (!e.shot || e.shot.t > e.shot.ideal * 0.45)) {
      const h = this.headAt(_bp1).sub(this.off);
      const [dx, dz] = [h.x - cx.rim.x, h.z - cx.rim.z];
      const d = Math.hypot(dx, dz);
      const need = 1.55 - d;
      if (need > 0 && h.y > cx.rim.y - 1.8) {
        // (Back the way he came. Right over the middle of it: back from the way he faces.)
        const k = smooth(d / 0.6);
        const [bx, bz] = [lerp(-this.sin, dx / (d || 1), k), lerp(-this.cos, dz / (d || 1), k)];
        const l = Math.hypot(bx, bz) || 1;
        [x, z] = [(bx / l) * (need + (1 - k) * d), (bz / l) * (need + (1 - k) * d)];
      }
    }
    // (A finger on another man's ball: he leans in as far as it takes, and is back on his feet a moment later.)
    const tip = this.bit?.k === "reach" && this.bit.st === "tip" && this.bit.at && this.bit.t < 0.17 && this.ath?.playing?.startsWith("s_") ? (cx.shown ?? this.bit.at) : null;
    if (tip) {
      const [tx, tz] = [tip.x - (this.root.position.x - this.off.x), tip.z - (this.root.position.z - this.off.z)];
      const l = Math.hypot(tx, tz) || 1;
      const lean = clamp(l - 1.9, 0, 2.4);
      [x, z] = [(tx / l) * lean, (tz / l) * lean];
    }
    // (Up for a ball off the rim: the game reaches further than his arms are long, so he gets up there that much more.)
    let y = 0;
    if (e.jump > 0 && !cx.has && cx.ballState === "loose" && cx.shown && /^r_/.test(this.ath?.playing ?? "")) {
      const flat = Math.hypot(cx.shown.x - this.root.position.x, cx.shown.z - this.root.position.z);
      y = clamp(cx.shown.y - (this.root.position.y + this.H * 1.1), 0, 1.5) * (1 - smooth((flat - 2.6) / 1.6));
    }
    // (Up for a lob: the game has him at the height of it only once it is his, a foot or two higher from one step to the next. He is seen to get up there with
    //  the last of its way, so that his hand and the ball are there together.)
    const lob = arcadeMoves() && !cx.has && !!cx.lob && cx.incoming > 0.75 && !!cx.shown && e.z > 0;
    if (lob) {
      const flat = Math.hypot(cx.shown!.x - this.root.position.x, cx.shown!.z - this.root.position.z);
      y = clamp(cx.shown!.y - 0.2 - (this.root.position.y + this.H * 1.12), 0, 2.8) * smooth((cx.incoming - 0.78) / 0.18) * smooth(e.z / 0.5) * (1 - smooth((flat - 3) / 1.6));
    }
    // (A block is a hand on the ball however short he is: what his own jump and his arm leave between them he gets up there, most of it before it is
    //  known whether he has it, the last of it when he does.)
    const r = this.rise;
    if (r && !r.chase && e.jump > 0 && !cx.has && cx.shown && arcadeMoves() && r.t > r.hit - 14 && r.res !== "by" && r.res !== "foul") {
      // (Where he is without this: it is only added to it after.)
      const own = this.root.position.y;
      const [bx, bz] = [cx.shown.x - this.root.position.x, cx.shown.z - this.root.position.z];
      const away = Math.hypot(bx, bz) || 1;
      const got = r.res === "swat" || r.res === "reject" || r.res === "pin";
      // (And over to it. The game gives a man a block from two strides off: he flies them, most of the way before it is known and the rest when it is.)
      // (Not right up to one that is near him anyway, as long as it is not his: he would be on it before it is a block.)
      const over = clamp(away - (got ? 0.9 : lerp(1.6, 0.9, smooth((away - 2.5) / 2))), 0, 5) * smooth((r.t - r.hit + 14) / 10) * (got ? 1 : 0.85);
      if (r.t < r.hit + 4) [x, z] = [(bx / away) * over, (bz / away) * over];
      else [x, z] = [this.off.x, this.off.z];
      // (A hook is let go on the far side of the man: he goes up on his own side of him and reaches, he doesn't fly through him.)
      const by = this.riseBy;
      if (by) {
        const { x: ox, z: oz } = this.root.position;
        // (For all of the jump: the ball comes back over the man's head as he lets it go.)
        this.riseFar ||= beyond(ox, oz, by.x, by.z, cx.shown.x, cx.shown.z);
        if (this.riseFar) [x, z] = ownSide(ox, oz, x, z, by.x, by.z, got ? 1.7 : 2.1);
      }
      this.carried = Math.max(this.carried, 0.5);
      const flat = away - over;
      if (r.t > r.hit - 8) y = clamp(cx.shown.y - 0.3 - (own + this.H * 1.12), 0, 2.4) * (got ? 1 : 0.6) * (1 - smooth((flat - 2.4) / 1.4)) * (1 - smooth((r.t - r.hit - 5) / 8));
      // (Across a man, from his own side of him: up as far as a bent arm over him takes.)
      if (this.riseFar && r.t > r.hit - 8) y = Math.max(y, clamp(across(Math.hypot(bx - x, bz - z), cx.shown.y - own, this.H), 0, 2.4) * (got ? 1 : 0.7) * (1 - smooth((r.t - r.hit - 5) / 8)));
      this.lifted = true;
    }
    this.off.y += (y - this.off.y) * (1 - Math.exp(-dt * (y > this.off.y ? (lob ? 45 : r && !r.chase ? 30 : 20) : 7)));
    // (It is his jump that is higher: he has it as he goes up, loses it as he comes down, and lands when he lands. He never hangs there.)
    if (this.lifted) {
      this.off.y = Math.min(this.off.y, Math.max(0, e.z) * 1.4);
      if (this.off.y <= 0 && e.jump <= 0) this.lifted = false;
    }
    // (Where he came down is where he is: he is back on his own spot over the next second, not slid there.)
    this.carried = Math.max(0, this.carried - dt * (e.jump > 0 ? 0 : 0.7));
    const k = 1 - Math.exp(-dt * (tip ? 26 : this.carried > 0 && (x || z) ? 34 : x || z ? 16 : this.carried > 0 ? 2.2 : 6));
    this.off.x += (x - this.off.x) * k;
    this.off.z += (z - this.off.z) * k;
    if (this.off.lengthSq() < 1e-4 && !x && !z && !y) this.off.set(0, 0, 0);
    return this.off;
  }
  /** What came of it. False: there was no such jump. */
  risen(res: string, n: number): boolean {
    if (!this.rise) return false;
    this.rise.res = res;
    if (res !== "foul") this.owes = { n, t: 0 };
    return true;
  }
  /** The ball as his hands follow it: a beat behind, because an arm has weight. And how far each is on its way to it. */
  private readonly seen = new THREE.Vector3();
  private goK = [0, 0];
  /** Everything that isn't a shot: in the air, beaten, reaching, passing, catching, celebrating. */
  private doing(ath: Athlete, e: Ent, cx: RigCtx, dt: number): boolean {
    const on = ath.playing;
    const id = e.pl.id;
    const n = cx.n ?? 0;
    const way = (v: THREE.Vector3) => {
      const t = this.toLocal(v, _bp1);
      return Math.atan2(t.x, t.z);
    };
    const b = this.bit;
    // Broken, or dunked on: on the floor until the game has him up again.
    const f = this.fell;
    if (f) {
      f.k += dt * 60;
      if (f.k < f.T && (e.stun > 0 || f.free || f.k < 4) && !e.shot && (!cx.has || (f.free && f.k < 20)) && !(f.free && f.k > 6 && (f.laid ? !cx.dead : this.going > 7))) {
        if (on !== f.id) ath.play(f.id, 1, { hold: true, in: 0.07, mirror: f.mirror });
        ath.seek(fallAt(f.marks, f.k, f.T) / (f.n - 1));
        this.wasStun = Math.max(this.wasStun, e.stun);
        this.wasUp = false;
        return true;
      }
      // (Somebody tapped: it is live, and he is where he has to be at once.)
      if (f.laid && f.k < f.T && this.rooted) (this.rooted.hold = this.rooted.t), (this.rooted.back = 0.2);
      this.fell = null;
      // (A whistle can have him up from the floor. So can a press that was still on its way online: then he may be straight into something else.)
      if (f.k < f.T) (ath.quit(0.4), (ath.gentle = 0.4));
      else ath.release(0.2);
    }
    const swat = b?.k === "swat" && b.t < 0.1;

    // Out of the net after a basket: his hands are there as it drops, and shut on it until he winds up to throw it in.
    if (cx.out && !cx.tell && e.act === "idle" && e.jump <= 0 && arcadeMoves()) {
      const far = Math.hypot(cx.ball.x - this.root.position.x, cx.ball.z - this.root.position.z);
      if (cx.out.taken ? cx.has : cx.out.t >= 4 && far < 6) {
        // (One of them for the whole of it. Before the pack with the others is here, the one everybody has.)
        if (!this.netted) {
          const m = this.pick(this.going > 6 ? "netGo" : "net", id, n);
          this.netted = (m as string).startsWith("n_get") ? m : ready<Move>("n_get", "nba");
        }
        const get = this.netted;
        if (on !== get) ath.play(get, 1, { hold: true, in: 0.14, out: 0.12, top: true });
        const [, , c2, , c4] = marksOf(get);
        ath.seek((cx.out.taken ? lerp(c2, c4, clamp(cx.out.t / 14, 0, 1)) : c2 * netAt(cx.out.t)) / (infoOf(get).n - 1));
        return true;
      }
    } else {
      if (!cx.out) this.netted = null;
      if (on?.startsWith("n_get") && !cx.tell) ath.release(0.16);
    }
    // Arcade rules: winding up, shut down, or only showing it.
    if (cx.has && arcadeMoves()) {
      const r = this.reads(ath, e, cx);
      if (r !== null) {
        this.wasUp = false;
        return r;
      }
    } else if (on?.startsWith("t_") && !cx.has) ath.release(0.12);

    // Up for a shot or a board.
    // Put on the floor by the game's own word, and for as long as it says (`down`): down at once, and up in the last of it.
    if (this.lying) {
      const f = this.lying;
      f.t += dt * 60;
      if (cx.has || f.t >= f.T || (((e as { down?: number }).down ?? 0) <= 0 && f.t > 6)) {
        this.lying = null;
        ath.release(0.16);
      } else {
        const m = ready<Move>(f.id ?? (f.id = this.pick(f.T < DOWN ? "nearly" : "ankles", id, n)), "nba");
        if (on !== m) ath.play(m, 1, { hold: true, in: 0.06, out: 0.18, mirror: f.left });
        const N = infoOf(m).n;
        ath.seek(f.T < DOWN ? Math.min(1, f.t / f.T) : lieAt(f.t, f.T, N, marksOf(m)[2]) / (N - 1));
        this.wasStun = e.stun;
        return true;
      }
    }
    // (He may have it already: a ball he has pinned comes down in his hands.)
    const rise = this.rise;
    if (e.jump > 0 && rise && (!cx.has || rise.res === "pin")) {
      // (Or something took the jump away from him in the middle of it: he is still up there.)
      if (rise.t === 0 || !/^[gk]_/.test(ath.playing ?? "")) {
        rise.shown = false;
        const a = way(cx.ball);
        ath.play(rise.chase ? ready<Move>("k_up", "nba") : this.pick(Math.abs(a) > 0.7 ? "wide" : contestBy(e.pl), id, n), 1, { hold: true, in: 0.09, mirror: this.riseL });
      }
      rise.t += dt * 60;
      if (rise.res && !rise.shown && rise.t >= Math.min(rise.hit, RISE.steps - 4) - (rise.knock ? 9 : 0.5)) {
        rise.shown = true;
        const to = riseTo(rise);
        if (to === "swatBig" && this.wild) ath.play(ready<Move>("g_fence", "nba"), 1, { hold: true, in: 0.06, mirror: this.riseL });
        else if (to) ath.play(to.startsWith("k_") ? ready<Move>(to, "nba") : this.pick(to as Pool, id, n), 1, { hold: true, in: 0.06, mirror: this.riseL });
      }
      const [, m1, , m3] = marksOf(ath.playing!);
      ath.seek(riseAt(rise.t, rise.hit, m1, m3, rise.res === "pin") / (infoOf(ath.playing!).n - 1));
      this.actT = clamp(rise.t / RISE.steps, 0, 1);
      this.wasUp = ath.grounded = true;
      return true;
    }
    if (rise && (e.jump <= 0 || cx.has)) this.rise = null;
    if (rise && this.wasUp && rise.shown) {
      this.wasUp = false;
      // (Straight back to him, before he is down: his hands are where they are, and go to it from there.)
      if (cx.has && rise.res !== "pin") this.softT = 0.3;
      ath.runOut(rise.res === "pin" ? 0.2 : 0.16);
      return true;
    }
    if (e.jump > 0 && !cx.has) {
      const board = cx.ballState === "loose" || (!cx.guard && cx.ballState !== "held");
      // (Up again before the last one was put away: a new jump all the same.)
      if (!this.wasUp || !on || (arcadeMoves() && !/^[grk]_/.test(on))) {
        this.actT = 0;
        this.swat = false;
        const a = way(cx.ball);
        const run = arcadeMoves() && this.going > 11;
        const own = arcadeMoves() ? (board ? (run ? "boardRun" : e.pl.ht >= 81 ? "boardBig" : "board") : run ? null : Math.abs(a) > 0.7 ? "wide" : contestBy(e.pl)) : null;
        ath.play(own ? this.pick(own, id, n) : board ? boardOf(id, n) : contestOf(id, n, Math.abs(a) > 0.7, run), 1, { hold: true, in: run ? 0.18 : 0.09, mirror: a > 0.1 || (Math.abs(a) <= 0.1 && !this.righty) });
      } else if (swat && !this.swat) {
        // (His arm is up there already: it comes down through the ball, it isn't wound up again.)
        this.swat = true;
        this.swatU = this.actT;
        ath.play(arcadeMoves() ? this.pick(b?.st === "big" ? "swatBig" : "block", id, n) : "g_block", 1, { hold: true, in: 0.1, mirror: way(cx.ball) > 0 });
      }
      this.wasUp = true;
      this.actT = Math.min(1, this.actT + (dt * 60) / 28);
      const [, m1, m2, m3] = marksOf(ath.playing!);
      const u = this.actT;
      ath.seek((this.swat ? lerp(9, m3, clamp((u - this.swatU) / Math.max(0.05, 1 - this.swatU), 0, 1)) : u < 0.5 ? lerp(m1, m2, u * 2) : lerp(m2, m3, u * 2 - 1)) / (infoOf(ath.playing!).n - 1));
      ath.grounded = true;
      return true;
    }
    if (this.wasUp) {
      this.wasUp = false;
      if (!cx.has) {
        ath.runOut(0.24);
        return true;
      }
    }
    if (on && /^[grk]_/.test(on)) {
      // (Coming down is part of it; once he has somewhere to be, it isn't.)
      if (on[0] === "k" && this.going > 5) ath.quit(0.14);
      if (on.startsWith("k_pin")) this.grab = 0;
      // (Down again, and still held up there: let go of.)
      if (!cx.has && arcadeMoves() && armsLeftUp(on, e.jump > 0, false)) ath.runOut(0.24);
      if (!cx.has || on.startsWith("k_pin")) return true;
    }

    // Flat out after a loose ball: the game slides him, and says whether he has it.
    // (`go` as he throws himself, the rest of it twelve steps later as he gets there: the two are the same picture until then.)
    if (b?.k === "dive" && !b.went && arcadeMoves()) {
      b.went = true;
      const m = ready<Move>(b.st === "ok" ? "n_dive" : "n_divemiss", "nba");
      const N = infoOf(m).n - 1;
      if (b.st === "go") this.diveL = (b.n & 1) === 1;
      const from = b.st === "go" ? 0 : Math.min(6 / N, 1);
      if (b.st !== "lost" || on !== m) ath.play(m, (N * (1 - from)) / 30, { from, in: 0.06, out: 0.2, mirror: this.diveL });
      return true;
    }
    if (on?.startsWith("n_dive")) {
      // (That was him bringing it down.)
      this.grab = 0;
      if (ath.through > 0.62 && this.going > 5) ath.quit(0.16);
      return true;
    }

    // A wall, or into the lane: thrown at a spot the game has named.
    if ((b?.k === "wall" || b?.k === "lane") && b.at && b.t < 0.05 && !cx.has && arcadeMoves()) {
      const a = way(b.at);
      const chest = !!b.st?.startsWith("chest") && !!cx.park && here("x_chest", "nba");
      const m = chest ? { id: "x_chest", mirror: !this.righty } : b.k === "wall" ? { id: "x_wall", mirror: a < 0 } : laneOf(a);
      // (There as the game gets him there: a dash is so many steps, and the clip arrives at its frame 6.)
      const T = chest ? (b.st === "chest long" ? 1.15 : 0.62) : b.k === "wall" ? 23 / 30 : clamp(((e.dash?.[2] ?? 9) / 60) * (19 / 6), 0.5, 1.1);
      ath.play(ready<Move>(m.id, "nba"), T, { in: 0.05, out: 0.2, mirror: m.mirror });
      this.wasStun = Math.max(this.wasStun, e.stun, 40);
    }

    // Run into, and still in front of him; or by him: his hips open that way and he runs. (His legs go on doing what they do: he is on the move either way.)
    if ((b?.k === "bump" || b?.k === "open") && b.at && b.t < 0.05 && !/^x_(bump|brush|brace|open)/.test(on ?? "") && !cx.has && e.stun <= 0 && e.jump <= 0 && arcadeMoves()) {
      if (b.k === "bump") {
        const m = b.st === "hard" ? "x_brace" : b.st === "left" || b.st === "right" ? (cx.park && here("x_ride", "nba") ? "x_ride" : "x_brush") : "x_bump";
        ath.play(ready<Move>(m, "nba"), (infoOf(ready<Move>(m, "nba")).n - 1) / 30, { in: 0.05, out: 0.16, top: true, mirror: b.st === "right" });
      }
      else if (cx.park && here("x_past", "nba")) ath.play(ready<Move>("x_past", "nba"), 23 / 30, { in: 0.07, out: 0.2, top: true, mirror: way(b.at) < 0 });
      else ath.play(ready<Move>("x_open", "nba"), 17 / 30, { in: 0.06, out: 0.16, top: true, mirror: way(b.at) < 0 });
    }

    // (It is over once he goes after him again: arms down, and his own legs.)
    if (ath.playing === ("x_chest" as string) && ath.through > 0.3 && this.going > 5) ath.quit(0.16);
    // (Out at the man with the ball as fast as he can, and there he has to stop.)
    if (arcadeMoves() && cx.park && this.comesOut.step(cx.onBall && Math.hypot(cx.ball.x - cx.rim.x, cx.ball.z - cx.rim.z) > 13 && !cx.dead && e.stun <= 0 && e.jump <= 0 && !cx.habit?.tall, this.going, Math.hypot(cx.ball.x - this.root.position.x, cx.ball.z - this.root.position.z), dt) && (!on || HELD.has(on)) && here("x_close", "nba"))
      ath.play(ready<Move>("x_close", "nba"), 20 / 30, { in: 0.08, out: 0.2, top: true, mirror: !this.righty });

    // Beaten by the move.
    // (Already off balance: he goes on being it, unless this one puts him down.)
    const still = arcadeMoves() && !!on?.startsWith("x_") && !/^x_(close|ride)$/.test(on) && ath.through < 0.6 && !(Math.abs(n - this.beaten.n) < 20 && this.beaten.by >= 24);
    if (e.stun > 7 && e.stun > this.wasStun && cx.guard && e.jump <= 0 && !still) {
      const bad = e.stun >= 18;
      const wild = b?.k === "reach" && b.st === "miss" && b.t < 0.1;
      // (Only a move that really broke him puts him on the floor. Off balance for any other reason, he stays on his feet.)
      const broke = Math.abs(n - this.beaten.n) < 20 ? this.beaten.by : 0;
      const falls = e.stun >= DOWN && broke >= 12;
      const lost = !!cx.park && !falls && !(wild && arcadeMoves()) && here("x_lost", "nba");
      const m = lost ? this.pick("lost", id, n) : arcadeMoves() ? this.pick(wild ? "lunge" : e.stun < DOWN && bad ? (broke >= 24 ? "shook" : broke >= 12 ? "nearly" : "lunge") : broke >= 24 ? "ankles" : bad && broke >= 12 ? "fallen" : bad ? "lunge" : "beaten", id, n) : bad ? "x_slip" : "x_back";
      ath.play(m, Math.max(0.55, e.stun / 60 + 0.35), { in: lost ? 0.15 : 0.12, out: 0.22, top: lost ? false : !bad, mirror: way(cx.ball) < 0 });
    }
    if (arcadeMoves() && cx.park && ath.playing !== on && /^x_(lost|wrong|drop)$/.test(ath.playing ?? "")) (this.rooted = { x: this.root.position.x, z: this.root.position.z, yaw: this.yaw, t: 0, vx: 0, vz: 0 }), this.stuckAt.set(0, 0);
    this.wasStun = e.stun;
    // (He threw himself into the lane and it is his: his hands go to it now.)
    if (ath.playing?.startsWith("x_") && !(cx.has && b?.k === "pick")) return true;

    // A hand at the ball.
    if ((b?.k === "reach" || b?.k === "swat") && b.at && b.t < 0.05 && !on?.startsWith("s_")) ath.play(arcadeMoves() ? (b.st === "tip" ? ready<Move>("s_tip", "nba") : b.st === "under" ? ready<Move>("s_rip", "nba") : b.st === "across" ? "s_swipe" : this.pick(b.k === "swat" ? "swat" : "reach", id, b.n)) : b.k === "swat" || (b.n & 1) === 1 ? "s_swipe" : "s_poke", 0.42, { in: 0.05, out: 0.14, top: true, mirror: way(b.at) > 0 });
    if (ath.playing?.startsWith("s_")) return true;

    // Throwing it.
    if (b && b.k === "pass" && b.at) {
      if (b.t < 0.05 && !on?.startsWith("p")) {
        const side = way(b.at);
        const far = b.at.distanceTo(this.root.position);
        // (A Career player who throws them behind his back always does.)
        const meant = arcadeMoves() && b.st !== "behind" ? ((ath.playing as string) === "t_inover" ? ready<Move>("p_over", "nba") : (ath.playing as string) === "t_in" ? ("pass" as Move) : this.pick(this.moment && !b.st ? parkPass(side, far, Math.round((fineOf(e.pl).pac + fineOf(e.pl).vsn) / 2), this.going, this.moment, id, b.n, this.did.get(id + "pass")) : passPool(side, far, Math.round((fineOf(e.pl).pac + fineOf(e.pl).vsn) / 2), b.st, this.going), id, b.n)) : null;
        const own = meant && !this.mayBounce ? ready<Move>(overHim(meant), "nba") : meant;
        // (Thrown in from out of bounds it was chosen as he wound up; it counts as his last one all the same.)
        if (own) this.did.set(id + "pass", own);
        const p = own ? { id: own, mirror: passFlip(own, side) } : passOf(id, b.n, side, far, e.pl.a.hnd, b.st, arcadeMoves());
        if (p) {
          const [, , out, , end] = marksOf(p.id);
          ath.play(p.id, 0.45, { from: (out - 2) / end, in: on?.startsWith("t_") ? 0.11 : 0.05, out: 0.18, top: true, mirror: p.mirror });
        }
      }
      if (ath.playing === "pass" || ath.playing?.startsWith("p_")) return true;
    }
    if (on === "pass" || on?.startsWith("p_")) return true;

    // A lob gone off his hands: until there is something else for him to do.
    if (on === ("x_blown" as string)) {
      if (cx.has || e.jump > 0 || e.stun > 10 || cx.incoming > 0.3 || (this.going > 9 && this.blew > 0.35)) ath.quit(0.15);
      this.blew += dt;
      return true;
    }
    // (Not while it is still up there near him: he goes for it again first, and is annoyed about it after.)
    const again = arcadeMoves() && !cx.has && cx.ballState === "loose" && cx.ball.y > 3 && Math.hypot(cx.ball.x - this.root.position.x, cx.ball.z - this.root.position.z) < 9;
    if (this.blew === 0 && !again) {
      this.blew = 0.001;
      if (!cx.has && e.jump <= 0 && arcadeMoves()) {
        const m = ready<Move>("x_blown", "nba");
        if (m === ("x_blown" as string)) {
          ath.play(m, (infoOf(m).n - 1) / 30, { in: 0.08, out: 0.2, top: this.going > 4 });
          return true;
        }
      }
    }
    // Catching it, or bringing a rebound down.
    const down = cx.has && this.grab > 0;
    // (Picked off: he has it already, and is going the other way with it.)
    const picked = cx.has && b?.k === "pick" && b.t < 0.36;
    const got = cx.has && (e.caught < 13 || down || picked);
    const k = clamp((cx.incoming - 0.3) / 0.7, 0, 1);
    // (Where it will be from him once he has turned to it, not where it is now.)
    const from = way(cx.ball) - (arcadeMoves() && cx.incoming > 0 ? this.toTurn : 0);
    const at_ = Math.atan2(Math.sin(from), Math.cos(from));
    if (!e.shot && e.mv <= 0 && ((cx.incoming > 0.3 && (Math.abs(at_) < 2.2 || (!!cx.lob && arcadeMoves()))) || got)) {
      if (on !== "catch" && !on?.startsWith("c_")) {
        const a = at_;
        const high = down || (this.up > 0.1 && !got);
        const m = arcadeMoves() ? this.pick(picked ? "pick" : cx.lob && !down && !got ? "takeLob" : this.takes && !got ? parkTake(takePool(e, { up: high, got, side: a, going: this.going }), e, this.takes, this.offBounce) : takePool(e, { up: high, got, side: a, going: this.going }), id, n) : high ? "c_high" : Math.abs(a) < 0.6 || got ? "catch" : "c_side";
        ath.play(m, 1, { hold: true, in: 0.16, top: true, mirror: (m as string) === "c_pick" || (m as string) === "c_lob1" ? a > 0 : LEFTWARD.has(m) && a < 0 });
      }
      const m = ath.playing!;
      const [, , c2, , c4] = marksOf(m);
      ath.seek((got ? lerp(c2, c4, picked ? b!.t / 0.36 : down ? 1 - this.grab / 0.55 : clamp(e.caught / 13, 0, 1)) : lerp(0, c2, k)) / (infoOf(m).n - 1));
      return true;
    }
    // (Down to the floor with it already: his hand goes with the ball, not after it.)
    // (Feel B, his three: over whatever his legs do, until it is done or he has the ball again.)
    if (on?.startsWith("ef_")) {
      ath.grounded = this.up > 0;
      // (A landing has his legs: once he runs they are his own.)
      if (cx.has || (on.startsWith("ef_slam") && this.going > 7)) ath.quit(0.12);
      return true;
    }
    if (on === "catch" || on?.startsWith("c_")) ath.release(arcadeMoves() && cx.has ? 0.09 : 0.18);

    // Making something of it (not while he runs: that is for standing there).
    const mood = b && b.t >= 0 && b.k in EMOTES ? (b.k as keyof typeof EMOTES) : null;
    // (He owes the man a look, if he has nothing better to do in the second and a half after it.)
    if (this.owes) {
      this.owes.t += dt;
      const { n: at, t } = this.owes;
      if (!on && t > 0.25 && this.going < 3 && !cx.has && !cx.dead && !cx.onBall && cx.incoming < 0) {
        const m = this.pick("after", id, at);
        ath.play(m, (infoOf(m).n - 1) / 30, { in: 0.16, out: 0.2, top: true });
        this.owes = null;
        return true;
      }
      if (t > 1.5) this.owes = null;
    }
    if (on === ("e_stare" as string) || on === ("e_no" as string)) {
      if (this.going > 3 || cx.has || cx.onBall || cx.incoming >= 0) ath.quit(0.12);
      return true;
    }
    // (He scored and is on his way back already: waist up, over the run. His teammates' own cheers are for standing there.)
    const glad = (mood === "cheer" || mood === "three" || mood === "slam") && (!b!.st || SAID.has(b!.st));
    const over = () => {
      b!.went = true;
      const m = ready<Move>(SAID.has(b!.st ?? "") ? b!.st! : runCheerOf(id, b!.n), "nba");
      ath.play(m, (infoOf(m).n - 1) / 30, { in: 0.16, out: 0.24, top: true, mirror: !this.righty });
      return true;
    };
    if (on?.startsWith("er_")) {
      if (this.going < 4 || cx.has || (cx.guard && cx.onBall && this.toLocal(cx.ball, _bp1).length() < 12)) ath.quit(0.2);
      return true;
    }
    if (on?.startsWith("e_") && arcadeMoves() && glad && !b!.ran && this.going > 7 && b!.t < 1.5 && !cx.has) {
      b!.ran = true;
      return over();
    }
    if (glad && arcadeMoves() && !b!.went && !this.rimHold && b!.t < 1.5 && !cx.has && this.going > 7) {
      b!.ran = true;
      return over();
    }
    if (on?.startsWith("e_")) {
      if ((this.going > 7 && !(b?.ran && SAID.has(on))) || cx.has || (!cx.dead && cx.guard && cx.onBall)) ath.quit(0.25);
      return true;
    }
    if (mood && !b!.went && !this.rimHold && b!.t < 0.7 && !cx.has && this.going < 7) {
      b!.went = true;
      const m = b!.st?.startsWith("e_") ? ready<Move>(b!.st, "nba") : arcadeMoves() && b!.st !== "own" && (mood === "cheer" || mood === "three" || mood === "slam") ? this.pick(mood, id, b!.n) : emoteOf(mood, b!.st === "own", b!.n, id, arcadeMoves());
      ath.play(m, (infoOf(m).n - 1) / 30 / 1.12, { in: 0.2, out: 0.3, top: true, mirror: !this.righty && !(m in DUO) && (m as string) !== "e_stack" });
      return true;
    }

    // Held stances: hands up in front of a shooter, and a body on somebody when a shot goes up.
    const rule = arcadeMoves() && !cx.has && !cx.dead && e.stun <= 0 && e.jump <= 0 ? postStance(e) : null;
    const box = rule === "boxout" || (!cx.narrow && !cx.has && !cx.dead && cx.ballState === "shot" && e.stun <= 0 && this.toLocal(cx.rim, _bp1).length() < 17 && this.going < 6);
    const face = !!cx.face && !!cx.park && arcadeMoves() && e.stun <= 0 && e.jump <= 0 && here("h_face", "nba");
    // (The rules' "wall": hands up inside, holding his ground.)
    const kind = (e.hands > 0 || face || rule === "wall") && !cx.has && !cx.dead ? "h_up" : box ? "h_box" : null;
    if (kind) {
      if (kind !== this.holds[0] || !on || !HELD.has(on)) this.holds = [kind, kind === "h_up" && cx.park && (face || cx.onBall) && here("h_face", "nba") ? (here("h_face2", "nba") && roll("face", n, id) < 0.5 ? "h_face2" : "h_face") : arcadeMoves() ? this.pick(kind === "h_up" ? "up" : "box", id, n) : kind];
      const hold = this.holds[1] as Move;
      if (on !== hold) ath.play(hold, 1, { hold: true, in: 0.18, top: true });
      ath.seek((cx.clock / (infoOf(hold).n / 30)) % 1);
      return true;
    }
    if (on && HELD.has(on)) ath.release(0.22);
    // (Nothing else wanted him: the jump he was in is over. In the hold of it he had both arms up for as long as the ball was his and he only walked with it.)
    else if (arcadeMoves() && on === ath.playing && armsLeftUp(on, e.jump > 0, cx.has)) ath.release(0.2);
    return !!ath.playing && ath.playing !== "spin";
  }
  /** The ball is in his hands and not on the floor (arcade rules): winding up, shut down, or bringing down a shot he only showed. */
  private holding(e: Ent, cx: RigCtx): boolean {
    if (!cx.has || e.shot) return false;
    // (Down off the glass with it, or up off the floor with it.)
    if (/^(k_pin|n_dive)/.test(this.ath?.playing ?? "")) return true;
    if ((cx.tell || cx.out) && e.act === "idle" && e.mv <= 0) return true;
    if (this.shows(e, cx) || cx.carry) return true;
    const b = this.bit;
    if (b?.k === "stop") return b.t < 0.05 || (!!e.lock && b.t < 0.62);
    return b?.k === "show" && b.t < 0.3 && e.mv <= 0;
  }
  /** One on one: he stands there with it in both hands, up where he is going to shoot it from (habits.ts). */
  private shows = (e: Ent, cx: RigCtx) => !!cx.habit?.hold && cx.has && !cx.dead && e.act === "idle" && e.mv <= 0 && !e.shot && Math.hypot(e.vx, e.vy) < 2.5;
  /** Which way he faces the rim from here, as `yaw` has it. */
  private rimward(e: Ent, flip: boolean) {
    return Math.PI / 2 - Math.atan2(CT.rimY - e.y, CT.rimX - e.x) + (flip ? Math.PI : 0);
  }
  /** The wind-up he is in: its name, and which one it is. */
  private telling: { n: number; id: Move } | null = null;
  /** Arcade rules, with the ball: the wind-up the game is running, the wall he ran into, a shot he only showed. Null = none of them has him. */
  private reads(ath: Athlete, e: Ent, cx: RigCtx): boolean | null {
    const b = this.bit;
    const on = ath.playing;
    const right = ath.hand > 0;
    const t = cx.tell;
    if (t && e.act === "idle" && e.mv <= 0) {
      if (this.telling?.n !== t.n) {
        // (From the way he is about to face, not from wherever he was looking as it began.)
        const y = this.rimward(e, cx.flip);
        const a = Math.atan2(t.x * Math.cos(y) - t.z * Math.sin(y), t.x * Math.sin(y) + t.z * Math.cos(y));
        const m = t.k === "move" ? moveTell(a, right, t.move) : cx.out ? throwIn(a, this.did.get(e.pl.id + "pass") === "p_over" ? false : this.did.get(e.pl.id + "pass") === "pass" ? true : (t.n & 1) === 1) : passTell(a, !!cx.park && here("t_bside", "nba"));
        this.telling = { n: t.n, id: ready<Move>(m.id, "nba") };
        this.softT = 0.24;
        // (All of him says it, his feet too, unless he is really on the run.)
        ath.play(this.telling.id, 1, { hold: true, in: on ? 0.17 : 0.11, out: 0.12, top: this.going > 6, mirror: m.mirror });
      }
      if (on === this.telling.id || ath.playing === this.telling.id) ath.seek(tellAt(t.t, t.T));
      return true;
    }
    if (this.telling) {
      // He goes: straight into it. Or he only meant to be looked at, and it lets go of him.
      const his = ath.playing === this.telling.id;
      this.telling = null;
      this.softT = 0.24;
      const shut = b?.k === "stop" && b.t < 0.05;
      if (his && e.mv <= 0 && !shut) ath.release(0.18);
      if (e.mv > 0 && !shut) return false;
    }
    if (b?.k === "stop" && b.t < 0.05) ath.play(ready<Move>("t_stop", "nba"), 0.72, { in: 0.06, out: 0.18, mirror: !right });
    else if (b?.k === "show" && b.t < 0.05) ath.play(ready<Move>(b.st === "go" ? "t_pumpgo" : "t_pump", "nba"), 0.4, { in: 0.09, out: 0.12, top: b.st !== "go", mirror: !right });
    // (After a basket, on his way up top with it: on his hip, and he walks. street.ts)
    if (cx.carry && b?.k !== "pick" && here("k_carry", "nba")) {
      if ((ath.playing as string) !== "k_carry") ath.play(ready<Move>("k_carry", "nba"), 1, { hold: true, in: 0.28, out: 0.2, top: true, mirror: !this.righty });
      ath.seek(((cx.n ?? 0) / 70) % 1);
      return true;
    }
    const up = cx.habit?.hold;
    if (up && b?.k !== "stop" && this.shows(e, cx)) {
      const id = ready<Move>(up[0], "nba");
      if (ath.playing !== id) ath.play(id, 1, { hold: true, in: 0.2, out: 0.12, from: up[1], mirror: !right });
      ath.seek(up[1] + 0.02 * Math.sin((cx.n ?? 0) * 0.09));
      return true;
    }
    const now = ath.playing;
    if (!now?.startsWith("t_")) return null;
    if (this.holding(e, cx)) return true;
    // (Off again: whatever it was is over.)
    ath.quit(0.14);
    return e.mv > 0 ? false : null;
  }
  private going = 0;
  private readonly comesOut = new ComesOut();
  private toldK = 0;
  private wasOff = false;
  private readonly keen = new Keen();
  private turnT = 9;
  /** Seconds left of a start his arms take more gently. */
  private softT = 0;
  /** Where the ball last was in his hands, and how far that is from where the move he goes into has it. */
  private readonly heldAt = new THREE.Vector3();
  private readonly heldGap = new THREE.Vector3();
  private heldK = 0;
  /** The held stance he is in: what for, and which. */
  private holds: [string, string] = ["", ""];
  /** The last of each kind each man did: never twice running. By who he is, one for the whole court: he may come back on in another place. */
  did = new Map<string, string>();
  /** What anybody on this court did last, by kind: two men don't do the same one after the other. Set by the court, never between two phones. */
  heard: Map<string, string> | null = null;
  /** How good he is at everything (gameday/fit.ts). */
  private sk: Skills | undefined;
  /** How he takes the ball after this basket. */
  private netted: Move | null = null;
  private pick(pool: Pool, id: string, n: number): Move {
    const kin = KIN(pool);
    const m = oneOf(pool, id, n, this.did.get(id + kin), this.sk, this.heard?.get(kin));
    this.did.set(id + kin, m);
    this.heard?.set(kin, m);
    return ready<Move>(m, "nba");
  }
  /** What he is running for, and for how long he has been. */
  private readonly why: { why: Why; t: number; wait: number } = { why: "", t: 0, wait: 0 };
  private running(e: Ent, cx: RigCtx, v: number, dt: number): string {
    const t = this.toLocal(cx.ball, _bp1);
    let next = e.shot || e.jump > 0 || e.stun > 0 || cx.dead ? "" : whyOf({ id: e.pl.id, turn: Math.floor((cx.n ?? 0) / 300), speed: v, home: e.vy < 0, guard: cx.guard, has: cx.has, ball: Math.atan2(t.x, t.z), wide: Math.min(e.x, CT.w - e.x), held: cx.ballState === "held" }, this.why);
    // (Not for a ball that only swings by: it has to have been back there for a moment.)
    this.why.wait = next && !this.why.why ? this.why.wait + dt : 0;
    if (this.why.wait > 0 && this.why.wait < 0.16) next = "";
    this.why.t = next === this.why.why ? this.why.t + dt : 0;
    this.why.why = next;
    return next || gaitOf(e.pl, !!cx.dead, cx.stop ?? 0);
  }
  /** How he waits, or guards, and how he slides: asked again a few times a second, and his slide only between slides. */
  private stood: { at: number; dead: boolean; stand: Move; guard: string; slide: string } | null = null;
  private standing(e: Ent, cx: RigCtx, guard: boolean, v: number) {
    const n = cx.n ?? 0;
    const dead = !!cx.dead;
    if (!this.stood || dead !== this.stood.dead || Math.abs(n - this.stood.at) >= 12) {
      const near = Math.hypot(cx.rim.x - this.root.position.x, cx.rim.z - this.root.position.z);
      const away = Math.hypot(cx.ball.x - this.root.position.x, cx.ball.z - this.root.position.z);
      this.stood = { at: n, dead, stand: standOf(e, n, { dead, ft: cx.atLine, guard, near, ball: cx.ballState === "held" && !cx.has ? away : 99 }), guard: cx.onBall && cx.habit?.guard ? ready(cx.habit.guard, "nba") : guardOf(e, n, cx.onBall, away), slide: cx.park && cx.onBall && here("sl_stay", "nba") ? onTheBall(slideOf(e.pl)) : this.stood && v > 1 && this.stood.slide !== "sl_stay" ? this.stood.slide : slideOf(e.pl) };
    }
    return { stand: this.stood.stand, guard: this.stood.guard, slide: this.stood.slide };
  }
  /** In the air, and reaching: the clip has the shape of it, this puts the hand where the ball is. */
  /** Where the ball he has just knocked loose comes up to him. */
  gets: THREE.Vector3 | null = null;
  private toBall(ath: Athlete, e: Ent, cx: RigCtx, dt: number) {
    const on = ath.playing ?? "";
    const u = this.actT;
    const want = [0, 0];
    const picks = this.picks > 0.02 && cx.shown ? this.picks : 0;
    // (A finger on it: on the ball as it is seen, for as long as that takes, not on where it was.)
    const tipped = arcadeMoves() && this.bit?.k === "reach" && this.bit.st === "tip" && this.bit.t < 0.13 && cx.shown ? cx.shown : null;
    if (tipped) this.bit!.at?.copy(tipped);
    // (Taking it out of a dribble: his hand is on it at once, and then where it comes up off the floor.)
    const took = arcadeMoves() && this.bit?.k === "reach" && (this.bit.st === "under" || this.bit.st === "across") && !cx.has ? (this.gets ?? cx.shown ?? null) : null;
    if (took) this.bit!.at?.copy(took);
    // (Going up to block it, his eyes are on the ball itself: a beat behind, on a dunk, is three feet behind.)
    const onIt = arcadeMoves() && this.rise && !this.rise.chase && this.rise.t > this.rise.hit - 7 && this.rise.t < this.rise.hit + 5 && cx.shown ? cx.shown : null;
    if (this.rise && on && e.jump > 0 && !cx.has) {
      // Hand, ball and glass at the moment the game says, and not much before it.
      const { t, hit, res } = this.rise;
      const held = res === "pin" && t > hit ? Math.max(0, t - hit - RISE.pin) : t - hit;
      const k = 0.92 * Math.exp(-((held / (held < 0 ? 5 : res === "pin" ? 3 : 1.8)) ** 2)) * (1 - smooth(((onIt ?? this.seen).distanceTo(_bp1.copy(this.root.position).setY(this.root.position.y + this.H * 1.05)) - 3) / 2.4));
      const near = this.toLocal(onIt ?? this.seen, _bp1).x > 0 ? 0 : 1;
      const got = res === "swat" || res === "reject" || res === "pin";
      if (got && t >= hit - 0.5) this.shortBy = Math.max(0, this.shortBy - dt * 30);
      for (const i of [0, 1] as const) if ((TWO_HANDS.has(on) && t > hit - 2) || i === near) want[i] = got || t <= hit ? k : 0;
    } else if (/^[gr]_/.test(on) && e.jump > 0 && !cx.has) {
      const far = this.seen.distanceTo(_bp1.copy(this.root.position).setY(this.root.position.y + this.H * 1.05));
      const k = Math.sin(Math.PI * clamp(u, 0, 1)) * (1 - smooth((far - 1.6) / 2.2)) * (on[0] === "r" ? 0.85 : 0.65);
      const near = this.toLocal(this.seen, _bp1).x > 0 ? 0 : 1;
      for (const i of [0, 1] as const) if (TWO_HANDS.has(on) || i === near) want[i] = k;
    } else if (took) want[this.toLocal(took, _bp1).x > 0 ? 0 : 1] = 1;
    else if (on.startsWith("s_") && this.bit?.at && !cx.has) want[this.toLocal(tipped ?? this.bit.at, _bp1).x > 0 ? 0 : 1] = (arcadeMoves() && this.bit.st === "tip" ? 1 - smooth((this.bit.t - 0.13) / 0.15) : Math.sin(Math.PI * clamp(this.bit.t / 0.3, 0, 1)) * 0.85);
    let soon = false;
    let grabs = false;
    let coming = false;
    let board = false;
    if (arcadeMoves() && !cx.has && cx.shown && e.stun <= 0) {
      const b = this.toLocal(cx.shown, _bp1);
      const [side, up, flat] = [b.x > 0 ? 0 : 1, b.y, Math.hypot(b.x, b.z)] as [0 | 1, number, number];
      if (picks) {
        // The check: out of his dribble. His hand has been with it all along.
        want[side] = picks;
        soon = grabs = true;
        this.goK[side] = Math.max(this.goK[side]!, picks);
      } else if (cx.incoming > 0.4 && /^c(_|atch)/.test(on)) {
        // A pass: his hands go to where it is going to be, both if that is in front of him, or the one it is nearer to.
        const m = cx.meet ? this.toLocal(cx.meet, _bp1) : b;
        const away = Math.hypot(m.x, m.z);
        const hand = m.x > 0 ? 0 : 1;
        const k = smooth((cx.incoming - 0.4) / 0.45) * (1 - smooth((away - (cx.meet ? 3.6 : 3)) / 2));
        want[hand] = Math.max(want[hand]!, k);
        if (Math.abs(Math.atan2(m.x, m.z)) < 0.8) want[1 - hand] = Math.max(want[1 - hand]!, k);
        coming = !!cx.meet;
        soon = true;
      } else if (/^p(_|ass)/.test(on) && this.bit?.k === "pass" && this.bit.t < 0.14) {
        // Thrown off the dribble: the hand on that side goes and gets it first, wherever it is on its way up or down.
        want[side] = Math.max(want[side]!, (1 - smooth((this.bit.t - 0.06) / 0.08)) * (1 - smooth((flat - 3) / 1.5)));
        soon = true;
        grabs = true;
      } else if (cx.ballState === "loose" && !e.shot && (on === "" || /^[rhgd]_/.test(on)) && up > 4.5 && up < this.H + 6) {
        // A ball coming down off the rim: hands up for it before it is there, not after he has jumped.
        // (From as far off as the rules let him have it, a yard and a bit, and quickly: he may be given it any moment.)
        const k = 0.95 * (1 - smooth((flat - 3.3) / 1.5)) * (1 - smooth((up - this.H - 3.8) / 2.4));
        want[0] = Math.max(want[0]!, k);
        want[1] = Math.max(want[1]!, k);
        soon = board = true;
      }
    }
    // (The floor has just turned round under everybody: he looks where the ball is now, not where it was.)
    if (this.seen.distanceTo(cx.ball) > 14) this.seen.copy(cx.ball);
    // (A finger on it is told as it happens: his hand is there in a blink, or the ball has gone by.)
    const quick = arcadeMoves() && on.startsWith("s_") && this.bit?.st === "tip" ? 50 : onIt ? 40 : grabs ? 45 : board ? 36 : soon ? 22 : 14;
    for (const i of [0, 1] as const) {
      this.goK[i] = lerp(this.goK[i]!, want[i]!, 1 - Math.exp(-dt * quick));
      if (this.goK[i]! > 0.03) {
        _bp2.copy(onIt ? onIt : coming ? cx.meet! : on.startsWith("s_") && this.bit?.at ? this.bit.at : soon && cx.shown && cx.shown.distanceTo(cx.ball) < 14 ? cx.shown : this.seen);
        // (A hand up at a shot, or a swipe that misses, stops short of it: only what the game says touched it touches it.)
        const miss = arcadeMoves() && (on.startsWith("s_") ? this.bit?.st === "miss" || this.bit?.st === "short" : on.startsWith("g_") && !this.swat && !this.rise);
        if (miss) _bp2.addScaledVector(_bp1.set(this.root.position.x - _bp2.x, 0, this.root.position.z - _bp2.z).normalize(), 0.85);
        // (Until it is his, a foot short of it: only the last of the way is left for when the game says so.)
        if (arcadeMoves() && this.rise && !this.rise.chase && e.jump > 0 && /^[gk]_/.test(on) && !this.touches(on)) _bp2.addScaledVector(_bp1.set(this.root.position.x - _bp2.x, -0.8, this.root.position.z - _bp2.z).normalize(), 1.05);
        // (His palm on it, not his wrist.)
        if (picks) {
          // (On top of it, or behind it: his palm lies on it.)
          ath.palm(i, _bp1, _bn);
          _bp2.addScaledVector(_bn, -CT.ballR).add(ath.bones[i ? BI.handn : BI.handp]!.getWorldPosition(_bn)).sub(_bp1);
        }
        if (tipped || coming || onIt) _bp2.add(ath.bones[i ? BI.handn : BI.handp]!.getWorldPosition(_bn)).sub(ath.palm(i, _bp1));
        // (Behind it and under it by most of a foot.)
        if (this.rise?.chase && e.jump > 0) _bp2.addScaledVector(_bp1.set(-this.sin * 0.8, -0.65, -this.cos * 0.8), this.shortBy);
        ath.stretch(i, _bp2, this.goK[i]!);
      }
    }
    // (Handed over between a tall man and a short one: both meet half way.)
    if (Math.abs(this.lift) > 0.02)
      for (const i of [0, 1] as const) {
        const at = ath.bones[i ? BI.handn : BI.handp]!.getWorldPosition(_bp2);
        at.y += this.lift;
        ath.stretch(i, at, 1);
      }
  }
  /** Where his hands were, from his hips. */
  private readonly handWas = [new THREE.Vector3(), new THREE.Vector3()] as const;
  private handSeen = false;
  private readonly handBall = new THREE.Vector3();
  private readonly palmWas = [new THREE.Vector3(), new THREE.Vector3()] as const;
  /** How far each went in the last frame. */
  private readonly handV = [new THREE.Vector3(), new THREE.Vector3()] as const;
  /** Whatever is asked of a hand, it moves no faster than a hand can: a sixth of his height in a sixtieth of a second, a little more with the
   *  ball (a windmill is quick). The ball in it stays in it. */
  private steady(ath: Athlete, cx: RigCtx, dt: number, snap: boolean) {
    // (His wrist, from where he stands: a palm hides a wrist that is thrown round, and hips that drop hide a hand that is.)
    const from = _bs.copy(this.root.position);
    const wrist = (i: 0 | 1, out: THREE.Vector3) => ath.bones[i ? BI.handn : BI.handp]!.getWorldPosition(out).sub(from);
    // (In frames of a sixtieth: how far in one, and how much that may change from one to the next.)
    const f = Math.max(0.5, dt * 60);
    const most = (cx.has ? 0.185 : 0.165) * this.H * f;
    const gain = 0.066 * this.H * f * f;
    const mine = cx.has ? this.handBall.copy(this.ballPos) : null;
    let moved = false;
    for (const i of [0, 1] as const) {
      const now = wrist(i, _bp1);
      const was = this.handWas[i];
      const v = this.handV[i];
      const d = _bp2.copy(now).sub(was);
      const l = d.length();
      if (this.handSeen && !snap && dt > 0 && l < this.H * 1.2 && (l > most || _hv.copy(d).sub(v).length() > gain)) {
        // Asked for more than that: he starts off for it, gets up to speed, and slows down as he comes to it.
        const go = Math.min(l, most, Math.max(gain, Math.sqrt(2 * gain * l)));
        const step = _hv.copy(d).multiplyScalar(go / (l || 1)).sub(v).clampLength(0, gain).add(v).clampLength(0, most);
        const less = step.sub(d);
        // (Dribbling, the ball is on its own way; it goes with the hand only where the hand has it.)
        if (mine && !moved && ath.palm(i, _bn).distanceTo(mine) < 0.75) {
          moved = true;
          this.ballPos.add(less);
        }
        ath.stretch(i, _bn.copy(now).add(from).add(less), 1);
        wrist(i, now);
      }
      // (And the palm from his hips, which is what the eye goes by when he is up in the air.)
      const hips = ath.bones[BI.hips]!.getWorldPosition(_hh);
      const pw = this.palmWas[i];
      const over = ath.palm(i, _bn).sub(hips).sub(pw);
      const far = over.length();
      const cap = (cx.has ? 0.195 : 0.185) * this.H * f;
      if (this.handSeen && !snap && dt > 0 && far > cap && far < this.H * 1.2) {
        const back = over.multiplyScalar(cap / far - 1);
        if (mine && !moved && ath.palm(i, _hv).distanceTo(mine) < 0.75) {
          moved = true;
          this.ballPos.add(back);
        }
        ath.stretch(i, _hv.copy(now).add(from).add(back), 1);
        wrist(i, now);
      }
      ath.palm(i, pw).sub(hips);
      if (this.handSeen && !snap) v.copy(now).sub(was);
      else v.set(0, 0, 0);
      was.copy(now);
    }
    this.handSeen = true;
  }
  /** The last word on where his hands go, after everything that moves them. */
  private keepOff(ath: Athlete, cx: RigCtx) {
    const on = ath.playing ?? "";
    // Only what touched it, by the game's own word, touches it: everybody else's hand stays a hand's breadth off the ball.
    if (arcadeMoves() && cx.shown && !cx.has && /^[sgk]_/.test(on) && !this.touches(on))
      for (const i of [0, 1] as const) {
        // (A shot is as fast as a hand: he keeps it off the line the ball is going to take, not only off the ball, or it goes through his fingers.)
        const palm = ath.palm(i, _bp1);
        const at = _kp.copy(cx.shown);
        if (cx.goes && on[0] !== "s") {
          const l = cx.goes.lengthSq();
          if (l > 0.01) at.addScaledVector(cx.goes, clamp(_bn.copy(palm).sub(at).dot(cx.goes) / l, 0, 1));
        }
        const off = palm.sub(at);
        const d = off.length();
        // (From a foot and a half away on, and never nearer than one: the closer he comes, the more he is held off. A hand that comes in fast has as
        //  much further to go as it takes to stop: it stops short of the ball, not in it.)
        const R = 1.6;
        const v = d > 1e-3 ? Math.max(0, -this.handV[i].dot(off) / d) : 0;
        const stop = (v * v) / (2 * 0.066 * this.H) + v;
        const left = Math.max(0, d - stop);
        if (left >= R || d < 1e-3) continue;
        const keep = 1 + ((R - 1) * left * left) / (R * R) + Math.min(stop, 1.5);
        // (Back toward himself more than straight off it: his arm bends, it doesn't fold round.)
        off.divideScalar(d).add(_bn.copy(this.root.position).setY(at.y).sub(at).normalize().multiplyScalar(0.8)).normalize();
        // (His palm that far off it, not his wrist: the palm is half a foot further out.)
        const wrist = ath.bones[i ? BI.handn : BI.handp]!.getWorldPosition(_bn);
        _bp2.copy(at).addScaledVector(off, keep).add(wrist).sub(ath.palm(i, _bp1));
        ath.stretch(i, _bp2, 1);
      }
  }
  /** How much each hand has come to the ball, and how far the ball has come to them. */
  private onBallK = [0, 0];
  private ballK = 0;
  /** The hand it is in until the other one gets there. */
  private ballIn: 0 | 1 = 0;
  /** How far it was from them when he picked it up, and how much each hand has of it. */
  private readonly stick = new THREE.Vector3();
  private readonly ballGap = new THREE.Vector3();
  private readonly ballW = [0.5, 0.5];
  /** How far the ball had each hand from where the move has it, and how much of that is left now it has gone. */
  private readonly pull = [new THREE.Vector3(), new THREE.Vector3()] as const;
  private pullK = [0, 0];
  /** 1 while a whole move has him, then fading: his other arms and legs take over from it over a beat. */
  private wholeK = 0;
  /** The ball as he last saw it before it was his (once it is, `cx.ball` is wherever the last man had it). */
  private ballWas = new THREE.Vector3();
  /** How far the ball is held off the man in front of him. */
  private readonly kept = new THREE.Vector3();
  /** Held out wide where the other man is standing, the ball was inside him. It stays outside of him, on the near side and a little toward himself. */
  private clearOf(at: THREE.Vector3, wall: RigCtx["wall"], dt: number) {
    const want = _bs.set(0, 0, 0);
    if (arcadeMoves() && wall) {
      const [hips, head] = wall;
      const t = clamp((at.y - hips.y) / Math.max(0.3, head.y - hips.y), 0, 1);
      const [x, z] = [at.x - lerp(hips.x, head.x, t), at.z - lerp(hips.z, head.z, t)];
      const d = Math.hypot(x, z);
      const need = 0.09 * this.H + CT.ballR + 0.05 - d;
      const [mx, mz] = [this.root.position.x - at.x, this.root.position.z - at.z];
      const m = Math.hypot(mx, mz) || 1;
      const off = (need: number, x: number, z: number, d: number) => _bn.set(x / Math.max(d, 0.05) + (0.8 * mx) / m, 0, z / Math.max(d, 0.05) + (0.8 * mz) / m).normalize().multiplyScalar(need * 1.15);
      if (need > 0 && at.y > hips.y - 0.5 && at.y < head.y + 1) want.copy(off(need, x, z, d));
      // (Bent down, his thighs are out in front of him and wide apart.)
      for (const knee of [wall[2], wall[3]]) {
        const l = _bp1.copy(knee).sub(hips);
        const u = clamp(_bp3.copy(at).sub(hips).dot(l) / Math.max(0.01, l.lengthSq()), 0.15, 1);
        const [tx, ty, tz] = [at.x - hips.x - l.x * u, at.y - hips.y - l.y * u, at.z - hips.z - l.z * u];
        const R = 0.05 * this.H + CT.ballR;
        const flat = Math.sqrt(Math.max(0, R * R - ty * ty));
        const away = Math.hypot(tx, tz);
        if (flat - away > want.length()) want.copy(off(flat - away, tx, tz, away));
      }
    }
    this.kept.lerp(want, 1 - Math.exp(-dt * (want.lengthSq() > this.kept.lengthSq() ? 30 : 12)));
    at.add(this.kept);
  }
  /** The ball where his hands have it, and his hands right on it. */
  private holdBall(ath: Athlete, e: Ent, cx: RigCtx, dt: number) {
    const g = ath.holding();
    if (!g || g[0] + g[1] < 0.05) {
      // (His the moment he gets to it, a frame before his hands say so: it is still where it was.)
      if (ath.playing?.startsWith("n_dive")) this.ballPos.copy(this.ballWas);
      return;
    }
    const ek = 1 - Math.exp(-dt * 18);
    // (A rebound is grabbed with both: the second hand is on its way with the first, from wherever it is, and not once the first has brought the ball to it.)
    const grabs = arcadeMoves() && this.grab > 0.12 && !e.shot && /^c_(snag|high)/.test(ath.playing ?? "");
    for (const h of [0, 1] as const) this.onBallK[h] = lerp(this.onBallK[h]!, grabs ? 1 : g[h], grabs ? 1 - Math.exp(-dt * 40) : ek);
    const r = CT.ballR;
    const at = _bp2.set(0, 0, 0);
    // (Arcade hands come from further: until both are there it stays with the nearer one, not in the air between them.)
    const w = [g[0], g[1]];
    if (arcadeMoves() && g[0] > 0 && g[1] > 0) for (const s of [0, 1] as const) w[s] = g[s] / (1 + (ath.palm(s, _bp1, _bn).addScaledVector(_bn, r).distanceToSquared(this.ballWas) / 0.16) ** 2);
    // (And the nearer one keeps it for as long as they are apart: halfway between two hands it would be in neither.)
    // (Only where both really have it. While one does, it is that one's.)
    const both = Math.min(g[0], g[1]) / Math.max(g[0], g[1]);
    if (this.ballK === 0 || both < 0.4) this.ballIn = w[0]! >= w[1]! ? 0 : 1;
    if (arcadeMoves() && both > 0) {
      const apart = ath.palm(0, _bp1, _bn).addScaledVector(_bn, r).distanceTo(ath.palm(1, _bp3, _bn).addScaledVector(_bn, r));
      w[1 - this.ballIn] = w[1 - this.ballIn]! * (1 - smooth((apart - 0.3) / 0.9) * smooth((both - 0.4) / 0.4));
      w[this.ballIn] = Math.max(w[this.ballIn]!, 0.001);
    }
    for (const s of [0, 1] as const) at.addScaledVector(ath.palm(s, _bp1, _bn).addScaledVector(_bn, r), (this.ballW[s] = w[s]! / (w[0]! + w[1]!)));
    if (this.ballK === 0) this.ballGap.copy(this.ballWas).sub(at);
    const s = e.shot;
    if (s && (s.kind === "dunk" || s.kind === "layup")) {
      // The last of it goes to where the rim really is, as far as his arm does.
      const k = smooth((s.t / s.ideal - 0.55) / 0.45);
      _bp1.copy(cx.rim);
      if (s.kind === "dunk") _bp1.y += 0.62 - k * 0.35;
      else _bp1.y += 0.7;
      const d = _bp1.sub(at);
      const l = d.length();
      if (l > 0.9) d.multiplyScalar(0.9 / l);
      at.addScaledVector(d, s.kind === "dunk" ? k : k * 0.4);
    }
    // (It comes to them over a beat from wherever it was, and they to it.)
    this.ballK = Math.min(1, this.ballK + dt / (cx.out ? 0.2 : arcadeMoves() && this.ballGap.length() > 1.5 ? clamp(this.ballGap.length() / 50, 0.06, 0.14) : 0.12));
    // (Handed to him from across the floor, at the line: it is just there.)
    // (The arcade way it goes along with his hands meanwhile, and is not left behind where he picked it up.)
    if (this.ballK < 1 && arcadeMoves()) {
      if (this.ballGap.length() < 24) at.addScaledVector(this.ballGap, 1 - smooth(this.ballK));
    } else if (this.ballK < 1 && this.ballWas.distanceTo(at) < 3) at.lerp(this.ballWas, 1 - smooth(this.ballK));
    this.clearOf(at, s ? null : cx.wall, dt);
    for (const h of [0, 1] as const)
      if (this.onBallK[h]! > 0.02) {
        const w = ath.bones[h ? BI.handn : BI.handp]!;
        w.getWorldPosition(this.pull[h]).negate();
        // (A hand still a long way off is on its way there by itself: pulled the rest of it in one go, the arm would snap.)
        const far = Math.abs(ath.palm(h, _bp1).distanceTo(at) - r);
        ath.hug(h, at, r, this.onBallK[h]! * (1 - smooth((far - 0.35 - this.kept.length()) / (grabs ? 6 : 1.1))));
        this.pull[h].add(w.getWorldPosition(_bn));
        this.pullK[h] = 1;
      }
    this.ballPos.copy(at);
    this.toLocal(this.ballPos, this.bl);
  }

  /** Puts the real body in the pose worked out above: recorded movement wherever the game doesn't need its own. */
  private embody(ath: Athlete, e: Ent, cx: RigCtx, dt: number, snap: boolean, vf: number, vl: number, low: boolean, ball: boolean, shot: number, clock: number, guard: boolean, live: boolean) {
    const { bones: b, drive: d, H } = this;
    const q = (i: number) => b[i]!.quaternion;
    d.hips.copy(q(B.hips));
    d.chest.copy(d.hips).multiply(q(B.chest));
    d.head.copy(d.chest).multiply(q(B.head));
    ([[B.armR, B.legR], [B.armL, B.legL]] as const).forEach(([a, l], i) => {
      d.arm[i]!.copy(d.chest).multiply(q(a));
      d.fore[i]!.copy(d.arm[i]!).multiply(q(a + 1));
      d.hand[i]!.copy(d.fore[i]!).multiply(q(a + 2));
      d.thigh[i]!.copy(d.hips).multiply(q(l));
      d.shin[i]!.copy(d.thigh[i]!).multiply(q(l + 1));
      d.foot[i]!.copy(d.shin[i]!).multiply(q(l + 2));
    });
    d.at.copy(b[B.hips]!.position).divideScalar(H);
    d.at.y -= 0.004;
    const own = 1 - this.mw;
    const s = e.shot;
    const whole = this.whole(ath, e, cx, dt);
    d.body = d.legs = own;
    d.look = 0.9;
    d.arms[0] = 1 - this.armR * this.mw;
    d.arms[1] = 1 - this.armL * this.mw;
    d.reach[0]!.copy(_mR).divideScalar(H);
    d.reach[1]!.copy(_mL).divideScalar(H);
    d.reachK[0] = d.arms[0]!;
    d.reachK[1] = d.arms[1]!;
    if (whole) {
      d.body = d.legs = d.arms[0] = d.arms[1] = d.reachK[0] = d.reachK[1] = 0;
      d.look = this.fell?.id.startsWith("pf_") ? 0.1 : s || this.fell ? 0.35 : ath.playing && /^[eg]_/.test(ath.playing) ? 0.25 : 0.9;
    }
    this.wholeK = whole ? 1 : snap ? 0 : Math.max(0, this.wholeK - dt / 0.4);
    if (!whole && this.wholeK > 0) {
      const k = 1 - smooth(this.wholeK);
      d.body *= k;
      d.legs *= k;
      for (const i of [0, 1] as const) {
        d.arms[i] = d.arms[i]! * k;
        d.reachK[i] = d.reachK[i]! * k;
      }
    }
    const busy = ball ? (ath.flight < 0 ? (ath.hand > 0 ? 1 : 0) : -1) : -1;
    const g = whole ? ath.holding() : null;
    for (const i of [0, 1] as const) ath.shape[i] = this.grips !== null ? (this.grips ? "ball" : "open") : g ? (g[i] > 0.3 ? "ball" : "open") : this.roars && !cx.has && this.up <= 0.05 && e.jump <= 0 && (!ath.playing || /^[xdlkg]_/.test(ath.playing)) ? "fist" : whole && ath.playing && handsOf(ath.playing) ? handsOf(ath.playing)! : cx.dead && !cx.has ? "easy" : busy === i || (cx.has && !ball) ? "ball" : (low && vf < 7) || e.jump > 0 || e.hands > 0 || cx.incoming >= 0 ? "open" : vf > 11 && !ball ? "fist" : "easy";
    ath.ballBeat = this.drib;
    const mv = this.moveOn(ath, e, ball, dt);
    const act = arcadeMoves() ? this.postActs.step(e, dt) : null;
    if (act && !cx.has && !cx.dead && here(act, "nba")) ath.play(act as Move, (infoOf(act as Move).n - 1) / 30, { in: 0.1, out: 0.2, top: true, mirror: this.toLocal(cx.ball, _bp1).x > 0 });
    // Nobody on a basketball floor stands up straight while the ball is live.
    const v = Math.hypot(vf, vl);
    this.going = v;
    ath.sink = s || this.up > 0.05 || e.stun > 0 ? 0 : ball ? 0.016 + mv + 0.012 * (1 - clamp(v / 14, 0, 1)) : guard && !cx.dead ? 0.012 : live && !cx.dead ? 0.022 * clamp(v / 4, 0, 1) * (1 - clamp(v / 15, 0, 1)) + 0.006 : 0.004;
    // (Drawn aside, he walks there.)
    const vx = this.aside.vx + (this.rooted?.vx ?? 0), vz = this.aside.vz + (this.rooted?.vz ?? 0);
    // (One on one: hands on his hips, he walks along with his man like that. In a hurry he runs like everybody.)
    const upright = !!cx.habit?.tall && cx.onBall && !cx.dead && e.stun <= 0;
    ath.move({ dt, vf: (vf + vx * this.sin + vz * this.cos) / H, vl: (vl + vx * this.cos - vz * this.sin) / H, af: this.acf / H, al: this.acr / H, low: low && !cx.dead && !upright, ball, hoops: true, ...(arcadeMoves() ? { ...this.standing(e, cx, guard, v), ...(cx.carry ? { stand: ready<Move>("i_tall", "nba") } : {}), ...(upright ? { stand: ready<Move>(cx.habit!.guard!, "nba") } : {}), ...(cx.dead && !cx.atLine && !cx.has && !cx.out && v < 7 && onHips(e.pl.id) ? { stand: ready<Move>("i_hips", "nba") } : {}) } : { stand: stanceOf(e.pl.id, !!cx.dead, cx.stop ?? 0) }), ...(arcadeMoves() ? { gait: this.walks || this.running(e, cx, v, dt) } : {}), ...(ball && arcadeMoves() ? { handle: this.handleNow(cx.habit?.handle ?? (cx.show ? showOf : handleOf)(e.pl.id, cx.n ?? 0)) } : {}), snap, clock, seed: (this.hsh % 97) / 97, turn: this.toTurn, rate: 11, ...(ball ? { safe: this.side > 0 ? -1 : 1 } : {}), ...(arcadeMoves() && !cx.dead ? postLoops(e, ball, this.leansLeft(e, cx)) : null) });
    // (Going behind his back, or into a windmill, an arm really does go that fast: only the way in and out is eased.)
    this.inFinish = whole && s && this.now && !this.rimHold ? this.inFinish + dt : 0;
    ath.soft = !(arcadeMoves() ? this.trick?.clip : OVER.has(this.trick?.clip ?? "")) && this.inFinish < 0.1;
    ath.turning = !!this.fell || (ath.playing as string | null) === "g_fence" || this.inFinish > (this.now?.id.startsWith("l_spin") ? 0 : 0.1);
    ath.finish(d, dt, snap);
    if (this.leaned.on) leanOver(this.root, ath.bones, this.leaned.back, this.leaned.side, H);
    this.knee(ath, dt, snap || !s);
    this.shrug(ath, e, cx, dt, snap);
    if (!cx.has) this.ballWas.copy((arcadeMoves() && cx.shown) || cx.ball);
    else if (ball || !whole) this.ballWas.copy(this.ballPos);
    if (!whole || !cx.has) this.stick.set(0, 0, 0);
    if (!cx.has || snap) this.kept.set(0, 0, 0);
    if (!whole || !cx.has) this.onBallK[0] = this.onBallK[1] = this.ballK = 0;
    if (snap || this.seen.distanceTo(cx.ball) > 14) this.seen.copy(cx.ball);
    else this.seen.lerp(cx.ball, 1 - Math.exp(-dt * 13));
    this.toBall(ath, e, cx, dt);
    for (const h of [0, 1] as const)
      if (!cx.has && this.pullK[h]! > 0) {
        this.pullK[h] = snap ? 0 : Math.max(0, this.pullK[h]! - dt / 0.22);
        if (this.pullK[h]! > 0) ath.stretch(h, ath.bones[h ? BI.handn : BI.handp]!.getWorldPosition(_bp2).addScaledVector(this.pull[h], smooth(this.pullK[h]!)), 1);
      }
    // (Into a wind-up from a hand down at the floor, or out of one into the move: the arm swings there, it doesn't snap.)
    this.softT = Math.max(0, this.softT - dt);
    const w = 20 - 9 * smooth(this.softT / 0.12);
    // (Straight up again out of a rebound or a high catch, or into the steps: his arms come from where they are. Long over before he lets go.)
    const up = arcadeMoves() && ((!!s && s.kind === "layup" && s.rel < 0 && s.t < 16) || /^c_(snag|high)/.test(ath.playing ?? ""));
    if (ball) {
      ath.flow(dt, snap, undefined, w);
      this.ballPos.sub(this.kept);
      this.realBall(ath, dt);
      // (On its way out of a wind-up, or across in front of him: the same, and the hand it is in goes with it.)
      this.clearOf(this.ballPos, cx.wall, dt);
      if (this.kept.lengthSq() > 1e-4) {
        const h = ath.hand > 0 ? 1 : 0;
        if (ath.palm(h, _bp1).distanceTo(this.ballPos) < CT.ballR + 1.2) ath.stretch(h, ath.bones[h ? BI.handn : BI.handp]!.getWorldPosition(_bp2).add(this.kept), 1);
        this.toLocal(this.ballPos, this.bl);
      }
      // (Picked up out of a dribble it starts from where it was seen last.)
      if (arcadeMoves()) this.ballWas.copy(this.ballPos);
    } else if (whole && cx.has) this.holdBall(ath, e, cx, dt);
    else if (whole && this.now && this.up > 0.05 && (this.rimHold || (s?.kind === "dunk" && s.rel >= 0))) {
      // His hand is on the rim for a moment before he lets go of it, or for as long as he hangs there.
      const g = this.rimHold;
      const f = this.now;
      const k = g ? 1 - smooth((g.t - g.T) / 0.34) : smooth((s!.t - s!.rel) / 5) * (1 - smooth((s!.t - s!.rel - 6) / 8));
      // (With his back to it his left hand is on the other side.)
      const x = f.id === "d_rev" ? -0.4 : 0.4;
      for (const i of [0, 1] as const) if (f.both || i === (f.mirror ? 0 : 1)) ath.stretch(i, _bp2.copy(cx.rim).addScaledVector(_bn.set(this.cos, 0, -this.sin), f.both ? (i ? -x : x) : 0), k);
    }
    // (Last of all: whatever has just been asked of his hands, they get there with some weight.)
    if (arcadeMoves() && !ball && whole && cx.has && this.onBallK[0]! + this.onBallK[1]! > 0.05) {
      // The ball goes with them.
      const by = _bs.set(0, 0, 0);
      for (const h of [0, 1] as const) by.addScaledVector(ath.palm(h, _bp1), -this.ballW[h]!);
      ath.flow(dt, snap, [this.onBallK[0]! > 0.3, this.onBallK[1]! > 0.3], w);
      ath.unwhip(up && !snap, dt);
      for (const h of [0, 1] as const) by.addScaledVector(ath.palm(h, _bp1), this.ballW[h]!);
      this.ballPos.add(by);
      // And lies on the nearer palm, whatever is still between them.
      let near = 9;
      for (const h of [0, 1] as const) {
        if (this.ballW[h]! < 0.3) continue;
        const to = ath.palm(h, _bp1, _bn).addScaledVector(_bn, CT.ballR).sub(this.ballPos);
        if (to.length() < near) [near] = [to.length(), _bs2.copy(to)];
      }
      this.stick.lerp(near < 0.7 ? _bs2 : _bs2.set(0, 0, 0), 1 - Math.exp(-dt * 30));
      this.ballPos.addScaledVector(this.stick, smooth(this.ballK));
      this.heldAt.copy(this.ballPos);
      this.toLocal(this.ballPos, this.bl);
    } else if (!ball) (ath.flow(dt, snap), ath.unwhip(up && !snap, dt));
    else ath.unwhip(false, dt);
    this.keepOff(ath, cx);
    if (arcadeMoves()) this.offNet(ath, cx, dt, snap);
    if (arcadeMoves()) this.steady(ath, cx, dt, snap);
    this.watch(ath, e, cx, dt, snap);
    if (snap) ath.followHead(false, 0);
    else ath.followHead(arcadeMoves() && !!s && s.kind === "layup", dt);
  }
  /** Seconds since he let go of the rim; -1: he hasn't been on it. */
  private netT = -1;
  /** Falling from the rim his hands and forearms stay out of the net (off-net.ts). */
  private offNet(ath: Athlete, cx: RigCtx, dt: number, snap: boolean) {
    const g = this.rimHold;
    // (His fingers open just before he drops, or the first of the way they would go with him.)
    if (snap || (g && g.t < g.T - NET.before)) return void (this.netT = snap ? -1 : 0);
    if (this.netT < 0) return;
    this.netT += dt;
    if (this.netT > 0.9 || cx.has) return void (this.netT = this.netT > 0.9 ? -1 : this.netT);
    const chest = this.chestAt(_bs);
    const [tx, tz] = [chest.x - cx.rim.x, chest.z - cx.rim.z];
    const l = Math.hypot(tx, tz);
    if (l < 0.2) return;
    const k = letGo(this.netT);
    for (const h of [0, 1] as const) {
      // (Toward him and out to that arm's side, or it would come down on his face.)
      const out = h ? -NET.side : NET.side, sx = tx / l + this.cos * out, sz = tz / l - this.sin * out, n = Math.hypot(sx, sz) || 1, ux = sx / n, uz = sz / n;
      const hand = ath.bones[h ? BI.handn : BI.handp]!.getWorldPosition(_bp2), fore = ath.bones[h ? BI.foren : BI.forep]!.getWorldPosition(_bn), palm = ath.palm(h, _bp1);
      const by = Math.max(clears(palm.x - cx.rim.x, palm.z - cx.rim.z, cx.rim.y - palm.y, ux, uz), clears((hand.x + fore.x) / 2 - cx.rim.x, (hand.z + fore.z) / 2 - cx.rim.z, cx.rim.y - (hand.y + fore.y) / 2, ux, uz)) * k;
      if (by > 0.01) ath.stretch(h, _bp1.set(hand.x + ux * by, hand.y, hand.z + uz * by), 1);
    }
  }
  private watchK = 0;
  /** A ball up at the board that is about to be his: he watches it all the way into his hands. (A head that only turns with the rest of him stops forty
   *  degrees short of a ball that high and that near.) Neck and head share it, as far as a neck goes. */
  private watch(ath: Athlete, e: Ent, cx: RigCtx, dt: number, snap: boolean) {
    const on = ath.playing ?? "", ball = cx.has ? this.ballPos : (cx.shown ?? cx.ball), head = ath.bones[BI.head]!, neck = ath.bones[BI.neck]!;
    const from = head.getWorldPosition(_bp1), d = _bp2.copy(ball).sub(from), l = d.length();
    const his = cx.has ? this.grab > 0.3 : (!!cx.lob && cx.incoming > 0) || /^(p_glass|c_lob)/.test(on) || (cx.ballState === "loose" && ball.y > 0.8 * this.H && Math.hypot(d.x, d.z) < 14);
    const want = arcadeMoves() && his && !e.shot && e.stun <= 0 && !cx.dead && l > 0.5 ? 1 : 0;
    this.watchK = snap ? want : lerp(this.watchK, want, 1 - Math.exp(-dt * (want ? 14 : 8)));
    if (this.watchK < 0.02 || l < 0.5) return;
    d.divideScalar(l);
    // (No further round than this from where his chest is turned.)
    const chest = _bn.set(0, 0, 1).applyQuaternion(ath.bones[BI.chest]!.getWorldQuaternion(_wq)), off = chest.angleTo(d);
    if (off > NECK) d.lerp(chest, 1 - NECK / off).normalize();
    const now = _bs.set(0, 0, 1).applyQuaternion(head.getWorldQuaternion(_wq));
    _wt.setFromUnitVectors(now, d);
    for (const [b, k] of [[neck, 0.4], [head, 1]] as const) {
      // (What the neck has done the head needn't do again.)
      if (b === head) _wt.setFromUnitVectors(now.set(0, 0, 1).applyQuaternion(head.getWorldQuaternion(_wq)), d);
      const part = _wp.identity().slerp(_wt, b === head ? (this.watchK * 0.6) / (1 - 0.4 * this.watchK) : k * this.watchK);
      b.parent!.getWorldQuaternion(_wq);
      b.quaternion.premultiply(_wr.copy(_wq).invert().multiply(part).multiply(_wq));
      b.updateWorldMatrix(false, true);
    }
  }

  /** Seconds he has been in a dunk or layup. */
  private inFinish = 0;
  private digK = 0;
  private upK = 0;
  /** Which arm does it (0 his left). It never changes while the arm is out, or the hand would jump across him. */
  private digS: 0 | 1 = 0;
  private upS: 0 | 1 = 0;
  /** The small things nobody asks for: a hand poking at the dribble, a hand in the lane, a hand up for the ball. */
  private small(ath: Athlete, e: Ent, cx: RigCtx, dt: number, sp: number) {
    const idle = !ath.playing && !cx.dead && !e.shot && e.stun <= 0 && e.jump <= 0 && this.up < 0.05 && !this.bit && cx.incoming < 0 && e.hands <= 0;
    let dig = 0;
    let up = 0;
    const d = _bp1.copy(cx.ball).sub(this.root.position);
    const flat = Math.hypot(d.x, d.z);
    const beat = clock01(cx.clock * 0.55 + (this.hsh % 100) / 100);
    if (idle && cx.guard && cx.ballState === "held") {
      // On the ball he jabs at it now and then; a man near it shows a hand.
      if (cx.onBall) dig = flat < 5.5 ? 0.35 + 0.65 * smooth((Math.sin(beat * TAU) - 0.35) / 0.5) : 0;
      else if (flat < 10) dig = 0.5 * smooth((10 - flat) / 3);
    } else if (idle && !cx.guard && !cx.has && cx.ballState === "held" && sp < 5 && flat > 9 && flat < 40) {
      // Ready for it: every so often a hand goes up.
      up = beat > 0.72 && beat < 0.93 && this.hsh % 3 !== 0 ? 1 : 0;
    }
    this.digK += (dig - this.digK) * (1 - Math.exp(-dt * 10));
    // (Up and down at an even pace, eased at both ends: an arm has weight.)
    this.upK = clamp(this.upK + clamp(up - this.upK, -dt / 0.4, dt / 0.4), 0, 1);
    const lx = d.x * this.cos - d.z * this.sin;
    if (this.digK < 0.04) this.digS = lx > 0 ? 0 : 1;
    if (this.upK < 0.01) this.upS = lx > 0 ? 0 : 1;
    // (Started again from the other side: the first arm goes down before the second comes up.)
    if (this.digS !== (lx > 0 ? 0 : 1) && Math.abs(lx) > 0.8) this.digK *= Math.exp(-dt * 16);
    if (this.digK > 0.03) ath.stretch(this.digS, _bp2.copy(this.seen).setY(Math.max(1.6, this.seen.y)), this.digK * 0.9);
    if (this.upK > 0.01) ath.stretch(this.upS, _bp2.set((this.upS ? -1 : 1) * 0.15 * this.H, 1.12 * this.H, 0.12 * this.H).applyMatrix4(this.root.matrixWorld), smooth(this.upK) * 0.95);
  }

  // ── dribble moves, as the real body does them ───────────────────────────────
  private trick: { k: string; t: number; T: number; hand: number; sent: boolean; clip?: Move } | null = null;
  /** How far the ball is off where the move he is playing has it (his body is never exactly the one it was made on). */
  private readonly ballOff = new THREE.Vector3();
  private lastMv = 0;
  /** The standing dribble he is on, and what is shown for it: asked for once, so it doesn't change half way when its pack comes. */
  private handle = ["", ""];
  /** The man he leans on has the ball in his left hand (they both face the same way). */
  private onLeft = false;
  private leansLeft(e: Ent, cx: RigCtx) {
    if (postStance(e) !== "backed") return false;
    const x = this.toLocal(cx.shown ?? cx.ball, _bp1).x;
    if (Math.abs(x) > 0.45) this.onLeft = x > 0;
    return this.onLeft;
  }
  private readonly postActs = new PostActs();
  private handleNow(id: string) {
    if (id !== this.handle[0]) this.handle = [id, ready(id, "nba")];
    return this.handle[1]!;
  }
  /** The step the game called his last dribble move on, which one it was, whose hand the ball is in during it, and if it is on the floor. */
  movedAt = 0;
  private lastMove = "";
  private inHand: 0 | 1 = 1;
  private lowBall = false;
  /** Arcade: he is shouting about what he just did, with his hands shut (play-faces.ts). */
  roars = false;
  /** Feel B (FEEL.md), Park only: where the thumb of the one who plays him points, or null (off, and everybody else). */
  thumb: readonly [number, number] | null = null;
  private readonly felt = new Feel();
  /** Feel B: he makes something of every three, and nothing cuts it off. How many he has made. */
  proud = false;
  private threes = -1;
  /** His three has dropped (the court says so, in that very picture). False: not in this feel, or he can't. */
  dropped(perfect: boolean, id: string): boolean {
    // (Each man begins with another one.)
    if (this.threes < 0) this.threes = [...id].reduce((n, c) => n + c.charCodeAt(0), 0);
    const m = threeOf(this.threes, perfect);
    if (!this.proud || !this.ath || !arcadeMoves() || !here(m, "nba")) return false;
    this.threes++;
    this.bit = null;
    this.ath.play(m as Move, (infoOf(m as Move).n - 1) / 30, { in: 0.08, out: 0.2, top: true, mirror: !this.righty });
    return true;
  }
  /** Backing down: he drops a shoulder into his man, or (`takes`) that is him. Both from just before it lands: the game has said so already. */
  shoulder(takes: boolean) {
    const ath = this.ath;
    const id = takes ? "ps_give" : "ps_bump";
    if (!ath || !arcadeMoves() || !here(id, "nba") || this.trick || this.now || (ath.playing && (ath.playing as string) !== id)) return;
    const n = infoOf(id as Move).n - 1, from = 3 / n, T = ((n - 3) / 30) * (takes ? 0.8 : 1);
    if (!takes) {
      this.trick = { k: "shoulder", t: 0, T, hand: ath.hand, sent: false, clip: id as Move };
      this.inHand = ath.hand > 0 ? 1 : 0;
      this.lowBall = false;
      this.ballOff.set(0, 0, 0);
      this.heldK = 0;
    }
    ath.play(id as Move, T, { from, in: 0.07, out: 0.14, top: true, mirror: takes ? this.onLeft : ath.hand < 0 });
  }
  /** Starts and runs the move he is in; what it returns is how much lower he gets for it. */
  private moveOn(ath: Athlete, e: Ent, ball: boolean, dt: number): number {
    const kind = MOVES[e.mk] ?? "cross";
    if (ball && e.mv > this.lastMv) {
      const T = e.mv / 60;
      this.trick = { k: kind, t: 0, T: Math.max(0.42, T + 0.18), hand: ath.hand, sent: false };
      // Which way he is going against the hand he has it in: a crossover needs the ball on the other side.
      const across = (ath.hand > 0 ? 1 : -1) * this.side > 0;
      // (The arcade has several of each, made whole: handle.ts.)
      const arc = arcadeMoves() ? dribbleOf(kind, across, e.pl.id, this.movedAt, this.lastMove, this.sk) : null;
      if (arc) this.lastMove = arc;
      const off = kind === "spin" && arcadeMoves() && this.postActs.fresh && here("ps_drop", "nba");
      const round = off ? (this.postActs.round(e, ath.hand > 0 ? 1 : -1) as Move) : null;
      const own = round ?? (arc ? ready<Move>(arc, "nba") : kind === "behind" ? "m_behind" : kind === "inout" || (kind === "cross" && !across) ? "m_inout" : kind === "hesi" ? "m_hesi" : kind === "back" ? "m_back" : null);
      if (own) {
        // Made whole, ball and all (scripts/athlete/anim/acts.py), over whatever his feet are doing.
        this.trick.clip = own;
        this.trick.T = arc || round ? (infoOf(own).n - 1) / 30 / 1.12 : Math.max(0.5, Math.min(0.68, T + 0.24));
        this.inHand = ath.hand > 0 ? 1 : 0;
        this.lowBall = false;
        this.ballOff.set(0, 0, 0);
        this.heldK = ath.playing?.startsWith("t_") ? 1 : 0;
        ath.play(own, this.trick.T, { in: this.heldK ? 0.17 : 0.1, out: 0.14, top: true, mirror: ath.hand < 0 });
      } else if (kind === "between") ath.dribbleMove("between", 0.5);
      else if (kind === "cross") {
        ath.dribbleMove("cross", 0.42);
      } else if (kind === "spin") {
        ath.play("spin", 0.56, { in: 0.06, out: 0.14, mirror: ath.hand < 0 });
        this.trick.T = 0.56;
      }
    }
    this.lastMv = e.mv;
    if (this.thumb && arcadeMoves() && ball) {
      const f = this.felt.step(this.thumb, [e.vx, e.vy], ath.hand > 0, dt);
      // (Never over a move he asked for, a wind-up or a shot.)
      if (f && e.mv <= 0 && !e.shot && (!this.trick || this.trick.k === "feel") && (!ath.playing || ath.playing.startsWith("m_f")) && here(f, "nba")) {
        this.trick = { k: "feel", t: 0, T: (infoOf(f as Move).n - 1) / 30, hand: ath.hand, sent: false, clip: f as Move };
        this.inHand = ath.hand > 0 ? 1 : 0;
        this.lowBall = false;
        this.ballOff.set(0, 0, 0);
        this.heldK = 0;
        ath.play(f as Move, this.trick.T, { in: 0.05, out: 0.12, top: true, mirror: ath.hand < 0 });
      }
    }
    const m = this.trick;
    if (!m) return 0;
    m.t += dt;
    const u = m.t / m.T;
    if (u >= 1 || !ball) {
      this.trick = null;
      if (m.clip) {
        ath.takeBall(arcadeMoves() ? (this.inHand ? 1 : -1) : OVER.has(m.clip) ? -m.hand : m.hand);
        if (!ball && ath.playing === m.clip) ath.quit(0.12);
      }
      ath.tip[0] = ath.tip[1] = 0;
      if (!ball && ath.playing === "spin") ath.stop();
      return 0;
    }
    const w = Math.sin(Math.PI * u);
    ath.tip[0] = ath.tip[1] = 0;
    if (m.k === "feel") return 0.05 * w;
    if (m.clip) return 0.012 * w;
    if (m.k === "burst") {
      ath.tip[1] = 0;
      return 0.05 * w;
    }
    return 0.022 * w;
  }
  /** How far too high the ball left his hand and how high that was, and how much of it may be left. */
  private readonly offFrom = new THREE.Vector2();
  private offLeft = 1;
  /** The hand on its way to the ball, and how much. */
  private meet: 0 | 1 = 0;
  private meetK = 0;
  /** His arms are a few pictures behind the move they are in. The hand the ball comes to next sets off for that spot in time, so that it is there when
   *  the ball is, and it isn't the ball that has to come over to it. */
  private meets(ath: Athlete, h: number, at: THREE.Vector3, dt: number) {
    const next = h < 0 ? ath.nextHand(6, _bp3) : null;
    if (next) {
      this.meet = next.h;
      this.meetK = Math.max(this.meetK, 1 - next.left / 6);
      this.root.localToWorld(_bp3.multiplyScalar(this.H));
    } else {
      this.meetK = h === this.meet ? Math.max(0, this.meetK - dt / 0.16) : 0;
      _bp3.copy(at);
    }
    if (this.meetK < 0.02) return;
    // (His palm with the ball on it, not his wrist.)
    const wrist = ath.bones[this.meet ? BI.handn : BI.handp]!.getWorldPosition(_bs2);
    wrist.sub(ath.palm(this.meet, _bp2, _bn).addScaledVector(_bn, CT.ballR));
    ath.stretch(this.meet, _bp3.add(wrist), smooth(this.meetK));
  }
  /** The ball off a real dribbler's hand (athlete.ts keeps track of it), or where the move he is doing has it. */
  private realBall(ath: Athlete, dt: number) {
    const m = this.trick;
    const u = m ? m.t / m.T : 0;
    if (m?.clip && ath.playing === m.clip && ath.ballIn(_bp1)) {
      const at = this.root.localToWorld(_bp1.multiplyScalar(this.H));
      if (arcadeMoves()) {
        // Whoever's hand the move says it is in has it on his palm; in between it goes its own way, easing over to where he really is.
        const g = ath.holding();
        const h = g && g[1] > 0.5 ? 1 : g && g[0] > 0.5 ? 0 : -1;
        this.meets(ath, h, at, dt);
        if (h >= 0) {
          this.inHand = h as 0 | 1;
          this.offFrom.set(0, at.y);
          this.offLeft = 1;
          const to = ath.palm(this.inHand, _bp2, _bn).addScaledVector(_bn, CT.ballR).sub(at);
          this.ballOff.lerp(to, this.heldK > 0 ? 1 : 1 - Math.exp(-dt * (this.ballOff.distanceTo(to) < 0.12 ? 90 : 32)));
          this.offFrom.x = this.ballOff.y;
        } else {
          this.ballOff.multiplyScalar(Math.exp(-dt * 7));
          // (Let go of a bit too high or low, it is right by the time it is down: a dribble turns on the floor, not a foot above it.)
          this.offLeft = Math.min(this.offLeft, clamp((at.y - CT.ballR) / Math.max(0.3, this.offFrom.y - CT.ballR), 0, 1));
          const most = Math.abs(this.offFrom.x) * this.offLeft;
          this.ballOff.y = clamp(this.ballOff.y, -most, most);
        }
        at.add(this.ballOff);
        at.y = Math.max(at.y, CT.ballR);
        const low = at.y < CT.ballR + 0.18;
        if (low && !this.lowBall && h < 0) this.bounces++;
        this.lowBall = low;
        if (this.heldK > 0) {
          // Straight out of a wind-up: from where it was in his hand, and never by way of the floor.
          if (this.heldK === 1) this.heldGap.copy(this.heldAt).sub(at);
          this.ballPos.copy(at).addScaledVector(this.heldGap, smooth(this.heldK));
          this.heldK = Math.max(0, this.heldK - dt / 0.1);
          this.toLocal(this.ballPos, this.bl);
          return;
        }
        this.ballPos.lerp(at, Math.max(smooth(this.dribK), smooth(u / 0.12)));
        this.toLocal(this.ballPos, this.bl);
        return;
      }
      const [, off, floor, land] = marksOf(m.clip);
      const f = u * (infoOf(m.clip).n - 1);
      const palm = (h: 0 | 1) => ath.palm(h, _bp2, _bn).addScaledVector(_bn, CT.ballR).sub(at);
      const first = m.hand > 0 ? 1 : 0;
      const last = OVER.has(m.clip) ? (first ? 0 : 1) : first;
      // On his palm while he has it; on its own way down and up between, ending at the palm that takes it.
      if (f <= off || f >= land) this.ballOff.copy(palm(f <= off ? first : last));
      else if (f < floor) this.ballOff.multiplyScalar(Math.max(0, 1 - (dt * (infoOf(m.clip).n - 1)) / m.T / Math.max(0.5, floor - f)));
      else this.ballOff.copy(palm(last)).multiplyScalar(((f - floor) / (land - floor)) ** 2);
      // (The picture nearest the floor, for the sound.)
      if (!m.sent && f + (dt * (infoOf(m.clip).n - 1)) / m.T / 2 >= floor) {
        m.sent = true;
        this.bounces++;
      }
      at.add(this.ballOff);
      at.y = Math.max(at.y, CT.ballR);
      this.ballPos.lerp(at, Math.max(smooth(this.dribK), smooth(u / 0.15)));
      this.toLocal(this.ballPos, this.bl);
      return;
    }
    const hold = !!m && m.k === "spin" && u < 0.72;
    if (ath.dribble(dt, CT.ballR, _bp1, hold && ath.flight < 0)) this.bounces++;
    // Straight out of a catch it finds his hand over a beat.
    this.ballPos.lerp(_bp1, smooth(this.dribK));
    this.toLocal(this.ballPos, this.bl);
  }

  /** Where one of his hands is right now (scene coordinates). */
  handAt(out: THREE.Vector3, right = true) {
    if (this.ath) return this.ath.bones[right ? BI.handp : BI.handn]!.getWorldPosition(out);
    return this.bones[right ? B.handR : B.handL]!.getWorldPosition(out);
  }

  /** `st`: Career's chosen way of doing it (a pass thrown one-handed, without looking, or behind the back). */
  /** Something he feels about it, unless he is busy with something of his own. */
  feel(id: Move, wait: number, n: number) {
    if (!arcadeMoves() || this.bit || this.ath?.playing) return;
    this.act("cheer", undefined, id, n);
    this.bit!.t = -wait;
  }
  private fell: (Fall & { mirror: boolean; /** The game isn't holding him: he goes when he likes. */ free: boolean; /** Only in the picture, for as long as the ball is dead. */ laid?: boolean }) | null = null;
  private fellLast = "";
  /** He lies there, in the picture alone, or is on his way back from it. */
  get laid() {
    return !!this.fell?.laid || this.rooted?.hold !== undefined;
  }
  /** He is going up over somebody: how long since they met (−1 = he isn't), and which knee goes into him (0 left, 1 right). */
  private hitT = -1;
  private hitLeg: 0 | 1 = 1;
  hits(at?: THREE.Vector3) {
    if (!this.ath || !arcadeMoves()) return;
    this.hitT = 0;
    this.hitLeg = at && this.toLocal(at, _bp1).x > 0 ? 0 : 1;
  }
  /** He has broken somebody: a look down at him, and now and then a palm turned up. Gone the moment he does anything else. */
  private admire: { at: THREE.Vector3; t: number; palm: boolean; k: number } | null = null;
  private readonly admireAt = new THREE.Vector3();
  admires(at: THREE.Vector3, n: number) {
    if (this.ath && arcadeMoves()) this.admire = { at, t: 0, palm: roll("shrug", this.who, n) < 0.6, k: 0 };
  }
  private shrug(ath: Athlete, e: Ent, cx: RigCtx, dt: number, snap: boolean) {
    const a = this.admire;
    if (!a) return;
    a.t += dt;
    // (A third of a second, from the end of the move that did it. The ball stays in the other hand.)
    const busy = !cx.has || !!e.shot || e.mv > 0 || !!cx.tell || this.going > 8;
    const want = !busy && a.t < 0.62 ? 1 : 0;
    a.k += (want - a.k) * (1 - Math.exp(-(want ? 14 : 20) * dt));
    if (snap || (a.t > 0.1 && a.t > (busy ? 0.35 : 0.62) && a.k < 0.02)) {
      this.admire = null;
      return;
    }
    if (!a.palm || a.k < 0.01) return;
    // His free arm: out from his side, forearm up in front of him, palm to the ceiling.
    const s = ath.hand > 0 ? "p" : "n";
    const x = s === "p" ? 1 : -1;
    const left = _bp1.set(this.cos, 0, -this.sin);
    const ahead = _bp2.set(this.sin, 0, this.cos);
    for (const [part, axis, turn] of [["arm", ahead, 0.45 * x], ["fore", left, -0.7], ["hand", ahead, -0.9 * x]] as const) {
      const bone = ath.bones[BONE_AT[part + s]!]!;
      bone.parent!.updateWorldMatrix(true, false);
      bone.parent!.getWorldQuaternion(_kq);
      _kq2.copy(_kq).invert().multiply(_kq3.setFromAxisAngle(axis, turn * a.k)).multiply(_kq);
      bone.quaternion.premultiply(_kq2);
    }
  }
  /** That knee up and into him, the other leg out behind: over whatever the dunk has his legs do, and gone before he comes down. */
  private knee(ath: Athlete, dt: number, over: boolean) {
    if (this.hitT < 0) return;
    this.hitT += dt;
    const k = smooth(this.hitT / 0.09) * (1 - smooth((this.hitT - 0.2) / 0.22));
    if (over || this.hitT > 0.42) {
      this.hitT = -1;
      return;
    }
    const left = _bp1.set(this.cos, 0, -this.sin);
    for (const [leg, a] of [[this.hitLeg, -0.75], [1 - this.hitLeg, 0.35]] as const)
      for (const [part, turn] of [["thigh", a], ["shin", a < 0 ? 0.95 : 0.45]] as const) {
        const bone = ath.bones[BONE_AT[`${part}${leg ? "n" : "p"}`]!]!;
        bone.parent!.updateWorldMatrix(true, false);
        bone.parent!.getWorldQuaternion(_kq);
        // (Turned about the line from his right to his left, whichever way he is lying.)
        _kq2.copy(_kq).invert().multiply(_kq3.setFromAxisAngle(left, turn * k)).multiply(_kq);
        bone.quaternion.premultiply(_kq2);
      }
  }
  private blew = 1;
  /** A lob got to him, and that was all. */
  blows() {
    this.blew = 0;
  }
  private who = "";
  private dropY = 0;
  /** He is put down (arcade: `down`): how, which way he slides on the scene's floor, and for how many steps in all. */
  fall(how: Falls, x: number, z: number, T: number, n: number, only = "") {
    if (!this.ath || !arcadeMoves()) return;
    const f = startFall(how, this.who, n, T, (x * this.cos - z * this.sin) / (Math.hypot(x, z) || 1), this.fellLast, only);
    this.fellLast = f.own;
    this.fell = { ...f, free: how === "braced" || how === "bounced" };
    this.rise = this.lying = null;
    this.bit = null;
    this.dropY = this.root.position.y;
  }
  /** Dunked on, and only in the picture (falls.ts `DUNKED`): he goes down where he is, away from the man who did it, while the game walks him to his spot. */
  laidOut(how: Falls, x: number, z: number, n: number) {
    if (!this.ath || !arcadeMoves() || this.fell) return;
    this.fall(how, x, z, DUNKED.T, n);
    if (!this.fell) return;
    Object.assign(this.fell, { free: true, laid: true });
    const l = Math.hypot(x, z) || 1, p = this.root.position;
    this.rooted = { x: p.x, z: p.z, yaw: this.yaw, t: 0, vx: 0, vz: 0, hold: DUNKED.T / 60, back: DUNKED.back, sx: (x / l) * DUNKED.slides, sz: (z / l) * DUNKED.slides };
    this.stuckAt.set(0, 0);
  }
  act(k: Bit, at?: THREE.Vector3, st?: string, n = 0) {
    if (k === "reach" || k === "swat") this.touched = st !== "miss" && st !== "short";
    this.bit = { k, t: 0, T: BIT_T[k], at: at ? at.clone() : null, st, n };
  }

  /** The scene before a game: one move of the catalogue, by name. A loop goes round until he is given another. */
  private part: { id: string; t: number; loop: number; from: number; waits: boolean } | null = null;
  scene(id: Move, o: { flip: boolean; top: boolean; in: number; from?: number; secs?: number }) {
    const { n, loop } = infoOf(id);
    // (Asked for as the shot was cut to, and again by its first moment.)
    if (this.part?.id === id && this.part.t < 0.12) return;
    this.part = { id, t: 0, loop: loop ? n / 30 : 0, from: o.from ?? 0, waits: !!loop && !o.top };
    this.ath?.play(id, loop ? 1 : (o.secs ?? (n - 1) / 30) * (1 - (o.from ?? 0)), { in: o.in, out: 0.25, top: o.top, mirror: o.flip, from: o.from ?? 0, hold: !!loop || id === "catch" || !!o.secs });
  }
  in(id: string) {
    return this.part?.id === id && this.ath?.playing === id;
  }
  /** Out of a scene he was told to hold to its end. */
  leaves() {
    if (this.part && this.ath?.playing === this.part.id) this.ath.quit(0.16);
    this.part = null;
  }
  /** It turns out there is nothing to be glad about: he lets it go. */
  sobers(what = /^ef?_/) {
    const on = this.ath?.playing;
    if (!on || !what.test(on)) return;
    this.ath!.quit(0.25);
    if (this.bit && /^(cheer|three|slam)$/.test(this.bit.k)) this.bit = null;
  }
  /** His feet are off the floor (arcade): nothing that wants them on it begins now. */
  get aloft() {
    return arcadeMoves() && this.up > 0.12;
  }
  /** His arms are where they belong at once, not on their way there. */
  settle() {
    this.fresh = true;
  }
  /** Somewhere else altogether from one picture to the next: no sliding there, and nothing he was in the middle of. */
  cut() {
    this.fresh = true;
    this.part = this.bit = null;
    this.ath?.stop();
  }

  /** Arcade rules: the shot he was on his way up for was only for show. */
  showed(n: number) {
    const go = !!this.now && /^l_/.test(this.now.id);
    this.now = null;
    this.act("show", undefined, go ? "go" : undefined, n);
  }

  /** Something every player does a little differently. */
  get flavor() {
    return this.hsh;
  }

  dispose() {
    this.gone = true;
    (this.mesh.skeleton as THREE.Skeleton).dispose();
    for (const o of this.own) (o.dispose(), emptied(o));
    if (this.hair) {
      this.hair.geometry.dispose();
      (this.hair.material as THREE.Material).dispose();
    }
  }
}
/** The frames a whole move is steered by: start, off the floor, ball gone, landed, end. */
const both = (a: number, b: number) => (a + b > 0 ? (2 * a * b) / (a + b) : 0);
/** From a to b in T, starting at speed v0 and ending at v1. */
function through(a: number, b: number, v0: number, v1: number, T: number, t: number) {
  const u = clamp(t / T, 0, 1);
  return a + (b - a) * u * u * (3 - 2 * u) + T * u * (1 - u) * (v0 * (1 - u) - v1 * u);
}
const _bs = new THREE.Vector3();
const _hv = new THREE.Vector3();
const _hh = new THREE.Vector3();
const _wq = new THREE.Quaternion(), _wt = new THREE.Quaternion(), _wp = new THREE.Quaternion(), _wr = new THREE.Quaternion();
/** How far round a head goes from where his chest is turned (radians). */
const NECK = 1.3;
const _kp = new THREE.Vector3();
const _bs2 = new THREE.Vector3();
/** What his hands are in a move: the pack's own word for it, or acts.ts. */
const handsOf = (id: Move) => HANDS[id] ?? (infoOf(id).hands as HandShape | undefined);
/** The dribble moves that end in his other hand. */
const OVER: ReadonlySet<string> = new Set(["m_behind", "m_cross", "m_between"]);
const marksOf = (id: Move) => infoOf(id).marks as readonly [number, number, number, number, number];
const _mix = new Float32Array(LOOPS.length);
const _mR = new THREE.Vector3();
const _mL = new THREE.Vector3();
const _nR = new THREE.Vector3();
const _nL = new THREE.Vector3();
const _fR = new THREE.Vector3();
const _fL = new THREE.Vector3();
const _hR = new THREE.Vector3();
const _hL = new THREE.Vector3();
const _pR = new THREE.Vector3();
const _pL = new THREE.Vector3();
const _bt = new THREE.Vector3();
const _bp1 = new THREE.Vector3();
const _kq = new THREE.Quaternion();
const _kq2 = new THREE.Quaternion();
const _kq3 = new THREE.Quaternion();
const BONE_AT: Readonly<Record<string, number>> = Object.fromEntries(BONES.map((b, i) => [b, i]));
const _bp2 = new THREE.Vector3();
const _bp3 = new THREE.Vector3();
const _bn = new THREE.Vector3();
const clock01 = (x: number) => x - Math.floor(x);
const _qp = new THREE.Quaternion();
const XA = new THREE.Vector3(1, 0, 0);
