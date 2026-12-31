/**
 * Rebuild NBA · Gameday — the 3D floor. It only READS the game (lib/rebuild/nba/play/sim.ts) and draws it: a
 * hardwood court, a real hoop, jointed players and the ball, in a practice gym. Nothing here decides anything.
 *
 * Floor feet map straight onto the scene: scene X = x − 25 (sideline to sideline), Y = up, Z = y (away from the
 * basket). The camera sits behind half court looking at the rim, so "up" on the screen is "toward the basket".
 *
 * Phone budget (the reason this is one file with shared geometry and materials): one shadow light, no
 * post-processing (unless the New picture is picked: picture.ts), textures painted once on a canvas, and the picture steps itself down when a phone can't keep up.
 * Colors in here are paint, not app theme, so they are fixed values (the same rule as canvas exports).
 */
import { CROWD_SAYS, gasps } from "@/lib/rebuild/crowd-says";
import { inPortions } from "@/lib/rebuild/start-load";
import { landing } from "@/lib/rebuild/nba/play/bigman";
import { upFor } from "./bench-ups";
import { HandsOff } from "./hands-off";
import { PlayFaces } from "./play-faces";
import { SceneFaces, type SceneLooks } from "./scene-faces";
import { courtRenderer, keepCourtSurface } from "./court-surface";
import { emptied } from "@/components/rebuild/gameday/let-go";
import * as THREE from "three";
import { EDGE } from "@/components/rebuild/athlete/edge";
import { finish } from "@/components/rebuild/athlete/finish";
import { sway } from "@/components/rebuild/athlete/sway";
import { holdPacks, packHeld, paintBack } from "../../glass";
import { FloorTouch } from "./floor-touch";
import { Beat } from "../../gameday/beat";
import { letGo } from "../../gameday/let-go";
import { downToo } from "./falls";
import { Finishes, roll } from "./finishes";
import { arcadeMoves, infoOf } from "@/components/rebuild/athlete/athlete";
import type { Move } from "@/components/rebuild/athlete/athlete-data";
import { Room } from "./room";
import { onFire } from "@/lib/rebuild/nba/play/arcade";
import { CutOff } from "./cutoff";
import { has, packsSoon } from "@/components/rebuild/athlete/packs";
import { celebrates } from "./acts";
import { beatenMan, endOf, feelOf, momentOf, floorFree } from "./acts2";
import { ComesIn } from "./comes-in";
import { habitBody } from "./habits";
import { boardAt, boardSwing, hardness, LET, offBoard } from "./off-board";
import { Duo } from "./duo";
import { Clear5 } from "./clear5";
import { nobodyToBox, STANCE } from "./rebound-stance";
import { type Ending, NightEnd } from "./night-end";
import { tunnel } from "./pregame/tunnel";
import { hornOf } from "./horn";
import { besideCard, parkEye } from "./park-end";
import { Landing } from "./landing";
import { TakeoverFloor, Trails } from "./takeover-floor";
import { TakeoverPics } from "./takeover-pics";
import { FirstDraw, hisOwn, shows } from "./takeover-ready";
import { sights } from "@/lib/rebuild/nba/play/takeovers";
import { owns } from "@/lib/rebuild/nba/play/takeovers/base";
import { PostPairs } from "./post-pairs";
import { Across, passOf, PASSES, Check, CHECK_GAP, CHECK_LONG, CHECK_SHORT, checkOf, showsOff, standAcross, talkOf, WalkOff, wayBack } from "./street";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { CORNER_Y, CT, clamp, lerp, smooth } from "@/lib/rebuild/nba/play/court";
import { Arena } from "./arena3d";
import { Fx } from "./fx3d";
import { newPicture } from "./look";
import { arenaEnv, Flames, Picture, WOOD_HEAD, WOOD_VERT } from "./picture";
import { alike, spareFor } from "@/lib/park/colors";
import { arcadeOn } from "@/lib/rebuild/arcade";
import type { ArcadeSet } from "./arcade-scene";
import { parkCourt } from "@/lib/park/court";
import { RUN } from "@/lib/park/game/rules";
import { STUNT } from "@/lib/rebuild/nba/play/stunts";
import type { TallCamera } from "./arcade-camera";
import { allOfIt, DOWN, leftBehind } from "./left-behind";
import { SwingHolds, wanted } from "./swing-holds";
import { six } from "./arcade-six";
import { houseSays } from "../../gameday/audio/house";
import { flowing } from "@/lib/rebuild/nba/play/flow";
import type { HoopShot, ShowCam } from "./pregame/basketball-show";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { hash, Rig, inkOfMan, type Bit, type RigCtx, type TeamLook } from "./player3d";
import { sayWorn } from "@/components/rebuild/athlete/arcade";

/** Career: the celebration sets a created player can pick (lib/career/nba/engine/anims.ts), as the rig's moments. */
/** How long a friend's call for the ball is shown on the others' screens, in steps (two seconds). */
export const CALL_SHOWN = 120;
const CELEBRATE: Record<string, Bit> = { flex: "slam", three: "three", pump: "cheer", shrug: "shrug", quiet: "quiet", point: "point", salute: "salute", rock: "rock" };
import { LIT_FOR, LIT_SEEN, litBy, litNow, type Lit } from "./comes-on";
import { realReady } from "./mocap";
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
/** The picture level this phone settled on last time (kept two weeks). */
const QUALITY_KEY = "bb-hoop-quality";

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
        if (b > a) {
          c.fillRect(px(x), py(a), Math.ceil(Math.min(bw, x1 - x) * PX), Math.ceil((b - a) * PX));
          // Grain: a streak or two down the board.
          if (rnd() < 0.6) {
            c.fillStyle = rnd() < 0.5 ? "rgba(120,70,24,0.13)" : "rgba(255,232,190,0.11)";
            c.fillRect(px(x) + rnd() * 3, py(a), 1, Math.ceil((b - a) * PX));
          }
        }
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
  boards(-0.01, 0, CT.w, FY1, [216, 163, 100]);
  // Outside the arc the wood is stained a shade deeper.
  {
    const a0 = Math.atan2(CORNER_Y - CT.rimY, CT.corner);
    c.save();
    c.beginPath();
    c.rect(px(0), py(0), CT.w * PX, FY1 * PX);
    c.moveTo(px(CT.rimX + CT.corner), py(0));
    c.lineTo(px(CT.rimX + CT.corner), py(CORNER_Y));
    c.arc(px(CT.rimX), py(CT.rimY), CT.arc * PX, a0, Math.PI - a0);
    c.lineTo(px(CT.rimX - CT.corner), py(0));
    c.closePath();
    c.fillStyle = "rgba(122,62,14,0.17)";
    c.fill("evenodd");
    c.restore();
  }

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

  // A stripe round the floor in the second color, and the apron's marks.
  c.strokeStyle = trimCss;
  c.globalAlpha = 0.9;
  c.lineWidth = 0.55 * PX;
  c.strokeRect(px(-0.9), py(-0.9), (CT.w + 1.8) * PX, (CT.len + 1.8) * PX);
  c.globalAlpha = 1;
  for (const [x, rot] of [[-5.2, -Math.PI / 2], [CT.w + 5.2, Math.PI / 2]] as const) {
    c.save();
    c.translate(px(x), py(30));
    c.rotate(rot);
    c.fillStyle = trimCss;
    c.globalAlpha = 0.85;
    c.font = `900 ${Math.round(2.6 * PX)}px ui-sans-serif, system-ui, sans-serif`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(x < 0 ? "BB SPORTS" : kit.city.toUpperCase(), 0, 0, 30 * PX);
    c.restore();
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

/** The ball's surface as heights: pebbles up, seams down. */
function paintBallBump(): HTMLCanvasElement {
  const cv = document.createElement("canvas");
  cv.width = 512;
  cv.height = 256;
  const c = cv.getContext("2d")!;
  c.fillStyle = "#808080";
  c.fillRect(0, 0, 512, 256);
  const rnd = paintRng(9);
  for (let i = 0; i < 9000; i++) {
    c.fillStyle = "rgba(255,255,255,0.4)";
    c.beginPath();
    c.arc(rnd() * 512, rnd() * 256, 1.5, 0, TAU);
    c.fill();
  }
  // The seams, straight off the ball's own picture.
  const src = paintBall().getContext("2d")!.getImageData(0, 0, 256, 128).data;
  c.fillStyle = "#101010";
  for (let y = 0; y < 128; y++) for (let x = 0; x < 256; x++) if (src[(y * 256 + x) * 4]! < 90) c.fillRect(x * 2, y * 2, 2, 2);
  return cv;
}

/** Padding: a fine vinyl weave with stitched seams. */
function paintVinyl(): HTMLCanvasElement {
  const cv = document.createElement("canvas");
  cv.width = cv.height = 256;
  const c = cv.getContext("2d")!;
  c.fillStyle = "#909090";
  c.fillRect(0, 0, 256, 256);
  const rnd = paintRng(21);
  for (let i = 0; i < 7000; i++) {
    c.fillStyle = rnd() < 0.5 ? "rgba(0,0,0,0.12)" : "rgba(255,255,255,0.12)";
    c.fillRect(rnd() * 256, rnd() * 256, 2, 2);
  }
  for (const x of [128]) {
    const g = c.createLinearGradient(x - 7, 0, x + 7, 0);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(0.5, "rgba(0,0,0,0.85)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = g;
    c.fillRect(x - 7, 0, 14, 256);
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
const lerpN = (a: number, b: number, t: number) => a + (b - a) * t;

// ── the whole scene ─────────────────────────────────────────────────────────

/** The arcade look's own code, once it is asked for. Empty = the court looks the way it always has. */
let arcade: typeof import("./arcade-scene") | null = null;
/** Before a court is made: brings the arcade look in if it is switched on. Not finding it is no reason not to play. */
const NO_HAZE = new THREE.Fog(0x000000, 1e9, 2e9);
export async function arcadeReady(lite = false): Promise<void> {
  if (!arcadeOn()) {
    arcade = null;
    return;
  }
  try {
    const park = parkCourt();
    if (park) {
      const p = await import("@/components/park/courts/park-scene");
      p.choose(park.id, park.lite || lite);
      await p.ready();
      arcade = p as unknown as typeof import("./arcade-scene");
      return;
    }
    const m = await import("./arcade-scene");
    await m.ready();
    arcade = m;
  } catch {
    arcade = null;
  }
}

const GRADE_COLOR: Record<"perfect" | "good" | "ok" | "early" | "late", number> = { perfect: 0x35e08a, good: 0xb9e84a, ok: 0xffffff, early: 0xff8a3d, late: 0xff5a4d };

/** Seconds the camera takes to come round to the other basket when the game doesn't stop for it (`ArcadeRules.flow`). */
const TURN = 1.05;
/** How far along the way round the aim looks for him (seconds): he is leaned to before he is at the edge (swing-holds.ts). */
const LOOKS_ON = 0.1;
/** ...and how long it stays on his own dunk first: until he is on his feet. */
const SLAM_SEEN = 0.5;
/** Walking the ball back up top: so far from his spot he turns round (feet). */
const TURNS_AT = 5.5;
/** The check, tapped: live so many steps later (lib/park/game/rules.ts). */
const LIVE_AFTER = 10;
/** One on one: the longest it takes after a basket until somebody has the ball (`RUN.most` in lib/park/game/rules.ts). */
const GIVEN = RUN.most;
/** How hard the picture may set off when it slides over to have you in it (feet a second, a second). */
const SHOVE = 900;
/** Park: the corner of the screen where the big button is, from the right and from the bottom (pixels), and over how much of the height it begins to count. */
const THUMB = { right: 132, low: 136, soft: 0.14 } as const;

/** Who is about to knock this shot away: settled as it leaves the hand, and only told (event `block`) as it is hit. -1: nobody. */
const knocker = (sim: HoopSim) => (sim as unknown as { blockBy?: number }).blockBy ?? -1;
/** A man off the floor, in the building's own feet (x across from the middle, z along). `move` = what he is doing, "" = his own walk. */
export interface Guest {
  pl: Ent["pl"];
  team: 0 | 1;
  x: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  move: string;
  top?: boolean;
}

/** Seconds the mark takes to the man who is you now. */
const GOES = 0.2;
/** Steps until the hand that knocks it loose is on it, and until it is in his hand off the floor. */
const TAKEN = 5;
const AWAY = 18;
/** How far along a bounce pass is when it comes off the floor. */
const FLOOR_AT = 0.6;
/** How far over the joint his head sits on the sign ends (feet): his head, his hair, and a hand. */
const SIGN = 1.12;

/** The court's first and heaviest step, done a picture ahead of the rest of it: the surface to draw on and the arena's light. */
const begun = new WeakMap<HTMLCanvasElement, { r: THREE.WebGLRenderer; env: THREE.WebGLRenderTarget }>();
const newRenderer = (canvas: HTMLCanvasElement, lite: boolean) => courtRenderer(canvas) ?? new THREE.WebGLRenderer({ canvas, antialias: !lite, alpha: false, powerPreference: "high-performance" });
/** Call it, let a picture be drawn, then make the Court3D on the same canvas. Returns how to throw it away if no court follows. */
export function courtFirst(canvas: HTMLCanvasElement, kit: CourtKit, lite = false): () => void {
  if (!arcade) return () => undefined;
  const r = newRenderer(canvas, lite);
  const env = arenaEnv(r, paints(kit).main);
  begun.set(canvas, { r, env });
  return () => (begun.delete(canvas), env.dispose(), r.dispose());
}

const _aim = new THREE.Vector3();
const _hipsAt = new THREE.Vector3();
const _fp = new THREE.Vector3();
const _fv = new THREE.Vector3();
const _ft = new THREE.Vector3();
export class Court3D {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(30, 2, 1, 400);
  private blobGeo = new THREE.CircleGeometry(1, 20);
  private ctx: RigCtx = { dt: 0, clock: 0, flip: false, has: false, guard: false, ball: new THREE.Vector3(), ballState: "held", incoming: -1, onBall: false, rim: new THREE.Vector3(), threat: null };
  private threat = new THREE.Vector3();
  private lastBall = new THREE.Vector3();
  /** Who had it when that was. */
  private lastBallOf = -1;
  private rigs: Rig[] = [];
  private readonly room = new Room();
  private finishes = new Finishes();
  private felt = new Map<string, string>();
  /** What each man did last of every kind (Rig.did), wherever on the floor he is. */
  private readonly did = new Map<string, string>();
  private readonly heard = new Map<string, string>();
  /** Another phone is showing this same game: what the players do must match it. */
  set twoPhones(on: boolean) {
    this.finishes.twoPhones = on;
    for (const x of this.rigs) if (x) x.heard = on || !arcadeMoves() ? null : this.heard;
  }
  private rigFor: string[] = [];
  private looks: TeamLook[] = [];
  private shadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.26, depthWrite: false });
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
  /** `flow`: where the camera was and what it looked at when the floor turned, and which side it goes round on. */
  /** Non-stop: seconds the camera stays where it was before it goes round (after a charge, so that the hit is seen). */
  private stay = 0;
  private hitAt = -9;
  /** The last dunk: whose, and when it went in. */
  private slam = { e: -1, at: -9 };
  private turnAt: { from: THREE.Vector3; look: THREE.Vector3; way: number } | null = null;
  private readonly looked = new THREE.Vector3(0, 4.5, 10);
  /** Camera angle still to turn after the ball changes ends (0 = settled). */
  private yaw = 0;
  private ringOut: THREE.Mesh;
  private drop: THREE.Mesh;
  private dropClose: THREE.Mesh;
  /** The same place in a game by hand: thin and white like the pass ring, gone as the ball gets down. */
  private missSpot: THREE.Mesh;
  private boxed: THREE.Mesh;
  private ringIn: THREE.Mesh;
  private ringMat: THREE.MeshBasicMaterial;
  private mark: THREE.Mesh;
  private job: THREE.Mesh;
  private markMat: THREE.MeshBasicMaterial;
  private jobMat: THREE.MeshBasicMaterial;
  private wasMe = -1;
  private openRings: THREE.Mesh[] = [];
  /** Park, several people in a squad: a friend who has called for the ball (a ring at his feet, an arrow over him). */
  private loud = false;
  /** Arcade: the light edge of the ball, and how much of it there is now. */
  private rim: { on: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>; through: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>; ball: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; k: number } | null = null;
  /** Arcade: how far the picture has slid over to have all of whoever is you in it (feet: right, up). */
  private readonly slid = new THREE.Vector2();
  private readonly slides = new THREE.Vector2();
  private readonly behindFrom = new THREE.Vector3();
  private readonly behindLook = new THREE.Vector3();
  /** How far it has gone over to holding him, the ball and the basket when he is left behind (left-behind.ts), and the lens it had. */
  private behindHim = 0;
  private readonly swingHolds = new SwingHolds();
  /** Where the way round has the camera, now and in a moment: place and what it looks at. */
  private readonly onWay = { now: new THREE.Vector3(), at: new THREE.Vector3(), look: new THREE.Vector3(), m: new THREE.Matrix4() };
  private lens = 0;
  /** The same, as it was laid on the camera (scene): what the camera does by itself is without it. */
  private readonly slidBy = new THREE.Vector3();
  /** Arcade: where the mark was when it had to go to another man, and how far along it is. */
  private readonly markFrom = new THREE.Vector3();
  private markGo = 1;
  private callMarks: { ring: THREE.Mesh; arrow: THREE.Mesh }[] = [];
  private fireAt = 0;
  private hoops: THREE.Group[] = [];
  private ringInMat: THREE.MeshBasicMaterial;
  private flashT = 9;
  private flashColor = 0xffffff;
  private flashAt = new THREE.Vector3();
  private sun!: THREE.DirectionalLight;
  private clock = 0;
  private camPos = new THREE.Vector3(0, 21, 70);
  private camLook = new THREE.Vector3(0, 4, 14);
  private snap = true;
  private w = 2;
  private h = 1;
  private pr = 1;
  private slow = 0;
  private quality = 0;
  private warm = 0;
  /** Arcade: the watch over how fast it goes, by the clock on the wall (the game's own steps are never longer than a tenth of a second). */
  private readonly beat = new Beat();
  private beatAt = 0;
  private made = 0;
  private settle = 0;
  private long = false;
  private restored = false;
  private spin = 0;
  private disposables: { dispose(): void }[] = [];
  private tmp = new THREE.Vector3();
  private tmp2 = new THREE.Vector3();

  private arena: Arena | ArcadeSet["arena"] | null = null;
  /** The shine on the floor: the scene drawn again from under it, at part size, and laid over the wood. */
  private refl = { tRefl: { value: null as THREE.Texture | null }, uRes: { value: new THREE.Vector2(1, 1) }, uReflK: { value: 0 } };
  private reflRT: THREE.WebGLRenderTarget | null = null;
  private reflCam = new THREE.PerspectiveCamera();
  private reflOn = true;
  private fx = new Fx();
  private teamHex: [number, number] = [0xffffff, 0xffffff];
  private wasUp: number[] = [];
  private shotZoom = 0;
  /** Seconds into the sweep down from the rafters that opens a game (−1 = not decided yet, 9 = done). */
  private intro = -1;
  private vig: THREE.Mesh | null = null;
  /** The New picture (settings): glow, color, wood detail, better surfaces. Decided once, when the floor is built. */
  private readonly rich: boolean;
  private picture: Picture | null = null;
  /** The arcade look (arcade-scene.ts), when it is on. */
  private arc: ArcadeSet | null = null;
  /** Its camera on a picture taller than it is wide (arcade-camera.ts). The game screen itself is always drawn wide. */
  private tall: TallCamera | null = null;
  /** The arena's look of Round 6 (arcade-six.ts). Never on a Park court: those have their own floor. */
  private readonly six = six() && !parkCourt();
  private flames: Flames | null = null;
  private trail: THREE.Mesh[] = [];
  /** The last shot anybody let go of was a three (the park counts it as fewer points). */
  private wasThree = false;
  private trailOn = 0;
  private punch = 0;
  /** The same without the shake: a jump shot has gone in. */
  private lean = 0;
  private clockTex: THREE.CanvasTexture | null = null;
  private clockText = "";
  /** What the screen's own board says, so the one over the rim says the same (null: worked out here). */
  shotClock: string | null = null;
  private clockFace: THREE.MeshBasicMaterial | null = null;

  /** With `away` it is game night in the arena; without, the practice gym. */
  constructor(canvas: HTMLCanvasElement, kit: CourtKit, away?: CourtKit | undefined, private readonly angle: () => string = () => "standard", /** For a phone that ran out of graphics memory: softer edges and shadows, a third of the memory. */ private readonly lite = false) {
    packsSoon("nba");
    if (arcadeOn()) holdPacks();
    const first = begun.get(canvas);
    begun.delete(canvas);
    const r = (this.renderer = first?.r ?? newRenderer(canvas, lite));
    canvas.addEventListener("webglcontextlost", paintBack);
    r.setClearColor(0x07090d);
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.08;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap; // (PCFSoft is gone from three: it swapped it at the first picture, and every paint built ahead was built again.)
    this.pr = Math.min(lite ? 1.25 : 2, typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1);
    r.setPixelRatio(this.pr);
    this.rich = !arcade && !!away && newPicture();
    if (arcade) this.buildArcade(arcade, kit, away, lite, first?.env);
    else this.buildClassic(kit, away, lite);
    this.scene.add(this.fx.group);
    if (this.picture) this.fx.bright = 1.9;
    if (this.rich || this.arc) {
      this.flames = new Flames();
      this.scene.add(this.flames.group);
    }
    // The corners of the picture fall off a little, like a lens.
    {
      const cv = document.createElement("canvas");
      cv.width = cv.height = 128;
      const c = cv.getContext("2d")!;
      const g = c.createRadialGradient(64, 64, 38, 64, 64, 92);
      g.addColorStop(0, "rgba(0,0,0,0)");
      g.addColorStop(1, "rgba(0,0,0,0.5)");
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
      const t = new THREE.CanvasTexture(cv);
      const m = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false });
      const geo = new THREE.PlaneGeometry(1, 1);
      this.vig = new THREE.Mesh(geo, m);
      this.vig.renderOrder = 50;
      this.vig.frustumCulled = false;
      this.vig.position.z = -1.2;
      this.vig.visible = !this.picture;
      this.cam.add(this.vig);
      this.scene.add(this.cam);
      this.disposables.push(t, m, geo);
    }
    this.disposables.push(this.fx);

    // Ball.
    const ballTex = new THREE.CanvasTexture(paintBall());
    ballTex.colorSpace = THREE.SRGBColorSpace;
    const ballMat = new THREE.MeshStandardMaterial({ map: ballTex, roughness: 0.7 });
    if (this.rich) {
      const bump = new THREE.CanvasTexture(paintBallBump());
      ballMat.bumpMap = bump;
      ballMat.bumpScale = 1.6;
      ballMat.roughness = 0.52;
      this.disposables.push(bump);
    }
    const ballGeo = this.rich ? new THREE.SphereGeometry(CT.ballR, 32, 22) : new THREE.SphereGeometry(CT.ballR, 20, 14);
    this.ball = new THREE.Mesh(ballGeo, ballMat);
    this.ball.castShadow = true;
    this.ball.layers.enable(1);
    this.scene.add(this.ball);
    this.ballBlob = new THREE.Mesh(this.blobGeo, this.shadowMat);
    this.ballBlob.rotation.x = -Math.PI / 2;
    this.scene.add(this.ballBlob);
    this.disposables.push(ballTex, ballMat, ballGeo);

    const openGeo = new THREE.RingGeometry(1.5, 2.05, 40);
    const openMat = new THREE.MeshBasicMaterial({ color: 0x35e08a, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide });
    this.disposables.push(openGeo, openMat);
    for (let i = 0; i < 4; i++) {
      const o = new THREE.Mesh(openGeo, openMat);
      o.rotation.x = -Math.PI / 2;
      o.visible = false;
      this.openRings.push(o);
      this.scene.add(o);
    }

    const callGeo = new THREE.RingGeometry(1.7, 2.3, 40);
    const callTip = new THREE.ConeGeometry(0.75, 1.5, 4);
    const callMat = new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide });
    this.disposables.push(callGeo, callTip, callMat);
    for (let i = 0; i < 2; i++) {
      const ring = new THREE.Mesh(callGeo, callMat);
      ring.rotation.x = -Math.PI / 2;
      const arrow = new THREE.Mesh(callTip, callMat);
      arrow.rotation.x = Math.PI;
      ring.visible = arrow.visible = false;
      this.callMarks.push({ ring, arrow });
      this.scene.add(ring, arrow);
    }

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
    // Career: where a ball off the rim comes down (bigman.ts).
    // (Gold like the other good spots, thick and big, with a ring that closes on it as the ball comes down: when to jump.)
    const dropGeo = new THREE.RingGeometry(1.7, 2.6, 48);
    const closeGeo = new THREE.RingGeometry(2.45, 2.7, 48);
    const onGeo = new THREE.RingGeometry(1.5, 1.9, 40);
    const dropMat = new THREE.MeshBasicMaterial({ color: 0xffc83a, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide });
    this.drop = new THREE.Mesh(dropGeo, dropMat);
    this.dropClose = new THREE.Mesh(closeGeo, dropMat);
    this.drop.add(this.dropClose);
    // The man he is boxing out.
    const onMat = new THREE.MeshBasicMaterial({ color: 0x5fe0ff, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide });
    this.boxed = new THREE.Mesh(onGeo, onMat);
    this.boxed.rotation.x = -Math.PI / 2;
    this.boxed.renderOrder = 2;
    this.boxed.visible = false;
    this.scene.add(this.boxed);
    this.drop.rotation.x = -Math.PI / 2;
    this.drop.renderOrder = 2;
    this.drop.visible = false;
    this.scene.add(this.drop);
    this.missSpot = new THREE.Mesh(new THREE.RingGeometry(1.7, 2.12, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide }));
    this.missSpot.rotation.x = -Math.PI / 2;
    this.missSpot.renderOrder = 2;
    this.missSpot.visible = false;
    this.scene.add(this.missSpot);
    this.disposables.push(dropGeo, closeGeo, onGeo, dropMat, onMat);
    // Your player: a ring under his feet.
    this.markMat = new THREE.MeshBasicMaterial({ color: 0xffc83a, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide });
    const markGeo = new THREE.RingGeometry(1.25, 1.85, 48);
    this.mark = new THREE.Mesh(markGeo, this.markMat);
    this.mark.rotation.x = -Math.PI / 2;
    this.mark.renderOrder = 2;
    this.mark.visible = false;
    this.scene.add(this.mark);
    // Arcade: the one strong mark in the picture, and nobody else's. Gold with a dark edge, on any floor, and through whoever stands in front of it.
    if (arcadeOn()) {
      const edge = new THREE.RingGeometry(1.32, 2.34, 56);
      const gold = new THREE.RingGeometry(1.5, 2.16, 56);
      this.mark.geometry = gold;
      const dark = new THREE.MeshBasicMaterial({ color: 0x0b0d14, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide });
      const through = new THREE.MeshBasicMaterial({ color: 0xffc83a, transparent: true, opacity: 0.2, depthWrite: false, depthTest: false, side: THREE.DoubleSide });
      const [under, over] = [new THREE.Mesh(edge, dark), new THREE.Mesh(gold, through)];
      under.position.z = -0.012;
      under.renderOrder = 1;
      over.renderOrder = 6;
      this.mark.add(under, over);
      this.disposables.push(edge, gold, dark, through);
      // (Who is open, and a friend who calls: there to be seen by somebody who looks for it.)
      openMat.opacity = 0.36;
      callMat.color.setHex(0xffffff);
      callMat.opacity = 0.7;
      this.loud = true;
      // The ball: a thin light edge, whatever it is in front of. And where somebody stands before it, the ball itself through him, orange and with
      // its seams, in a dark line: only a light edge, on a man, was "a necklace" to people. (Drawn just where something is nearer: over the ball in sight it is nothing.)
      const rim = new THREE.RingGeometry(CT.ballR * 1.0, CT.ballR * 1.24, 32);
      const clear = new THREE.MeshBasicMaterial({ color: 0xffe7c2, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
      const faint = new THREE.MeshBasicMaterial({ color: 0x1a0f08, transparent: true, opacity: 0, depthWrite: false, depthFunc: THREE.GreaterDepth, side: THREE.DoubleSide });
      const ghost = new THREE.MeshBasicMaterial({ map: ballTex, transparent: true, opacity: 0, depthWrite: false, depthFunc: THREE.GreaterDepth });
      this.rim = { on: new THREE.Mesh(rim, clear), through: new THREE.Mesh(rim, faint), ball: new THREE.Mesh(this.ball.geometry, ghost), k: 0 };
      this.rim.ball.renderOrder = 6;
      this.rim.ball.visible = false;
      this.scene.add(this.rim.ball);
      for (const m of [this.rim.on, this.rim.through]) {
        m.renderOrder = 7;
        m.visible = false;
        this.scene.add(m);
      }
      this.disposables.push(rim, clear, faint, ghost);
    }
    const jobMat = (this.jobMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide }));
    const jobGeo = new THREE.RingGeometry(0.75, 0.95, 28);
    this.job = new THREE.Mesh(jobGeo, jobMat);
    this.job.rotation.x = -Math.PI / 2;
    this.job.renderOrder = 2;
    this.job.visible = false;
    this.scene.add(this.job);
    this.disposables.push(jobMat, jobGeo);
    this.disposables.push(this.ringMat, this.ringInMat, outGeo, inGeo, this.shadowMat, this.markMat, markGeo);

  }

  /** The look the court has always had: its lights and building. */
  private buildClassic(kit: CourtKit, away: CourtKit | undefined, lite: boolean) {
    const r = this.renderer;
    if (this.rich && Picture.can(r)) this.picture = new Picture(lite ? 0 : 4);
    this.scene.fog = new THREE.Fog(0x07090d, away ? 130 : 90, away ? 260 : 190);

    const pm = new THREE.PMREMGenerator(r);
    const env = this.rich ? arenaEnv(r, paints(kit).main) : pm.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = env.texture;
    this.scene.environmentIntensity = this.rich ? 0.72 : 0.32;
    pm.dispose();
    this.disposables.push(env);

    const hemi = new THREE.HemisphereLight(0xdfe8ff, 0x4a3520, away ? 0.5 : 0.66);
    hemi.layers.enableAll();
    this.scene.add(hemi);
    const sun = (this.sun = new THREE.DirectionalLight(0xfff0d8, away ? 2.15 : 1.8));
    sun.layers.enableAll();
    sun.position.set(9, 46, 34);
    sun.target.position.set(0, 0, 20);
    sun.castShadow = true;
    sun.shadow.mapSize.setScalar(lite ? 1024 : 2048);
    sun.shadow.radius = 3;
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
    const rim = new THREE.DirectionalLight(0xa9c4ff, 0.42);
    rim.position.set(-26, 44, -6);
    rim.layers.enableAll();
    this.scene.add(rim);
    // A warm kick from the other side, so faces away from the key light still read.
    const fill = new THREE.DirectionalLight(0xffd9b0, 0.32);
    fill.position.set(24, 18, 60);
    fill.layers.enableAll();
    this.scene.add(fill);
    r.shadowMap.autoUpdate = false;

    if (away) {
      const { main, trim, mainCss, trimCss } = paints(kit);
      this.arena = new Arena({ main, trim, mainCss, trimCss, name: kit.name, city: kit.city, ab: kit.ab, away: paints(away).main, awayName: away.name, awayAb: away.ab, awayCss: paints(away).mainCss, rich: this.rich });
      this.scene.add(this.arena.group);
      this.disposables.push(this.arena);
    }
    this.build(kit);
  }

  /** The arcade look: its own building, floor, hoops, light and finish (arcade-scene.ts). The game on it is the same. */
  private buildArcade(m: NonNullable<typeof arcade>, kit: CourtKit, away: CourtKit | undefined, lite: boolean, made?: THREE.WebGLRenderTarget) {
    const r = this.renderer;
    r.setClearColor(0x0b0a24);
    r.shadowMap.type = THREE.PCFShadowMap;
    r.toneMapping = THREE.NeutralToneMapping;
    r.toneMappingExposure = 1;
    if (Picture.can(r)) this.picture = new Picture(lite ? 0 : 4, m.ARCADE_FINISH);
    // (A little higher than elsewhere: white cloth stays out of the glow; lamps, rims and the board are far above it.)
    if (this.picture) this.picture.cut = 2.3;
    const env = made ?? arenaEnv(r, paints(kit).main);
    this.scene.environment = env.texture;
    this.scene.environmentIntensity = 0.3;
    this.disposables.push(env);
    const sun = (this.sun = new THREE.DirectionalLight());
    sun.layers.enableAll();
    sun.castShadow = true;
    sun.shadow.mapSize.setScalar(lite ? 1024 : 2048);
    sun.shadow.radius = 3.5;
    const sc = sun.shadow.camera;
    sc.left = sc.bottom = -36;
    sc.right = sc.top = 36;
    sc.near = 5;
    sc.far = 110;
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.05;
    this.scene.add(sun, sun.target);
    r.shadowMap.autoUpdate = false;
    const cv = document.createElement("canvas");
    cv.width = 128;
    cv.height = 72;
    const clock = new THREE.CanvasTexture(cv);
    clock.colorSpace = THREE.SRGBColorSpace;
    this.disposables.push(clock);
    this.arc = new m.ArcadeSet(this.scene, sun, kit, away, { bright: !!this.picture, aniso: Math.min(8, r.capabilities.getMaxAnisotropy()), shine: this.refl, clock, shadow: this.shadowMat });
    this.disposables.push(this.arc);
    this.arena = this.arc.arena;
    this.tall = new m.TallCamera();
    if (away) this.clockTex = clock;
    for (const h of this.arc.hoops.list) {
      this.hoops.push(h.group);
      this.rims.push(h.rim);
    }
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

  /** How many dribbles hit the floor since last asked (for the sound). */
  private readonly floor = new FloorTouch();
  private touches = 0;
  /** How fast the ball came down at its last touch (feet a second). */
  fell = 0;
  takeBounces(): number {
    let n = this.touches;
    this.touches = 0;
    for (const r of this.rigs) {
      r.bounces = 0;
    }
    return n;
  }

  /** The ball is at the floor in the picture, or as good as (for the sound: a dribble is heard where it is seen). */
  get ballLow(): boolean {
    return this.ball.position.y < 1.2;
  }

  /** Which of a man's feet are on the floor in the picture: 1 the right, 2 the left (for the sound). */
  feetOf(i: number): number {
    return this.rigs[i]?.feet ?? -1;
  }

  /** What has been hit in the picture since last asked, and how hard (for the sound: heard when it shakes, and by as much). */
  private hit = { rim: 0, board: 0 };
  hits(): { rim: number; board: number } {
    const h = this.hit;
    this.hit = { rim: 0, board: 0 };
    return h;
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
    // The lamps' own glare is held right down: the shine comes from the mirror pass, which can't wash the paint out.
    const floorMat = keep(new THREE.MeshPhysicalMaterial({ map: tex(paintFloor(kit)), roughness: 0.4, metalness: 0, envMapIntensity: this.rich ? 0.2 : 0.8, specularIntensity: 0.22 }));
    const rich = this.rich;
    const glossy = (m: THREE.MeshStandardMaterial) => {
      m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.refl);
      if (rich) {
        for (const [a, b] of WOOD_VERT) sh.vertexShader = sh.vertexShader.replace(a, b);
        sh.fragmentShader = sh.fragmentShader
          .replace("#include <common>", `#include <common>\nuniform sampler2D tRefl;\nuniform vec2 uRes;\nuniform float uReflK;${WOOD_HEAD}`)
          .replace("#include <map_fragment>", "#include <map_fragment>\nvec4 wd = wood(vFl);\n// Deeper varnish and paint, so the players stand off the floor.\ndiffuseColor.rgb = pow(diffuseColor.rgb, vec3(1.22, 1.28, 1.34)) * (0.98 + wd.w * 1.25);")
          .replace("#include <roughnessmap_fragment>", "float roughnessFactor = roughness + (wd.z - 0.5) * 0.26 - wd.w * 0.5;")
          .replace("#include <normal_fragment_maps>", "normal = normalize(normal + mat3(viewMatrix) * vec3(wd.x, 0.0, wd.y));")
          .replace(
            "#include <opaque_fragment>",
            `if (uReflK > 0.0) {
              vec2 suv = gl_FragCoord.xy / uRes;
              suv.y = 1.0 - suv.y;
              suv += wd.xy * vec2(0.12, 0.3);
              // Worn varnish smears the picture further, mostly up and down, the way a gym floor does.
              float sp = 0.004 + wd.z * 0.012;
              vec3 rf = texture2D(tRefl, suv).rgb * 0.2;
              for (int i = 1; i <= 4; i++) {
                float o = float(i) * sp;
                rf += (texture2D(tRefl, suv + vec2(o * 0.12, o)).rgb + texture2D(tRefl, suv - vec2(o * 0.12, o)).rgb) * (0.145 - float(i) * 0.018);
              }
              float fr = 0.13 + 0.85 * pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 2.4);
              outgoingLight += min(rf, vec3(1.5)) * fr * uReflK * (1.1 - wd.z * 0.5);
            }
            #include <opaque_fragment>`,
          );
        return;
      }
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform sampler2D tRefl;\nuniform vec2 uRes;\nuniform float uReflK;").replace(
        "#include <opaque_fragment>",
        `if (uReflK > 0.0) {
          vec2 suv = gl_FragCoord.xy / uRes;
          suv.y = 1.0 - suv.y;
          // Each board throws the picture back a little differently.
          suv += (diffuseColor.rg - vec2(0.62, 0.42)) * vec2(0.018, 0.03);
          vec3 rf = texture2D(tRefl, suv).rgb * 0.36;
          rf += (texture2D(tRefl, suv + vec2(0.0, 0.007)).rgb + texture2D(tRefl, suv - vec2(0.0, 0.007)).rgb) * 0.2;
          rf += (texture2D(tRefl, suv + vec2(0.003, 0.016)).rgb + texture2D(tRefl, suv - vec2(0.003, 0.016)).rgb) * 0.12;
          float fr = 0.2 + 0.75 * pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 2.2);
          outgoingLight += rf * fr * uReflK;
        }
        #include <opaque_fragment>`,
      );
      };
      m.customProgramCacheKey = () => (rich ? "nb-floor-rich" : "nb-floor");
    };
    glossy(floorMat);
    // One painted half, laid down twice end to end.
    for (const far of [false, true]) {
      const floor = new THREE.Mesh(floorGeo, floorMat);
      floor.rotation.x = -Math.PI / 2;
      floor.rotation.z = far ? Math.PI : 0;
      floor.position.set(X((FX0 + FX1) / 2), 0, far ? CT.len - (FY0 + FY1) / 2 : (FY0 + FY1) / 2);
      floor.receiveShadow = true;
      this.scene.add(floor);
    }

    // The mark at center court.
    {
      const { mainCss, trimCss } = paints(kit);
      const cv = document.createElement("canvas");
      cv.width = cv.height = 512;
      const c = cv.getContext("2d")!;
      c.translate(256, 256);
      c.fillStyle = mainCss;
      c.beginPath();
      c.arc(0, 0, 236, 0, TAU);
      c.fill();
      c.lineWidth = 16;
      c.strokeStyle = trimCss;
      c.stroke();
      c.lineWidth = 5;
      c.strokeStyle = "rgba(255,255,255,0.75)";
      c.beginPath();
      c.arc(0, 0, 205, 0, TAU);
      c.stroke();
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.font = "900 190px ui-sans-serif, system-ui, sans-serif";
      c.lineJoin = "round";
      c.lineWidth = 22;
      c.strokeStyle = "rgba(0,0,0,0.35)";
      c.strokeText(kit.ab, 0, 12, 330);
      c.fillStyle = trimCss;
      c.fillText(kit.ab, 0, 12, 330);
      c.font = "800 34px ui-sans-serif, system-ui, sans-serif";
      c.fillStyle = "rgba(255,255,255,0.85)";
      c.fillText(kit.city.toUpperCase(), 0, -118, 300);
      c.fillText(kit.name.toUpperCase(), 0, 138, 300);
      const m = keep(new THREE.MeshPhysicalMaterial({ map: tex(cv), transparent: true, roughness: 0.4, envMapIntensity: rich ? 0.2 : 0.8, specularIntensity: 0.22, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
      glossy(m);
      const logo = new THREE.Mesh(keep(new THREE.PlaneGeometry(13.2, 13.2)), m);
      logo.rotation.x = -Math.PI / 2;
      logo.position.set(0, 0.012, CT.half);
      logo.receiveShadow = true;
      this.scene.add(logo);
    }

    if (!this.arena) this.gym(kit, keep, tex);

    // The hoops, one at each end.
    for (const far of [false, true]) {
    const hoop = new THREE.Group();
    const rimGroup = new THREE.Group();
    const pad = keep(rich ? new THREE.MeshPhysicalMaterial({ color: main, roughness: 0.46, clearcoat: 0.25, clearcoatRoughness: 0.5, bumpMap: tex(paintVinyl()), bumpScale: 1.1 }) : new THREE.MeshStandardMaterial({ color: main, roughness: 0.75 }));
    const steel = keep(new THREE.MeshStandardMaterial(rich ? { color: 0x3a3f47, roughness: 0.3, metalness: 0.95, envMapIntensity: 1.3 } : { color: 0x1a1d22, roughness: 0.45, metalness: 0.7 }));
    const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, rx = 0) => {
      const g = keep(rich ? new RoundedBoxGeometry(w, h, d, 3, Math.min(w, h, d) * (m === pad ? 0.07 : 0.12)) : new THREE.BoxGeometry(w, h, d));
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
    const glass = new THREE.Mesh(glassGeo, keep(new THREE.MeshStandardMaterial({ map: boardTex, transparent: true, roughness: 0.08, metalness: 0.1, side: THREE.DoubleSide, envMapIntensity: rich ? 0.8 : 2.2 })));
    glass.position.set(0, 10.75, CT.boardY);
    hoop.add(glass);
    box(6.1, 0.22, 0.22, pad, 0, 8.98, CT.boardY);
    if (rich) {
      // The board's aluminium frame, and the light strip behind its edge.
      const frame = keep(new THREE.MeshStandardMaterial({ color: 0xc9ced6, roughness: 0.28, metalness: 1, envMapIntensity: 1.2 }));
      for (const [w, h, x, y] of [[6.12, 0.1, 0, 12.52], [0.1, 3.5, -3.03, 10.75], [0.1, 3.5, 3.03, 10.75]] as const) box(w, h, 0.16, frame, x, y, CT.boardY - 0.05);
    }
    // Shot clock box on top (lit in games; dark in the gym).
    box(2.3, 1.25, 0.5, steel, 0, 13.3, CT.boardY - 0.3);
    if (this.arena) {
      if (!this.clockTex) {
        const cv = document.createElement("canvas");
        cv.width = 128;
        cv.height = 72;
        this.clockTex = tex(cv);
        this.clockFace = keep(new THREE.MeshBasicMaterial({ map: this.clockTex, toneMapped: false }));
        if (this.picture) this.clockFace.color.setScalar(2.4);
      }
      const f = new THREE.Mesh(keep(new THREE.PlaneGeometry(2.1, 1.1)), this.clockFace!);
      f.position.set(0, 13.3, CT.boardY - 0.03);
      hoop.add(f);
    }
    // Rim, its neck, and the net.
    const rimGeo = keep(new THREE.TorusGeometry(CT.rimR, rich ? 0.052 : 0.045, rich ? 12 : 8, rich ? 48 : 28));
    const rimMat = keep(rich ? new THREE.MeshPhysicalMaterial({ color: 0xf0491c, roughness: 0.34, metalness: 0.45, clearcoat: 0.8, clearcoatRoughness: 0.18, envMapIntensity: 1.2 }) : new THREE.MeshStandardMaterial({ color: 0xe8502a, roughness: 0.4, metalness: 0.35 }));
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.castShadow = true;
    rimGroup.add(rim);
    rimGroup.position.set(0, CT.rimH, CT.rimY);
    hoop.add(rimGroup);
    // Net: a tapered open tube drawn as its wires.
    const netGeo = keep(new THREE.CylinderGeometry(CT.rimR * 0.98, CT.rimR * 0.56, 1.5, 24, 6, true));
    const netCv = document.createElement("canvas");
    netCv.width = 256;
    netCv.height = 128;
    {
      const c = netCv.getContext("2d")!;
      c.strokeStyle = "#ffffff";
      c.lineWidth = 3.2;
      c.lineCap = "round";
      // Twelve loops off the rim, crossing into diamonds that tighten toward the bottom.
      for (let i = -1; i < 13; i++) {
        const x = (i / 12) * 256;
        c.beginPath();
        c.moveTo(x, 0);
        c.bezierCurveTo(x + 12, 40, x + 30, 80, x + 256 / 12 * 2, 128);
        c.moveTo(x + 256 / 12, 0);
        c.bezierCurveTo(x + 256 / 12 - 12, 40, x + 256 / 12 - 30, 80, x - 256 / 12, 128);
        c.stroke();
      }
    }
    const netTex = tex(netCv);
    netTex.wrapS = THREE.RepeatWrapping;
    const netMat = keep(new THREE.MeshBasicMaterial({ map: netTex, transparent: true, alphaTest: 0.25, side: THREE.DoubleSide, color: 0xf7f7f4 }));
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
    hoop.traverse((o) => o.layers.enable(1));
    this.scene.add(hoop);
    this.hoops.push(hoop);
    }
  }

  /** A spot in the game's view, in the scene. */
  /** On the way round to the other basket the aim leans to him and the lens opens a little (swing-holds.ts). The camera's own way is as it was. */
  private holdsOnSwing(r: Rig | undefined, dt: number) {
    const hold = this.swingHolds;
    let to: [number, number, number] | null = null;
    if (this.turnAt && r) {
      const { now, at, look, m } = this.onWay;
      // (Where the camera will be: the way round a moment on, with whatever else has moved it since kept.)
      at.add(this.tmp.subVectors(this.cam.position, now));
      m.lookAt(at, look, this.cam.up).setPosition(at).invert();
      const { x, z } = r.root.position;
      const head = r.headAt(this.tmp2);
      const spots = [this.tmp.set(x, 0, z).applyMatrix4(m).clone(), this.tmp.set(head.x, head.y + 0.8, head.z).applyMatrix4(m).clone()];
      to = wanted(spots, Math.tan((this.cam.fov * Math.PI) / 360) / this.cam.zoom, this.cam.aspect);
    }
    hold.step(to, Math.min(dt, 1 / 30));
    const [right, up, wide] = hold.at;
    this.cam.rotateY(-right);
    this.cam.rotateX(up);
    this.cam.zoom /= wide;
    this.cam.updateProjectionMatrix();
  }

  private hideBehind(five: boolean) {
    const z = this.cam.position.z;
    this.hoops.forEach((h, i) => (h.visible = !(five && (i === 0 ? z < 12 : z > CT.len - 12))));
  }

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
    this.sizeRefl();
    this.picture?.resize(this.renderer);
    if (!this.restored) {
      this.restored = true;
      try {
        const was = JSON.parse(localStorage.getItem(this.qKey()) ?? "null") as { q: number; at: number } | null;
        if (was && Date.now() - was.at < 14 * 864e5) for (let k = 0; k < Math.min(3, was.q); k++) this.stepDown();
      } catch {
        /* nothing saved */
      }
    }
    this.cam.aspect = this.w / this.h;
    // Wide enough to see sideline to sideline whichever way the screen is turned.
    const hfov = this.cam.aspect >= 1.3 ? 50 : 38;
    this.cam.fov = (2 * Math.atan(Math.tan((hfov * Math.PI) / 360) / this.cam.aspect) * 180) / Math.PI;
    if (this.cam.aspect < 1.3) this.cam.fov = Math.min(64, this.cam.fov);
    if (this.isTall) this.cam.fov = this.tall!.set.fov;
    this.lens = this.cam.fov;
    this.cam.updateProjectionMatrix();
    if (this.vig) {
      const h = 2 * Math.tan((this.cam.fov * Math.PI) / 360) * 1.2;
      this.vig.scale.set(h * this.cam.aspect * 1.02, h * 1.02, 1);
    }
  }

  /** What the arcade building answers to: the show before a tip, the last two minutes, free throws, a man away with it. */
  private moodOf(sim: HoopSim, me: Ent | undefined) {
    const on = sim.handler() ?? me;
    const ahead = on ? sim.ents.filter((e) => e.side !== on.side && e.y < on.y - 2).length : 9;
    return {
      show: this.arena && sim.game && !sim.opts.start && sim.n < 170 ? 1 - smooth((sim.n - 95) / 75) : 0,
      late: sim.game && sim.phase !== "final" && sim.q >= 4 && sim.gclock < 7200,
      // (Lost at home: the building falls silent.)
      hush: sim.phase === "ft" || (sim.over && sim.score[1] > sim.score[0] && !this.park(sim)),
      wag: CROWD_SAYS.wave && sim.phase === "ft" && !!sim.ft && sim.ents[sim.ft.e]?.team === 1,
      run: !!on && sim.phase === "live" && on.y < 62 && on.y > 14 && on.vy < -13 && ahead <= 2,
      // Park: the ball must be taken back past the arc before this team may score, so the arc lights up.
      clear: !!sim.park && sim.phase === "live" && !sim.park.clear && !sim.park.check,
    };
  }

  private get isTall() {
    return !!this.tall && this.cam.aspect < 1;
  }

  /** Each picture remembers what this phone could carry on its own. */
  private qKey() {
    return this.arc ? `${QUALITY_KEY}-arcade2` : this.rich ? `${QUALITY_KEY}-new` : QUALITY_KEY;
  }

  private sizeRefl() {
    const b = this.renderer.getDrawingBufferSize(this.refl.uRes.value);
    // The arcade floor only wants a soft hint of who stands on it: a small picture, blurred by its own smaller copies.
    const part = this.arc ? 0.3 : 0.5;
    const w = Math.max(64, Math.round(b.x * part));
    const h = Math.max(32, Math.round(b.y * part));
    if (!this.reflRT) {
      this.reflRT = new THREE.WebGLRenderTarget(w, h, { depthBuffer: true, ...(this.picture ? { type: THREE.HalfFloatType } : {}) });
      this.reflRT.texture.minFilter = this.reflRT.texture.magFilter = THREE.LinearFilter;
      if (this.arc) {
        this.reflRT.texture.generateMipmaps = true;
        this.reflRT.texture.minFilter = THREE.LinearMipmapLinearFilter;
      }
      this.refl.tRefl.value = this.reflRT.texture;
      this.reflCam.layers.set(1);
      this.disposables.push(this.reflRT);
    } else this.reflRT.setSize(w, h);
  }

  /** The floor's shine: everything that stands on it, seen from underneath. */
  private mirror() {
    const rt = this.reflRT;
    const on = this.reflOn && !!rt;
    this.refl.uReflK.value = on ? 1 : 0;
    if (!on || !rt) return;
    const c = this.reflCam;
    const m = this.cam;
    c.fov = m.fov;
    c.aspect = m.aspect;
    c.near = m.near;
    c.far = m.far;
    c.zoom = m.zoom;
    if (m.view?.enabled) c.setViewOffset(m.view.fullWidth, m.view.fullHeight, m.view.offsetX, m.view.offsetY, m.view.width, m.view.height); // (The floor's shine slides with the picture.)
    else if (c.view?.enabled) c.clearViewOffset();
    c.updateProjectionMatrix();
    m.getWorldDirection(this.tmp);
    c.position.set(m.position.x, -m.position.y, m.position.z);
    c.lookAt(c.position.x + this.tmp.x, c.position.y - this.tmp.y, c.position.z + this.tmp.z);
    const r = this.renderer;
    const fog = this.scene.fog;
    // (No haze in the floor's shine. With the haze taken away altogether every material was built a second time for
    // this one picture, the players' among them, seconds each on a first open: a haze that starts beyond everything
    // gives the same picture point for point from the one build.)
    this.scene.fog = fog ? NO_HAZE : null;
    r.setRenderTarget(rt);
    r.setClearColor(0x000000);
    r.clear();
    // (Only the foot of each man is wanted in the wood: athlete/edge.ts.)
    EDGE.uFade.value = this.arc ? (this.six ? 0.95 : 0.38) : 0;
    r.render(this.scene, c);
    EDGE.uFade.value = 0;
    r.setRenderTarget(null);
    r.setClearColor(this.arc ? 0x0b0a24 : 0x07090d);
    this.scene.fog = fog;
  }

  /** The first men are being made a few at a time (built, portions=1). */
  private partly = false;
  /** Make (or remake) the players when who is on the floor changes. At most `most` of them now: false while some are still to make. */
  private sync(sim: HoopSim, kits: [CourtKit, CourtKit], most = Infinity): boolean {
    const real = realReady();
    const key = sim.ents.map((e) => `${e.pl.id}:${e.team}:${real}`);
    if (key.length === this.rigFor.length && key.every((k, i) => k === this.rigFor[i])) return true;
    if (!this.looks.length) {
      this.teamHex = [paints(kits[0]).main.getHex(), paints(kits[1]).main.getHex()];
      // (Park, in uniform because the clothes haven't come: not in the other side's color either. Real teams keep their own.)
      const spare = arcadeOn() && (sim as { park?: unknown }).park && alike(kits[0].c, kits[1].c) ? spareFor(kits[0].c) : "";
      this.looks = kits.map((kit, side) => {
        const { main, trim } = paints(side && spare ? { ...kit, c: spare } : kit);
        // Home wears the color, visitors wear white. A home team whose color IS white (Brooklyn, San Antonio) wears
        // its dark one, or both teams would be in white.
        const pale = side === 0 && lumOf(main) > 0.5;
        const body = side !== 0 ? new THREE.Color("#f3f3f0") : !pale ? main : lumOf(trim) < 0.02 ? new THREE.Color("#1d1f24") : trim;
        const edge = side !== 0 ? main.clone() : pale ? main : trim;
        // White jerseys need a dark number: a pale team color is deepened until it reads.
        for (let k = 0; side === 1 && k < 6 && edge.r * 0.21 + edge.g * 0.72 + edge.b * 0.07 > 0.16; k++) edge.multiplyScalar(0.7);
        return { body: `#${body.getHexString()}`, edge: `#${edge.getHexString()}`, ink: `#${edge.getHexString()}`, word: kit.ab };
      });
    }
    // Only the men who changed are rebuilt (a substitution), so a sub never drops a frame.
    const first = !this.partly && (!this.rigs.length || this.rigs.length !== sim.ents.length);
    if (first) {
      this.rigFor = [];
      // (Both teams with their benches, before anybody is built: the paint is built once, for whoever can come in.)
      if (arcadeOn()) sayWorn([...sim.rosters.flat(), ...sim.ents.map((e) => e.pl)].map(inkOfMan));
      this.coming.forEach((c) => c?.rig.dispose());
      this.coming = [];
      for (const r of this.rigs) {
        this.scene.remove(r.root, r.blob);
        r.dispose();
      }
      this.rigs = [];
      this.snap = true;
    }
    let made = 0, rest = false;
    sim.ents.forEach((e, i) => {
      const old = this.rigs[i];
      if (old && this.rigFor[i] === key[i]) return;
      if (made >= most) return void (rest = true);
      made++;
      if (most !== Infinity) this.rigFor[i] = key[i]!;
      this.coming[i]?.rig.dispose();
      this.coming[i] = undefined;
      const rig = new Rig(e, this.looks[e.team]!, this.shadowMat, this.blobGeo, this.renderer.capabilities.getMaxAnisotropy());
      rig.did = this.did;
      rig.heard = this.finishes.twoPhones || !arcadeMoves() ? null : this.heard;
      // (A gesture after every three of his: feel.ts.)
      rig.proud = true;
      // (A dunk lands: a short hang, the floor hits him, and he makes something of it. Arcade's moves only, feels A and B.)
      rig.quick = true;
      const enter = () => {
        const was = this.rigs[i];
        if (was) {
          this.scene.remove(was.root, was.blob);
          was.dispose();
        }
        this.scene.add(rig.root, rig.blob);
        this.rigs[i] = rig;
      };
      // (Cloth, skin and shoes: athlete/finish.ts. Not for a phone that is already being spared.)
      // (And hems and long hair that come along a moment later: athlete/sway.ts.)
      if (arcadeOn() && !this.lite) (finish(rig.root), (rig.sway = sway(rig.root)));
      // Somebody who comes in once the game is being drawn: his paint is got ready off the frame, and the man he is for stays until it is.
      if (!old || !arcadeOn()) return enter();
      const come = (this.coming[i] = { rig });
      this.ready(rig.root, () => {
        if (this.coming[i] !== come) return;
        this.coming[i] = undefined;
        enter();
      });
    });
    this.partly = rest;
    if (rest) return false;
    this.rigFor = key;
    return true;
  }
  /** Whoever is being got ready to come in, by his place on the floor. */
  private coming: ({ rig: Rig } | undefined)[] = [];
  /** `then`, once everything it takes to draw this is built (built here if it has not been), off the frame. */
  private ready(what: THREE.Object3D, then: () => void) {
    const r = this.renderer;
    r.setRenderTarget(this.picture?.target ?? null);
    const built = r.compileAsync(what, this.cam, this.scene);
    r.setRenderTarget(null);
    void Promise.race([built, new Promise((ok) => setTimeout(ok, 45000))]).then(then, then);
  }

  /** Arcade: where the ball was drawn last and how it was going, whose it was, and how far it still is from where it should be. */
  private readonly shown = new THREE.Vector3(0, -99, 0);
  private readonly going = new THREE.Vector3();
  private readonly aimed = new THREE.Vector3();
  private readonly aimV = new THREE.Vector3();
  private readonly slip = new THREE.Vector3();
  private slipT = 1;
  private slipD = 1;
  private whose = "";
  /** Seconds it has been his. */
  private hisT = 9;
  private readonly cuts = new CutOff();
  private lastHeld = -1;
  private lowPass = false;
  /** What a shot is about to do, for whoever has a hand up at it. */
  private readonly goesTo = new THREE.Vector3();
  /** Which side of each man it is going by, on this pass. */
  private readonly bySide = new Map<number, number>();
  private byOf = -1;
  /** How far his hand was from where the game threw it from. */
  private readonly passOff = new THREE.Vector3();
  /** The step somebody last got a finger on it. */
  private tippedAt = -99;
  private tippedBy = -1;
  private tipSide = 1;
  private readonly tipAt = new THREE.Vector3();
  private readonly dodge = new Map<number, number>();
  private readonly at = new THREE.Vector3();
  /** The pass in the air: from where, after how many steps in his hand, and how far it goes out to the side and up on its way. */
  private readonly fly = { from: new THREE.Vector3(), start: new THREE.Vector3(), of: -1, pt: 99, hold: 0, side: 0, up: 0, set: false, floor: false, was: undefined as number | undefined, to: new THREE.Vector3(), round: null as null | { a0: number; a1: number; r0: number; r1: number } };
  /** A pass is one flight. Out of the hand it was in, to where the hands of the man it is for are going to be, and round or over whoever stands
   *  in between by one curve that is chosen as it leaves: nothing takes hold of it on the way. */
  private flies(sim: HoopSim, dt: number): THREE.Vector3 {
    const b = sim.ball;
    const f = this.fly;
    const at = this.at;
    const him = b.pick >= 0 ? b.pick : b.to;
    const T = Math.max(3, b.pick >= 0 ? b.pT * b.pickAt : b.pT);
    const near = (i: number, to: THREE.Vector3, out: THREE.Vector3) => {
      const o = this.rigs[i]!;
      const [p, q] = [o.palmAt(0, new THREE.Vector3()), o.palmAt(1, new THREE.Vector3())];
      return out.copy(p.distanceToSquared(to) < q.distanceToSquared(to) ? p : q);
    };
    const thrower = this.lastHeld;
    if (f.of !== b.to || b.pt < f.pt) {
      f.of = b.to;
      f.set = f.floor = false;
      f.was = undefined;
      f.side = f.up = 0;
      f.start.copy(this.shown);
      const gap = thrower >= 0 && this.rigs[thrower] ? near(thrower, this.shown, _fp).distanceTo(this.shown) : 0;
      if (gap > 7) f.start.copy(_fp);
      // (Down at the floor in a dribble: up into his hand first. A finger on it: it is still there for that.)
      const tipped = sim.n - this.tippedAt < 4 && b.pT > 11;
      f.hold = tipped ? 5 : gap > 0.8 && gap <= 7 ? Math.min(Math.ceil(gap / 0.8) + 1, Math.floor(T * 0.35)) : 0;
      f.from.copy(f.start);
      // (In the hand that is on the far side of him: he brings it round in front of himself and throws it from there, not out through his own chest.)
      f.round = null;
      const me = thrower >= 0 ? this.rigs[thrower] : undefined;
      if (me && !tipped) {
        me.hipsAt(_hipsAt).lerp(me.headAt(_fp), 0.5);
        const [gx, gz] = [this.rigs[him]!.root.position.x - _hipsAt.x, this.rigs[him]!.root.position.z - _hipsAt.z];
        const g = Math.hypot(gx, gz) || 1;
        const [ox, oz] = [f.start.x - _hipsAt.x, f.start.z - _hipsAt.z];
        const [long, lat] = [(ox * gx + oz * gz) / g, (ox * gz - oz * gx) / g];
        if (long < 0.6 && Math.abs(lat) < 0.95) {
          // (Angles from the way he throws it; round by the side it is on.)
          const side = lat < 0 ? -1 : 1;
          const a0 = Math.atan2(lat, long);
          const a1 = side * Math.atan2(0.9, 0.65);
          const [r0, r1] = [Math.hypot(long, lat), 1.11];
          f.round = { a0, a1, r0, r1 };
          f.hold = Math.max(f.hold, Math.min(Math.ceil((Math.abs(f.round.a0 - a1) * 1.1 + Math.abs(r1 - r0)) / 0.7), Math.max(2, Math.floor(T * 0.35))));
        }
      }
    }
    f.pt = b.pt;
    const tipped = sim.n - this.tippedAt < b.pt + 4;
    if (b.pt <= f.hold && thrower >= 0 && this.rigs[thrower]) {
      near(thrower, this.shown, _fp);
      if (tipped) _fp.sub(f.start).clampLength(0, 0.4).add(f.start);
      const k = smooth(b.pt / Math.max(1, f.hold));
      at.copy(f.start).lerp(_fp, k);
      if (f.round) {
        const me = this.rigs[thrower]!;
        me.hipsAt(_hipsAt).lerp(me.headAt(_fv), 0.5);
        const [gx, gz] = [this.rigs[him]!.root.position.x - _hipsAt.x, this.rigs[him]!.root.position.z - _hipsAt.z];
        const g = Math.hypot(gx, gz) || 1;
        const a = lerp(f.round.a0, f.round.a1, k);
        const far = lerp(f.round.r0, f.round.r1, smooth(k * 2));
        const [long, lat] = [Math.cos(a) * far, Math.sin(a) * far];
        at.x = _hipsAt.x + (long * gx + lat * gz) / g;
        at.z = _hipsAt.z + (long * gz - lat * gx) / g;
      }
      f.from.copy(at);
    } else {
      // How far he will have come in so many seconds. He is on his way somewhere, and stops when he is there: that says more than how fast he goes.
      const goes = (i: number, secs: number, out: THREE.Vector3) => {
        const e = sim.ents[i]!;
        const v = Math.hypot(e.vx, e.vy);
        const [gx, gy] = [e.tx - e.x, e.ty - e.y];
        const g = Math.hypot(gx, gy);
        // (A man with a thumb on him goes where the thumb says; where the game last sent him means nothing.)
        const steered = (sim.human[0] && sim.ctrl[0] === i) || (sim.human[1] && sim.ctrl[1] === i);
        const with_ = steered ? -1 : g > 0.3 && v > 0.5 ? (gx * e.vx + gy * e.vy) / (g * v) : 1;
        let [mx, my] = [0, 0];
        if (with_ > 0.2) {
          const far = Math.min(g, Math.max(v, Math.min(14, g * 3)) * secs);
          if (g > 0.05) [mx, my] = [(gx / g) * far, (gy / g) * far];
        } else {
          // (Turning round, or steered by a thumb: a little of the way he is going.)
          const t = 0.3 * (1 - Math.exp(-secs / 0.3));
          [mx, my] = [e.vx * t, e.vy * t];
        }
        return out.set(this.wx(e.x + mx) - this.wx(e.x), 0, this.wz(e.y + my) - this.wz(e.y));
      };
      const w = clamp((b.pt - f.hold) / Math.max(1, T - f.hold), 0, 1);
      const left = Math.max(0, T - b.pt) / 60;
      const o = this.rigs[him]!;
      // Where his hands will be: in front of him while it is far off, and more and more where they really are.
      // (The man it is for keeps the pace he has: his hands are out for it as he runs.)
      const e_ = sim.ents[him]!;
      _fv.set(this.wx(e_.x + e_.vx) - this.wx(e_.x), 0, this.wz(e_.y + e_.vy) - this.wz(e_.y)).clampLength(0, 24).multiplyScalar(left);
      const to = _ft.copy(o.root.position).add(_fv);
      const back = _fp.copy(f.from).sub(to).setY(0);
      to.addScaledVector(back, Math.min(0.4, 1.3 / (back.length() || 1))).setY(o.root.position.y + 4.6);
      near(him, this.shown, _fp).add(_fv);
      // (Not far off that line for them: his hands come to the ball, the ball doesn't come after his hands.)
      const off = _fp.sub(to);
      const flat = Math.hypot(off.x, off.z);
      if (flat > 2) [off.x, off.z] = [(off.x * 2) / flat, (off.z * 2) / flat];
      to.addScaledVector(off, smooth((w - 0.1) / 0.8));
      // (In front of him, on the side it comes from: with his hands at his chest it would end inside him.)
      o.hipsAt(_hipsAt).lerp(o.headAt(_fp), 0.5).add(_fv.multiplyScalar(1));
      const [ix, iz] = [to.x - _hipsAt.x, to.z - _hipsAt.z];
      const [bx, bz] = [f.from.x - _hipsAt.x, f.from.z - _hipsAt.z];
      const bl = Math.hypot(bx, bz) || 1;
      const inside = 0.95 - Math.hypot(ix, iz);
      if (inside > 0) (to.x += (bx / bl) * inside), (to.z += (bz / bl) * inside);
      // (One place, that only drifts: every twitch of his arms and his feet would be a twitch of the ball.)
      if (!f.set) f.to.copy(to);
      else f.to.lerp(to, 1 - Math.exp(-dt * 11));
      to.copy(f.to);
      const [dx, dz] = [to.x - f.from.x, to.z - f.from.z];
      const l = Math.hypot(dx, dz) || 1;
      const first = !f.set;
      // (How high it goes by itself: what it is judged by is what is drawn.)
      const arc = Math.min(0.9, (T / 60) * 2);
      f.set = true;
      // He throws it at the floor: then that is where it goes, and up from there into the hands. (Which throw it is shows a step or so after it has left.)
      const down = !f.floor && b.pt <= f.hold + 3 && !b.lob && b.pick < 0 && l > 7 && T - f.hold >= 12 && Math.hypot(0.6 * l, 5) / (0.6 * (T - f.hold)) < 1.2 && !!this.rigs[thrower]?.offFloor;
      if (down) f.floor = true;
      const high = (k: number, up: number) => {
        if (!f.floor) return lerp(f.from.y, to.y, k) + (arc + up) * 4 * k * (1 - k);
        const [u, v] = [k / FLOOR_AT, (k - FLOOR_AT) / (1 - FLOOR_AT)];
        return v < 0 ? lerp(f.from.y, CT.ballR, u * (0.75 + 0.25 * u)) : lerp(CT.ballR, to.y, v * (1.5 - 0.5 * v));
      };
      // (Said on the picture nearest the floor, at 30 pictures a second too: asking only about the step before, every other bounce pass was silent there.)
      const half = Math.max(0, w - (f.was ?? w)) / 2;
      if (f.floor && (f.was ?? 0) + half < FLOOR_AT && w + half >= FLOOR_AT && this.rigs[thrower]) this.rigs[thrower]!.bounces++;
      f.was = w;
      // (A lob goes over everybody as it is.)
      if (!b.lob && (first || down || w < 0.8)) {
        // (Chosen as it leaves. After that it only gives a little, for a man still ahead of it who has moved.)
        // The one curve: as little of it as gets it past everybody. Not much to the side in a short time, or it would swerve: then it brushes him.
        const N = T - f.hold;
        const wide = Math.min(2.2, 0.45 * (N / 12) ** 2);
        const men: { at: { w: number; lat: number }[]; top: number; low: number }[] = [];
        this.rigs.forEach((m, i) => {
          if (i === him || i === thrower) return;
          m.headAt(_fp);
          // (Where he is at the height the ball comes by: bent over or leaning in, his head is a good foot from his hips.)
          m.hipsAt(_hipsAt);
          const high = clamp(((f.from.y + to.y) / 2 + arc * 0.7 - _hipsAt.y) / Math.max(0.5, _fp.y - _hipsAt.y), 0, 1);
          const [hx, hz] = [lerp(_hipsAt.x, _fp.x, high) - f.from.x, lerp(_hipsAt.z, _fp.z, high) - f.from.z];
          const w0 = clamp((hx * dx + hz * dz) / (l * l), 0, 1);
          const then = (Math.max(0, w0 - w) * N) / 60;
          // (Where he will be when it comes by, a little sooner and a little later.)
          const at_ = [0.7, 1, 1.3].flatMap((k) => {
            goes(i, then * k, _fv);
            const [mx, mz] = [hx + _fv.x, hz + _fv.z];
            const wi = (mx * dx + mz * dz) / (l * l);
            return wi > w + 0.02 && wi < 0.97 ? [{ w: wi, lat: (mx * dz - mz * dx) / l }] : [];
          });
          if (at_.length) men.push({ at: at_, top: _fp.y + 0.9, low: m.root.position.y + 2.4 });
        });
        const way = (): [number, number, number] => {
          let best = 1e9;
          let [side_, up_] = [f.side, f.up];
          for (let j = -6; j <= 6; j++)
            for (const up of f.floor ? [0] : N > 20 ? [0, 1, 2, 3, 4, 5] : N > 14 ? [0, 1, 2, 3] : [0, 0.6, 1.2]) {
              const side = (j / 6) * wide;
              let bad = Math.abs(side) * 0.12 + up * 0.09 + (first ? 0 : Math.abs(side - f.side) * 0.5 + Math.abs(up - f.up) * 0.3);
              for (const m of men)
                for (const p of m.at) {
                  const c = 4 * p.w * (1 - p.w);
                  const y = high(p.w, up);
                  if (y > m.top || y < (f.floor ? 0 : m.low)) continue;
                  bad += (Math.max(0, 1.05 - Math.abs(side * c - p.lat)) * 3) / m.at.length;
                }
              if (bad < best) [best, side_, up_] = [bad, side, up];
            }
          return [best, side_, up_];
        };
        let [least, side_, up_] = way();
        // (Off the floor only if that is as free as straight across: it comes up right in front of whoever stands by the man it is for.)
        if (down) {
          f.floor = false;
          const straight = way();
          if (straight[0] < least - 0.15) [least, side_, up_] = straight;
          else f.floor = true;
        }
        if (first || down) [f.side, f.up] = [side_, up_];
        else {
          f.side += clamp((side_ - f.side) * 0.12, -0.06, 0.06);
          f.up += clamp((up_ - f.up) * 0.12, -0.08, 0.08);
        }
      }
      const c = 4 * w * (1 - w);
      at.copy(f.from).lerp(to, w);
      at.x += (f.side * c * dz) / l;
      at.z -= (f.side * c * dx) / l;
      if (b.lob) at.y = lerp(b.z + (f.from.y - 4.6) * (1 - w), to.y, smooth((w - 0.55) / 0.45));
      else at.y = high(w, f.up);
    }
    at.y = Math.max(at.y, CT.ballR);
    if (dt > 0) at.sub(this.shown).clampLength(0, 77 * dt).add(this.shown);
    if (dt > 0) this.going.copy(at).sub(this.shown).divideScalar(dt).clampLength(0, 50);
    const whose = `pass ${b.to}`;
    this.hisT = whose === this.whose ? this.hisT + dt : 0;
    this.whose = whose;
    this.slipT = 1;
    this.aimV.copy(at).sub(this.aimed);
    this.aimed.copy(at);
    this.shown.copy(at);
    return at;
  }
  /** Knocked out of his dribble: since when, whose it is now, where it was and where it goes. */
  private away: { n: number; by: number; from: THREE.Vector3; at: THREE.Vector3; side: number } | null = null;
  private readonly awayTo = new THREE.Vector3();
  /** Who has just got it that way, and when. */
  private gotAt = -99;
  private gotBy = -1;
  /** Still on its way to him? Anything he does with it, and it is simply his. */
  private getsAway(sim: HoopSim): boolean {
    const a = this.away;
    if (!a) return false;
    const e = sim.ents[a.by]!;
    const t = sim.n - a.n;
    if (t >= 0 && t < AWAY && sim.ball.state === "held" && sim.ball.holder === a.by && !e.shot && e.mv <= 0 && !this.snap) return true;
    this.away = null;
    return false;
  }
  /** His hand is on it by the fifth step; then down past the other one, off the floor, and up into his hand on the open side. */
  private goesAway(sim: HoopSim, dt: number): THREE.Vector3 {
    const a = this.away!;
    const t = sim.n - a.n;
    [this.gotAt, this.gotBy] = [sim.n, a.by];
    const e = sim.ents[a.by]!;
    const me = this.rigs[a.by]!.root.position;
    const other = this.rigs[this.lastHeld >= 0 && this.lastHeld !== a.by ? this.lastHeld : e.man]?.root.position ?? a.from;
    const [ux, uz] = [other.x - me.x, other.z - me.z];
    const l = Math.hypot(ux, uz) || 1;
    // (The side of the two of them it is on already.)
    if (!a.side) a.side = ((a.from.x - me.x) * uz - (a.from.z - me.z) * ux) / l < 0 ? -1 : 1;
    const left = (AWAY - t) / 60;
    this.awayTo.set(me.x + (0.5 * ux + 1.25 * a.side * uz) / l + (this.wx(e.x + e.vx) - this.wx(e.x)) * left, 2.9, me.z + (0.5 * uz - 1.25 * a.side * ux) / l + (this.wz(e.y + e.vy) - this.wz(e.y)) * left);
    const at = this.at;
    const palm = (to: THREE.Vector3) => [0, 1].map((i) => this.rigs[a.by]!.palmAt(i as 0 | 1, new THREE.Vector3())).sort((p, q) => p.distanceToSquared(to) - q.distanceToSquared(to))[0]!;
    if (t <= TAKEN) {
      // (He was taking it across to that side himself: it goes to meet the hand.)
      const p = palm(this.shown);
      at.copy(p.sub(a.from).clampLength(0, 3.4).multiplyScalar(smooth(t / TAKEN)).add(a.from));
      a.at.copy(at);
    } else {
      const w = (t - TAKEN) / (AWAY - TAKEN);
      // (Up into the hand that is there for it, wherever that has got to.)
      this.awayTo.lerp(palm(this.awayTo), smooth(w * 1.4 - 0.4));
      at.copy(a.at).lerp(this.awayTo, w);
      const c = 4 * w * (1 - w) * 0.7 * a.side;
      at.x += (c * uz) / l;
      at.z -= (c * ux) / l;
      at.y = w < 0.5 ? lerp(a.at.y, CT.ballR, (w * 2) ** 1.4) : lerp(CT.ballR, this.awayTo.y, 1 - (2 - w * 2) ** 1.6);
    }
    at.y = Math.max(at.y, CT.ballR);
    if (dt > 0) {
      at.sub(this.shown).clampLength(0, 77 * dt).add(this.shown);
      this.going.copy(at).sub(this.shown).divideScalar(dt).clampLength(0, 50);
    }
    this.whose = "away";
    this.hisT = 0;
    this.slipT = 1;
    this.aimV.set(0, 0, 0);
    this.aimed.copy(at);
    this.shown.copy(at);
    return at;
  }
  /** The ball as it is seen. The game has it at a man's middle, or gives it to one who is not touching it yet; here it leaves the hand it was
   *  in, goes round whoever is in the way, and comes into the hand that has it next. It is never anywhere it could not have got to. */
  private showBall(sim: HoopSim, holder: number, dt: number, x: number, y: number, z: number): THREE.Vector3 {
    const b = sim.ball;
    const blockBy = knocker(sim);
    const at = this.at.set(x, y, z);
    const palm = (i: number, both: boolean) => {
      const r = this.rigs[i];
      if (!r) return null;
      const [p, q] = [r.palmAt(0, new THREE.Vector3()), r.palmAt(1, new THREE.Vector3())];
      return both && p.distanceTo(q) < 1.6 ? p.lerp(q, 0.5) : p.distanceToSquared(at) < q.distanceToSquared(at) ? p : q;
    };
    if (arcadeMoves() && b.state === "pass" && b.pT > 0 && !(b.lob && (sim.arc as { stunt?: { glass?: unknown } | null } | null)?.stunt?.glass) && !this.snap && this.shown.y > -50) return this.flies(sim, dt);
    // One on one, after a basket: it is known whose it is, and that he has it at the latest `GIVEN` steps on, wherever he is. Too far off to fetch it, he
    // is thrown it: it is in his hands as it becomes his, not only on its way then.
    const run = b.state === "net" && holder < 0 ? ((this.park(sim) as { run?: { t: number; to: number } | null } | null)?.run ?? null) : null;
    const taker = run && sim.ents[run.to];
    if (!run || !taker) this.sentAt = -1;
    else {
      const left = GIVEN - run.t;
      if (this.sentAt < 0 && left <= 28 && left > 6 && Math.hypot(taker.x - b.x, taker.y - b.y) > 3.4 + left / 3) {
        this.sentAt = run.t;
        this.sentFrom.copy(this.shown);
      }
      const to = this.sentAt >= 0 ? palm(run.to, true) : null;
      // (Right there under it: his hands are on it by the time it is his.)
      const by = this.sentAt < 0 && taker.act === "idle" && !taker.down ? smooth((run.t - 6) / (RUN.net - 6)) * (1 - smooth((Math.hypot(taker.x - b.x, taker.y - b.y) - 2) / 1.4)) : 0;
      if (by > 0) at.lerp(palm(run.to, true) ?? at, by);
      if (to) {
        const u = clamp((run.t - this.sentAt) / (GIVEN - this.sentAt), 0, 1);
        const high = Math.min(3.5, this.sentFrom.distanceTo(to) * 0.14);
        at.copy(this.sentFrom).lerp(to, u);
        at.y += 4 * high * u * (1 - u);
      }
    }
    if (b.state === "pass" && b.pT > 0) {
      const off = this.offGlass(sim, dt);
      if (off) return off;
      const him = b.pick >= 0 ? b.pick : b.to;
      const u = b.pt / b.pT / (b.pick >= 0 ? Math.max(0.05, b.pickAt) : 1);
      const to = palm(him, b.pick < 0);
      // (Off the glass to himself: up to the board and back the way it really goes, whoever it is for. His hands are still down by his hips meanwhile, and
      //  drawn to them it never got there. He takes it out of the air once it is his: below.)
      this.glassed = arcadeMoves() && !!b.lob && !!(sim.arc as { stunt?: { glass?: unknown } | null } | null)?.stunt?.glass;
      const end = this.glassed ? 0 : smooth((u - 0.15) / 0.85);
      if (to) at.lerp(to, end);
      // Round a man in the way (of where it is drawn), on the side it was going to go by him on already.
      if (b.pt <= 1) this.dodge.clear();
      const [dx, dz] = [this.wx(sim.ents[b.to]!.x) - this.wx(b.px), this.wz(sim.ents[b.to]!.y) - this.wz(b.py)];
      const l = Math.hypot(dx, dz) || 1;
      // (Thrown off the bottom of a dribble: up into his hand first, and away from there.)
      // (Out of his hand already: gone. Only a ball that was down at the floor waits the few steps it takes the two to meet.)
      const by_ = this.lastHeld >= 0 && b.pt < 9 ? palm(this.lastHeld, false) : null;
      // (Not with anybody right in front of it there, himself first of all: it would go from his far hand through him.)
      const tipped = arcadeMoves() && sim.n - this.tippedAt < b.pt + 4 && b.pT > 11;
      if (by_ && b.pt <= 1)
        this.lowPass =
          // (A finger on it as he throws it: it is still in his hands for that, and late from there on.)
          tipped ||
          this.shown.distanceTo(by_) > 1.1 &&
          b.pT > 17 &&
          l < (b.pT - 6) * 0.95 &&
          !this.rigs.some((r) => {
            const [rx, rz] = [r.root.position.x - by_.x, r.root.position.z - by_.z];
            const long = (rx * dx + rz * dz) / l;
            return long > 0.2 && long < 4 && Math.abs(rx * dz - rz * dx) / l < 1.2;
          });
      // (Every other one starts in his hand and has all the way there to get onto its line: held back, it would be late.)
      if (by_ && !this.lowPass && b.pt <= 2) this.passOff.copy(by_).sub(at);
      if (this.lastHeld < 0) this.passOff.set(0, 0, 0);
      if (!this.lowPass) at.addScaledVector(this.passOff, 1 - clamp(u, 0, 1));
      let side = 0;
      let over = 0;
      this.rigs.forEach((r, i) => {
        if (sim.ents[b.to]!.from === i) return;
        // (Where the top half of him is: bent over, his head is a good way in front of his feet.)
        const him_ = r.headAt(this.tmp2);
        const w = at.y > him_.y - 0.8 ? 1 : 0.6;
        const [rx, rz] = [lerp(r.root.position.x, him_.x, w) - at.x, lerp(r.root.position.z, him_.z, w) - at.z];
        const long = (rx * dx + rz * dz) / l;
        if (Math.abs(long) > 3.2 || at.y > r.root.position.y + sim.ents[i]!.pl.ht / 12 + 0.6) return;
        const lat = (rx * dz - rz * dx) / l;
        // (Over a man who is bent down, if that is not far: in a crowd there is no way round.)
        const lift = him_.y + 1.15 - at.y;
        if (i !== him && lift < 1.7) {
          over = Math.max(over, lift * (1 - (long / 3.2) ** 2) ** 2 * (1 - smooth((Math.abs(lat) - 0.9) / 0.8)));
          return;
        }
        const s = this.dodge.get(i) ?? (lat > 0 ? -1 : 1);
        this.dodge.set(i, s);
        const need = (1.35 + s * lat) * (1 - smooth((u - (i === him ? 0.62 : 0.86)) / (i === him ? 0.3 : 0.14)));
        // (The man it is for as well, until it is right at him: it doesn't come to his hands through his back.)
        if (need > 0) side += s * need * (1 - (long / 3.2) ** 2) ** 2;
      });
      // (At once on a long one: the man nearest to it is right there in front of whoever throws it.)
      const by = smooth(Math.max(u / 0.2, b.pt / 7));
      side = clamp(side, -1.7, 1.7) * by;
      at.x += (side * dz) / l;
      at.z -= (side * dx) / l;
      at.y += over * by * (1 - smooth((u - 0.86) / 0.14));
      // (And about where it was when it was touched: the arm that throws it doesn't take it on into the man who is right on him.)
      if (tipped && b.pt <= 1) this.tipAt.copy(this.shown);
      if (by_ && tipped) by_.sub(this.tipAt).clampLength(0, 0.4).add(this.tipAt);
      if (by_ && this.lowPass) at.lerp(by_, 1 - smooth((b.pt - (tipped ? 5 : 2.5)) / (tipped ? 4 : 5.5)));
      else if (by_) at.lerp(by_, 1 - smooth((b.pt - 1) / Math.min(6, b.pT * 0.4)));
      // (Off his finger and past the side of him, never on through the man who has just leaned in for it.)
      if (tipped && b.pt < 20) {
        const h = this.rigs[this.tippedBy]?.root.position;
        if (h) {
          const [rx, rz] = [at.x - h.x, at.z - h.z];
          const [long, lat] = [(rx * dx + rz * dz) / l, (rx * dz - rz * dx) / l];
          if (b.pt <= 1) this.tipSide = lat < 0 ? -1 : 1;
          const R = 1.45;
          const past = Math.abs(long) < R ? Math.max(0, Math.sqrt(R * R - long * long) - this.tipSide * lat) * smooth((b.pt - 2) / 4) : 0;
          at.x += (this.tipSide * past * dz) / l;
          at.z -= (this.tipSide * past * dx) / l;
        }
      }
    } else if (arcadeMoves() && b.state === "shot" && b.fl && blockBy >= 0 && (sim as unknown as { pinned?: boolean }).pinned) {
      // Held on the glass: it is there at once, flat on it, and stays until his hand brings it down.
      const f = b.fl;
      if (f.t <= 1) this.pinFrom.copy(this.shown);
      const u = Math.min(1, f.t / 4);
      _aim.set(this.wx(f.x1), f.z1, this.wz(CT.boardY + CT.ballR));
      at.lerpVectors(this.pinFrom, _aim, u * (2 - u));
      if (f.t === 4) this.knock(_aim, 45);
    } else if (b.state === "shot" && b.fl && blockBy >= 0 && !(sim.arc?.rules as { stunts?: boolean } | undefined)?.stunts) {
      // Knocked away: it is his hand that does it, and the ball is there when it does.
      const to = palm(blockBy, false);
      if (to) at.lerp(to, smooth(b.fl.t / Math.max(1, b.fl.T)));
    } else if (arcadeMoves() && b.state === "shot" && b.fl && blockBy >= 0 && b.fl.t < 6) {
      // (The same where he has gone up for it by the game's word: he is there, and it gives the last of the way to his palm. Never more than that.)
      const to = palm(blockBy, false);
      if (to) at.add(to.sub(at).multiplyScalar(0.8).clampLength(0, 0.9).multiplyScalar(1 - smooth((b.fl.t - 1) / 5)));
    }
    // Somebody else's now, or suddenly somewhere else: on from where it was seen, at the pace it had, and over to there as fast as a ball goes.
    const whose = holder >= 0 ? `${holder}` : b.state === "pass" ? `pass ${b.to}` : b.state;
    const hit = b.state === "shot" && blockBy >= 0;
    // (Rolled away from everybody it is simply given to one of them, from half a court away sometimes: then it is thrown back to him, not gone and there.)
    // (So is one that is another man's after a foul, across the floor: both stand where they are, only the ball changes.)
    const back = arcadeMoves() && holder >= 0 && (this.whose === "loose" || (/^\d+$/.test(this.whose) && this.whose !== `${holder}`)) && this.shown.distanceTo(at) > 7;
    // (Until it is there, not only as it sets off.)
    const coming = back || (this.tossed > 0 && this.slipT < 1 && holder >= 0 && this.whose === `${holder}`);
    const lost = this.snap || this.shown.y < -50 || this.shown.distanceTo(at) > (coming ? 60 : 24);
    if (lost) {
      this.slipT = 1;
      this.slip.set(0, 0, 0);
      this.going.set(0, 0, 0);
      this.took = null;
    } else if (whose !== this.whose || (!hit && !this.took && this.leaps(at, holder) > 0.9)) {
      this.took = null;
      // (Suddenly somewhere else: not where it was going at the pace it was going, however fast that is.)
      this.slip.copy(this.shown).addScaledVector(this.going, dt * 0.8).sub(at);
      this.slipT = 0;
      // (Just become a man's: it is in his hands within a few steps, faster the further it was.)
      this.slipD = holder >= 0 && whose !== this.whose && arcadeMoves() ? clamp(this.slip.length() / 50, 0.05, 0.14) : clamp(this.slip.length() / 26, 0.05, 0.3);
      if (back) this.slipD = clamp(this.slip.length() / 55, 0.14, 0.5);
      // (Off the floor, the rim or out of the net into his hands: below.)
      if (holder >= 0 && (this.whose === "loose" || this.whose === "net" || (this.glassed && this.whose.startsWith("pass"))) && arcadeMoves() && !back) {
        this.took = { t: 0, T: clamp(0.12 + this.slip.length() * 0.025, 0.14, 0.24), from: this.shown.clone(), go: this.going.clone().clampLength(0, 34) };
        this.slipT = 1;
      }
      this.tossed = back ? Math.min(3.5, this.slip.length() * 0.14) : 0;
      if (back) this.slip.copy(this.shown).sub(at);
      // (A pass is there when it is there.)
      if (b.state === "pass") this.slipD = Math.min(this.slipD, Math.max(0.05, ((b.pT - b.pt) / 60) * 0.7), b.pt <= 1 ? Math.max(0.04, this.slip.length() / 40) : 1);
    }
    this.hisT = whose === this.whose ? this.hisT + dt : 0;
    this.whose = whose;
    if (lost || this.hisT === 0) this.aimV.set(0, 0, 0);
    else this.aimV.copy(at).sub(this.aimed);
    this.aimed.copy(at);
    this.slipT = Math.min(1, this.slipT + dt / this.slipD);
    at.addScaledVector(this.slip, 1 - (this.tossed ? this.slipT : smooth(this.slipT)));
    at.y += 4 * this.tossed * this.slipT * (1 - this.slipT);
    // It goes on the way it was going and is taken along by his hands, evenly: it doesn't stop dead and jump up to them.
    const k = this.took;
    // (His hands are suddenly somewhere else meanwhile: from here on again, the way it is going now.)
    if (k && k.t > 0 && this.hisT > 0 && this.aimV.length() > 1.5) Object.assign(k, { t: 0, T: Math.max(0.12, k.T - k.t), from: this.shown.clone(), go: this.going.clone().clampLength(0, 34) });
    if (k) {
      k.t += dt;
      const on = (1 - Math.exp(-14 * k.t)) / 14;
      _aim.copy(k.from).addScaledVector(k.go, on);
      _aim.y = Math.max(CT.ballR, _aim.y - 16 * k.t * k.t);
      at.lerpVectors(_aim, at, smooth(k.t / k.T));
      if (k.t >= k.T) this.took = null;
    }
    at.y = Math.max(at.y, CT.ballR);
    // A miss comes off the outside of the ring, whoever has it next: on its way to his hands it never goes down through the hoop.
    if (b.state === "loose" || (holder >= 0 && !sim.ents[holder]!.shot && this.hisT < 0.3)) {
      const rim = this.ctx.rim;
      const rz = Math.abs(at.z - rim.z) < Math.abs(at.z - (CT.len - rim.z)) ? rim.z : CT.len - rim.z;
      const [ox, oz] = [at.x - rim.x, at.z - rz];
      const o = Math.hypot(ox, oz);
      // (Just off the iron and on its way up it can't fall through: moved aside there it seemed to jump half a foot as it hit.)
      const falls = holder >= 0 ? 1 : smooth(-b.vz / 4);
      const least = 1.2 * falls * smooth((CT.rimH + 1.1 - at.y) / 0.6) * smooth((at.y - CT.rimH + 1.6) / 0.6);
      if (o < least) {
        // (Straight out from the middle of it, or out over the floor if it is right there.)
        let [ux, uz] = o > 0.05 ? [ox / o, oz / o] : [0, rz < CT.half ? 1 : -1];
        // (Not into the face of whoever is up there with it: past him, on the side it is on already.)
        for (const m of this.rigs) {
          const h = m.headAt(this.tmp2);
          const [hx, hz] = [h.x - rim.x, h.z - rz];
          const far = Math.hypot(hx, hz);
          if (h.y < CT.rimH - 1.6 || far > 2.6 || far < 0.01 || (ux * hx + uz * hz) / far < 0.3) continue;
          const side = ux * hz - uz * hx > 0 ? 1 : -1;
          [ux, uz] = [(side * hz) / far, (-side * hx) / far];
          break;
        }
        at.x = rim.x + ux * least;
        at.z = rz + uz * least;
      }
    }
    // Whatever put it there, a pass goes by a man and not through him: by as much as it takes, on the side of him it is on.
    // (The one he is thrown after a basket as well.)
    const sent = run && this.sentAt >= 0;
    const his = sent ? run.to : b.to;
    if (arcadeMoves() && (b.state === "pass" || sent) && !lost) {
      if (this.byOf !== his || (sent ? run.t <= this.sentAt : b.pt <= 1)) this.bySide.clear();
      this.byOf = his;
      const [dx, dz] = sent ? [this.wx(taker!.x) - this.sentFrom.x, this.wz(taker!.y) - this.sentFrom.z] : [this.wx(sim.ents[b.to]!.x) - this.wx(b.px), this.wz(sim.ents[b.to]!.y) - this.wz(b.py)];
      const l = Math.hypot(dx, dz) || 1;
      this.rigs.forEach((r, i) => {
        const hips = r.hipsAt(_hipsAt);
        const head = r.headAt(this.tmp2);
        if (at.y < hips.y - 0.6 || at.y > head.y + 0.6) return;
        const t = clamp((at.y - hips.y) / Math.max(0.3, head.y - hips.y), 0, 1);
        const [rx, rz] = [at.x - lerp(hips.x, head.x, t), at.z - lerp(hips.z, head.z, t)];
        const [long, lat] = [(rx * dx + rz * dz) / l, (rx * dz - rz * dx) / l];
        if (Math.abs(long) > 1.8 || Math.abs(lat) > 1.8) return void this.bySide.delete(i);
        const s = this.bySide.get(i) ?? (lat < 0 ? -1 : 1);
        this.bySide.set(i, s);
        const need = (i === his || (!sent && i === b.pick) ? 0.55 : 0.85) * (1 - (long / 1.8) ** 2) - s * lat;
        if (need <= 0) return;
        at.x += (s * need * dz) / l;
        at.z -= (s * need * dx) / l;
      });
    }
    // (77 feet a second, whatever is asked of it.)
    if (!lost && dt > 0) at.sub(this.shown).clampLength(0, 77 * dt).add(this.shown);
    if (dt > 0) this.going.copy(at).sub(this.shown).divideScalar(dt).clampLength(0, 50);
    if (lost) this.going.set(0, 0, 0);
    this.shown.copy(at);
    return at;
  }
  /** After a basket, one on one: the step it was thrown to him on (−1 = not), and from where. */
  private sentAt = -1;
  private readonly sentFrom = new THREE.Vector3();
  /** How far the ball is asked to be from where it was going. (A dribble down at the floor turns there, up or down: that is no leap.) */
  private leaps(at: THREE.Vector3, holder: number): number {
    _aim.copy(at).sub(this.aimed).sub(this.aimV);
    if (holder >= 0 && Math.min(at.y, this.aimed.y) < 1.7 && Math.abs(at.y - this.aimed.y) < 1 && this.aimV.y < 0 && !this.rigs[holder]!.carries) _aim.y = 0;
    return _aim.length();
  }
  /** Where it left his hand (off-board.ts has the rest of its way). */
  private readonly letFrom = new THREE.Vector3();
  /** Thrown off the glass, to himself or to the man behind him: up to the board and off it as a ball flies, and there when the game says. */
  private offGlass(sim: HoopSim, dt: number): THREE.Vector3 | null {
    const b = sim.ball;
    const g = (sim.arc as { stunt?: { glass?: { x: number; y: number } | null } | null } | null)?.stunt?.glass;
    this.glassed = arcadeMoves() && !!b.lob && !!g && b.pick < 0 && !this.snap && this.shown.y > -50;
    if (!this.glassed || !g) return null;
    const at = this.at;
    const hand = this.lastHeld >= 0 ? this.rigs[this.lastHeld] : undefined;
    if (b.pt <= LET && hand) {
      // (Still on its way up in his hand: the nearer one, as he throws it.)
      const [p, q] = [hand.palmAt(0, new THREE.Vector3()), hand.palmAt(1, new THREE.Vector3())];
      at.copy(p.distanceToSquared(this.shown) < q.distanceToSquared(this.shown) ? p : q).sub(this.shown).clampLength(0, 60 * dt).add(this.shown);
      this.letFrom.copy(at);
    } else {
      // (To where he will have it: that near to the rim, on the side he comes from.)
      const e = sim.ents[b.to]!;
      const near = Math.min(1, 3.6 / (Math.hypot(e.x - CT.rimX, e.y - CT.rimY) || 1));
      const T = boardAt(b.pT, STUNT.hit);
      const u = clamp((b.pt - T) / Math.max(1, b.pT - T), 0, 1) ** 2;
      const board = [this.wx(g.x), STUNT.high, this.wz(CT.boardY + CT.ballR)] as const;
      const to = [this.wx(lerp(CT.rimX + (e.x - CT.rimX) * near, e.x, u)), 10.3, this.wz(lerp(CT.rimY + (e.y - CT.rimY) * near, e.y, u))] as const;
      at.fromArray(offBoard(b.pt, b.pT, STUNT.hit, this.letFrom.toArray(), board, to));
      if (b.pt === T) this.knock(at, this.going.length());
    }
    if (dt > 0) this.going.copy(at).sub(this.shown).divideScalar(dt).clampLength(0, 50);
    const whose = `pass ${b.to}`;
    this.hisT = whose === this.whose ? this.hisT + dt : 0;
    this.whose = whose;
    this.slipT = 1;
    this.took = null;
    this.aimV.copy(at).sub(this.aimed);
    this.aimed.copy(at);
    this.shown.copy(at);
    return at;
  }
  /** Where the ball was as a hand put it on the glass. */
  private readonly pinFrom = new THREE.Vector3();
  /** Seconds since something hit the backboard, and how hard; and how hard the rim was hit last (1: as a jumper that comes off it). */
  private boardT = 9;
  private boardK = 0;
  private rimK = 1;
  /** The board is hit, that fast (feet a second): it answers by as much, and the rim on it a little. */
  private knock(at: THREE.Vector3, fast: number) {
    this.boardT = 0;
    this.hit.board = this.boardK = hardness(fast);
    if (this.rimT > 0.3) (this.rimT = 0.12), (this.rimK = this.boardK * 0.5);
    this.fx.spawn("star", at.x, at.y, at.z, 0xffffff, 0.6, 2.6, 0.2, 0.7);
  }
  /** The pass on its way comes off the glass. */
  private glassed = false;
  /** A ball nobody had, just become somebody's: how long it has been, from where and how fast it came. */
  private took: { t: number; T: number; from: THREE.Vector3; go: THREE.Vector3 } | null = null;
  /** How high a ball goes that is thrown back to him. */
  private tossed = 0;
  private readonly wall = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] as const;
  /** The shot whose block he has been shown making. */
  private knocked: unknown = null;

  /** The dive he has been shown starting (the step it ends on). */
  private dived = -1;
  /** React to what just happened in the game (net, rim, release flash). */
  events(sim: HoopSim, evs: readonly Ev[]) {
    for (const ev of evs) {
      if (arcadeMoves()) this.playFaces.looks.hears(ev);
      if (ev.k === "move" && this.rigs[ev.e]) this.rigs[ev.e]!.movedAt = ev.n;
      if (ev.k === "steal" || ev.k === "reb") this.wonAt = ev.n;
      if (ev.k === "move" && sim.ents[ev.e]) this.rigs[arcadeMoves() ? beatenMan(sim.ents[ev.e]!, ev.beat, sim.ents) : sim.ents[ev.e]!.man]?.beat(ev.timed ? ev.beat : 0, ev.n);
      this.react(sim, ev);
      // (Backing down: a shoulder into the man on his back.)
      if (ev.k === "bump") this.rigs[ev.e]?.shoulder(false), this.rigs[ev.on]?.shoulder(true);
      if (ev.k === "make" && ev.kind === "dunk") this.slam = { e: ev.e, at: this.clock };
      // (Dunked on: the ball is dead after it, so he may lie there for a moment. rules.ts puts very few of them down itself.)
      const over = ev.k === "make" && ev.kind === "dunk" && sim.park?.rules.court && has("bk_sit", "nba") ? ev.over : undefined, it = over === undefined ? undefined : sim.ents[over];
      if (downToo(over, sim.park?.check, !it || !!it.down)) {
        const [him, by] = [this.rigs[over]!, this.rigs[(ev as { e: number }).e]!];
        him.laidOut(it!.z > 0.4 ? "flat" : "sat", him.root.position.x - by.root.position.x, him.root.position.z - by.root.position.z, sim.n);
      }
      if (this.park(sim) && ev.k === "make") this.back = { team: sim.ents[ev.e]?.team ?? 0, n: ev.n };
      const ck = ev as unknown as { k: string; n: number; e: number; by: number; T?: number };
      if (ck.k === "check" && this.park(sim)?.rules?.court && sim.ball.holder === ck.by && this.rigs[ck.e] && this.rigs[ck.by] && has("k_word_b", "nba")) {
        this.tapped = !!this.park(sim)?.check?.skip;
        this.checked = this.wants && PASSES[this.wants] ? this.wants : passOf(ck.n, this.checked);
        const [was, now] = [this.rigs[ck.by]!.root.position, sim.ents[ck.by]!];
        const cut = Math.hypot(this.wx(now.x) - was.x, this.wz(now.y) - was.z) > 5;
        this.check = new Across(ck.e, ck.by, this.checked, ck.T ?? 128, cut ? null : (this.ball.position.toArray() as [number, number, number]));
        this.takes(this.check, 0.13);
      } else if (ck.k === "check" && this.park(sim) && !this.park(sim)!.rules?.court && !this.flows(sim) && this.rigs[ck.e] && this.rigs[ck.by] && has("k_word_b", "nba")) {
        this.tapped = !!this.park(sim)?.check?.skip;
        this.checked = this.wants ?? checkOf(ck.n, this.checked, ck.T, sim.score[sim.ents[ck.by]!.team]! > sim.score[sim.ents[ck.e]!.team]!);
        if (!has(`k_${this.checked}_b`, "nba")) this.checked = "firm";
        // (The clock ran out: the game puts the two up top there and then, as in a cut. The ball goes with them, it doesn't race after them across the court.)
        const [was, now] = [this.rigs[ck.e]!.root.position, sim.ents[ck.e]!];
        const cut = Math.hypot(this.wx(now.x) - was.x, this.wz(now.y) - was.z) > 5;
        this.check = new Check(ck.e, ck.by, this.checked, ck.T ?? 84, cut ? null : (this.ball.position.toArray() as [number, number, number]));
        // (Whoever is still coming down from his basket lands first: he takes it up from there, `checks`.)
        for (const [i, w] of [[ck.e, "a"], [ck.by, "b"]] as const) if (!this.rigs[i]!.aloft) this.rigs[i]!.scene(`k_${this.checked}_${w}` as Move, { flip: false, top: false, in: 0.13, secs: (ck.T ?? 84) / 60 });
        // (Tapped on the way up there: no time for anything but the nod, and down.)
        if ((ck.T ?? 84) < CHECK_SHORT) {
          const c = this.check;
          c.hurry(ck.T!);
          for (const [i, w] of [[ck.e, "a"], [ck.by, "b"]] as const) if (!this.rigs[i]!.aloft) this.rigs[i]!.scene(`k_${this.checked}_${w}` as Move, { flip: false, top: false, in: 0.08, secs: ck.T! / 60 / (1 - c.f / CHECK_LONG), from: c.f / CHECK_LONG });
        }
      }
      if (arcadeMoves()) for (const f of feelOf(ev, sim.ents, this.felt)) if (f.i !== this.comes?.i) this.rigs[f.i]?.feel(f.id, f.wait, ev.n);
      const f = this.finishes.see(ev, sim.ents, (i) => this.rigs[i]?.righty ?? true, arcadeMoves(), !!this.park(sim) && ev.k === "gather" && this.burning(sim, ev.e), !!sim.game && sim.q >= 4 && sim.gclock < 24 * 60 && Math.abs(sim.score[0] - sim.score[1]) <= 3);
      if (f && ev.k === "gather" && this.rigs[ev.e]) this.rigs[ev.e]!.finish = f;
      const rim = this.ctx.rim;
      if (ev.k === "make") {
        this.netT = 0;
        if (!ev.swish) (this.rimT = 0), (this.rimK = ev.kind === "dunk" ? 1.6 : 1);
        const col = this.teamHex[sim.ents[ev.e]?.team ?? 0];
        const big = ev.kind === "dunk" || ev.pts === 3;
        this.fx.spawn("ring", rim.x, rim.y - 0.7, rim.z, 0xffffff, 1.4, big ? 7 : 4.2, big ? 0.7 : 0.5, 0.85);
        if (big) this.fx.spawn("ring", rim.x, rim.y - 0.2, rim.z, col, 1, 11, 0.9, 0.9);
        if (ev.kind === "dunk") {
          this.fx.spawn("star", rim.x, rim.y, rim.z, 0xfff2c8, 1.5, 8, 0.4, 1);
          this.fx.spawn("glow", rim.x, rim.y, rim.z, col, 3, 13, 0.6, 0.8);
          // And one across the floor under him.
          this.fx.spawn("ring", rim.x, 0.06, rim.z, col, 2, ev.oop || ev.over !== undefined ? 24 : 16, 0.7, 0.9);
        } else if (ev.call === "perfect") {
          // Let go on the very step: a flash at the net, and it runs out over the floor.
          this.fx.spawn("star", rim.x, rim.y - 0.5, rim.z, 0xffffff, 2, 12, 0.36, 1);
          this.fx.spawn("glow", rim.x, rim.y - 0.6, rim.z, 0x9dffc8, 3, 15, 0.5, 0.95);
          this.fx.spawn("ring", rim.x, rim.y - 0.8, rim.z, 0x35e08a, 1, 13, 0.6, 1);
          this.fx.spawn("ring", rim.x, 0.06, rim.z, 0x35e08a, 2, 18, 0.7, 0.8);
        } else if (ev.call === "jumper") {
          this.fx.spawn("star", rim.x, rim.y - 0.7, rim.z, 0xffffff, 1.4, ev.pts === 3 ? 8.5 : 6.5, 0.4, 1);
          this.fx.spawn("glow", rim.x, rim.y - 0.8, rim.z, ev.pts === 3 ? col : 0xffffff, 2.2, ev.pts === 3 ? 11 : 8, 0.55, 0.95);
        } else if (ev.swish) this.fx.spawn("glow", rim.x, rim.y - 0.8, rim.z, 0xffffff, 1, 4.5, 0.45, 0.7);
      } else if (ev.k === "miss" && !ev.air) {
        this.rimT = 0;
        // (As hard as it comes: a floater hardly, a dunk off the back of it with the board as well.)
        this.rimK = ev.kind === "dunk" ? 1.8 : clamp(this.going.length() / 28, 0.35, 1.4);
        this.hit.rim = this.rimK;
        if (arcadeMoves()) (this.boardT = 0), (this.boardK = this.rimK * 0.35);
        this.fx.spawn("star", this.ball.position.x, this.ball.position.y, this.ball.position.z, 0xffc37a, 0.5, 2.1, 0.22, 0.8);
      } else if (ev.k === "block") this.fx.spawn("star", this.ball.position.x, this.ball.position.y, this.ball.position.z, 0xff6a4a, 1.2, 6.5, 0.4, 1);
      else if (ev.k === "steal") this.fx.spawn("star", this.lastBall.x, this.lastBall.y, this.lastBall.z, 0xffffff, 0.8, 4.2, 0.32, 0.95);
      else if (ev.k === "move") {
        const e = sim.ents[ev.e];
        if (e) this.fx.spawn("puff", this.wx(e.x), 0.5, this.wz(e.y), 0xfff4e2, 1.2, 4, 0.5, ev.timed ? 0.4 : 0.22, 1.2);
      } else if (ev.k === "bounce" && ev.v > 5) this.fx.spawn("puff", this.ball.position.x, 0.3, this.ball.position.z, 0xfff4e2, 0.5, 1.6, 0.3, 0.2, 0.6);
      else if (ev.k === "release" && !ev.auto && ev.kind !== "dunk") {
        const e = sim.ents[ev.e]!;
        this.flashT = 0;
        this.flashColor = GRADE_COLOR[ev.grade] ?? 0xffffff;
        this.flashAt.set(this.wx(e.x), 0.05, this.wz(e.y));
      }
    }
  }

  /** A team that has just caught fire, until play stops and there is time to show it. */
  private lit: { team: 0 | 1; n: number } | null = null;
  /** Two men sharing it (duo.ts): after a big basket, a block, a foul drawn. */
  private readonly duo = new Duo();
  private readonly clear5 = new Clear5();
  private alone: Bit | null = null;
  private shared(sim: HoopSim, i: number, n: number, often: number, alone: Bit | null = null): boolean {
    const a = sim.ents[i];
    if (!a || !arcadeMoves()) return false;
    const near = Math.min(...sim.ents.filter((o) => o !== a && o.team === a.team).map((o) => Math.hypot(o.x - a.x, o.y - a.y)));
    const yes = this.duo.want(i, n, often, a.pl.id, near);
    if (yes) this.alone = alone;
    this.duo.onAlone ??= (who, at) => void (this.alone && this.rigs[who]?.act(this.alone, undefined, undefined, at));
    return yes;
  }
  /** His takeover has just come on: what he is going to make of it, as soon as nothing is asked of him. */
  private comes: { i: number; id: Lit; n: number; at: number; seen: number } | null = null;
  private makesOfIt(sim: HoopSim, holder: number) {
    const c = this.comes, e = c && sim.ents[c.i], r = c && this.rigs[c.i];
    if (!c || !e || !r) return;
    const since = sim.n - c.n;
    if (since < 0 || since > LIT_FOR) return void (this.comes = null);
    // (Play set up again can cut him off as he begins: then it was never seen, and he has another go.)
    if (c.at >= 0) {
      if (r.glad) c.seen++;
      if (c.seen >= LIT_SEEN) return void (this.comes = null);
      if (r.glad || sim.n - c.at < 15) return;
      c.at = -1;
      c.seen = 0;
    }
    const b = sim.ball;
    const busy = holder === c.i || !!e.shot || e.jump > 0 || (b.state === "pass" && b.to === c.i) || (sim.phase === "live" && holder >= 0 && e.man === holder);
    const how = litNow({ idle: r.idle, busy, pace: r.pace, since });
    if (!how) return;
    r.act("cheer", undefined, how === "stand" ? c.id : undefined, sim.n);
    c.at = sim.n;
  }
  /** The step somebody last won the ball. */
  private wonAt = -999;
  /** The park (src/lib/park): its own state in the game, where there is one. */
  private park(sim: HoopSim) {
    return arcadeMoves() ? (sim as { park?: { rules?: { court?: boolean }; still?: number; check?: { t: number; given: number; skip?: boolean; tapped?: number; top: number; by: number; spots: [number, number][] } | null } | null }).park ?? null : null;
  }
  private landing: Landing | null = null;
  private trailAt = 0;
  /** The park: a blocked shot on its way into the fence with fire behind it, and how fast it was going a step ago. */
  private sent = false;
  private flew: [number, number] = [0, 0];
  /** The park: his team is on fire. */
  private burning(sim: HoopSim, i: number) {
    const f = (sim.arc as { fire?: readonly number[] } | null | undefined)?.fire;
    return !!f && sim.n < (f[sim.ents[i]?.team ?? 0] ?? 0);
  }
  /** The park's check up top, while it goes on; which one was last; and who scored, for the way back to it. */
  private check: Check | Across | null = null;
  private peek = 0;
  private peekSide = 1;
  /** The two of them take up their clips for one pass, from where it has got to. (Whoever is in the air lands first.) */
  private takes(c: Across, fade: number) {
    for (const [i, w] of [[c.a, "a"], [c.b, "b"]] as const) {
      if (this.rigs[i]!.aloft || (w === "b" && c.passed)) continue;
      const { id, secs, at } = c.clip(w);
      this.rigs[i]!.scene(id as Move, { flip: false, top: false, in: fade, secs, from: at });
    }
  }
  private checked = "";
  private across: { a: number; b: number; off: readonly [readonly [number, number], readonly [number, number]]; at: readonly [readonly [number, number], readonly [number, number]]; k: number } | null = null;
  private back: { team: number; n: number } | null = null;
  /** How far a man in a check, or walking off, is drawn from where the game has him: what is painted round his feet goes with him. */
  private stepped(i: number, way: "x" | "z") {
    return this.off || this.night || (this.across && (this.across.a === i || this.across.b === i)) ? (this.rigs[i]?.aside[way] ?? 0) : 0;
  }
  /** One on one as it was: nothing is handed over, the game goes on. (With the court rules there is a check up top there too.) */
  private flows(sim: HoopSim) {
    return !!sim.park?.rules.run && !sim.park.rules.court;
  }
  private checks(sim: HoopSim, dt: number) {
    // (From the basket until the two of them have the ball between them.)
    const stopped = this.park(sim)?.check;
    if (this.back && sim.n > this.back.n + 2 && (!stopped || stopped.given >= 0)) this.back = null;
    if (!this.off && !this.night) for (const [i, r] of this.rigs.entries()) r.walks = this.back && !(stopped && stopped.given < 0 && (i === stopped.top || i === stopped.by)) ? wayBack(sim.ents[i]?.team === this.back.team, sim.ents[i]?.pl.id ?? "", this.back.n) : "";
    const c = this.check;
    if (c) {
      // (Tapped after they had begun: it is live ten steps after that. Tapped on the way up there, it is a short one from the start.)
      if (stopped && stopped.given >= 0 && stopped.skip && !this.tapped) {
        this.tapped = true;
        const left = Math.max(4, LIVE_AFTER - Math.max(0, stopped.t - (stopped.tapped ?? stopped.t)));
        c.hurry(left);
        if (c instanceof Across) this.takes(c, 0.08);
        else for (const [i, x] of [[c.a, "a"], [c.b, "b"]] as const) if (!this.rigs[i]!.aloft) this.rigs[i]!.scene(`k_${c.id}_${x}` as Move, { flip: false, top: false, in: 0.08, secs: left / 60 / Math.max(0.05, 1 - c.f / CHECK_LONG), from: c.f / CHECK_LONG });
      }
      c.on(dt);
      if (c.over || !(stopped || sim.phase === "dead")) {
        this.check = null;
        for (const i of [c.a, c.b]) {
          this.rigs[i]!.grips = null;
          this.rigs[i]!.picks = this.rigs[i]!.lift = 0;
          this.rigs[i]!.leaves();
        }
      } else if (c instanceof Across) {
        // (He has passed it: his legs are his own again, he walks up.)
        if (c.passed) this.rigs[c.b]!.leaves();
        if (c.f > 2 && c.who !== "a") for (const [i, w] of [[c.a, "a"], [c.b, "b"]] as const) if (!(w === "b" && c.passed) && !this.rigs[i]!.in(c.clip(w).id) && !this.rigs[i]!.aloft) this.takes(c, 0.1);
      } else if (c.f > 2 && c.f < 32)
        // (Put on his spot at the last moment, a man loses what he had begun: he takes it up from where they are.)
        for (const [i, x] of [[c.a, "a"], [c.b, "b"]] as const) {
          const id = `k_${c.id}_${x}`;
          if (!this.rigs[i]!.in(id) && !this.rigs[i]!.aloft) this.rigs[i]!.scene(id as Move, { flip: false, top: false, in: 0.1, secs: c.T / 60, from: c.f / CHECK_LONG });
        }
    }
    // (With the ball he looks at the basket whatever he does. Not here: he walks up there like anybody, and turns round over the last steps.)
    const brings = stopped && sim.park?.rules.court ? stopped.by : stopped?.top;
    const up = stopped && stopped.given < 0 && sim.ball.state === "held" && sim.ball.holder === brings ? sim.ents[brings!] : undefined, his = up && stopped?.spots?.[up.i];
    if (up && his && Math.hypot(up.vx, up.vy) > 2.5 && Math.hypot(his[0] - up.x, his[1] - up.y) > TURNS_AT) this.rigs[up.i]!.facing = Math.atan2(this.wx(up.x + up.vx) - this.wx(up.x), this.wz(up.y + up.vy) - this.wz(up.y));
    // (The phone looks over the shoulder of the man up top. So the two of them stand across it, half side on: they step into it as they get
    // there and out of it as it goes live, and the ball is seen going between them.)
    const spots = this.flows(sim) ? undefined : stopped?.spots;
    // (With the court rules they stand where the game has them: far enough apart, and a little round from the line we look along.)
    const court = !!this.park(sim)?.rules?.court;
    if (stopped && spots && !this.across && spots[stopped.top] && spots[stopped.by]) {
      const [p, q] = [spots[stopped.top]!, spots[stopped.by]!].map(([x, y]) => [this.wx(x), this.wz(y)] as const) as [readonly [number, number], readonly [number, number]];
      const gap = (CHECK_GAP * (sim.ents[stopped.top]!.pl.ht + sim.ents[stopped.by]!.pl.ht)) / 24;
      this.across = { a: stopped.top, b: stopped.by, off: court ? [[0, 0], [0, 0]] : standAcross(p, q, gap, roll("across", sim.n) < 0.5 ? 1 : -1), at: [p, q], k: 0 };
    }
    const w = this.across;
    if (!w) return;
    const was = smooth(w.k);
    // (He is on his way there: it goes into his last steps, or he would be standing there and then be pushed aside. The last three quarters of a second of the walk. At the start of a game they are there already.)
    const near = stopped && (stopped.given >= 0 || [w.a, w.b].every((i, h) => Math.hypot(this.wx(sim.ents[i]!.x) - w.at[h]![0], this.wz(sim.ents[i]!.y) - w.at[h]![1]) < 13));
    w.k = clamp(w.k + dt * (near ? 1 / 0.75 : stopped ? 0 : -1 / 0.6), 0, 1);
    if (!stopped && w.k <= 0) return void (this.across = null);
    const k = smooth(w.k), v = dt > 0 ? (k - was) / dt : 0;
    for (const [h, i] of [w.a, w.b].entries()) {
      const r = this.rigs[i]!, [x, z] = w.off[h]!;
      Object.assign(r.aside, { x: r.aside.x * (1 - k) + x * k, z: r.aside.z * (1 - k) + z * k, vx: x * v, vz: z * v });
    }
    if (!stopped) return;
    const [ra, rb] = [this.rigs[w.a]!, this.rigs[w.b]!].map((r, h) => [this.wx(sim.ents[h ? w.b : w.a]!.x) + r.aside.x, this.wz(sim.ents[h ? w.b : w.a]!.y) + r.aside.z]) as [number[], number[]];
    const yaw = Math.atan2(rb[0]! - ra[0]!, rb[1]! - ra[1]!);
    if ((w.k > 0.5 && [w.a, w.b].every((i, h) => Math.hypot(this.wx(sim.ents[i]!.x) - w.at[h]![0], this.wz(sim.ents[i]!.y) - w.at[h]![1]) < TURNS_AT)) || c) for (const [i, a] of [[w.a, yaw], [w.b, yaw + Math.PI]] as const) if (!this.rigs[i]!.aloft) this.rigs[i]!.facing = a;
    if (c) for (const [i, x] of [[c.a, "a"], [c.b, "b"]] as const) {
        const r = this.rigs[i]!;
        r.grips = this.check ? c.who === x : null;
        r.picks = this.check && x === (c instanceof Across ? "b" : "a") ? c.picks : 0;
        r.lift = this.check ? (c.meets * 0.7 * (sim.ents[c.a]!.pl.ht + sim.ents[c.b]!.pl.ht - 2 * sim.ents[i]!.pl.ht)) / 24 : 0;
      }
  }
  /** One on one: how far the next man is into coming in (0…1), or null (comes-in.ts). The game stands still for it. */
  nextIn: number | null = null;
  private readonly nextMan = new ComesIn();
  /** A test page's: which exchange it is to be. */
  readonly wants: string | undefined;
  private tapped = false;
  /** The park: whoever has the ball is showing off with it. */
  private shows = false;
  /** The park: who is telling whom something. */
  private told: { i: number; to: number; n: number; says: string } | null = null;
  /** The park, once it is over: hands in the middle, and off. */
  private off: WalkOff | null = null;
  /** Career: how it ended, from the last horn on (null: it hasn't, or it is not that kind of game). */
  ending: Ending | null = null;
  private night: NightEnd | null = null;
  /** The thin ring under the man a pass would go to (rules `aim`). */
  private wouldGet: THREE.Mesh | null = null;
  /** And the mark over his head, drawn over everybody, for when a man in front hides the ring. */
  private overHim: THREE.Sprite | null = null;
  /** Any other five on five at the last horn: the same staging as Career's (night-end.ts). Career's own `ending` comes first. */
  private horn: Ending | null = null;
  /** How far the picture has slid for the card over its right third (part of its width). */
  private shift = 0;
  /** The picture as the horn went, and where it goes from there. */
  private nightCam: { from: THREE.Vector3; turn: THREE.Quaternion; zoom: number; to: ReturnType<NightEnd["seen"]> | null } | null = null;
  private together(sim: HoopSim, dt: number, holder: number) {
    if (this.off && sim.phase !== "final") {
      this.off = null;
      for (const r of this.rigs) r.walks = "";
    }
    if (sim.phase !== "final") this.horn = null;
    const last = this.ending ?? this.horn;
    if (!last || sim.phase !== "final") {
      if (this.night) for (const r of this.rigs) r.walks = "";
      this.night = null;
    } else if (arcadeMoves()) {
      const end = last;
      const men = sim.ents.map((e, i) => ({ x: this.wx(e.x), z: this.wz(e.y), tall: e.pl.ht / 12, wt: e.pl.wt ?? 212, free: this.rigs[i]!.down, won: e.team === end.won, id: e.pl.id }));
      if (!this.night) {
        this.night = new NightEnd(men, end, CT.half * 2, (id) => has(id, "nba"), (id) => (infoOf(id as Move).n - 1) / 30 / 1.12, (i, id) => this.rigs[i]?.act("cheer", undefined, id, sim.n + i));
        for (const [i, m] of men.entries()) if (!m.won) this.rigs[i]!.sobers();
        this.nightCam = { from: this.cam.position.clone(), turn: this.cam.quaternion.clone(), zoom: this.cam.zoom, to: null };
        // (Paper from the roof is for the home crowd, on a night that was worth it.)
        if (end.won === 0) end.big ? this.arena?.win() : this.arena?.cheer(1);
      }
      this.night.step(men, dt).forEach((d, i) => {
        const r = this.rigs[i]!;
        Object.assign(r.aside, { x: d.x, z: d.z, vx: d.vx, vz: d.vz });
        r.facing = d.yaw;
        r.walks = d.gait;
        // (What he would have made of his own last basket, had it been enough.)
        if (!men[i]!.won) r.sobers(/^ef_/);
      });
      const c = this.nightCam;
      if (c) c.to ??= this.park(sim) && !this.ending ? parkEye(this.night, new NightEnd(men, end, CT.half * 2, (id) => has(id, "nba"), (id) => (infoOf(id as Move).n - 1) / 30 / 1.12, () => undefined), men, [c.from.x, c.from.z]) : this.night.seen([c.from.x, c.from.z], this.ending ? 1 : 1.3); // (all five of them in it)
      return;
    }
    if (this.off) {
      const won = sim.score[0] > sim.score[1] ? 0 : 1;
      this.off.step(sim.ents.map((e, i) => ({ x: this.wx(e.x), z: this.wz(e.y), tall: e.pl.ht / 12, free: this.rigs[i]!.down, won: e.team === won, id: e.pl.id })), dt).forEach((d, i) => {
        const r = this.rigs[i]!;
        Object.assign(r.aside, { x: d.x, z: d.z, vx: d.vx, vz: d.vz });
        r.facing = d.yaw;
        r.walks = d.gait;
      });
      return;
    }
    this.makesOfIt(sim, holder);
    const dead = sim.phase === "dead" || sim.phase === "ft";
    if (this.lit && (dead || sim.n - this.lit.n > 420)) {
      const { team, n } = this.lit;
      this.lit = null;
      if (dead) sim.ents.forEach((e, i) => e.team === team && holder !== i && this.rigs[i]!.act("cheer", undefined, (i + n) % 2 ? "e_fire" : "e_firetap", sim.n));
    }
    const men = sim.ents.map((e, i) => ({ x: this.wx(e.x), z: this.wz(e.y), tall: e.pl.ht / 12, wt: e.pl.wt ?? 212, free: this.rigs[i]!.idle && holder !== i && !e.shot && e.jump <= 0, going: this.rigs[i]!.pace, team: e.team, id: e.pl.id }));
    const on = this.duo.step(men, sim.n, dead && !this.snap, dt, (id) => has(id, "nba"), (id) => (infoOf(id as Move).n - 1) / 30 / 1.12, (i, id) => this.rigs[i]!.act("cheer", undefined, id, sim.n));
    for (const r of this.rigs) r.facing = null;
    // (He says it to him, not to the fence.)
    const w = this.told, r = w && this.rigs[w.i];
    if (w && w.says && sim.n - w.n >= 14 && r?.idle) {
      // (A beat later, when it is plain who takes it out: not to a man he has to guard.)
      const out = (sim.arc as { out?: { by: number } | null } | undefined)?.out;
      if (sim.ball.holder !== w.to && out?.by !== w.to) {
        r.act("cheer", undefined, w.says, w.n);
        w.says = "";
      }
    }
    if (w && sim.n - w.n > (w.says ? 85 : 200)) this.told = null;
    else if (w && r && /^e_(yap|shoo)$/.test(r.glad) && r.pace < 5) r.facing = Math.atan2(this.wx(sim.ents[w.to]!.x) - this.wx(sim.ents[w.i]!.x), this.wz(sim.ents[w.to]!.y) - this.wz(sim.ents[w.i]!.y));
    for (const p of on ?? []) {
      const r = this.rigs[p.i]!;
      r.aside.x += (p.x - r.aside.x) * p.k;
      r.aside.z += (p.z - r.aside.z) * p.k;
      if (p.k > 0.05) r.facing = p.yaw;
    }
  }

  /** The building and the players answer: boards, crowd, a fist pump, hands on heads. */
  private react(sim: HoopSim, ev: Ev) {
    const lit = arcadeMoves() ? litBy(ev, sim.ents, (id) => has(id, "nba")) : undefined;
    if (lit) this.comes = { i: (ev as { e: number }).e, id: lit, n: ev.n, at: -1, seen: 0 };
    const a = this.arena;
    // The crowd is the home team's (team 0 in a game, the offense on the practice floor).
    const home = (i: number) => (sim.ents[i]?.team ?? 0) === 0;
    const bench = arcadeMoves() && a && "bench" in a ? upFor(ev, (i) => sim.ents[i]?.team as 0 | 1 | undefined) : null;
    if (bench) (a as ArcadeSet["arena"]).bench(bench.team, bench.k);
    if (ev.k === "sub" && arcadeMoves() && a && "subIn" in a) (a as ArcadeSet["arena"]).subIn(ev.team);
    // (Words of the arcade game's own, that not every copy of it says yet: a jump at a shot, and a dive on the floor.)
    const own = ev as unknown as { k: string; n: number; e: number; on?: number; how?: string; hit?: number; early?: boolean; ok?: boolean; T?: number; dx?: number; dy?: number };
    if (own.k === "up") this.rigs[own.e]?.rises(own.how === "chase", own.hit ?? 12, !!own.early, this.rigs[own.on ?? -1]?.root.position, this.ctx.rim);
    else if (own.k === "down") {
      // (Which way he slides is on the game's floor: turned round for the away team, as a wind-up is. The falls drawn for it once they are here.)
      const [x, z] = this.flip ? [-(own.dx ?? 0), -(own.dy ?? 0)] : [own.dx ?? 0, own.dy ?? 0];
      // (Ankle Breaker: he sits there, and the camera stays on it for half a second.)
      const brokeHim = ev.k === "down" && ev.how === "ankles" && owns(sim, sim.ents[ev.by], "hot.ply");
      // (Through Contact: he is knocked back onto his seat, with a flash where they met.)
      const bumped = ev.k === "down" && ev.how === "stumble" && owns(sim, sim.ents[ev.by], "pure.fin");
      const [p, q] = bumped ? [this.rigs[ev.e]?.root.position, this.rigs[ev.by]?.root.position] : [];
      if (p && q) for (const [kind, s1, T] of [["star", 9, 0.34], ["glow", 7, 0.42]] as const) this.fx.spawn(kind, (p.x + q.x) / 2, 4.2, (p.z + q.z) / 2 + 0.6, kind === "star" ? 0xffffff : 0x6fb4ff, 2, s1, T, 1);
      if (bumped) this.punch = Math.max(this.punch, 0.9);
      if (brokeHim) this.stands = 0.5;
      if (ev.k === "down" && has("bk_sit", "nba")) this.rigs[ev.e]?.fall(ev.how, x, z, ev.T, ev.n, ev.slide ? "bk_slide" : brokeHim ? "bk_sit" : bumped ? "pf_sat" : "");
      else this.rigs[own.e]?.falls(own.T ?? 60, x, z);
      // (Broken: the man with the ball has a moment to look at him.)
      if (ev.k === "down" && ev.how === "ankles") this.rigs[ev.by]?.admires(this.rigs[ev.e]!.root.position, ev.n);
      // (Dunked on: a knee goes into him.)
      if (ev.k === "down" && ev.how !== "ankles" && ev.how !== "stumble") this.rigs[ev.by]?.hits(this.rigs[ev.e]?.root.position);
    }
    else if (own.k === "dive") this.rigs[own.e]?.act("dive", undefined, own.ok ? "ok" : "lost", own.n);
    if (ev.k === "pass") {
      const to = sim.ents[ev.to];
      if (this.rigs[ev.e]) this.rigs[ev.e]!.moment = to && arcadeMoves() ? momentOf(sim.ents, sim.ents[ev.e]!, to, sim.n - this.wonAt, onFire(sim, sim.ents[ev.e]!.team), sim.ents[ev.e]!.team === 0 ? ((this.park(sim) as { rules?: { wins?: number } } | null)?.rules?.wins ?? 0) : 0) : null;
      const him = this.rigs[ev.to];
      if (him) him.takes = to && arcadeMoves() ? momentOf(sim.ents, to, sim.ents[ev.e]!, sim.n - this.wonAt, onFire(sim, to.team), 0) : null;
      if (this.rigs[ev.e]) this.rigs[ev.e]!.mayBounce = !!to && floorFree(sim.ents, sim.ents[ev.e]!, to);
      this.rigs[ev.e]?.act("pass", to ? this.tmp.set(this.wx(to.x), 4, this.wz(to.y)) : undefined, sim.ents[ev.e]?.pl.cx?.an?.["pass"] ?? (ev.lob && arcadeMoves() ? "lob" : undefined), ev.n);
    } else if (ev.k === "glass") {
      this.rigs[ev.e]?.act("pass", this.tmp.set(this.wx(ev.x), ev.z, this.wz(ev.y)), "glass", ev.n);
    } else if (ev.k === "lob") {
      if (ev.how === "blown" || ev.how === "tipped") this.rigs[ev.e]?.blows();
    } else if (ev.k === "reach") {
      // (Arcade rules: with a spot to throw himself at, it is the lane he goes for and not the ball in a hand.)
      const go = sim.arc ? sim.ents[ev.e]?.dash : null;
      this.rigs[ev.e]?.act(go ? "lane" : "reach", go ? this.tmp.set(this.wx(go[0]), 4, this.wz(go[1])) : this.lastBall, ev.early ? "short" : sim.arc && !ev.ok ? (ev.timed ? "short" : "miss") : undefined, ev.n);
    } else if (ev.k === "tip") {
      this.rigs[ev.by]?.act("reach", this.lastBall, "tip", ev.n);
      this.tippedAt = ev.n;
      this.tippedBy = ev.by;
    } else if (ev.k === "wall") {
      const go = sim.ents[ev.by]?.dash;
      // (He was there already, on his own feet: it goes on his chest. Else he slides across to get there.)
      this.rigs[ev.by]?.act("wall", go ? this.tmp.set(this.wx(go[0]), 4, this.wz(go[1])) : this.lastBall, go ? undefined : (sim.ents[ev.e]?.lock ?? 0) > 50 ? "chest long" : "chest", ev.n);
      this.rigs[ev.e]?.act("stop", undefined, undefined, ev.n);
    } else if (ev.k === "show") this.rigs[ev.e]?.showed(ev.n);
    else if (ev.k === "fire") this.lit = { team: ev.team, n: ev.n };
    else if (ev.k === "miss" && !ev.air) {
      if (CROWD_SAYS.rimOut && a && "gasp" in a && gasps(this.wasThree ? 3 : 2, sim.q, sim.gclock, sim.score[0] - sim.score[1])) a.gasp();
    }
    else if (ev.k === "release") {
      this.wasThree = ev.three;
      const hot = !!sim.ents[ev.e]?.hot;
      this.trailOn = (hot || (sim.arc ? sim.ball.fl?.perfect : ev.grade === "perfect")) && ev.kind !== "ft" ? 1 : 0;
      for (const t of this.trail) (t.material as THREE.MeshBasicMaterial).color.setHex(hot ? 0xff7a1a : 0x35e08a).multiplyScalar(this.picture ? (hot ? 3.2 : 1.9) : 1);
    } else if (ev.k === "hot" && ev.on) {
      const e = sim.ents[ev.e];
      if (e) this.fx.spawn("ring", this.wx(e.x), 0.06, this.wz(e.y), 0xff7a1a, 1.5, 12, 0.8, 1);
      a?.shout("ON FIRE", home(ev.e));
      if (home(ev.e)) a?.cheer(1);
    }
    else if (ev.k === "make") {
      const big = ev.kind === "dunk" || ev.pts === 3;
      // (Career: after a dunk or a three he does the celebration he picked.)
      const own = big ? CELEBRATE[sim.ents[ev.e]?.pl.cx?.an?.["celebrate"] ?? ""] : undefined;
      const him = sim.ents[ev.e]?.pl.id ?? "";
      // (His takeover came on with it: he makes something of that instead.)
      const beat = this.park(sim) && sim.ents[sim.ents[ev.e]?.man ?? -1];
      const says = beat ? talkOf(him, ev.n, Math.hypot(beat.x - sim.ents[ev.e]!.x, beat.y - sim.ents[ev.e]!.y)) : null;
      if (this.wasThree && this.rigs[ev.e]?.dropped(ev.call ? ev.call === "perfect" : ev.grade === "perfect", him)) void 0;
      else if (this.comes?.i === ev.e) void 0;
      else if (beat && says && has(says, "nba")) this.told = { i: ev.e, to: beat.i, n: ev.n, says };
      else if (!own && this.shared(sim, ev.e, ev.n, big ? 0.45 : 0.25, ev.kind === "dunk" ? "slam" : ev.pts === 3 ? "three" : "cheer")) void 0;
      else if (own || celebrates(ev.kind, ev.pts, ev.n, him, !!sim.arc?.rules.flow)) this.rigs[ev.e]?.act(own ?? (ev.kind === "dunk" ? "slam" : ev.pts === 3 ? "three" : "cheer"), undefined, own ? "own" : undefined, ev.n);
      if (big && !arcadeMoves()) for (const o of sim.ents) if (o.i !== ev.e && o.team === sim.ents[ev.e]?.team && (o.i + ev.n) % 3 === 0) this.rigs[o.i]?.act("clap");
      if (ev.kind === "dunk") this.rigs[ev.e]?.hangOn(ev.over !== undefined && !!sim.ents[ev.over]?.down); // (somebody is jumped over in most dunks; put on the floor by it, one in seventeen)
      if (ev.kind === "dunk") this.punch = ev.call ? (ev.call === "over" ? 1.9 : ev.oop ? 1.6 : 1.25) : ev.oop || ev.over !== undefined ? 1.7 : 1.25;
      // (By kind: a lay-up a little, a jump shot more, a three more than a two, a perfect one the most of them.)
      else if (ev.call) this.lean = Math.max(this.lean, (ev.call === "perfect" ? 0.95 : ev.call === "jumper" ? 0.5 : 0.25) + (ev.pts === 3 ? 0.2 : 0)) * (home(ev.e) ? 1 : 0.5);
      if (big) a?.shout(ev.glass ? "OFF THE GLASS" : ev.oop ? "ALLEY-OOP" : ev.kind === "dunk" ? "SLAM DUNK" : "THREE!", home(ev.e));
      if (home(ev.e)) a?.cheer(big ? 0.95 : 0.5);
      if (home(ev.e) && (ev.kind === "dunk" || (sim.game && sim.gclock < 60)) && a && "surge" in a) a.surge();
      // (Theirs, a big one: the house goes quiet.)
      if (!home(ev.e) && (ev.kind === "dunk" || ev.pts === 3) && a && "surge" in a) houseSays("sag");
    } else if (ev.k === "block") {
      this.punch = 0.7;
      if (this.rigs[ev.by]?.wild && ev.how !== "pin") {
        this.sent = true;
        this.punch = 1.2;
      }
      a?.shout("BLOCKED!", home(ev.by));
      if (home(ev.by)) a?.cheer(0.9);
      if (home(ev.by) && a && "surge" in a) a.surge();
      // (Told what it was, and to a man who was told he was going up for it: his own jump has the rest of it, and so has the man he did it to.)
      const how = (ev as { how?: string }).how ?? (this.rigs[ev.by]?.knocking ? "swat" : undefined);
      if (how && this.rigs[ev.by]?.risen(how, ev.n)) this.rigs[ev.e]?.act("blocked", this.ball.position, how, ev.n);
      else this.rigs[ev.by]?.act("swat", this.ball.position, sim.arc && sim.ents[ev.by]?.big === 2 ? "big" : undefined, ev.n);
    } else if (ev.k === "down") {
      if (ev.how !== "stumble") {
        this.punch = Math.max(this.punch, ev.how === "ankles" ? 0.6 : 1.8);
        if (ev.how === "ankles") a?.shout("ANKLES!", home(ev.by));
        if (home(ev.by)) a?.cheer(1);
        // Everybody on his team who isn't in it has something to say about it.
        for (const o of sim.ents) if (o.i !== ev.by && o.team === sim.ents[ev.by]?.team && o.i !== sim.ball.holder && Math.hypot(o.vx, o.vy) < 6) this.rigs[o.i]?.act("clap", undefined, undefined, ev.n);
      }
    } else if (ev.k === "charge") {
      this.hitAt = this.clock;
      // (One rocks back on his heels with it, the other comes off him.)
      const ran = this.rigs[ev.e]?.root.position, stood = this.rigs[ev.by]?.root.position;
      if (ran && stood && has("pf_brace", "nba")) {
        this.rigs[ev.by]?.fall("braced", stood.x - ran.x, stood.z - ran.z, 26, ev.n);
        this.rigs[ev.e]?.fall("bounced", ran.x - stood.x, ran.z - stood.z, 30, ev.n);
      }
      a?.shout("CHARGE!", home(ev.by));
      if (home(ev.by)) a?.cheer(0.8);
    } else if (ev.k === "steal") {
      a?.shout("STEAL!", home(ev.by));
      if (sim.arc && ev.how === "pass") this.rigs[ev.by]?.act("pick", undefined, undefined, ev.n);
      // (Out of a man's hands, with nothing before it: his hand goes and gets it.)
      // (Out of a man's dribble: up from under it from in front, across it from the side, and it is his off the floor. Too far off to have done it: as before.)
      const d = sim.ents[ev.by];
      const h = sim.ents[ev.e];
      if (arcadeMoves() && ev.how === "strip" && this.lastBallOf === ev.e && d && h && !this.snap && this.shown.y > -50 && Math.hypot(this.wx(d.x) - this.shown.x, this.wz(d.y) - this.shown.z) < 5.5) {
        const [rx, ry] = [CT.rimX - h.x, CT.rimY - h.y];
        const [ox, oy] = [d.x - h.x, d.y - h.y];
        const front = (rx * ox + ry * oy) / ((Math.hypot(rx, ry) || 1) * (Math.hypot(ox, oy) || 1)) > 0.8;
        this.away = { n: ev.n, by: ev.by, from: this.shown.clone(), at: this.shown.clone(), side: 0 };
        this.rigs[ev.by]?.act("reach", this.shown, front ? "under" : "across", ev.n);
      } else if (arcadeMoves() && ev.how === "strip" && !this.rigs[ev.by]?.reaching) this.rigs[ev.by]?.act("reach", this.lastBall, "tip", ev.n);
      if (home(ev.by)) a?.cheer(0.75);
    } else if (ev.k === "foul") {
      if (!this.rigs[ev.by]?.risen("foul", ev.n)) this.rigs[ev.by]?.act((ev.n & 1) === 0 ? "what" : "sad");
      // (It went in as well: he lets everybody know. It waits until he is down, and the ball at the line ends it.)
      if (arcadeMoves() && ev.shots === 1) this.rigs[ev.on]?.act("slam", undefined, undefined, ev.n);
      this.shared(sim, ev.on, ev.n, 0.5);
    } else if (ev.k === "ft") this.shared(sim, ev.e, ev.n, 0.35);
    else if (arcadeMoves() && hornOf(ev, sim)?.show) {
      const won = sim.score[0] > sim.score[1] ? 0 : 1;
      const f = sim.final();
      const hero = [...(won === 0 ? f.hl : f.al)].sort((x, y) => y.pts - x.pts)[0]?.id ?? "";
      // (The picture goes to the winners. Your own man is the one they come to, if he won: face to face, not his back to us.)
      const mine = sim.ents[sim.ctrl[0]];
      const star = mine && mine.team === won ? mine.pl.id : hero;
      this.horn = { won, me: star, hero: star, big: true, down: true };
      this.arena?.shout("FINAL", true);
      if (a && "bench" in a) (a as ArcadeSet["arena"]).bench(won, 1);
    } else if (ev.k === "final" && (!sim.opts.start || this.park(sim))) {
      if (sim.score[0] > sim.score[1]) this.win();
      const won = sim.score[0] > sim.score[1] ? 0 : 1;
      if (this.park(sim) && has("e_stack", "nba")) this.off = new WalkOff(sim.ents.map((o) => ({ id: o.pl.id, won: o.team === won })), (infoOf("e_stack" as Move).n - 1) / 30 / 1.12, (i) => this.rigs[i]?.act("cheer", undefined, "e_stack", ev.n));
      else for (const o of sim.ents) if (arcadeMoves()) this.rigs[o.i]?.act("cheer", undefined, endOf(o.i, o.team === won, ev.n), ev.n); else this.rigs[o.i]?.act(o.team === won ? (o.i % 2 ? "slam" : "cheer") : o.i % 2 ? "sad" : "what");
    }
  }

  /** The home team won it: confetti. */
  win() {
    this.arena?.win();
    this.arena?.shout("FINAL", true);
  }

  /** Is the floor at `m`'s feet hidden by a man standing in front of him? */
  private covered(sim: HoopSim, m: HoopSim["ents"][number]): boolean {
    const feet = this.project(m.x, m.y, 0.05);
    if (!feet) return false;
    const eye = this.cam.position;
    const far = (x: number, y: number) => Math.hypot(this.wx(x) - eye.x, this.wz(y) - eye.z);
    const mine = far(m.x, m.y);
    return sim.ents.some((d) => {
      if (d === m || d.down || far(d.x, d.y) >= mine - 0.3) return false;
      const low = this.project(d.x, d.y, 0);
      const top = this.project(d.x, d.y, d.pl.ht / 12);
      if (!low || !top) return false;
      const wide = (low[1] - top[1]) * 0.3;
      return Math.abs(feet[0] - low[0]) < wide && feet[1] < low[1] && feet[1] > top[1];
    });
  }

  /** Where a spot in the game lands on the screen: [x, y] in pixels of the canvas box, or null if behind the camera. */
  project(x: number, y: number, z: number): [number, number] | null {
    this.tmp.set(this.wx(x), z, this.wz(y)).project(this.cam);
    if (this.tmp.z > 1) return null;
    return [(this.tmp.x * 0.5 + 0.5) * this.w, (-this.tmp.y * 0.5 + 0.5) * this.h];
  }

  /** Slides the picture over so that all of `r` is in it (frame). `still`: not now, the game is only opening. (On its way round to the other end as well: that is when he was cut off most.) `at`: at once. */
  private holdsHim(r: Rig, dt: number, still: boolean, at: boolean, corner?: readonly Rig[], floor = -1e9) {
    this.cam.updateMatrixWorld();
    const tan = Math.tan((this.cam.fov * Math.PI) / 360) / this.cam.zoom;
    const { x: rx, z: rz } = r.root.position;
    const back = this.cam.position.z > rz ? 1 : -1;
    const head = r.headAt(this.tmp2);
    const spots: [number, number, number][] = [[rx, 0, rz + 2.6 * back], [rx - 2.6, 0, rz], [rx + 2.6, 0, rz], [head.x, head.y + 1.1, head.z]];
    /** How far it still has to go (feet: right, up) from where it has slid to already, to have them all inside `low` and `side` of the picture. */
    const over = (sx: number, sy: number, low: number, side: number): [number, number] => {
      let [x, y] = [0, 0];
      spots.forEach(([px, py, pz], i) => {
        const v = this.tmp.set(px, py, pz).applyMatrix4(this.cam.matrixWorldInverse);
        const h = -v.z * tan;
        const w = h * this.cam.aspect;
        const [vx, vy] = [v.x - sx, v.y - sy];
        const by = Math.abs(vx) - side * w;
        if (by > Math.abs(x)) x = Math.sign(vx) * by;
        // (His feet before his head, if it can't be both.)
        if (i < 3) y = Math.min(y, vy + low * h);
        else if (!y) y = Math.max(0, vy - 0.98 * h);
      });
      // (Behind the big button nobody is seen either: Park moves the picture over for him, and for the man with the ball as long as he himself stays in it.)
      if (corner) {
        const edge = 1 - (2 * THUMB.right) / this.w;
        const from = -1 + (2 * THUMB.low) / this.h + THUMB.soft;
        const under = (px: number, pz: number) => {
          const v = this.tmp.set(px, 0.6, pz).applyMatrix4(this.cam.matrixWorldInverse);
          const h = -v.z * tan;
          return Math.max(0, v.x - sx - edge * h * this.cam.aspect) * clamp((from - (v.y - sy) / h) / THUMB.soft, 0, 1);
        };
        const his = Math.max(x, under(rx + 1.6, rz));
        const v = this.tmp.set(rx - 2.6, 0, rz).applyMatrix4(this.cam.matrixWorldInverse);
        const room = Math.max(0, v.x - sx + side * -v.z * tan * this.cam.aspect);
        x = x < 0 ? x : Math.max(his, Math.min(room, ...[Math.max(0, ...corner.map((o) => under(o.root.position.x + 1.6, o.root.position.z)))]));
      }
      return [x, y];
    };
    let [gx, gy] = still ? [0, 0] : over(0, 0, 0.8, 0.88);
    // (Not down to his knees: further than this the camera goes over to left-behind.ts instead.)
    gy = Math.max(gy, floor);
    // (It sets off gently and comes to rest gently, and goes back slower than it came: a picture that jumps is worse than a foot out of it.
    //  Only on the way round it goes back as fast: what was down there is somewhere else in a moment.)
    const { slid, slides } = this;
    const step = Math.min(dt, 1 / 30);
    for (const [k, to] of [["x", gx], ["y", gy]] as const) {
      const f = Math.abs(to) > Math.abs(slid[k]) ? 14 : this.turnAt ? 10 : 2.4;
      // (Never off with a jolt, however far it is: when the ball changes hands, you may be somebody at the other end. Braking is as it comes.)
      const push = f * f * (to - slid[k]) - 2 * f * slides[k];
      slides[k] += (push * slides[k] >= 0 ? clamp(push, -SHOVE, SHOVE) : push) * step;
      slid[k] = at ? to : slid[k] + slides[k] * step;
      if (at) slides[k] = 0;
    }
    const e = this.cam.matrixWorld.elements;
    const was = this.slidBy.copy(this.cam.position);
    this.cam.position.x += e[0]! * slid.x + e[4]! * slid.y;
    this.cam.position.y = Math.max(5, this.cam.position.y + e[1]! * slid.x + e[5]! * slid.y);
    this.cam.position.z += e[2]! * slid.x + e[6]! * slid.y;
    this.slidBy.subVectors(this.cam.position, was);
  }
  /** Arcade: where "YOU" is written: over his head, and on its way there just after he has become you. */
  youAt(e: Ent): [number, number] | null {
    // (A hand above his own head as he is drawn, bent down or in the air or a step aside in a check. Hung where a man standing up would have his, it
    //  pointed at whoever stood behind him. Eased up and down: his head nods as he runs, the sign doesn't.)
    const rig = this.rigs[e.i];
    if (rig) rig.headAt(this.tmp).setY(this.tmp.y + SIGN);
    else this.tmp.set(this.wx(e.x), e.z + e.pl.ht / 12 + 0.5, this.wz(e.y));
    const near = e.i === this.saidOf && Math.abs(this.tmp.y - this.saidY) < 4;
    this.saidY = near ? this.saidY + (this.tmp.y - this.saidY) * (1 - Math.exp(-(this.clock - this.saidWhen) * 12)) : this.tmp.y;
    this.saidWhen = this.clock;
    this.tmp.y = this.saidY;
    this.tmp.project(this.cam);
    const p: [number, number] | null = this.tmp.z > 1 ? null : [(this.tmp.x * 0.5 + 0.5) * this.w, (-this.tmp.y * 0.5 + 0.5) * this.h];
    if (!p) return null;
    if (e.i !== this.saidOf) {
      if (this.saidOf >= 0) (this.saidFrom = this.saidAt), (this.saidGo = this.clock);
      this.saidOf = e.i;
    }
    const k = smooth(clamp((this.clock - this.saidGo) / GOES, 0, 1));
    this.saidAt = this.saidFrom && k < 1 ? [lerp(this.saidFrom[0], p[0], k), lerp(this.saidFrom[1], p[1], k)] : p;
    return this.saidAt;
  }
  private saidOf = -1;
  private saidY = 0;
  private saidWhen = 0;
  private saidGo = -9;
  private saidFrom: [number, number] | null = null;
  private saidAt: [number, number] | null = null;
  /** Top of a player's head on the screen. */
  headOf(e: Ent): [number, number] | null {
    return this.project(e.x, e.y, e.z + e.pl.ht / 12 + 0.5);
  }
  /** Where the ball is drawn on the screen: null when it is behind the camera. */
  ballOn(): [number, number] | null {
    this.tmp.copy(this.ball.position).project(this.cam);
    return this.tmp.z > 1 ? null : [(this.tmp.x * 0.5 + 0.5) * this.w, (-this.tmp.y * 0.5 + 0.5) * this.h];
  }

  private debugView: [THREE.Vector3, THREE.Vector3] | null = null;
  /** Test renders: put the camera somewhere exact (scene feet), or hand it back with no arguments. */
  view(p?: [number, number, number], l?: [number, number, number]) {
    this.debugView = p && l ? [new THREE.Vector3(...p), new THREE.Vector3(...l)] : null;
  }
  /** Test renders: the camera goes straight to where it wants to be. */
  snapCam() {
    this.snap = true;
  }
  /** Test renders: where a player is in the scene. */
  spot(i: number): [number, number, number] {
    const r = this.rigs[i];
    return r ? [r.root.position.x, r.root.position.y, r.root.position.z] : [0, 0, 0];
  }

  /** Move everything along without drawing (screenshots settle the camera this way). */
  private readonly post = new PostPairs();
  private rebounds: boolean[] | null = null;
  pose(sim: HoopSim, dt: number) {
    if (this.kitsNow) this.frame(sim, this.kitsNow, dt, sim.handler()?.i ?? 0, false);
  }
  private kitsNow: [CourtKit, CourtKit] | null = null;

  /** Career: one more man, off the floor (waiting at the table, or on his way to or from the bench). Null = nobody. */
  guest: Guest | null = null;
  private guestRig: { key: string; rig: Rig; e: Ent; move: string } | null = null;
  private showGuest(sim: HoopSim, cx: Parameters<Rig["update"]>[1]) {
    const g = this.guest;
    const key = g ? `${g.pl.id}:${g.team}:${realReady()}` : "";
    if (this.guestRig && this.guestRig.key !== key) {
      this.scene.remove(this.guestRig.rig.root, this.guestRig.rig.blob);
      this.guestRig.rig.dispose();
      this.guestRig = null;
    }
    if (!g || !this.looks.length) return;
    let r = this.guestRig;
    if (!r) {
      const e = Object.assign(Object.create(sim.ents[0]!) as Ent, { i: 99, pl: g.pl, team: g.team, vx: 0, vy: 0, z: 0, act: "idle", shot: null, stun: 0, mv: 0, jump: 0, hands: 0, cut: 0, caught: 999, since: 999, hot: false });
      r = this.guestRig = { key, rig: new Rig(e, this.looks[g.team]!, this.shadowMat, this.blobGeo, this.renderer.capabilities.getMaxAnisotropy()), e, move: "" };
      this.scene.add(r.rig.root, r.rig.blob);
      // (Out of sight until his paint is there.)
      if (arcadeOn()) {
        const rig = r.rig;
        rig.root.visible = rig.blob.visible = false;
        this.ready(rig.root, () => void (rig.root.visible = rig.blob.visible = true));
      }
    }
    const flip = this.flip;
    const s = flip ? -1 : 1;
    Object.assign(r.e, { side: g.team === sim.offTeam ? 0 : 1, x: CT.rimX + s * g.x, y: flip ? CT.len - g.z : g.z, vx: s * g.vx, vy: s * g.vz, dir: Math.PI / 2 - g.yaw + (flip ? Math.PI : 0) });
    [r.rig.aside.x, r.rig.aside.z, r.rig.aside.vx, r.rig.aside.vz, r.rig.facing] = [0, 0, 0, 0, null];
    Object.assign(cx, { has: false, guard: false, dead: true, tell: null, out: null, onBall: false, incoming: -1, threat: null });
    if (g.move !== r.move) {
      r.move = g.move;
      if (g.move && has(g.move, "nba")) r.rig.scene(g.move as Move, { flip: false, top: g.top ?? false, in: 0.2 });
    }
    r.rig.update(r.e, cx);
  }

  /** The scene before a game (pregame/basketball-show.ts): what its camera and lights want for this picture, or null. */
  private staged: ShowCam | null = null;
  private wayOut: THREE.Group | null = null;
  private readonly faces = new SceneFaces();
  private readonly playFaces = new PlayFaces();
  private readonly handsOff = new HandsOff();
  /** Whether this phone draws the arcade building well enough for one. */
  get canStage() {
    return !!this.arc && !!this.arena && this.quality <= 1;
  }
  /** One picture of it, drawn with the scene's own stand-in for the game. */
  before(shot: HoopShot & { faces?: () => SceneLooks }, kits: [CourtKit, CourtKit], dt: number, cam: ShowCam, cut: boolean) {
    const view = shot.view;
    this.staged = cam;
    if (cam.up && this.arena && "ovation" in this.arena) this.arena.ovation();
    if (cam.out && !this.wayOut) {
      const t = tunnel(...cam.out, kits[0].c);
      this.scene.add((this.wayOut = t.group));
      this.disposables.push(...t.drop);
    }
    if (this.wayOut) this.wayOut.visible = !!cam.out;
    if (cut) {
      // (Everybody is already doing what he does in it on the very first picture.)
      for (const r of this.rigs) r.cut();
      this.frame(view, kits, 1 / 60, -1, false);
      for (const c of shot.cues) if (c.at <= 0) this.cue(c.id, c.move, c);
      this.frame(view, kits, 1 / 60, -1, false);
      for (const r of this.rigs) r.settle();
    }
    this.frame(view, kits, dt, -1);
    this.staged = null;
    const looks = shot.faces?.();
    if (looks) this.faces.apply(looks, this.rigs, cam.ball ? this.shown : null, dt, cut);
    else if (cut) this.faces.clear();
  }
  cue(id: string, move: string, o: { flip: boolean; top: boolean; in: number; from?: number }) {
    if (has(move, "nba")) this.rigs[Number(id)]?.scene(move as Move, o);
  }
  /** It is over, seen or skipped: the game opens as it would have without it. */
  sceneOver() {
    if (this.wayOut) this.wayOut.visible = false;
    this.faces.clear();
    for (const r of this.rigs) r.cut();
    this.snap = true;
    this.intro = -1;
    this.swing = 9;
    this.wasUp = [];
  }

  /**
   * A thumb's direction on the screen, as the game's own direction. While the camera swings to the other basket the
   * two differ by however far it still has to go; without this a man changing ends ran the opposite way to the thumb
   * until the camera caught up.
   */
  steer(dx: number, dy: number): [number, number] {
    const c = Math.cos(this.yaw);
    const n = Math.sin(this.yaw);
    return [dx * c + dy * n, dy * c - dx * n];
  }
  get swinging() {
    return this.yaw !== 0;
  }

  /** A career player's takeover: its emblem on the floor under him while it's on (set by the game screen every frame). */
  under: { key: string; canvas: HTMLCanvasElement; color: string } | null = null;
  private ownFloor: TakeoverFloor | null = null;
  private ownTrails = new Trails();
  private ownPics: TakeoverPics | null = null;
  private readonly ownFirst = new FirstDraw();
  private ownMade = "";
  /** What his takeover will show is made now, with the rest of the court or off the frame, and not the first time it is seen (takeover-ready.ts). */
  private ownAhead(sim: HoopSim) {
    const his = hisOwn(sim), key = his ? [...his.ids].sort().join() : "";
    if (!his || key === this.ownMade) return;
    this.ownMade = key;
    const all = his.ids.flatMap((id) => shows(id, his.pl)), pics = all.filter((s) => s.k === "pic");
    this.ownFloor ??= new TakeoverFloor(this.scene, (x) => this.wx(x), (y) => this.wz(y));
    if (pics.length) this.ownPics ??= new TakeoverPics(this.scene, (x) => this.wx(x), (y) => this.wz(y));
    const made = [...this.ownFloor.prepare(all, this.cam), ...(this.ownPics?.prepare(pics, this.cam) ?? [])];
    // (While the court is being built it is built with it. Later on: off the frame first.)
    if (this.paints !== 2) return this.ownFirst.add(made);
    let n = made.length;
    for (const m of made) this.ready(m, () => void (--n || this.ownFirst.add(made)));
  }
  /** Seconds the camera stays where it is. */
  private stands = 0;
  private ownColor = new THREE.Color();
  private underArt: { key: string; mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; in: number } | null = null;
  private paintUnder(e: Ent | undefined, dt: number) {
    const art = this.under;
    if (!e || !art) {
      if (this.underArt) ((this.underArt.mesh.visible = false), (this.underArt.in = 0));
      return;
    }
    if (this.underArt?.key !== art.key) {
      if (this.underArt) this.underArt.mesh.removeFromParent();
      const map = new THREE.CanvasTexture(art.canvas);
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
      const geo = new THREE.PlaneGeometry(1, 1);
      const mat = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.renderOrder = 2;
      this.scene.add(mesh);
      this.disposables.push(map, geo, mat);
      this.underArt = { key: art.key, mesh, in: 0 };
    }
    const u = this.underArt!;
    u.in = Math.min(1, u.in + dt * 3);
    const pop = 1 - (1 - u.in) ** 3;
    u.mesh.visible = true;
    u.mesh.position.set(this.wx(e.x), 0.03, this.wz(e.y));
    if (this.rigs[e.i]?.laid) u.mesh.position.copy(this.rigs[e.i]!.root.position).setY(0.03);
    u.mesh.scale.setScalar((9.2 + Math.sin(this.clock * 4) * 0.3) * (1.5 - 0.5 * pop));
    u.mesh.rotation.z = Math.atan2(this.cam.position.x - u.mesh.position.x, this.cam.position.z - u.mesh.position.z);
    u.mesh.material.opacity = 0.95 * pop;
  }
  private paints: 0 | 1 | 2 = 0;
  private paintSecs = 0;
  /** For the phone report (lib/rebuild/phone-report.ts). */
  facts() {
    return { level: this.quality, sharp: this.renderer.getPixelRatio(), paint: this.paintSecs };
  }
  /**
   * Before the first picture of a game: the players are made and every paint in the place is built, off the frame. The
   * players' paint is seconds of work for a phone the first time, and built in the first picture it froze the whole
   * page under "Loading the court…". False while it is going on (nothing is drawn and the game waits); true from then
   * on. A phone that can't build off the frame goes straight on, as before.
   */
  built(sim: HoopSim, kits: [CourtKit, CourtKit]): boolean {
    // (Nothing is drawn meanwhile: how fast this phone goes by itself.)
    const now = performance.now();
    if (this.paints === 1 && this.beatAt) this.beat.blank(now - this.beatAt);
    this.beatAt = this.paints === 2 ? this.beatAt : now;
    if (this.paints) return this.paints === 2;
    // (portions=1: one man a call, so no picture stands still for all ten.)
    if (arcadeOn() && !this.finishes.twoPhones && inPortions("nba") && !this.sync(sim, kits, 1)) return false;
    this.paints = 1;
    const began = performance.now(), done = () => void ((this.paints = 2), (this.paintSecs = (performance.now() - began) / 1000));
    try {
      this.kitsNow = kits;
      this.sync(sim, kits);
      this.ownAhead(sim);
      const r = this.renderer;
      // (For the picture it will be drawn into: built for the screen it would be built again.)
      r.setRenderTarget(this.picture?.target ?? null);
      const built = r.compileAsync(this.scene, this.cam);
      r.setRenderTarget(null);
      packHeld();
      // (Never for ever: a driver that says nothing is not waited for.)
      void Promise.race([built, new Promise((ok) => setTimeout(ok, 45000))]).then(done, done);
    } catch {
      done();
    }
    return false;
  }

  frame(sim: HoopSim, kits: [CourtKit, CourtKit], dt: number, focus: number, draw = true) {
    this.kitsNow = kits;
    this.sync(sim, kits);
    this.clock += dt;
    const b = sim.ball;
    // (The park has one basket: nothing turns round when the ball changes hands.)
    const flip = sim.game && sim.offTeam === 1 && !(sim.park && !sim.park.rules.full);
    if (flip !== this.flip) {
      this.swing = 0;
      // (His own dunk he sees to the floor: the others have the whole length to come yet. Not a teammate's, he may be on his way back and out of the picture;
      //  and dunked on, the ball is his team's at once.)
      const own = this.slam.e === focus && this.clock - this.slam.at < 0.7;
      this.stay = this.clock - this.hitAt < 0.2 ? 0.6 : own ? SLAM_SEEN : 0;
      // Same picture as a moment ago, then swing round to the other basket.
      this.yaw += flip ? -Math.PI : Math.PI;
      this.turnAt = flowing(sim) && !this.snap && !this.staged ? { from: this.cam.position.clone().sub(this.slidBy), look: this.looked.clone(), way: Math.abs(this.cam.position.x) > 8 ? Math.sign(this.cam.position.x) : this.ball.position.x > 0 ? -1 : 1 } : null;
      if (this.snap) this.yaw = 0;
    }
    this.flip = flip;
    this.end = flip ? 1 : 0;
    this.swing += dt;

    // What every player can see: the ball, the rim being attacked, who has it.
    const cx = this.ctx;
    cx.dt = dt;
    cx.clock = this.clock;
    cx.flip = flip;
    cx.ball.set(this.wx(b.x), b.z, this.wz(b.y));
    cx.ballState = b.state;
    cx.rim.set(0, CT.rimH, flip ? CT.len - CT.rimY : CT.rimY);
    // (In a check it is in the hands of whoever has it there, whatever the game says.)
    // (The man who slides with the ball: run into, or beaten.)
    const cut = arcadeMoves() ? this.cuts.see(sim) : null;
    if (cut) this.rigs[cut.i]?.act(cut.k, this.rigs[cut.by]!.root.position, cut.how, sim.n);
    const away = this.getsAway(sim);
    const holder = b.state === "held" && !this.check && !away && !this.horn ? b.holder : -1; // (At the last horn he lets go of it.)
    // (He has only just got it: it is where it was drawn, not where the last man to hold one had it.)
    if (holder >= 0 && (holder === this.lastBallOf || !arcadeMoves())) cx.ball.copy(this.lastBall);
    else if (holder >= 0 && this.shown.y > -50 && this.shown.distanceTo(cx.ball) < 14) cx.ball.copy(this.shown);
    if (this.staged) for (const r of this.rigs) [r.aside.x, r.aside.z, r.aside.vx, r.aside.vz, r.facing] = [0, 0, 0, 0, null];
    else if (arcadeMoves()) {
      // (Whoever has it, is shooting it or is about to catch it stays where the game has him.)
      const at = this.room.step(
        sim.ents.map((e, i) => ({ x: this.wx(e.x), z: this.wz(e.y), w: 2.3 + clamp(((e.pl.wt ?? 212) - 180) / 100, 0, 1) * 0.4, fixed: holder === i || !!e.shot || (b.state === "pass" && b.to === i) || (this.rigs[i]!.up > 0.3 && e.jump <= 0), wide: e.jump <= 0 && !e.down && b.state !== "loose", star: e.shot?.kind === "layup" || e.shot?.kind === "dunk", drawn: this.rigs[i]!.root.position.x + this.rigs[i]!.hipOff.x })),
        dt,
        // (Where the game goes on without a stop the ball changes hands and nobody is put anywhere: they keep the room they had.)
        this.snap || (this.swing <= dt && !(sim.arc?.rules as { flow?: boolean } | undefined)?.flow),
      );
      // (Five on five: what that leaves inside each other after a shot, clear5.ts.)
      const more = this.clear5.step(sim.ents.map((e, i) => ({ x: this.wx(e.x) + at[i]!.x, z: this.wz(e.y) + at[i]!.z, up: e.z, vx: this.wx(e.x + e.vx) - this.wx(e.x) + this.room.by[i]!.x, vz: this.wz(e.y + e.vy) - this.wz(e.y) + this.room.by[i]!.z, fixed: holder === i || !!e.shot || (b.state === "pass" && b.to === i), out: !!e.down || e.shot?.kind === "dunk" })), dt, this.snap);
      at.forEach((p, i) => Object.assign(this.rigs[i]!.aside, { x: p.x + more[i]!.x, z: p.z + more[i]!.z, vx: this.room.by[i]!.x, vz: this.room.by[i]!.z }));
      this.together(sim, dt, holder);
      this.checks(sim, dt);
    }
    // (Two big men leaning on each other: the second is brought to the first one's back.)
    if (arcadeMoves() && !this.staged) this.post.place(sim.ents, this.rigs, (e) => ({ x: this.wx(e.x), z: this.wz(e.y) }), { x: cx.rim.x, z: cx.rim.z }, dt, this.snap);
    // (Five on five, the shot in the air: rebound-stance.ts. post.place let go of whoever it had turned; this lets go of its own first.)
    this.rebounds = STANCE.on && arcadeMoves() && !this.staged && b.state === "shot" && sim.ents.length >= 10 ? nobodyToBox(sim.ents.map((e, i) => ({ x: this.wx(e.x) + this.rigs[i]!.aside.x, z: this.wz(e.y) + this.rigs[i]!.aside.z, team: e.team }))) : null;
    // (Decided as the ball left the hand, and told as it is knocked away: he has those few steps to get his hand there.)
    const blockBy = knocker(sim);
    if (arcadeMoves() && b.state === "shot" && b.fl && blockBy >= 0 && this.knocked !== b.fl && !(sim.arc?.rules as { stunts?: boolean } | undefined)?.stunts) {
      this.knocked = b.fl;
      this.rigs[blockBy]?.knocks(sim.ents[blockBy]!, b.fl.T - b.fl.t);
    }
    cx.shown = this.shown.y > -50 ? this.shown : undefined;
    // (Let go: the way it flies. About to be: up and toward the basket.)
    const shooter = holder >= 0 && sim.ents[holder]!.shot ? sim.ents[holder]!.shot : null;
    cx.goes = undefined;
    if (arcadeMoves() && cx.shown && b.state === "shot") cx.goes = this.goesTo.copy(this.going).multiplyScalar(0.1);
    else if (arcadeMoves() && cx.shown && shooter && shooter.kind !== "dunk") {
      this.goesTo.copy(cx.rim).sub(cx.shown).setY(0);
      const l = this.goesTo.length() || 1;
      this.goesTo.multiplyScalar(Math.min(1.4, l) / l).setY(2.2);
      cx.goes = this.goesTo;
    }
    // (Once it is over the game stops where it is: they still come down.)
    if (!arcadeMoves() || sim.phase !== "final") this.landing = null;
    else (this.landing ??= new Landing(sim.ents)).step(dt);
    for (let i = 0; i < sim.ents.length; i++) {
      const own = this.landing?.men[i] ?? sim.ents[i]!;
      const coming = own.team === 1 && arcadeMoves() ? this.nextMan.step(this.nextIn, own, dt, sim.handler()?.i === own.i) : null;
      const e = coming ?? own;
      cx.has = holder === i;
      cx.narrow = !!this.rebounds?.[i];
      cx.atLine = sim.phase === "ft";
      if (i === 0 && holder >= 0) this.rigs[holder]!.chestAt(this.runsAt);
      if (i === 0) this.comesDown(sim, holder);
      cx.under = !this.falls || i === this.fetches ? null : i === this.shotBy ? (this.fetches >= 0 ? this.fetchAt : null) : own.side !== sim.ents[this.shotBy]!.side ? this.shotAt : null;
      const run = holder >= 0 && holder !== i && sim.ents[holder]!.side !== own.side ? sim.ents[holder]! : null;
      cx.runs = run ? { x: this.wx(run.x), z: this.wz(run.y), vx: this.wx(run.x + run.vx) - this.wx(run.x), vz: this.wz(run.y + run.vy) - this.wz(run.y), ball: cx.ball, chest: this.runsAt } : null;
      // (Once it is in his hands: thrown to him out of the net it is his in the game a good while before that.)
      cx.carry = cx.has && !!sim.park?.check && sim.park.check.given < 0 && this.shown.distanceTo(this.rigs[i]!.root.position) < 4.6;
      cx.guard = sim.mode === "half" && e.side === 1;
      cx.dead = sim.phase === "dead" || !!this.park(sim)?.check || sim.phase === "final" || (sim.phase === "ft" && holder !== i);
      cx.habit = this.park(sim) ? habitBody(sim, own) : null;
      // (Before the first ball, coming in or already there, he stands the way he always does and not as if it were over.)
      // (And so before every ball after it: there is no handing over here, they are at it from the moment he has it.)
      if (cx.habit && (coming || sim.n < 90) && sim.phase !== "final") cx.dead = false;
      if (this.flows(sim) && sim.park?.check && sim.phase === "live") cx.dead = false;
      // (The last step of PLAY. A check counts as live to the game, and he would be dealt another way of walking back with every picture of it.)
      cx.stop = sim.phase === "live" && !this.park(sim)?.check ? sim.n : cx.stop;
      cx.n = sim.n;
      cx.park = !!this.park(sim);
      this.rigs[i]!.roars = arcadeMoves() && !this.staged && this.playFaces.looks.roars(i, sim.n);
      this.rigs[i]!.wild = cx.park && (e.pl.a.blk >= 80 || this.burning(sim, i));
      const tell = sim.arc?.tell;
      // (A person's own move is on its way already: that one is its own picture.)
      cx.tell = tell && tell.e === i && tell.beat === undefined ? { k: tell.k, move: tell.move, x: flip ? -tell.dx : tell.dx, z: flip ? -tell.dy : tell.dy, t: tell.t, T: tell.T, n: tell.n } : null;
      // (After a basket, where the game doesn't stop for one: the man taking it out of the net.)
      const dive = (sim.arc as { dive?: { e: number; at: number } | null } | undefined)?.dive;
      if (dive?.e === i && dive.at !== this.dived) this.rigs[i]!.act("dive", undefined, "go", (this.dived = dive.at));
      const out = (sim.arc as { out?: { t: number; taken: boolean; by: number } | null } | undefined)?.out;
      cx.out = out && out.by === i ? { t: out.t, taken: out.taken } : null;
      cx.onBall = cx.guard && holder >= 0 && e.man === holder;
      // (His man is on his way up with a shot, and he is near enough to be in his eyes.)
      const up = cx.onBall ? sim.ents[holder]!.shot : null;
      cx.face = !!up && up.rel < 0 && up.kind !== "dunk" && up.kind !== "layup" && Math.hypot(sim.ents[holder]!.x - e.x, sim.ents[holder]!.y - e.y) < 6.5;
      this.rigs[i]!.gets = away && this.away!.by === i && sim.n - this.away!.n > TAKEN + 1 ? this.awayTo : null;
      this.rigs[i]!.offBounce = this.fly.floor && b.to === i;
      cx.incoming = b.state === "pass" && b.to === i && b.pT > 0 ? clamp(b.pt / b.pT, 0, 1) : -1;
      cx.lob = b.lob;
      cx.meet = arcadeMoves() && b.state === "pass" && !b.lob && this.fly.set && this.fly.of === b.to && b.pt > this.fly.hold && i === (b.pick >= 0 ? b.pick : b.to) ? this.fly.to : undefined;
      // (A man who is going to pick it off has his hands out for it too, in the last of it.)
      if (arcadeMoves() && b.state === "pass" && b.pick === i && b.pT > 0) {
        const u = b.pt / b.pT / Math.max(0.05, b.pickAt);
        if (u > 0.45) cx.incoming = clamp(u, 0, 1);
      }
      cx.threat = null;
      cx.wall = null;
      cx.show = false;
      if (cx.has) {
        let best = 99;
        for (const o of sim.ents) {
          if (o.side === e.side) continue;
          const d = Math.hypot(o.x - e.x, o.y - e.y);
          if (d < best) {
            best = d;
            cx.threat = this.threat.set(this.wx(o.x), 0, this.wz(o.y));
            if (arcadeMoves() && d < 6) cx.wall = [this.rigs[o.i]!.hipsAt(this.wall[0]), this.rigs[o.i]!.headAt(this.wall[1]), this.rigs[o.i]!.kneeAt(0, this.wall[2]), this.rigs[o.i]!.kneeAt(1, this.wall[3])];
          }
        }
        cx.show = this.shows = showsOff(this.park(sim)?.still ?? 0, best, this.shows);
      }
      this.rigs[i]!.update(e, cx);
      if (arcadeMoves()) this.rigs[i]!.keepsHips(!!cx.under);
      this.rigs[i]!.sway?.step(dt, this.snap);
    }
    if (arcadeMoves() && !this.staged) this.post.arms(this.rigs, holder);
    // (Nobody's arm in somebody else. Not whoever has the ball, shoots, is in the air or about to catch, nor what two of them do together.)
    if (arcadeMoves() && !this.staged) this.handsOff.step(sim.ents.map((e, i) => { const built = this.rigs[i]?.built ?? null, on = built?.playing ?? ""; return { built, free: i !== holder && !e.shot && e.jump <= 0 && !(b.state === "pass" && b.to === i) && !/^[ekp]_/.test(on) }; }), dt, this.snap);
    this.showGuest(sim, cx);

    // Ball: where his hands have it while he holds it, otherwise where the game says.
    let wbx = cx.ball.x;
    let by = b.z;
    let wbz = cx.ball.z;
    if (holder >= 0) {
      const p = this.rigs[holder]!.ballPos;
      wbx = p.x;
      by = p.y;
      wbz = p.z;
      this.spin += dt * 6;
    } else if (b.state === "shot" && b.fl && b.fl.t < 6) {
      // Blend out of the hand over the first few steps so the release doesn't pop.
      const u = b.fl.t / 6;
      wbx = lerpN(this.lastBall.x, wbx, u);
      by = lerpN(this.lastBall.y, by, u);
      wbz = lerpN(this.lastBall.z, wbz, u);
      this.spin -= dt * 9;
    } else this.spin -= dt * (b.state === "shot" ? 9 : 3);
    if (holder >= 0) this.lastHeld = holder;
    const c = this.check;
    if (c) {
      const hands = (i: number) => [0, 1].map((h) => this.rigs[i]!.palmAt(h as 0 | 1, new THREE.Vector3()).toArray()) as [[number, number, number], [number, number, number]];
      [wbx, by, wbz] = c.ball(hands(c.a), hands(c.b), CT.ballR);
      this.shown.set(wbx, by, wbz);
    } else if (arcadeMoves() && !this.staged) {
      // (Just got it: it stays in the hand that has it until that hand is dribbling.)
      const since = sim.n - this.gotAt;
      if (!away && holder >= 0 && holder === this.gotBy && since >= 0 && since < 9 && !sim.ents[holder]!.shot) {
        const p = [0, 1].map((i) => this.rigs[holder]!.palmAt(i as 0 | 1, new THREE.Vector3())).sort((p, q) => p.distanceToSquared(this.shown) - q.distanceToSquared(this.shown))[0]!;
        const k = smooth(since / 9);
        [wbx, by, wbz] = [lerp(p.x, wbx, k), lerp(p.y, by, k), lerp(p.z, wbz, k)];
      }
      const at = away ? this.goesAway(sim, dt) : this.showBall(sim, holder, dt, wbx, by, wbz);
      [wbx, by, wbz] = [at.x, at.y, at.z];
    }
    if (holder >= 0) this.lastBall.set(wbx, by, wbz);
    this.lastBallOf = holder;
    this.ball.position.set(wbx, by, wbz);
    // (For the sound: the floor as this ball meets it, whatever move or flight brought it there.)
    const touch = this.floor.step(by - CT.ballR);
    if (touch !== null) (this.touches++), (this.fell = dt > 0 ? touch / dt : 0);
    this.ball.rotation.x = this.spin;
    this.ballBlob.position.set(wbx, 0.03, wbz);
    // (The park: a block that goes into the fence. The fence feels it.)
    const fence = !!(this.park(sim) as { swat?: boolean } | null)?.swat;
    if (fence && b.state === "loose") {
      const turned = this.flew[0] * b.vx < -4 || this.flew[1] * b.vy < -4;
      if (turned && Math.hypot(...this.flew) > 12 && (b.x < 5 || b.x > CT.w - 5 || b.y > 41)) {
        this.fx.spawn("star", wbx, by, wbz, this.sent ? 0xffc23a : 0xffffff, 1.6, this.sent ? 11 : 6, 0.45, 1);
        this.fx.spawn("glow", wbx, by, wbz, this.sent ? 0xff7a1a : 0xffffff, 2, this.sent ? 13 : 7, 0.5, 0.8);
        this.punch = Math.max(this.punch, this.sent ? 1.6 : 0.8);
        this.sent = false;
      }
      this.flew = [b.vx, b.vy];
    } else {
      this.flew = [0, 0];
      if (b.state === "held" || b.state === "pass") this.sent = false;
    }
    // (The park's own dunks leave a trail: off the ball, and off his feet.)
    this.trailAt += dt;
    if (this.trailAt > 0.022) {
      this.trailAt = 0;
      if (this.sent && b.state === "loose") {
        this.fx.spawn("glow", wbx, by, wbz, 0xffa31a, 2.4, 0.5, 0.5, 0.8);
        this.fx.spawn("glow", wbx, by, wbz, 0xff5a1a, 1.4, 2.2, 0.32, 0.4);
      }
      for (const r of this.rigs) {
        if (!r.burns) continue;
        const { x, y, z } = r.root.position;
        this.fx.spawn("glow", wbx, by, wbz, 0xffa31a, 2.0, 0.5, 0.42, 0.75);
        for (const s of [-0.35, 0.35]) this.fx.spawn("glow", x + s, y + 0.3, z, 0xff5a1a, 1.5, 0.3, 0.36, 0.55);
      }
    }
    // The one shadow light travels with the ball so both ends are lit the same.
    this.sun.position.set(9, 46, wbz + 14);
    this.sun.target.position.set(0, 0, wbz);
    const bs = CT.ballR * (1 + by * 0.06);
    this.ballBlob.scale.set(bs, bs, 1);

    // Somebody comes down: dust off the floor.
    for (let i = 0; i < sim.ents.length; i++) {
      const e = sim.ents[i]!;
      const up = this.wasUp[i] ?? 0;
      const high = this.rigs[i]!.up;
      if (high <= 0.02 && up > 1.2) {
        this.fx.spawn("puff", this.wx(e.x), 0.4, this.wz(e.y), 0xfff4e2, 1.4, 4.4 + up * 0.5, 0.55, 0.3, 0.9);
        this.fx.spawn("ring", this.wx(e.x), 0.04, this.wz(e.y), 0xffffff, 1.2, 4.6, 0.4, 0.3);
      }
      this.wasUp[i] = high <= 0.02 ? 0 : Math.max(up, high);
    }
    this.fx.tick(dt);

    // Net and rim shake.
    this.netT += dt;
    this.rimT += dt;
    const nk = this.netT < 0.5 ? Math.sin(this.netT * 22) * (1 - this.netT / 0.5) : 0;
    // (The arcade net moves on the graphics chip.)
    const net = this.nets[this.end];
    if (net) {
      net.scale.set(1 + nk * 0.12, 1 + Math.abs(nk) * 0.34, 1 + nk * 0.12);
      net.position.y = -0.74 - Math.abs(nk) * 0.24;
    }
    const rk = this.rimT < 0.4 ? Math.sin(this.rimT * 46) * (1 - this.rimT / 0.4) : 0;
    this.rims[this.end]!.rotation.x = rk * 0.045 * (arcadeMoves() ? this.rimK : 1);
    // (The board answers too: back and forth on its arm, once hard and soon still.)
    this.boardT += dt;
    if (this.boardT < 0.5 || this.boardK > 0) {
      const k = boardSwing(this.boardT, this.boardK);
      const hoop = this.hoops[this.end];
      if (hoop) hoop.rotation.x = k * 0.012;
      if (this.boardT >= 0.5) this.boardK = 0;
    }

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
      // The bar beside him is the cue now; two cues for one release was one too many.
      this.ringOut.visible = this.ringIn.visible = false;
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
    if (me && this.job.visible) {
      this.job.position.set(this.wx(me.tx), 0.03, this.wz(me.ty));
      this.job.scale.setScalar(1);
      this.jobMat.opacity = 0.32;
    }
    // With the ball: a ring under the teammate PASS would go to right now.
    if (me && !guarding && sim.mode === "half" && sim.phase === "live" && sim.ball.state === "held" && sim.ball.holder === me.i && me.act === "idle" && sim.human[0]) {
      // (Arcade: that ring is thumb-help.tsx's.)
      const to = this.loud ? null : sim.passTarget(me);
      if (to) {
        this.job.visible = true;
        this.job.position.set(this.wx(to.x), 0.03, this.wz(to.y));
        this.job.scale.setScalar(1.7 + Math.sin(this.clock * 6) * 0.08);
        this.jobMat.opacity = 0.8;
      }
    }
    // Green rings under teammates who are open right now: a shooter with room, or a cutter with a step on his man.
    const look = !!me && !guarding && sim.mode === "half" && sim.phase === "live" && sim.ball.state === "held" && sim.ball.holder === me.i && sim.human[0];
    let used = 0;
    if (look) {
      for (const m of sim.ents) {
        // (Laid out by a dunk he is nobody to pass to, whatever the game has him doing.)
        if (m.side !== 0 || m === me || used >= this.openRings.length || this.rigs[m.i]?.laid) continue;
        const far = Math.hypot(m.x - CT.rimX, m.y - CT.rimY);
        const free = (m.cut > 0 && far < 20 && sim.beatHisMan(m)) || (far < 27 && sim.openness(m) > 0.45);
        if (!free) continue;
        const r = this.openRings[used++]!;
        r.visible = true;
        r.position.set(this.wx(m.x), 0.04, this.wz(m.y));
        r.scale.setScalar(this.loud ? 0.72 : 1.05 + Math.sin(this.clock * 9) * 0.1);
      }
    }
    for (let i = used; i < this.openRings.length; i++) this.openRings[i]!.visible = false;
    // A friend has called for the ball (the park, several people in a squad): for two seconds, or until it is on its way to him.
    let called = 0;
    if (sim.park && me && me.side === 0 && sim.phase === "live") {
      for (const i of sim.park.people) {
        const m = sim.ents[i]!;
        const at = sim.park.calls.get(i);
        if (m === me || m.team !== me.team || at === undefined || sim.n - at > CALL_SHOWN || sim.ball.holder === i || called >= this.callMarks.length) continue;
        const c = this.callMarks[called++]!;
        const beat = Math.sin(this.clock * 10);
        c.ring.visible = c.arrow.visible = true;
        c.ring.position.set(this.wx(m.x), 0.05, this.wz(m.y));
        c.ring.scale.setScalar(1.1 + beat * 0.12);
        c.arrow.position.set(this.wx(m.x), 9.4 + m.z + beat * 0.35, this.wz(m.y));
      }
    }
    for (let i = called; i < this.callMarks.length; i++) this.callMarks[i]!.ring.visible = this.callMarks[i]!.arrow.visible = false;
    // On fire: he smokes and glows wherever he goes.
    if (this.flames) this.flames.tick(dt, sim.ents.filter((m) => m.hot).map((m) => ({ x: this.wx(m.x) + this.stepped(m.i, "x"), z: this.wz(m.y) + this.stepped(m.i, "z") })));
    else if (this.clock - this.fireAt > 0.07) {
      this.fireAt = this.clock;
      for (const m of sim.ents) {
        if (!m.hot) continue;
        const jx = Math.sin(this.clock * 31 + m.i) * 0.7;
        this.fx.spawn("glow", this.wx(m.x) + jx, 0.5 + m.z + (Math.floor(this.clock * 14) % 3) * 0.9, this.wz(m.y), Math.floor(this.clock * 14) % 2 ? 0xff6a1a : 0xffb21a, 1.1, 2.4, 0.38, 0.55, 3.2);
      }
    }
    // A new player under your thumb: a gold flash at his feet so the eye finds him.
    if (me && me.i !== this.wasMe) {
      // (Arcade: the mark itself goes over to him, across the floor, and the eye goes with it.)
      if (this.loud && this.wasMe >= 0 && this.mark.position.lengthSq() > 0) (this.markFrom.copy(this.mark.position), (this.markGo = 0));
      // (And nothing gold at the feet of the next one before it is there: people took him for the one.)
      if (!this.loud && this.wasMe >= 0 && sim.mode === "half") this.fx.spawn("ring", this.wx(me.x), 0.05, this.wz(me.y), 0xffc83a, 1.4, 6.5, 0.45, 0.9);
      this.wasMe = me.i;
    }
    this.paintUnder(me && !(this.ringOut.visible && cueOn === me) ? me : undefined, dt);
    if (me && this.underArt?.mesh.visible) this.mark.visible = false;
    // (A takeover with a thing of its own: what of it lies on the floor.)
    this.ownAhead(sim);
    this.ownFirst.rest();
    const own = sights(sim);
    if (own.length) this.ownFloor ??= new TakeoverFloor(this.scene, (x) => this.wx(x), (y) => this.wz(y));
    if (this.ownFloor && (own.length || !this.ownFloor.still)) this.ownFloor.show(own, this.ownColor.set(this.under?.color ?? "#ffc83a"), sim.ents, this.clock, dt, this.cam, this.ball.position);
    if (own.some((s) => s.k === "pic")) this.ownPics ??= new TakeoverPics(this.scene, (x) => this.wx(x), (y) => this.wz(y));
    this.ownPics?.show(own, sim.ents, this.cam, this.ball.position, this.rigs);
    if (own.length) this.ownTrails.show(own, this.ownColor.set(this.under?.color ?? "#ffc83a"), this.rigs, this.fx, dt);
    const at = landing(sim);
    this.drop.visible = !!at && !!sim.career;
    this.missSpot.visible = !!at && !sim.career;
    if (at && !sim.career) {
      this.missSpot.position.set(this.wx(at[0]), 0.05, this.wz(at[1]));
      (this.missSpot.material as THREE.MeshBasicMaterial).opacity = (0.86 + 0.12 * Math.sin(this.clock * 6)) * Math.min(1, at[2] / 0.45);
    } else if (at) {
      this.drop.position.set(this.wx(at[0]), 0.05, this.wz(at[1]));
      // (On the gold ring itself as the ball gets down to hand height.)
      const wide = 1 + Math.min(1, at[2]) * 1.1;
      this.dropClose.scale.set(wide, wide, 1);
    }
    const man = sim.boxOn >= 0 ? sim.ents[sim.boxOn] : undefined;
    this.boxed.visible = !!man;
    if (man) this.boxed.position.set(this.wx(man.x), 0.048, this.wz(man.y));
    if (me && this.mark.visible) {
      this.mark.position.set(this.wx(me.x), 0.035, this.wz(me.y));
      // (Under him where he lies, not where the game has him on his way to.)
      if (this.rigs[me.i]?.laid) this.mark.position.copy(this.rigs[me.i]!.root.position).setY(0.035);
      // (In a check he is drawn a step to the side.)
      this.mark.position.x += this.stepped(me.i, "x");
      this.mark.position.z += this.stepped(me.i, "z");
      this.markMat.opacity = this.loud ? 1 : 0.82 + Math.sin(this.clock * 5) * 0.14;
      if (this.loud) {
        this.markGo = Math.min(1, this.markGo + dt / GOES);
        const k = smooth(this.markGo);
        this.mark.position.lerpVectors(this.markFrom, this.tmp2.copy(this.mark.position), k);
        this.mark.position.y = 0.05;
        // (A little bigger the further off he is: at the other end of the floor it is still the first thing you see.)
        const off = clamp(this.cam.position.distanceTo(this.mark.position) / 60, 1, 1.5);
        this.mark.scale.setScalar(off * (1 + 0.55 * Math.sin(Math.PI * this.markGo) + Math.sin(this.clock * 5) * 0.03));
      }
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
    const cz = (five ? Math.max(back + (wide ? 40 : 51) + far * 0.16, wide ? 72 : 86) : clamp(f.y + (wide ? 37 : 48), wide ? 52 : 64, 104)) + near * 1.25;
    const cy = Math.min(40, (five ? (wide ? 21.5 : 27) + (cz - 72) * 0.3 : (wide ? 15.5 : 20) + (cz - 52) * 0.3) + rise);
    // In the backcourt it looks a few steps ahead of the ball, not at the far basket, so the man bringing it up is
    // in the middle of the picture and not at its bottom edge.
    const upK = five ? smooth((back - 44) / 26) : 0;
    const lookZ = (five ? lerp(deep * 0.62 + 4 - far * 0.02, back - 15, upK) : clamp(f.y * 0.62 + 2, 6, 30)) + (pick === "sky" ? 3 : 0);
    // (`flow`: where it is going to is settled at once; how it gets there is `turnAt`.)
    const there = this.snap || (!!this.turnAt && this.swing <= dt);
    this.stands = Math.max(0, this.stands - dt);
    const k = there ? 1 : this.stands > 0 ? 0 : 1 - Math.exp(-dt * (this.swing < 1.2 ? 4.5 : 3));
    // The arcade building is worth seeing: a touch lower and flatter, so the basket and the stands behind it are in the picture.
    this.camPos.lerp(this.tmp.set(X(f.x) * 0.36, this.arc ? cy * 0.94 : cy, cz), k);
    // (The park: a man who goes that high takes the picture up with him, a little, and it comes back down as he does. Nothing turns.)
    const air = sim.park ? Math.max(0, ...sim.ents.map((e) => (e.shot?.kind === "dunk" ? e.z - 2.5 : 0))) * 0.55 : 0;
    this.camLook.lerp(this.tmp.set(X(f.x) * 0.55, (this.arc ? 4.5 : 3.6) + air, lookZ), k);
    if (this.tall && this.isTall && me) {
      const at = (e: Ent, y: number) => ({ x: X(e.x), y, z: e.y });
      const whole = (e: Ent) => [at(e, 0), at(e, e.pl.ht / 12 + 0.4 + e.z)];
      const ball = { x: X(b.x), y: Math.min(17, b.z), z: b.y };
      const h = b.state === "pass" ? b.to : b.state === "held" ? b.holder : -1;
      const about = h >= 0 ? sim.ents[h]! : me;
      const must = [...whole(me), ball, { x: 0, y: 12.4, z: CT.rimY }, ...(about === me ? [] : whole(about))];
      // Teammates next: whoever is open first, then whoever is nearest to where the picture already is.
      const mates = sim.ents.filter((e) => e.side === 0 && e !== about && e !== me);
      const worth = (e: Ent) => Math.hypot(e.x - CT.rimX, e.y - CT.rimY) + Math.abs(X(e.x) - X(about.x)) - (sim.openness(e) > 0.45 ? 30 : 0);
      this.tall.step({ must, hope: mates.sort((p, q) => worth(p) - worth(q)).map((e) => at(e, 3.4)), wide: b.state === "shot" || Math.abs(ball.x) > 14 || b.y > 47 }, about === me ? at(me, 3) : at(about, 3), this.cam.aspect, dt, there);
      const t = this.tall.at;
      this.camPos.set(t.x, t.y, t.z);
      this.camLook.set(t.x, t.y - Math.sin(arcade!.TILT) * 40, t.z - Math.cos(arcade!.TILT) * 40);
    }
    // (Your man far behind the play: left-behind.ts. Worked out on copies, so the camera's own way goes on underneath.)
    let from = this.camPos;
    let onto = this.camLook;
    if (this.loud && me && !this.isTall && !this.park(sim) && !this.staged && !this.night && this.lens) {
      const feet = { y: 0, z: me.y };
      const tan = Math.tan((this.lens * Math.PI) / 360);
      const want = leftBehind(this.camPos, this.camLook, feet, tan);
      this.behindHim = there ? want : this.behindHim + (want - this.behindHim) * (1 - Math.exp(-Math.min(dt, 1 / 30) * (want > this.behindHim ? 2.5 : 1.5)));
      const u = this.behindHim < 0.001 ? 0 : this.behindHim;
      this.cam.fov = this.lens;
      if (u) {
        const all = [{ y: me.pl.ht / 12 + 0.5 + me.z, z: me.y }, { y: Math.min(17, b.z), z: b.y }, { y: 12.4, z: CT.rimY }];
        const to = allOfIt(this.camPos, feet, all, this.lens);
        from = this.behindFrom.copy(this.camPos);
        from.set(from.x, lerp(from.y, to.at.y, u), lerp(from.z, to.at.z, u));
        onto = this.behindLook.copy(this.camLook);
        onto.set(onto.x, lerp(onto.y, to.look.y, u), lerp(onto.z, to.look.z, u));
        this.cam.fov = lerp(this.lens, to.fov, u);
      }
    }
    this.snap = false;
    // Everything above is in the attacking team's view; turn it to face the right basket (about center court).
    if (this.turnAt) this.yaw = 0;
    else this.yaw *= Math.exp(-dt * 5.2);
    if (Math.abs(this.yaw) < 0.002) this.yaw = 0;
    let turn = (flip ? Math.PI : 0) + this.yaw;
    const cs = Math.cos(turn);
    const sn = Math.sin(turn);
    const place = (v: THREE.Vector3) => this.tmp.set(v.x * cs + (v.z - CT.half) * sn, v.y, -v.x * sn + (v.z - CT.half) * cs + CT.half);
    // (The park's check from apart: a little higher and half a step toward the side the passer stands on, so floor is seen between the two.
    // Slowly in and out; it never turns.)
    const stands = (this.park(sim) as { rules?: { court?: boolean }; check?: { top: number; by: number; spots: [number, number][] } | null } | null);
    const apart = stands?.rules?.court ? stands.check : null;
    this.peek += ((apart ? 1 : 0) - this.peek) * (1 - Math.exp(-dt * 3));
    if (apart && sim.ents[apart.by]) this.peekSide = Math.sign(X(apart.spots[apart.by]![0]) - X(apart.spots[apart.top]![0])) || this.peekSide;
    this.cam.position.copy(place(this.peek > 0.001 ? this.tmp2.copy(from).add({ x: this.peekSide * 4.5 * this.peek, y: 6 * this.peek, z: 0 } as THREE.Vector3) : from));
    this.looked.copy(place(onto));
    if (this.turnAt) {
      // Round the players to the other side of them, inside the building, in one go: gently away and gently in.
      const { from, look, way } = this.turnAt;
      const u = clamp((this.swing - this.stay) / TURN, 0, 1);
      const s = u * u * u * (u * (u * 6 - 15) + 10);
      // (The same way, a moment on: what `holdsOnSwing` aims by.)
      const v = clamp((this.swing + LOOKS_ON - this.stay) / TURN, 0, 1);
      const on = v * v * v * (v * (v * 6 - 15) + 10);
      const way2 = this.onWay;
      way2.at.lerpVectors(from, this.cam.position, on);
      way2.at.x += way * Math.sin(Math.PI * on) * 33;
      way2.at.y += Math.sin(Math.PI * on) * 17;
      way2.look.lerpVectors(look, this.looked, on);
      this.cam.position.lerpVectors(from, this.cam.position, s);
      this.cam.position.x += way * Math.sin(Math.PI * s) * 33;
      this.cam.position.y += Math.sin(Math.PI * s) * 17;
      // (...and under the gym's roof beams.)
      this.looked.lerpVectors(look, this.looked, s);
      way2.now.copy(this.cam.position);
      // What a thumb means is what the picture shows, all the way round (`steer`).
      if (u >= 1) this.turnAt = null;
      else {
        turn = Math.atan2(this.cam.position.x - this.looked.x, this.cam.position.z - this.looked.z);
        const d = turn - (flip ? Math.PI : 0);
        this.yaw = Math.atan2(Math.sin(d), Math.cos(d));
      }
    }
    // Bringing the ball up, the camera is behind the basket he just left: that basket and its stand come out of the
    // picture so they don't sit on top of the man with the ball. By where the camera really is, after every turn of it:
    // asked before the turn, a swing that began far back left the other basket filling the picture.
    this.hideBehind(five);
    if (this.intro < 0) this.intro = this.arena && sim.game && !sim.opts.start && sim.n < 20 ? 0 : 9;
    const opening = this.intro < 1.9;
    // 0 → 1, most of the way there early, so the floor is square to the thumbs almost at once.
    const inU = 1 - (1 - clamp(this.intro / 1.9, 0, 1)) ** 3;
    if (opening) {
      // The night opens from up in the building and settles in behind the ball.
      this.intro += dt;
      this.cam.position.lerpVectors(this.tmp.set(-44, 38, CT.half + 52), this.cam.position, inU);
    }
    // A dunk or a block lands with a short push in and a shake.
    this.punch = Math.max(0, this.punch - dt * 2.6);
    if (this.punch > 0) {
      this.cam.position.y += Math.sin(this.clock * 70) * 0.22 * this.punch;
      this.cam.position.x += Math.cos(this.clock * 61) * 0.16 * this.punch;
    }
    // It leans in a touch while a shot is going up.
    this.shotZoom += ((sim.ents.some((e) => e.shot && e.shot.rel < 0) ? 0.045 : b.state === "shot" ? 0.02 : 0) - this.shotZoom) * Math.min(1, dt * 5);
    this.lean = Math.max(0, this.lean - dt * 1.9);
    this.cam.zoom = 1 + this.punch * 0.07 + this.lean * 0.075 + this.shotZoom;
    if (this.vig) this.vig.scale.z = 1;
    this.cam.updateProjectionMatrix();
    this.cam.lookAt(this.looked);
    if (opening) this.cam.lookAt(this.tmp.copy(place(this.camLook)).lerp(this.tmp2.set(0, 6, CT.half), 1 - inU));
    // Arcade: whoever is you is whole in the picture, his feet and his ring too, and clear of a phone's round corners. The picture slides over by as
    // much as that takes and back when it doesn't; it never turns.
    if (this.loud && me && !this.staged && !this.night && this.rigs[me.i]) this.holdsHim(this.rigs[me.i]!, dt, opening, there && !this.turnAt, this.park(sim) ? (b.state === "held" && b.holder !== me.i && this.rigs[b.holder] ? [this.rigs[b.holder]!] : []) : undefined, this.park(sim) ? undefined : -DOWN);
    if (this.loud && !this.staged && !this.night && !this.park(sim)) this.holdsOnSwing(me && this.rigs[me.i], dt);
    if (this.staged) {
      this.cam.position.set(...this.staged.at);
      this.cam.zoom = 1;
      this.cam.updateProjectionMatrix();
      this.cam.lookAt(...this.staged.look);
      for (const h of this.hoops) h.visible = true;
      this.mark.visible = this.job.visible = false;
    }
    const next = this.staged || this.horn || sim.phase !== "live" ? null : sim.aimedAt();
    if (next && !this.wouldGet) {
      this.wouldGet = new THREE.Mesh(new THREE.RingGeometry(1.45, 1.63, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }));
      this.wouldGet.rotation.x = -Math.PI / 2;
      this.wouldGet.renderOrder = 2;
      this.scene.add(this.wouldGet);
      this.disposables.push(this.wouldGet.geometry, this.wouldGet.material as THREE.Material);
    }
    if (this.wouldGet) this.wouldGet.visible = !!next;
    if (next) this.wouldGet!.position.set(this.wx(next.x), 0.05, this.wz(next.y));
    const hid = !!next && this.covered(sim, next);
    if (hid && !this.overHim) {
      const c = document.createElement("canvas");
      c.width = c.height = 64;
      const g = c.getContext("2d")!;
      g.beginPath();
      g.moveTo(8, 12);
      g.lineTo(56, 12);
      g.lineTo(32, 54);
      g.closePath();
      g.lineJoin = "round";
      g.lineWidth = 8;
      g.strokeStyle = "black";
      g.stroke();
      g.fillStyle = "white";
      g.fill();
      const map = new THREE.CanvasTexture(c);
      map.colorSpace = THREE.SRGBColorSpace;
      this.overHim = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false, depthWrite: false, transparent: true }));
      this.overHim.scale.set(1.5, 1.5, 1);
      this.overHim.renderOrder = 30;
      this.scene.add(this.overHim);
      this.disposables.push(map, this.overHim.material);
    }
    if (this.overHim) this.overHim.visible = hid;
    if (hid) {
      // (Right behind the man with the ball it goes higher, clear of his "You" tag.)
      const head = (e: HoopSim["ents"][number]) => this.project(e.x, e.y, e.z + e.pl.ht / 12);
      const him = head(next!), me = head(sim.ents[sim.ball.holder] ?? next!);
      const behind = !!him && !!me && Math.abs(him[0] - me[0]) < this.w * 0.07 && Math.abs(him[1] - me[1]) < this.h * 0.2;
      this.overHim!.position.set(this.wx(next!.x), next!.z + next!.pl.ht / 12 + (behind ? 2.8 : 0.9), this.wz(next!.y));
    }
    if (this.horn) {
      // (It is over: nobody wears a ring, and the faces say who won.)
      this.mark.visible = this.job.visible = this.ringOut.visible = false;
      if (this.underArt) this.underArt.mesh.visible = false;
      for (const e of sim.ents) this.playFaces.looks.horn(e.i, e.team === this.horn.won, sim.n);
    }
    // (Career, the last horn: it doesn't turn round to the other basket any more, it goes in on them.)
    const horn = this.nightCam;
    if (!this.staged && this.night && horn?.to) {
      const k = this.night.near;
      this.cam.position.set(...horn.to.at);
      this.cam.lookAt(...horn.to.look);
      this.cam.quaternion.slerp(horn.turn, 1 - k);
      this.cam.position.lerpVectors(horn.from, this.tmp.set(...horn.to.at), k);
      this.cam.zoom = lerp(horn.zoom, 1, k);
      // (The card lies over the right third, so they stand in the other two: after-show.tsx.)
      const over = document.querySelector<HTMLElement>(".after-side");
      this.shift += ((!over ? 0 : this.park(sim) ? besideCard((over.firstElementChild as HTMLElement | null)?.offsetWidth ?? 0, this.w) : 1 / 6) - this.shift) * 0.12;
      this.cam.setViewOffset(this.w, this.h, this.w * this.shift, 0, this.w, this.h);
      this.cam.updateProjectionMatrix();
    } else if (this.park(sim) && sim.phase === "final" && document.querySelector(".after-side")) {
      // (The Park's end: the whole picture, as it was, fitted into what the card leaves free, so nobody goes under it or off the side.)
      const card = document.querySelector<HTMLElement>(".after-side > div");
      this.shift += (Math.min(0.45, (card?.offsetWidth ?? 0) / this.w) - this.shift) * 0.12;
      const s = 1 / (1 - this.shift);
      this.cam.setViewOffset(this.w, this.h, 0, -(this.h * (s - 1)) / 2, this.w * s, this.h * s);
      this.cam.updateProjectionMatrix();
    } else if (this.cam.view?.enabled) {
      this.shift = 0;
      this.cam.clearViewOffset();
    }
    this.ball.visible = this.ballBlob.visible = this.staged ? this.staged.ball : !this.horn;
    if (this.debugView) {
      this.cam.position.copy(this.debugView[0]);
      this.cam.zoom = 1;
      this.cam.updateProjectionMatrix();
      this.cam.lookAt(this.debugView[1]);
    }

    // Arcade: the ball's edge. Strong while it is nobody's, thin in somebody's hands, next to nothing in your own: there you know.
    if (this.rim) {
      const held = b.state === "held";
      const want = !this.ball.visible || this.staged || this.night ? 0 : !held ? 0.95 : me && b.holder === me.i ? 0.1 : 0.5;
      this.rim.k += (want - this.rim.k) * (1 - Math.exp(-dt * (want > this.rim.k ? 14 : 6)));
      const { on, through, ball, k } = this.rim;
      on.visible = through.visible = ball.visible = k > 0.02;
      on.material.opacity = k;
      // (Hidden is hidden, whoever has it: as strong in his hands as in the air, and in your own as well, with your back to the picture.)
      const seen = want ? 1 : clamp(k / 0.3, 0, 1);
      through.material.opacity = seen;
      ball.material.opacity = seen * 0.92;
      ball.quaternion.copy(this.ball.quaternion);
      for (const m of [on, through]) (m.position.copy(this.ball.position), m.quaternion.copy(this.cam.quaternion));
      // What shows through stands a little nearer, and that much smaller: so only somebody in front of the ball counts, not the fingers round it.
      const far = this.cam.position.distanceTo(this.ball.position) || 1;
      for (const [m, by] of [[ball, 0.5], [through, 0.9]] as const) (m.position.copy(this.ball.position).lerp(this.cam.position, by / far), m.scale.setScalar(1 - by / far));
    }
    // A perfect release leaves a clean trail behind the ball.
    const live = this.trailOn > 0 && b.state === "shot";
    if (!live && this.trailOn > 0 && b.state !== "shot" && b.state !== "held") this.trailOn = Math.max(0, this.trailOn - dt * 3);
    for (let i = this.trail.length - 1; i > 0; i--) this.trail[i]!.position.copy(this.trail[i - 1]!.position);
    this.trail.forEach((m, i) => {
      if (i === 0 || !live) m.position.copy(this.ball.position);
      m.visible = live && i > 1;
    });

    if (this.arena) {
      if (this.arc) this.arc.frame(dt, this.clock, { x: wbx, z: wbz, end: this.end, turn, netT: this.netT, tick: this.staged ? dt : 2 * dt, mood: this.staged ? { show: this.staged.down, late: false, hush: false, run: false } : this.moodOf(sim, me) });
      // (The one light on the men stays up while the building's go down.)
      if (this.staged) this.sun.intensity = Math.max(this.sun.intensity, 3.1 * this.staged.men);
      // (In arcade play the building is ticked once, above, twice as far: it has always moved at that pace, having been ticked twice.)
      else if (!this.arc) this.arena.tick(dt, this.clock);
      if (sim.game) {
        const left = Math.max(0, Math.ceil(sim.gclock / 60));
        this.arena.setScore(sim.score[0], sim.score[1], sim.q, `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`);
      }
      const txt = this.shotClock ?? `${Math.max(0, Math.ceil(sim.clock / 60))}`;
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

    // (Their faces go with the play; in a scene they are the scene's: play-faces.ts.)
    if (this.staged || !arcadeMoves()) this.playFaces.off();
    else this.playFaces.frame(sim.ents, this.rigs, sim.n, dt);
    if (!draw) return;
    // (Before anything is drawn: a step down gives the canvas another size, and that empties it. After the draw it was one blank picture.)
    this.adapt(dt);
    this.ownFirst.next();
    if (this.staged) this.faces.heads(this.cam.position);
    this.renderer.shadowMap.needsUpdate = true;
    this.mirror();
    if (this.picture) {
      // (The arcade boards are bright already: less glow on top of them, or a big play turns the whole picture their color.)
      const k = this.arc ? 0.35 : 1;
      this.picture.loud = (this.arena?.noise ?? 0) * k;
      this.picture.kick = this.punch * k;
      this.picture.render(this.renderer, this.scene, this.cam);
    } else this.renderer.render(this.scene, this.cam);
  }

  /** The chest of the man with the ball, as he was drawn last. */
  private readonly runsAt = new THREE.Vector3();
  /** Who has let go of a shot in the last half second and is coming down, and where his chest is. */
  private shotBy = -1;
  private shotOver = -1;
  private readonly shotAt = new THREE.Vector3();
  /** The other team's man who takes the ball out of the net meanwhile: he stays, and the shooter comes down beside him. */
  private fetches = -1;
  private readonly fetchAt = new THREE.Vector3();
  private comesDown(sim: HoopSim, holder: number) {
    const up = sim.ents.findIndex((e) => e.shot && e.shot.rel < 0);
    if (up >= 0) (this.shotBy = up), (this.shotOver = this.clock + 0.6);
    // (While it is in his hands the others keep off him as they do off anybody with the ball.)
    this.falls = this.shotBy >= 0 && up < 0 && holder !== this.shotBy && !this.snap && this.clock < this.shotOver && arcadeMoves();
    this.fetches = -1;
    if (!this.falls) return;
    this.rigs[this.shotBy]!.chestAt(this.shotAt);
    const out = sim.arc?.out;
    if (!out || sim.ents[out.by]!.side === sim.ents[this.shotBy]!.side) return;
    this.fetches = out.by;
    this.rigs[out.by]!.chestAt(this.fetchAt);
  }
  private falls = false;
  /** Step the picture down when frames run long: fewer pixels first, then no shadow map. */
  private adapt(dt: number) {
    // The first seconds are spent building things; don't judge the phone on those.
    // (Arcade: longer, and never while paint is being built, nor by a single long stop: a new iPhone was given the plain picture for that, for two
    // weeks. Nor when the phone itself holds it at 30, Low Power Mode: beat.ts.)
    if (this.arc) {
      const now = performance.now(), ms = this.beatAt ? now - this.beatAt : 0, made = this.renderer.info.programs?.length ?? 0;
      this.beatAt = now;
      if (made > this.made) (this.settle = 1), (this.slow = 0);
      this.made = made;
      // (One long stop is something else; one after another is a phone that can barely draw it.)
      const long = ms > 200, again = long && this.long;
      this.long = long;
      if (ms <= 0 || (long && !again)) return;
      this.beat.drew(ms);
      dt = Math.min(ms, 200) / 1000;
      if ((this.warm += dt) < 7 || (this.settle = Math.max(0, this.settle - dt)) > 0) return;
      if (this.beat.held) return void (this.slow = 0);
    } else if ((this.warm += dt) < 3) return;
    // Under about 45 frames a second the stick starts to feel heavy, so that is the bar, not 30.
    if (dt > 0.022) this.slow += dt;
    else this.slow = Math.max(0, this.slow - dt * 0.5);
    if (this.slow < 1.3 || this.quality >= 3) return;
    this.slow = 0;
    this.stepDown();
    // Remembered on the phone, so the next game starts smooth instead of finding out again.
    try {
      localStorage.setItem(this.qKey(), JSON.stringify({ q: this.quality, at: Date.now() }));
    } catch {
      /* private mode */
    }
  }

  /**
   * No shadows from here on, for a phone that runs slow. Switched off outright, every paint in the place was built
   * again in the middle of the game, the players' among them: seconds of a frozen game on the phones that can least
   * afford it. So the shadow is turned down to nothing and its picture is never drawn again: no shadow falls, the work
   * of drawing it is gone, and nothing is built.
   */
  private noShadows() {
    // (Only once a shadow has been drawn. A phone remembered as slow takes this step before its first picture: with
    // no shadow drawn yet, everything the shadow falls on, floor and players, came out blank. There the light simply
    // casts none, which costs nothing, since no paint has been built yet.)
    if (!this.sun.shadow.map) {
      this.sun.castShadow = false;
      return;
    }
    this.sun.shadow.intensity = 0;
    this.sun.shadow.autoUpdate = false;
    this.sun.shadow.needsUpdate = false;
  }

  private stepDown() {
    this.quality++;
    if (this.arc) return this.stepArcade(this.arc);
    if (this.quality === 1) {
      this.renderer.setPixelRatio(Math.min(this.pr, 1.5));
      this.sun.shadow.mapSize.set(1024, 1024);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    }
    else if (this.quality === 2) {
      // The New picture lets its glow and color go here too: smooth play comes first.
      if (this.picture) {
        this.picture.dispose();
        this.picture = null;
        if (this.vig) this.vig.visible = true;
        this.clockFace?.color.setScalar(1);
        this.arena?.plain();
        this.fx.bright = 1;
      }
      this.renderer.setPixelRatio(1);
      this.reflOn = false;
    }
    else {
      this.arena?.thin(0.55);
      this.noShadows();
    }
    this.renderer.setSize(this.w, this.h, false);
    this.sizeRefl();
    this.picture?.resize(this.renderer);
  }

  /** The arcade look lets go of its dearest things first: beams and shine, then glow, then half the crowd and shadows. */
  private stepArcade(a: ArcadeSet) {
    const r = this.renderer;
    if (this.quality === 1) {
      a.arena.noBeams();
      this.reflOn = false;
      r.setPixelRatio(Math.min(this.pr, 1.6));
      this.sun.shadow.mapSize.set(1024, 1024);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    } else if (this.quality === 2) {
      if (this.picture && this.beatAt) this.picture.light();
      else {
        // (A phone remembered as slow, before its first picture: it never has the buffer at all.)
        this.picture?.dispose();
        this.picture = null;
        if (this.vig) this.vig.visible = true;
        a.plain();
        this.fx.bright = 1;
      }
      r.setPixelRatio(Math.min(this.pr, 1.3));
    } else {
      a.arena.thin(0.55);
      this.noShadows();
      r.setPixelRatio(1);
    }
    r.setSize(this.w, this.h, false);
    this.sizeRefl();
    this.picture?.resize(r);
  }

  dispose() {
    // (First, while the men are still in the scene. Or this whole court stays in memory, held by what it shares with the next one: let-go.ts.)
    letGo(this.renderer, this.scene, this.blobGeo);
    this.ownFloor?.dispose();
    this.ownPics?.dispose();
    this.guestRig?.rig.dispose();
    this.guestRig = null;
    this.coming.forEach((c) => c?.rig.dispose());
    this.coming = [];
    for (const r of this.rigs) r.dispose();
    for (const d of this.disposables) (d.dispose(), emptied(d));
    this.picture?.dispose();
    this.flames?.dispose();
    this.blobGeo.dispose();
    keepCourtSurface(this.renderer, this.lite);
  }
}

// (A yes is remembered: every ask makes a drawing surface, and a phone counts it long after it is given back.)
let can = false;
export function canCourt(): boolean {
  if (can) return true;
  try {
    const cv = document.createElement("canvas");
    const gl = cv.getContext("webgl2") || cv.getContext("webgl");
    // Only asking: give it straight back, phones allow just a few.
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    cv.width = cv.height = 1;
    return (can = !!gl);
  } catch {
    return false;
  }
}
