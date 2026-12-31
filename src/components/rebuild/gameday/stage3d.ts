/**
 * Jump In — the 3D field. A three.js scene that shows one down: stadium, painted field,
 * animated players and the ball, seen from a camera behind your team.
 *
 * It only READS the sim (positions, poses, events). It never changes the play, so replays,
 * saves and online are untouched. Words and thin lines (names, routes, the aim arc) are drawn
 * by overlay3d.ts on a 2D canvas above this one, using `project()`.
 *
 * Units: yards. World x 0…FIELD_W across, y = yards past the line of scrimmage, z = height.
 * In three.js that is X = x − FIELD_W/2, Y = height, Z = −y (downfield is −Z).
 * Colors here are fixed paint (a canvas can't use the app's theme tokens); uniforms come from the Kit.
 */
import { beside, groupFor, isBig, leaves, pairFor, PHOTO, posed, shotOf, shotRound, type Spot as GroupSpot, whole } from "./group-td";
import { keepStage, stageKept } from "./stage-kept";
import { inPortions, startStep, startUp } from "@/lib/rebuild/start-load";
import { TakeShow } from "./take-show";
import { TakeReady } from "./take-ready";
import * as THREE from "three";
import { paintBack } from "../glass";
import { letGo as letSceneGo } from "./let-go";
import { Athlete, athletesReady, BI, Drive, lengthOf, loadAthletes } from "@/components/rebuild/athlete/athlete";

import { FIELD_W } from "@/lib/rebuild/play/design";
import { foresee, guess, type Fate } from "@/lib/rebuild/play/ahead";
import { CATCH_LEAD, comingCatch, type CatchLook } from "@/lib/rebuild/play/catch-look";
import { CUT_GOOD, freeWindow, type Ent, type PlaySim, type Ring } from "@/lib/rebuild/play/sim";

import { ABOUT, bodyShapes, capGeometry, clothBump, fontOf, hangers, hangParts, TALL, HEAD_Y, HIP, isShared, makeBones, padBody, padBuild, paintAthlete, paintHelmet, paintPlayer, SHIN, standing, THIGH, type Bones, type Paint, type Stand } from "./body3d";
import { arcadeFootball, flatOut, RELEASE } from "@/components/rebuild/athlete/football-set";
import { catch2, catchFor, HANDS_AT, SWAT_AT, swatFor, swung, cheer2, COVER_TOP, CUT_TOP, cut2, drop2, DUO, duo2, lost2, pick2, press2, release2, score2, strip2, swat2, turn2, waitsOpen } from "./football-moves2";
import { type Big, big3, HEAP } from "./big-moments";
import { blockers, kickOf, kickWait, runKind, runOf, stance3, type RunKind } from "./football-moves3";
import { afterKick, ballBefore, BLOCK_AT, blockedBall, comesFor, FOOT_AT, PICKED_AT, PICKER, REACH_AT, REACHES, kickerMove, type KickWay, othersMoves, type TeamKick } from "./kick-team";
import { CRADLE, dodgeOf, DRIVEN, dodgeWay, dropOf, fakeOf, holdOf, lookOf, PALM, passOf, pastHim, pocketOf, pumpOf, slideOf, snapOf, stepOf, whiffOf, type Pocket } from "./quarterback";
import { FLIP, parkAfter, parkCatch, parkFence, parkPass } from "./park-moves";
import { fenceHold, fenceShot, fenceSwing, swingPan } from "./fence-cam";
import { bumpOf, landOf, type Side } from "./bumps";
import { along, eyeAt, glide, pick, type Post, VIEW, type View } from "./pile-view";
import { type Body, CROWD, goHome, keepApart, type Line2 } from "./crowd";
import { GivesWay, lungeBeside } from "./gives-way";
import { type Held, ring, spread } from "./ring";
import { getUp, type GetUp, HARD, beatenBy, bringDown, DANCE, AFTER_HIM, CLOSE_UP, danceOf, DIVES, ELBOW_ROOM, EYES, gangDown, goesOn, GOT_HIM, HELPS, keepIn, LIES, lotBeaten, lotDown, LUNGES, MISSED, onHisWay, OUT_OF_THE_AIR, outOfTheWay, shortOf, SLIDES, toSide, UP_FROM } from "./run-after";
import { BOARD, KICK_TALK } from "@/lib/rebuild/play/kick-lines";
import { atLens, lastPlans, type LastWhistle, type Two } from "./last-whistle";
import { BOW, Tunnel } from "./pregame/way-out";
import { flatOf, flatWay, freeArm, moveLook, RunOne, RUNS_FLAT, struts, STRUTS } from "./run-one";
import type { RunMove } from "@/lib/rebuild/play/air-practice";
import { DUEL, GUARD } from "@/lib/rebuild/play/duel";
import { CLOSE, duelMoves, loads, missOf, OPENED, stanceOf, STILL } from "./duel-moves";
import { AirBall, AirMan } from "./air-men";
import { lotPasser, OnePasser, type OneRules, type Passer, PasserShow } from "./passer";
import { feelOf, type Look, LOOKS } from "./feel";
import { Arm, type ToBall } from "./in-the-air";
import { cueOf, runnerMove, staggerSpin, type BallKind } from "./runner";
import { has, likeOf, packsSoon, ready, want } from "@/components/rebuild/athlete/packs";
import { LaneLight } from "./lane-light";
import { caughtAt, downJoy, joyOf } from "./sideline-joy";
import { TakeWarm } from "./take-warm";
import { barsOf, eased, type Padded, partPads, roomFor } from "./pads";
import { armFor, armOff } from "./arm-off";
import { TakeMarks } from "./take-marks";
import { giveWay, type Leg, plans, roll, toneOf, waits } from "./after";
import { footballSkills, type Skills } from "./fit";
import { ballMove, beatenMove, beatMove, bigHit, bobbles, breakMove, CATCH_AT, choose, catchMove, cheer, dropMove, gesture, idle, isFootballMove, LAID_OUT, lockMove, missMove, ONE_HAND, releaseMove, runBlock, rushMove, scoreMove, staggerMove, stance, swatMove, tackleMove, throwMove, TUCK, WAIST_UP, type Man } from "./football-moves";
import { koGround, koMove, koPride, KNOCKOUTS, readKo, type KoEvent } from "./knockouts";
import type { FootballMove } from "../athlete/football-data";
import { street } from "@/components/rebuild/athlete/arcade";
import { heroReady, loadHero, makeHero } from "@/components/rebuild/athlete/hero";
import { finish } from "@/components/rebuild/athlete/finish";
import { type Sway, sway } from "@/components/rebuild/athlete/sway";
import type { HeroLook } from "@/components/rebuild/athlete/hero-look";
import { appearanceOf } from "@/lib/rebuild/nba/play/appearance";
import { lastOf } from "./calls";
import { gearDresser, gearHere } from "./gear3d";
import { type Kit, type Overlay, turned } from "./draw";
import { bevel, Finish, footballCloth, nightRoom, pbr, releaseMaps, rounded, turfMaterial } from "./look3d";
import { chipDone } from "./chip-done";
import { keepEdges, calmNow, Crawl, nearMan, Pace, savedTier, saveTier, TIERS } from "./pace";
import { buildStadium, type Stadium } from "./stadium3d";
import { CROWD_SAYS, stopped } from "@/lib/rebuild/crowd-says";
import type { Arena } from "./arcade-stadium";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { footballLook } from "@/lib/rebuild/play/looks";
import { parkField } from "@/lib/park/field";

/** The arcade field and stadium (docs/arcade-style.md). It only comes down for somebody who has that look switched on. */
let arcade: typeof import("./arcade-stadium") | null = null;
/** A Park field in the stadium's place (lib/park/field.ts): only loaded for a game that is played on one. */
let parkFields: typeof import("@/components/park/fields/own-arena") | null = null;
/** Seconds from a corner's hands leaving to their landing (receiver against corner). */
/** His street clothes as one text, to tell whether he has changed. */
/** Where the man with the ball is moved to by the others: nowhere. */
const NOWHERE: [number, number] = [0, 0];
const wearing = (id: string): string => JSON.stringify(street.of?.(id) ?? 0);
const LAND = GUARD.contact;
/** What a receiver's takeover throws up when its moment comes (takes/rec.ts): how high (yards), how many, how wide, what color. */
const TURF = 0x3f7a34;
const REC_BURST: Record<string, readonly [number, number, number, number]> = {
  "take:spin:won": [0.15, 26, 6, TURF], "take:go": [0.15, 34, 7, TURF], "take:sideline": [0.15, 22, 4, 0xf2f2ee], "take:backline": [0.15, 22, 4, 0xf2f2ee],
};
/** The frame a corner's shoulder is in the man (cbPop, cbPopOff). */
const POP = 4;
const fieldKey = () => {
  const f = parkField();
  return f ? `${f.id}:${f.lite}${f.day ? ":day" : ""}` : "";
};
/** Wait for this before making a stage: without it an arcade player's first field could be the plain one, with the old
 *  figures on it until the men had come down. (Nobody waits longer than nine seconds for them, as in basketball.) */
export const stageReady = async (): Promise<void> => {
  if (!arcadeOn()) {
    // (The old look has the same men in its own cut. Made before they had come down, all twenty-two were built up to three times, each time with every paint anew: the plain figures, the simple men,
    // the finished ones. The flat field is there meanwhile, as it is while this file comes down.)
    const old = Promise.all([loadAthletes("nfl"), loadHero(2, true), loadHero(1, true)]).catch(() => undefined);
    return void (await Promise.race([old, new Promise((ok) => setTimeout(ok, 9000))]));
  }
  const men = Promise.all([loadAthletes("nfl"), loadHero(2, true), loadHero(1, true), gearHere()]).catch(() => undefined);
  if (parkField()) parkFields ??= await import("@/components/park/fields/own-arena").catch(() => null);
  arcade ??= await import("./arcade-stadium").catch(() => null);
  await Promise.race([men, new Promise((ok) => setTimeout(ok, 9000))]);
  startStep(0.35);
};
void stageReady();

const HALF = FIELD_W / 2;
/** Falling, on the grass or getting up from it, by the move he is in; and so far ahead of a fall the others make room (seconds). */
const LYING = /^(ly|tk(?!Wh|Ready|Low|Square)|ls|ko(?!Flex|Stare)|sack|up(?!s)|clFlat|rbDrag)/, FALLS_ON = 0.22;
/** A defender with the ball in his hands took it away from somebody. */
const pickOf = (look: string, left: number, m: Man, n: number, last: string | undefined, from: number, sure: boolean) => {
  // (His already, or known to be: play/ahead.ts.)
  const id = left <= 0 || sure ? pick2(m, n, last, look === "jump") : null;
  // (Made with his right hand.)
  return id ? { id, flip: id === "ctPickOne" && Math.abs(from) > 0.25 ? from < 0 : null } : null;
};
/** Swats he leaves the ground for, or reaches all the way up in. */
const LEAPS = new Set(["swTwo", "swSpike", "swOne", "swRake"]);
/** So many yards across and up the field, as he sees it: ahead of him and to his right, in his heights. */
const fromHim = (r: Rig, dx: number, dy: number) => {
  const [s, c] = [Math.sin(r.turning), Math.cos(r.turning)];
  return { ahead: (dx * s + dy * c) / r.tall, right: (dx * c - dy * s) / r.tall };
};
/** Where the main floodlights stand from the play, and the two directions across their shadow picture. */
const SUN_AT = new THREE.Vector3(-26, 62, 30);
const SUN_AXES = (() => {
  const m = new THREE.Matrix4().lookAt(SUN_AT, new THREE.Vector3(), new THREE.Vector3(0, 1, 0));
  return [new THREE.Vector3().setFromMatrixColumn(m, 0), new THREE.Vector3().setFromMatrixColumn(m, 1)] as const;
})();
/** So far down go the hips of somebody who slides on his knees, for the knees to be in the grass (heights). */
const KNEELS = 0.06;
/** Players are drawn bigger than life so they read on a phone (the sim's distances are unchanged). */
const PS = 1.5;
/** The ball in somebody's hands: how much of its flying size, and how thick it is then. */
const HELD = 0.62;
/** The same as it comes into his hands. */
const INHAND = 0.92;
/** The last bit of a ball's way into his hands takes this long (seconds; tight feels). */
const HOMES = { goes: 16, while: 1.4 } as const;
/** Free football: out of the thrower's hand on to its flight (seconds). */
const LEAVES = 0.2;
/** ONE ON ONE: so much later than meant he throws at the latest (air-practice.ts). */
/** In the lunge the man is laid out so long after it begins (seconds, at its own pace); and sideways so fast is a step out of somebody's way (yards a second). */
const LAID_AT = 0.25, STEPS_OUT = 2.2;
const WAITS = 1.4, /** And he does it while the corner is no farther in front of his man than this (COVER.throws there). */ AHEAD1 = 4.2;
/** TWO ON TWO: the snap is this long in the air (two-on-two.ts TWO.snap, a picture less). */
const SNAPS = 0.25;
/** How long a throw is drawn in his hand after it has left him (seconds), for one that is in the air this long. */
const _n1 = new THREE.Vector3();
/** Seconds before it lands that a pass starts to be drawn for how it will end; and how far off a ball a man can be and have a hand on it (yards). */
const AHEAD = 0.62;
/** Seconds from when a man goes down for a ball on the ground until it is in his hands (its catch lands there: CATCH_AT). */
const FALL_ON = CATCH_AT / 30;
const ASK = [0.4, 0.25, 0.12, 0.04];
const REACH = 0.75;
const letGo = (dur: number) => (arcadeFootball() ? Math.min(0.27, dur * 0.36) : Math.min(0.12, dur * 0.3));
const BALL_R = 0.158 * PS * 0.98 * HELD;
const ZA = new THREE.Vector3(0, 0, 1);
const _dn = new THREE.Vector3(0, -1, 0);
const _to = new THREE.Vector3();
const _b1 = new THREE.Vector3();
const _b2 = new THREE.Vector3();
const _b3 = new THREE.Vector3();
const _b4 = new THREE.Vector3();
const _bq = new THREE.Quaternion();
const RING_COL: Record<Ring, number> = { 0: 0xf04a4a, 1: 0xf5c542, 2: 0x3ddc84 };
/** What shows of a man in a helmet. */
/** Which bodies have arrived: none, the first ones, the modelled ones. They're swapped in as they come. */
const bodiesNow = () => (athletesReady("nfl") ? (heroReady(2, true) && heroReady(1, true) ? 2 : 1) : 0);
export interface HeadLook {
  skin: string;
  hair?: { style: string; color: string };
  /** Everything else he picked, for the modelled player. */
  hero?: HeroLook;
  /** His arms' and legs' build (Career's looks-only sliders). */
  shape?: Record<string, number>;
}
/** Which hair comes out from under a helmet: how many strands, how long, how thick. */
const LOCKS: Record<string, readonly [number, number, number]> = { dreads: [15, 0.13, 0.015], longdreads: [17, 0.25, 0.015], updreads: [9, 0.07, 0.015], braids: [19, 0.2, 0.01], rowtails: [9, 0.12, 0.011], twists: [13, 0.07, 0.014], long: [23, 0.17, 0.016], wavy: [15, 0.06, 0.016] };
/** A real player's long sleeve under his jersey. */
const SLEEVE = "#1b1d22";
const SKIN = [0x8d5a3b, 0x6b4226, 0xc68e6a, 0x4f2f1c, 0xe0ac86];

const lum = (hex: string) => {
  const n = parseInt(hex.replace("#", ""), 16);
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
};
const shade = (hex: string, k: number) => {
  const n = parseInt(hex.replace("#", ""), 16);
  const f = (c: number) => Math.max(0, Math.min(255, Math.round(c * k)));
  return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
};
const hash = (a: number, b: number) => (Math.imul(a * 7919 + b * 104729 + 13, 2654435761) >>> 0) / 4294967296;
/** Evenly scattered numbers for painting (the quick `hash` above lines up in streaks when it's used for x and y). */
const scatter = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const strHash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};
/** 0 to 1 with a soft start and finish. */
const smooth = (x: number) => {
  const k = Math.max(0, Math.min(1, x));
  return k * k * (3 - 2 * k);
};
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const ease = (cur: number, want: number, k: number) => cur + (want - cur) * Math.min(1, k);
/** Shortest way round from one angle to another. */
const turn = (from: number, to: number) => ((((to - from) % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2)) - Math.PI;

/** Where the camera wants to be. PlayField decides this from the phase of the play; the stage eases to it. */
export interface CamWant {
  /** How far the camera slides across with the play (0 = stays in the middle, 1 = right behind it). 0.55 when not given. */
  pan?: number;
  /** The point on the ground the camera follows (world yards). */
  fx: number;
  fy: number;
  /** Yards behind that point, and yards up. */
  back: number;
  height: number;
  /** It looks at the ground this many yards past the point. */
  ahead: number;
  /** Camera sits past the play looking back at the offense (you're on defense). */
  flip: boolean;
  /** Pixels the picture is lifted, to keep the play clear of whatever is open at the bottom of the screen. */
  lift: number;
  /** How fast it gets there (per second). */
  speed: number;
  /** Swing the camera round the point by this much (radians): the hero shot after a score. */
  orbit?: number | undefined;
  /** All of it at this pace (per second) instead: a camera that moves by its own clock. */
  rate?: number | undefined;
  /** The point it looks at swings round with it, so that it always looks past him. A number: `orbit` alone gets there this fast (per second). */
  round?: boolean | number | undefined;
  /** Look at a point this high above the grass instead of at the grass (a low shot of a standing player). */
  lookUp?: number | undefined;
}

// ---------------------------------------------------------------- textures

function canvasOf(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  return [cv, cv.getContext("2d") as CanvasRenderingContext2D];
}

function texOf(cv: HTMLCanvasElement, aniso = 4): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  return t;
}

/** The painted playing surface: 120 yards of it, both end zones, numbers, hashes and the midfield logo. */
function paintField(kit: Kit): HTMLCanvasElement {
  const P = 24; // pixels per yard
  const [cv, c] = canvasOf(FIELD_W * P, 120 * P);
  const yOf = (abs: number) => (110 - abs) * P;
  // Mowed stripes, five yards each way: the same grass lying down in two directions, so the difference is small.
  for (let yd = -10; yd < 110; yd += 5) {
    c.fillStyle = Math.floor((yd + 10) / 5) % 2 === 0 ? "#4b7a3c" : "#3d6a33";
    c.fillRect(0, yOf(yd + 5), cv.width, 5 * P + 1);
  }
  // Wear: thinner and drier between the hashes where most plays start, and odd patches anywhere.
  const worn = c.createLinearGradient(cv.width * 0.26, 0, cv.width * 0.74, 0);
  worn.addColorStop(0, "rgba(150,140,80,0)");
  worn.addColorStop(0.5, "rgba(150,140,80,0.13)");
  worn.addColorStop(1, "rgba(150,140,80,0)");
  c.fillStyle = worn;
  c.fillRect(0, yOf(90), cv.width, 80 * P);
  const rnd = scatter(7);
  for (let i = 0; i < 420; i++) {
    const x = (i % 2 ? rnd() : 0.3 + rnd() * 0.4) * cv.width;
    const y = rnd() * cv.height;
    const r = P * (0.6 + rnd() * 2.6);
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rnd() > 0.5 ? "rgba(158,146,92,0.1)" : "rgba(12,34,10,0.1)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // End zones in team paint.
  for (const far of [true, false]) {
    const y0 = yOf(far ? 110 : 0);
    const col = far ? kit.ez : (kit.own?.c ?? kit.oc);
    c.fillStyle = col;
    c.fillRect(0, y0, cv.width, 10 * P);
    c.save();
    c.beginPath();
    c.rect(0, y0, cv.width, 10 * P);
    c.clip();
    c.strokeStyle = lum(col) > 0.6 ? "rgba(0,0,0,0.09)" : "rgba(255,255,255,0.09)";
    c.lineWidth = P * 0.9;
    for (let x = -10 * P; x < cv.width + 10 * P; x += P * 2.6) {
      c.beginPath();
      c.moveTo(x, y0 + 10 * P);
      c.lineTo(x + 10 * P, y0);
      c.stroke();
    }
    c.restore();
    const name = (far ? kit.ezName : (kit.own?.name ?? "")).toUpperCase();
    c.fillStyle = lum(col) > 0.6 ? "rgba(0,0,0,0.78)" : "rgba(255,255,255,0.94)";
    c.font = `800 ${Math.round(P * 7.6)}px ${fontOf()}`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    const tw = c.measureText(name).width;
    c.save();
    c.translate(cv.width / 2, y0 + 5 * P);
    if (tw > cv.width * 0.86) c.scale((cv.width * 0.86) / tw, 1);
    c.fillText(name, 0, P * 0.2);
    c.restore();
  }
  // Midfield logo.
  if (kit.mid) {
    c.fillStyle = kit.mid.c;
    c.globalAlpha = 0.84;
    c.beginPath();
    c.arc(cv.width / 2, yOf(50), P * 5, 0, Math.PI * 2);
    c.fill();
    c.globalAlpha = 1;
    c.strokeStyle = "rgba(255,255,255,0.75)";
    c.lineWidth = 4;
    c.stroke();
    c.fillStyle = lum(kit.mid.c) > 0.6 ? "rgba(0,0,0,0.72)" : "rgba(255,255,255,0.92)";
    c.font = `800 ${Math.round(P * 5)}px ${fontOf()}`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(kit.mid.ab, cv.width / 2, yOf(50) + 2);
  }
  // Yard lines, hashes, numbers.
  c.textAlign = "center";
  c.textBaseline = "middle";
  for (let yd = 0; yd <= 100; yd++) {
    const y = yOf(yd);
    if (yd % 5 === 0) {
      c.fillStyle = yd === 0 || yd === 100 ? "#ffffff" : "rgba(255,255,255,0.86)";
      const t = yd === 0 || yd === 100 ? 8 : 3.5;
      c.fillRect(0, y - t / 2, cv.width, t);
      if (yd % 10 === 0 && yd > 0 && yd < 100) {
        // Numbers the way a real field has them: read from the sideline, one digit either side of the line, with an
        // arrow toward the nearer goal.
        const text = String(yd <= 50 ? yd : 100 - yd);
        c.fillStyle = "rgba(255,255,255,0.88)";
        c.font = `700 ${Math.round(P * 3.3)}px ${fontOf()}`;
        for (const left of [true, false]) {
          c.save();
          c.translate((left ? 7.2 : FIELD_W - 7.2) * P, y);
          c.rotate(left ? Math.PI / 2 : -Math.PI / 2);
          c.fillText(text[0] as string, -P * 1.15, P * 0.15);
          c.fillText(text[1] as string, P * 1.15, P * 0.15);
          if (yd !== 50) {
            const s = (yd > 50 ? -1 : 1) * (left ? 1 : -1);
            c.beginPath();
            c.moveTo(s * P * 3.05, -P * 0.1);
            c.lineTo(s * P * 2.25, -P * 0.5);
            c.lineTo(s * P * 2.25, P * 0.3);
            c.fill();
          }
          c.restore();
        }
      }
    } else {
      c.fillStyle = "rgba(255,255,255,0.86)";
      for (const hx of [0.8, FIELD_W * 0.38, FIELD_W * 0.62, FIELD_W - 0.8]) c.fillRect(hx * P - 8, y - 1.5, 16, 3);
    }
  }
  // Sidelines and end lines.
  c.strokeStyle = "#ffffff";
  c.lineWidth = P * 0.7;
  c.strokeRect(0, 0, cv.width, cv.height);
  return cv;
}

function shadowTex(): THREE.CanvasTexture {
  const [cv, c] = canvasOf(64, 64);
  const g = c.createRadialGradient(32, 32, 4, 32, 32, 32);
  g.addColorStop(0, "rgba(0,0,0,0.34)");
  g.addColorStop(0.6, "rgba(0,0,0,0.16)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 64);
  return texOf(cv, 1);
}

// ---------------------------------------------------------------- players

/** Shapes used over and over on the grass (made once). */
const G = (() => {
  let g: ReturnType<typeof make> | null = null;
  const make = () => ({
    shadow: new THREE.PlaneGeometry(1, 1),
    ring: new THREE.RingGeometry(0.88, 1, 48),
    disc: new THREE.CircleGeometry(1, 32),
  });
  return () => (g ??= make());
})();

/** What a team wears: the paint for each player's canvas, and the helmet (one for the whole team). */
interface TeamMats {
  paint: Omit<Paint, "skin">;
  helmet: THREE.MeshPhysicalMaterial;
  cage: THREE.Material;
}

export function teamMats(o: { jersey: string; trim: string; pants: string; helmet: string; stripe: string; mark: string }): TeamMats {
  const light = lum(o.jersey) > 0.6;
  const map = paintHelmet(o.helmet, o.stripe, o.mark, lum(o.helmet) > 0.55 ? "#14181f" : "#ffffff", lum(o.helmet) > 0.55 ? "rgba(255,255,255,0.5)" : lum(o.stripe) > 0.6 ? shade(o.helmet, 0.45) : o.stripe);
  return {
    paint: {
      jersey: o.jersey,
      trim: o.trim,
      ink: light ? o.trim : "#ffffff",
      outline: light ? "rgba(255,255,255,0)" : lum(o.trim) > 0.85 ? "rgba(0,0,0,0.45)" : o.trim,
      pants: o.pants,
      stripe: o.stripe,
      sock: light ? o.trim : o.jersey,
      glove: lum(o.trim) > 0.8 ? "#1b1e24" : "#eceef1",
      shoe: light ? "#f1f2f4" : "#15171c",
    },
    // A hard, clear-coated shell: this is the one shiny thing on the field, and it catches the floodlights.
    helmet: new THREE.MeshPhysicalMaterial({ map, roughness: 0.34, metalness: 0.08, clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: 1.1 }),
    cage: new THREE.MeshStandardMaterial({ color: lum(o.stripe) > 0.75 ? 0xd5d9df : o.stripe, roughness: 0.38, metalness: 0.35, envMapIntensity: 0.7 }),
  };
}

const ABOUT_BACK = ABOUT.clone().invert();
const _d1 = new THREE.Quaternion();
const _d2 = new THREE.Quaternion();
const _d3 = new THREE.Quaternion();
const _eu = new THREE.Euler();
const XA = new THREE.Vector3(1, 0, 0);

/** One player: a skinned body on thirteen joints, posed every frame from what the sim says he's doing. */
/** A move shown early is known again by this: any throw is the throw. */
const early = (ev: string) => (ev.startsWith("throw:") ? "throw" : ev);

export class Rig {
  root = new THREE.Group();
  private body = new THREE.Group();
  private bones: Bones = makeBones();
  private pelvis = this.bones.by.pelvis;
  private spine = this.bones.by.spine;
  private head = this.bones.by.head;
  private arm = [this.bones.by.armL, this.bones.by.armR] as const;
  private elbow = [this.bones.by.elbowL, this.bones.by.elbowR] as const;
  private leg = [this.bones.by.legL, this.bones.by.legR] as const;
  private knee = [this.bones.by.kneeL, this.bones.by.kneeR] as const;
  private foot = [this.bones.by.footL, this.bones.by.footR] as const;
  shadow: THREE.Mesh;
  /** Where the ball sits when he has it (world space, updated each frame). */
  hand = new THREE.Vector3();
  private face = 0;
  private stride: number;
  private fall = 0;
  private fallDir = 1;
  /** A one-off move: throw, juke, truck, dive, tackle, swat, stumble. */
  act: { kind: string; t: number; dur: number; dir: number; v?: string } | null = null;
  /** Going for a ball: which kind of catch, and the time since it arrived (below zero = still on its way). */
  grab: { kind: CatchLook; t: number } | null = null;
  /** 0 = the ball is out in both hands, 1 = it's tucked away. */
  gather = 1;
  /** The middle of his two hands (world space, updated each frame). */
  hands = new THREE.Vector3();
  private other = new THREE.Vector3();
  private px = 0;
  private py = 0;
  private seen = false;
  readonly big: boolean;
  private size: number;
  private map: THREE.Texture;
  private mat: THREE.MeshStandardMaterial;
  private skeleton: THREE.Skeleton | null = null;
  /** The body he is drawn with; the thirteen joints above only say what he should be doing. */
  private ath: Athlete | null = null;
  /** Which feet are down in the picture (athlete.ts); −1 = this body doesn't say. */
  get feet() {
    return this.ath?.feet ?? -1;
  }
  private drive = new Drive();
  private vx = 0;
  private vy = 0;
  private seed: number;
  /** Where the head and each limb are for whoever hangs things on them, in the old model's directions. */
  private hold: Record<string, THREE.Object3D> = {};

  /** Career gear's own clean-up, if a dresser put anything on him (gear3d.ts). */
  private undress: (() => void) | null = null;
  constructor(e: Ent, m: TeamMats, shadow: THREE.Material, visor: THREE.Material, dark: THREE.Material, bump: THREE.Texture, gear?: Record<string, string>, look?: HeadLook, near = false) {
    const g = bodyShapes();
    this.big = e.role.startsWith("OL") || e.role.startsWith("DL");
    this.stride = (strHash(e.id) % 628) / 100;
    // A created player is himself, a real one looks like himself (looks.ts); on the plain model everybody keeps a tone of his own.
    const his = !look && arcadeOn() ? footballLook(e.p, e.role) : null;
    const skin = look || his ? parseInt((look ?? his!).skin.slice(1), 16) : (SKIN[strHash(e.p.n) % SKIN.length] as number);
    this.seed = strHash(e.id);
    const paint = { ...m.paint, skin: `#${skin.toString(16).padStart(6, "0")}` };
    // His own build: weight picks the body, height scales it.
    const wt = e.p.wt || (this.big ? 305 : 210);
    this.size = PS * clamp((e.p.ht || 73) / 73, 0.94, 1.07);
    const real = athletesReady("nfl");
    // (The arcade man is painted by his own shader: a picture of the old uniform is work for nothing.)
    const plain = real && arcadeFootball() && heroReady(look ? 1 : 2, true);
    this.map = plain ? new THREE.Texture() : real ? paintAthlete(paint, e.p.j ?? "", lastOf(e.p.n), this.seed) : paintPlayer(paint, e.p.j ?? "", lastOf(e.p.n));
    this.mat = new THREE.MeshStandardMaterial({ map: this.map, vertexColors: true, bumpMap: real ? null : bump, bumpScale: 1.6, roughness: 0.74, metalness: 0, envMapIntensity: 0.55, side: real ? THREE.DoubleSide : THREE.FrontSide });
    this.root.add(this.body);
    this.body.add(this.pelvis);
    let headOn: THREE.Object3D = this.head;
    if (real) {
      const build = padBuild(Math.round(((wt - 190) / 130) * 8) / 8);
      const H = TALL * this.size;
      const ath = (this.ath = new Athlete(H, build));
      if (arcadeFootball()) ath.pad(build);
      if (!arcadeFootball()) ath.bow = this.big ? -0.03 : e.role === "RB" ? 0.08 : /^(WR|SLOT|CB)/.test(e.role) ? 0.02 : 0.04;
      // (Measured in the scene's own lengths, so it sits outside the scale the old figure is drawn at.)
      ath.root.scale.setScalar(1 / this.size);
      ath.root.rotation.y = Math.PI;
      this.root.add(ath.root);
      // (`near`: one of the few the camera sits behind, drawn a size finer: arms, hands and helmet. pace.ts nearMan.)
      const level = look || (near && heroReady(1, true)) ? 1 : 2;
      if (heroReady(level, true)) {
        // The modelled man, helmet and all, in one mesh.
        const c = m.paint;
        const ap = appearanceOf({ id: e.id, ht: e.p.ht || 73, wt, look: { skin: paint.skin, ...(look?.hair ? { hair: look.hair as never } : {}), ...(look?.hero ? { hero: look.hero } : his ? { hero: his.hero } : {}) } });
        const last = lastOf(e.p.n).toUpperCase();
        const tint = his ? his.visor : !look && this.seed % 3 === 0;
        const bare = his?.bare || c.glove === paint.skin;
        const worn = street.of?.(e.id) ?? {};
        this.man = makeHero(ath, { ap, build, gear: worn, level, near, seed: this.seed, kit: { body: c.jersey, edge: c.trim, ink: c.ink, word: "", num: e.p.j ?? "", name: last, shoe: worn["shoeC"] ?? c.shoe, accent: worn["trimC"] ?? c.trim, sole: worn["soleC"] ?? "#e4e6ea", sock: c.sock, side: strHash(c.jersey + c.trim) % 5 }, football: { pants: c.pants, stripe: c.stripe, sock: c.sock, glove: bare ? paint.skin : c.glove, bare, ...(his && his.sleeves !== "none" ? { sleeves: { ...(his.sleeves !== "right" ? { l: SLEEVE } : {}), ...(his.sleeves !== "left" ? { r: SLEEVE } : {}) } } : {}), helmet: m.helmet.map!.image as HTMLCanvasElement, cage: `#${(m.cage as THREE.MeshStandardMaterial).color.getHexString()}`, visor: tint ? "#0b0d12" : null, ink: c.ink, outline: c.outline } });
        this.modelled = true;
        footballCloth(ath.root);
        // (Cloth, shell, skin and shoes: athlete/finish.ts.)
        if (arcadeFootball()) finish(ath.root);
        if (arcadeFootball()) knownSize(ath.root, H);
      } else {
        const mesh = new THREE.SkinnedMesh(padBody(build), this.mat);
        // The shared body is one man high; its skeleton is his.
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;
        ath.bindHeights(mesh);
      }
      Object.assign(this.hold, hangers(ath, this.size));
      headOn = this.hold["head"]!;
    } else {
      const mesh = new THREE.SkinnedMesh(wt > 268 ? g.big : wt > 222 ? g.mid : g.skill, this.mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      this.root.add(mesh);
      this.root.updateMatrixWorld(true);
      this.skeleton = new THREE.Skeleton(this.bones.list);
      mesh.bind(this.skeleton);
    }
    const onHead = (geo: THREE.BufferGeometry, mat: THREE.Material, cast = false) => {
      const k = new THREE.Mesh(geo, mat);
      k.castShadow = cast;
      k.frustumCulled = false;
      headOn.add(k);
      return k;
    };
    if (!real) onHead(g.face, this.mat);
    if (!this.modelled) {
      onHead(g.shell, m.helmet, true);
      onHead(g.shellLow, dark).scale.setScalar(0.985);
      onHead(g.cage, m.cage);
      if (look?.hair && LOCKS[look.hair.style]) this.locks(headOn, look.hair.color, LOCKS[look.hair.style]!);
    }
    // Some players wear a tinted visor.
    if (!this.modelled && !look && strHash(`${e.id}v`) % 3 === 0) onHead(g.visor, visor);
    this.root.scale.setScalar(this.size);
    this.shadow = new THREE.Mesh(G().shadow, shadow);
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.renderOrder = 1;
    // Career: whatever else he wears is drawn by the gear's owner, onto his joints.
    const dress = gear ? gearDresser() : null;
    if (dress && gear) {
      const end = (bone: THREE.Object3D, y: number) => {
        const o = new THREE.Object3D();
        o.position.set(0, y, 0);
        bone.add(o);
        return o;
      };
      const b = this.bones.by;
      this.undress =
        dress(
          this.ath ? hangParts(this.root, this.hold) : { root: this.root, pelvis: b.pelvis, torso: b.spine, head: b.head, upperArm: [b.armL, b.armR], forearm: [b.elbowL, b.elbowR], hand: [end(b.elbowL, -0.33), end(b.elbowR, -0.33)], thigh: [b.legL, b.legR], shin: [b.kneeL, b.kneeR], foot: [b.footL, b.footR] },
          { pick: gear, colors: { jersey: m.paint.jersey, trim: m.paint.trim, pants: m.paint.pants, sock: m.paint.sock, shoe: m.paint.shoe, glove: m.paint.glove, skin: `#${skin.toString(16).padStart(6, "0")}` }, big: this.big },
        ) ?? null;
    }
  }

  /** Hair long enough to come out from under the helmet. */
  private locks(on: THREE.Object3D, color: string, [n, len, r]: readonly [number, number, number]) {
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.9 });
    const geo = new THREE.CapsuleGeometry(r, len, 3, 6);
    geo.translate(0, -len / 2, 0);
    const m = new THREE.InstancedMesh(geo, mat, n);
    const at = new THREE.Object3D();
    for (let i = 0; i < n; i++) {
      // Round the back of the neck, ear to ear, each hanging a little its own way.
      const a = ((i + 0.5) / n - 0.5) * 2.5;
      const w = Math.sin(i * 12.9898) * 0.5;
      at.position.set(Math.sin(a) * 0.135, -0.07 + w * 0.012, 0.012 + Math.cos(a) * 0.142);
      at.rotation.set(-0.42 * Math.cos(a) + w * 0.1, 0, Math.sin(a) * 0.36 + w * 0.12);
      at.scale.set(1, 0.85 + (w + 0.5) * 0.3, 1);
      at.updateMatrix();
      m.setMatrixAt(i, at.matrix);
    }
    m.castShadow = true;
    m.frustumCulled = false;
    on.add(m);
    this.hairOwn = [geo, mat];
  }
  private hairOwn: { dispose(): void }[] = [];
  private man: { dispose(): void } | null = null;
  private modelled = false;
  /** One mesh with everything on it: nothing of his belongs to a uniform that may be thrown away. */
  get whole() {
    return this.modelled;
  }

  private nx = 0;
  private ny = 0;
  /** Draw him this far off his spot (see Stage.frame). */
  private aside: [number, number] = [0, 0];
  get off(): number {
    return this.nx;
  }
  /** His step aside in the crowd (crowd.ts), on top of that: it comes ready to be drawn. */
  step1: [number, number] = [0, 0];
  nudge(x: number, y: number, dt: number, step: [number, number] = [0, 0]) {
    const [w0, w1] = [this.nx, this.ny], [wx, wy] = [w0 - this.step1[0], w1 - this.step1[1]];
    this.step1 = step;
    // (Near enough is near enough: nobody shuffles about for an inch.)
    if (arcadeFootball() && Math.hypot(x - wx, y - wy) < 0.22) [x, y] = [wx, wy];
    // (Arcade: he steps aside, he doesn't glide: slower, and his legs are told.)
    this.nx = ease(wx, x, dt * (arcadeFootball() ? 5 : 10)) + step[0];
    this.ny = ease(wy, y, dt * (arcadeFootball() ? 5 : 10)) + step[1];
    if (arcadeFootball() && dt > 0) this.aside = [(this.nx - w0) / dt, (this.ny - w1) / dt];
  }

  /** A step to where the ball is coming, on top of where the game has him (yards): it comes and goes with the ball. */
  /** Arcade: he has his eyes on a ball that is about to be his, and turns to it, whichever way he runs. */
  watch: number | null = null;
  /** ONE ON ONE: he is the one who throws, up the field (1) or down it (-1); 0: he isn't. */
  throwsTo: 0 | 1 | -1 = 0;
  /** In coverage (Stage.backs): since when he runs with his back to the passer (below zero = he doesn't), and so on. */
  back2: { ran: number; slow: number; past: number; bail: boolean; since: number; way: number; side: number } | null = null;
  /** When he last turned to run (chest and arms). */
  whipped = -9;
  /** The game has put him where the ball came down, all at once: how far that is from where he is drawn, so it can be made up in his next steps. */
  settle(e: Ent): [number, number] {
    const d: [number, number] = [this.px + this.lx - e.x, this.py + this.ly - e.y];
    [this.px, this.py] = [e.x, e.y];
    return d;
  }
  private lx = 0;
  private ly = 0;
  lean2(to: readonly [number, number] | undefined) {
    [this.lx, this.ly] = to ?? [0, 0];
  }

  /** What hangs on him comes along a moment later (athlete/sway.ts). Null: it is part of him, as ever. */
  private sway: Sway | null = null;
  /** Asked for before he is drawn the first time: it is part of his paint. */
  hangs() {
    if (arcadeFootball() && this.modelled && this.ath) this.sway ??= sway(this.ath.root);
  }
  /** Last thing before a picture, wherever he has been put since his pose was made. `cut`: it has nothing to do with the one before. */
  sways(dt: number, cut: boolean) {
    this.sway?.step(dt, cut || this.newDown);
    this.newDown = false;
  }
  private newDown = true;
  /** The same man on a new down: stand him up and put him where he belongs. */
  reset() {
    this.newDown = true;
    this.lx = this.ly = 0;
    this.seen = false;
    this.act = null;
    this.grab = null;
    this.fall = 0;
    this.freshBody = true;
    this.own = this.taking = this.held = this.lock = this.mood = this.wild = null;
    this.lost = this.risen = this.set = false;
    this.back = null;
    this.lap = this.lapAt = 0;
    this.said = this.amble = this.halt = this.letGo = this.bragged = false;
    this.give = [0, 0];
    this.beat = -1;
    this.ath?.base(null);
    this.coast = null;
    this.route = -1;
    this.nth = 0;
    this.before = this.cue = null;
    this.hadBall = false;
    this.ath?.stop();
  }

  /** `v` = which version of the move (Career's animation sets; "" = the plain one everybody has). */
  start(kind: string, dur: number, dir = 1, v = "") {
    this.act = { kind, t: 0, dur, dir, v };
  }
  /** The made move he is in (scripts/athlete/football), if any, and the ground it is drawn on when it has its own: a spot
   *  and a heading both men in a tackle share. */
  private own: { id: string; ground: { x: number; z: number; face: number } | null; flip: boolean; /** The ground slides back under him: this far in all (scene), at this speed of the move, begun so long ago. */ tow?: { x: number; z: number; speed: number; t: number } } | null = null;
  /** The last one of each kind he showed, and how many moves he has made this down. */
  readonly last: Record<string, string> = {};
  nth = 0;
  /** The last move he made with the ball, and when in the down. */
  before: { kind: BallKind; at: number } | null = null;
  /** What he was showing the man in front of him. */
  cue: "cut" | "power" | null = null;
  /** The arm the ball is in when it is tucked: 1 his right, 0 his left. */
  ballArm: 0 | 1 = 1;
  private hadBall = false;
  private wasOwn = false;
  /** After the whistle he runs on a few steps and pulls up. */
  private coast: { x: number; y: number; vx: number; vy: number; face?: number } | null = null;
  /** After the whistle (after.ts): which stretch of his way he is on, since when, whether his arms have had their say on it, and that he walks on under it. */
  lap = 0;
  lapAt = 0;
  said = false;
  amble = false;
  /** Something is coming that he does standing: he pulls up for it. */
  halt = false;
  /** It was blown dead with him in a block, a moment ago: he lets go, turns, and only then walks off. */
  letGo = false;
  /** Out of somebody's way (yards a second). */
  give: readonly [number, number] = [0, 0];
  /** How fast he is going after the whistle. */
  get drift(): readonly [number, number] {
    return this.coast ? [this.coast.vx, this.coast.vy] : [0, 0];
  }
  /** His hips as he is drawn (scene), or nothing for the plain body. */
  hips(out: THREE.Vector3): THREE.Vector3 | undefined {
    return this.ath?.bones[0]?.getWorldPosition(out);
  }
  get real() {
    return !!this.ath;
  }
  get doing(): string {
    return this.own?.id ?? "";
  }
  /** How far through his made move he is (1 = none). */
  /** Puts the move he is in at this frame of it (30 a second); true: that is its end. */
  frame(f: number): boolean {
    if (!this.own || !this.ath) return true;
    const n = lengthOf(this.own.id as FootballMove) * 30;
    this.ath.seek(clamp(f / n, 0, 1));
    return f >= n;
  }
  get through() {
    return this.own && this.ath ? this.ath.through : 1;
  }
  get tall() {
    return this.ath?.H ?? 1;
  }
  /** His right wrist, as he is drawn. */
  right(out: THREE.Vector3): boolean {
    const b = this.ath?.bones[BI.handn];
    if (b) out.setFromMatrixPosition(b.matrixWorld);
    return !!b;
  }
  /** A move has him on ground of its own. */
  get placed(): boolean {
    return !!this.own?.ground;
  }
  get heading() {
    return this.face;
  }
  /** Where he is before anybody makes room for him, and whether a move has him on ground of its own. */
  get base(): [number, number] {
    return [this.px, this.py];
  }
  get grounded() {
    return !!this.own?.ground;
  }
  /** Where he is drawn (sim yards). */
  /** His move has a place on the grass of its own: nothing beside it moves him. */
  get rooted(): boolean {
    return !!this.own?.ground;
  }
  /** Moved a little on the grass, in a move that has its own place there. */
  slip(dx: number, dy: number) {
    const g = this.own?.ground;
    if (!g) return;
    (g.x += dx), (g.z -= dy);
    if (this.stays) this.stays = { x: this.stays.x + dx, y: this.stays.y + dy };
  }
  /** From his head to between his feet, as he is drawn (the game's yards). */
  length(): Line2 | null {
    if (!this.ath) return null;
    const at = (i: number) => (this.ath!.bones[i]!.getWorldPosition(_b1), { x: _b1.x + HALF, y: -_b1.z }), h = at(BI.head), a = at(BI.footp), b = at(BI.footn);
    return { a: h, b: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
  }
  get spot(): [number, number] {
    return [this.px + this.nx, this.py + this.ny];
  }
  /** Going for a pass: the way he will be facing when it gets to him. */
  facing: number | null = null;
  /** The way he is turning to (he may not be there yet). */
  private bound = 0;
  get turning(): number {
    return this.facing ?? this.bound;
  }
  /** The hand he is going to get on a pass: which, and how long into the move it meets the ball (seconds). */
  swing: { id: string; flip: boolean; at: number; air: object } | null = null;
  /** Starts a made move. False if he can't show it (the plain old bodies). */
  show(id: string, o: { /** Athlete.keeps */ keeps?: boolean; tow?: { x: number; z: number; speed: number }; flip?: boolean; ground?: { x: number; y: number; face: number } | null; hold?: boolean; speed?: number; far?: number; in?: number; out?: number; top?: boolean; from?: number; /** So long it takes in all (seconds). */ secs?: number } = {}): boolean {
    if (!this.ath || !isFootballMove(id)) return false;
    // (Its pack may still be on its way: then what it is like. Settled once, here.)
    if (arcadeFootball()) id = ready(id, "nfl");
    this.act = null;
    this.amble = false;
    this.own = { id, ground: o.ground ? { x: o.ground.x - HALF, z: -o.ground.y, face: o.ground.face } : null, flip: !!o.flip, ...(o.tow ? { tow: { ...o.tow, t: 0 } } : {}) };
    this.ath.keeps = !!o.keeps;
    this.ath.play(id as FootballMove, o.secs ?? (lengthOf(id as FootballMove) * (1 - (o.from ?? 0))) / (o.speed ?? 1), { mirror: !!o.flip, in: o.in ?? 0.07, out: o.out ?? 0.2, hold: !!o.hold, far: o.far ?? 1, top: !!o.top, ...(o.from ? { from: o.from } : {}) });
    this.taking = null;
    this.nth++;
    return true;
  }
  /** A catch he is making: which, for what kind of ball, and whether it pops up on him. */
  taking: { id: string; look: string; bob: boolean; out: boolean } | null = null;
  /** Goes for a ball. It is held to the ball's own clock (`grab.t`) until it lands in his hands. */
  take(id: string, look: string, flip: boolean, bob: boolean) {
    const laid = LAID_OUT.has(id);
    if (!this.show(id, { flip, hold: true, in: likeOf(id, "nfl") === id ? 0.12 : 0.17, out: 0.24, top: WAIST_UP.has(id), ...(laid ? { ground: { x: this.spot[0], y: this.spot[1], face: this.face } } : {}) })) return;
    this.taking = { id, look, bob, out: false };
    this.ballArm = flip ? 0 : 1;
  }
  /** Which arm it would go into if nothing else decides. */
  carryArm(e: Ent) {
    return this.armFor(e);
  }
  /** Where the ball will be in his hands when it gets there: he will have gone (dx, dy) yards further, and goes for it with `id` ("" = not known yet:
   *  up for it, or in front of him). */
  willBe(id: string, high: boolean, dx: number, dy: number, out: THREE.Vector3, /** How he will be running (yards a second, on the field). */ run?: readonly [number, number]): THREE.Vector3 {
    const [f0, s, h0] = HANDS_AT[id] ?? SWAT_AT[id] ?? (id === "swat" ? [0.3, 0, 1.12] : high ? [0.06, 0, 1.2] : [0.24, 0, 0.72]);
    const H = this.tall, a = this.own?.ground ? this.root.rotation.y : -(this.facing ?? this.bound);
    let [f, h] = [f0, h0];
    let side = (this.swing?.id === id ? this.swing.flip : this.own?.flip) ? -s : s;
    if (this.own?.ground) dx = dy = 0;
    // (His hips and trunk lean with his run, and the hands go along: football-moves2.ts.)
    if (run && !this.own?.ground && WAIST_UP.has(id) && HANDS_AT[id]) {
      const by = swung([f, side, h], Math.atan2(run[0], run[1]) + a, Math.hypot(run[0], run[1]) / H);
      [f, side, h] = [f + by.ahead, side + by.right, h + by.up];
    }
    return out.set(this.root.position.x + dx + (-Math.sin(a) * f + Math.cos(a) * side) * H, h * H, this.root.position.z - dy + (-Math.cos(a) * f - Math.sin(a) * side) * H);
  }
  /** The nearer of his two hands to a place. */
  near(at: THREE.Vector3, out: THREE.Vector3): THREE.Vector3 {
    if (!this.ath) return out.copy(this.hands);
    const other = this.ath.palm(0, _n1);
    this.ath.palm(1, out);
    return other.distanceToSquared(at) < out.distanceToSquared(at) ? out.copy(other) : out;
  }
  /** Out of whatever he is doing, on his way again. */
  quit(out = 0.2) {
    this.ath?.quit(out);
  }
  /** His legs are his own from here on, his arms go on with what he does. */
  waist() {
    this.ath?.waist();
  }
  /** Where in a held move he is (0 to 1). */
  seek(u: number) {
    this.ath?.seek(u);
  }
  /** On the ground with it: he stays there. */
  stayDown() {
    this.ath?.stay();
  }
  /** The way he is holding himself (a stance, locked up with a man, waiting), set by the stage every frame. */
  held: { id: string; flip: boolean } | null = null;
  was: { id: string; flip: boolean } | null = null;
  /** Whoever is playing him is lining up a throw: he winds up for it (arcade). */
  aiming = false;
  /** Since when, and how he stands in the pocket this down (arcade): how hot it is, his hold, his drop. */
  aimedAt = 0;
  stepped = -9;
  looked = -9;
  /** Which way he last slipped a man (1 = right on the field). */
  slid = 1;
  pocket: { at: Pocket; hold: string; ways: Readonly<Record<string, string>> } | null = null;
  /** Whom his eyes were on, and where from him that was (radians from straight ahead). */
  eyed: { id: string; way: number } | null = null;
  /** The man he is locked up with, and how he fights him. */
  lock: { foe: string; id: string } | null = null;
  /** How far he is drawn from where he would be, so that no blocker stands in his man (pads.ts; scene). */
  readonly part: [number, number] = [0, 0];
  readonly pace: [number, number] = [0, 0];
  readonly lately: [number, number] = [0, 0];
  private readonly barsNow = roomFor();
  /** His body as bars, just as it stands now; nothing for the plain body. */
  bars(): Float64Array | null {
    if (!this.ath) return null;
    this.root.updateMatrixWorld(true);
    return barsOf(this.ath.bones, BI, this.barsNow);
  }
  /** How long he has been in the move he is in (seconds; linePads counts it), and which that is. */
  since = 0;
  sinceOf = "";
  private readonly arms2 = [armFor(), armFor()] as const;
  /** His arms led round another man (`bars`), or let back (null). */
  armsOff(bars: Float64Array | null, dt: number, /** They are his own legs (the ball goes with his hand). */ own = false): void {
    if (!this.ath || (!bars && !this.arms2[0].turn.lengthSq() && !this.arms2[1].turn.lengthSq())) return;
    this.root.updateMatrixWorld(true);
    const b = this.ath.bones, at = b[0]!.matrixWorld.elements;
    // (From his hips to the other's: a move that travels leaves the place it began at far behind.)
    if (bars && !own && Math.hypot(at[12]! - bars[0]!, at[14]! - bars[2]!) > 1.5) bars = null;
    armOff([b[BI.armp]!, b[BI.armp + 1]!, b[BI.handp]!], bars, this.arms2[0], dt, own);
    armOff([b[BI.armn]!, b[BI.armn + 1]!, b[BI.handn]!], bars, this.arms2[1], dt, own);
  }
  /** A catch at the sideline: how far he is drawn in from where he is, so that the foot he drags is on the grass side of the line (yards). */
  private inb = 0;
  inBounds(his: boolean, half: number, dt: number): void {
    const x = this.root.position.x, side = x < 0 ? -1 : 1;
    let over = 0;
    if (his && this.ath && this.grab && half - Math.abs(x) < 2) {
      this.root.updateMatrixWorld(true);
      // (A foot held up may hang over the line; one near the grass may not.)
      for (const i of [BI.footp, BI.footn]) {
        const m = this.ath.bones[i]!.matrixWorld.elements;
        if (m[13]! < 0.5) over = Math.max(over, side * m[12]! - (half - 0.2));
      }
    }
    this.inb += clamp(over - this.inb, -0.8 * dt, 4 * dt);
    if (this.inb > 0.001) this.root.position.x -= side * this.inb;
  }
  /** A number the two of them share. */
  pair = 0;
  /** Stepping clear of the pile, before he walks back. */
  apart = false;
  /** The last man he was locked up with (the punch is thrown once). */
  locked = "";
  /** He has been shown losing his balance for this one already. */
  lost = false;
  /** A blocker had him on the last frame. */
  blocked = false;
  /** Which arm it goes in is settled already (a handoff). */
  set = false;
  /** The last time he had something to say at the line. */
  beat = -1;
  /** Up again after the play. */
  risen = false;
  /** Free football: where he was touched in the jump he is in. */
  touchedOn: Side | null = null;
  /** When he last had a hand on the man he covers. */
  touched = -9;
  /** What he last showed he was about to do (arcade). */
  told: string | null = null;
  /** Where he is walking back to after the play (sim yards), and what he looks at when he gets there. */
  back: { x: number; y: number; lx: number; ly: number; pace?: number } | null = null;
  /** Something to celebrate (or not) once he is on his feet. */
  mood: "td" | "score" | "stop" | "first" | "miss" | null = null;
  moodAt = 0;
  /** On his way to the fence at the Lot, and what he does there (stage3d.ts `wild`). */
  wild: { x: number; y: number; face: number; till: number } | null = null;
  /** (Park.) He has already said what there was to say about his catch. */
  bragged = false;
  /** What kind of big moment it is about (big-moments.ts). */
  moment: Big | null = null;
  /** His feet are going. */
  going = false;
  /** Arcade, while a play is being picked: he stands about near his spot (after.ts, `waits`). `up` = he starts that far behind it and walks up. */
  rest: { x: number; y: number; face: number; up: number } | null = null;
  /** He went down in this move and is still lying there. */
  get lying() {
    return !!this.own && /^(tk|ly|ko(?!U|Flex|Stare)|sack|dive|slide|bxDown|pnCake|ctDive|ctSlide|lbPile)/.test(this.own.id) && this.ath!.holdsOn;
  }
  /** How he is lying: face down or not, where his hips are (sim yards), and which way he gets up. */
  lies() {
    const hips = this.ath!.bones[0]!;
    hips.getWorldPosition(_b1);
    hips.getWorldQuaternion(_bq);
    _b2.set(0, 1, 0).applyQuaternion(_bq);
    const face = _b3.set(0, 0, 1).applyQuaternion(_bq).y < 0.15;
    const k = face ? 1 : -1;
    return { face, x: _b1.x + HALF, y: -_b1.z, heading: Math.hypot(_b2.x, _b2.z) > 0.2 ? Math.atan2(_b2.x * k, -_b2.z * k) : this.face };
  }
  /** Where his hips are (the game's yards, and yards up), for the camera at the fence (fence-cam.ts). */
  hipsAt(): { x: number; y: number; up: number } | null {
    const p = this.ath?.bones[0]?.getWorldPosition(_b1);
    return p ? { x: p.x + HALF, y: -p.z, up: p.y } : null;
  }
  /** On his feet, whatever he is doing. */
  get upright() {
    return !!this.ath && this.ath.bones[0]!.getWorldPosition(_b1).y > 0.36 * this.tall;
  }
  /** Up off the grass from wherever and however he is lying. */
  rise(quick: boolean, e: Ent, speed = 1, /** Off his back after a knockout: straight up, or in his own time. */ after?: "koUpPop" | "koUpSlow" | "afUp" | "afUp2", /** Face down, and glad of what he did. */ glad = false, /** On his belly, whatever it looks like. */ belly = false, /** Which drawing, and in how long (run-after.ts getUp). */ as?: GetUp) {
    if (!this.ath) return;
    const { face: down, x, y, heading } = this.lies(), face = down || belly;
    const heap = this.doing.startsWith("lbPile");
    // From here on this is where he is.
    this.coast = { x: x - e.x - this.nx, y: y - e.y - this.ny, vx: 0, vy: 0, face: heading };
    [this.px, this.py] = [x - this.nx, y - this.ny];
    this.face = heading;
    this.risen = true;
    this.fall = 0;
    // (Arcade: as quick as the shape he lay in is let go of (Athlete.play), or for a moment he is half standing: his hips hopped off the grass.)
    this.show(as ? as.id : after === "afUp2" ? after : face ? (glad ? "clFlat" : quick ? "upQuick" : "upFront") : (after ?? "upBack"), { ...(as ? { secs: as.secs } : {}), ground: { x, y, face: heading }, in: heap ? 0.24 : belly ? 0.18 : arcadeFootball() ? 0.12 : 0.32, out: 0.3, speed: speed * (quick ? 1 : 0.95 + (this.seed % 7) * 0.04) });
  }
  /** Free football: getting up he is where he lay, and by the rules he may be on his way already. He goes on from where he is seen, and makes up the rest running. */
  private behind: { x: number; y: number } | null = null;
  private inWas = 0;
  /** While he gets up he is where he lay, whatever the rules have him do by then: nothing that shows through draws him over there. */
  private stays: { x: number; y: number } | null = null;
  /** Getting up he goes this far to the side of the man who had him. */
  private room: { x: number; y: number; t: number; secs: number } | null = null;
  makesRoom(dx: number, dy: number, want: number, secs: number) {
    const d = Math.hypot(dx, dy), need = want - d;
    // (Right on top of each other: backwards, the way he can see nobody.)
    const [ux, uy] = d > 0.15 ? [dx / d, dy / d] : [-Math.sin(this.face), -Math.cos(this.face)];
    this.room = need > 0 ? { x: ux * need, y: uy * need, t: 0, secs } : null;
  }
  private makingRoom(dt: number) {
    const r = this.room, g = this.own?.ground;
    if (!r || !g || !/^up/.test(this.doing)) return void (this.room = null);
    const was = smooth(r.t / r.secs), k = smooth((r.t += dt) / r.secs) - was, x = clamp(g.x + r.x * k, 1 - HALF, HALF - 1), dx = x - g.x, dy = r.y * k;
    g.x = x;
    g.z -= dy;
    if (this.stays) this.stays = { x: this.stays.x + dx, y: this.stays.y + dy };
    if (r.t >= r.secs) this.room = null;
  }
  /** Where he is on the grass, whatever shape he is in: the middle of his hips and feet (the game's yards). */
  onGrass(): { x: number; y: number } | null {
    if (!this.ath) return null;
    let [x, y] = [0, 0];
    for (const i of [0, BI.footp, BI.footn]) (x += this.ath.bones[i]!.getWorldPosition(_b1).x / 3), (y -= _b1.z / 3);
    return { x: x + HALF, y };
  }
  /** Where he will be standing once he is up: off his back over his feet, off his belly over his hips. */
  standsUpAt(flat: boolean): { x: number; y: number } | null {
    const h = this.hipsAt(), m = this.onGrass();
    return !h || !m || flat ? h : { x: (m.x * 3 - h.x) / 2, y: (m.y * 3 - h.y) / 2 };
  }
  getsUp(...how: Parameters<Rig["rise"]>) {
    this.rise(...how);
    this.stays = this.own?.ground ? { x: this.px, y: this.py } : null;
  }
  /** What he does has begun to let go of him: from here on he would be drawn over to where the rules have him, however far that is. (Asked once a picture.) */
  fades(): boolean {
    const k = this.ath?.inMove ?? 0, was = this.inWas;
    this.inWas = k;
    return k < was - 1e-4 && this.through > 0.25;
  }
  goOn(e: Ent) {
    if (!this.ath || !this.own?.ground) return;
    const { x, y } = this.lies(), b = { x: x - this.nx - e.x, y: y - this.ny - e.y };
    [this.px, this.py] = [x - this.nx, y - this.ny];
    this.behind = b;
    this.stays = null;
    // (And turned as he is seen: the way he got up, as far as he is still in it, and the way he runs for the rest.)
    const up = this.own.ground.face;
    this.face = up + turn(up, this.face) * (1 - clamp(this.ath.inMove, 0, 1));
    this.own.ground = null;
    this.quit(0.28);
  }
  /** Where his chest is (scene). */
  /** Where one of his joints is drawn (its number in the skeleton); null = he isn't there yet. */
  joint(b: number): THREE.Vector3 | null {
    return this.ath?.bones[b]?.getWorldPosition(new THREE.Vector3()) ?? null;
  }
  chest(out: THREE.Vector3) {
    return this.ath!.bones[BI.chest]!.getWorldPosition(out);
  }
  /** Which leg of his route he was on. */
  route = -1;
  /** When he last went backwards in coverage, and the throw he has already turned to. */
  backed = -9;
  broke: object | null = null;
  /** Career: how he likes to catch it ("show", "high", "toe"; "" = plain). */
  catchStyle = "";
  /** His takeover keeps his feet in at the line: he drags them, whatever his own way is. */
  toes = false;

  /** Pose him for this frame. */
  update(e: Ent, sim: PlaySim, dt: number, clock: number, hasBall: boolean, cele: boolean, laid: boolean) {
    // Smooth the position a touch (online snapshots arrive in steps) and work out real speed from it.
    if (!this.seen) {
      this.px = e.x + (this.rest?.x ?? 0);
      this.py = e.y + (this.rest ? this.rest.y + this.rest.up : 0);
      this.face = e.dir;
      this.seen = true;
    }
    // (A man snapped on his way to a new spot catches up over a few steps instead of blinking there.)
    const k = this.stays ? 1 : Math.min(1, dt * (Math.hypot(e.x + (this.behind?.x ?? 0) - this.px, e.y + (this.behind?.y ?? 0) - this.py) > 1.2 ? 9 : 30));
    let [mvx, mvy] = [e.vx, e.vy];
    // The whistle stops the sim dead; the men in it pull up over a few steps.
    if (sim.phase === "done" && this.ath) {
      const c = (this.coast ??= { x: 0, y: 0, vx: e.pose === "down" ? 0 : e.vx, vy: e.pose === "down" ? 0 : e.vy });
      const b = this.back;
      const goes = !!b && (!this.own || this.amble);
      const lively = b?.pace !== undefined;
      if (b && goes) {
        // Back to his side: a walk, quicker if it is a long way.
        const [dx, dy] = [b.x - e.x - c.x, b.y - e.y - c.y];
        const far = Math.hypot(dx, dy);
        // (Out of a block he goes only as far as he has turned: not off sideways with the man still in front of him.)
        const free = this.letGo && lively;
        const facing = free ? clamp((Math.cos(turn(c.face ?? this.face, Math.atan2(dx, dy))) - 0.3) / 0.5, 0.3, 1) : 1;
        const v = (far < 0.35 ? 0 : lively ? Math.min(b.pace!, 0.6 + far * 1.3) : clamp(far * 0.5, 1.5, 4.6)) * facing;
        const k = 1 - Math.exp(-dt * (free ? 7 : lively ? 3.4 : 2.6));
        [c.vx, c.vy] = [c.vx + ((dx / (far || 1)) * v - c.vx) * k, c.vy + ((dy / (far || 1)) * v - c.vy) * k];
        const on = Math.hypot(c.vx, c.vy);
        const want = far > 0.9 && (on > 0.7 || free) ? (free ? Math.atan2(dx, dy) : Math.atan2(c.vx, c.vy)) : Math.atan2(b.lx - e.x - c.x, b.ly - e.y - c.y);
        c.face ??= this.face;
        const most = (free ? 5.5 : lively ? 3.4 : 1.7) * dt;
        c.face += arcadeFootball() ? clamp(turn(c.face, want) * Math.min(1, dt * (free ? 9 : lively ? 4.5 : 2.6)), -most, most) : turn(c.face, want) * Math.min(1, dt * 3.2);
        if (far < 0.35 && on < 0.75) c.vx = c.vy = 0;
      }
      const pile = goes ? 99 : Math.hypot(e.x + c.x - sim.ball.x, e.y + c.y - sim.ball.y);
      const slow = goes ? 1 : Math.exp(-dt * (pile < 2.6 || this.halt || this.letGo ? 6.5 : 2.4));
      [c.vx, c.vy] = [c.vx * slow, c.vy * slow];
      if (!goes && Math.hypot(c.vx, c.vy) < 0.7) c.vx = c.vy = 0;
      const [gx, gy] = goes || !this.own ? this.give : [0, 0];
      [c.x, c.y] = [c.x + (c.vx + gx) * dt, c.y + (c.vy + gy) * dt];
      [mvx, mvy] = [c.vx + gx, c.vy + gy];
    } else if (this.coast) this.coast = null;
    const rest = this.rest;
    // (Free football: short of his place in a dive, so that he meets the ball at full stretch.)
    let [ex, ey] = [e.x + (rest?.x ?? 0) + this.owes[0], e.y + (rest?.y ?? 0) + this.owes[1]];
    if (this.stays && !this.own?.ground) this.stays = null;
    if (this.stays) [ex, ey, mvx, mvy] = [this.stays.x, this.stays.y, 0, 0];
    else if (this.behind && dt > 0) {
      // (Soon there, but never quicker than a man gets away: CATCHES yards a second more than he runs.)
      const b = this.behind, far = Math.hypot(b.x, b.y), by = Math.min(far, Math.min(CATCHES, 1.5 + far * 5) * dt), q = far > 0.02 ? 1 - by / far : 0;
      [mvx, mvy] = [mvx - (b.x * (1 - q)) / dt, mvy - (b.y * (1 - q)) / dt];
      this.behind = q ? { x: b.x * q, y: b.y * q } : null;
      [ex, ey] = [ex + b.x * q, ey + b.y * q];
    }
    // (Tight: he is drawn where he is, not a picture behind it.)
    const near = this.airy && this.taut && Math.hypot(ex - this.px, ey - this.py) < 1.2 ? 1 : k;
    let nx = ease(this.px, ex + (this.coast?.x ?? 0), near);
    let ny = ease(this.py, ey + (this.coast?.y ?? 0), near);
    let speed = Math.hypot(mvx, mvy);
    let head = this.coast?.face ?? this.rest?.face ?? this.watch ?? e.dir;
    this.watch = null;
    // (He has made up his mind how he takes this one: he stays turned the way it is made for until he has it. The ball is on its way to those hands.)
    if (arcadeFootball() && this.taking && this.grab && this.grab.t < 0.05) head = this.facing ??= head;
    else this.facing = null;
    this.bound = head;
    // Going a long way across, he goes round the line, not through it.
    const ty = Math.abs(ex - this.px) > 5 && !this.big ? (e.side === "o" ? Math.min(ey, -3.6) : Math.max(ey, 6)) : ey;
    const off = Math.hypot(ex - this.px, ty - this.py);
    if (sim.phase === "pre" && off > 0.12) {
      // Called to a new spot at the line (an audible, a flip, a shifted coverage): he jogs there instead of blinking over.
      const v = Math.min(off / Math.max(dt, 1e-3), rest ? 0.7 + off * 0.7 : 3 + off * 1.6);
      [mvx, mvy] = [((ex - this.px) / off) * v, ((ty - this.py) / off) * v];
      nx = this.px + mvx * dt;
      ny = this.py + mvy * dt;
      speed = v;
      if (off > 1.4) head = Math.atan2(mvx, mvy);
    }
    this.px = nx;
    this.py = ny;
    // The sim marks a defender "down" whenever he's beaten for a moment (a sharp cut, a lost release) as well as
    // when he's really on the ground. Only the second should lay him out: a beaten defender staggers instead.
    const beaten = e.pose === "down" && e.side === "d" && !sim.result && this.act?.kind !== "tackle" && this.fall < 0.5 && !laid;
    const down = e.pose === "down" && !beaten && !this.risen;
    // (Arcade: with his arms out wide he goes round no faster than a man can, quicker when he is running.)
    const taut = this.airy && !this.doing ? this.taut : null, round = turn(this.face, head) * Math.min(1, dt * (taut?.eager ?? 12));
    const most = taut ? taut.turn * dt : arcadeFootball() && (!hasBall || this.airy) ? (e.pose === "cover" ? 5.5 : this.airy ? (/^(au|ld|dv|dg|du|dq|tw|df|ab|ad|ln)/.test(this.doing) ? (/^tw/.test(this.doing) ? 7 : 5) : Math.min(12, 6.5 + speed * 1.2)) : 6.5 + speed * 1.2) * dt : 9;
    this.face += clamp(round, -most, most);
    this.root.position.set(nx + this.nx + this.lx - HALF, 0, -(ny + this.ny + this.ly));
    this.root.rotation.y = -this.face;
    if (hasBall && !this.hadBall && !this.taking && !this.set) this.ballArm = this.armFor(e);
    this.hadBall = hasBall;
    // In a move with its own ground he is drawn there; what he was doing is carried over into it (`from`).
    if (this.own && this.ath && this.ath.playing !== this.own.id) this.own = this.taking = null;
    if (this.room) this.makingRoom(dt);
    if (this.own?.tow && this.own.ground) {
      const w = this.own.tow, was = onHisWay(w.t * 30 * w.speed), k = onHisWay((w.t += dt) * 30 * w.speed) - was;
      this.own.ground.x += w.x * k;
      this.own.ground.z += w.z * k;
    }
    const gr = this.own?.ground;
    this.from = null;
    if (gr && this.ath) {
      const [dx, dz, c, s] = [this.root.position.x - gr.x, this.root.position.z - gr.z, Math.cos(gr.face), Math.sin(gr.face)];
      // (Ahead of him is sin, −cos; to his left is −cos, −sin.)
      this.from = [(-dx * c - dz * s) / this.ath.H, (dx * s - dz * c) / this.ath.H, -turn(gr.face, this.face)];
      this.root.position.set(gr.x, 0, gr.z);
      this.root.rotation.y = -gr.face;
    }
    // A spin move: one full turn on the spot.
    if (this.act?.kind === "spin" || (this.act?.kind === "rush" && this.act.v === "spin")) this.root.rotation.y += this.act.dir * clamp((this.act.t + dt) / this.act.dur, 0, 1) * Math.PI * 2;

    const a = this.act;
    if (a) {
      a.t += dt;
      if (a.t >= a.dur) this.act = null;
    }
    const at = a ? clamp(a.t / a.dur, 0, 1) : 0;
    const pre = sim.phase === "pre" || sim.phase === "motion";

    // Targets for every joint, then ease to them so nothing snaps.
    let pitch = 0; // whole body forward (−) / back (+)
    let roll = 0;
    let lift = 0;
    let crouch = 0; // 0 standing … 1 deep
    let lean = 0; // spine forward
    let twist = 0;
    const armX: [number, number] = [0, 0];
    // (Out from the body is − on the left, + on the right.)
    const armZ: [number, number] = [-0.1, 0.1];
    const elb: [number, number] = [0.25, 0.25];
    const legX: [number, number] = [0, 0];
    const kneeX: [number, number] = [0, 0];
    /** How far apart his feet are. */
    let wide = 0.05;
    let headX = 0;

    const moving = speed > 0.6 && !down;
    this.going = moving;
    if (moving) this.stride += dt * (5.2 + speed * 1.25);
    const ph = this.stride;
    const amp = clamp(speed / 6.5, 0, 1);
    // Which way he's moving compared with the way he's facing: backpedal and shuffle look different from a sprint.
    const mvAng = moving ? turn(this.face, Math.atan2(mvx, mvy)) : 0;
    const fwd = Math.cos(mvAng);

    if (moving) {
      const sw = Math.sin(ph) * (0.25 + amp * 1.05) * (fwd < -0.3 ? -0.6 : 1);
      // Shoulders turn against the hips, the way a sprinter's do.
      twist = -Math.sin(ph) * 0.2 * amp;
      legX[0] = sw;
      legX[1] = -sw;
      kneeX[0] = -(0.25 + Math.max(0, Math.sin(ph + 2.0)) * (0.6 + amp * 1.55));
      kneeX[1] = -(0.25 + Math.max(0, Math.sin(ph + 2.0 + Math.PI)) * (0.6 + amp * 1.55));
      armX[0] = -sw * 1.0;
      armX[1] = sw * 1.0;
      elb[0] = elb[1] = 1.5;
      lean = fwd < -0.3 ? -0.05 : 0.12 + amp * 0.3;
      lift = Math.abs(Math.sin(ph)) * 0.08 * amp;
      crouch = 0.12;
      roll = Math.sin(mvAng) * 0.12 * amp;
    }

    if (pre && !down && !moving) {
      // Alive before the snap: everybody breathes, and the quarterback looks the defense over.
      lift = Math.sin(clock * 1.9 + this.stride) * 0.012;
      if (e.role === "QB" && e.side === "o") this.head.rotation.y = Math.sin(clock * 0.9) * 0.55;
    } else if (this.eyed && !down && arcadeFootball()) this.head.rotation.y += (clamp(-turn(this.heading, this.eyed.way), -1.1, 1.1) - this.head.rotation.y) * 0.2;
    else if (this.head.rotation.y !== 0) this.head.rotation.y *= 0.8;
    if (down) {
      // Tackled: he goes over and stays there.
    } else if (beaten) {
      // Lost his man for a beat: off balance, arms out, feet catching up.
      crouch = 0.45;
      lean = 0.35;
      roll = Math.sin(clock * 13 + this.stride) * 0.22;
      armZ[0] = -1.0;
      armZ[1] = 1.0;
      armX[0] = armX[1] = 0.5;
      legX[0] = 0.5;
      legX[1] = -0.4;
      kneeX[0] = kneeX[1] = -0.6;
    } else if (pre && e.pose === "set" && !moving) {
      const line = this.big;
      if (line) {
        // Three-point stance.
        crouch = 0.95;
        wide = 0.2;
        lean = 1.05;
        armX[0] = 0.75;
        elb[0] = 0.1;
        armX[1] = 0.2;
        elb[1] = 1.5;
        headX = -0.7;
      } else if (e.role === "QB") {
        const gun = e.y < -2.5;
        wide = 0.17;
        legX[0] = 0.1;
        legX[1] = -0.06;
        crouch = gun ? 0.36 : 0.55;
        lean = gun ? 0.2 : 0.45;
        armX[0] = armX[1] = gun ? 0.7 : 0.9;
        elb[0] = elb[1] = gun ? 1.1 : 0.3;
        armZ[0] = 0.34;
        armZ[1] = -0.34;
      } else if (e.side === "o") {
        // Receivers and backs: staggered, hands ready.
        wide = 0.1;
        crouch = e.role === "RB" ? 0.5 : 0.35;
        lean = e.role === "RB" ? 0.45 : 0.3;
        legX[0] = 0.25;
        legX[1] = -0.2;
        armX[0] = armX[1] = e.role === "RB" ? 0.5 : 0.15;
        elb[0] = elb[1] = e.role === "RB" ? 0.2 : 0.9;
      } else {
        // Defenders: on their toes, swaying a little.
        wide = 0.17;
        crouch = 0.4 + Math.sin(clock * 2.2 + this.stride) * 0.05;
        lean = 0.3;
        armX[0] = armX[1] = 0.3;
        elb[0] = elb[1] = 0.8;
        armZ[0] = -0.4;
        armZ[1] = 0.4;
        roll = Math.sin(clock * 1.7 + this.stride) * 0.04;
      }
    } else if (e.pose === "block" || e.pose === "rush") {
      crouch = Math.max(crouch, 0.45);
      wide = moving ? 0.08 : 0.2;
      lean = 0.45;
      const shove = Math.sin(clock * 9 + this.stride) * 0.15;
      armX[0] = 1.2 + shove;
      armX[1] = 1.2 - shove;
      elb[0] = elb[1] = 0.5;
      if (!moving) {
        const st = Math.sin(clock * 7 + this.stride) * 0.25;
        legX[0] = 0.2 + st;
        legX[1] = -0.3 - st;
        kneeX[0] = kneeX[1] = -0.5;
      }
    } else if (e.pose === "throw" || (e.role === "QB" && e.side === "o" && hasBall && sim.phase === "live")) {
      // Ball up by the ear, front shoulder at the target.
      twist = -0.5;
      armX[1] = 2.5;
      elb[1] = 1.6;
      armZ[1] = 0.35;
      armX[0] = 1.1;
      elb[0] = 0.9;
      wide = moving ? 0.06 : 0.16;
      if (!moving) [legX[0], legX[1]] = [0.22, -0.12];
      crouch = Math.max(crouch, 0.24);
      if (moving) lean *= 0.4;
    } else if (e.pose === "drop") {
      armX[0] = armX[1] = 0.9;
      elb[0] = elb[1] = 1.6;
      armZ[0] = 0.5;
      armZ[1] = -0.5;
    } else if (e.pose === "catch") {
      armX[0] = armX[1] = 1.9;
      elb[0] = elb[1] = 0.5;
      armZ[0] = 0.25;
      armZ[1] = -0.25;
      headX = 0.3;
    } else if (e.pose === "cover" && speed < 2.5) {
      crouch = 0.4;
      lean = 0.25;
      armZ[0] = -0.6;
      armZ[1] = 0.6;
      armX[0] = armX[1] = 0.4;
      elb[0] = elb[1] = 0.6;
    } else if (!moving && !pre) {
      crouch = 0.22;
      wide = 0.14;
      legX[0] = 0.12;
      legX[1] = -0.08;
      lean = 0.12;
    }

    if (hasBall && !down && e.pose !== "throw" && !(e.role === "QB" && sim.phase === "live")) {
      // Tucked high and tight in the right arm.
      armX[1] = 0.55;
      elb[1] = 2.0;
      armZ[1] = -0.05;
    }

    // Going for the ball. It runs from a third of a second before the ball arrives (`t` below zero) to a beat after,
    // so he is already up, or laid out, with his hands on the way when it gets there, and then brings it in.
    const g = this.grab;
    this.gather = 1;
    if (g) {
      if (g.t >= 0) g.t += dt;
      const late = g.kind === "jump" || g.kind === "dive" ? 0.26 : 0.16;
      const reach = smooth((g.t + CATCH_LEAD) / 0.24);
      const tuck = smooth((g.t - late) / 0.24);
      this.gather = tuck;
      // Career: his own way of catching it (animation sets).
      const kindG = this.catchStyle === "show" && (g.kind === "hands" || g.kind === "stride") ? "onehand" : g.kind;
      const tall = this.catchStyle === "high" && g.kind === "jump";
      const drag = g.kind === "toe" && (this.catchStyle === "toe" || this.toes);
      const k = reach * (1 - tuck);
      const mix = (x: number, y: number) => x * (1 - k) + y * k;
      /** Off the ground: up before it arrives, at the top as he takes it, down after. */
      const hop = Math.max(0, 1 - (g.t / 0.36) ** 2);
      if (!down) {
        // Both arms by default: the up angle, the bend, and how close together the hands are.
        let up = 1.65;
        let bend = 0.35;
        let near = 0.2;
        if (g.kind === "jump") {
          up = tall ? 3.0 : 2.85;
          bend = tall ? 0.03 : 0.12;
          near = 0.12;
          lift = (tall ? 1.3 : 0.95) * hop;
          // High point: both knees tucked up under him at the top.
          if (tall) kneeX[1] = mix(kneeX[1], -1.4);
          legX[0] = mix(legX[0], 0.55);
          legX[1] = mix(legX[1], -0.25);
          kneeX[0] = mix(kneeX[0], -1.3);
          kneeX[1] = mix(kneeX[1], -0.7);
          lean = mix(lean, -0.12);
          headX = mix(headX, 0.5);
        } else if (g.kind === "dive") {
          // Laid out flat, and he stays down a moment before he gets up with it.
          const flat = smooth((g.t + 0.22) / 0.22) * (1 - smooth((g.t - 0.5) / 0.25));
          up = 2.75;
          bend = 0.08;
          pitch = -1.4 * flat;
          lift = 0.45 * Math.max(0, 1 - ((g.t + 0.04) / 0.26) ** 2) + 0.16 * flat;
          legX[0] = legX[0] * (1 - flat) - 0.25 * flat;
          legX[1] = legX[1] * (1 - flat) + 0.1 * flat;
          kneeX[0] = kneeX[0] * (1 - flat) - 0.3 * flat;
          kneeX[1] = kneeX[1] * (1 - flat) - 0.5 * flat;
          lean *= 1 - flat;
          headX = mix(headX, 0.6);
        } else if (kindG === "onehand") {
          lift = 0.5 * hop;
          roll = mix(roll, -0.28);
          headX = mix(headX, 0.4);
        } else if (g.kind === "toe") {
          // Leaning out over the sideline with his feet dragging behind him.
          up = 2.2;
          bend = 0.15;
          roll = mix(roll, (drag ? 0.62 : 0.42) * (Math.cos(this.face) >= 0 ? (e.x > HALF ? -1 : 1) : e.x > HALF ? 1 : -1));
          legX[0] = mix(legX[0], -0.25);
          legX[1] = mix(legX[1], -0.4);
          kneeX[0] = mix(kneeX[0], -0.1);
          kneeX[1] = mix(kneeX[1], -0.2);
          headX = mix(headX, 0.3);
        } else if (g.kind === "traffic") {
          // Through contact: a short hop, then he folds up around it.
          up = 1.9;
          bend = 0.4;
          lift = 0.4 * hop;
          crouch = Math.max(crouch, 0.35 * smooth(g.t / 0.2) * (1 - tuck));
          lean = mix(lean, 0.35);
        } else if (g.kind === "stride") {
          // Over the shoulder on the run: hands out in front, eyes up, legs still going.
          up = 2.15;
          bend = 0.3;
          near = 0.28;
          lean = mix(lean, 0.02);
          headX = mix(headX, 0.55);
        } else {
          crouch = Math.max(crouch, 0.16 * k);
          headX = mix(headX, 0.2);
        }
        if (kindG === "onehand") {
          armX[0] = mix(armX[0], 0.7);
          armX[1] = mix(armX[1], 3.0);
          elb[1] = mix(elb[1], 0.05);
          armZ[1] = mix(armZ[1], 0.15);
        } else {
          armX[0] = mix(armX[0], up);
          armX[1] = mix(armX[1], up);
          elb[0] = mix(elb[0], bend);
          elb[1] = mix(elb[1], bend);
          armZ[0] = mix(armZ[0], near);
          armZ[1] = mix(armZ[1], -near);
        }
      }
      if (g.t > (this.taking ? 1.1 : 0.75) || (down && g.t >= 0 && this.fall > 0.6)) this.grab = null;
    }

    if (a) {
      const bump = Math.sin(at * Math.PI);
      const v = a.v ?? "";
      if (a.kind === "throw") {
        const t2 = clamp(at * 1.4, 0, 1);
        if (v === "quick") {
          // Compact: the ball barely leaves his ear before it's gone.
          twist = -0.3 + t2 * 0.75;
          armX[1] = 2.25 - t2 * 1.7;
          elb[1] = 1.95 - t2 * 1.6;
          armZ[1] = 0.25 - t2 * 0.55;
          armX[0] = 0.9;
          elb[0] = 1.4;
          lean = 0.1 + t2 * 0.12;
        } else if (v === "sidearm") {
          // Dropped down and slung around the rusher.
          twist = -0.65 + t2 * 1.35;
          armX[1] = 1.35;
          armZ[1] = 1.25 - t2 * 1.75;
          elb[1] = 1.25 - t2 * 1.15;
          armX[0] = 0.5;
          elb[0] = 1.3;
          roll = 0.28 * Math.sin(t2 * Math.PI);
          lean = 0.2;
          crouch = Math.max(crouch, 0.3);
        } else if (v === "cannon") {
          // Everything he has: a long stride, a big turn, the arm finishing by the far hip.
          twist = -0.85 + t2 * 1.7;
          armX[1] = 2.95 - t2 * 2.75;
          elb[1] = 1.5 - t2 * 1.45;
          armZ[1] = 0.5 - t2 * 1.2;
          armX[0] = 1.3 - t2 * 0.9;
          elb[0] = 0.6;
          legX[0] = 0.55;
          legX[1] = -0.35;
          wide = 0.2;
          lean = -0.12 + t2 * 0.55;
          lift = 0.05 * bump;
        } else {
          // Wind up, whip through, follow through across the body.
          twist = -0.5 + t2 * 1.1;
          armX[1] = 2.6 - t2 * 2.2;
          elb[1] = 1.6 - t2 * 1.5;
          armZ[1] = 0.35 - t2 * 0.9;
          armX[0] = 0.6;
          elb[0] = 1.2;
          lean = 0.15 + t2 * 0.25;
        }
      } else if (a.kind === "juke") {
        // (i = the leg he plants: the one on the side he's leaving.)
        const plant = a.dir > 0 ? 0 : 1;
        if (v === "jab") {
          // A hard plant wide of his body, shoulders sold the other way, and gone.
          roll = -a.dir * 0.38 * bump;
          twist = a.dir * 0.55 * bump;
          crouch = 0.55 * bump + 0.15;
          wide = 0.05 + 0.24 * bump;
          legX[plant] = 0.45 * bump;
          kneeX[plant] = -0.25;
          armZ[0] = -0.55;
          armZ[1] = 0.55;
          headX = 0.1;
        } else if (v === "dead") {
          // Dead leg: one leg goes stiff out in front, he stands tall for a beat, and the tackler stops with him.
          const hold = Math.sin(clamp(at * 1.25, 0, 1) * Math.PI);
          legX[plant] = 0.95 * hold;
          kneeX[plant] = -0.05;
          legX[1 - plant] = -0.25 * hold;
          kneeX[1 - plant] = -0.5 * hold;
          lean = lean * (1 - hold) - 0.12 * hold;
          crouch = 0.08;
          lift = 0.04 * hold;
          armX[0] = 0.5 * hold;
          armX[1] = -0.3 * hold;
          roll = -a.dir * 0.22 * Math.max(0, at - 0.6) * 2.5;
        } else if (v === "hesi") {
          // Up and slow, then down and gone.
          const up = Math.sin(clamp(at / 0.55, 0, 1) * Math.PI);
          const go = clamp((at - 0.5) / 0.5, 0, 1);
          lift = 0.1 * up;
          lean = lean * (1 - up) - 0.15 * up + 0.5 * Math.sin(go * Math.PI);
          crouch = 0.08 + 0.6 * Math.sin(go * Math.PI);
          armX[0] = armX[0] * (1 - up);
          armX[1] = armX[1] * (1 - up);
          armZ[0] = -0.35 - 0.5 * go;
          armZ[1] = 0.35 + 0.5 * go;
          roll = -a.dir * 0.42 * Math.sin(go * Math.PI);
          headX = -0.15 * up;
        } else {
          roll = -a.dir * 0.5 * bump;
          crouch = 0.45 * bump + 0.15;
          armZ[0] = -0.9;
          armZ[1] = 0.9;
        }
      } else if (a.kind === "spin") {
        if (v === "tight") {
          // Low and wound up small: nothing for a tackler to grab.
          crouch = 0.62;
          lean = 0.38;
          wide = 0.02;
          armX[0] = armX[1] = 0.9;
          elb[0] = elb[1] = 2.25;
          armZ[0] = 0.45;
          armZ[1] = -0.45;
          headX = 0.25;
        } else if (v === "jump") {
          // Off the ground through the turn, knees up, arms out for balance.
          lift = 0.55 * bump;
          crouch = 0.1;
          kneeX[0] = -1.25 * bump;
          kneeX[1] = -0.9 * bump;
          legX[0] = 0.5 * bump;
          legX[1] = 0.25 * bump;
          armZ[0] = -1.25;
          armX[0] = 0.4;
          elb[0] = 0.3;
          lean = 0.1;
        } else {
          crouch = 0.35;
          armX[0] = armX[1] = 0.7;
          elb[0] = elb[1] = 1.7;
          armZ[0] = 0.3;
          armZ[1] = -0.3;
          lean = 0.2;
        }
      } else if (a.kind === "truck") {
        if (v === "stiff") {
          // The free arm locked straight out into the tackler's chest, body turned away behind it.
          armX[0] = 1.25;
          armZ[0] = -1.05;
          elb[0] = 0.02 + 0.5 * (1 - bump);
          twist = 0.45 * bump;
          roll = 0.2 * bump;
          lean = 0.22;
          crouch = 0.22;
          headX = -0.1;
        } else {
          lean = 0.75;
          crouch = 0.4;
          armX[0] = 1.3;
          elb[0] = 1.7;
          headX = -0.4;
        }
      } else if (a.kind === "dive" && v === "leap") {
        // Laid out over the top, the ball stretched out in front in both hands.
        pitch = -1.15 * Math.min(1, at * 2.2);
        lift = 0.95 * bump;
        armX[0] = armX[1] = 2.95;
        elb[0] = elb[1] = 0.05;
        armZ[0] = 0.2;
        armZ[1] = -0.2;
        legX[0] = -0.2;
        legX[1] = -0.45;
        kneeX[0] = -0.9 * bump;
        kneeX[1] = -0.5 * bump;
      } else if (a.kind === "tackle" && v === "wrap") {
        // Squared up: on his feet, head across, both arms round the runner.
        pitch = -0.55 * Math.min(1, at * 3);
        crouch = 0.55;
        lean = 0.35;
        wide = 0.2;
        armX[0] = armX[1] = 1.55;
        armZ[0] = 0.55;
        armZ[1] = -0.55;
        elb[0] = elb[1] = 1.15;
        headX = -0.2;
      } else if (a.kind === "tackle" && v === "hit") {
        // The big one: launched through the runner behind a shoulder.
        pitch = -0.75 * Math.min(1, at * 3.5);
        lift = 0.28 * bump;
        twist = 0.75 * Math.min(1, at * 3);
        lean = 0.45;
        armX[0] = 0.9;
        elb[0] = 2.1;
        armX[1] = 0.5;
        elb[1] = 2.0;
        legX[0] = -0.45;
        legX[1] = 0.3;
        kneeX[0] = -0.3;
        kneeX[1] = -0.9;
      } else if (a.kind === "dive" || a.kind === "tackle") {
        pitch = -1.4 * Math.min(1, at * 3);
        lift = 0.35 * bump;
        armX[0] = armX[1] = 2.7;
        elb[0] = elb[1] = 0.15;
        legX[0] = legX[1] = -0.3;
        kneeX[0] = kneeX[1] = -0.2;
      } else if (a.kind === "swat" && v === "two") {
        // Both hands up through the catch point.
        lift = 0.85 * bump;
        armX[0] = armX[1] = 3.0;
        elb[0] = elb[1] = 0.1;
        armZ[0] = 0.15;
        armZ[1] = -0.15;
        kneeX[0] = kneeX[1] = -0.7 * bump;
        headX = 0.35;
      } else if (a.kind === "swat") {
        lift = 0.7 * bump;
        armX[1] = 3.0;
        elb[1] = 0.1;
        armX[0] = 0.6;
        legX[0] = 0.3;
        kneeX[0] = -0.8;
      } else if (a.kind === "rush") {
        // Getting off a block. Rip (under), swim (over), bull (through) or spin (around).
        if (v === "swim") {
          const over = Math.sin(clamp(at * 1.2, 0, 1) * Math.PI);
          armX[1] = 0.8 + 2.3 * over;
          elb[1] = 0.25;
          armZ[1] = -0.5 * at;
          armX[0] = 1.25;
          elb[0] = 0.9;
          roll = -0.32 * over;
          twist = -0.5 * over;
          lean = 0.35;
          crouch = 0.3;
        } else if (v === "bull") {
          const drive = clamp(at * 2, 0, 1);
          armX[0] = armX[1] = 1.5;
          elb[0] = elb[1] = 1.3 - 1.2 * drive;
          armZ[0] = 0.2;
          armZ[1] = -0.2;
          lean = 0.72;
          crouch = 0.55 - 0.2 * drive;
          wide = 0.2;
          headX = -0.5;
        } else if (v === "spin") {
          crouch = 0.5;
          lean = 0.3;
          armX[0] = 0.8;
          elb[0] = 2.0;
          armX[1] = 1.3;
          elb[1] = 0.4;
          armZ[1] = 0.7;
        } else {
          // Rip: the inside arm punched up through the blocker's armpit.
          armX[1] = 0.2 + 2.5 * clamp(at * 1.5, 0, 1);
          elb[1] = 1.5 - 0.6 * at;
          armZ[1] = -0.35;
          armX[0] = 1.2;
          elb[0] = 1.0;
          twist = 0.65 * bump;
          roll = 0.25 * bump;
          lean = 0.55;
          crouch = 0.4;
        }
      } else if (a.kind === "stumble") {
        pitch = -0.5 * bump;
        roll = Math.sin(at * 14) * 0.25;
        armZ[0] = -1.0;
        armZ[1] = 1.0;
      } else if (a.kind === "shed") {
        twist = a.dir * 0.8 * bump;
        armX[0] = 1.6;
        armX[1] = 0.2;
        armZ[0] = -0.9;
      } else if (a.kind === "hit") {
        // Knocked back by a block or a truck.
        pitch = 0.5 * bump;
        armZ[0] = -1.1;
        armZ[1] = 1.1;
      } else if (a.kind === "kick") {
        // Plant, swing through, follow through high.
        const t2 = clamp(at * 1.6, 0, 1);
        legX[1] = -0.9 + t2 * 2.6;
        kneeX[1] = -1.1 * (1 - t2);
        legX[0] = -0.1;
        lean = -0.15 * t2;
        armZ[0] = -1.2;
        armX[1] = -0.6;
        lift = 0.12 * bump;
      } else if (a.kind === "spike") {
        const t2 = clamp(at * 2, 0, 1);
        armX[1] = 3.0 - t2 * 2.6;
        elb[1] = 0.2;
        lean = t2 * 0.4;
      } else if (a.kind === "flex") {
        // Both arms flexed, chest out, a little bounce.
        const inn = clamp(at * 4, 0, 1) * clamp((1 - at) * 5, 0, 1);
        armX[0] = armX[1] = 1.45 * inn;
        armZ[0] = -1.35 * inn;
        armZ[1] = 1.35 * inn;
        elb[0] = elb[1] = 2.15 * inn;
        lean = -0.18 * inn;
        crouch = 0.25 * inn + 0.08 * Math.abs(Math.sin(at * 14));
        wide = 0.18;
        headX = -0.25 * inn;
      } else if (a.kind === "dance") {
        // Side to side, arms pumping the other way.
        const beat = at * Math.PI * 6;
        roll = Math.sin(beat) * 0.2;
        twist = Math.sin(beat) * 0.35;
        lift = Math.abs(Math.sin(beat)) * 0.12;
        crouch = 0.25;
        wide = 0.16;
        armX[0] = 1.1 + Math.sin(beat) * 0.7;
        armX[1] = 1.1 - Math.sin(beat) * 0.7;
        elb[0] = elb[1] = 1.5;
        legX[0] = Math.sin(beat) * 0.25;
        legX[1] = -Math.sin(beat) * 0.25;
      } else if (a.kind === "point") {
        // One arm straight to the sky, head back.
        const inn = clamp(at * 4, 0, 1) * clamp((1 - at) * 5, 0, 1);
        armX[0] = 3.05 * inn;
        elb[0] = 0.02;
        armZ[0] = -0.12;
        armX[1] = 0.55;
        elb[1] = 2.0;
        headX = -0.45 * inn;
        lean = -0.1 * inn;
      } else if (a.kind === "salute") {
        // Heels together, hand to the helmet.
        const inn = clamp(at * 5, 0, 1) * clamp((1 - at) * 5, 0, 1);
        armX[0] = 1.5 * inn;
        armZ[0] = -1.0 * inn;
        elb[0] = 2.35 * inn;
        armX[1] = 0.55;
        elb[1] = 2.0;
        wide = 0.02;
        lean = -0.06;
        crouch = 0;
      }
    }

    if (cele && !down && !a && !this.grab) {
      // Touchdown: bouncing with both arms up.
      const hop = Math.abs(Math.sin(clock * 7 + this.stride));
      lift = hop * 0.45;
      armX[0] = armX[1] = 2.9;
      armZ[0] = -0.5;
      armZ[1] = 0.5;
      elb[0] = elb[1] = 0.2 + hop * 0.3;
      crouch = (1 - hop) * 0.3;
      lean = -0.1;
    }

    // Going down and staying down.
    const wantFall = down ? 1 : 0;
    if (down && this.fall < 0.02) this.fallDir = hash(strHash(e.id) % 977, Math.round(e.y * 10)) > 0.35 ? -1 : 1;
    this.fall = ease(this.fall, wantFall, dt * (down ? 9 : 5));
    if (this.fall > 0.01) {
      const f = this.fall;
      pitch = pitch * (1 - f) + this.fallDir * 1.5 * f;
      lift = lift * (1 - f) + 0.14 * f + Math.sin(f * Math.PI) * 0.18;
      crouch *= 1 - f;
      lean *= 1 - f;
      armX[0] = armX[0] * (1 - f) + 2.2 * f;
      armX[1] = armX[1] * (1 - f) + 0.8 * f;
      armZ[0] = -0.7 * f + armZ[0] * (1 - f);
      armZ[1] = 0.5 * f + armZ[1] * (1 - f);
      legX[0] *= 1 - f;
      legX[1] = legX[1] * (1 - f) + 0.35 * f;
      kneeX[0] = kneeX[0] * (1 - f) - 0.2 * f;
      kneeX[1] = kneeX[1] * (1 - f) - 0.7 * f;
    }

    // Apply. Crouching bends hip and knee together so the feet stay on the ground.
    const q = Math.min(1, dt * 16);
    const cAng = crouch * 0.95;
    const drop = (THIGH + SHIN) * (1 - Math.cos(cAng));
    this.pelvis.position.y = ease(this.pelvis.position.y, HIP - drop, q);
    this.body.rotation.x = ease(this.body.rotation.x, pitch, q);
    this.body.rotation.z = ease(this.body.rotation.z, roll, q);
    this.body.position.y = ease(this.body.position.y, lift, Math.min(1, dt * 22));
    this.spine.rotation.x = ease(this.spine.rotation.x, -lean, q);
    this.spine.rotation.y = ease(this.spine.rotation.y, twist, q);
    this.head.rotation.x = ease(this.head.rotation.x, headX + lean * 0.6, q);
    for (const i of [0, 1] as const) {
      this.arm[i].rotation.x = ease(this.arm[i].rotation.x, armX[i], q);
      this.arm[i].rotation.z = ease(this.arm[i].rotation.z, armZ[i], q);
      this.elbow[i].rotation.x = ease(this.elbow[i].rotation.x, elb[i], q);
      this.leg[i].rotation.z = ease(this.leg[i].rotation.z, (i ? 1 : -1) * wide, q);
      this.leg[i].rotation.x = ease(this.leg[i].rotation.x, legX[i] + cAng, q);
      this.knee[i].rotation.x = ease(this.knee[i].rotation.x, kneeX[i] - cAng * 2, q);
      // The foot stays flat under him, and points as the leg trails behind.
      const under = -(this.leg[i].rotation.x + this.knee[i].rotation.x);
      this.foot[i].rotation.x = clamp(under * (moving ? 0.55 : 1), -0.9, 0.7) * (1 - this.fall);
    }
    // Shadow under him: smaller and fainter the higher he is.
    const sh = PS * (this.big ? 1.5 : 1.25) * (1 + this.fall * 0.7) * (1 - Math.min(0.5, this.body.position.y * 0.4));
    this.shadow.position.set(this.root.position.x + 0.12, 0.03, this.root.position.z + 0.1);
    this.shadow.scale.set(sh, sh, 1);
    // Where the ball goes in his hands.
    this.root.updateMatrixWorld(true);
    if (this.ath) return this.embody(this.ath, e, sim, { dt, clock, speed, moving, down, pre, beaten, hasBall, cele, mvx, mvy, a, up: lift });
    this.hand.set(0.02, -0.33, -0.05).applyMatrix4(this.elbow[1].matrixWorld);
    this.hands.set(0, -0.4, -0.06).applyMatrix4(this.elbow[1].matrixWorld);
    if (this.grab?.kind !== "onehand" && !(this.catchStyle === "show" && (this.grab?.kind === "hands" || this.grab?.kind === "stride"))) this.hands.add(this.other.set(0, -0.4, -0.06).applyMatrix4(this.elbow[0].matrixWorld)).multiplyScalar(0.5);
  }

  private from: [number, number, number] | null = null;
  /** The arm away from the middle of the field, most of the time. */
  private armFor(e: Ent): 0 | 1 {
    if (e.role === "QB") return 1;
    const right = (e.x > HALF) === Math.cos(e.dir) >= 0;
    return hash(this.seed % 9973, Math.round(e.sx * 3)) < 0.75 ? (right ? 1 : 0) : 1;
  }
  /** How he is running with the ball: what kind of running it is, since when, and the strides that go with it. */
  runs: { kind: RunKind; at: number; from: number; ways: Readonly<Record<string, string>> } | null = null;
  /** Asked every frame while he has it. He keeps one way of running for most of a second at least. */
  runsWith(e: Ent, now: number, when: number, n: { near: number; past: number; goal: number; line: number }) {
    const was = this.runs;
    const from = was?.from ?? now;
    const kind = runKind({ ...n, heavy: this.big, long: now - from }, was?.kind);
    if (was && (was.kind === kind || now - was.at < 0.7)) return;
    this.runs = { kind, at: now, from, ways: runOf(kind, this.about(e), this.big, when) };
  }
  /** Career: what his badges and what is hot add, for this down (sim.ts `perks`). */
  perks: Partial<Record<string, number>> | undefined;
  private knows: { p: object; perks: object | undefined; ab: string | null; s: Skills } | null = null;
  /** How good he is at everything (fit.ts). */
  private skills(e: Ent): Skills {
    if (this.knows?.p !== e.p || this.knows.perks !== this.perks || this.knows.ab !== e.ab) this.knows = { p: e.p, perks: this.perks, ab: e.ab, s: footballSkills((e.p.a ?? {}) as Partial<Record<string, number>>, this.perks, e.ab) };
    return this.knows.s;
  }
  /** What there is to know about him when a move is picked. */
  about(e: Ent): Man {
    const a = (e.p.a ?? {}) as Partial<Record<string, number>>;
    return { seed: this.seed % 100003, wt: e.p.wt || 210, agi: Math.max(a["agi"] ?? 65, a["elu"] ?? 60), pow: a["pow"] ?? 65, ...(arcadeFootball() ? { sk: this.skills(e) } : {}) };
  }

  /** Puts the real body in that pose: the recordings carry his feet and trunk, the pose above has his arms and anything special. */
  private embody(ath: Athlete, e: Ent, sim: PlaySim, o: { dt: number; clock: number; speed: number; moving: boolean; down: boolean; pre: boolean; beaten: boolean; hasBall: boolean; cele: boolean; mvx: number; mvy: number; a: Rig["act"]; up: number }) {
    const d = this.drive;
    const face = (out: THREE.Quaternion, q: THREE.Quaternion) => out.copy(ABOUT).multiply(q).multiply(ABOUT_BACK);
    // (Its front is −z and the athlete's is +z: the same pose, seen from the other side.)
    _d1.setFromEuler(this.body.rotation).multiply(this.pelvis.quaternion);
    face(d.hips, _d1);
    _d2.copy(_d1).multiply(this.spine.quaternion);
    face(d.chest, _d2);
    face(d.head, _d3.copy(_d2).multiply(this.head.quaternion));
    for (const i of [0, 1] as const) {
      face(d.arm[i]!, _d3.copy(_d2).multiply(this.arm[i].quaternion));
      face(d.fore[i]!, _d3.multiply(this.elbow[i].quaternion));
      d.hand[i]!.copy(d.fore[i]!);
      face(d.thigh[i]!, _d3.copy(_d1).multiply(this.leg[i].quaternion));
      face(d.shin[i]!, _d3.multiply(this.knee[i].quaternion));
      face(d.foot[i]!, _d3.multiply(this.foot[i].quaternion));
    }
    d.at.set(0, this.pelvis.position.y, 0).applyEuler(this.body.rotation);
    d.at.y += this.body.position.y;
    d.at.set(-d.at.x, d.at.y, -d.at.z).multiplyScalar(0.556 / HIP);

    const { a, moving, down, pre, beaten } = o;
    const g = this.grab;
    const kind = a?.kind ?? "";
    const wild = /^(dive|tackle|hurdle|stumble|swat|leap)$/.test(kind);
    // A passer has it in both hands at his shoulder until he takes off with it.
    const upField = o.mvy;
    const throws1 = this.throwsTo !== 0 && o.hasBall, on1 = upField * (this.throwsTo || 1);
    this.gone = (e.role === "QB" || throws1) && o.hasBall && (sim.phase === "live" || throws1) && (this.gone ? on1 > 2 : on1 > 4.6);
    const passer = (throws1 || (e.role === "QB" && e.side === "o" && o.hasBall && sim.phase === "live" && !pre)) && !this.gone;
    const throwing = kind === "throw";
    const fight = e.pose === "block" || e.pose === "rush";
    const set = pre && e.pose === "set" && !moving;
    let body = 0;
    let legs = 0;
    let arm = 0;
    if (throwing) body = legs = arm = 0;
    else if (wild || o.cele) body = legs = arm = 1;
    else if (kind) [body, legs, arm] = [moving ? 0.55 : 0.9, moving ? 0 : 0.7, 1];
    else if (set) body = legs = arm = 1;
    else if (fight) [body, arm] = [0.12, 0];
    else if (e.pose === "throw" || passer) body = arm = 0;
    else if (e.pose === "drop") arm = 1;
    if (g) {
      const off = g.kind === "jump" || g.kind === "dive" || g.kind === "toe";
      const k = clamp((g.t + CATCH_LEAD) / 0.12, 0, 1) * (1 - this.gather * 0.75);
      arm = Math.max(arm, k);
      if (off) body = legs = Math.max(body, k);
      else body = Math.max(body, k * 0.4);
    }
    const own = this.own;
    const free = 1 - this.ballArm;
    // A move with the ball has it in the right arm; turned over, in the left. If that isn't the arm it's in, that arm holds on.
    const withBall = !!own && /^(juke|spin|truck|stiff|stagger|hurdle|cue|dive|slide|tk|ly|ko[A-Z]|sack|ct|rbTake|qb|th)/.test(own.id);
    const fling = !!own && own.id.startsWith("th");
    const giving = own?.id === "qbHand" || !!own?.id.startsWith("qbPitch") || own?.id === "qbSnap" || (!!own && CRADLE.has(own.id));
    const holds = !!own && o.hasBall && !giving && !fling && own.id !== "clSpike" && (!withBall || own.flip === (this.ballArm === 1));
    // (Under one of the passer's own moves his pocket pose stays on: as the move lets go of him the ball is still up where it was.)
    const held = (!own || (passer && CRADLE.has(own.id))) && !down ? (passer ? { id: this.aiming && arcadeFootball() ? "pkAim" : this.pocket && arcadeFootball() ? this.pocket.hold : this.seed & 1 ? "pkHold1" : "pkHold2", flip: false } : this.held) : null;
    ath.base(held && isFootballMove(held.id) ? held.id : null, held?.flip, (this.seed % 89) / 89, 0.94 + (this.seed % 13) / 100);
    // (Arcade: a pair who are locked up keep the same time: one surges, the other gives.)
    if (arcadeFootball()) {
      if (this.lock && held && !own) ath.beat(((((o.clock * 30) / 56 + (this.pair % 17) / 17) * 56) / (lengthOf(held.id as FootballMove) * 30)) % 1);
      ath.quick = own ? 24 : 15;
    }
    const carry = (o.hasBall && !down && !passer && e.pose !== "throw" && !throwing && !own) || holds;
    // Off his feet: the fall is a real one, back or forward, and he stays where it leaves him.
    if (own) {
      // Made whole: nothing of the figure above goes into it.
      body = legs = arm = 0;
      const tk = this.taking;
      if (g && tk) {
        // Held to the ball until it is there, then it runs on by itself.
        const [t0, t1] = TUCK[tk.id]!;
        const f = CATCH_AT + g.t * 30;
        if (!tk.out) ath.seek(clamp(Math.min(f, CATCH_AT) / (lengthOf(own.id as FootballMove) * 30), 0, 1));
        if (g.t >= 0 && !tk.out) {
          tk.out = true;
          ath.runOut(0.24, WAIST_UP.has(tk.id));
        }
        this.gather = smooth((f - t0) / (t1 - t0));
      } else if (g) this.grab = null;
    } else if (down && !g) {
      if (ath.playing !== "fallB" && ath.playing !== "dive") {
        const back = this.fallDir > 0 || o.speed < 2;
        ath.play(back ? "fallB" : "dive", back ? 1.25 : 0.8, { from: back ? 0.16 : 0.1, to: back ? 0.98 : 0.94, hold: true, in: 0.1, mirror: (this.seed & 1) === 0 });
      }
      body = legs = arm = 0;
    } else if (throwing && a && !down) {
      // The throw is a real one: from beside his ear, through, and across his body.
      if (this.threw !== a) {
        this.threw = a;
        const from = a.v === "quick" ? 0.555 : a.v === "cannon" ? 0.49 : 0.525;
        ath.play("throw", a.v === "quick" ? 0.44 : 0.52, { from, to: 0.88, in: 0.05, out: 0.2, top: true });
      }
    } else if (held) {
      // Made whole too, and what he is doing with his hands comes after.
      body = legs = arm = 0;
      if (ath.playing) ath.release(0.2);
    } else if (passer) {
      // In the pocket: both hands on it, front shoulder down the field, the ball never quite still.
      if (ath.playing !== "throw") ath.play("throw", 1, { in: 0.2, hold: true, top: true });
      ath.seek(0.3 + 0.07 * Math.sin(o.clock * 2.6 + this.seed));
    } else if (ath.playing && !(ath.playing === "throw" && !o.hasBall && this.threw)) ath.release(ath.playing === "throw" ? 0.16 : 0.3);
    if (!throwing && ath.playing !== "throw") this.threw = null;
    if (carry) {
      // High and tight: elbow in, forearm under it, the hand over the point.
      const run = Math.min(1, o.speed / 6);
      const bob = Math.sin(this.stride * 2) * 0.05 * run;
      const put = (out: THREE.Quaternion, x: number, y: number, z: number) => out.copy(d.chest).multiply(_d3.setFromUnitVectors(_dn, _to.set(x, y, z).normalize()));
      const [i, x] = [this.ballArm, this.ballArm ? 1 : -1];
      // (Free football: a little out from his side, so that it can be seen from behind that he has it.)
      const wide = this.airy ? 1 : 0;
      put(d.arm[i]!, (-0.42 - 0.3 * wide) * x, -0.88 + 0.12 * wide, 0.02 + bob);
      put(d.fore[i]!, (0.3 - 0.42 * wide) * x, 0.42 + bob, 0.86);
      put(d.hand[i]!, 0.62 * x, 0.62, 0.48);
    }
    // Down in his stance: hips up, flat back, one hand in the grass.
    const three = set && this.big && !held;
    if (three) {
      d.at.set(0, 0.405, -0.1);
      d.hips.setFromAxisAngle(XA, 0.75);
      d.chest.setFromAxisAngle(XA, 1.28);
      d.head.setFromAxisAngle(XA, 0.12);
      for (const i of [0, 1] as const) {
        const out = (i ? -1 : 1) * 0.16;
        d.thigh[i]!.setFromEuler(_eu.set(-1.22 + (i ? 0.3 : 0), 0, out));
        d.shin[i]!.setFromEuler(_eu.set(0.62 + (i ? 0.35 : 0), 0, out * 0.3));
        d.foot[i]!.setFromEuler(_eu.set(i ? 0.5 : 0.12, (i ? -1 : 1) * 0.12, 0));
      }
      d.arm[0]!.setFromEuler(_eu.set(-0.05, 0, 0.2));
      d.fore[0]!.setFromEuler(_eu.set(-1.2, 0, -0.3));
      d.arm[1]!.setFromEuler(_eu.set(-0.12, 0, 0.05));
      d.fore[1]!.copy(d.arm[1]!);
      d.hand[1]!.copy(d.fore[1]!);
      d.hand[0]!.copy(d.fore[0]!);
      d.reach[1]!.set(-0.06, 0.075, 0.27);
    }
    d.reachK[1] = three ? 1 : 0;
    const ek = 1 - Math.exp(-o.dt * (own ? 26 : 14));
    d.body += (body - d.body) * ek;
    d.legs += (legs - d.legs) * ek;
    // (With a man after him he looks round himself: his way of running has it.)
    d.look = down || own || (o.hasBall && this.runs?.ways["goFull"] === "spLook") ? Math.max(0, d.look - o.dt * 6) : Math.min(0.75, d.look + o.dt * 4);
    for (const i of [0, 1] as const) d.arms[i] = d.arms[i]! + ((carry && i === this.ballArm ? 1 : arm) - d.arms[i]!) * ek;
    const H = TALL * this.size;
    // Speed as he feels it: forward, and to his left.
    const s = Math.sin(this.face);
    const c = Math.cos(this.face);
    const [mvx, mvy] = [o.mvx + this.aside[0], o.mvy + this.aside[1]];
    const vf = ((mvx * s + mvy * c) * 1) / H;
    const vl = ((-mvx * c + mvy * s) * 1) / H;
    const on = moving || Math.hypot(...this.aside) > 0.3 ? 1 : 0;
    const af = clamp((vf * on - this.vx) / Math.max(o.dt, 1e-3), -12, 12);
    const al = clamp((vl * on - this.vy) / Math.max(o.dt, 1e-3), -12, 12);
    this.vx += (vf * on - this.vx) * Math.min(1, o.dt * 10);
    this.vy += (vl * on - this.vy) * Math.min(1, o.dt * 10);
    // (Arcade: once it is blown dead he stands up, whatever he was doing.)
    const low = arcadeFootball() && sim.result ? false : fight || beaten || (e.side === "d" && !pre && o.speed < 4.5 && !down) || (set && e.side === "d");
    ath.move({ dt: o.dt, vf: vf * on, vl: vl * on, af: af * 0.8, al: al * 0.8, low, ball: false, snap: this.freshBody, clock: o.clock, seed: (this.seed % 97) / 97, turn: -turn(this.face, e.dir), rate: 12, from: this.from, arcade: arcadeFootball() ? (this.big ? "heavy" : "light") : null, ...(this.runs && o.hasBall ? { run: this.runs.ways } : passer && this.pocket ? { run: this.pocket.ways } : {}) });
    // (Also the frame after: he steps back on to the game's own ground.)
    ath.turning = !!own || this.wasOwn;
    this.wasOwn = !!own;
    // Free football: how high the game has him just now (yards), and his trunk going after the ball with his arms.
    const soles = ath.lift, tb = this.toBall;
    if (this.up > 0) (ath.lift = soles + this.up / H), (ath.grounded = true);
    // (The knee slide was drawn on bare bones: with the big shoes on he was propped on his toes, his knees a hand's width over the grass.)
    else if (arcadeFootball() && this.doing === "clKneeSlide") ath.lift = soles - KNEELS * smooth((0.4 - ath.hipsUp) / 0.1);
    const [lean, round] = tb ? tb.trunk : [0, 0], soon = 1 - Math.exp(-o.dt * 11);
    if (tb || ath.tip[0] || ath.tip[1]) for (const [i, x] of [lean, round].entries()) ath.tip[i] = Math.abs(ath.tip[i]! - x) < 0.002 ? x : ath.tip[i]! + (x - ath.tip[i]!) * soon;
    ath.finish(d, o.dt, this.freshBody);
    ath.lift = soles;
    if (this.up > 0) ath.grounded = false;
    ath.seams = this.airy;
    // (Free football. What the rules lift him by and what the drawing rises by come together: no body goes up or down faster than this.)
    if (this.airy) {
      const hip = ath.bones[0]!, y = hip.position.y, most = 9.4 * Math.max(o.dt, 1 / 120);
      if (this.hipWas !== null && !this.freshBody && Math.abs(y - this.hipWas) > most) {
        hip.position.y = this.hipWas + Math.sign(y - this.hipWas) * most;
        ath.root.updateMatrixWorld(true);
      }
      this.hipWas = hip.position.y;
    } else this.hipWas = null;
    const wasFresh = this.freshBody;
    this.freshBody = false;
    // The ball, and his hands on it. Tucked: along the inside of his forearm, against his ribs. Passing: between his
    // palms, or on the throwing hand once it starts forward. Catching: between his hands, then both bring it in.
    // His shadow is under him, wherever a move has taken him.
    ath.bones[0]!.getWorldPosition(_b1);
    [this.shadow.position.x, this.shadow.position.z] = [_b1.x + 0.12, _b1.z + 0.1];
    const R = BALL_R;
    // (Free football: his hands to the ball, and all of it at the speed of arms; everything below, the ball too, goes by where they are then.)
    if (this.airy) {
      if (tb || this.arms[0].k || this.arms[1].k || this.eyesOn > 0 || this.gaze[1].w < 0.9999) this.goForIt(tb, R, o.dt);
      ath.steady(o.dt, this.arms[0].k || this.arms[1].k ? 15 : own ? 12 : 9, [wasFresh, wasFresh]);
    }
    const tk = this.taking;
    const lone = tk && own?.flip ? 0 : 1;
    const both = tk ? !ONE_HAND.has(tk.id) : !(g?.kind === "onehand" || (this.catchStyle === "show" && (g?.kind === "hands" || g?.kind === "stride")));
    ath.bones[BI.chest]!.getWorldQuaternion(_bq);
    ath.palm(1, _b1, _b2);
    if ((passer && !own) || throwing || fling || (giving && o.hasBall)) {
      const go = throwing || fling || own?.id === "qbHand" || (!!own && PALM.has(own.id)) ? 1 : 0;
      ath.palm(0, _b3);
      this.hand.copy(_b1).lerp(_b3, 0.5);
      if (go) this.hand.copy(_b1).addScaledVector(_b2, R);
      else {
        ath.hug(1, this.hand, R, 1);
        ath.hug(0, this.hand, R, 1);
      }
      // Point up and out over the front shoulder; level and down the field on the way through.
      _b2.copy(_b3).sub(_b1);
      _b3.set(go ? 0 : 0.35, go ? 0.25 : 0.8, go ? 1 : 0.5).applyQuaternion(go ? this.root.getWorldQuaternion(_d3).multiply(ABOUT) : _bq);
      if (!go && _b2.lengthSq() > 1e-6) _b3.addScaledVector(_b2.normalize(), -_b3.dot(_b2));
      this.ballTurn.setFromUnitVectors(ZA, _b3.normalize());
    } else {
      const right = this.ballArm === 1;
      const elbow = ath.bones[right ? BI.foren : BI.forep]!.getWorldPosition(_b3);
      const wrist = ath.bones[right ? BI.handn : BI.handp]!.getWorldPosition(this.other);
      const along = _b2.copy(wrist).sub(elbow).normalize();
      // In from the forearm, toward him.
      const inn = _b4.set(right ? 0.75 : -0.75, 0.7, 0).applyQuaternion(_bq);
      inn.addScaledVector(along, -inn.dot(along)).normalize();
      this.hand.copy(elbow).lerp(wrist, 0.72).addScaledVector(inn, R + 0.02 * H);
      if (this.swap) {
        const u = (this.swap.t += o.dt / 0.2), k = u * u * (3 - 2 * u);
        if (u >= 1 || !o.hasBall) this.swap = null;
        else this.hand.lerp(this.root.localToWorld(_b4.copy(this.swap.from)), 1 - k).add(_b4.set(0, 0, Math.sin(Math.PI * u) * 0.13).applyQuaternion(this.root.getWorldQuaternion(_bq)));
      }
      this.ballTurn.setFromUnitVectors(ZA, along);
    }
    ath.palm(lone, this.hands, _b2);
    if (both) this.hands.add(ath.palm((1 - lone) as 0 | 1, this.other)).multiplyScalar(0.5);
    else this.hands.addScaledVector(_b2, R);
    // Off his hands, up, and back into them.
    if (tk?.bob && g && g.t > 0.03 && g.t < 0.3) this.hands.y += Math.sin(((g.t - 0.03) / 0.27) * Math.PI) * 0.1 * H;
    let grab = 0;
    if (g && !down) {
      // Both hands on it from when it lands in them until it is put away.
      const on = clamp((g.t + 0.1) / 0.1, 0, 1);
      this.inward(_b1);
      const off = clamp((1 - this.gather) / 0.25, 0, 1);
      const last = this.ballArm;
      if (both) ath.hug(free as 0 | 1, _b1, R, on * (o.hasBall ? off : 1 - this.gather));
      if (both) ath.hug(last, _b1, R, on * (1 - this.gather));
      else ath.hug(lone, _b1, R, on * (1 - this.gather));
      grab = on;
    }
    // The small things: a hand on the man he is chasing, a stiff arm, the ball stretched out, a hand up for it.
    if (this.want) this.wantWas = this.want;
    // (He lets go, his hands don't vanish off a man.)
    const w = this.want ?? (this.wantK > 0.02 ? this.wantWas : null);
    this.wantK += ((w && !own && !down && (!fight || w.kind === "pads") && this.want && !(g && g.t > -0.2) ? w.k : 0) - this.wantK) * (1 - Math.exp(-o.dt * (this.want && !arcadeFootball() ? 9 : 6)));
    if (w && this.wantK > 0.02) {
      const at = _b1.copy(this.wantK < 0.12 ? this.wantAt.set(w.x, w.y, w.z) : this.wantAt.lerp(_b2.set(w.x, w.y, w.z), 1 - Math.exp(-o.dt * 22)));
      if (w.kind === "wave") ath.stretch(w.arm, at.set(0, 0, 0).applyMatrix4(this.root.matrixWorld).add(_b2.set(0, 1.32 * H + Math.sin(o.clock * 9) * 0.05 * H, 0)).add(_b3.set(w.arm ? -0.1 : 0.1, 0, 0.08).multiplyScalar(-H).applyQuaternion(this.root.quaternion)), this.wantK);
      else if (w.kind === "pads") {
        // Inside his shoulders, a hand on each side of the numbers.
        const reach = _b2.set(Math.cos(this.face), 0, Math.sin(this.face)).multiplyScalar((w.arm ? 0.1 : 0.068) * H);
        for (const i of [0, 1] as const) ath.stretch(i, _b3.copy(at).addScaledVector(reach, i ? 1 : -1), this.wantK);
      } else if (w.kind === "stiff") ath.stretch(w.arm, at, this.wantK);
      else for (const i of [0, 1] as const) if (i === w.arm || w.kind === "both") ath.stretch(i, at, this.wantK * (i === w.arm ? 1 : 0.8));
    }
    // Going down with it near the marker or the line: he puts the ball as far out in front of him as he can.
    if (o.hasBall && ((own?.id === "dive1" && ath.through > 0.16) || (own?.id === "tkOver" && ath.through > 0.2))) {
      // Laid out for it: the ball in his palm, not his elbow.
      const s = own.flip ? 0 : 1;
      ath.palm(s, this.hand, _b2);
      this.hand.addScaledVector(_b2, R * 0.8 * ath.inMove);
      ath.root.getWorldQuaternion(_bq);
      this.ballTurn.setFromUnitVectors(ZA, _b3.set(0, 0, 1).applyQuaternion(_bq));
    } else if (o.hasBall && this.lunge && !own && (down || kind === "dive")) {
      ath.root.getWorldQuaternion(_bq);
      _b1.set(-0.06, 0, 0.5).multiplyScalar(H).applyQuaternion(_bq).add(ath.bones[BI.chest]!.getWorldPosition(_b2));
      _b1.y = Math.max(0.12 * H, _b1.y * 0.8);
      ath.stretch(this.ballArm, _b1, 1);
      ath.palm(this.ballArm, this.hand);
      this.ballTurn.setFromUnitVectors(ZA, _b3.set(0, 0, 1).applyQuaternion(_bq));
    }
    // (Not with his hands on the ball: they stay on it.)
    const held2 = (i: 0 | 1) => wasFresh || !!g || !!tk || (o.hasBall && (passer || fling || giving || i === this.ballArm));
    // (Once more, for the hands that were put on it since: a hold that ends is let go of from where it was.)
    if (this.airy) ath.steady(o.dt, 10, [wasFresh, wasFresh]);
    if (arcadeFootball() && !this.airy) ath.steady(o.dt, !own ? 7.5 : /^(th|sw|cl|kk|rl)/.test(own.id) ? 17 : 12, [held2(0), held2(1)]);
    const e2 = 1 - Math.exp(-o.dt * 16);
    const has = carry || (!!own && o.hasBall);
    for (const i of [0, 1] as const) {
      const hold = has && i === this.ballArm ? 0.75 : passer ? (i ? 0.55 : 0.5) : throwing ? (i ? 0.3 : 0) : grab * 0.6 * (i === this.ballArm ? 1 : 1 - this.gather);
      ath.grip[i] = ath.grip[i]! + (hold - ath.grip[i]!) * e2;
    }
  }
  private freshBody = true;
  /** Free football (in-the-air.ts, air-men.ts): how high his feet are off the grass (yards), and where his hands go, set anew every frame by whoever has a say in it.
   *  Null: his arms are the drawing's. */
  up = 0;
  /** He is in a down of free football. */
  airy = false;
  /** How his body follows his legs in a tight feel (feel.ts); null: as ever. */
  taut: Look | null = null;
  private hipWas: number | null = null;
  private eyesOn = 0;
  private readonly gaze = [new THREE.Quaternion(), new THREE.Quaternion()] as const;
  private seenAt: readonly [number, number, number] | null = null;
  toBall: ToBall | null = null;
  owes: readonly [number, number] = [0, 0];
  /** His shoulders (left, right) and chest as they were drawn last (scene). */
  joints(): { shoulders: [[number, number, number], [number, number, number]]; chest: [number, number, number] } {
    const at = (b: number): [number, number, number] => (this.ath ? this.ath.bones[b]!.getWorldPosition(_b1) : _b1.copy(this.root.position).setY(0.8 * this.tall)).toArray() as [number, number, number];
    return { shoulders: [at(BI.armp), at(BI.armn)], chest: at(BI.chest) };
  }
  /** Which arm he has it in from now on (0 left, 1 right). */
  tuck(s: 0 | 1) {
    // (From one arm into the other it goes across in front of his chest, and isn't simply there.)
    if (s !== this.ballArm && this.ath && this.gather > 0.95) this.swap = { t: 0, from: this.root.worldToLocal(this.hand.clone()) };
    this.ballArm = s;
  }
  private swap: { t: number; from: THREE.Vector3 } | null = null;
  /** Which foot is down: 1 the left, 2 the right, 3 both, 0 none. */
  footing() {
    return this.ath?.feet ?? 0;
  }
  /** Where the ball is on its way from his hands to his arm. Free football: past the outside of his shoulder, where it is seen from behind, and not in front of his chest. */
  inward(out: THREE.Vector3) {
    out.copy(this.hands).lerp(this.hand, this.gather);
    if (!this.airy) return out;
    const by = Math.sin(Math.PI * this.gather) * 0.15 * this.tall * (this.ballArm ? 1 : -1);
    out.x += Math.cos(this.face) * by;
    out.z += Math.sin(this.face) * by;
    return out;
  }
  /** The middle of a ball in his hands as they are drawn: between his palms, or on the one that has it. */
  inPalms(one: 0 | 1 | null, aim: readonly [number, number, number]): [number, number, number] {
    const ath = this.ath;
    if (!ath) return [aim[0], aim[1], aim[2]];
    const R = BALL_R, on = ([0, 1] as const).map((s) => (ath.palm(s, _b1, _b2), _b1.clone().addScaledVector(_b2, R * 0.85)));
    if (one !== null) return on[one]!.toArray();
    _b3.set(aim[0], aim[1], aim[2]);
    // (Hands that are still apart: it is on the nearer one, and comes between them as they close.)
    const apart = clamp((on[0]!.distanceTo(on[1]!) - 0.6 * R) / (1.6 * R), 0, 1), left = clamp(0.5 + (on[1]!.distanceTo(_b3) - on[0]!.distanceTo(_b3)) / (0.7 * R), 0, 1);
    return on[1]!.clone().lerp(on[0]!, 0.5 + (left - 0.5) * apart).toArray();
  }
  /** His hips as they are seen (scene). */
  middle(out: THREE.Vector3) {
    return this.ath ? this.ath.bones[BI.hips]!.getWorldPosition(out) : out.copy(this.root.position);
  }
  /** Where the ball is that he has: in his hands, or on its way to his arm. */
  ballAt(): [number, number, number] {
    return this.inward(new THREE.Vector3()).toArray();
  }
  private arms = [new Arm(), new Arm()] as const;
  private faced = 0;
  /** His hands to a point, laid over whatever he is doing, at the speed of an arm; and his eyes on it. */
  private goForIt(to: ToBall | null, r: number, dt: number) {
    const ath = this.ath!;
    // (His head turns to it and away again; it is never there at once.)
    this.eyesOn += clamp((to?.eyes ?? 0) - this.eyesOn, -dt / 0.2, dt / 0.2);
    if (to && to.eyes > 0.01) this.seenAt = to.look;
    if (this.seenAt && (this.eyesOn > 0.01 || this.gaze[1].w < 0.9999)) {
      const look = this.seenAt, eyes = this.eyesOn * this.eyesOn * (3 - 2 * this.eyesOn);
      // (Neck and head share it, and no neck goes further than a neck.)
      for (const [b, w] of [[BI.neck, 0.45], [BI.head, 1]] as const) {
        const q = ath.bones[b]!;
        q.getWorldPosition(_b1);
        _b2.set(look[0], look[1], look[2]).sub(_b1).normalize();
        q.getWorldQuaternion(_bq);
        _b3.set(0, 0, 1).applyQuaternion(_bq);
        _d3.setFromUnitVectors(_b3, _b2);
        const a = 2 * Math.acos(Math.min(1, Math.abs(_d3.w)));
        // (Far round for one that comes over his shoulder; and no quicker than a head turns.)
        _d1.identity().slerp(_d3, Math.min(1, 1 / Math.max(a, 0.01)) * w * eyes);
        q.parent!.getWorldQuaternion(_d2);
        q.quaternion.premultiply(_d3.copy(_d2).invert().multiply(_d1).multiply(_d2));
        q.updateWorldMatrix(false, true);
      }
    }
    else for (const g of this.gaze) g.identity();
    const face = this.root.rotation.y, round = turn(this.faced, face);
    this.faced = face;
    for (const s of [0, 1] as const) {
      const sh = ath.bones[s ? BI.armn : BI.armp]!.getWorldPosition(_b1);
      const own = to?.other?.s === s ? to.other : null, at = own?.at ?? to?.at;
      const go = this.arms[s].step(at ? [at[0] - sh.x, at[1] - sh.y, at[2] - sh.z] : null, own?.k ?? to?.k[s] ?? 0, dt, round, to?.into);
      if (!go) continue;
      _b2.set(go[0], go[1], go[2]).add(sh);
      ath.stretch(s, _b3.copy(_b2), this.arms[s].k);
      ath.hug(s, _b2, r, this.arms[s].k * (own?.palm ?? to?.palm ?? 0.3));
    }
  }
  /** What his hands are after this frame (scene), set by the stage: the runner he is chasing, the tackler he is holding off, a pass. */
  want: { kind: "one" | "both" | "stiff" | "wave" | "pads"; arm: 0 | 1; x: number; y: number; z: number; k: number } | null = null;
  private wantK = 0;
  private wantWas: Rig["want"] = null;
  private wantAt = new THREE.Vector3();
  /** A yard or two matters: he reaches the ball out as he goes down. */
  lunge = false;
  /** The quarterback has tucked it and gone; the throw he is in the middle of. */
  private gone = false;
  private threw: Rig["act"] = null;
  /** How he has the ball turned, and how much of its flying size it is (it's drawn big in the air so it can be seen). */
  readonly ballTurn = new THREE.Quaternion();

  /** Top of the helmet in world space (for name tags). */
  headTop(out: THREE.Vector3) {
    return out.set(0, 0.2, 0).applyMatrix4((this.hold["head"] ?? this.head).matrixWorld);
  }

  dispose() {
    this.undress?.();
    for (const o of this.hairOwn) o.dispose();
    this.man?.dispose();
    this.map.dispose();
    this.mat.dispose();
    this.skeleton?.dispose();
    (this.ath?.root.children.find((o) => (o as THREE.SkinnedMesh).isSkinnedMesh) as THREE.SkinnedMesh | undefined)?.skeleton.dispose();
  }
}

// ---------------------------------------------------------------- lines on the grass

/** Flat ribbons on the turf (routes, the line of scrimmage, your assignment): one mesh rebuilt each frame. */
class Ribbons {
  mesh: THREE.Mesh;
  private pos: Float32Array;
  private col: Float32Array;
  private n = 0;
  private geo = new THREE.BufferGeometry();
  private tmp = new THREE.Color();
  constructor(private max = 900) {
    this.pos = new Float32Array(max * 18);
    this.col = new Float32Array(max * 24);
    this.geo.setAttribute("position", new THREE.BufferAttribute(this.pos, 3));
    this.geo.setAttribute("color", new THREE.BufferAttribute(this.col, 4));
    this.mesh = new THREE.Mesh(this.geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
  }
  begin() {
    this.n = 0;
  }
  private quad(ax: number, az: number, bx: number, bz: number, cx: number, cz: number, dx: number, dz: number, color: number, alpha: number, y = 0.05) {
    if (this.n >= this.max) return;
    const p = this.pos;
    const o = this.n * 18;
    const pts = [ax, az, bx, bz, cx, cz, ax, az, cx, cz, dx, dz];
    for (let i = 0; i < 6; i++) {
      p[o + i * 3] = pts[i * 2] as number;
      p[o + i * 3 + 1] = y;
      p[o + i * 3 + 2] = pts[i * 2 + 1] as number;
    }
    this.tmp.setHex(color, THREE.SRGBColorSpace);
    const c = this.col;
    const co = this.n * 24;
    for (let i = 0; i < 6; i++) {
      c[co + i * 4] = this.tmp.r;
      c[co + i * 4 + 1] = this.tmp.g;
      c[co + i * 4 + 2] = this.tmp.b;
      c[co + i * 4 + 3] = alpha;
    }
    this.n++;
  }
  /** A straight piece from one world point to another (x, y in yards). */
  seg(x0: number, y0: number, x1: number, y1: number, w: number, color: number, alpha = 1) {
    const ax = x0 - HALF;
    const az = -y0;
    const bx = x1 - HALF;
    const bz = -y1;
    const len = Math.hypot(bx - ax, bz - az) || 1;
    const nx = (-(bz - az) / len) * w * 0.5;
    const nz = ((bx - ax) / len) * w * 0.5;
    this.quad(ax - nx, az - nz, ax + nx, az + nz, bx + nx, bz + nz, bx - nx, bz - nz, color, alpha);
  }
  path(pts: [number, number][], w: number, color: number, alpha = 1, dash = 0) {
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1] as [number, number];
      const [x1, y1] = pts[i] as [number, number];
      if (!dash) {
        this.seg(x0, y0, x1, y1, w, color, alpha);
        continue;
      }
      const len = Math.hypot(x1 - x0, y1 - y0);
      for (let d = 0; d < len; d += dash * 2) {
        const a = d / len;
        const b = Math.min(1, (d + dash) / len);
        this.seg(x0 + (x1 - x0) * a, y0 + (y1 - y0) * a, x0 + (x1 - x0) * b, y0 + (y1 - y0) * b, w, color, alpha);
      }
    }
  }
  arrow(x0: number, y0: number, x1: number, y1: number, size: number, color: number, alpha = 1) {
    const len = Math.hypot(x1 - x0, y1 - y0) || 1;
    const ux = (x1 - x0) / len;
    const uy = (y1 - y0) / len;
    const tx = x1 + ux * size;
    const ty = y1 + uy * size;
    const lx = x1 - uy * size * 0.7;
    const ly = y1 + ux * size * 0.7;
    const rx = x1 + uy * size * 0.7;
    const ry = y1 - ux * size * 0.7;
    this.quad(lx - HALF, -ly, tx - HALF, -ty, tx - HALF, -ty, rx - HALF, -ry, color, alpha);
  }
  end() {
    this.geo.setDrawRange(0, this.n * 6);
    (this.geo.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
    (this.geo.getAttribute("color") as THREE.BufferAttribute).needsUpdate = true;
  }
  dispose() {
    this.geo.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}

/** Glowing points in the air: the ball's trail, sparks off a big hit, pyro and fireworks. One draw call. */
class Sparks {
  points: THREE.Points;
  private N = 900;
  private pos: Float32Array;
  private col: Float32Array;
  private vel: Float32Array;
  private life: Float32Array;
  private max: Float32Array;
  private grav: Float32Array;
  private base: Float32Array;
  private next = 0;
  private tmp = new THREE.Color();
  constructor() {
    this.pos = new Float32Array(this.N * 3).fill(-9999);
    this.col = new Float32Array(this.N * 3);
    this.base = new Float32Array(this.N * 3);
    this.vel = new Float32Array(this.N * 3);
    this.life = new Float32Array(this.N);
    this.max = new Float32Array(this.N).fill(1);
    this.grav = new Float32Array(this.N);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(this.col, 3));
    const [cv, c] = canvasOf(64, 64);
    const gr = c.createRadialGradient(32, 32, 1, 32, 32, 32);
    gr.addColorStop(0, "rgba(255,255,255,1)");
    gr.addColorStop(0.3, "rgba(255,255,255,0.5)");
    gr.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = gr;
    c.fillRect(0, 0, 64, 64);
    this.points = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.85, map: texOf(cv, 1), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, fog: false }));
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
  }
  emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, color: number, life: number, grav: number) {
    const i = this.next;
    this.next = (this.next + 1) % this.N;
    this.pos.set([x, y, z], i * 3);
    this.vel.set([vx, vy, vz], i * 3);
    this.tmp.setHex(color, THREE.SRGBColorSpace);
    this.base.set([this.tmp.r, this.tmp.g, this.tmp.b], i * 3);
    this.life[i] = this.max[i] = life;
    this.grav[i] = grav;
  }
  /** A ball of sparks thrown out in every direction. */
  burst(x: number, y: number, z: number, count: number, speed: number, color: number, life: number, grav: number) {
    for (let k = 0; k < count; k++) {
      const a = hash(k, this.next + 3) * Math.PI * 2;
      const u = hash(k + 31, this.next + 7) * 2 - 1;
      const r = Math.sqrt(1 - u * u);
      const sp = speed * (0.45 + hash(k + 5, this.next) * 0.75);
      this.emit(x, y, z, Math.cos(a) * r * sp, u * sp, Math.sin(a) * r * sp, color, life * (0.6 + hash(k, 9) * 0.6), grav);
    }
  }
  step(dt: number) {
    for (let i = 0; i < this.N; i++) {
      const l = this.life[i] as number;
      if (l <= 0) continue;
      const nl = l - dt;
      this.life[i] = nl;
      const o = i * 3;
      if (nl <= 0) {
        this.pos[o + 1] = -9999;
        continue;
      }
      this.vel[o + 1] = (this.vel[o + 1] as number) - (this.grav[i] as number) * dt;
      const drag = 1 - Math.min(0.9, dt * 1.6);
      for (let k = 0; k < 3; k++) {
        this.vel[o + k] = (this.vel[o + k] as number) * drag;
        this.pos[o + k] = (this.pos[o + k] as number) + (this.vel[o + k] as number) * dt;
      }
      const f = Math.min(1, (nl / (this.max[i] as number)) * 1.6);
      for (let k = 0; k < 3; k++) this.col[o + k] = (this.base[o + k] as number) * f;
    }
    (this.points.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
    (this.points.geometry.getAttribute("color") as THREE.BufferAttribute).needsUpdate = true;
  }
}

// ---------------------------------------------------------------- the stage

/** What free football is played with. */
const NOTHING_OWED = [0, 0] as const;
const AIR_PACKS = ["nfl-air", "nfl-catches", "nfl-dive", "nfl-land", "nfl-two", "nfl-defend", "nfl-coverage", "nfl-cut", "nfl-high"] as const;
/** What a man who was still getting up makes up on the rules, yards a second. */
const CATCHES = 6;
/** Those of ONE ON ONE (feels B and C): mossed, brought down, over the line. In A nobody asks for them. */
const ONE_PACKS = ["nfl-jukes", "nfl-jukes2", "nfl-moss", "nfl-lay", "nfl-tackles", "nfl-over", "nfl-stars", "nfl-runs", "nfl-cheer"] as const;
/** What the man with the ball does, if the rules say it (ONE ON ONE, TWO ON TWO). */
/** Yards he still has to the goal line he runs for (99: the rules don't say). */
/**
 * How much room a man takes, said beforehand. three.js wants it once for every man, only to put them in order from near to far (nobody is left out of the picture by it), and worked it out by moving
 * every point of his body with every bone: with 22 new men a good quarter of the long pictures between a kick and the next call.
 */
function knownSize(of: THREE.Object3D, tall: number) {
  of.traverse((o) => void ((o as THREE.SkinnedMesh).isSkinnedMesh && ((o as THREE.SkinnedMesh).boundingSphere ??= new THREE.Sphere(new THREE.Vector3(0, tall / 2, 0), tall))));
}
const toGoal = (sim: PlaySim, id: string): number => {
  const s = sim as unknown as { goal?: number; goesFor?: 1 | -1 }, m = sim.free?.men.find((x) => x.id === id);
  return m && typeof s.goal === "number" ? (s.goal - m.y) * (s.goesFor ?? 1) : 99;
};
/** The men against him; two of them in TWO ON TWO, of whom the rules of the ball only know the one it is about. */
const cornersOf = (sim: PlaySim) => (sim as unknown as { corners?: readonly { id: string; x: number; y: number; vx: number; vy: number }[] }).corners ?? [];
const moveOf = (sim: PlaySim) => (sim as { move?: RunMove | null }).move ?? null;
export class Stage {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(60, 0.5, 0.5, 600);
  private fieldGroup = new THREE.Group();
  private fieldMat: THREE.MeshStandardMaterial;
  private stadium!: Stadium;
  private hype = 0;
  private sun: THREE.DirectionalLight;
  /** How much of the picture this phone can carry (pace.ts), and what draws the last of it (look3d.ts). */
  private pace: Pace;
  /** The level it is drawn at, and what of a new one is still to be done (first the size, a picture later the shadows), since how long. */
  private level = 0;
  private owed = 0;
  private crawl = new Crawl();
  private held = 0;
  private look: Finish;
  private turfs: THREE.MeshStandardMaterial[] = [];
  /** 0 to 1: how far into a close-up the lens is, and how far away the man in it stands. */
  private near = 0;
  private drawn = 0;
  private dpr = 2;
  private kitKey = "";
  private sim: PlaySim | null = null;
  private rigs = new Map<string, Rig>();
  /** The players' real bodies had arrived when these were made. */
  private real = 0;
  private rigGroup = new THREE.Group();
  private mats: { a: TeamMats; b: TeamMats } | null = null;
  private shadowMat: THREE.MeshBasicMaterial;
  private visor = new THREE.MeshStandardMaterial({ color: 0x0a0d14, roughness: 0.08, metalness: 0.85, envMapIntensity: 1.6 });
  /** The padding inside a helmet. */
  private lining = new THREE.MeshLambertMaterial({ color: 0x0c0e12, side: THREE.BackSide });
  private bump = clothBump();
  private sparks: Pick<Sparks, "points" | "emit" | "burst" | "step">;
  /** The arcade look's field, stands, rings and sparks, in place of the plain ones (null = the plain ones). */
  private arena: Arena | null = null;
  /** The Park field it was built on ("" = the stadium): a stage is only handed on to a game on the same one. */
  field = "";
  /** For overlay3d.ts: the stage throws its own dust and confetti. */
  get arcade() {
    return !!this.arena;
  }
  private rimLight: THREE.DirectionalLight;
  private hemi: THREE.HemisphereLight;
  private flash = 0;
  private rush = 0;
  /** Players who are heating up (a star's ability just fired): seconds of flames left. */
  private hot = new Map<string, number>();
  private waves: { x: number; y: number; t: number; col: number }[] = [];
  private flashColor = new THREE.Color(0xffffff);
  private show: { t: number; x: number; y: number; n: number } | null = null;
  private ball: THREE.Group;
  private ballShadow: THREE.Mesh;
  private ribbons: Pick<Ribbons, "mesh" | "begin" | "seg" | "path" | "arrow" | "end" | "dispose">;
  private rings: THREE.Mesh[] = [];
  private ringN = 0;
  private w = 390;
  private h = 700;
  private cam = { fx: HALF, fy: 0, back: 26, height: 18, ahead: 12, lift: 0, side: 1, set: false, orbit: 0, round: false, pan: 0.55, lookUp: 0 };
  private v = new THREE.Vector3();
  private v2 = new THREE.Vector3();
  private ray = new THREE.Raycaster();
  private ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private spin = 0;
  /** The chain crew's two markers on the sideline, and the officials. They follow the line of scrimmage, not the play. */
  private sticks: THREE.Group[] = [];
  private refs: THREE.Group[] = [];
  /** Defenders who really went to the ground this down (a dive that missed, a tackle made). */
  private laid = new Set<string>();
  ok = true;

  constructor(canvas: HTMLCanvasElement) {
    void loadHero(2, true).catch(() => undefined);
    void loadHero(1, true).catch(() => undefined);
    packsSoon("nfl");
    if (parkField()) void Promise.all([want("nfl-park"), want("nfl-wild"), want("nfl-fpark")]);
    void loadAthletes("nfl").catch(() => void setTimeout(() => void loadAthletes("nfl").catch(() => undefined), 4000));
    // (No smooth edges asked of the page itself: the picture is drawn off to one side first, where it has its own.)
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, depth: false, preserveDrawingBuffer: !!(globalThis as { __KEEP?: boolean }).__KEEP, alpha: false, powerPreference: "high-performance" });
    this.renderer.setClearColor(0x05070d);
    canvas.addEventListener("webglcontextlost", paintBack);
    canvas.addEventListener("webglcontextlost", () => this.recovers && this.chipGone());
    canvas.addEventListener("webglcontextrestored", () => this.recovers && (this.scene.environment = nightRoom(this.renderer)));
    this.renderer.info.autoReset = false;
    // (For checking a level: scripts/athlete/football/look.ts.)
    const set = (globalThis as { __LOOK?: number }).__LOOK;
    this.pace = new Pace(set ?? savedTier());
    this.level = this.pace.level;
    this.look = new Finish(this.renderer, this.tier);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene.fog = new THREE.Fog(0x0a1020, 150, 420);
    // Night game: cool light from the sky and the stands, warm white floodlights from two sides.
    this.hemi = new THREE.HemisphereLight(0xb9caf5, 0x3a4a2c, 0.62);
    this.scene.add(this.hemi);
    // A cold light from past the play, so helmets and shoulders get a bright edge against the grass.
    this.rimLight = new THREE.DirectionalLight(0x9fc4ff, 1.0);
    this.scene.add(this.rimLight);
    this.scene.add(this.rimLight.target);
    // Something for shiny helmets and visors to reflect.
    this.scene.environment = nightRoom(this.renderer);
    this.scene.environmentIntensity = 0.42;
    const sun = new THREE.DirectionalLight(0xffefd2, 3.1);
    sun.shadow.camera.left = -30;
    sun.shadow.camera.right = 30;
    sun.shadow.camera.top = 30;
    sun.shadow.camera.bottom = -30;
    sun.shadow.camera.near = 20;
    sun.shadow.camera.far = 160;
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.04;
    sun.shadow.camera.updateProjectionMatrix();
    this.renderer.shadowMap.autoUpdate = false;
    this.sun = sun;
    this.shade();
    this.scene.add(sun);
    this.scene.add(sun.target);
    const fill = new THREE.DirectionalLight(0xb7ccff, 0.8);
    fill.position.set(60, 45, -40);
    this.scene.add(fill);

    this.fieldMat = this.turf(null);
    this.shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex(), transparent: true, depthWrite: false });
    this.scene.add(this.fieldGroup);
    const park = parkField();
    this.field = fieldKey();
    if (arcade && arcadeOn()) {
      // (A Park field has the stadium's names and calls; it lays its near goal line at 0, the game's is at `from`.)
      const Field = park && parkFields ? (parkFields.ownArena(park.id, { len: park.len, wid: FIELD_W, from: park.from }, park.lite, { fence: true }) as unknown as typeof arcade.Arena) : arcade.Arena;
      this.arena = new Field();
      this.stadium = this.arena.stadium;
      this.fieldGroup.add(this.stadium.group);
      this.scene.add(this.arena.over);
    } else this.buildStadium();
    this.ribbons = this.arena?.ribbons ?? new Ribbons();
    this.scene.add(this.ribbons.mesh);
    this.scene.add(this.rigGroup);
    if (this.arena) ({ sticks: this.sticks, refs: this.refs } = this.arena.crewOf());
    else this.buildCrew();
    this.sparks = this.arena?.sparks ?? new Sparks();
    this.scene.add(this.sparks.points);

    // The ball: a brown spindle with white stripes.
    this.ball = new THREE.Group();
    const profile = Array.from({ length: 25 }, (_, i) => {
      const u = (i / 24) * 2 - 1;
      return new THREE.Vector2(0.158 * Math.pow(Math.max(0, 1 - u * u), 0.72) + 0.001, u * 0.285);
    });
    const leather = new THREE.LatheGeometry(profile, 32);
    leather.rotateX(Math.PI / 2);
    this.ball.add(new THREE.Mesh(leather, pbr("leather", { color: 0x7d3c1a, roughness: 0.95, envMapIntensity: 1 }, [9, 7], 0.8)));
    for (const z of [-0.165, 0.165]) {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.119, 0.124, 0.022, 32, 1, true), new THREE.MeshStandardMaterial({ color: 0xe9e8e2, roughness: 0.55, side: THREE.DoubleSide }));
      band.rotation.x = z > 0 ? Math.PI / 2 : -Math.PI / 2;
      band.position.z = z;
      this.ball.add(band);
    }
    const white = new THREE.MeshStandardMaterial({ color: 0xefeee8, roughness: 0.6 });
    const seam = new THREE.Mesh(bevel(0.013, 0.014, 0.17, 0.005), white);
    seam.position.y = 0.157;
    this.ball.add(seam);
    for (let i = -3; i <= 3; i++) {
      const lace = new THREE.Mesh(new THREE.CapsuleGeometry(0.0062, 0.044, 3, 8).rotateZ(Math.PI / 2), white);
      lace.position.set(0, 0.159, i * 0.025);
      this.ball.add(lace);
    }
    this.ball.scale.setScalar(PS * 0.98);
    this.scene.add(this.ball);
    this.ballShadow = new THREE.Mesh(G().shadow, this.shadowMat);
    this.ballShadow.rotation.x = -Math.PI / 2;
    this.ballShadow.renderOrder = 1;
    this.scene.add(this.ballShadow);
  }

  /** Everything that never moves: turf, aprons, walls, stands, lights, goalposts. Positions are absolute yards (0 = own goal line). */
  private buildStadium() {
    const fg = this.fieldGroup;
    const turf = new THREE.Mesh(new THREE.PlaneGeometry(FIELD_W, 120), this.fieldMat);
    turf.rotation.x = -Math.PI / 2;
    turf.position.set(0, 0, -50);
    turf.receiveShadow = true;
    // (Nearest first: players, then the field, then what's round and under it, so nothing is worked out only to be covered.)
    turf.renderOrder = 1;
    fg.add(turf);
    // The apron around the field, then the concrete out to the walls.
    const apron = new THREE.Mesh(new THREE.PlaneGeometry(FIELD_W + 20, 142), this.turf(null, 0x34552b));
    // The wide white border every stadium has outside the lines.
    const border = new THREE.Mesh(new THREE.PlaneGeometry(FIELD_W + 3.6, 123.6), this.turf(null, 0xd9dcda));
    border.rotation.x = -Math.PI / 2;
    border.position.set(0, -0.01, -50);
    border.receiveShadow = true;
    border.renderOrder = 2;
    fg.add(border);
    apron.receiveShadow = true;
    apron.renderOrder = 3;
    apron.rotation.x = -Math.PI / 2;
    apron.position.set(0, -0.02, -50);
    fg.add(apron);
    // Goalposts.
    // Painted steel, with a padded base.
    const yellow = new THREE.MeshStandardMaterial({ color: 0xf6c515, roughness: 0.32, metalness: 0.15, emissive: 0x2a2000, envMapIntensity: 1.2 });
    const pad = pbr("vinyl", { color: 0x1a2744, roughness: 1 }, [3, 6], 0.7);
    for (const far of [true, false]) {
      const z = far ? -110 : 10;
      const post = new THREE.Group();
      const cyl = (r: number, len: number) => new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 20), yellow);
      const base = cyl(0.14, 3.4);
      base.scale.y = 0.75;
      base.position.set(0, 1.25, far ? -1.2 : 1.2);
      post.add(base);
      const wrap = new THREE.Mesh(bevel(0.95, 2.1, 0.95, 0.2, 4), pad);
      wrap.position.set(0, 1.05, far ? -1.2 : 1.2);
      post.add(wrap);
      // The neck bends over to the bar in one piece.
      const end = far ? -1 : 1;
      const bend = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 2.5, 1.2 * end), new THREE.Vector3(0, 3.05, 1.12 * end), new THREE.Vector3(0, 3.32, 0.7 * end), new THREE.Vector3(0, 3.35, 0)]);
      post.add(new THREE.Mesh(new THREE.TubeGeometry(bend, 16, 0.13, 14), yellow));
      const bar = cyl(0.11, 6.2);
      bar.rotation.z = Math.PI / 2;
      bar.position.set(0, 3.35, 0);
      post.add(bar);
      for (const sx of [-3.1, 3.1]) {
        const up = cyl(0.09, 10);
        up.position.set(sx, 8.35, 0);
        post.add(up);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), yellow);
        cap.position.set(sx, 3.35, 0);
        post.add(cap);
      }
      post.position.set(0, 0, z);
      post.traverse((o) => (o.castShadow = true));
      fg.add(post);
    }
    // Pylons.
    const orange = pbr("vinyl", { color: 0xff6a12, roughness: 1.1, emissive: 0x2a0e00 }, 2, 0.6);
    const pyl = bevel(0.27, 0.8, 0.27, 0.05, 3);
    for (const a of [0, 100, -10, 110])
      for (const sx of [-HALF, HALF]) {
        const p = new THREE.Mesh(pyl, orange);
        p.position.set(sx, 0.4, -a);
        p.castShadow = true;
        fg.add(p);
      }
    this.stadium = buildStadium();
    fg.add(this.stadium.group);
  }

  /** Down markers with the crew holding them, and three officials in stripes. */
  private buildCrew() {
    const orange = pbr("vinyl", { color: 0xff6212, roughness: 1.1, emissive: 0x240c00 }, 3, 0.5);
    const skins = ["#c68e6a", "#8d5a3b", "#e0ac86", "#6b4226"];
    const ware = { trim: "#15171b", ink: "#15171b", outline: "rgba(0,0,0,0)", stripe: "#f1f2f4", sock: "#15171b", shoe: "#101114" };
    const hat = capGeometry();
    const person = (o: { jersey: string; pants: string; cap: number; pose: Stand; n: number; stripes?: boolean }) => {
      const g = new THREE.Group();
      const skin = skins[o.n % skins.length] as string;
      const map = paintPlayer({ ...ware, jersey: o.jersey, pants: o.pants, skin, glove: skin }, "", "");
      if (o.stripes) {
        // Officials: black and white stripes down the shirt, white cuffs left plain.
        const cv = map.image as HTMLCanvasElement;
        const c = cv.getContext("2d") as CanvasRenderingContext2D;
        c.fillStyle = "#14161a";
        for (let x = 0; x < cv.width; x += 32) c.fillRect(x, 13, 16, cv.height * 0.75 - 13);
        map.needsUpdate = true;
      }
      const mat = pbr("cloth", { map, vertexColors: true, roughness: 1 }, 26, 0.7);
      const add = (geo: THREE.BufferGeometry, m: THREE.Material, y = 0) => {
        const k = new THREE.Mesh(geo, m);
        k.position.y = y;
        k.castShadow = true;
        g.add(k);
      };
      add(rounded(standing(0.3, o.pose)), mat);
      add(bodyShapes().face, mat, HEAD_Y);
      add(hat, new THREE.MeshStandardMaterial({ color: o.cap, roughness: 0.9, side: THREE.DoubleSide }), HEAD_Y);
      g.scale.setScalar(PS * 0.95);
      return g;
    };
    for (let i = 0; i < 2; i++) {
      const g = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 4.2, 12), orange);
      pole.position.y = 2.1;
      const box = new THREE.Mesh(bevel(0.9, 0.9, 0.16, 0.06, 3), orange);
      box.position.y = 4.4;
      const holder = person({ jersey: "#e8641c", pants: "#22252c", cap: 0x22252c, pose: "stand", n: i });
      holder.position.set(-0.9, 0, 0.2);
      holder.rotation.y = -Math.PI / 2;
      g.add(pole, box, holder);
      this.sticks.push(g);
      this.scene.add(g);
    }
    for (let i = 0; i < 3; i++) {
      const r = person({ jersey: "#f1f2f4", pants: "#17191e", cap: i === 0 ? 0xf1f2f4 : 0x14161a, pose: i === 1 ? "stand" : "hips", n: i + 1, stripes: true });
      this.refs.push(r);
      this.scene.add(r);
    }
  }

  private sized = "";
  private smooth = 0;
  resize(w: number, h: number, dpr: number) {
    // (A screen on its way out looks once more at a canvas that is off the page by now: no size at all. Taking it wiped the picture that stays for the next screen, and the field went black for 0.2 s after a kick.)
    if (this.ahead && (!w || !h)) return;
    this.w = w;
    this.h = h;
    this.dpr = dpr;
    const pr = Math.min(dpr, this.tier.pixels);
    // (Setting a size wipes the picture, the same size too: the next screen's canvas is as big as the last one's, and what is on it is to stay.)
    const as = [w, h, pr, JSON.stringify(this.tier), this.level, this.chip].join();
    if (this.ahead && as === this.sized) return;
    this.sized = as;
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h, false);
    const px = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    // (The smooth edges stay what they were when the paints were built, until the next stage: with another number of them a Mac's or an iPhone's chip builds
    // every paint again, and the picture stood still for most of a second a few seconds into a down. The same is done for the grass and the shadows.)
    if (!this.ready || !arcadeFootball()) this.smooth = this.tier.edges;
    this.look.resize(px.x, px.y, keepEdges(this.tier, this.smooth));
    this.arena?.level(this.level, px.y, px.x);
  }
  private paints = 0;
  /** Paint has just been built in the middle of it (a ball in his hands, a board, a crowd on its feet): how long that took says nothing. */
  private newPaint(): boolean {
    const n = this.renderer.info.programs?.length ?? 0, more = n > this.paints;
    this.paints = n;
    return more;
  }
  private get tier() {
    return TIERS[this.level] ?? TIERS[0]!;
  }
  /** Grass for one patch of ground. */
  private turf(paint: THREE.Texture | null, color?: number) {
    const m = turfMaterial(paint, color);
    this.turfs.push(m);
    this.blades(m);
    return m;
  }
  private blades(m: THREE.MeshStandardMaterial) {
    const on = this.tier.grass;
    if (on === !!m.defines?.["BLADES"]) return;
    if (on) m.defines = { ...m.defines, BLADES: "1" };
    else delete m.defines?.["BLADES"];
    m.needsUpdate = true;
  }
  /** One step of a new level. */
  private lighten() {
    if (this.owed-- === 2) {
      this.level = this.pace.level;
      return this.resize(this.w, this.h, this.dpr);
    }
    this.shade();
    // (The same for the grass: a stage whose paints are built keeps it until next time.)
    if (!this.ready) for (const m of this.turfs) this.blades(m);
  }
  /** Shadows the way this level wants them. */
  private shade() {
    const [t, s] = [this.tier, this.sun.shadow];
    // (Once the paints are built the light goes on casting, only nothing can be seen of it: without it every paint on the field would have to be built
    // again, and the picture stood still for seconds on just the phone that was too slow already.)
    this.sun.castShadow = t.shadow > 0 || (this.ready && this.sun.castShadow);
    s.intensity = t.shadow > 0 ? 1 : 0;
    s.radius = t.soft;
    if (s.mapSize.x !== t.shadow && t.shadow) {
      s.mapSize.set(t.shadow, t.shadow);
      s.map?.dispose();
      s.map = null;
    }
    if (t.shadow) this.renderer.shadowMap.needsUpdate = true;
  }

  private lastKit: Kit | null = null;
  private applyKit(kit: Kit) {
    this.lastKit = kit;
    const key = JSON.stringify(kit);
    if (key === this.kitKey) return false;
    this.kitKey = key;
    if (!this.arena) {
      this.fieldMat.map?.dispose();
      this.fieldMat.map = texOf(paintField(kit), Math.min(8, this.renderer.capabilities.getMaxAnisotropy()));
      this.fieldMat.needsUpdate = true;
    }
    this.stadium.setKit(kit);
    // (Only together with the start portions: by itself it made a start about 0.3 s later.)
    // (Loading, with the cover up: the stadium turned round as well. Made when the ball first changed hands, after a kick say, it froze the picture as the next call came.)
    if (this.arena && this.ahead && !this.ready && !this.twoPhones && !parkField() && inPortions("nfl")) this.stadium.readyFor?.(turned(kit));
    if (this.arena) this.look.regrade(this.arena.finish);
    // Uniforms. "a" wears the colors, "b" wears white with a helmet that can't be mistaken for a's.
    const letters = (name: string | undefined, ab?: string) => ab ?? (name ?? "").slice(0, 3).toUpperCase();
    const mine = kit.own?.name;
    // (`swap`: you're the defense, in colors. The kit's names follow the end zones, so whose is whose turns with it.)
    const [nameA, nameB] = kit.swap ? [kit.ezName, mine] : [mine, kit.ezName];
    if (this.mats) for (const t of [this.mats.a, this.mats.b]) (t.helmet.map?.dispose(), t.helmet.dispose(), t.cage.dispose());
    this.mats = {
      a: teamMats({ jersey: kit.oc, trim: kit.oc2, pants: lum(kit.oc2) > 0.75 ? "#e9eaee" : lum(kit.oc) > 0.5 ? "#20242c" : shade(kit.oc2, 0.92), helmet: kit.oc2 === "#ffffff" || lum(kit.oc2) > 0.9 ? kit.oc : kit.oc2, stripe: lum(kit.oc2) > 0.9 ? "#ffffff" : kit.oc, mark: letters(nameA, kit.abs?.[0]) }),
      b: teamMats({ jersey: "#f1f2f5", trim: kit.dc, pants: lum(kit.dc) > 0.7 ? "#dfe2e8" : "#eceef2", helmet: kit.dc, stripe: lum(kit.dc) > 0.6 ? "#20242c" : "#f4f5f7", mark: letters(nameB, kit.abs?.[1]) }),
    };
    return true;
  }

  /** Arcade: men who have been on the field stay dressed for the next time they are on it. Making all twenty-two again at every
   *  change of possession, kick and pick stood the game still for a third of a second. */
  private closet = new Map<string, Rig>();
  private keys = new Map<string, string>();
  /** What each man on the stage had on from the street when his body was made. */
  private wore = new Map<string, string>();
  /** Men still to be made, a few a picture. */
  /**
   * A screen with a loop of its own (borrowStage sets it): hold the first picture until the players' paints are built off
   * the frame. Left off, every frame() draws, as a tool that draws one picture and reads it back needs.
   */
  ahead = false;
  /** The men's paints built off the frame so far: each with the version (its key) it was built as. */
  private painted = new WeakMap<THREE.Material, string>();
  /** A build is going on; and the first one is through (no picture is drawn before that). */
  private painting = false;
  private ready = false;
  /** The phone let go of the graphics: this many times (a paint that was being built for the ones before says nothing). */
  chip = 0;
  /** Its screen covers the field again when that happens, and waits (play-field.tsx). Else all is drawn anew by the next picture, however long the page stands still for it. */
  recovers = false;
  private chipGone() {
    this.chip++;
    this.screen++;
    this.painted = new WeakMap();
    this.painting = this.ready = this.seen = this.settling = false;
    this.blank = true;
  }
  /** Seconds of paint built off the frame so far (the phone report, lib/rebuild/phone-report.ts). */
  private paintSecs = 0;
  facts() {
    return { level: this.pace.level, sharp: this.renderer.getPixelRatio(), paint: this.paintSecs };
  }
  /** One whole picture has been drawn and is through the graphics chip, on the glass (chip-done.ts); and one is on its way there. */
  private seen = false;
  private settling = false;
  /** Which screen's first picture: one that was on its way for the screen before says nothing about this one. */
  private screen = 0;
  /** His first picture is there to be seen, or nothing holds it back. A cover stays until then, and nothing starts before it. Online, a pick counts from here. */
  get up(): boolean {
    return !this.ahead || !arcadeFootball() || (this.ready && this.seen);
  }
  /** The last picture asked for was not drawn: its paint is still being built (see aheadOf). */
  blank = false;
  private readonly late: THREE.Object3D[] = [];
  private readonly fresh: [THREE.Material, string][] = [];
  private toMake: Ent[] = [];
  // (His street clothes too: a figure kept from the go before is not him any more once he has put something else on.)
  private keyOf(e: Ent, m: TeamMats): string {
    return [e.id, e.role, e.side, nearMan(e.side, e.role, this.level), e.p.n, e.p.j, e.p.wt, e.p.ht, JSON.stringify(m.paint), JSON.stringify(this.gear[e.id] ?? 0), JSON.stringify(this.looks[e.id] ?? 0), JSON.stringify(street.of?.(e.id) ?? 0)].join("|");
  }
  /** What he was made wearing, and how finely: when either has changed, he is made again at the next down, not in the middle of one. */
  private woreOf(e: Ent) {
    return `${wearing(e.id)}${nearMan(e.side, e.role, this.level) ? " near" : ""}`;
  }
  private matsFor(e: Ent, kit: Kit): TeamMats {
    return (kit.swap ? e.side === "d" : e.side === "o") ? this.mats!.a : this.mats!.b;
  }
  /** Cloth and hair that lag, for the men of this stage. Settled once: a stage that gets slower keeps the paint it has. Not on the light build or the plainest picture. */
  private readonly lags = arcadeFootball() && !parkField()?.lite && savedTier() < 3;
  private put(e: Ent, kit: Kit) {
    const m = this.matsFor(e, kit);
    const key = arcadeFootball() ? this.keyOf(e, m) : "";
    const kept = key ? this.closet.get(key) : undefined;
    if (kept) (this.closet.delete(key), kept.reset());
    const rig = kept ?? new Rig(e, m, this.shadowMat, this.visor, this.lining, this.bump, this.gear[e.id], this.looks[e.id], nearMan(e.side, e.role, this.level));
    if (this.lags) rig.hangs();
    // (Nor kept switched off: one put away while clear() had him out of the camera's way came back unseen.)
    rig.root.visible = rig.shadow.visible = true;
    if (key && rig.whole) this.keys.set(e.id, key);
    this.rigs.set(e.id, rig);
    this.wore.set(e.id, this.woreOf(e));
    this.rigGroup.add(rig.root);
    this.rigGroup.add(rig.shadow);
  }
  private rebuildRigs(sim: PlaySim, kit: Kit) {
    const first = !this.rigs.size && !this.closet.size;
    const real = bodiesNow();
    for (const [id, r] of this.rigs) {
      this.rigGroup.remove(r.root);
      this.rigGroup.remove(r.shadow);
      const key = this.keys.get(id);
      if (key && real && !this.closet.has(key)) this.closet.set(key, r);
      else r.dispose();
    }
    this.keys.clear();
    this.wore.clear();
    this.rigs.clear();
    this.toMake = [];
    this.real = real;
    if (!this.mats) return;
    // Those already dressed are out at once; the rest follow over the next few pictures (all at once only behind the loading screen).
    const has = (e: Ent) => this.closet.has(this.keyOf(e, this.matsFor(e, kit)));
    // (portions=1: the first field's men too, a few a picture while the cover is over it.)
    const atOnce = first && !(this.ahead && !this.twoPhones && arcadeFootball() && real && inPortions("nfl"));
    for (const e of sim.ents) if (atOnce || !arcadeFootball() || !real || has(e)) this.put(e, kit);
      else this.toMake.push(e);
    // (Both teams' two units, the kickers and a few spares. The ones longest off the field go first.)
    for (const [k, r] of this.closet) {
      if (this.closet.size <= 48) break;
      this.closet.delete(k);
      r.dispose();
    }
  }

  private ring(x: number, y: number, r: number, color: number, alpha: number, fill = false) {
    if (this.arena) return this.arena.rings.add(x, y, r, color, alpha, fill ? 1 : 0);
    let m = this.rings[this.ringN];
    if (!m) {
      m = new THREE.Mesh(G().ring, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }));
      m.rotation.x = -Math.PI / 2;
      m.renderOrder = 3;
      this.rings.push(m);
      this.scene.add(m);
    }
    this.ringN++;
    m.geometry = fill ? G().disc : G().ring;
    m.visible = true;
    m.position.set(x - HALF, 0.06 + this.ringN * 0.0008, -y);
    m.scale.set(r, r, 1);
    const mat = m.material as THREE.MeshBasicMaterial;
    mat.color.setHex(color, THREE.SRGBColorSpace);
    mat.opacity = alpha;
  }

  private ghosts: THREE.Group[] = [];
  private takeShow: TakeShow | null = null;
  private takeReady: TakeReady | null = null;
  /** A deep takeover on the grass (take.ts): where a moonshot is coming down, and Bombs Away's ghosts of where his deep men will be. */
  private takeMarks(sim: PlaySim, clock: number) {
    const air = sim.ball.air;
    if (sim.o.take?.what === "moon" && air) {
      // Its shadow runs under it, and the spot it is coming down on closes in.
      // (Flat and soft, the kind that lies under a man's feet: a filled ring has a dark edge and a clear middle, and read as a glass egg.)
      if (this.arena) this.arena.rings.add(sim.ball.x, sim.ball.y, 1.1, 0x000000, 0.6, 2);
      else this.ring(sim.ball.x, sim.ball.y, 0.75, 0x000000, 0.5, true);
      this.ring(air.x1, air.y1, 1.4, 0xcfe4ff, 0.95);
      this.ring(air.x1, air.y1, 1.4 + (1 - air.t / air.dur) * 4, 0xcfe4ff, 0.55);
    }
    this.getReady(sim);
    this.takeShow?.step(sim, (id) => this.rigs.get(id)?.headTop(new THREE.Vector3()));
    this.lineMarks(sim, clock);
    this.moments(sim, clock);
    this.aimMarks(sim, clock);
    // (The runner's, Sees It First: the men who are about to get to him, red.)
    const foes = sim.o.take?.what === "seer", seen = sim.o.take?.what === "xray" ? sim.foresee() : foes ? sim.hunters().map((g) => ({ ...g, open: false })) : [];
    seen.forEach((g, i) => {
      const man = (this.ghosts[i] ??= this.ghost());
      const color = foes ? 0xff6a55 : g.open ? 0xffd21f : 0x7fd4ff, beat = g.open ? 1 + Math.sin(clock * 12) * 0.08 : 1;
      man.visible = true;
      man.position.set(g.x - HALF, 0, -g.y);
      man.scale.setScalar((foes ? 1.75 : g.open ? 2.9 : 2.3) * beat);
      // He runs the way he is headed, turned a little so his stride shows from behind the passer.
      const from = sim.byId.get(g.id);
      if (from) man.rotation.y = Math.atan2(g.x - from.x, -(g.y - from.y)) + (g.x > from.x ? -0.7 : 0.7);
      (man.userData["legs"] as THREE.Group[]).forEach((leg, k) => {
        const swing = Math.sin(clock * 11 + k * Math.PI);
        leg.rotation.x = -swing * 0.9;
        (leg.children[1] as THREE.Group).rotation.x = 0.35 + Math.max(0, -swing) * 1.3;
      });
      (man.userData["arms"] as THREE.Group[]).forEach((arm, k) => (arm.rotation.x = Math.sin(clock * 11 + k * Math.PI) * 1.1));
      const mat = man.userData["mat"] as THREE.MeshBasicMaterial;
      mat.color.setHex(color, THREE.SRGBColorSpace);
      // (A tackler who is on him already needs no ghost: it would only stand over the man with the ball.)
      const near = foes && sim.carrier() ? Math.hypot(g.x - sim.carrier()!.x, g.y - sim.carrier()!.y) : 9;
      mat.opacity = foes ? 0.5 * Math.max(0.12, Math.min(1, (near - 0.8) / 2.2)) : g.open ? 0.85 : 0.6;
      this.ring(g.x, g.y, g.open ? 2.2 : 1.5, color, 1);
      this.ring(g.x, g.y, g.open ? 2.2 : 1.5, color, 0.35, true);
      // Dots from the man to where he is going.
      const r = sim.byId.get(g.id);
      if (r) for (let k = 1; k < 8; k++) this.ring(r.x + ((g.x - r.x) * k) / 8, r.y + ((g.y - r.y) * k) / 8, g.open ? 0.4 : 0.26, color, 0.95, true);
    });
    for (let i = seen.length; i < this.ghosts.length; i++) (this.ghosts[i] as THREE.Group).visible = false;
  }

  /** The pressure and running takeovers on the grass: what is guarding him, and the ring that bursts when it saves him. */
  private lineMarks(sim: PlaySim, clock: number) {
    const what = sim.o.take?.what, qb = sim.qb;
    if (what !== "calm" && what !== "pocket" && what !== "slip" && what !== "keep") return;
    const live = sim.phase === "live", burst = (at: number | undefined, color: number) => {
      const age = at === undefined ? -1 : sim.t - at;
      if (age < 0 || age > 0.7) return;
      const man = sim.byId.get(sim.ball.held ?? "") ?? qb;
      this.ring(man.x, man.y, 1 + age * 5, color, 1 - age / 0.7);
      this.ring(man.x, man.y, 0.6 + age * 3, color, 0.8 * (1 - age / 0.7));
      if (age < 0.08) this.sparks.burst(man.x - HALF, 1, -man.y, 30, 6, color, 0.3, 4);
    };
    if (what === "calm" && live) {
      // Ice under his feet, and it spreads when somebody is on him.
      const hot = sim.pressure > 0.55, beat = 1 + Math.sin(clock * (hot ? 9 : 3)) * 0.07;
      // (Deep blue and filled: pale ice read as the ring he always has.)
      this.ring(qb.x, qb.y, (hot ? 2.4 : 1.7) * beat, 0x0a8cff, 1);
      this.ring(qb.x, qb.y, (hot ? 2.1 : 1.45) * beat, 0x6fdcff, 1);
      this.ring(qb.x, qb.y, hot ? 2.4 : 1.7, 0x0a8cff, hot ? 0.6 : 0.4, true);
      if (hot) this.sparks.emit(qb.x - HALF + Math.sin(clock * 23) * 0.8, 0.2, -qb.y + Math.cos(clock * 17) * 0.8, 0, 1.6, 0, 0xcdf4ff, 0.22, 0);
    }
    // (Still to be used: a ring that goes once it has been.)
    if (what === "slip" && live && !sim.takeMemo["met"]) this.ring(qb.x, qb.y, 1.4 + Math.sin(clock * 5) * 0.1, 0x46f0b0, 0.9);
    if (what === "keep" && !sim.takeMemo["met"] && sim.ball.held === qb.id && (live || sim.phase === "run")) this.ring(qb.x, qb.y, 1.4 + Math.sin(clock * 5) * 0.1, 0xff8a1f, 0.95);
    burst(sim.takeMemo["slipAt"], 0x46f0b0);
    burst(sim.takeMemo["shrugAt"], 0xff8a1f);
  }

  private fx: {
    dim: THREE.Mesh; flash: THREE.Mesh; frost: THREE.Mesh; chill: THREE.Mesh; wall: THREE.Mesh; image: THREE.Group; shell: THREE.Mesh; shards: THREE.Mesh[];
    beam: THREE.Mesh; halo: THREE.Mesh; booms: THREE.Mesh[]; frame: THREE.Mesh[]; pillar: THREE.Mesh; pages: THREE.Mesh[];
  } | null = null;
  /** When each picture started (stage clock), and where. A new play starts over. */
  private fxFor: { sim: PlaySim; cold?: number; slip?: { at: number; x: number; y: number }; shrug?: number; told?: { at: number; slot: string }; broke?: number; thrown?: number } | null = null;

  private shower() {
    return (this.takeShow ??= new TakeShow(this.scene, HALF, FIELD_W, () => this.ghost()));
  }
  /** Which pieces (of `fx`, or of its own) each of the quarterback's takeovers shows. */
  private piecesOf(what: string): THREE.Object3D[] {
    // (Bombs Away and Sees It First: the see-through runners, there from the snap on.)
    if (what === "xray" || what === "seer") {
      for (let i = this.ghosts.length; i < 3; i++) (this.ghosts[i] = this.ghost()).visible = false;
      return this.ghosts;
    }
    const has = /^(calm|pocket|slip|keep|laser|quick|place|audible|script)$/.test(what), f = has ? (this.fx ??= this.fxMake()) : null;
    if (!f) return [];
    return { calm: [f.dim, f.flash, f.frost, f.chill], pocket: [f.wall], slip: [f.image], keep: [f.shell, ...f.shards], laser: [f.beam, f.halo], quick: f.booms, place: f.frame, audible: [f.pillar], script: f.pages }[what] ?? [];
  }
  /** Before the snap with a takeover on: its picture is got ready (take-ready.ts), so that its moment is as quick as any other. */
  private getReady(sim: PlaySim) {
    const what = sim.o.take?.what, calm = sim.phase === "pre";
    if (what && calm) {
      const ready = (this.takeReady ??= new TakeReady(this.scene, (these) => {
        // (For the picture it is drawn into first, as in aheadOf.)
        this.renderer.setRenderTarget(this.look.first);
        const built = this.renderer.compileAsync(these, this.camera, this.scene);
        this.renderer.setRenderTarget(null);
        return Promise.race([built, new Promise((ok) => setTimeout(ok, 4000))]);
      }));
      const his = this.shower().ahead(what, sim.byId.get(sim.o.take!.by)?.p.p === "TE");
      ready.ask(his ? [his] : this.piecesOf(what));
    }
    // (Only in a picture that is really drawn: while the field still loads they would count as seen, and come up in the middle of a play after all.)
    this.takeReady?.step(calm && this.up && !this.blank);
  }

  private fxMake() {
    const mesh = (geo: THREE.BufferGeometry, color: number, order: number, add = true) => {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, ...(add ? { blending: THREE.AdditiveBlending } : {}) }));
      (m.material as THREE.MeshBasicMaterial).color.setHex(color, THREE.SRGBColorSpace);
      m.renderOrder = order;
      m.visible = false;
      m.frustumCulled = false;
      this.scene.add(m);
      return m;
    };
    // (The wall: solid light most of the way up, gone at its top. Not added light: on green grass in daylight that washed out to nothing.)
    const sheet = new THREE.PlaneGeometry(1, 1, 1, 10).translate(0, 0.5, 0), at = sheet.getAttribute("position");
    sheet.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: at.count }, (_, i) => [1, 1, 1, Math.min(1, (1 - at.getY(i)) / 0.4)]).flat(), 4));
    const wall = mesh(sheet, 0xffc400, 5, false);
    (wall.material as THREE.MeshBasicMaterial).vertexColors = true;
    wall.material && ((wall.material as THREE.MeshBasicMaterial).depthTest = true);
    const image = this.ghost();
    image.visible = false;
    // (A column that fades upward, the wall's own light bent round.)
    const tube = new THREE.CylinderGeometry(1, 1, 1, 24, 10, true).translate(0, 0.5, 0), up = tube.getAttribute("position");
    tube.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: up.count }, (_, i) => [1, 1, 1, Math.min(1, (1 - up.getY(i)) / 0.6)]).flat(), 4));
    const pillar = mesh(tube, 0xffe03a, 5, false);
    (pillar.material as THREE.MeshBasicMaterial).vertexColors = true;
    (pillar.material as THREE.MeshBasicMaterial).depthTest = true;
    const rod = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2);
    return (this.fx = {
      beam: mesh(rod, 0xff1f1f, 7, false),
      halo: mesh(rod, 0xff3030, 6),
      booms: Array.from({ length: 3 }, () => mesh(new THREE.TorusGeometry(1, 0.11, 8, 40), 0xffffff, 7, false)),
      frame: Array.from({ length: 8 }, () => mesh(new THREE.BoxGeometry(1, 0.2, 0.2), 0xff2fd0, 7, false)),
      pillar,
      pages: Array.from({ length: 22 }, (_, i) => mesh(new THREE.PlaneGeometry(1.2, 1.6), i % 4 ? 0xf4fff0 : 0x6dff4a, 7, false)),
      dim: mesh(new THREE.PlaneGeometry(6, 6), 0x02061a, 4, false),
      flash: mesh(new THREE.SphereGeometry(1, 24, 16), 0x7fd8ff, 6),
      frost: mesh(new THREE.CapsuleGeometry(0.62, 1.3, 6, 16), 0x3aa8ff, 7),
      chill: mesh(new THREE.SphereGeometry(0.5, 16, 12), 0x8fe4ff, 7),
      wall,
      image,
      shell: mesh(new THREE.IcosahedronGeometry(1.5, 1), 0xff7a10, 6),
      shards: Array.from({ length: 14 }, () => mesh(new THREE.TetrahedronGeometry(0.34), 0xff8a1f, 7)),
    });
  }

  /**
   * The one picture each takeover has when its moment comes, big enough to be told apart without its name: Ice Cold a cold flash in a darkened half
   * second, Unrushed a wall of gold before the line that runs down with his extra second, Escape Artist a teal man left in the rusher's arms, Keep It
   * Yourself an orange shell that breaks on the first tackler. Only what the game has decided is shown.
   */
  private moments(sim: PlaySim, clock: number) {
    const what = sim.o.take?.what;
    const mine = ["calm", "pocket", "slip", "keep", "laser", "quick", "place", "audible", "script"];
    if (!mine.includes(what ?? "") && !this.fx) return;
    const f = this.fx ?? this.fxMake(), qb = sim.qb, live = sim.phase === "live";
    for (const m of [f.dim, f.flash, f.frost, f.chill, f.wall, f.image, f.shell, ...f.shards, f.beam, f.halo, ...f.booms, ...f.frame, f.pillar, ...f.pages]) m.visible = false;
    if (this.fxFor?.sim !== sim) this.fxFor = { sim };
    const now = this.fxFor, fade = (m: THREE.Mesh, alpha: number) => ((m.visible = alpha > 0.01), ((m.material as THREE.MeshBasicMaterial).opacity = alpha));
    if (what === "calm") {
      if (sim.takeMemo["hotThrow"] === 1) now.cold ??= clock;
      const age = now.cold === undefined ? 9 : clock - now.cold;
      if (age < 0.9) {
        const k = age < 0.5 ? 1 : 1 - (age - 0.5) / 0.4;
        this.camera.getWorldDirection(f.dim.position).multiplyScalar(1).add(this.camera.position);
        f.dim.quaternion.copy(this.camera.quaternion);
        fade(f.dim, 0.5 * k);
        f.flash.position.set(qb.x - HALF, 1, -qb.y);
        f.flash.scale.setScalar(0.8 + age * 11);
        fade(f.flash, 0.55 * Math.max(0, 1 - age / 0.45));
        f.frost.position.set(qb.x - HALF, 1.2, -qb.y);
        fade(f.frost, 0.75 * k);
        f.chill.position.set(sim.ball.x - HALF, Math.max(0.6, sim.ball.z + 1), -sim.ball.y);
        fade(f.chill, 0.9 * k);
        this.sparks.emit(sim.ball.x - HALF, Math.max(0.6, sim.ball.z + 1), -sim.ball.y, 0, 0.5, 0, 0xcdf4ff, 0.4, 0);
      }
    }
    if (what === "pocket" && live && sim.ball.held === qb.id) {
      let first = Infinity, x0 = Infinity, x1 = -Infinity, y = -Infinity;
      for (const e of sim.ents) {
        if (e.side === "d" && e.winAt !== undefined) first = Math.min(first, e.winAt);
        const r = e.side === "o" && e.mark ? sim.byId.get(e.mark) : undefined;
        if (r && r.side === "d" && r.pose === "rush") (x0 = Math.min(x0, e.x)), (x1 = Math.max(x1, e.x)), (y = Math.max(y, e.y, r.y));
      }
      // (`first` has the extra second in it: full until the second starts, gone when it is spent.)
      const left = Math.min(1, Math.max(0, first - sim.t));
      if (x1 > x0 && left > 0) {
        f.wall.position.set((x0 + x1) / 2 - HALF, 0, -(y + 0.5));
        f.wall.scale.set(x1 - x0 + 5, 2 + 4 * left, 1);
        fade(f.wall, (0.45 + 0.4 * left) * (0.92 + Math.sin(clock * 8) * 0.08) * Math.min(1, 0.25 + left));
        this.ring((x0 + x1) / 2, y + 0.5, 0.3, 0xffc400, 1, true);
      }
    }
    if (what === "slip") {
      const at = sim.takeMemo["slipAt"];
      if (at !== undefined && !now.slip) {
        // (Left where the man who grabbed for him is: that is who has it.)
        const e = sim.ents.filter((d) => d.side === "d" && d.stun > 0).sort((a, b) => Math.hypot(a.x - qb.x, a.y - qb.y) - Math.hypot(b.x - qb.x, b.y - qb.y))[0];
        const d = e ? Math.hypot(e.x - qb.x, e.y - qb.y) || 1 : 1;
        now.slip = { at: clock, x: qb.x + (e ? ((e.x - qb.x) / d) * 1.8 : 1.8), y: qb.y + (e ? ((e.y - qb.y) / d) * 1.8 : 0) };
      }
      const age = now.slip ? clock - now.slip.at : 9;
      if (now.slip && age < 1.2) {
        f.image.visible = true;
        f.image.position.set(now.slip.x - HALF, 0, -now.slip.y);
        f.image.scale.setScalar(2.4);
        const mat = f.image.userData["mat"] as THREE.MeshBasicMaterial;
        mat.color.setHex(0x2affc0, THREE.SRGBColorSpace);
        mat.opacity = 0.85 * Math.min(1, (1.2 - age) / 0.5);
        this.ring(now.slip.x, now.slip.y, 1.5, 0x46f0b0, mat.opacity, true);
      }
    }
    if (what === "keep" && sim.ball.held === qb.id && (live || sim.phase === "run")) {
      const at = sim.takeMemo["shrugAt"], man = f.shell.position.set(qb.x - HALF, 1.2, -qb.y);
      if (at === undefined) {
        f.shell.rotation.y = clock * 1.5;
        const m = f.shell.material as THREE.MeshBasicMaterial;
        m.wireframe = true;
        // (Only a faint edge while he drops back, so he is not hidden; lit once he is running and the hit is coming.)
        fade(f.shell, sim.phase === "run" ? 0.75 : 0.14);
      } else now.shrug ??= clock;
      const age = now.shrug === undefined ? 9 : clock - now.shrug;
      if (age < 0.7)
        f.shards.forEach((m, i) => {
          const a = (i / f.shards.length) * Math.PI * 2, out = 1.4 + age * 8;
          m.position.set(man.x + Math.cos(a) * out, 1.2 + Math.sin(i * 2.3) * 0.8 + age * (i % 3), man.z + Math.sin(a) * out);
          m.rotation.set(clock * 9 + i, clock * 7, 0);
          m.scale.setScalar(2 - age * 2);
          fade(m, 1 - age / 0.7);
        });
    }
    this.aimMoments(sim, clock, f, now, fade);
  }

  /** The other five, the same way: a red line to the spot, a white crack at the release, a frame at the side picked, a column on the man changed, a torn playbook. */
  private aimMoments(sim: PlaySim, clock: number, f: NonNullable<Stage["fx"]>, now: NonNullable<Stage["fxFor"]>, fade: (m: THREE.Mesh, alpha: number) => unknown) {
    const what = sim.o.take?.what, air = sim.phase === "air" ? sim.ball.air : null, qb = sim.qb;
    if (air) now.thrown ??= clock;
    const since = now.thrown === undefined ? 9 : clock - now.thrown;
    if (what === "laser" && air) {
      for (const [m, r] of [[f.beam, 0.13], [f.halo, 0.5]] as const) {
        m.position.set(qb.x - HALF, 2, -qb.y);
        m.lookAt(air.x1 - HALF, 1.2, -air.y1);
        m.scale.set(r, r, Math.hypot(air.x1 - qb.x, air.y1 - qb.y) * Math.min(1, since / 0.12));
        fade(m, m === f.beam ? 0.95 : 0.4);
      }
    }
    if (what === "quick" && air && air.y1 <= 15 && since < 0.7) {
      f.booms.forEach((m, i) => {
        const age = since - i * 0.09;
        if (age < 0) return;
        m.position.set(qb.x - HALF, 2, -qb.y);
        m.quaternion.copy(this.camera.quaternion);
        m.scale.setScalar(0.6 + age * 9);
        fade(m, Math.max(0, 1 - age / 0.5));
      });
      if (since < 0.06) this.sparks.burst(qb.x - HALF, 2, -qb.y, 40, 9, 0xffffff, 0.3, 3);
    }
    if (what === "place" && air) {
      // Four corners closing on where it will be.
      const half = 2.8 + 4 * Math.max(0, 1 - since / 0.4), len = 2.2, side = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion), rise = new THREE.Vector3(0, 1, 0);
      f.frame.forEach((m, i) => {
        const corner = i >> 1, sx = corner % 2 ? 1 : -1, sy = corner > 1 ? 1 : -1, flat = i % 2 === 0;
        m.position.set(air.x1 - HALF, 2.2, -air.y1).addScaledVector(side, sx * (half - (flat ? len / 2 : 0))).addScaledVector(rise, sy * (half - (flat ? 0 : len / 2)));
        m.rotation.set(0, 0, flat ? 0 : Math.PI / 2);
        m.scale.set(len, 2.8, 2.8);
        fade(m, 0.95);
      });
    }
    if (what === "audible") {
      const slot = sim.rerouted?.slot;
      if (slot && now.told?.slot !== slot) now.told = { at: clock, slot };
      const man = slot && sim.phase === "pre" ? sim.skill.find((r) => r.role === slot) : undefined;
      if (man && now.told) {
        const age = clock - now.told.at;
        f.pillar.position.set(man.x - HALF, 0, -man.y);
        f.pillar.scale.set(0.9, 3 + 11 * Math.min(1, age / 0.25), 0.9);
        fade(f.pillar, age < 1.4 ? 0.6 : Math.max(0.3, 0.6 - (age - 1.4)));
      }
    }
    if (what === "script" && sim.takeMemo["broke"] && sim.ball.held === qb.id) now.broke ??= clock;
    const torn = now.broke === undefined ? 9 : clock - now.broke;
    if (what === "script" && torn < 1.3)
      f.pages.forEach((m, i) => {
        const a = (i / f.pages.length) * Math.PI * 2 + (i % 3) * 0.3, out = 1 + torn * (4 + (i % 5) * 1.4);
        m.position.set(qb.x - HALF + Math.cos(a) * out, 1.6 + torn * (2 + (i % 4) * 1.5) - torn * torn * 4, -qb.y + Math.sin(a) * out * 0.6);
        m.rotation.set(clock * 7 + i, clock * 5 + i * 2, i);
        fade(m, Math.min(1, (1.3 - torn) * 2));
      });
  }

  /** The accuracy takeovers, the audible and the broken play on the grass. */
  private aimMarks(sim: PlaySim, clock: number) {
    const what = sim.o.take?.what, air = sim.ball.air, qb = sim.qb;
    if (what === "laser" && sim.phase === "air" && air) {
      // A ring closing to a dot where it will come down.
      const left = Math.max(0, 1 - air.t / air.dur);
      this.ring(air.x1, air.y1, 0.35 + left * 2.4, 0xff2a2a, 0.95);
      this.ring(air.x1, air.y1, 0.28, 0xff2a2a, 1, true);
    }
    if (what === "place" && sim.phase === "air" && air) {
      // A trail of dots from his man to the side you picked.
      const man = sim.byId.get(air.to ?? "");
      if (man) for (let i = 0; i <= 4; i++) this.ring(man.x + ((air.x1 - man.x) * i) / 4, man.y + ((air.y1 - man.y) * i) / 4, 0.18 + i * 0.05, 0xff4fd8, 0.95, true);
      this.ring(air.x1, air.y1, 0.9, 0xff4fd8, 0.95);
    }
    if (what === "quick" && sim.phase === "air" && air && air.y1 <= 15 && air.t < 0.25) {
      this.sparks.burst(air.x0 - HALF, 2, -air.y0, 8, 4, 0xe8fbff, 0.22, 2);
      this.ring(qb.x, qb.y, 0.8 + air.t * 8, 0xe8fbff, 1 - air.t * 4);
    }
    if (what === "audible" && sim.phase === "pre") {
      // Everybody he can tap, and the man he changed.
      for (const r of sim.skill) {
        const changed = sim.rerouted?.slot === r.role;
        this.ring(r.x, r.y, changed ? 1.3 + Math.sin(clock * 6) * 0.12 : 0.9, 0xffe03a, changed ? 1 : 0.55);
        if (changed) this.ring(r.x, r.y, 1.3, 0xffe03a, 0.35, true);
      }
    }
    if (what === "script" && sim.phase === "live" && sim.takeMemo["broke"]) {
      for (const r of sim.targets) this.ring(r.x, r.y, 1 + ((clock * 1.6 + r.x * 0.1) % 1), 0x7dff5a, 0.8);
    }
  }

  /**
   * The takeovers that have no move of their own (takes/): what flew, where, as it worked. Only what one can see there anyway: turf under a foot, a clash of pads, never a word.
   */
  private sees(sim: PlaySim, ev: string) {
    const t = sim.o.take, [word, a, b] = ev.split(":"), his = t ? sim.byId.get(t.by) : undefined;
    if (!t || !his) return;
    if (sim.o.take) this.shower().said(sim, ev);
    const GRASS = 0x8fd47f, DUST = 0xd8c39a, STEEL = 0xdfe7f2, at = (id: string | undefined, high: number, n: number, col: number, fast = 6) => {
      const e = id ? sim.byId.get(id) : undefined;
      if (e) this.sparks.burst(e.x - HALF, high, -e.y, n, fast, col, 0.55, 16);
    };
    const big = (k: number) => (this.hype = Math.max(this.hype, k));
    if (word === "frenzy") at(t.by, 0.15, 24, GRASS, 7), big(0.6);
    else if (word === "pile") at(t.by, 0.9, 12, DUST, 6), big(0.9);
    else if (ev === "broken" && t.what === "armor") at(t.by, 1.3, 26, STEEL, 8), big(0.7);
    else if (word === "shook" && a === t.by && t.what === "slot") at(b, 0.15, 24, GRASS), big(0.6);
    else if (word === "pancake" && t.what === "angry") at(a, 0.3, 14, DUST, 6), big(1);
    else if (word === "wide") at(a, 1.2, 20, STEEL), at(b, 1.2, 20, STEEL), big(0.6);
    else if (word === "shove") at(b, 1.2, 22, STEEL), big(0.5);
    else if (word === "scares") at(b, 2, 18, STEEL);
    else if (word === "convoy") big(1);
  }
  /** The defense's takeovers (takes/def.ts): the moment it worked, where it happened. True: that was it, and the ordinary glitter stays away. */
  private shows(sim: PlaySim, ev: string): boolean {
    const t = sim.o.take, [word, id] = ev.split(":"), me = t && id === t.by ? sim.byId.get(id) : undefined;
    if (!t || !me) return false;
    const at = (x: number, y: number, high: number, n: number, col: number) => this.sparks.burst(x - HALF, high, -y, n, 7, col, 0.6, 16);
    // (Turf under him as the swipe frees him; his own move is still to be shown.)
    if (word === "won" && t.what === "wrecker") at(me.x, me.y, 0.2, 26, 0x8fd47f);
    if (word !== "star") return false;
    // (The tackle that held: out of the ground. The ball he hung on to: up at his hands, gold. The cut that didn't shake him: at his feet. The passer he got to.)
    if (t.what === "enforcer") at(me.x, me.y, 0.3, 34, 0xd8c39a), (this.hype = 1);
    else if (t.what === "hawk") at(me.x, me.y, 2.1, 34, 0xffd21f), (this.hype = 1);
    else if (t.what === "lockdown") at(me.x, me.y, 0.15, 26, 0x7fd4ff);
    else if (t.what === "wrecker") at(me.x, me.y, 1.2, 34, 0xff6a55), (this.hype = 1);
    else return false;
    this.hot.set(me.id, 2.2);
    return true;
  }
  /** A see-through runner, going where a man isn't yet. Seen through everybody. */
  private ghost() {
    const mat = new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false });
    const g = new THREE.Group();
    const part = (on: THREE.Object3D, geo: THREE.BufferGeometry, y: number, z = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(0, y, z);
      m.renderOrder = 6;
      on.add(m);
      return m;
    };
    const joint = (on: THREE.Object3D, x: number, y: number) => {
      const j = new THREE.Group();
      j.position.set(x, y, 0);
      on.add(j);
      return j;
    };
    // Leaning into it: chest, shoulder pads, helmet.
    part(g, new THREE.CapsuleGeometry(0.22, 0.42, 4, 10), 1.25, 0.08).rotation.x = 0.3;
    part(g, new THREE.CapsuleGeometry(0.16, 0.4, 4, 8), 1.55, 0.17).rotation.z = Math.PI / 2;
    part(g, new THREE.SphereGeometry(0.21, 10, 8), 1.93, 0.28);
    const legs = [-0.16, 0.16].map((x) => {
      const hip = joint(g, x, 0.95);
      part(hip, new THREE.CapsuleGeometry(0.12, 0.3, 3, 8), -0.24);
      part(joint(hip, 0, -0.48), new THREE.CapsuleGeometry(0.085, 0.34, 3, 8), -0.24);
      return hip;
    });
    const arms = [-0.36, 0.36].map((x) => {
      const shoulder = joint(g, x, 1.55);
      part(shoulder, new THREE.CapsuleGeometry(0.08, 0.28, 3, 8), -0.2);
      part(shoulder, new THREE.CapsuleGeometry(0.07, 0.26, 3, 8), -0.42, 0.18).rotation.x = -1.4;
      return shoulder;
    });
    g.userData = { mat, legs, arms };
    this.scene.add(g);
    return g;
  }

  private lastTail: THREE.Vector3 | null = null;
  private jet: { streak: THREE.Group; flash: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>; from: THREE.Vector3; air: object | null; at: number } | null = null;
  /** A rocket: a fat orange-red streak behind the ball, and a burst as it leaves his hand. */
  private rocket(sim: PlaySim, clock: number) {
    const air = sim.o.take?.what === "rocket" ? sim.ball.air : null;
    if (!air && !this.jet) return;
    if (!this.jet) {
      const mat = (color: number, opacity: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false });
      const streak = new THREE.Group();
      // Fat at the ball, gone to a point behind it; a hotter core inside.
      streak.add(new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.03, 1, 10, 1, true), mat(0xe8260a, 0.8)), new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.02, 1, 8, 1, true), mat(0xff6a00, 1)));
      const flash = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), mat(0xff3b0a, 0));
      this.scene.add(streak, flash);
      this.jet = { streak, flash, from: new THREE.Vector3(), air: null, at: -9 };
    }
    const j = this.jet, now = this.ball.position;
    if (air && j.air !== air) {
      [j.air, j.at] = [air, clock];
      j.from.copy(now);
      this.sparks.burst(now.x, now.y, now.z, 40, 8, 0xff2a00, 0.4, 3);
    }
    const age = clock - j.at;
    j.flash.visible = age >= 0 && age < 0.3;
    if (j.flash.visible) {
      j.flash.position.copy(j.from);
      j.flash.scale.setScalar(0.4 + age * 5);
      j.flash.material.opacity = 0.75 * (1 - age / 0.3);
    }
    const len = air ? Math.min(9, j.from.distanceTo(now)) : 0;
    j.streak.visible = len > 0.3;
    if (!j.streak.visible) return;
    const way = now.clone().sub(j.from).normalize();
    j.streak.position.copy(now).addScaledVector(way, -len / 2);
    j.streak.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), way);
    j.streak.scale.set(1, len, 1);
  }

  /** A moonshot leaves its whole arc hanging in the sky. */
  private takeTail(sim: PlaySim, clock: number) {
    this.rocket(sim, clock);
    if (!sim.ball.air || sim.o.take?.what !== "moon") return void (this.lastTail = null);
    const now = this.ball.position, was = (this.lastTail ??= now.clone());
    const n = Math.min(10, Math.ceil(was.distanceTo(now) / 0.9));
    for (let k = 1; k <= n; k++) {
      const u = k / n;
      this.sparks.emit(was.x + (now.x - was.x) * u, was.y + (now.y - was.y) * u, was.z + (now.z - was.z) * u, 0, 0, 0, 0x3d63b8, 1.1, 0);
    }
    was.copy(now);
  }

  private cleared = false;
  /** Nobody stands between the camera and him, nor right in front of it (his takeover's moment). */
  private clear(id: string | undefined, foe?: string, land?: readonly [number, number]) {
    const him = id ? this.rigs.get(id) : undefined;
    if (!him && !this.cleared) return;
    this.cleared = !!him;
    const [cx, cz] = [this.camera.position.x, this.camera.position.z];
    const [dx, dz] = him ? [him.root.position.x - cx, him.root.position.z - cz] : [0, 0];
    const far = Math.hypot(dx, dz) || 1;
    for (const r of this.rigs.values()) {
      const [x, z] = [r.root.position.x - cx, r.root.position.z - cz];
      // (How far along the look, and how far off it: the view opens out about as fast as it goes away.)
      const along = (x * dx + z * dz) / far;
      const aside = Math.abs(x * dz - z * dx) / far;
      // (Receiver against corner: only whoever is in the way of the two of them.)
      const hide = !!him && r !== him && (foe ? r !== this.rigs.get(foe) && along > -2 && along < far - 0.35 && aside < 2.4 : Math.hypot(x, z) < far + 1.5 && (along < far - 0.6 || aside < 1.3));
      // (The ball on its way to him: nor anybody in front of where it comes down.)
      let front = false;
      if (land && !hide && r !== him && r !== this.rigs.get(foe ?? "")) {
        const [lx, lz] = [land[0] - HALF - cx, -land[1] - cz], len = Math.hypot(lx, lz) || 1;
        const to = (x * lx + z * lz) / len;
        front = to > -2 && to < len + 0.8 && Math.abs(x * lz - z * lx) / len < 2.2;
      }
      // (Nor a teammate who fills a third of the picture because the camera stands next to him.)
      const big = !!him && !!foe && r !== him && r !== this.rigs.get(foe) && Math.hypot(x, z) < 4.6;
      r.root.visible = r.shadow.visible = !hide && !front && !big;
    }
  }
  private wayOut: Tunnel | null = null;
  private lensOff = false;
  /** The Lot's end: whoever lost and comes within three yards of the lens isn't drawn. */
  private offTheLens(sim: PlaySim) {
    const end = this.ended?.clear ? this.ended : null;
    if (!end && !this.lensOff) return;
    this.lensOff = !!end;
    for (const e of sim.ents) {
      const r = this.rigs.get(e.id);
      if (r) r.root.visible = r.shadow.visible = !end || !atLens(e.side !== end.won, r.root.position, this.camera.position);
    }
  }
  private laneLight: LaneLight | null = null;
  private markedOf: PlaySim | null = null;
  /** The runner's takeovers, each its own picture (take-marks.ts). Made for the first one that has one. */
  private marks: TakeMarks | null = null;
  /** What they are painted with, built before the snap (take-warm.ts). */
  private takeWarm: TakeWarm | null = null;
  private readonly spotOf = (id: string) => this.rigs.get(id)?.hips(new THREE.Vector3());
  private marked(sim: PlaySim, cut: boolean, dt: number) {
    const t = sim.o.take;
    if (cut) this.marks?.clear();
    // (On his first down already, while everything else is being loaded: when a takeover lights there is nothing left to do.)
    if ((t || this.you) && this.ready && !this.lost) (this.takeWarm ??= new TakeWarm(this.renderer, this.scene, this.camera, this.look.first)).step();
    if (!t || !/^(reel|wreck|frenzy|freight|ankles|dozer|cutback|angry|armor|extra|screen|slot|caller|bull|bully|reroute|sees|island|erased|leap|bait|street|takeaway|pickartist|wrecker|corner|untouchable|unblockable|collapse|stuffer|noyards|neverquits|fresh|droprob|ninth|wall|robber|freerunner|jars|greenlight|nofly|everywhere|lightsout)$/.test(t.what)) return void this.marks?.tick(sim, null, this.camera, dt);
    if (!this.marks) {
      this.marks = new TakeMarks(HALF, () => {
        // (Caught in a stride, as broad as a man in pads.)
        const mesh = this.ghost(), { mat, legs, arms } = mesh.userData as { mat: THREE.MeshBasicMaterial; legs: THREE.Group[]; arms: THREE.Group[] };
        mesh.scale.set(1.9, 1.4, 1.9);
        legs.forEach((l, k) => ((l.rotation.x = k ? -0.75 : 0.6), ((l.children[1] as THREE.Group).rotation.x = k ? 0.5 : 1.1)));
        arms.forEach((a, k) => (a.rotation.x = k ? 0.8 : -0.8));
        return { mesh, mat };
      }, (id) => this.rigs.get(id)?.start("stumble", 0.6), this.spotOf);
      this.scene.add(this.marks.group);
    }
    const r = this.rigs.get(t.by), hips = r?.hips(_b1);
    this.marks.tick(sim, r && hips ? { x: hips.x, y: hips.y, z: hips.z, face: r.heading } : null, this.camera, dt);
  }
  /** A Career player's takeover has just come on: he makes something of it, once, before the snap and only if nothing else is going on. */
  private came: { sim: PlaySim; at: [number, number] } | null = null;
  private comesOn(sim: PlaySim, me: string, id: string | undefined, star: boolean) {
    const r = this.rigs.get(me);
    if (!r || !arcadeFootball() || !this.real) return;
    if (/^to[A-Z]/.test(r.doing)) {
      // (The snap, or a thumb that walks him somewhere, ends it there and then.)
      if (sim.phase !== "pre" || !this.came || Math.hypot(r.spot[0] - this.came.at[0], r.spot[1] - this.came.at[1]) > 0.3) r.quit();
      return;
    }
    // (Not with his hands under the center, not on his way to his spot, and only once it is here to be shown.)
    if (!id || this.came?.sim === sim || sim.phase !== "pre" || r.going || (!star && r.held?.id === "stQbUnder") || !has(id, "nfl")) return;
    if (r.show(id, { in: 0.22, out: 0.3 })) this.came = { sim, at: [...r.spot] };
  }
  /** A career player's takeover: its emblem on the grass under him, turning toward the camera's up. */
  private under: { key: string; mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; in: number } | null = null;
  private paintUnder(e: Ent | undefined, art: { key: string; canvas: HTMLCanvasElement; color: string } | undefined, clock: number, dt: number) {
    if (!e || !art) {
      if (this.under) ((this.under.mesh.visible = false), (this.under.in = 0));
      return;
    }
    if (this.under?.key !== art.key) {
      this.dropUnder();
      const map = new THREE.CanvasTexture(art.canvas);
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
      mesh.rotation.x = -Math.PI / 2;
      mesh.renderOrder = 4;
      this.scene.add(mesh);
      this.under = { key: art.key, mesh, in: 0 };
    }
    const u = this.under!;
    u.in = Math.min(1, u.in + dt * 3);
    const pop = 1 - (1 - u.in) ** 3;
    u.mesh.visible = true;
    u.mesh.position.set(e.x - HALF, 0.055, -e.y);
    u.mesh.scale.setScalar((5.4 + Math.sin(clock * 4) * 0.18) * (1.5 - 0.5 * pop));
    // Upright to whoever is looking: a defender's camera is on the other side.
    u.mesh.rotation.z = Math.atan2(this.camera.position.x - u.mesh.position.x, this.camera.position.z - u.mesh.position.z);
    // Brighter than white paint, so it gives off a little light.
    u.mesh.material.color.setScalar(1.25 + Math.sin(clock * 4) * 0.12);
    u.mesh.material.opacity = 0.95 * pop;
  }
  private dropUnder() {
    if (!this.under) return;
    this.scene.remove(this.under.mesh);
    this.under.mesh.geometry.dispose();
    this.under.mesh.material.map?.dispose();
    this.under.mesh.material.dispose();
    this.under = null;
  }

  /** Tell the stage what just happened in the play, so bodies react. */
  private judge = 27;
  private judgeX = 11;
  /** An incomplete pass on its way to the ground. */
  private loose: { p: THREE.Vector3; v: THREE.Vector3 } | null = null;
  /** How fast the ball was going (yards a second) on the last frame it was in the air. */
  private lastBall = new THREE.Vector3();
  /** The score, and the down and yards to go (0 = between downs), for a place that has a board to put them on: a Park
   *  field (components/park/fields). The stadium has no such call and nothing happens there. */
  score(home: number, away: number, down = 0, toGo = 0) {
    this.told = down;
    this.toldGo = toGo;
    (this.arena as { setScore?: (h: number, a: number, d: number, t: number) => void } | null)?.setScore?.(home, away, down, toGo);
  }
  /** Five on five at the Lot, or a career game (the big game's own rules, arcade). Its tackles are asked for with the first word of a play: the field is there by then. */
  private lot(sim: PlaySim): boolean {
    return !sim.free && arcadeFootball() && (!!parkField() || this.career) && has("lyDrag", "nfl");
  }
  /** Five on five at the Lot: his jukes, spins and hurdles are the ones of ONE ON ONE (run-one.ts), never the same twice running. */
  private lotMoves = 0;
  private moves(sim: PlaySim, kind: "juke" | "spin" | "hurdle" | "stiff", car: Ent, run: Rig): boolean {
    if (kind === "stiff") {
      // (With his empty hand, whichever side the man is on: here nobody has moved the ball to the other arm for it.)
      const near = Math.min(9, ...sim.ents.filter((x) => x.side !== car.side).map((x) => Math.hypot(x.x - car.x, x.y - car.y))), way = run.ballArm === 0 ? 1 : -1;
      const arm = moveLook({ kind, way, speed: Math.hypot(car.vx, car.vy), won: true }, near, this.lotMoves++, run.last["one"]);
      if (!arm) return false;
      run.last["one"] = arm.id;
      return run.show(arm.id, { flip: arm.flip, in: 0.06, out: 0.14, secs: arm.secs, from: arm.from });
    }
    const to = kind === "juke" ? (sim.mirrorAct ? 0 : ((sim as unknown as { jukeDir?: number }).jukeDir ?? 0)) || Math.sign(car.vx) || 1 : Math.sign(car.vx) || 1, way = to * Math.cos(run.heading) < 0 ? -1 : 1;
    const near = Math.min(99, ...sim.ents.filter((x) => x.side !== car.side && x.stun <= 0 && x.pose !== "down").map((x) => Math.hypot(x.x - car.x, x.y - car.y)));
    const look = moveLook({ kind, way, speed: Math.hypot(car.vx, car.vy), won: near < 2.5 ? true : null }, near, this.lotMoves++, run.last["one"]);
    if (!look) return false;
    run.last["one"] = look.id;
    return run.show(look.id, { in: 0.06, out: 0.14, secs: look.secs, from: look.from });
  }
  /** Career: he has picked this one himself, and that is what is seen. */
  private picked(id: string, slot: string): boolean {
    return !!this.anims[id]?.[slot];
  }
  /** Five on five and career: who has his eyes on the ball (the head only, his body does what it does). */
  private had5 = new Map<string, number>();
  private eyes5(sim: PlaySim, e: Ent, r: Rig, has: boolean): ToBall | null {
    if (!this.lot(sim)) return null;
    const air = sim.ball.air, p = this.ball.position;
    let k = 0;
    if (air) {
      const left = air.dur - air.t, his = air.to === e.id;
      if (his || (e !== sim.qb && Math.hypot(air.x1 - e.x, air.y1 - e.y) < EYES.yards)) k = clamp(((his ? EYES.his : EYES.near) - left) / 0.3, 0, 1);
      this.had5.delete(e.id);
    } else if (has && e !== sim.qb && sim.phase === "run") {
      // (Into his arms, and only then up the field.)
      const at = this.had5.get(e.id) ?? (this.had5.set(e.id, this.now), this.now);
      k = clamp((EYES.after - (this.now - at)) / 0.2, 0, 1) * 0.9;
    }
    if (k < 0.01) return null;
    const to = [p.x, p.y, p.z] as const;
    return { at: to, k: [0, 0], palm: 0, trunk: [0, 0], look: to, eyes: k };
  }
  /** What the ground slides back under a tackle that goes only a share of its way (run-after.ts `lotDown`). */
  private towed(t: { id: string; speed: number; share: number }, face: number, tall: number) {
    const back = (1 - t.share) * goesOn(t.id) * tall;
    return back > 0.05 ? { x: -Math.sin(face) * back, z: Math.cos(face) * back, speed: t.speed } : undefined;
  }
  /** Moves shown with the press, before the game has said so (two phones): the game's own word for one is not shown a second time. */
  private shownEarly = new Map<string, number>();
  early(sim: PlaySim, ev: string) {
    const at = this.shownEarly.get(early(ev));
    if (at !== undefined && sim.t >= at && sim.t - at < 0.9) return;
    this.events(sim, [ev]);
    this.shownEarly.set(early(ev), sim.t);
  }
  events(sim: PlaySim, events: string[]) {
    // (What a runner's takeover is seen by: takes/rb.ts.)
    const his = sim.o.take?.what;
    if (his === "ankles" || his === "freight") void want("nfl-lay");
    else if (his === "dozer" || his === "angry") void want("nfl-knockouts");
    else if (his === "reel") void Promise.all([want("nfl-fpark"), want("nfl-wild")]);
    if (events.length && !sim.free && (parkField() || (this.career && arcadeFootball()))) void want("nfl-lay");
    for (const ev of events) {
      const shown = this.shownEarly.get(early(ev));
      // (First of all: some words are done with before the end of this.)
      this.marks?.said(sim, ev, this.spotOf);
      if (shown !== undefined) {
        this.shownEarly.delete(early(ev));
        if (sim.t >= shown && sim.t - shown < 1.2) continue;
      }
      this.arena?.event(ev, sim);
      const car = sim.carrier();
      const rig = (id: string | undefined | null) => (id ? this.rigs.get(id) : undefined);
      if (ev === "catch" || ev === "pick") {
        const r = rig(sim.ball.held);
        if (r) r.grab = { kind: ev === "pick" ? "jump" : (r.grab?.kind ?? "hands"), t: 0.001 };
        if (r && this.real && !r.taking && r.doing !== "wrPopHold") this.reach(sim, sim.byId.get(sim.ball.held!)!, r, ev === "pick" ? (sim.ball.y > 8 ? "jump" : "hands") : "hands", 0);
      } else if (ev.startsWith("catch:")) {
        const [, kind, id] = ev.split(":");
        const r = rig(id);
        if (r?.grab) r.grab.kind = kind as CatchLook;
      } else if (ev === "fumble" && arcadeFootball() && this.real) {
        this.fum = { from: this.ball.position.clone(), to: null, t: 0, who: "", is: "loose", left: 0 };
      } else if (ev === "inc") {
        const res = sim.result;
        const r = rig(res?.target);
        const who = res?.target ? sim.byId.get(res.target) : undefined;
        // (Arcade: only a ball he really had a hand on: not one that sailed by.)
        const his = !arcadeFootball() || res?.note === "Dropped" || !!res?.by;
        if (r && who && r.taking && this.real && his && r.hands.distanceTo(this.ball.position) < 2.2) {
          // It was there and he hasn't got it.
          const bad = this.missed?.sim === sim && res?.target === sim.oo?.me && has(this.missed.id, "nfl") ? this.missed : null;
          const id = bad?.id ?? drop2(r.about(who), this.when(sim, r), r.last["drop"]) ?? dropMove(r.about(who), this.when(sim, r), r.last["drop"]);
          r.last["drop"] = id;
          r.grab = null;
          if (LAID_OUT.has(r.doing)) r.stayDown();
          else r.show(id, { top: !bad || id === "dmSafe" || id === "dmRun", in: 0.14, out: 0.4, ...(bad ? { from: bad.frame / lengthOf(id as FootballMove) / 30 } : {}) });
        } else if (r?.grab) r.grab.t = Math.max(r.grab.t, 0.001);
        const p = this.ball.position.clone();
        const d = res?.by ? sim.byId.get(res.by) : undefined;
        const near = arcadeFootball() ? his : !!r && r.hands.distanceTo(p) < 1.6;
        const v = this.lastBall.clone();
        // Knocked away: off to the side, away from the man who got a hand on it. Dropped: straight down off his hands.
        if (d && near) v.set(p.x >= d.x - HALF ? 5 : -5, 4.5, p.z >= -d.y ? 3 : -3);
        else if (near) v.multiplyScalar(0.15).setY(2.2);
        else v.multiplyScalar(0.6);
        // (Off the very hand that hit it: it had one step left to go.)
        const hitter = arcadeFootball() && d ? this.rigs.get(d.id) : undefined;
        if (hitter && /^sw/.test(hitter.doing) && hitter.near(p, _b1).distanceTo(p) < 1.2) p.copy(_b1);
        this.loose = { p, v };
      }
      if (ev === "td") {
        const kit = this.lastKit;
        const mine = sim.result?.defTd ? (kit?.swap ? kit.oc : "#ffffff") : (kit?.swap ? "#ffffff" : (kit?.oc ?? "#ffffff"));
        this.flashColor.set(mine);
        this.flash = 1;
        this.show = { t: 0, x: sim.ball.x, y: sim.result?.defTd ? -sim.o.los - 2 : 102 - sim.o.los, n: 0 };
        this.stadium.celebrate("TOUCHDOWN", mine);
        this.sparks.burst(sim.ball.x - HALF, 1.5, -sim.ball.y, 60, 12, 0xffd21f, 0.9, 14);
      } else if (ev === "pick" || ev === "fumble") {
        this.flashColor.set("#ffffff");
        this.flash = 0.7;
        this.stadium.celebrate(ev === "pick" ? "INTERCEPTION" : "FUMBLE", "#e33d3d");
        this.sparks.burst(sim.ball.x - HALF, 1.5, -sim.ball.y, 30, 9, 0xffffff, 0.5, 10);
      } else if (ev === "sack") {
        this.stadium.celebrate("SACK", "#e33d3d");
        this.sparks.burst(sim.qb.x - HALF, 1.2, -sim.qb.y, 26, 8, 0xffffff, 0.45, 10);
      } else if (ev === "truck" || ev === "broken") this.sparks.burst(sim.ball.x - HALF, 1.4, -sim.ball.y, 22, 8, 0xffe27a, 0.4, 10);
      else if (this.shows(sim, ev)) continue;
      else if (ev.startsWith("star:")) {
        const st = sim.byId.get(ev.slice(5));
        if (st) {
          this.sparks.burst(st.x - HALF, 1.6, -st.y, 28, 7, 0xffd21f, 0.6, 4);
          this.hot.set(st.id, 2.2);
        }
      }
      if (ev === "pass" || ev === "run" || ev === "sack" || ev === "broken" || ev === "truck" || ev === "pick" || ev === "fumble") {
        // Every hit: turf kicked up and a ring that races out across the grass.
        const big = ev !== "pass" && ev !== "run";
        this.sparks.burst(sim.ball.x - HALF, 0.3, -sim.ball.y, big ? 34 : 20, big ? 9 : 6, 0x6fbf62, 0.55, 22);
        this.waves.push({ x: sim.ball.x, y: sim.ball.y, t: 0, col: big ? 0xffffff : 0xdfffe0 });
      }
      if (ev === "juke" || ev === "spin") this.sparks.burst(sim.ball.x - HALF, 0.2, -sim.ball.y, 10, 4, 0x8fd47f, 0.35, 18);
      if (ev === "snag:perfect" || ev === "snag:good") this.sparks.burst(sim.ball.x - HALF, 2.4, -sim.ball.y, 18, 6, 0x9fe8ff, 0.45, 6);
      const joy = this.arena ? joyOf(ev, sim) : null;
      if (joy && this.arena) this.arena.joy = joy;
      if (ev === "td" || ev === "pick" || ev === "fumble" || ev.startsWith("ko:")) this.hype = 1;
      else if (ev === "catch" && this.arena) this.hype = Math.max(this.hype, caughtAt(sim.ball.y));
      else if (ev === "sack" || ev === "catch" || ev === "broken" || ev === "truck") this.hype = Math.max(this.hype, 0.55);
      const st = (id: string | undefined | null, slot: string) => this.style(id, slot);
      this.sees(sim, ev);
      // (Cutback King: the turf flies where he plants and goes the other way.)
      if (ev.startsWith("cutback:") && car) this.sparks.burst(car.x - HALF, 0.15, -car.y, 34, 6, 0x8fd47f, 0.6, 20), (this.hype = Math.max(this.hype, 0.7));
      if (this.real && this.made(sim, ev)) continue;
      if (ev.startsWith("throw:")) rig(sim.qb.id)?.start("throw", st(sim.qb.id, "throw") === "cannon" ? 0.5 : st(sim.qb.id, "throw") === "quick" ? 0.34 : 0.42, 1, st(sim.qb.id, "throw"));
      else if (ev === "juke") rig(car?.id)?.start("juke", st(car?.id, "juke") === "hesi" || st(car?.id, "juke") === "dead" ? 0.42 : 0.3, (car?.vx ?? 0) >= 0 ? 1 : -1, st(car?.id, "juke"));
      else if (ev === "truck") rig(car?.id)?.start("truck", 0.5, 1, st(car?.id, "power"));
      else if (ev === "spin") rig(car?.id)?.start("spin", 0.42, (car?.vx ?? 0) >= 0 ? 1 : -1, st(car?.id, "spin"));
      else if (ev === "dive") rig(car?.id)?.start("dive", 0.6, 1, st(car?.id, "dive"));
      // (Body Armor: an arm on him doesn't make him stagger.)
      else if ((ev === "broken" && sim.o.take?.what !== "armor") || ev === "ankles") rig(car?.id)?.start("stumble", 0.5);
      else if (ev === "lunge") {
        rig(sim.userDef)?.start("tackle", 0.6, 1, st(sim.userDef, "tackle"));
        if (sim.userDef && st(sim.userDef, "tackle") !== "wrap") this.laid.add(sim.userDef);
      }
      else if (ev === "swat") rig(sim.userDef)?.start("swat", 0.55, 1, st(sim.userDef, "cover"));
      else if (ev === "strip") rig(sim.userDef)?.start("shed", 0.4, 1);
      else if (ev === "shed") rig(sim.userDef)?.start("shed", 0.35, 1);
      else if (ev === "pass" || ev === "run" || ev === "sack") {
        rig(sim.result?.by)?.start("tackle", 0.7, 1, st(sim.result?.by, "tackle"));
        if (sim.result?.by && st(sim.result.by, "tackle") !== "wrap") this.laid.add(sim.result.by);
      }
      else if (ev === "td") {
        const who = sim.result?.defTd ? sim.ball.held : (sim.result?.target ?? car?.id);
        const how = st(who, "td");
        rig(who)?.start(how || "spike", how ? 1.7 : 0.7);
      }
    }
    // (Once it is settled who is in the tackle.)
    if (this.due) this.finish(sim);
  }

  /** A number both phones have, for picking versions. */
  private when(sim: PlaySim, r: Rig) {
    return Math.round(sim.o.los * 7) + this.toGo * 131 + r.nth * 977;
  }
  /** A man goes for the ball: picks how, once (again only if it turns into another kind of catch in time). */
  /** Free football, after the catch (run-after.ts): one corner has him, `air:tackle:<one>:<other>`; the runner is the one with the ball. Both on one spot of the grass from here on, as in every tackle. */
  private broughtDown(runner: string, tackler: string, now: number, over = false, air = false, others: readonly string[] = [], left = 99): boolean {
    const [him, foe] = [this.rigs.get(runner), this.rigs.get(tackler)];
    if (!him || !foe) return false;
    const [x, y] = him.spot, from = turn(him.heading, Math.atan2(foe.spot[0] - x, foe.spot[1] - y)), laid = has("lyDrag", "nfl") && (foe.doing === "lnLow" ? "low" : LUNGES.test(foe.doing) || foe.doing.startsWith("dv") || (has("lyWrap", "nfl") && "stands")), side = (r: Rig) => turn(him.heading, Math.atan2(r.spot[0] - x, r.spot[1] - y));
    // (TWO ON TWO: the other corner has him too, from the other side.)
    const other = air || over ? undefined : others.map((id) => this.rigs.get(id)).find((r): r is Rig => !!r && r !== foe && !/^(ly|tk|ls|ov(Slide|Pound)|up|ad)/.test(r.doing) && Math.hypot(r.spot[0] - x, r.spot[1] - y) < HELPS && side(r) * (from || 1) < 0), both = other && has("tkGang3", "nfl") ? gangDown(from, this.lastDown, has("lyTwo", "nfl")) : null;
    // (From the side he never goes down as the man before him from the side did, whatever came in between.)
    const sideways = arcadeFootball() && Math.abs(from) >= 0.8 && Math.abs(from) <= 2.2, was = sideways ? (this.lastSide ?? this.lastDown) : this.lastDown;
    const first = both && both.id !== this.lastSide ? both : bringDown(from, was, this.tackles++, over, laid, !arcadeFootball());
    // (Lying over the goal line without a touchdown would look like robbery; and running straight at the fence he would lie behind it.)
    // (Thrown away from his man he would go through the fence: then only the ones that lay him down on the spot.)
    const besideFence = (from > 0 === Math.cos(him.heading) >= 0 ? x : FIELD_W - x) < 2.6;
    const stopped = over || air || !has("tkSling", "nfl") ? null : shortOf(first.id, besideFence ? Math.PI * (from < 0 ? -1 : 1) : from, Math.min(left, toSide(x, him.heading, FIELD_W)), him.tall, this.tackles, was);
    const { t, face } = keepIn(air ? { ...OUT_OF_THE_AIR, flip: false } : (stopped ?? first), x, him.heading, him.tall, FIELD_W);
    this.lastDown = him.last["down"] = foe.last["tackle"] = t.id;
    if (sideways) this.lastSide = t.id;
    this.fellAt = now;
    this.fell = [runner, tackler];
    const o = { keeps: true, flip: t.flip, hold: true, speed: t.speed, ground: { x, y, face } };
    him.show(t.id, { ...o, in: 0.08 });
    if (both && other && !stopped) other.show(`${t.id}c`, { ...o, in: clamp(0.08 + 0.1 * Math.abs(Math.hypot(other.spot[0] - x, other.spot[1] - y) - 1.3), 0.12, 0.24), far: him.tall / other.tall });
    // (The further off he is, the longer he takes into it: nobody is snapped there.)
    return foe.show(`${t.id}b`, { ...o, in: clamp(0.08 + 0.1 * Math.abs(Math.hypot(foe.spot[0] - x, foe.spot[1] - y) - 1.3), over || /^cv/.test(foe.doing) ? 0.2 : 0.12, 0.24), far: him.tall / foe.tall });
  }
  /** Free football: two men up for one ball touch, and what it does to each (bumps.ts). Also how he comes down after it. */
  private jostled(sim: PlaySim, ev: string): boolean {
    const men = sim.free?.men;
    if (!men) return false;
    if (ev.startsWith("air:tackle:")) {
      const [, , a = "", b = ""] = ev.split(":");
      // (He jumped, and the man stood: taken out of the air.)
      const mv = moveOf(sim), air = mv?.kind === "hurdle" && mv.won === false && sim.t - mv.at < 0.8 && has(OUT_OF_THE_AIR.id, "nfl");
      const [him, foe] = b === sim.free!.held ? [b, a] : [a, b];
      return this.broughtDown(him, foe, sim.free!.t, false, air, cornersOf(sim).map((c) => c.id), toGoal(sim, him));
    }
    // (He throws himself at him: that is what a cut answers, so it is to be seen: he sinks at once, is laid out a quarter of a second later and stays so until 0.5, over the moments he can grab from (RUNS.lunge.tells).)
    if (ev.startsWith("air:lunge:")) {
      // (The one who comes for the quarterback somebody plays: he sinks as long as the rules let him, and is laid out as he throws himself.)
      const q8 = sim as unknown as { rushMan?: { id: string }; rushTells?: { tells: number } | null }, r8 = q8.rushMan?.id === ev.split(":")[2] ? this.rigs.get(q8.rushMan!.id) : undefined;
      if (r8) {
        this.comes8 = { at: sim.t, slips: null };
        return r8.show("ovLunge", { in: 0.09, out: 0.16, from: 0.03, speed: (0.95 * LAID_AT) / ((q8.rushTells?.tells ?? 0.3) + 0.05) });
      }
      const m = men.find((x) => x.id === ev.split(":")[2]), o = m && men.find((x) => x.side !== m.side), near = !!m && !!o && Math.hypot(o.x - m.x, o.y - m.y) < CLOSE_UP;
      // (With no room for a bound he goes into him with one step.)
      const r = m && this.rigs.get(m.id);
      // (For his legs: down at once, so that a jump is what answers it.)
      if (r && ev.endsWith(":low") && has("lnLow", "nfl")) return r.show("lnLow", { in: r.doing ? 0.09 : 0.05, out: 0.16, from: 0.03, speed: 0.95 });
      // (Out of a turn he comes into it a little slower.)
      return !!r && r.show(near ? "ovGrab" : "ovLunge", { in: /^ls/.test(r.doing) ? 0.18 : r.doing ? 0.11 : 0.07, out: 0.16, from: 0.03, speed: 0.95 });
    }
    // (A cut has lost the corner: his feet go on the way he was going.)
    if (ev.startsWith("air:cut:")) {
      const [, , a = "", b = ""] = ev.split(":"), him = this.rigs.get(a), foe = this.rigs.get(b);
      if (!him || !foe) return false;
      // (By the move the rules say it was, and to that side; the runner begins it in this very picture.)
      const mv = moveOf(sim), won = mv?.won && mv.foe === b ? mv : null, flip = won ? won.way > 0 : turn(foe.heading, Math.atan2(him.spot[0] - foe.spot[0], him.spot[1] - foe.spot[1])) > 0;
      // (In the air already: he comes down on nothing, each time another way.)
      if (LUNGES.test(foe.doing) && foe.through > 0.12 && has("lsFace", "nfl")) return foe.show((foe.last["beaten"] = beatenBy(this.beaten++, foe.last["beaten"], won?.kind)), { flip, in: 0.09, out: 0.18, speed: 1.25 });
      // (TWO ON TWO, the last man, who comes from in front without a lunge: this near he has thrown himself at him all the same.)
      if (!foe.doing && !men.some((x) => x.id === b) && Math.hypot(him.spot[0] - foe.spot[0], him.spot[1] - foe.spot[1]) < DIVES && has("lsFace", "nfl")) return foe.show((foe.last["beaten"] = beatenBy(this.beaten++, foe.last["beaten"], won?.kind)), { flip, in: 0.16, out: 0.2, speed: 1.25 });
      return foe.show("adStumble", { flip, in: 0.07, out: 0.22 });
    }
    if (/^air:ran:.*:(touchdown|out|free)$/.test(ev)) for (const x of men) if (LUNGES.test(this.rigs.get(x.id)?.doing ?? "")) this.slider = { who: x.id, at: 0 };
    if (ev.startsWith("air:ran:") && ev.endsWith(":touchdown")) {
      if (this.tds !== null) this.tds++;
      const id = ev.split(":")[2] ?? "", m = men.find((x) => x.id === id), foe = m && men.find((x) => x.side !== m.side && x.down <= 0 && !x.leap && Math.hypot(x.x - m.x, x.y - m.y) < GOT_HIM);
      // (With his man on him, on his feet: he is brought down, and falls over the line with it. No dance then: he is glad of it down there.)
      if (m && foe && !m.leap && this.broughtDown(id, foe.id, sim.free!.t, true)) return true;
      this.scored = id;
      return true;
    }
    if (ev.startsWith("air:up:")) {
      const r = this.rigs.get(ev.split(":")[2] ?? "");
      if (r) r.touchedOn = null;
      return false;
    }
    for (const t of bumpOf(ev, men)) {
      const r = this.rigs.get(t.who), m = men.find((x) => x.id === t.who);
      if (!r) continue;
      // (On his feet it is only his running that shows it.)
      // (Mossed: he is falling already, and that is the touch that is seen.)
      if (!m?.leap || m.leap.kind === "dive" || r.doing.startsWith("moss") || ready(t.id, "nfl") !== t.id) continue;
      r.touchedOn = t.side;
      r.show(t.id, { flip: t.flip, in: 0.05, out: 0.2 });
    }
    const who = ev.startsWith("air:land:") ? this.rigs.get(ev.split(":")[2] ?? "") : undefined, l = who && landOf(ev, who.touchedOn);
    if (!who || !l || ready(l.id, "nfl") !== l.id || (this.scored !== null && who === this.rigs.get(this.scored))) return false;
    who.touchedOn = null;
    const falls = l.id !== "adStumble";
    return who.show(l.id, { flip: l.flip, in: 0.07, out: 0.28, ...(falls ? { hold: true, ground: { x: who.spot[0], y: who.spot[1], face: who.heading } } : {}) });
  }
  /** Free football: each man of it as he is seen (air-men.ts). What becomes of him is read off him, not told in words. */
  private airMen = new Map<string, AirMan>();
  private catchFiles: Promise<void> | null = null;
  private passing = new PasserShow();
  private onePasser = new OnePasser();
  /** ONE ON ONE: the one who throws, seen as a quarterback (passer.ts); `way` = where the attack goes, 1 or -1. Null: nobody just now. */
  private threw1: { passer: Passer; has: boolean; way: 1 | -1 } | null = null;
  private wasPasser: string | null = null;
  private throwing(sim: PlaySim) {
    const s = sim as unknown as OneRules & { throwsAt?: number; passer?: Passer | null; way?: number; kind?: string; cb?: { y: number; vy: number } | null; wr: { y: number; vy: number } }, f = sim.free;
    this.threw1 = null;
    if (!f || s.passer || (f.feel ?? "A") === "A" || typeof s.throwAt0 !== "number" || !this.real) return;
    let back = false;
    for (const a of this.airMen.values()) if (a.flick) back = true;
    // (He waits until the corner is in front of his man, but not far: how long that takes at the speed they have.)
    // (And one who looks until his man is open says himself when: open-one.ts.)
    let likely = s.throwsAt ?? s.throwAt0;
    if (s.throwsAt === undefined && s.cb && Number.isFinite(likely) && s.gone < 0) {
      const w1 = (s.way ?? 1) < 0 ? -1 : 1, lead = (s.cb.y - s.wr.y) * w1, more = (s.cb.vy - s.wr.vy) * w1, last = s.throwAt0 + WAITS;
      for (likely = Math.max(likely, sim.t); likely < last; likely += 0.05) if (((l) => l > 0.3 && l < AHEAD1)(lead + more * (likely - sim.t))) break;
      likely = Math.min(likely, last);
    }
    const one = this.onePasser.says({ t: sim.t, gone: s.gone, likely, throwAt0: s.throwAt0, flicked: s.flicked, high: /^(deep|fade|shoulder|over|wide)$/.test(s.kind ?? ""), qb: s.qb, wr: s.wr, held: f.held, ball: !!f.ball }, back);
    if (one) this.threw1 = { ...one, way: (s.way ?? 1) < 0 ? -1 : 1 };
  }
  /** Free football, somebody plays the quarterback: the one who comes for him misses, or has him. */
  private rush9: object | null = null;
  /** When he sank for it, and the step aside that was seen in answer to it. */
  private comes8: { at: number; slips: NonNullable<Passer["slips"]> | null } | null = null;
  /** What the quarterback is seen to do: as the rules say it, but he slips a man in the moment he steps out of his way. They only know that he has once the other one is past. */
  private slipped8(sim: PlaySim, p: Passer, q: Ent): Passer {
    const c = this.comes8, by = (sim as unknown as { rushMan?: { id: string; x: number; y: number } }).rushMan;
    if (!c || !by) return p;
    if (sim.t < c.at || sim.t - c.at > 1.6) return ((this.comes8 = null), p);
    const side = q.x - by.x, out = Math.sign(side || q.vx) * q.vx;
    if (!c.slips && sim.t - c.at > 0.12 && p.does === "stands" && out > STEPS_OUT && Math.hypot(side, q.y - by.y) < 3.4) c.slips = { at: sim.t, by: by.id, way: q.vx > 0 ? 1 : -1, clean: true };
    return c.slips ? { ...p, slips: c.slips } : p;
  }
  private rushed(sim: PlaySim, r: Rig, q: Ent, p: Passer) {
    const what = p.slips && p.slips !== this.rush9 && p.slips.at >= sim.t - 0.1 ? p.slips : p.hit && p.does === "down" && p.hit !== this.rush9 ? p.hit : null;
    if (!what) return;
    this.rush9 = what;
    const by = sim.byId.get(what.by), foe = by && this.rigs.get(by.id);
    if (!by || !foe) return;
    // (He had thrown himself at him: he comes down on his chest and slides, and gets up when the rules let him come again.)
    if (what === p.slips && LUNGES.test(foe.doing)) return void (this.slider = { who: by.id, at: 0 });
    if (what === p.slips) return void foe.show(whiffOf(foe.about(by), this.when(sim, foe), p.slips.clean), { flip: turn(foe.heading, Math.atan2(q.x - by.x, q.y - by.y)) < 0, in: 0.08, out: 0.25 });
    // (Hit as he threw it, his arm has come through by now, and the two of them go down like any other two: from in front, straight over.)
    const going = Math.hypot(q.vx, q.vy) > 1.5 ? Math.atan2(q.vx, q.vy) : r.heading, from = turn(going, Math.atan2(by.x - q.x, by.y - q.y));
    const id = r.doing.startsWith("thHit") && Math.abs(from) < 1 ? ready("tkFront2", "nfl") : tackleMove({ from, runner: Math.hypot(q.vx, q.vy), tackler: Math.hypot(by.vx, by.vy), sack: true, load: 0, close: false, heavier: (by.p.wt || 210) - (q.p.wt || 210), help: false, more: false }, r.about(q), this.when(sim, r), r.last["down"], undefined);
    r.last["down"] = foe.last["tackle"] = id;
    const o = { flip: from > 0, hold: true, in: 0.1, ground: { x: r.spot[0], y: r.spot[1], face: going } };
    r.show(id, o);
    foe.show(`${id}b`, { ...o, in: 0.16, far: r.tall / foe.tall });
    // (From now on they lie there: how long, and who gets up when, is the same as after any other tackle.)
    this.fellAt = sim.free!.t;
    this.laid.add(by.id);
  }
  /** A ball that has just left his hand: from where that was drawn to where the rules have it, in a moment. */
  private leaves9: { ball: object | null; by: THREE.Vector3; t: number } = { ball: null, by: new THREE.Vector3(), t: 9 };
  private leaving(sim: PlaySim, dt: number): number {
    const l = this.leaves9, ball = sim.free!.ball!, p = this.ball.position, who = (sim as { passer?: Passer | null }).passer ?? this.threw1?.passer;
    if (l.ball !== ball) {
      const from = who && /^(winds|threw)$/.test(who.does) && !sim.free!.dead ? this.rigs.get(who.who) : undefined;
      l.ball = ball;
      l.t = 9;
      if (from && l.by.copy(from.hand).sub(p).length() < 4.5) l.t = 0;
    } else l.t += dt;
    const u = Math.min(1, l.t / LEAVES);
    if (u < 1) p.addScaledVector(l.by, 1 - u * u * (3 - 2 * u));
    return u;
  }
  private runs: RunOne | null = null;
  /** When he last put the ball into his other arm. */
  private armAt = -9;
  /** How the man with the ball runs flat out just now, and since when. */
  private flatGo: { way: string; at: number; ways: Readonly<Record<string, string>> } | null = null;
  private catchesHere = false;
  /** Tight feels: a contact settled at the last moment leaves no time for his hands to be there. The ball doesn't leap into them then: it goes the last bit of its way in the
   *  moment the men stand still, by the wall's clock. `by` = how far off it still was, `was` = where it was seen last and whose it was. */
  private homing: { was: THREE.Vector3; held: string | null; has: number; /** How fast it flew last (yards a second, the rules' own). */ flew: number; /** Where the man was who has it. */ body: THREE.Vector3 } | null = null;
  private homes(held: string | null, wall: number, dt: number, flies: number) {
    const p = this.ball.position, h = (this.homing ??= { was: p.clone(), held, has: 9, flew: 0, body: new THREE.Vector3() }), same = !!held && h.held === held, him = held ? this.rigs.get(held) : undefined;
    // (His hips as they are seen: getting up, what he is hung on is somewhere else at once.)
    const body = him?.middle(_b4);
    // (A new hand on it; from one man to another by a cut of the picture, that is nobody's way: at once.)
    h.has = same ? h.has + wall : held && !h.held ? 0 : 9;
    if (held && h.has < HOMES.while) {
      // (He takes it along: his run, his jump.)
      if (same && body) h.was.add(_b1.copy(body).sub(h.body));
      // In the picture of the touch it goes towards his hands as far as it flies in one; from then on it goes after them as fast as a hand goes, also from the one into the other. It is always on
      // its way to them: begun anew each time his hands moved, it hung in the air beside them.
      const to = _b1.copy(p).sub(h.was), far = to.length(), most = same ? HOMES.goes * wall * (1 + (h.has / 0.7) ** 2) : h.flew * dt + 0.1;
      if (far > most && far < 4.5) p.copy(h.was).addScaledVector(to, most / far);
    }
    h.held = held;
    if (body) h.body.copy(body);
    if (!held) h.flew = flies;
    h.was.copy(p);
  }
  /** Free football: the place is glad with him. `big` = a touchdown (paper, lights, the word on the boards; `way` = the way he ran, 1 or -1), else a catch worth getting up for: only the people.
   *  (No fireworks as in a game: the next ball is up before they would be.) */
  /** TWO ON TWO and ONE ON ONE, the ball is over: who won it shows it, who lost it takes it (arcade). Never the same one twice running. */
  private beats = { won: "", lost: "" };
  beat(won: string | null, lost: string | null, /** The winner has the ball in his hand. */ holds = false) {
    for (const [who, list, k] of [[won, holds ? ["clArms", "gsPoint", "clPump"] : ["clArms", "clRoar", "clFlex", "clHammer", "gsPoint"], "won"], [lost, ["idKnees", "frArms", "ctDrop2", "idHips"], "lost"]] as const) {
      const r = who ? this.rigs.get(who) : undefined;
      if (!r) continue;
      // (Only a drawing that is there by now; asking for one brings it for the next time.)
      const can = list.filter((id) => id !== this.beats[k] && has(id, "nfl") && ready(id, "nfl") === id);
      const id = can[Math.floor(Math.random() * can.length)];
      if (id && r.show(id, { in: 0.14, out: 0.25, secs: 1.1 })) this.beats[k] = id;
    }
  }

  /** Something went one side's way that the down itself doesn't say (a field goal, made or missed): its bench jumps, and the stands with it. */
  gladFor(side: "o" | "d") {
    this.hype = 1;
    if (this.arena) this.arena.joy = side === "o" ? 1 : -1;
  }
  /** Nobody celebrates any more (the other team is about to kick). */
  quiet() {
    this.arena?.quiet();
    this.hype = 0;
  }
  cheer(sim: PlaySim, big: boolean, way = 1) {
    this.hype = Math.max(this.hype, big ? 1 : 0.6);
    if (!big) return;
    const kit = this.lastKit, mine = kit?.swap ? "#ffffff" : (kit?.oc ?? "#ffffff");
    this.flashColor.set(mine);
    this.flash = Math.max(this.flash, 0.3);
    // (To the arena it is a score at that end of the field.)
    this.arena?.event("td", Object.create(sim, { result: { value: { defTd: way < 0 } } }) as PlaySim);
    this.stadium.celebrate("TOUCHDOWN", mine);
  }
  /** He has just got over the line with it: his dance waits until his feet are down (run-after.ts). */
  private scored: string | null = null;
  /** At the Lot with the side that has the ball on fire: a hurdle that is clean goes over the man's head (pkOver, pkUnder). */
  private overhead(sim: PlaySim): boolean {
    return ((!!parkField() && !!sim.lit.o) || (sim.o.take?.what === "reel" && sim.carrier()?.id === sim.o.take.by)) && has("pkOver", "nfl") && ready("hurdle4", "nfl") === "hurdle4";
  }
  /** ONE ON ONE: touchdowns in this go; null where nobody counts them. */
  private tds: number | null = null;
  /** A go begins. */
  newGo() {
    this.tds = 0;
  }
  /** When the last tackle was (the clock of free football). */
  private fellAt = -9;
  /** The two of that tackle: who had the ball, who has him. */
  private fell: [string, string] = ["", ""];
  private tackles = 0;
  private ups = 0;
  private lastUp: string | undefined;
  /** The down the last picture was of (standing apart after a tackle must not be carried into the next one). */
  private apartOf: PlaySim | null = null;
  private lastSide: string | undefined;
  /** Two phones, a ranked match: nobody is drawn beside his place in the crowd (play-field.tsx says so). */
  twoPhones = false;
  private crowdOf: PlaySim | null = null;
  private lay = new Map<string, Line2>();
  /** Who is in the tackle: from its first picture until each is on his feet again. */
  private inPile = new Set<string>();
  /** The way from the camera to the two on the ground is kept clear, from the hit on. */
  private gate(sim: PlaySim, men: readonly Body[]): { at: { x: number; y: number }; to: { x: number; y: number } } | null {
    const two = sim.phase === "done" ? men.filter((m) => this.inPile.has(m.id)) : [], eye = this.camera.position;
    if (!two.length) return null;
    return { at: { x: two.reduce((q, m) => q + m.x + m.sx, 0) / two.length, y: two.reduce((q, m) => q + m.y + m.sy, 0) / two.length }, to: { x: eye.x + HALF, y: -eye.z } };
  }
  /** After a tackle: where the camera goes to see the two (pile-view.ts), and how far it is. */
  private spy: { of: PlaySim; to: View; turn: number; up: number; vt: number; vu: number; go: number; vg: number; sx: number; vx: number; look: number } | null = null;
  /** The camera is where it always is; from here on round the two on the ground, so that nobody stands before them. `ahead` = what it looks at. */
  private spyPile(sim: PlaySim, dt: number, ahead: THREE.Vector3): void {
    if (!arcadeFootball() || this.twoPhones || sim.free || sim.phase !== "done" || !sim.result || sim.result.td || this.crowdOf !== sim || Math.abs(this.cam.orbit) > 0.01 || this.atFence) return void (this.spy = null);
    const s = this.spy?.of === sim ? this.spy : (this.spy = { of: sim, to: { turn: 0, up: 0 }, turn: 0, up: 0, vt: 0, vu: 0, go: 0, vg: 0, sx: 0, vx: 0, look: 0 }), at = this.camera.position, mid = { x: 0, y: 0, z: 0 }, points: { x: number; y: number; z: number }[] = [];
    for (const id of this.inPile) {
      for (const b of [0, 4, 9, 15, 19, 23]) {
        const p = this.rigs.get(id)?.joint(b);
        if (p) points.push(p);
      }
    }
    if (!points.length) return;
    for (const p of points) (mid.x += p.x / points.length), (mid.z += p.z / points.length);
    [s.go, s.vg] = glide(s.go, s.vg, along(mid.z + this.cam.fy), VIEW.along, dt);
    at.z += s.go;
    ahead.z += s.go;
    const half = Math.hypot(at.x - mid.x, at.y, at.z - mid.z) * Math.tan((this.camera.fov * Math.PI) / 360) * this.camera.aspect;
    [s.sx, s.vx] = glide(s.sx, s.vx, along(mid.x - at.x, half * VIEW.middle), VIEW.across, dt);
    at.x += s.sx;
    ahead.x += s.sx;
    if ((s.look -= dt) <= 0) {
      s.look = VIEW.again;
      const others: Post[] = [];
      for (const [id, r] of this.rigs) {
        const a = r.joint(0), b = r.joint(4);
        if (!a || !b || this.inPile.has(id) || LYING.test(r.doing)) continue;
        if (Math.hypot(a.x - mid.x, a.z - mid.z) < 14) others.push({ a: { x: a.x, y: 0, z: a.z }, b });
      }
      // (Never farther out over a side line than it stands anyway: stands, a fence.)
      const side = Math.max(HALF - 1, Math.abs(at.x));
      s.to = pick(at, mid, points, others, s.to, (p) => Math.abs(p.x) <= side);
    }
    [s.turn, s.vt] = glide(s.turn, s.vt, s.to.turn, VIEW.swing, dt);
    [s.up, s.vu] = glide(s.up, s.vu, s.to.up, VIEW.rise, dt);
    if (!s.turn && !s.up && !s.go && !s.sx) return;
    const p = eyeAt(at, mid, s), q = eyeAt(ahead, mid, { turn: s.turn, up: 0 });
    at.set(p.x, p.y, p.z);
    this.camera.lookAt(q.x, q.y, q.z);
  }
  /** Everybody's step aside in the crowd round the ball (crowd.ts), from the hand-off or the catch until the next line-up. Not in free football, which has a way of its own. */
  private crowd(sim: PlaySim, dt: number, me: string | undefined): Map<string, [number, number]> | null {
    if (!arcadeFootball() || this.twoPhones || sim.free) return (this.crowdOf = null);
    if (!(sim.phase === "run" || sim.phase === "ret" || sim.phase === "done" || sim.phase === "live") || (sim.result?.td && this.over > 0.6)) {
      // (It is thrown, or he has scored: they walk back to their places.)
      if (this.crowdOf !== sim) return null;
      const back = new Map<string, [number, number]>();
      this.inPile.clear();
      for (const e of sim.ents) {
        const r = this.rigs.get(e.id);
        if (!r) continue;
        const [sx, sy] = r.step1;
        if (!sx && !sy) continue;
        const to = goHome(r.step1, dt);
        // (In a move with a place of its own the place goes back by what this picture takes off his step, not by all that is left of it.)
        if (r.rooted) r.slip(to[0] - sx, to[1] - sy);
        back.set(e.id, to);
      }
      return back;
    }
    if (this.crowdOf !== sim) (this.crowdOf = sim), this.lay.clear(), this.inPile.clear();
    const has = sim.ball.held, men: Body[] = [], doing = new Map<string, string>();
    for (const [id, r] of this.rigs) if (r.doing) doing.set(r.doing, id);
    // (The two or three of the tackle: he who has the ball or had it, and whoever has him.)
    const fall = this.rigs.get(sim.result?.target && sim.result.kind === "pass" ? sim.result.target : (has ?? ""))?.doing ?? "", pile = LYING.test(fall) && !fall.startsWith("up") ? fall.replace(/[bcd]$/, "") : null;
    if (pile) for (const [id, r] of this.rigs) if (r.doing.startsWith(pile) && r.doing.length <= pile.length + 1) this.inPile.add(id);
    for (const e of sim.ents) {
      const r = this.rigs.get(e.id);
      if (!r) continue;
      // (Where his hips are drawn: in many a move that is not where he stands by the rules.)
      const hips = r.hipsAt(), x = hips?.x ?? r.spot[0], y = hips?.y ?? r.spot[1], [sx, sy] = r.rooted ? [0, 0] : r.step1;
      // (He still has it to throw: only those who come at him, everybody else is where he runs.)
      if (sim.phase === "live" && !sx && !sy && Math.hypot(x - (sim.qb.x), y - sim.qb.y) > CROWD.pocket) continue;
      const down = LYING.test(r.doing), now = down ? r.length() : null, was = this.lay.get(e.id);
      let lies: Line2[] | undefined;
      if (now) {
        lies = [now];
        // (Falling: where head and feet will be in a moment is his as well.)
        if (was && dt > 0) {
          const k = FALLS_ON / dt, on = (p: { x: number; y: number }, q: { x: number; y: number }) => ({ x: p.x + (p.x - q.x) * k, y: p.y + (p.y - q.y) * k }), next = { a: on(now.a, was.a), b: on(now.b, was.b) };
          if (Math.hypot(next.a.x - now.a.x, next.a.y - now.a.y) + Math.hypot(next.b.x - now.b.x, next.b.y - now.b.y) < 5) lies.push(next);
        }
        this.lay.set(e.id, now);
      } else this.lay.delete(e.id);
      men.push({ id: e.id, x: x - sx, y: y - sy, sx, sy, still: (this.inPile.has(e.id) && down) || e.id === has || ((e.id === sim.userDef || e.id === me) && sim.phase !== "done"), lies, room: this.inPile.has(e.id) ? CROWD.ring : undefined, holds: this.twos.length && this.twoWith(e.id) ? this.twoWith(e.id) : r.lock?.foe ?? (r.doing ? (doing.get(`${r.doing}b`) ?? (r.doing.endsWith("b") ? doing.get(r.doing.slice(0, -1)) : undefined)) : undefined) });
    }
    // (Whoever is about to bring him down is let near.)
    const he = has && sim.phase !== "done" ? men.find((m) => m.id === has) : undefined, foes = he ? men.filter((m) => !m.still && !m.lies && !m.holds && sim.byId.get(m.id)?.side !== sim.byId.get(he.id)?.side) : [];
    const gap = (m: Body) => Math.hypot(m.x + m.sx - he!.x - he!.sx, m.y + m.sy - he!.y - he!.sy);
    if (foes.length) foes.reduce((a, b) => (gap(b) < gap(a) ? b : a)).near = CROWD.chase;
    const by = keepApart(men, dt, { x0: 0, x1: FIELD_W, y0: -sim.o.los - 10, y1: 110 - sim.o.los }, this.gate(sim, men));
    // (Who stands at its edge looks at them.)
    const two = men.filter((m) => this.inPile.has(m.id) && m.lies);
    if (two.length) {
      const [mx, my] = [two.reduce((q, m) => q + m.x + m.sx, 0) / two.length, two.reduce((q, m) => q + m.y + m.sy, 0) / two.length];
      for (const m of men) if (!m.lies && this.over < 1.2 && Math.hypot(m.x + m.sx - mx, m.y + m.sy - my) < CROWD.ring + 1.6) this.rigs.get(m.id)!.watch = Math.atan2(mx - m.x - m.sx, my - m.y - m.sy);
    }
    // (In a move with a place of its own the place moves.)
    for (const m of men) {
      const r = this.rigs.get(m.id)!;
      if (r.rooted) r.slip(...by.get(m.id)!), by.set(m.id, r.step1);
    }
    return by;
  }
  private readonly gave = new Map<string, GivesWay>();
  /** The other side's men beside the one with the ball, or beside the one it is coming to, are drawn out of his body (gives-way.ts). */
  private stepAside(sim: PlaySim, dt: number, cut: boolean): void {
    if (cut) this.gave.clear();
    const free = sim.free ? (sim as unknown as { wr?: Ent; flying?: boolean; carry?: { over?: unknown } | null }) : null;
    const id = free ? (free.flying || (free.carry && !free.carry.over) ? free.wr?.id : undefined) : (sim.ball.air?.to ?? (sim.phase === "run" || sim.phase === "ret" ? sim.ball.held : undefined));
    const h = id ? sim.byId.get(id) : undefined, at = id ? this.rigs.get(id)?.hipsAt() : undefined;
    // (The ball is in the air: whoever has nothing of his own also slides round the man who has just thrown it, not through him.)
    const up = (free ? !!free.flying : !!sim.ball.air) && !(globalThis as { __old?: boolean }).__old, qb = up ? (sim as { qb?: Ent }).qb : undefined, qbAt = qb && this.rigs.get(qb.id)?.hipsAt();
    for (const e of sim.ents) {
      const r = this.rigs.get(e.id);
      if (!r) continue;
      // (A man who has missed, or has nothing of his own: every other move has its own place for him, hands on the ball or on the man.)
      const miss = /^(miss|ls|adStumble|ovSlide|ovPound)/.test(r.doing);
      const his = !!h && !!at && e.side !== h.side && (miss || (!r.doing && !r.lock && e.pose !== "down")) && Math.hypot(e.x - h.x, e.y - h.y) < 4;
      let g = this.gave.get(e.id);
      const by = !his && qb && qbAt && e.id !== qb.id && e.id !== id && !r.doing && !r.lock && e.pose !== "down" && !r.lying && !r.grounded && Math.hypot(e.x - qb.x, e.y - qb.y) < 2 ? qbAt : null;
      if (!his && !by && !g) continue;
      const me = r.hipsAt();
      if (!me) continue;
      if (!g) this.gave.set(e.id, (g = new GivesWay()));
      g.of(his ? id! : by ? qb!.id : "");
      g.step(me, his ? at! : by, dt, cut, /^(tk|ly|ko)/.test(r.doing), !!by);
      r.root.position.x += g.x;
      r.root.position.z -= g.y;
    }
  }
  /** The new look: the lunge of a miss goes past the man (gives-way.ts); a tackle that takes hold of him goes at him as ever. */
  private aside7(id: string): boolean {
    return arcadeFootball() && /^miss/.test(id);
  }
  private ring9: { of: unknown; cx: number; cy: number; held: Held } | null = null;
  /** He has been brought down in free football (arcade): the others stay out of a ring round the two (ring.ts), and turn to them from its edge. */
  private apart(sim: PlaySim, dt: number): Map<string, [number, number]> | null {
    const carry = sim.free ? (sim as { carry?: { over?: unknown } | null }).carry : null;
    if (!arcadeFootball() || carry?.over !== "tackled") {
      this.ring9 = null;
      // (A dead ball, free football: the two who went for it end on one spot.)
      const free = sim.free;
      if (!arcadeFootball() || !free || !(sim as { end?: unknown }).end || carry) return null;
      // (The man under the thumb is kept beside the others, not among them.)
      const me = (sim as unknown as { me?: (typeof free.men)[number] }).me, all = me && !free.men.some((m) => m.id === me.id) ? [me, ...free.men] : free.men;
      const up = all.filter((m) => !m.leap && m.down <= 0 && this.rigs.has(m.id));
      return spread(up.map((m) => ({ id: m.id, x: m.x + this.rigs.get(m.id)!.owes[0], y: m.y + this.rigs.get(m.id)!.owes[1] })));
    }
    const two = sim.ents.filter((e) => this.fell.includes(e.id));
    if (two.length < 2) return null;
    // (Where it happened: the middle of the two, held from then on.)
    if (this.ring9?.of !== carry) this.ring9 = { of: carry, cx: (two[0]!.x + two[1]!.x) / 2, cy: (two[0]!.y + two[1]!.y) / 2, held: new Map() };
    // (The fall carries them on: the ring goes with the two while both are down, and stays there.)
    if (two.every((e) => /^(tk|ly)/.test(this.rigs.get(e.id)?.doing ?? ""))) {
      const h = two.map((e) => this.rigs.get(e.id)!.hipsAt());
      if (h[0] && h[1]) (this.ring9.cx = (h[0].x + h[1].x) / 2), (this.ring9.cy = (h[0].y + h[1].y) / 2);
    }
    const { cx, cy, held } = this.ring9;
    const men = sim.ents.filter((e) => !this.fell.includes(e.id) && this.rigs.has(e.id)).map((e) => ({ id: e.id, x: e.x + this.rigs.get(e.id)!.owes[0], y: e.y + this.rigs.get(e.id)!.owes[1] }));
    const by = ring(held, cx, cy, men, dt);
    for (const m of men) if (held.has(m.id)) this.rigs.get(m.id)!.watch = Math.atan2(cx - m.x - by.get(m.id)![0], cy - m.y - by.get(m.id)![1]);
    return by;
  }
  /** Only the runner gets up: the one who brought him down stays where the fall left him until the cut. */
  private staysDown(id: string): boolean {
    return arcadeFootball() && this.fell[1] === id && (this.sim as unknown as { carry?: { over?: unknown } | null } | null)?.carry?.over === "tackled";
  }
  /** How far his ring is from where the rules have him just now, and whose it is. */
  private ringBy: [number, number] = [0, 0];
  private ringOf = "";
  /** How the last man was brought down, whoever it was: never the same again at once. */
  private lastDown: string | undefined;
  private beaten = 0;
  /** When his dive at the man with the ball began (the clock of free football). */
  private dives = -9;
  /** To which side the quarterback gets out of the way of the man he gave it to (0: he doesn't). */
  private clears = 0;
  private slides = 0;
  /** The stiff arm that has been seen already. */
  private heldOff: RunMove | null = null;
  /** The corner whose lunge got nothing as the run ended, and since when he slides (0: he is still in the air). */
  private slider: { who: string; at: number } | null = null;
  private airBall = new AirBall();
  /** Up after a tackle. With the other man right on him he gets away from him as he does it: the runner from the chest of the one who had him, that one from where the runner is by then. */
  private offHim(r: Rig, e: Ent, quick: boolean, speed: number, belly: boolean) {
    const has_ = /[bc]$/.test(r.doing), other = this.rigs.get(this.fell[has_ ? 0 : 1]), flat = belly || r.lies().face, a = r.standsUpAt(flat), b = other?.chest(_b2.clone());
    // (The big hit from in front: he is on his feet still, bent over him, and only straightens up.)
    if (r.doing === "tkHitb") return r.goOn(e);
    // (Arcade, free football: more than the two ways there were, by how he went down and what he gained.)
    let as: GetUp | undefined;
    if (arcadeFootball() && this.sim?.free) {
      const fell = r.doing, runner = !has_, carry = (this.sim as unknown as { carry?: { yards: number } | null }).carry;
      const g = getUp(flat, runner && HARD.test(fell), runner && !HARD.test(fell) && (carry?.yards ?? 0) >= 8, this.lastUp, this.ups++);
      if (has(g.id, "nfl")) (as = g), (this.lastUp = g.id);
    }
    r.getsUp(quick, e, speed, undefined, false, belly, as);
    if (a && b) r.makesRoom(a.x - (b.x + HALF), a.y + b.z, ELBOW_ROOM.yards, ELBOW_ROOM.secs);
  }
  private airborne(sim: PlaySim, e: Ent, r: Rig, dt: number) {
    const w = sim.free!, m = w.men.find((x) => x.id === e.id);
    // (Down after a bump: up again so that he is on his feet when the game lets him run.)
    if (m && /^ad(Side|Back)$/.test(r.doing) && m.down < 0.45 && r.through > 0.4) r.rise(true, e, 1.6);
    // (ONE ON ONE, feels B and C.)
    else if ((w.feel ?? "A") !== "A") {
      if (/^up(Quick|Back)$/.test(r.doing) && (r.fades() || (r.through > 0.5 && e.pose !== "down" && Math.hypot(e.vx, e.vy) > 1))) r.goOn(e);
      if (m && r.doing.startsWith("moss") && !m.leap && m.down < 0.62 && r.through > 0.4) r.getsUp(true, e, 2.8);
      // (After a tackle by the time since: he is on his feet as the next ball may come, run-after.ts.)
      else if (this.staysDown(e.id)) return;
      else if (m && /^(tk|ly)/.test(r.doing) && w.t - this.fellAt > LIES + (/[bc]$/.test(r.doing) ? AFTER_HIM : 0)) {
        // (Off his back it takes longer.)
        const belly = /^(tk(Trip|Back1|Over|Fwd)|ly(Drag|Ankle|Ride|Two|Scoop))$/.test(r.doing);
        this.offHim(r, e, true, belly || r.lies().face ? 1.6 : 2.4, belly);
      }
      // (Mossed, and the next ball is another corner's: he gets up in his own time.)
      else if (!m && /^(tk|ly)/.test(r.doing) && r.through > 0.9) this.offHim(r, e, false, 1.3, false);
      else if (!m && r.doing.startsWith("moss") && r.through > 0.9) r.getsUp(false, e, 1.3);
      // (His lunge got nothing and nobody needs him any more: he comes down flat and slides, once he is laid out.)
      // (The low one found nobody, or the runner went over him: the rules lay him down, on his chest and sliding.)
      if (m && m.down > UP_FROM && r.doing === "lnLow") (this.slider = { who: e.id, at: w.t }), r.show("ovSlide", { hold: true, in: 0.08, ground: { x: r.spot[0], y: r.spot[1], face: r.heading } });
      // (Stiff-armed: pushed off to the side, on his feet.)
      const mv = moveOf(sim);
      if (mv && mv !== this.heldOff && mv.kind === "stiff" && mv.won && mv.foe === e.id) (this.heldOff = mv), has("lnShed", "nfl") && r.show("lnShed", { flip: mv.way < 0, in: 0.07, out: 0.18, speed: 1.3 });
      if (this.slider?.who === e.id && this.slider.at === 0) {
        if (!LUNGES.test(r.doing) || r.through > 0.55) this.slider = null;
        else if (r.through > 0.22) {
          const miss = MISSED[has("ovPound", "nfl") ? this.slides++ % MISSED.length : 0]!;
          this.slider.at = w.t;
          r.show(miss.id, { hold: true, in: 0.06, speed: miss.speed, ground: { x: r.spot[0], y: r.spot[1], face: r.heading } });
        }
      } else if (/^ov(Slide|Pound)$/.test(r.doing) && (m && m.down > 0 ? m.down < UP_FROM : w.t - (this.slider?.at ?? 0) > SLIDES)) r.getsUp(true, e, 1.5, undefined, false, true);
    }
    // (These first, before all the other packs: his very first ball is caught with them. Asked again only if it could not be had.)
    // (What comes after a catch, the dances and the tackles, only once those are here: side by side they would hold up the first catch.)
    this.catchFiles ??= Promise.all(AIR_PACKS.map((p) => want(p))).then((all) => void (all.every(Boolean) ? (this.catchesHere = true) : (this.catchFiles = null)));
    if (this.catchesHere && (w.feel ?? "A") !== "A") for (const p of ONE_PACKS) void want(p);
    // (With a quarterback his own come first of all: he is what one looks at until the ball is in the air.)
    if ((sim as { passer?: Passer | null }).passer || this.threw1) void want("nfl-quarterback");
    // (The beat after a play: its drawings have to be there by the first one.)
    if (sim.free) (void want("nfl-after"), void want("nfl-big"), void want("nfl-cheer"), void want("nfl-dive"), void want("nfl-catches"));
    if (sim.free && arcadeFootball()) void want("nfl-tackles"), void want("nfl-knockouts"), void want("nfl-stars");
    if (!m) {
      const gone1 = this.airMen.get(e.id);
      gone1?.away(r, w.t, dt);
      return void (r.owes = gone1?.owes ?? NOTHING_OWED);
    }
    if (!has("auUp", "nfl")) return;
    let man = this.airMen.get(e.id);
    if (!man) this.airMen.set(e.id, (man = new AirMan(e.id, strHash(e.id) % 4)));
    // The other man, if he is up there too.
    const o = m.leap ? w.men.find((x) => x !== m && x.leap?.kind === "jump" && Math.hypot(x.x - m.x, x.y - m.y) < 0.6 * m.tall) : undefined, or = o && this.rigs.get(o.id);
    // (A new jump: what touched him in the last one is over. The word "up" of a thumb between two steps never gets here.)
    if (m.leap && !m.leap.from && !m.bumped && r.touchedOn && w.t - m.leap.at < 0.1) r.touchedOn = null;
    // (Running with it: his moves, run-one.ts. Not out of a catch he is still making.)
    const with_ = (w.feel ?? "A") !== "A" && w.held === e.id && m.down <= 0 && this.scored === null, move = (sim as { move?: RunMove | null }).move ?? null;
    if (with_) {
      const near = Math.min(99, ...w.men.filter((x) => x.side !== m.side && x.down <= 0).map((x) => Math.hypot(x.x - m.x, x.y - m.y))), look = (this.runs ??= new RunOne()).step(move, near, w.t);
      // (The ball goes into the arm that is away from whoever comes at him, so that the other one is free for him.)
      const from = w.men.filter((x) => x.side !== m.side && x.down <= 0).map((x) => ({ far: Math.hypot(x.x - m.x, x.y - m.y), side: (x.x - m.x) * m.vy - (x.y - m.y) * m.vx, on: (x.x - m.x) * m.vx + (x.y - m.y) * m.vy })).sort((p, q) => p.far - q.far)[0], sp = Math.hypot(m.vx, m.vy);
      const arm = freeArm(look?.kind === "stiff" ? { far: 0, side: move!.way, ahead: 1 } : from && sp > 3 ? { far: from.far, side: from.side / sp, ahead: from.on / sp } : null, r.ballArm);
      if (arm !== r.ballArm && (look?.kind === "stiff" || (!r.doing && !STRUTS.includes(r.runs?.ways as never) && this.now - this.armAt > 1.2))) (this.armAt = this.now), r.tuck(arm);
      if (look && (!r.doing || /^(juke|spin|hurdle|stiff|truck|lnRun)/.test(r.doing))) r.show(look.id, { in: 0.06, out: 0.14, secs: look.secs, from: look.from, flip: look.flip });
      // (Nobody can get him any more: knees high into the end zone.)
      const field = sim as unknown as { goal: number; goesFor: 1 | -1 }, home = struts((field.goal - m.y) * field.goesFor, near, Math.hypot(m.vx, m.vy), STRUTS.includes(r.runs?.ways as never));
      // (Set anew every picture: as long as it is this young, runsWith leaves it alone.)
      const seed = r.about(e).seed;
      if (home) {
        const ways = STRUTS.includes(r.runs?.ways as never) ? r.runs!.ways : STRUTS.map((_, i) => STRUTS[(seed + (this.tds ?? 0) + i) % STRUTS.length]!).find((w) => has(w["goFull"]!, "nfl"));
        r.runs = ways ? { kind: "home", at: this.now, from: r.runs?.from ?? this.now, ways } : null;
        this.flatGo = null;
        // (It is his left arm that goes up.)
        if (ways?.["goFull"] === "spCoast" && !r.doing) r.tuck(1);
      } else {
        // (Flat out: who is after him from behind, and how near.)
        const v = Math.hypot(m.vx, m.vy) || 1, behind = Math.min(99, ...w.men.filter((x) => x.side !== m.side && x.down <= 0 && (x.x - m.x) * m.vx + (x.y - m.y) * m.vy < 0).map((x) => Math.hypot(x.x - m.x, x.y - m.y))), way = v > 6 ? flatWay(behind, seed) : "";
        if (!this.flatGo || (this.flatGo.way !== way && this.now - this.flatGo.at > RUNS_FLAT.keeps)) this.flatGo = { way, at: this.now, ways: flatOf(!way || has(way, "nfl") ? way : "") };
        r.runs = { kind: "away", at: this.now, from: r.runs?.from ?? this.now, ways: this.flatGo.ways };
      }
    } else {
      if (w.held === null) this.runs?.step(null, 99);
      if (STRUTS.includes(r.runs?.ways as never) || (this.flatGo && r.runs?.ways === this.flatGo.ways)) r.runs = null;
    }
    // (Over a man he is in his hurdle from the ground to the ground: not the jump for a ball.)
    if (with_ && m.leap && move?.kind === "hurdle" && r.doing.startsWith("hurdle")) return;
    // (He covers, TWO ON TWO: the other side has the ball, and DIVE is for the man. Thrown at him as the computer's corner does it; nobody there, he slides on on his chest.)
    if (m.side === "d" && m.leap?.kind === "dive" && w.held && w.held !== e.id && has("ovLunge", "nfl")) {
      // (He has him already: that is a tackle, and it goes on.)
      if (this.dives !== m.leap.at && !/^(ly|tk)/.test(r.doing)) (this.dives = m.leap.at), r.show("ovLunge", { in: 0.05, out: 0.16, from: 0.1, speed: 1.2 });
      return;
    }
    if (m.side === "d" && m.down > UP_FROM && r.doing === "ovLunge" && w.held && w.held !== e.id) (this.slider = { who: e.id, at: w.t }), r.show("ovSlide", { hold: true, in: 0.08, ground: { x: r.spot[0], y: r.spot[1], face: r.heading } });
    man.step(r, m, w, dt, o && or ? { ...or.joints(), up: o.up } : null, undefined, w.men.find((x) => x.side !== m.side && Math.hypot(x.x - m.x, x.y - m.y) < 2 * m.tall) ?? null);
    // (In the end zone, once he stands on it: instead of the step he would come down with.)
    if (this.scored === e.id && !m.leap) {
      this.scored = null;
      if (w.held === e.id && m.down <= 0) r.show(danceOf(r.about(e).seed, this.tds ?? 1), { in: 0.12, out: 0.25, secs: DANCE });
      if (KICK_TALK.on && w.held === e.id && m.down <= 0) this.stadium.celebrate(BOARD["td.dance"][(this.tds ?? 1) % BOARD["td.dance"].length]!, "#ffffff");
    }
    r.owes = man.owes;
    // (Turned so that the dive goes the way he flies, or so that the two of them fit together.)
    const to = man.faces ?? man.face;
    if (to !== null) r.watch = to;
  }
  private reach(sim: PlaySim, e: Ent, r: Rig, look: string, left: number, sure = false) {
    if (r.taking && (r.taking.look === look || left < 0.2)) return;
    if (r.taking && LAID_OUT.has(r.taking.id)) return;
    // (Arcade: he has gone for it one way and stays with it, whatever it looks like as it comes nearer: the ball is on its way to those hands. Only
    //  one he has to leave his feet for after all changes his mind, and while there is time.)
    if (arcadeFootball() && r.taking && !(look === "dive" && left > 0.3)) return;
    const from = turn(r.heading, Math.atan2(sim.qb.x - e.x, sim.qb.y - e.y));
    const line = (e.x > HALF) === Math.cos(r.heading) >= 0 ? 1 : -1;
    const hands = (e.p.a as Partial<Record<string, number>>)["cth"] ?? 65;
    const m = r.about(e);
    const n = this.when(sim, r);
    const own = this.anims[e.id] ? (this.anims[e.id]!["catch"] ?? "") : undefined;
    const over = sim.ents.some((f) => f.side !== e.side && Math.hypot(f.x - e.x, f.y - e.y) < 1.8);
    // (Arcade: a ball that comes down behind him, a stride too far ahead, or off to one side has catches of its own.)
    const f = this.fate?.is;
    const odd = arcadeFootball() && f?.end === "caught" && f.to === e.id ? this.oddBall(look, m, n, r.last["catch"], { line, hands, ball: fromHim(r, f.x - f.toAt[0], f.y - f.toAt[1]), running: Math.hypot(e.vx, e.vy) > 4 }) : null;
    const lot = parkField() && own === undefined && e.side === "o" && f?.end === "caught" && f.to === e.id ? this.lotCatch(sim, e, r, look, line, f) : null;
    const c = lot ?? (own === undefined ? ((e.side === "d" ? pickOf(look, left, m, n, r.last["catch"], from, sure) : null) ?? odd ?? catch2(look, m, n, r.last["catch"], { from, line, hands, over })) : null) ?? catchMove(look, m, n, r.last["catch"], own, { from, line, hands });
    r.last["catch"] = c.id;
    r.take(c.id, look, c.flip ?? r.carryArm(e) === 0, bobbles(c.id, m, n, hands));
  }
  /** Park: a man, a fence or a ball out ahead of him has a catch of its own there (park-moves.ts). */
  private lotCatch(sim: PlaySim, e: Ent, r: Rig, look: string, line: number, f: Fate) {
    const ball = fromHim(r, f.x - f.toAt[0], f.y - f.toAt[1]);
    const from = Math.atan2(sim.qb.x - e.x, sim.qb.y - e.y);
    let [man, off] = [9, 9];
    for (const x of sim.ents) {
      const d = x.side === e.side ? 9 : Math.hypot(x.x - e.x, x.y - e.y);
      if (d < man) [man, off] = [d, Math.abs(turn(from, Math.atan2(x.x - e.x, x.y - e.y)))];
    }
    const c = parkCatch({ look, man, off, fence: Math.min(f.toAt[0], FIELD_W - f.toAt[0]), line, ...ball });
    if (c?.id !== "ctLotFence") return c;
    // (He comes to the fence from any way at all, often straight at it: he turns along it, up the field or back, whichever is nearer, so that it is beside him.)
    r.facing = Math.cos(r.heading) >= 0 ? 0 : Math.PI;
    return { id: c.id, flip: (f.toAt[0] > HALF) === (r.facing === 0) };
  }
  private oddBall(look: string, m: Man, n: number, last: string | undefined, at: { line: number; hands: number; ball: { ahead: number; right: number }; running: boolean }): { id: string; flip: boolean | null } | null {
    const { ahead, right } = at.ball;
    if (look === "toe") return null;
    if (look === "dive") {
      // (Laid out he gets a whole body's length away: a ball that comes down nearer than that he would dive past. He goes down for it on his feet.)
      if (ahead > 0.7 || Math.abs(right) > 0.45) return null;
      const near = (ahead < 0 ? ["ctTurnLow", "ctTurnBack"] : ["ctOutLow", "ctOutFront"]).filter((id) => has(id, "nfl"));
      return near.length > 1 ? { id: choose([[near[0]!, 1.6], [near[1]!, 0.6]], m, n, last), flip: null } : null;
    }
    // (In the middle too: the catches that have their hands where it comes down, taking turns.)
    return catchFor(look, m, n, last, at);
  }
  /** How the pass in the air is going to end (lib/rebuild/play/ahead.ts), asked again a few times as it comes; arcade only. */
  private fate: { air: object; at: number; n: number; is: Fate | null } | null = null;
  private look2(sim: PlaySim, coming: ReturnType<typeof comingCatch>): Fate | null {
    const air = sim.ball.air;
    if (!arcadeFootball() || !this.real || !air || !coming) return (this.fate = null);
    // (Far off, or on a phone that only watches: from where everybody is going.)
    if (sim.mirrorAct || coming.left > AHEAD) return guess(sim);
    const had = this.fate;
    // (A few times on its way, and at once when somebody presses something: that can change it.)
    const left = had?.is ? had.is.left - (air.t - had.at) : 0;
    if (!had || had.air !== air || had.n !== sim.inputs.length || ASK.some((s) => had.is && had.is.left > s && left <= s)) this.fate = { air, at: air.t, n: sim.inputs.length, is: foresee(sim, AHEAD + 0.05) };
    const f = this.fate!;
    return f.is && { ...f.is, left: Math.max(0, f.is.left - (air.t - f.at)) };
  }
  /** The ball knocked out of his arm (arcade): out, down, a bounce or two, and the man the game gives it to goes and falls on it. */
  private fum: { from: THREE.Vector3; to: THREE.Vector3 | null; t: number; who: string; is: "loose" | "going" | "his"; left: number; /** Who throws himself on it, since when, who points, and that they have. */ on?: string[]; first?: number; say?: string[]; said?: boolean } | null = null;
  private scramble(sim: PlaySim, dt: number) {
    const f = this.fum;
    const res = sim.result;
    if (!f || !res) return;
    if (!f.to) {
      const side = res.kind === "fum" ? "d" : "o";
      const [bx, by] = [f.from.x + HALF, -f.from.z];
      let near = 99;
      for (const calm of [true, false]) {
        // (Whoever is on his feet and free; failing that, anybody of theirs but the man who lost it.)
        for (const e of sim.ents) {
          const r = this.rigs.get(e.id);
          if (!r || e.side !== side || e.id === res.target || (calm && (e.pose === "down" || r.lying || /^(tk|ly|sack|ko|pn|bx|miss)/.test(r.doing)))) continue;
          const d = Math.hypot(r.spot[0] - bx, r.spot[1] - by);
          if (d < near) [f.who, near] = [e.id, d];
        }
        if (f.who) break;
      }
      const him = this.rigs.get(f.who);
      if (!him) return void (this.fum = null);
      // Out toward him, and he has to go and get it.
      const [ux, uy] = near > 0.1 ? [(him.spot[0] - bx) / near, (him.spot[1] - by) / near] : [1, 0];
      const go = near < 2.4 ? Math.min(1.4, near) : clamp(near * 0.4, 1.5, 3);
      const off = (hash(strHash(f.who) % 977, sim.o.los) - 0.5) * 1.4;
      f.to = new THREE.Vector3(clamp(bx + ux * go - uy * off, 0.5, FIELD_W - 0.5) - HALF, 0.2, -(by + uy * go + ux * off));
    }
    const r = this.rigs.get(f.who);
    if (!r) return;
    f.t += dt;
    if (f.is === "going") {
      f.left -= dt;
      r.grab = { kind: r.grab?.kind ?? "hands", t: f.left > 0 ? -f.left : 0.001 };
      if (f.left <= 0) f.is = "his";
      return;
    }
    if (f.is === "his") return;
    const [px, py] = [f.to.x + HALF, -f.to.z];
    const d = Math.hypot(r.spot[0] - px, r.spot[1] - py);
    r.mood = null;
    r.back = { x: px, y: py, lx: px, ly: py, pace: 7 };
    // On his belly for it from a stride or two away; standing over it he only has to bend down.
    const dive = d > 1.6 && d <= 1.16 * r.tall + 0.15 && Math.abs(turn(r.heading, Math.atan2(px - r.spot[0], py - r.spot[1]))) < 0.5;
    if (f.t > 0.28 && !r.doing && (dive || d < 0.9)) {
      r.take(dive ? "ctSlideIn" : "ctReachIn", dive ? "dive" : "hands", false, false);
      if (!r.taking) return;
      r.grab = { kind: dive ? "dive" : "hands", t: -FALL_ON };
      [f.is, f.left] = ["going", FALL_ON];
    }
  }
  /** The rest of it: whoever is near and on his feet comes and throws himself on the man who has it, one after the other, and a man of each side
   *  who can't get there is sure he knows whose it is, and shows it. */
  private heap(sim: PlaySim) {
    const f = this.fum;
    const him = f && this.rigs.get(f.who);
    if (!f?.to || !him || !arcadeFootball() || f.t > 3.2) return;
    const free = (e: Ent, r: Rig | undefined): r is Rig => !!r?.real && e.id !== f.who && e.id !== sim.result!.target && r.upright && (!r.doing || r.amble) && !(e.pose === "down" && !r.risen);
    const [bx, by] = [f.to.x + HALF, -f.to.z];
    if (!f.on && ready("lbPile", "nfl") === "lbPile" && ready("lbPile2", "nfl") === "lbPile2") {
      const near = sim.ents.flatMap((e) => { const r = this.rigs.get(e.id); return free(e, r) ? [{ id: e.id, side: e.side, d: Math.hypot(r.spot[0] - bx, r.spot[1] - by) }] : []; }).filter((x) => x.d < 9).sort((a, b) => a.d - b.d);
      // (One of each side if there is one: they are both after it.)
      const first = near[0];
      const second = first && (near.find((x) => x.side !== first.side && x.d < 6) ?? near[1]);
      f.on = [first, second].flatMap((x) => (x ? [x.id] : []));
      f.say = (["o", "d"] as const).flatMap((s) => near.filter((x) => x.side === s && !f.on!.includes(x.id)).slice(0, 1).map((x) => x.id));
    }
    // (They go for the ball, and then for the man who is lying on it.)
    const down = f.is !== "loose" && LAID_OUT.has(him.doing);
    const at = down ? him.lies() : { x: bx, y: by };
    f.on?.forEach((id, i) => {
      const e = sim.byId.get(id), r = this.rigs.get(id);
      if (!e || !free(e, r)) return;
      const [dx, dy] = [at.x - r.spot[0], at.y - r.spot[1]];
      const d = Math.hypot(dx, dy) || 1, far = HEAP.far * r.tall;
      // (Up close, but not on top of it, until there is somebody to fall on; the second one lets the first one go.)
      r.mood = null;
      r.back = { x: at.x - (dx / d) * far, y: at.y - (dy / d) * far, lx: at.x, ly: at.y, pace: 6.5 };
      if (!down || f.left > 0.12 || Math.abs(d - far) > 0.5 || (i && f.t < (f.first ?? 99) + 0.3)) return;
      if (!r.show(HEAP.moves[i]!, { hold: true, in: 0.12, ground: { x: r.spot[0], y: r.spot[1], face: Math.atan2(dx, dy) } })) return;
      f.first ??= f.t;
      r.risen = false;
    });
    if (f.is === "his" && !f.said && ready("lbPoint", "nfl") === "lbPoint") {
      f.said = true;
      for (const id of f.say ?? []) {
        const e = sim.byId.get(id), r = this.rigs.get(id);
        if (!e || !free(e, r)) continue;
        // (His arm goes out to his right: the way his own side is going, or the other way round.)
        const right = Math.cos(r.heading + Math.PI / 2);
        if (Math.abs(right) > 0.4) r.show("lbPoint", { in: 0.2, out: 0.35, flip: right > 0 !== (e.side === "o") });
      }
    }
  }
  /** Somebody lies on top of him. */
  private buried(r: Rig): boolean {
    const top = HEAP.moves.indexOf(r.doing as (typeof HEAP.moves)[number]);
    for (const o of this.rigs.values()) if (o !== r && o.doing.startsWith("lbPile") && HEAP.moves.indexOf(o.doing as (typeof HEAP.moves)[number]) > top && Math.hypot(o.spot[0] - r.spot[0], o.spot[1] - r.spot[1]) < 3.5) return true;
    return false;
  }
  /** Where that ball is, until he has it. */
  private bounce() {
    const f = this.fum!;
    if (!f.to) return;
    const u = clamp(f.t / 0.8, 0, 1);
    const s = u < 0.4 ? u / 0.4 : (u - 0.4) / 0.6;
    this.ball.position.lerpVectors(f.from, f.to, 1 - (1 - u) ** 1.7);
    this.ball.position.y = u < 0.4 ? f.from.y + 1.6 * s * (1 - s) - (f.from.y - 0.2) * s * s : 0.2 + 2.6 * s * (1 - s) * (1 - 0.6 * s);
    const r = f.is === "going" && f.left < 0.16 ? this.rigs.get(f.who) : undefined;
    if (r) this.ball.position.lerp(r.hands, smooth(1 - f.left / 0.16));
  }
  /** A handoff: the two of them bring the ball and the arm for it together, each a part of the way (arcade). */
  private meet: { q: string; r: string; t: number } | null = null;
  private meeting(sim: PlaySim, dt: number) {
    const m = this.meet;
    if (!m) return;
    m.t += dt;
    const [q, r] = [this.rigs.get(m.q), this.rigs.get(m.r)];
    if (!q || !r || m.t > 0.7 || (sim.ball.held !== m.q && !this.hop)) return void (this.meet = null);
    const [gx, gy] = [r.hand.x - q.hand.x, -(r.hand.z - q.hand.z)];
    const k = dt * 10 * smooth(m.t / 0.25);
    for (const [id, s] of [[m.q, 0.55], [m.r, -0.45]] as const) {
      const l = this.leans.get(id) ?? [0, 0];
      const [x, y] = [l[0] + gx * s * k, l[1] + gy * s * k];
      const far = Math.hypot(x, y);
      this.leans.set(id, far > 0.95 ? [(x / far) * 0.95, (y / far) * 0.95] : [x, y]);
    }
  }
  /** The steps men take to be there, and how each of them goes away again. */
  private leans = new Map<string, [number, number]>();
  /** The ball was in the air the frame before, and who it was for. */
  private flew: { sim: PlaySim; to: string } | null = null;
  /** Whoever is going to have a hand on it, gets one there. */
  private atBall(sim: PlaySim, f: Fate) {
    if ((f.end !== "broken" && f.end !== "picked") || !f.who) return;
    const [d, r] = [sim.byId.get(f.who), this.rigs.get(f.who)];
    if (!d || !r) return;
    // Nobody takes one, or gets up in front of one, with his back to it. (A man chasing his receiver may: he reaches over him.)
    const air = sim.ball.air;
    if (air && (f.end === "picked" || Math.hypot(f.x - air.x1, f.y - air.y1) > 1)) {
      const [bx, by] = [sim.ball.x - d.x, sim.ball.y - d.y];
      r.watch = Math.hypot(bx, by) > 1 ? Math.atan2(bx, by) : Math.atan2(air.x0 - d.x, air.y0 - d.y);
    }
    if (f.left > (f.end === "picked" ? 0.36 : 0.46)) return;
    if (f.end === "picked") {
      r.grab = { kind: r.grab?.kind ?? (f.y > 14 || f.z > 1 ? "jump" : "hands"), t: -f.left };
      if (!r.doing) this.reach(sim, d, r, r.grab.kind, f.left, f.end === "picked");
    } else if (this.hits(sim, f.who)) {
      this.drives(sim, f.to, f.who, f.left, true);
    } else if (!/^sw/.test(r.doing)) {
      const own = this.anims[d.id] ? (this.anims[d.id]!["cover"] ?? "") : undefined;
      const m = r.about(d);
      if (own === undefined && air) {
        // (Picked for where the ball will be from him, and begun so that his palm is there when it is; a late one begins partway.)
        if (r.swing?.air !== air) {
          const [wx, wy] = f.whoAt ?? [d.x, d.y];
          const ball = fromHim(r, f.x - wx, f.y - wy);
          // (With time for all of it he takes any of them, and the ball goes to that hand. Short of time, one that is quick to be there.)
          const behind = Math.abs(turn(this.rigs.get(f.to)?.heading ?? 0, Math.atan2(d.x - f.toAt[0], d.y - f.toAt[1]))) > 1.7;
          const any = f.left > 0.4 ? swat2(m, this.when(sim, r), r.last["swat"], { behind, far: 1 }) : null;
          // (Any of them, as long as its hand gets near enough: more than that and the ball would have to come to him.)
          const its = any ? SWAT_AT[any] : undefined;
          const far = its ? Math.hypot(ball.ahead - its[0], Math.abs(ball.right) - Math.abs(its[1])) : 9;
          const s = any && SWAT_AT[any] && far < 0.3 ? { id: any, flip: ball.right < 0 !== SWAT_AT[any]![1] < 0, at: SWAT_AT[any]![3] / 30 } : swatFor(m, this.when(sim, r), r.last["swat"], { ball, left: f.left });
          r.swing = !s ? null : { id: s.id, flip: s.flip, at: s.at, air };
        }
        const s = r.swing?.air === air ? r.swing : null;
        if (s && f.left <= s.at) {
          r.last["swat"] = s.id;
          // (The ones he goes up for need his legs: from the waist up his hand stays two feet short of it.)
          r.show(s.id, { flip: s.flip, in: 0.08, out: 0.25, top: Math.hypot(d.vx, d.vy) > 4 && !LEAPS.has(s.id), from: Math.max(0, s.at - f.left) / lengthOf(s.id as FootballMove) });
        }
      }
      if (r.swing?.air !== air && f.left < 0.3) {
        const behind = Math.abs(turn(this.rigs.get(f.to)?.heading ?? 0, Math.atan2(d.x - f.toAt[0], d.y - f.toAt[1]))) > 1.7;
        // (He gets there on his feet: his body is brought to it.)
        const id = (own === undefined ? swat2(m, this.when(sim, r), r.last["swat"], { behind, far: 1 }) : null) ?? swatMove(m, this.when(sim, r), r.last["swat"], own, { behind, far: 1 });
        r.last["swat"] = id;
        r.show(id, { flip: turn(r.heading, Math.atan2(f.x - d.x, f.y - d.y)) < 0, in: 0.08, out: 0.25, top: Math.hypot(d.vx, d.vy) > 4 });
      }
    }
    if (f.left > 0.36) return;
    // His own step to it: what is left between where the game has him then and an arm's length of the ball. (Or, for a hit, a shoulder's of the man.)
    const at = f.whoAt ?? [d.x, d.y], hits = this.hits(sim, f.who);
    const [gx, gy] = hits ? [f.toAt[0] - at[0], f.toAt[1] - at[1]] : [f.x - at[0], f.y - at[1]];
    const far = Math.hypot(gx, gy);
    const go = clamp(far - (hits ? 1.2 : REACH), 0, 1.5) * smooth(1 - f.left / 0.36);
    this.leans.set(f.who, far > 0.01 ? [(gx / far) * go, (gy / far) * go] : [0, 0]);
  }
  /** Park: the man who goes down for it and is straight up again slides there first: as far as the game will have put him when he has it (yards: it takes
   *  him six tenths of the way to the ball, sim.ts), so that he is where he is from then on. */
  private popping(f: Fate): [number, number] | null {
    return f.end === "caught" && this.rigs.get(f.to)?.taking?.id === "ctLotPop" ? [(f.x - f.toAt[0]) * 0.6, (f.y - f.toAt[1]) * 0.6] : null;
  }
  /** How much of that step he still has in front of him (yards). */
  private stillToGo(f: Fate): [number, number] {
    const pop = this.popping(f);
    if (pop) {
      const l = this.leans.get(f.to) ?? [0, 0];
      return [pop[0] - l[0], pop[1] - l[1]];
    }
    if ((f.end !== "broken" && f.end !== "picked") || !f.who || !f.whoAt) return [0, 0];
    const [gx, gy] = [f.x - f.whoAt[0], f.y - f.whoAt[1]];
    const far = Math.hypot(gx, gy);
    if (far < 0.01) return [0, 0];
    const l = this.leans.get(f.who) ?? [0, 0];
    const all = clamp(far - REACH, 0, 1.5);
    return [(gx / far) * all - l[0], (gy / far) * all - l[1]];
  }
  /** This throw, drawn: where and when it left his hand, and where it is going to end. */
  private flight: { air: object; from: THREE.Vector3; at: number; to: THREE.Vector3; sure: boolean; /** How long its way is in all, where it was seen last, and how far it moved in that picture. */ all: number; seen: THREE.Vector3; by: THREE.Vector3; /** What it was off as its end was known better, and how that goes away. */ was: THREE.Vector3 } | null = null;
  /** One flight from the hand it leaves to where it really ends: in his hands, on the hand that knocks it down, or clear of everybody. */
  private fly(sim: PlaySim, f: Fate, mitts: Rig | undefined, dt: number) {
    const air = sim.ball.air!;
    const w = this.flight!;
    const to = this.ends(sim, f, mitts, _b2);
    // (It may be known better, or another way, as it comes: the end moves over, it doesn't jump.)
    // (Where it ends and when: both can be known better at once.)
    const all = air.t + f.left - w.at, anew = w.sure && (w.to.distanceTo(to) > 0.3 || Math.abs(all - w.all) > 0.03);
    w.to.copy(to);
    w.all = all;
    const k = all > 0.01 ? clamp((air.t - w.at) / all, 0, 1) : 1;
    const share = clamp((air.t + f.left) / air.dur, 0, 1);
    const p = this.ball.position.lerpVectors(w.from, w.to, k);
    // (As a thrown ball falls: a parabola. A wave of the same height came down too late and then too steeply.)
    p.y += 4 * k * (1 - k) * air.peak * 1.15 * share * share;
    // (Then it goes on from where it is, and over to its new way on most of what it has left: in a picture or two it was a bend in the middle of the throw.)
    // (By how long it still has: whatever is known anew on the way, none of it is left as it is there.)
    if (anew) w.was.copy(w.seen).add(w.by).sub(p);
    else w.was.multiplyScalar((Math.max(0, f.left) / (Math.max(0, f.left) + dt)) ** 1.6);
    p.add(w.was);
    if (w.sure) w.by.copy(p).sub(w.seen);
    w.seen.copy(p);
    w.sure = true;
    // And on to his very hands: by then they are where they were going to be, or an inch or two off.
    // (Only by what the guess was off, and not pulled to them: that had it speed up as it came, and brake.)
    // (Never out of the passer's own hand.)
    if (!mitts || f.left >= 0.15 || air.t <= w.at) return;
    const u = smooth(1 - f.left / 0.15);
    const e = sim.byId.get(f.who ?? f.to)!;
    const at = f.who === f.to || !f.whoAt ? f.toAt : f.whoAt;
    const still = !mitts.placed;
    // (Where they are now, and as far as he still has to go.)
    const [lx, ly] = this.stillToGo(f);
    const his = f.end === "broken" ? mitts.near(w.to, _b3) : _b3.copy(mitts.hands);
    p.addScaledVector(his.sub(w.to).add(_b4.set(still ? at[0] - e.x + lx : 0, 0, still ? e.y - at[1] - ly : 0)), u);
  }
  private ends(sim: PlaySim, f: Fate, mitts: Rig | undefined, out: THREE.Vector3): THREE.Vector3 {
    if (mitts) {
      const e = sim.byId.get(f.who ?? f.to)!;
      const at = f.who === f.to || !f.whoAt ? f.toAt : f.whoAt;
      const kind = f.end === "broken" ? (/^sw/.test(mitts.doing) ? mitts.doing : (mitts.swing?.air === sim.ball.air ? mitts.swing!.id : "swat")) : (mitts.taking?.id ?? "");
      const [lx, ly] = this.stillToGo(f);
      return mitts.willBe(kind, sim.ball.air!.kind !== "bullet" && f.y > 12, at[0] - e.x + lx, at[1] - e.y + ly, out, f.end === "broken" ? undefined : [e.vx, e.vy]);
    }
    // Nobody's. It goes by him where he can't get to it, and it is plain which way: over his head, out to the side, or at his feet.
    const [ax, ay] = [f.x - f.toAt[0], f.y - f.toAt[1]];
    const far = Math.hypot(ax, ay);
    const side = f.by === "out" && (f.x < 0 || f.x > FIELD_W);
    const clear = Math.max(0, 2.2 - far) * (f.by === "short" ? 0.4 : 1);
    const [sx, sy] = side ? [Math.sign(f.x - HALF), 0.3] : f.by === "over" || f.by === "out" ? [0, 1] : f.by === "short" ? [0, -1] : [far > 0.1 ? Math.sign(ax) || 1 : 1, 0];
    const up = f.by === "over" || f.by === "out" ? (this.rigs.get(f.to)?.tall ?? 2) * 0.75 : f.by === "short" ? -1.3 : 0.2;
    return out.set(f.x - HALF + sx * clear, 1.6 * PS * 0.75 + f.z * 1.15 + up, -f.y - sy * clear);
  }
  /** Seconds since the whistle, the clock, and what the ball is doing on its way from one pair of hands to another. */
  private over = 0;
  private now = 0;
  private hop: { from: THREE.Vector3; t: number; dur: number; up: number } | null = null;
  /** Out of the holder's hands though the play is over: thrown away, or spiked. */
  private freed = false;
  private away = -1;
  private traded = false;
  private userSwat = false;
  private punt = -1;
  private dropped = new THREE.Vector3();

  /** How he holds himself just now, and the small moves that come out of it. */
  private poise(sim: PlaySim, e: Ent, r: Rig) {
    if (arcadeFootball() && sim.ball.held === e.id && !sim.ball.air && (sim.phase === "run" || (sim.phase === "live" && e !== sim.qb)) && !sim.result?.td) {
      let near = 99;
      for (const x of sim.ents) if (x.side !== e.side && x.pose !== "down") near = Math.min(near, Math.hypot(x.x - e.x, x.y - e.y));
      r.runsWith(e, this.now, this.when(sim, r), { near, past: e.y, goal: 100 - sim.o.los - e.y, line: Math.min(e.x, HALF * 2 - e.x) });
      // Arcade play: what he means to do to a person in front of him, shown before he does it.
      if (sim.cue !== r.cue) {
        r.cue = sim.cue;
        const id = cueOf(sim.cue, r.doing);
        if (id) r.show(id, { flip: r.ballArm === 0, in: 0.07, out: 0.18 });
      }
    } else if (r.runs && !sim.result?.td) r.runs = null;
    // (Which way round he stood: he stays that way.)
    if (r.held) r.was = r.held;
    r.held = null;
    // (At the Lot: the short man gets it without his body or his eyes telling anybody.)
    if (r.doing.startsWith("thPeek") && !sim.result) r.watch = r.doing === "thPeekR" ? -0.3 : 0.3;
    if (sim.oo?.foe === e.id && this.faces(sim, r)) return;
    if (sim.oo?.guard && sim.oo.me === e.id) this.tells(sim, r);
    const n = Math.round(sim.o.los * 7) + this.toGo * 131;
    const m = r.about(e);
    const pre = sim.phase === "pre" || sim.phase === "motion";
    const line = Math.abs(e.x - (sim.byId.get("OL2")?.x ?? sim.ents.find((x) => x.role === "OL2")?.x ?? HALF));
    r.rest = null;
    if (pre) {
      r.locked = "";
      r.apart = false;
      if (this.waiting && this.waiting.but !== e.id) return this.wait(sim, e, r);
      // (The front is down as rushing before the ball is snapped. Arcade: it lines up like everybody else.)
      if ((e.pose !== "set" && !(arcadeFootball() && e.pose === "rush" && e.role.startsWith("DL"))) || r.going) return;
      // (By hand he kneels beside the ball and faces it: the snap comes from his other side.)
      if (e.id === "H") r.held = { id: kickWait("kkHold", m, n), flip: Math.abs(Math.sin(e.dir)) > 0.5 };
      else if (e.role === "K") r.held = { id: kickWait(sim.byId.has("H") ? "kkReady" : "kkPReady", m, n), flip: false };
      else {
        const at = { wide: line, deep: Math.abs(e.y), under: e.y > -2.5, left: (e.x < HALF) === Math.cos(e.dir) >= 0, goal: 100 - sim.o.los, pos: e.p.p };
        r.held = stance3(e.role, e.side, m, n, at) ?? stance(e.role, e.side, m, n, at);
      }
      // Now and then somebody has something to say.
      const every = e.role === "QB" ? 5 : 8;
      const beat = Math.floor((this.now + (m.seed % 50) / 10) / every);
      if (sim.phase === "pre" && beat !== r.beat) {
        const was = r.beat;
        r.beat = beat;
        const g = was >= 0 && !r.doing && r.held.id !== "stQbUnder" && !sim.byId.has("K") ? gesture(e.role, e.side, m, n + beat * 53) : null;
        if (g) r.show(g, { in: 0.2, out: 0.3, flip: (beat & 1) === 0 && g === "gsPoint" });
      }
      return;
    }
    if (sim.phase === "done" || sim.result) {
      r.lock = null;
      r.letGo = arcadeFootball() && !!r.locked && !r.lying && this.over < 1.3 && this.fum?.who !== e.id;
      if (r.lying) {
        // (Nobody gets up from under a man who lies on him: the last one on is the first one off.)
        if (arcadeFootball() && this.buried(r)) return;
        if (arcadeFootball()) {
          // After a knockout: a hitter who kept his feet lets everybody know, and the man he hit is fine.
          const ko = /^ko[A-Z]\w*?(b?)$/.exec(r.doing);
          if (ko?.[1] && KNOCKOUTS[r.doing.slice(0, -1)]?.stands) {
            // (A sack, a man stopped on fourth down: that has a celebration of its own, and he does that one, not both.)
            const own = r.moment && r.mood === "stop" ? big3(m, this.when(sim, r), r.last["cheer"], r.moment, this.party) : null;
            if (own) {
              this.party = r.last["cheer"] = own;
              [r.mood, r.moment] = [null, null];
            }
            r.show(own ?? koPride(m.seed, n), { in: 0.25, out: 0.35 });
            return;
          }
          if (ko && !ko[1] && !r.doing.endsWith("c")) {
            if (this.over > 0.95 + (m.seed % 97) / 400) r.rise(m.seed % 2 === 0, e, 1.3, m.seed % 3 ? "koUpPop" : "koUpSlow");
            return;
          }
          // (Whoever made the hit is up first; the man he hit takes a moment.)
          const won = /^(tk|ly|ko|sack).*[bcd]$/.test(r.doing) || r.doing === "pnCake";
          // (The one who comes to pull him up is told where to stand as soon as he has landed, not once he could get up by himself.)
          if (!won && this.over > 0.6 && this.pulled(sim, e, r)) return;
          // (With a big moment to be glad about he is up at once: the next play may be called two seconds after the whistle.)
          const keen = won && !!r.moment;
          if (this.over > (keen ? 0.5 + (m.seed % 97) / 480 : (won ? 0.75 : 1.25) + (m.seed % 97) / 160 - (r.mood && won ? 0.2 : 0))) {
            // (A sack or a big hit that ended it for next to nothing: he has something to say about it before he is up.)
            const glad = /^(sack|tkHit|tkSide3|tkFront2|tkDrive|tkToss).*b$/.test(r.doing) && e.side === "d" && !!sim.result && !sim.result.td && (sim.result.yards ?? 9) < 4 && hash(m.seed, n) < (keen ? 0.3 : 0.6);
            // (One or the other: beating the turf is his celebration then.)
            if (glad && keen) [r.mood, r.moment] = [null, null];
            // (In this one he never went down himself: nothing to get up from.)
            if (r.doing === "tkHitb" || r.doing === "tkTossb") {
              if (glad) r.show(hash(m.seed, n + 5) < 0.65 && ready("afOver", "nfl") === "afOver" ? "afOver" : koPride(m.seed, n), { in: 0.25, out: 0.35 });
              else r.quit();
              return;
            }
            r.rise(won || r.doing.startsWith("slide"), e, keen && !glad ? 1.35 : 1, undefined, glad);
          }
          return;
        }
        if (this.over > 1.5 + (m.seed % 97) / 70 + (/^(sack|tkFront2|tkSide3)/.test(r.doing) ? 0.5 : 0)) r.rise(r.doing.startsWith("slide") || m.seed % 5 === 0, e);
        return;
      }
      // (At the Lot, once a game at most: on fire, and the fence is right there. Off to it, up it and over. Nothing takes him out of it once he is off the ground.)
      if (r.doing === "clFence") return;
      if (r.wild) {
        const w = r.wild;
        const off = Math.hypot(w.x - r.spot[0], w.y - r.spot[1]);
        if (off > FLIP.near && this.over < w.till) return;
        r.wild = r.back = null;
        // (Not there in time: then not at all, and he is glad about it as anywhere. There is a next play.)
        if (off > FLIP.far) return void (this.wild = false);
        r.mood = null;
        r.last["td"] = "clFence";
        r.show("clFence", { in: 0.2, out: 0.3, speed: FLIP.speed, flip: r.ballArm === 0, ground: w, from: FLIP.from });
        return;
      }
      // (Only the person's own man: his touchdowns are looked at long enough for it, lib/park/football/lot/door.ts `mine`.)
      if (parkField() && !this.wild && e.id === this.you && r.mood === "td" && this.over < FLIP.pick && e.pose !== "down" && !r.lying && this.anims[e.id] === undefined) {
        const w = parkFence({ x: r.spot[0], y: r.spot[1], speed: Math.hypot(e.vx, e.vy), lit: sim.lit[e.side], tall: r.tall, wide: FIELD_W });
        if (w) {
          this.wild = true;
          r.wild = { ...w, till: this.over + FLIP.there };
          r.back = { x: w.x, y: w.y, lx: w.x + Math.sin(w.face) * 9, ly: w.y, pace: 7 };
          return;
        }
      }
      // Nobody runs along with his arms in a celebration.
      // (A ball he couldn't hold: he shakes his head over it walking.)
      if (arcadeFootball() && this.over > 0.3 && WAIST_UP.has(r.doing)) r.amble = true;
      // (What is left of a catch, a drop or a ball knocked away, on his feet: a moment of it, then he is off. A man on his knees gets up in his own time.)
      if (arcadeFootball() && this.over > 0.8 + (m.seed % 23) / 60 && !r.amble && /^(ct|sw|cv)/.test(r.doing) && r.doing !== "ctKneel" && !LAID_OUT.has(r.doing) && !/Dive|Slide/.test(r.doing)) r.quit();
      if (r.going && !r.amble && /^(cl|fr|gs)/.test(r.doing) && !(this.group?.of === sim && this.group.done.has(e.id))) r.quit();
      // (A big moment to be glad about: out of getting up and straight into it, as soon as he is on his feet.)
      const eager = arcadeFootball() && r.mood === "stop" && !!r.moment && /^up/.test(r.doing) && r.through > 0.75 && r.upright;
      if (r.doing && !r.amble && !eager) return;
      // (At the Lot: the man who made it, if he is still on his feet. There the next play comes in under two seconds: a man who has to get up first is not seen.)
      if (parkField() && !r.bragged && this.over > 0.3 && this.over < 1.2 && sim.result?.kind === "pass" && !sim.result.td && sim.result.target === e.id && e.pose !== "down") {
        r.bragged = true;
        const id = parkAfter(r.last["catch"], sim.result.yards);
        if (id && r.show(id, { in: 0.2, out: 0.35, top: r.going })) {
          // (Off already: he does it walking.)
          r.amble = r.going;
          return;
        }
      }
      if (arcadeFootball() && this.grouped(sim, e, r)) return;
      if (this.together(sim, e, r)) return;
      if (r.mood && this.over > r.moodAt && !r.going) {
        const own = this.anims[e.id] ? (this.anims[e.id]!["td"] ?? "") : undefined;
        const [w, was] = [this.when(sim, r), r.last[r.mood === "td" ? "td" : "cheer"]];
        const mood = r.mood;
        const pick = (at: number, not: string | undefined) => (mood === "td" ? ((own === undefined ? score2(m, at, not) : null) ?? scoreMove(m, at, not, own)) : ((mood === "stop" && r.moment && own === undefined ? big3(m, at, not, r.moment, this.party) : null) ?? cheer2(m, at, not, mood, sim.ball.held === e.id) ?? cheer(m, at, not, mood)));
        let id = pick(w, was);
        // (Never what the man beside him is doing.)
        if (arcadeFootball() && own === undefined) {
          const near = new Set(sim.ents.flatMap((x) => { const o = x !== e && x.side === e.side ? this.rigs.get(x.id) : undefined; return o?.doing && Math.hypot(o.spot[0] - r.spot[0], o.spot[1] - r.spot[1]) < 7 ? [o.doing] : []; }));
          if (mood === "stop" && this.party) near.add(this.party);
          for (let k = 1; k < 5 && near.has(id); k++) id = pick(w + k * 389, id);
        }
        // (A big catch for a score at the Lot: that first.)
        if (parkField() && mood === "td" && !r.bragged && own === undefined && sim.result?.target === e.id) {
          r.bragged = true;
          id = parkAfter(r.last["catch"], sim.result.yards) ?? id;
        }
        r.last[r.mood === "td" ? "td" : "cheer"] = id;
        // (In all of those the ball is in his right arm.)
        r.show(id, { in: r.moment === "pick" ? 0.32 : 0.2, out: 0.35, flip: r.moment === "pick" && sim.ball.held === e.id && r.ballArm === 0 });
        if (mood === "stop") this.party = id;
        r.moment = null;
        // (A score is worth more than one.)
        if (r.mood === "td") r.mood = "score";
        r.moodAt = this.over + 2.2 + (m.seed % 11) / 5;
        if (r.mood !== "score" || r.nth > 9) r.mood = null;
        return;
      }
      // (Arcade: the big men let go of each other: a last shove, a step or two apart and out of the way of the ball, and they look round.)
      if (arcadeFootball() && !this.ended && !r.back && !r.mood && !sim.result?.td && /^(OL|DL)/.test(e.role) && e.pose !== "down" && this.over > 0.12 + (m.seed % 13) / 30) {
        const foe = r.locked ? sim.byId.get(r.locked) : undefined;
        const [dx, dy] = foe ? [e.x - foe.x, e.y - foe.y] : [0, 0];
        const d = Math.hypot(dx, dy) || 1;
        const [bx, by] = [sim.ball.x, sim.ball.y];
        const out = Math.sign(e.x - bx || (e.id > "5" ? 1 : -1));
        const near = Math.abs(e.x - bx) < 3.4 && e.y < by + 2;
        r.back = { x: near ? bx + out * (3.6 + (m.seed % 7) / 5) : e.x + (dx / d) * 1.1, y: e.y + (dy / d) * 1.1 - (near ? 0.4 : 0), lx: bx, ly: by };
        r.apart = true;
        // (One in three has something to ask about it.)
        if (foe && (m.seed + n) % 10 < 3 && ready("afOff", "nfl") === "afOff") r.amble = r.show("afOff", { top: true, in: 0.1, out: 0.3 });
        else if (foe && m.seed % 3) r.show("blPunch", { top: true, in: 0.06, out: 0.2, speed: 1.2 });
        return;
      }
      if (arcadeFootball()) {
        if (!r.apart || this.over > 0.5 + (m.seed % 31) / 60) this.live(sim, e, r);
        return;
      }
      if (r.apart && this.over > 1.5 + (m.seed % 31) / 22) r.back = ((r.apart = false), this.home(sim, e));
      const beat = arcadeFootball() && !!sim.result?.td && (sim.result.defTd ? "d" : "o") !== e.side;
      if (!r.back && this.over > (beat ? 0.2 : 1.1) + (m.seed % 31) / 22 && !r.mood && (e.pose !== "down" || r.risen)) r.back = this.home(sim, e);
      if (!r.going && this.over > 0.35 && (e.pose !== "down" || r.risen)) r.held = { id: idle(m, n + Math.floor(this.over / 7 + (m.seed % 9) / 9) * 7, /^(OL|DL)/.test(e.role)), flip: (m.seed & 2) === 0 };
      return;
    }
    if (sim.arc) {
      // Beaten and on the grass: up again by the time the game wants him on his feet.
      if (r.doing === "koTruck" ? r.through > 0.66 && e.stun < 0.65 : r.lying && r.doing.startsWith("tkWh") && e.stun < 0.55) {
        r.rise(true, e, 1.7, r.doing === "koTruck" ? "koUpPop" : undefined);
        this.laid.delete(e.id);
        return;
      }
      if (r.risen && !r.doing) r.risen = false;
      // What the tackler nearly there is about to do, before he does it. (The runner's own tell: poise, runner.ts.)
      const how = sim.duel?.id === e.id && e.id !== sim.userDef && (e.how === "low" || e.how === "square") ? e.how : null;
      if (how !== r.told) {
        r.told = how;
        const id = how === "low" ? "tkLow" : "tkSquare";
        // (Nothing stands in for these: what a stand-in showed would be wrong.)
        if (how && !r.doing && ready(id, "nfl") === id) {
          r.show(id, { in: 0.1, out: 0.16, top: how === "square" && Math.hypot(e.vx, e.vy) > 4 });
          return;
        }
      }
    }
    // Knocked off balance for a moment, but on his feet.
    if (e.stun <= 0) r.lost = false;
    else if (e.side === "d" && e.pose === "down" && e.stun > 0.15 && !r.lost && !r.doing && !this.laid.has(e.id)) {
      r.lost = true;
      const id = lost2(m, this.when(sim, r), r.last["lost"]) ?? "dbLost";
      r.last["lost"] = id;
      r.show(id, { flip: e.vx * Math.cos(e.dir) > 0, in: id === "dbLost" ? 0.1 : 0.16, out: 0.25 });
      return;
    }
    if (e.pose === "block" || e.pose === "rush") {
      let foe: Ent | undefined;
      let near = 2.1;
      for (const f of sim.ents) {
        if (f.side === e.side || f.pose === "down" || !(f.pose === "rush" || f.pose === "block")) continue;
        const d = Math.hypot(f.x - e.x, f.y - e.y);
        if (d < near) [foe, near] = [f, d];
      }
      if (!foe) return void (r.lock = null);
      const run = sim.phase === "run";
      if (!r.lock || r.lock.foe !== foe.id || (e.side === "o" && run !== runBlock(r.lock.id) && r.lock.id !== "blAnchor")) r.lock = { foe: foe.id, id: lockMove(e.side === "o", run, m, n + r.nth * 31, this.style(e.id, "rush")) };
      const him = this.rigs.get(foe.id);
      const fresh = r.locked !== foe.id;
      r.locked = foe.id;
      r.pair = m.seed + (him ? him.about(foe).seed : 0);
      // (Arcade: the first thing is the punch. Neither is ever turned about: each has his head outside the other's.)
      if (arcadeFootball() && fresh && !r.doing && Math.hypot(e.vx, e.vy) < 4.5) r.show(e.side === "o" ? "blPunch" : "ruJolt", { top: true, in: 0.05, out: 0.16 });
      r.held = { id: r.lock.id, flip: !arcadeFootball() && ((m.seed >> 3) & 1) === 0 };
      return;
    }
    // (What he was pointing out before the snap is over with: he doesn't glide off with his arm still up.)
    if (arcadeFootball() && !sim.result && /^gs/.test(r.doing)) r.quit();
    if (e.side === "o") r.lock = null;
    else if (sim.phase === "live" || sim.phase === "air") {
      this.backs(sim, e, r);
      this.turnRun(sim, e, r);
    }
    if (Math.hypot(e.vx, e.vy) > 1.3 || sim.ball.held === e.id) return;
    if (e.pose === "cover") r.held = { id: e.role.startsWith("LB") ? "stLb1" : "stDb2", flip: arcadeFootball() ? (r.was?.flip ?? false) : e.x < HALF };
    else if (e.pose === "set" && arcadeFootball() && e.side === "o" && (sim.phase === "live" || sim.phase === "air") && (e.role !== "RB" || e.y > 0.5)) {
      // Out in his route with nowhere further to go: open, and he shows it. (Not down like a blocker, nor with his hands on his knees.)
      const to = sim.ball.air ? sim.ball : sim.qb;
      r.watch = Math.atan2(to.x - e.x, to.y - e.y);
      const id = waitsOpen(m, n, sim.phase === "live" && sim.t > 1.2);
      r.held = { id: r.was && /^br(Ready|Call)$/.test(r.was.id) ? r.was.id : id, flip: (m.seed & 1) === 0 };
    } else if (e.pose === "set") r.held = { id: arcadeFootball() && e.side === "o" && sim.phase === "live" ? "blBack" : "stRb2", flip: false };
  }

  /** Pads to pads (pads.ts): the blockers and those they block, moved out of each other after everybody has been placed. Not the man with the ball, nor who is in a move made for two or on the ground. */
  private carries: { of: PlaySim | null; id: string } = { of: null, id: "" };
  private linePads(sim: PlaySim, dt: number): void {
    if (!arcadeFootball() || !this.real) return;
    const men: (Padded & { rig: Rig })[] = [], live = !sim.free && sim.phase !== "pre" && sim.phase !== "motion";
    // The man with the ball, also just after the whistle: he is the one nobody may be in.
    if (this.carries.of !== sim) this.carries = { of: sim, id: "" };
    if (sim.ball.held) this.carries.id = sim.ball.held;
    const it = live ? sim.byId.get(this.carries.id) : undefined, him = it && this.rigs.get(it.id), up = !!him && !him.lying;
    // (Moved himself a moment ago, as a blocker: softly back, before anybody is measured against him.)
    if (him && eased(him.part, dt)) (him.root.position.x += him.part[0]), (him.root.position.z += him.part[1]);
    const his = him ? him.bars() : null;
    for (const e of sim.ents) {
      const rig = this.rigs.get(e.id);
      if (!rig || rig === him) continue;
      rig.since = rig.doing === rig.sinceOf ? rig.since + dt : 0;
      rig.sinceOf = rig.doing;
      const line = live && (rig.lock || e.pose === "block" || e.pose === "rush" || e.pose === "set") && e.pose !== "down" && sim.ball.held !== e.id && !rig.lying && !rig.grounded && !/^(tk|ko|ly|pnCake|sack|th|ct)/.test(rig.doing);
      // (One who gets into a tackle, for as long as he is getting into it: the tackle itself keeps them apart. One who has missed him, or is still coming: all the time.)
      const at = !!it && !!his && e.side !== it.side && Math.hypot(rig.root.position.x - him!.root.position.x, rig.root.position.z - him!.root.position.z) < 1.6, tackles = /^(tk\w+[bcd]|sack\w*b|ly\w+[bc]|rb\w+b)$/.test(rig.doing);
      const comes = at && !/^(ko|th|pnCake)/.test(rig.doing) && (tackles ? rig.since < 0.2 : up && e.pose !== "down" && !rig.grounded);
      const near = line && sim.ents.some((x) => x !== e && Math.hypot(x.x - e.x, x.y - e.y) < 2);
      // (A blocker or a rusher on the run is one too, as soon as his man is at him. One who dives for the runner, or has just missed him, stays in his move: who is blocking him makes room.)
      const foe = live && !line && !comes && !sim.ball.air && !rig.lying && sim.ball.held !== e.id && sim.ents.some((x) => x.side !== e.side && (x.blk === e.id || e.blk === x.id || x.pose === "block" || x.pose === "rush") && Math.hypot(x.x - e.x, x.y - e.y) < 1.5);
      const fixed = foe && (e.pose === "down" || rig.grounded || /^(tk|ko|ly|pnCake|sack|th|ct)/.test(rig.doing));
      const bars = near || comes || foe ? rig.bars() : null;
      // (In a tackle both are drawn from one place on the grass: where they are is where their hips are. And there he is moved straight away from the runner.)
      const into = comes && tackles;
      if (bars) men.push({ rig, bars, x: bars[0]!, z: bars[2]!, part: rig.part, pace: rig.pace, lately: rig.lately, still: fixed, v: into ? [it!.vx, -it!.vy] : [e.vx, -e.vy], runs: into });
      else if (((rig.pace[0] = rig.pace[1] = rig.lately[0] = rig.lately[1] = 0), eased(rig.part, dt, e.pose === "down" || rig.lying ? 6 : 2.5))) (rig.root.position.x += rig.part[0]), (rig.root.position.z += rig.part[1]);
    }
    if (men.length && his) men.push({ rig: him!, bars: his, x: his[0]!, z: his[2]!, part: NOWHERE, v: [it!.vx, -it!.vy], still: true });
    if (men.length) partPads(men, dt);
    NOWHERE[0] = NOWHERE[1] = 0;
    for (const m of men) (m.rig.root.position.x += m.part[0]), (m.rig.root.position.z += m.part[1]);
    // The arms of those who miss him slide along him. So do a stiff arm on the man it meets, and, with the ball in the air, a defender's arms on the one it is thrown to.
    const to = live && sim.ball.air ? sim.byId.get(sim.ball.air.to) : undefined, goes = to && this.rigs.get(to.id);
    const gap = (a: Rig, b: Rig) => Math.hypot(a.root.position.x - b.root.position.x, a.root.position.z - b.root.position.z);
    for (const e of sim.ents) {
      const rig = this.rigs.get(e.id);
      if (!rig) continue;
      // (The runner's own arms, when a knee comes up high: past his leg, not through his pants.)
      rig.inBounds(live && (sim.ball.held === e.id || sim.ball.air?.to === e.id), HALF, dt);
      if (rig === him) {
        let foe: Rig | undefined;
        if (/^stiff/.test(rig.doing)) for (const x of sim.ents) { const r = x.side !== e.side ? this.rigs.get(x.id) : undefined; if (r && gap(r, rig) < (foe ? gap(foe, rig) : 1.8)) foe = r; }
        rig.armsOff(foe ? foe.bars() : up && e.pose !== "down" && !/^(tk|ly|th|ct|cl)/.test(rig.doing) ? his : null, dt, !foe);
      }
      if (to && goes && e.side !== to.side) {
        rig.armsOff(!rig.lying && !/^(tk|ko|ly)/.test(rig.doing) && gap(rig, goes) < 1.8 ? goes.bars() : null, dt);
        continue;
      }
      if (!it || e.side === it.side) continue;
      const past = /^(tkWh|miss)/.test(rig.doing), miss = up && (past ? rig.through < 0.6 : !rig.lying && !/^(tk\w+[bcd]|sack|ly|rb|ko|th)/.test(rig.doing)) && Math.hypot(rig.root.position.x - him!.root.position.x, rig.root.position.z - him!.root.position.z) < 6;
      rig.armsOff(miss ? his : null, dt);
    }
  }

  /** The down before this one was played out: whoever is on the field comes up from somewhere. */
  private cameUp = false;
  /** A play is being picked (arcade): nobody is in his stance yet. `up` = this down has only just begun: they come walking up to it. */
  private waiting: { up: boolean; /** Everybody but him: this moment is his. */ but?: string | undefined } | null = null;
  /** While they wait: where he stands, what he looks at, and what he does with himself. */
  private wait(sim: PlaySim, e: Ent, r: Rig) {
    const m = r.about(e);
    const n = Math.round(sim.o.los * 7) + this.toGo * 131;
    const w = waits({ seed: m.seed, side: e.side, role: e.role }, n, this.now);
    const [x, y] = [e.x + w.x, e.y + w.y];
    const to = w.at === "ball" ? [sim.ball.x, 0] : w.at === "qb" ? [sim.qb.x, sim.qb.y] : null;
    const face = to && Math.hypot(to[0]! - x, to[1]! - y) > 1 ? Math.atan2(to[0]! - x, to[1]! - y) : w.at === "bench" ? (e.side === "o" ? -1 : 1) * 1.45 : e.dir + w.turn;
    r.rest = { x: w.x, y: w.y, face, up: this.waiting!.up ? w.back : 0 };
    if (r.going) return;
    const id = idle(m, n + w.step * 31, false);
    r.held = { id: r.was && r.beat === w.step && /^id/.test(r.was.id) ? r.was.id : id, flip: (m.seed & 2) === 0 };
    if (r.beat !== w.step) {
      const was = r.beat;
      r.beat = w.step;
      if (was >= 0 && w.say && !r.doing) r.show(w.say, { top: true, in: 0.25, out: 0.35, flip: (w.step & 1) === 0 && w.say === "gsPoint" });
    }
  }

  /** Everybody's way after this whistle (after.ts), made at once for all of them. */
  private ways: { of: object; plan: Map<string, Leg[]>; made: string | null; n: number } | null = null;
  /** He is on his way from the first step after the whistle, and never quite stands still. */
  private live(sim: PlaySim, e: Ent, r: Rig) {
    const res = sim.result!;
    const m = r.about(e);
    if (this.ways?.of !== res) {
      const n = Math.round(sim.o.los * 7) + this.toGo * 131;
      const good = !!res.td || res.kind === "int" || (res.yards > 1 && res.kind !== "inc" && res.kind !== "sack");
      const made = res.td ? ((res.defTd ? sim.ball.held : (res.target ?? sim.ball.held)) ?? null) : res.kind === "int" ? (sim.ball.held ?? res.by ?? null) : good && (res.yards >= 10 || (this.toGo > 0 && res.yards >= this.toGo)) ? (res.target ?? sim.ball.held ?? null) : (res.by ?? null);
      const men = sim.ents.map((x) => { const o = this.rigs.get(x.id)!; return { id: x.id, side: x.side, role: x.role, seed: o.about(x).seed, x: o.spot[0], y: o.spot[1], down: (x.pose === "down" && !o.risen) || o.lying }; });
      const plan = plans(men, { kind: res.kind, yards: res.yards, toGo: this.toGo, td: res.td ? (res.defTd ? "d" : "o") : null, made, hurt: res.target ?? null, n }, (id) => this.home(sim, sim.byId.get(id)!));
      this.ways = { of: res, plan, made, n };
    }
    // (Told already to be out of the picture of those who celebrate: his way back waits.)
    if (this.group?.of === sim && this.group.id && (this.group.off.has(e.id) || (this.group.done.has(e.id) && this.over - this.group.from < 6))) return;
    const { plan, n } = this.ways!;
    if (e.pose === "down" && !r.risen) return;
    if (this.twos.some((p) => p.a === e.id || p.b === e.id)) return;
    // (Two who are going to do one together have somewhere to be.)
    if (this.pair && (this.pair.a === e.id || this.pair.b === e.id)) return;
    // Something of his own coming: he pulls up for it.
    r.halt = !!r.mood && this.over > r.moodAt - 0.35;
    if (r.halt) {
      r.back = null;
      return;
    }
    const legs = plan.get(e.id)!;
    let leg = legs[r.lap];
    if (!r.lapAt) r.lapAt = this.over;
    if (leg && r.back !== leg) r.back = leg;
    if (leg && leg.way && !r.said && !r.doing && this.over - r.lapAt > (leg.when ?? 0)) {
      r.said = true;
      if (r.show(leg.way, { top: true, in: 0.22, out: 0.35, flip: leg.way === "afYap" ? turn(r.heading, Math.atan2(leg.lx - r.spot[0], leg.ly - r.spot[1])) > 0 : (m.seed & 1) === 1 && leg.way === "gsPoint" })) r.amble = true;
    }
    const there = !!leg && Math.hypot(r.spot[0] - leg.x, r.spot[1] - leg.y) < 0.5;
    if (leg && (there || this.over - r.lapAt > 6)) {
      if (r.doing && r.lap < legs.length - 1) r.quit();
      // (Nobody slaps a hand that isn't there: the man he came to is busy, or has gone. He claps for him, walking on.)
      const him = this.ways!.made ? this.rigs.get(this.ways!.made) : undefined;
      const pat = leg.there === "afPat" && !!him && him.upright && Math.hypot(him.spot[0] - r.spot[0], him.spot[1] - r.spot[1]) < 2.4;
      const free = (leg.there !== "clHighFive" && leg.there !== "afPat") || pat || (!!him && !him.doing && Math.hypot(him.spot[0] - r.spot[0], him.spot[1] - r.spot[1]) < 2);
      if (there && leg.there && !free) {
        if (r.show("gsClap", { top: true, in: 0.2, out: 0.35 })) r.amble = true;
      } else if (there && pat) {
        // (Whatever the man is busy with, and without stopping for it.)
        if (r.show("afPat", { top: true, in: 0.2, out: 0.3, flip: turn(r.heading, Math.atan2(him!.spot[0] - r.spot[0], him!.spot[1] - r.spot[1])) > 0 })) r.amble = true;
      } else if (there && leg.there && !r.going && !r.doing) r.show(leg.there, { in: 0.2, out: 0.3 });
      else if (there && leg.there && r.going) return;
      [r.lap, r.lapAt, r.said] = [r.lap + 1, this.over, false];
      leg = legs[r.lap];
    }
    // Home, and nobody has called anything yet: he shifts about, never far.
    if (!leg && !this.ended && !r.doing && this.over - r.lapAt > 1.1 + 2.2 * roll(m.seed, n + r.lap)) {
      const h = this.home(sim, e);
      const [a, d] = [roll(m.seed, n + r.lap * 3) * Math.PI * 2, 0.5 + 0.6 * roll(m.seed, n + r.lap * 5)];
      legs.push({ ...h, x: h.x + Math.sin(a) * d, y: h.y + Math.cos(a) * d, pace: 1 });
    }
    if (!r.going && !r.doing) {
      const tired = /^(OL|DL)/.test(e.role) || toneOf(e.side, { kind: res.kind, yards: res.yards, toGo: this.toGo, td: res.td ? (res.defTd ? "d" : "o") : null, made: res.by ?? null, hurt: null, n }) === "sad";
      let id = "";
      // (Not standing just as the man beside him does.)
      for (let k = 0; k < 4; k++) {
        id = idle(m, n + Math.floor(this.over / 7 + (m.seed % 9) / 9) * 7 + k * 59, tired);
        if (!sim.ents.some((x) => { const o = x === e ? undefined : this.rigs.get(x.id); return o?.held?.id === id && Math.hypot(o.spot[0] - r.spot[0], o.spot[1] - r.spot[1]) < 3; })) break;
      }
      r.held = { id: r.was && /^id/.test(r.was.id) ? r.was.id : id, flip: (m.seed & 2) === 0 };
    }
  }
  /** On the grass, and one of his own is coming to pull him up: he waits for him, and up they go together (pk_after.py). Nobody lies there while a
   *  man stands over him telling him about it, either. True = he stays where he is for now. */
  private pulled(sim: PlaySim, e: Ent, r: Rig): boolean {
    if (this.over > 3.4) return false;
    for (const x of sim.ents) {
      const o = x.side !== e.side ? this.rigs.get(x.id) : undefined;
      if (o?.doing === "afOver" && o.through < 0.75 && Math.hypot(o.spot[0] - r.spot[0], o.spot[1] - r.spot[1]) < 4) return true;
    }
    if (ready("afUp", "nfl") !== "afUp" || ready("afUp2", "nfl") !== "afUp2" || sim.result?.td || !this.ways) return false;
    const by = sim.ents.find((x) => { const o = this.rigs.get(x.id); return o && this.ways!.plan.get(x.id)?.[o.lap]?.help === e.id; });
    const h = by && this.rigs.get(by.id);
    if (!by || !h?.real || (h.doing && !h.amble)) return false;
    const at = r.lies();
    // (At the end of him he gets up toward, as far off as the two of them reach: his feet, or his head if he is on his face.)
    const far = at.face ? 0.36 * r.tall + 0.44 * h.tall : 0.36 * r.tall + 0.48 * h.tall, stands = at.face ? 0.02 : 0.33;
    const [x, y] = [at.x + Math.sin(at.heading) * far, at.y + Math.cos(at.heading) * far];
    const off = Math.hypot(h.spot[0] - x, h.spot[1] - y);
    if (off > (e.id === sim.result!.target ? 13 : 8)) return false;
    const leg = this.ways.plan.get(by.id)![h.lap]!;
    [leg.x, leg.y, leg.lx, leg.ly, leg.pace] = [x, y, at.x, at.y, 5];
    delete leg.there;
    if (off > 0.55 || this.over < 0.9) return true;
    // (Not on top of anybody: whoever still lies across his legs, or stands there, gets away first.)
    const [ux, uy] = [at.x + Math.sin(at.heading) * stands * r.tall, at.y + Math.cos(at.heading) * stands * r.tall];
    for (const x of sim.ents) {
      const o = x === e || x === by ? undefined : this.rigs.get(x.id);
      if (!o?.real) continue;
      const [ox, oy] = o.upright ? o.spot : ((p) => [p.x, p.y] as const)(o.lies());
      if (Math.hypot(ox - leg.x, oy - leg.y) < 1 || Math.hypot(ox - ux, oy - uy) < 0.95) return true;
    }
    [h.lap, h.lapAt, h.said] = [h.lap + 1, this.over, false];
    h.show(at.face ? "afHelp2" : "afHelp", { in: 0.24, out: 0.35, ground: { x, y, face: at.heading + Math.PI } });
    r.rise(false, e, 1, at.face ? "afUp2" : "afUp");
    return true;
  }
  /** Nobody walks through anybody on his way (arcade, after the whistle). */
  private room(sim: PlaySim) {
    const men = sim.ents.flatMap((e) => {
      const r = this.rigs.get(e.id);
      if (!r?.real) return [];
      const down = (e.pose === "down" && !r.risen) || r.lying;
      const [vx, vy] = r.drift;
      return [{ id: e.id, x: r.spot[0], y: r.spot[1], vx, vy, down, fixed: down || (!!r.doing && !r.amble), touch: !!this.ended, with: this.ended ? this.twoWith(e.id) : this.pair ? (this.pair.a === e.id ? this.pair.b : this.pair.b === e.id ? this.pair.a : undefined) : undefined }];
    });
    const give = giveWay(men);
    for (const r of this.rigs.values()) r.give = [0, 0];
    for (const [id, v] of give) this.rigs.get(id)!.give = v;
  }

  /** Where a man goes when the play is over: the offense to a huddle behind the ball, the defense to its side of it. After a
   *  score, to the man who scored. */
  private home(sim: PlaySim, e: Ent) {
    const td = sim.result?.td;
    const scored = td && (sim.result!.defTd ? "d" : "o") === e.side;
    const who = td ? this.rigs.get(sim.result!.target ?? sim.ball.held ?? "") : undefined;
    const [bx, by] = who ? who.spot : [clamp(sim.ball.x, 10, FIELD_W - 10), td ? sim.ball.y : Math.min(sim.result?.kind === "inc" ? 0 : sim.ball.y, 100 - sim.o.los)];
    const i = sim.ents.filter((x) => x.side === e.side).indexOf(e);
    const a = (i / 11) * Math.PI * 2 + 0.3;
    const ring = arcadeFootball() ? 3.5 : 2.6;
    if (scored) return { x: bx + Math.sin(a) * ring, y: by + Math.cos(a) * ring, lx: bx, ly: by };
    // (Arcade: the beaten side gets out of the picture.)
    if (td && arcadeFootball()) return { x: clamp(bx + Math.sin(a) * 6, 2, FIELD_W - 2), y: by - 13 + Math.cos(a) * 3, lx: bx + Math.sin(a) * 6, ly: by - 40 };
    const [wide, long] = arcadeFootball() ? [3.6, 2.8] : [2.5, 2];
    if (e.side === "o") return { x: bx + Math.sin(a) * wide, y: by - 7.5 + Math.cos(a) * long, lx: bx, ly: by - 7.5 };
    // (Loose, everybody about where he plays.)
    const deep = e.role.startsWith("DL") ? 2.4 : e.role.startsWith("LB") ? 4.6 : 7.5;
    return { x: bx + (e.sx - HALF) * 0.42 + Math.sin(a) * 0.7, y: by + deep + Math.cos(a * 3) * 0.8, lx: bx, ly: by - 6 };
  }

  /** He is off his man: how he did it, and what it did to the man. */
  private shed(sim: PlaySim, e: Ent, r: Rig) {
    const m = r.about(e);
    const id = rushMove(m, this.when(sim, r), r.last["rush"], this.anims[e.id] ? (this.anims[e.id]!["rush"] ?? "") : undefined);
    r.last["rush"] = id;
    const man = r.lock ? sim.byId.get(r.lock.foe) : undefined;
    r.lock = null;
    const goal = sim.carrier() ?? sim.qb;
    const right = turn(r.heading, Math.atan2(goal.x - e.x, goal.y - e.y)) > 0;
    r.show(id, { flip: right, in: 0.08, out: 0.22 });
    const him = man && this.rigs.get(man.id);
    if (!man || !him || him.doing || Math.hypot(man.x - e.x, man.y - e.y) > 2.6) return;
    him.lock = null;
    // (Past him on the rusher's left is past the blocker on his right.)
    him.show(beatenMove(him.about(man), this.when(sim, him), id), { flip: !right, in: 0.1, out: 0.3 });
  }

  /** The ball changing hands behind the line: the back opens his arms a moment before it gets there. */
  private exchange(sim: PlaySim) {
    const run = sim.o.play.run;
    const back = sim.runner;
    if (this.traded || !run || !back || back === sim.qb || sim.phase !== "run" || sim.ball.held !== sim.qb.id) return;
    const q = this.rigs.get(sim.qb.id);
    const r = this.rigs.get(back.id);
    if (!q || !r) return;
    const right = turn(q.heading, Math.atan2(back.x - sim.qb.x, back.y - sim.qb.y)) > 0;
    if (run.toss) {
      if (sim.t < 0.08) return;
      this.traded = true;
      q.show("qbPitch", { flip: !right, in: 0.08, out: 0.35 });
      return;
    }
    if (sim.t < (run.delay ?? 0) || (run.via && !back.done)) return;
    const eta = (Math.hypot(back.x - run.mesh[0], back.y - run.mesh[1]) - 0.8) / Math.max(3, Math.hypot(back.vx, back.vy));
    if (eta > 0.3) return;
    this.traded = true;
    if (arcadeFootball()) this.meet = { q: sim.qb.id, r: back.id, t: 0 };
    q.show("qbHand", { flip: !right, in: 0.1, out: 0.35 });
    this.give(sim, back, r);
  }
  private give(sim: PlaySim, back: Ent, r: Rig) {
    // Arm up on the quarterback's side, the ball into the other.
    const flip = turn(r.heading, Math.atan2(sim.qb.x - back.x, sim.qb.y - back.y)) > 0;
    if (!r.show("rbTake", { flip, top: true, in: 0.1, out: 0.2 })) return;
    r.ballArm = flip ? 0 : 1;
    r.set = true;
  }

  /** Receiver against corner, close enough for hands: the two of them can be shown together (pk_contact.py). */
  private grip(sim: PlaySim, me: string, foe: string) {
    const [e, d] = [sim.byId.get(me), sim.byId.get(foe)];
    const [r, c] = [this.rigs.get(me), this.rigs.get(foe)];
    if (!e || !d || !r?.real || !c?.real || Math.hypot(d.x - e.x, d.y - e.y) > 2.4 || !["cbJam", "wrJam", "cbStumble", "cbHip"].every((id) => ready(id, "nfl") === id)) return null;
    // (Off his path to the side the game puts him: sim.ts, `ooMe`. As drawn, his own left.)
    const to = Math.abs(e.x - d.x) > 0.15 ? Math.sign(e.x - d.x) : sim.oo?.line?.way || (e.x < HALF ? 1 : -1);
    return { e, d, r, c, left: turn(r.heading, (to * Math.PI) / 2) < 0 };
  }
  /** What no word comes for in time. The computer's corner: nobody has moved and the time to is nearly up, so his hands leave, to land as the game says they do.
   *  And the man who has read a break has a hand on his hip as they run on. */
  private reached(sim: PlaySim) {
    const oo = sim.oo;
    if (!oo || sim.result || (sim.phase !== "live" && sim.phase !== "air")) return;
    if (!oo.line) {
      const due = oo.punch + DUEL.punchWin[1];
      // (Only a man square in his face punches: shaded or off, `punch` means nothing. And a person's corner has his own.)
      if (oo.guard || !oo.stance.up || oo.stance.side !== 0 || this.punched === oo || sim.t < due - LAND) return;
      const two = this.grip(sim, oo.me, oo.foe);
      if (!two) return;
      this.punched = oo;
      two.c.show("cbJam", { flip: two.left, in: 0.06, out: 0.25, from: Math.max(0, (sim.t - due + LAND) * 30) / 31 });
      return;
    }
    const on = oo.guard ? oo.said?.k === "read" && oo.said : oo.last?.says === "covered" && oo.last;
    if (!on || sim.t - on.at > 2.5) return;
    const c = this.rigs.get(oo.foe), two = c && !c.doing && this.now - c.touched > 2 ? this.grip(sim, oo.me, oo.foe) : null;
    if (!two || two.r.taking || Math.hypot(two.d.vx, two.d.vy) < 3 || Math.hypot(two.e.x - two.d.x, two.e.y - two.d.y) > 1.7) return;
    const to = turn(two.c.heading, Math.atan2(two.e.x - two.d.x, two.e.y - two.d.y));
    if (Math.abs(to) > 1.5) return;
    two.c.touched = this.now;
    // (His hand goes out to his left as drawn.)
    two.c.show("cbHip", { top: true, flip: to > 0, in: 0.14, out: 0.25 });
  }
  private punched: object | null = null;
  /** `jam:<receiver>:<corner>:hit|miss` (receiver against corner): the two of them together, so anybody sees at once how it went. The computer's corner who misses has
   *  had his hands knocked away: that is dlKnock and cbBite (`dueled`). */
  private jam(sim: PlaySim, ev: string): boolean {
    const [, a, b, how] = ev.split(":");
    if (how === "miss" && !sim.oo?.guard) return !!how && arcadeFootball();
    const two = how ? this.grip(sim, a ?? "", b ?? "") : null;
    if (!two) return false;
    const { r, c, left } = two;
    // (A person's corner has just pressed: his hands go out, and are there LAND later. If they miss, that word comes at once.)
    if (how === "go") return c.show("cbJam", { flip: left, in: 0.05, out: 0.25 });
    if (how === "miss") {
      r.show("dlSide", { flip: sim.oo!.off.way > 0, in: 0.09, out: 0.25 });
      return c.show("cbStumble", { flip: left, in: 0.09, out: 0.25 });
    }
    // (The word comes as his hands arrive: mostly they have left already, `reached` or `dueled`.)
    if (c.doing !== "cbJam") c.show("cbJam", { flip: left, in: 0.07, out: 0.25, from: 3 / 31 });
    return r.show("wrJam", { flip: !left, in: 0.07, out: 0.25 });
  }
  /** His hands, not his shoulder: a late one from behind (`oo:ball:swat`), the pick over the man's back (`oo:ball:pick`), only when they really are where the picture has them. */
  private reaches(sim: PlaySim, ev: string): boolean {
    const [, , what, worked] = ev.split(":");
    const d = sim.byId.get(sim.userDef ?? ""), c = d && this.rigs.get(d.id);
    if (!d || !c) return false;
    const e = sim.byId.get(sim.result?.target ?? sim.oo?.me ?? sim.ball.held ?? "");
    const r = e && this.rigs.get(e.id);
    if (!e || !r || e.side === d.side) return false;
    const [dx, dy] = [r.spot[0] - c.spot[0], r.spot[1] - c.spot[1]];
    const far = Math.hypot(dx, dy), to = turn(c.heading, Math.atan2(dx, dy)), own = (...ids: string[]) => ids.every((id) => ready(id, "nfl") === id);
    if (far > 2.2) return false;
    if (what === "pick" && worked === "1") {
      // (His own half is a catch of his, with the ball on its way to those hands.)
      if (!own("wrRobbed")) return false;
      r.grab = null;
      return r.show("wrRobbed", { flip: turn(r.heading, Math.atan2(-dx, -dy)) > 0, in: 0.08, out: 0.3 });
    }
    // (A hand that is on its way to the ball already is the better picture.)
    if (what !== "swat" || /^sw/.test(c.doing) || Math.abs(to) > 1 || !own("cbLate", "cbLateMiss", "wrPopDrop")) return false;
    if (worked !== "1") return c.show("cbLateMiss", { in: 0.1, out: 0.3, ground: { x: c.spot[0], y: c.spot[1], face: c.heading } });
    // (Told as his hand gets there.)
    c.show("cbLate", { top: Math.hypot(d.vx, d.vy) > 2, flip: to < 0, in: 0.06, out: 0.22, from: 5 / 26 });
    r.grab = null;
    return r.show("wrPopDrop", { flip: to > 0, in: 0.08, out: 0.3 });
  }
  /** A person's corner has pressed to hit the man as the ball comes, not to get a hand on it. */
  private hits(sim: PlaySim, who: string): boolean {
    return arcadeFootball() && !!sim.oo?.guard && sim.oo.foe === who && (sim as unknown as { ooBall: { play: number } | null }).ooBall?.play === 2 && ready("cbPop", "nfl") === "cbPop" && ready("cbPopOff", "nfl") === "cbPopOff";
  }
  /** His shoulder leaves so that it gets there with the ball (`left` = seconds until then). */
  private drives(sim: PlaySim, to: string, who: string, left: number, worked: boolean) {
    const [r, c] = [this.rigs.get(to), this.rigs.get(who)];
    if (!r || !c || /^cbPop/.test(c.doing) || left > POP / 30 + 0.02) return;
    const at = Math.atan2(r.spot[0] - c.spot[0], r.spot[1] - c.spot[1]);
    c.watch = at;
    // (He throws the shoulder on the side the man is on.)
    c.show(worked ? "cbPop" : "cbPopOff", { flip: turn(c.heading, at) > 0.1, in: 0.06, out: 0.28, from: Math.max(0, POP / 30 - left) / lengthOf((worked ? "cbPop" : "cbPopOff") as FootballMove) });
  }
  /** `oo:ball:hit:<worked>:…`: he and the ball are there together (pk_contact.py): what it does to the receiver. It comes just before the word that it was caught or not. */
  private arrives(sim: PlaySim, worked: boolean): boolean {
    const [e, d] = [sim.byId.get(sim.oo?.me ?? ""), sim.byId.get(sim.oo?.foe ?? "")];
    const [r, c] = [e && this.rigs.get(e.id), d && this.rigs.get(d.id)];
    const id = worked ? "wrPopDrop" : "wrPopHold";
    if (!e || !d || !r || !c || ready(id, "nfl") !== id || Math.hypot(r.spot[0] - c.spot[0], r.spot[1] - c.spot[1]) > 2.6) return false;
    this.drives(sim, e.id, d.id, 0, worked);
    const was = r.doing;
    if (worked) r.grab = null;
    // (Hit in the air, he comes down with it.)
    return r.show(id, { flip: worked ? turn(r.heading, Math.atan2(d.x - e.x, d.y - e.y)) > 0 : r.ballArm === 0, in: /^ct(Climb|Jump|Spear|High)/.test(was) ? 0.16 : 0.07, out: 0.3 });
  }
  /** The man across from a receiver gets his hands on him as he comes off the line. */
  private press(sim: PlaySim, e: Ent, now = false) {
    let near = 3;
    let d: Ent | undefined;
    for (const x of sim.ents) {
      const far = Math.hypot(x.x - e.x, x.y - e.y);
      if (x.side === "d" && !/^DL/.test(x.role) && far < near) [d, near] = [x, far];
    }
    const r = d && this.rigs.get(d.id);
    if (!d || !r || (r.doing && !now)) return;
    const id = press2(r.about(d), this.when(sim, r), r.last["press"]);
    if (!id) return;
    r.last["press"] = id;
    r.show(id, { flip: turn(r.heading, Math.atan2(e.x - d.x, e.y - d.y)) > 0, in: 0.13, out: 0.25 });
  }
  /** The quarterback before he throws (arcade): how he stands and drops, a pump if he lined one up and kept it, a man looked off. */
  private lotEyes: PasserShow | null = null;
  private step9 = 1 / 60;
  private pocket(sim: PlaySim, r: Rig, aims: boolean) {
    const q = sim.qb;
    if (!arcadeFootball() || sim.phase !== "live" || sim.ball.held !== q.id || sim.ball.air) {
      r.pocket = r.eyed = null;
      if (this.lotEyes) r.toBall = this.lotEyes = null;
      return;
    }
    const at = pocketOf(this.heatOn(sim).near, r.pocket?.at);
    if (r.pocket?.at !== at) {
      const down = Math.round(sim.o.los * 7) + this.toGo * 131;
      r.pocket = { at, hold: holdOf(r.about(q), down, at), ways: dropOf(r.about(q), down, at) };
    }
    if (aims && !r.aiming) r.aimedAt = this.now;
    const top = Math.hypot(q.vx, q.vy) > 1;
    // (Only when he is doing nothing else: it must never be in the way of a throw or a dodge.)
    const pump = !aims && r.aiming && (!r.doing || r.doing.startsWith("qbLook")) ? pumpOf(this.now - r.aimedAt) : null;
    if (pump) r.show(pump, { top, in: 0.06, out: 0.2 });
    const step = !aims && !r.doing && q.y < -2.5 && this.now - r.stepped > 1.6 ? stepOf(at, q.vy) : null;
    if (step) {
      r.stepped = this.now;
      r.show(step, { top: true, in: 0.1, out: 0.22 });
    }
    // (Five on five at the Lot: he looks as TWO ON TWO's quarterback does, passer.ts. A look of the big game's on top would turn him twice.)
    if ((parkField() || this.career) && !sim.free) {
      const best = Math.max(0, ...sim.targets.map((x) => sim.rings[x.id] ?? 0));
      return (this.lotEyes ??= new PasserShow()).step(r, lotPasser({ id: q.id, eyes: sim.eyes, t: sim.t, best, near: this.heatOn(sim).near, speed: Math.hypot(q.vx, q.vy) }), sim.t, this.step9, q, (id) => sim.byId.get(id), r.about(q), Math.round(sim.o.los * 7) + this.toGo * 131);
    }
    const man = sim.eyes ? sim.byId.get(sim.eyes) : undefined;
    if (!man) return;
    const way = Math.atan2(man.x - q.x, man.y - q.y);
    // (A finger looks about while it aims, so this has to show then too; pulled across three men in a row it is one look, not three.)
    const id = r.eyed && r.eyed.id !== man.id && !r.doing && this.now - r.looked > 1 ? lookOf(r.eyed.way, way) : null;
    if (id) {
      r.looked = this.now;
      r.show(id, { top, in: 0.1, out: 0.2, speed: 1.35 });
    }
    r.eyed = { id: man.id, way };
  }
  /** The rusher nearest the quarterback, and whether he is more to one side of him than in front. */
  private heatOn(sim: PlaySim): { near: number; beside: boolean } {
    let [near, beside] = [9, false];
    for (const f of sim.ents) {
      const d = Math.hypot(f.x - sim.qb.x, f.y - sim.qb.y);
      if (f.side === sim.qb.side || f.pose === "down" || f.stun > 0 || d >= near) continue;
      near = d;
      beside = f.x > sim.qb.x && f.x - sim.qb.x > Math.abs(f.y - sim.qb.y);
    }
    return { near, beside };
  }

  /** In coverage he keeps his chest on the passer (or the ball) and gives ground. In a hurry he opens up and runs half turned, still looking. He shows his
   *  back only when a man really gets past him or the ball goes over him, once, and stays with it. (The game has him look wherever he drifts.) */
  private backs(sim: PlaySim, e: Ent, r: Rig) {
    const now = this.now;
    if (!arcadeFootball() || !/^(cover|run)$/.test(e.pose) || r.taking) return void (r.back2 = null);
    const air = sim.ball.air;
    const [qx, qy] = [sim.qb.x, sim.qb.y];
    const [tx, ty] = air ? [air.x1, air.y1] : [qx, qy];
    const b = (r.back2 ??= { ran: -9, slow: now, past: now, bail: false, since: now, way: 0, side: 0 });
    if (r.watch !== null || (Math.hypot(tx - e.x, ty - e.y) < 1.5 && b.ran < 0)) return;
    const speed = Math.hypot(e.vx, e.vy);
    const look = Math.atan2(tx - e.x, ty - e.y);
    const go = Math.atan2(e.vx, e.vy);
    const deep = Math.max(1, Math.hypot(e.x - qx, e.y - qy));
    // Is somebody getting past him, or the ball going over him, with him running after it?
    let past = false;
    if (speed > 7 && ((e.x - qx) * e.vx + (e.y - qy) * e.vy) / deep > 3) {
      if (air) past = Math.hypot(tx - qx, ty - qy) > deep + 3 && Math.hypot(tx - e.x, ty - e.y) < 20;
      else past = sim.ents.some((f) => {
        if (f.side === "d" || !/^(WR|TE|RB|SLOT)/.test(f.role) || Math.hypot(f.x - e.x, f.y - e.y) > 5) return false;
        const far = Math.max(1, Math.hypot(f.x - qx, f.y - qy));
        return far > deep && ((f.x - qx) * f.vx + (f.y - qy) * f.vy) / far > 5;
      });
    }
    if (!past) b.past = now;
    if (b.ran < 0 && now - b.past > 0.12) Object.assign(b, { ran: now, slow: now, since: now, bail: false, way: go });
    if (b.ran >= 0) {
      if (speed > 3) b.slow = now;
      if (now - b.slow > 0.3 && now - b.ran > 2) b.ran = -9;
      // (He pulls up: half round to the passer first. With a man who breaks back he goes when he really runs back.)
      else if (now - b.slow > 0.25) return void (r.watch = look + (turn(look, b.way) < 0 ? -1.45 : 1.45));
      else {
        if (speed > 6 || (speed > 3 && Math.abs(turn(look, go)) >= 1.1)) b.way = go;
        return void (r.watch = b.way);
      }
    }
    // The ball is up in front of him, and he drives on it.
    if (air && speed > 5 && Math.abs(turn(look, go)) < 1) return void (r.watch = go);
    if (b.bail ? speed >= 3 : speed <= 5) b.since = now;
    else if (now - b.since > (b.bail ? 0.3 : 0.15)) [b.bail, b.since, b.side] = [!b.bail, now, 0];
    if (!b.bail || speed < 1) return void (r.watch = look);
    const off = turn(look, go);
    // (Straight back is either side: he stays on the one he has.)
    if (!b.side || Math.abs(off) < 2.2) b.side = off < 0 ? -1 : 1;
    r.watch = look + b.side * (b.side * off > 0 ? Math.min(1.25, Math.abs(off)) : 1.25);
  }

  /** Out of a backpedal into a run, or off his man as the ball goes up near him: chest and arms say so, his legs are the game's. */
  private turnRun(sim: PlaySim, e: Ent, r: Rig) {
    const f = e.vx * Math.sin(r.heading) + e.vy * Math.cos(r.heading);
    if (f < -1) r.backed = this.now;
    if (r.doing || e.pose === "down" || !/^(CB|S|NB|LB)/.test(e.role)) return;
    const air = sim.ball.air;
    let id: string | null = null;
    if (air && r.broke !== air && air.t < 0.25 && air.dur - air.t > 0.75) {
      r.broke = air;
      if (Math.hypot(e.x - air.x1, e.y - air.y1) < 9) id = turn2(r.about(e), this.when(sim, r), r.last["turn"], true);
    // (Arcade: with the turn itself, never while he still faces the passer.)
    } else if (!air && (arcadeFootball() ? !!r.back2 && r.back2.ran >= 0 && this.now - r.back2.ran < 0.3 : f > 2 && this.now - r.backed < 0.5)) {
      r.backed = -9;
      id = turn2(r.about(e), this.when(sim, r), r.last["turn"], false);
    }
    if (!id || (arcadeFootball() && this.now - r.whipped < 2)) return;
    r.whipped = this.now;
    r.last["turn"] = id;
    r.show(id, { top: COVER_TOP.has(id), flip: e.vx * Math.cos(r.heading) - e.vy * Math.sin(r.heading) < 0, in: 0.26, out: 0.28 });
  }

  /** Two men glad about the same thing: after his own celebration one goes to the other, and they do one together. They walk
   *  there as men walk anywhere after the whistle, and start when both are standing where they belong. */
  private pair: { a: string; b: string; id: string } | null = null;
  private paired = false;
  /** The whole lot of them with the man who scored (group-td.ts): where each stands and what he does. `from`: when they began. */
  private group: { of: PlaySim; id: string; spots: GroupSpot[]; from: number; /** Who has begun, and when. */ done: Map<string, number>; /** Everybody else: where each goes to be out of the picture. */ off: Map<string, { x: number; y: number }> } | null = null;
  /** What they have done together in this game already. */
  private readonly shared = new Set<string>();
  /** Up the field (+1) or down it: where they are looked at from. From the back of the end zone they scored in, whichever side is yours: from the field one saw the backs of all who came running. */
  private lens = (sim: PlaySim): 1 | -1 => (sim.result?.defTd ? -1 : 1);
  /** Everybody who isn't in it: off out of the picture, or to the side of it. Whatever he is doing: one who had something of his own to finish stood right before them. */
  private outOfShot(sim: PlaySim) {
    const g = this.group;
    if (g?.of !== sim || !g.id || !g.spots[0] || this.over > 11) return;
    const xs = g.spots.map((q) => q.x), [a, b] = [Math.min(...xs), Math.max(...xs)], mid = { x: (a + b) / 2, y: g.spots[0].y }, way = this.lens(sim), td = sim.result?.defTd ? "d" : "o";
    const across = Math.tan((this.camera.fov * Math.PI) / 360) * this.camera.aspect, shot = shotOf(g.spots, this.rigs.get(g.spots[0].id)?.tall ?? 2, this.camera.fov, this.camera.aspect);
    for (const e of sim.ents) {
      const r = this.rigs.get(e.id);
      if (!r?.real || r.lying || (e.pose === "down" && !r.risen) || g.spots.some((q) => q.id === e.id)) continue;
      const ours = e.side === td, at = { x: r.spot[0], y: r.spot[1] };
      let to = g.off.get(e.id);
      if (!to) g.off.set(e.id, (to = ours ? whole(beside(mid, at, way, (b - a) / 2, g.off.size, FIELD_W), { x: shot.fx, y: shot.fy }, way, (b - a) / 2, shot.back, across, g.off.size, FIELD_W) : leaves(mid, at, way, FIELD_W)));
      // (Something he does standing, right before them: he breaks it off.)
      if (r.doing && !r.amble && /^(cl|gs|fr)/.test(r.doing) && Math.abs(at.x - mid.x) < (b - a) / 2 + 2 && (at.y - mid.y) * way > -1.5) r.quit();
      if (r.back?.x !== to.x || r.back.y !== to.y) r.back = ours ? { ...to, lx: mid.x, ly: mid.y, pace: 5.5 } : { ...to, lx: to.x * 2 - mid.x, ly: to.y * 2 - mid.y, pace: 6.5 };
    }
  }
  /** True: he is in it, and has nothing else to do. Settled right after the whistle, in place of a dance of his own: the picture is gone again in three to five seconds. */
  private grouped(sim: PlaySim, e: Ent, r: Rig): boolean {
    const td = sim.result?.td ? (sim.result.defTd ? "d" : "o") : null;
    if (!td || this.ended || this.wild || parkField()) return false;
    // (The other side is on its way out of the picture: `outOfShot`.)
    if (e.side !== td) return this.group?.of === sim && !!this.group.id;
    if (this.group?.of !== sim) {
      if (this.paired || this.over < 0.15 || this.over > 2) return false;
      // (One who has picked a celebration of his own in his career does that one.)
      const star = sim.ents.find((x) => x.side === td && this.rigs.get(x.id)?.mood === "td"), o = star && this.rigs.get(star.id);
      if (!star || !o || this.anims[star.id]?.["td"]) return false;
      // (He dived in: the others begin round him, and he is in it as soon as he is up.)
      const flat = o.lying || (star.pose === "down" && !o.risen);
      if (flat && this.over < 0.7) return false;
      const fan = (x: Ent, k: Rig) => ({ id: x.id, x: k.spot[0], y: k.spot[1], wt: k.about(x).wt });
      const free = sim.ents.flatMap((x) => { const k = this.rigs.get(x.id); return x !== star && x.side === td && k?.real && (x.pose !== "down" || k.risen) && !k.lying ? [fan(x, k)] : []; });
      // (He runs out a step or two: it is where he comes to stand. And it is looked at from the back of the end zone, once the picture has swung round.)
      const on = Math.min(1, 2.5 / (Math.hypot(star.vx, star.vy) * 0.35 || 1)) * 0.35 * Math.exp(-this.over * 2), him = fan(star, o), way = this.lens(sim);
      [him.x, him.y] = [clamp(him.x + star.vx * on, 1, FIELD_W - 1), him.y + star.vy * on];
      // (Flat on the grass he is where his body is: that is yards from where he left his feet, and there he gets up.)
      const lies = flat ? o.hipsAt() : null;
      if (lies) [him.x, him.y] = [clamp(lies.x, 1, FIELD_W - 1), lies.y];
      const [seed, n, look] = [o.about(star).seed, this.when(sim, o), { x: him.x, y: him.y + way * 10 }], heavy = clamp((Math.max(him.wt, ...free.map((m) => m.wt)) - 240) / 90, 0, 1) * 0.14;
      // (Hands or chests that meet: only with one who is beside him already, or they don't find each other before the picture is gone.)
      const beside = !flat && free.some((m) => Math.hypot(m.x - him.x, m.y - him.y) < 3.2);
      const duo = Object.fromEntries(Object.entries(DUO).filter(([, [near]]) => beside || near >= 0.8).map(([k, [near, side]]) => [k, [(near + 0.04 + heavy) * (flat ? 1.35 : 1) * o.tall, side * 2 * o.tall] as const]));
      const g = (isBig(sim.result!.yards, td === "d", seed, n) ? groupFor(him, free, look, FIELD_W, seed, n, this.shared) : null) ?? pairFor(him, free, look, FIELD_W, seed, n, duo, this.shared);
      this.paired = !!g;
      this.group = { of: sim, id: g?.id ?? "", spots: g?.spots ?? [], from: -1, done: new Map(), off: new Map() };
      if (g) this.shared.add(g.id);
    }
    const g = this.group;
    // (Two who don't find each other in time dance a stride apart instead: that can begin alone.)
    if (g.from < 0 && g.spots.length === 2 && this.over > 1.3 && (DUO[g.id]?.[0] ?? 1) < 0.8) {
      const [p, q] = g.spots as [GroupSpot, GroupSpot], [k, l] = [this.rigs.get(p.id)!, this.rigs.get(q.id)!], fan = (c: Rig, id: string) => ({ id, x: c.spot[0], y: c.spot[1], wt: 230 });
      const apart = Object.fromEntries(Object.entries(DUO).filter(([, [near]]) => near >= 0.8).map(([id, [near, side]]) => [id, [(near + 0.1) * k.tall, side * 2 * k.tall] as const]));
      const next = pairFor(fan(k, p.id), [fan(l, q.id)], { x: k.spot[0], y: k.spot[1] + this.lens(sim) * 10 }, FIELD_W, k.about(sim.byId.get(p.id)!).seed, this.when(sim, k), apart, this.shared);
      if (next) (g.id = next.id), (g.spots = next.spots), this.shared.add(next.id);
    }
    // (Only those whose hands or chests must meet can miss each other. The others begin when one of them stands there, however late: he may have to get up first.)
    if (g.from < 0 && g.spots.length === 2 && this.over > 2.2 && (DUO[g.id]?.[0] ?? 1) < 0.8) (g.spots = []), (g.id = "");
    const me = g.spots.find((q) => q.id === e.id);
    if (!me || !g.id || this.over > 11) return false;
    if (r.mood) r.mood = null;
    if (g.done.has(e.id)) {
      if (g.from < 0 || this.over - g.from > 6) return false;
      // (Through with it and still in the picture: once more. Hands or chests that met, and the photo, are done once; then they stand there.)
      if (!r.doing && g.id !== "photo" && !(g.spots.length === 2 && (DUO[g.id]?.[0] ?? 1) < 0.8) && this.over - g.done.get(e.id)! > 0.8) (g.done.set(e.id, this.over), r.show(me.move, { in: 0.25, out: 0.35, ground: { x: r.spot[0], y: r.spot[1], face: me.face } }));
      return true;
    }
    if (r.doing && !r.amble && /^(cl|gs|fr)/.test(r.doing)) r.quit();
    r.back = { x: me.x, y: me.y, lx: me.x + Math.sin(me.face) * 9, ly: me.y + Math.cos(me.face) * 9, pace: 8.5 };
    // (Hands or chests meet: then both have to be there. All the others can begin alone.)
    const two = g.spots.length === 2 && (DUO[g.id]?.[0] ?? 1) < 0.8, near = two ? 0.42 : 0.7;
    const there = (q: GroupSpot) => { const k = this.rigs.get(q.id); return !!k && (!k.doing || k.amble) && Math.hypot(k.spot[0] - q.x, k.spot[1] - q.y) < near && Math.abs(turn(k.heading, q.face)) < (two ? 0.3 : 0.6); };
    // (He begins as soon as he stands and one of them is there, a second after the whistle by himself: whoever is late joins in when he comes. A ranked game shows it for 2.6 seconds, a career for three.)
    const down = !two && ((k, x) => !!k && !!x && (k.lying || x.pose === "down") && !there(g.spots[0]!))(this.rigs.get(g.spots[0]!.id), sim.byId.get(g.spots[0]!.id));
    if (g.from < 0 && (g.spots.every(there) || (down && this.over > 0.9 && g.spots.some(there)) || (!two && there(g.spots[0]!) && (this.over > 1 || g.spots.filter(there).length > 1)))) g.from = this.over;
    if (g.from < 0 || this.over < g.from + me.late || (!two && !there(me))) return true;
    g.done.set(e.id, this.over);
    // (Where he stands is where he stays: still on his way for the last foot of it, his feet broke it off again.)
    [r.back, r.going] = [{ x: r.spot[0], y: r.spot[1], lx: r.spot[0] + Math.sin(me.face) * 9, ly: r.spot[1] + Math.cos(me.face) * 9, pace: 4 }, false];
    const longer = g.id === "photo" ? { secs: lengthOf(me.move as FootballMove) - PHOTO.still + PHOTO.still / PHOTO.rate + PHOTO.hold } : {};
    r.show(me.move, { in: 0.2, out: 0.35, ...longer, ground: two ? { x: me.x, y: me.y, face: me.face } : { x: r.spot[0], y: r.spot[1], face: me.face } });
    return true;
  }
  /** Career: the last whistle is being seen (last-whistle.ts), and who does something together in it. */
  private ended: LastWhistle | null = null;
  private twos: Two[] = [];
  private endedAt = 0;
  /** The Lot's end: where the winners come together, how far the camera had swung round as it was over, and how far the picture has moved over for the card. */
  private round: { x: number; y: number }[] = [];
  private swung = 0;
  private beside = 0;
  private twoWith(id: string): string | undefined {
    const t = this.twos.find((p) => p.a === id || p.b === id);
    return t && (t.a === id ? t.b : t.a);
  }
  /** From here on everybody goes where the end of the game takes him. */
  private lastWhistle(sim: PlaySim, end: LastWhistle, /** Another field than the picture before: nobody is drawn on it yet. */ cut: boolean) {
    [this.ended, this.endedAt] = [end, this.over];
    const men = sim.ents.flatMap((x) => { const o = this.rigs.get(x.id); return o ? [{ id: x.id, side: x.side, role: x.role, seed: o.about(x).seed, x: cut ? x.x : o.spot[0], y: cut ? x.y : o.spot[1], down: (x.pose === "down" && !o.risen) || (!cut && o.lying) }] : []; });
    this.swung = end.clear ? this.cam.orbit : 0;
    const { ways, twos } = lastPlans(men, end, this.cam.side >= 0 ? 1 : -1, this.swung);
    this.round = end.clear ? men.flatMap((m) => (m.id === end.hero ? [{ x: m.x, y: m.y }] : m.side === end.won && ways.get(m.id) ? [ways.get(m.id)![0]!] : [])) : [];
    this.ways = { of: sim.result!, plan: ways, made: null, n: Math.round(sim.o.los * 7) };
    this.twos = twos;
    [this.pair, this.paired] = [null, true];
    for (const r of this.rigs.values()) {
      [r.mood, r.moment, r.wild, r.apart, r.halt, r.back] = [null, null, null, false, false, null];
      [r.lap, r.lapAt, r.said] = [0, this.over, false];
      // (What he was saying with his arms on his way back is over.)
      if (r.amble) r.quit();
    }
    // (The Lot: whoever lost doesn't finish clapping or pointing in the middle of them first.)
    if (end.clear) for (const m of men) { const r = this.rigs.get(m.id); if (r && m.side !== end.won && r.doing && !r.lying && !m.down) r.quit(0.12); }
    for (const t of twos) {
      const [a, b] = [this.rigs.get(t.a)!, this.rigs.get(t.b)!], [near, side] = DUO[t.id]!, T = (a.tall + b.tall) / 2;
      const wide = (id: string, r: Rig) => clamp((r.about(sim.byId.get(id)!).wt - 240) / 90, 0, 1) * 0.07;
      const g = ((near + 0.04 + wide(t.a, a) + wide(t.b, b)) * T) / 2, l = side * T;
      a.back = { x: t.x - g, y: t.y + l, lx: t.x + 9, ly: t.y + l, pace: 5.5 };
      b.back = { x: t.x + g, y: t.y - l, lx: t.x - 9, ly: t.y - l, pace: 5.5 };
    }
  }
  /** The last whistle's camera: in on the man it is about, from where it is. Null: as the down has it. */
  lastShot(sim: PlaySim, end: LastWhistle): Pick<CamWant, "orbit" | "fx" | "fy" | "back" | "height" | "ahead" | "pan" | "lift" | "speed" | "lookUp"> | null {
    const won = sim.byId.get(end.me)?.side === end.won, e = sim.byId.get(won ? end.hero : end.me);
    if (!e) return null;
    // (The Lot: few men, so the picture is of all who come together, where they will stand; near, and beside the card once that is there.)
    if (end.clear) {
      if (this.ended !== end || !this.round.length) return null;
      const card = document.querySelector<HTMLElement>(".after-side > div"), left = card ? Math.max(0.45, 1 - card.offsetWidth / this.w - 0.03) : 1, tall = this.rigs.get(end.hero)?.tall ?? 2.05;
      return { ...shotRound(this.round, tall, this.camera.fov, this.camera.aspect, this.cam.side < 0 ? -1 : 1, this.swung, left), orbit: this.swung, ahead: 0, pan: 1, lift: 0, speed: 3.4 };
    }
    const r = this.sim === sim ? this.rigs.get(e.id) : undefined, [x, y] = r?.spot ?? [e.x, e.y];
    // (Closer and closer, and slower and slower.)
    const k = this.ended === end ? Math.exp(-(this.over - this.endedAt) * 1.6) : 1;
    return { fx: x, fy: y, back: (won ? 8.6 : 7.8) + 4.5 * k, height: (won ? 3.2 : 2.8) + 1.2 * k, ahead: 0, pan: 1, lift: 0, speed: 3, lookUp: 1 };
  }
  private together(sim: PlaySim, e: Ent, r: Rig): boolean {
    if (this.ended) {
      const t = this.twos.find((p) => p.a === e.id || p.b === e.id);
      if (!t) return false;
      const both = [this.rigs.get(t.a)!, this.rigs.get(t.b)!];
      if (!both.every((k) => !k.going && !k.doing && !!k.back && Math.hypot(k.spot[0] - k.back.x, k.spot[1] - k.back.y) < 0.6 && Math.abs(turn(k.heading, Math.atan2(k.back.lx - k.back.x, k.back.ly - k.back.y))) < 0.35)) return false;
      for (const k of both) k.show(t.id, { in: 0.2, out: 0.35, ground: { x: k.back!.x, y: k.back!.y, face: Math.atan2(k.back!.lx - k.back!.x, k.back!.ly - k.back!.y) } });
      return true;
    }
    if (!this.paired && this.over > 2.2 && this.over < 6 && (sim.result?.td || r.last["cheer"]) && r.last[sim.result?.td ? "td" : "cheer"] && (e.pose !== "down" || r.risen)) {
      const id = duo2(r.about(e), this.when(sim, r), r.last["duo"], !!sim.result?.td);
      let near = 6;
      let mate: Ent | undefined;
      for (const x of sim.ents) {
        const o = this.rigs.get(x.id);
        if (x === e || x.side !== e.side || !o?.real || o.doing || (x.pose === "down" && !o.risen)) continue;
        const d = Math.hypot(o.spot[0] - r.spot[0], o.spot[1] - r.spot[1]);
        if (d < near) [near, mate] = [d, x];
      }
      if (id && mate) {
        this.paired = true;
        const o = this.rigs.get(mate.id)!;
        const [near0, side] = DUO[id]!; const wide = (x: Ent) => clamp((r.about(x).wt - 240) / 90, 0, 1) * 0.07; const gap = near0 + 0.04 + wide(e) + wide(mate); // (room for big men)
        const T = (r.tall + o.tall) / 2;
        const [[ax, ay], [bx, by]] = [r.spot, o.spot];
        const a = Math.atan2(bx - ax, by - ay);
        // (Each on his own side of the middle, facing the other; `side` is to his own left.)
        const [mx, my, s, c] = [(ax + bx) / 2, (ay + by) / 2, Math.sin(a), Math.cos(a)];
        const [g, l] = [(gap * T) / 2, side * T];
        r.back = { x: mx - s * g - c * l, y: my - c * g + s * l, lx: mx - c * l + s * 9, ly: my + s * l + c * 9 };
        o.back = { x: mx + s * g + c * l, y: my + c * g - s * l, lx: mx + c * l - s * 9, ly: my - s * l - c * 9 };
        [r.mood, o.mood] = [null, null];
        this.pair = { a: e.id, b: mate.id, id };
      }
    }
    const p = this.pair;
    if (!p || (p.a !== e.id && p.b !== e.id)) return false;
    const [x, y] = [this.rigs.get(p.a)!, this.rigs.get(p.b)!];
    if (this.over > 9.5) this.pair = null;
    else if (!x.going && !y.going && !x.doing && !y.doing && [x, y].every((k) => !!k.back && Math.hypot(k.spot[0] - k.back.x, k.spot[1] - k.back.y) < 0.42 && Math.abs(turn(k.heading, Math.atan2(k.back.lx - k.back.x, k.back.ly - k.back.y))) < 0.2)) {
      this.pair = null;
      for (const k of [x, y]) {
        k.last["duo"] = p.id;
        k.show(p.id, { in: 0.24, out: 0.35, ground: { x: k.back!.x, y: k.back!.y, face: Math.atan2(k.back!.lx - k.back!.x, k.back!.ly - k.back!.y) } });
      }
      return true;
    }
    return false;
  }

  /** Receiver against corner: what the corner shows (duel-moves.ts). True: that is all there is to him for now. */
  private faces(sim: PlaySim, r: Rig): boolean {
    const oo = sim.oo;
    if (!oo || !arcadeFootball() || sim.result || !has("cbShade", "nfl")) return false;
    const pre = sim.phase === "pre" || sim.phase === "motion";
    if (r.doing === "cbTurn" && (sim.phase !== "live" || !oo.hips)) r.quit();
    if (pre ? r.going || !!this.waiting : sim.phase !== "live") return false;
    if (pre || !oo.line) {
      const s = stanceOf(oo.stance);
      if (!pre && !oo.stance.up) return false;
      // (He faces him; made to his own left, which is the right side of the picture.)
      r.watch = Math.PI;
      // (Nothing he points at or claps for may cover how he stands.)
      if (/^gs/.test(r.doing)) r.quit();
      r.held = { id: s.id, flip: s.way < 0 };
      if (!pre && !r.doing && !oo.guard && loads(oo.stance, oo.punch, sim.t)) r.show("cbLoad", { in: 0.06, out: 0.12, hold: true });
      return true;
    }
    if (r.doing === "cbLoad") r.quit();
    // His hips are the thing to read: his whole body is turned to the side they are open to, for as long as they are.
    // (Caught out, or there already, he is square to him: which way he fell for it has to be seen from behind the receiver.)
    const caught = /^cb(Bite|Trip|Sit)$/.test(r.doing);
    const [me, foe] = [sim.byId.get(oo.me), sim.byId.get(oo.foe)];
    if (!caught && me && foe && me.y - foe.y > 0.8 && foe.vy > 4 && Math.hypot(me.x - foe.x, me.y - foe.y) > CLOSE) {
      // Behind him: he runs flat out after him, one arm out. (Near him again it is his hips that count: chest to that side, his legs run on.)
      r.watch = Math.atan2(foe.vx, foe.vy);
      if (!r.doing && this.chased !== sim) (this.chased = sim), r.show("cbBeat", { top: true, in: 0.14, out: 0.3 });
      return false;
    }
    r.watch = oo.hips && !caught ? oo.hips * OPENED : Math.PI;
    if (oo.hips && (!r.doing || r.doing === "cbBeat")) r.show("cbTurn", { flip: oo.hips < 0, top: true, in: 0.12, out: 0.2, hold: true });
    return false;
  }
  private chased: PlaySim | null = null;
  /** A person's corner: what the receiver shows him before he goes. Off the line it is his head; on the way the head comes with its word (`dueled`), real or not, and
   *  only the real one has the hips after it. */
  private shown: { of: object } | null = null;
  private tells(sim: PlaySim, r: Rig) {
    const oo = sim.oo!;
    if (!arcadeFootball() || sim.phase !== "live" || sim.result || r.taking || !has("dlHead", "nfl")) return;
    if (!oo.line && sim.t >= oo.off.at - GUARD.lean && this.shown?.of !== oo.off) {
      this.shown = { of: oo.off };
      r.show("dlHead", { flip: oo.off.way > 0, top: true, in: 0.09, out: 0.2 });
    }
    const l = oo.lean;
    if (l?.real && sim.t >= l.sinks && this.shown?.of !== l) {
      this.shown = { of: l };
      r.show("dlSink", { flip: l.way > 0, in: 0.1, out: 0.2 });
    }
  }
  /** What the game has just said about the two of them. */
  private missed: { sim: PlaySim; id: string; frame: number } | null = null;
  /** The down in which he has pressed for the ball, in time or not. */
  private pressed: PlaySim | null = null;
  private dueled(sim: PlaySim, ev: string): boolean {
    const oo = sim.oo;
    if (!oo || !arcadeFootball() || !has("cbShade", "nfl")) return false;
    const miss = missOf(ev, this.pressed === sim);
    if (miss) this.missed = { sim, ...miss };
    const [me, foe] = [sim.byId.get(oo.me), sim.byId.get(oo.foe)];
    const near = !!me && !!foe && Math.hypot(me.x - foe.x, me.y - foe.y) < CLOSE;
    // (Held up: the hands that do it are the corner's own.)
    if (ev.startsWith("oo:ball:hit:")) return this.arrives(sim, ev.split(":")[3] === "1"), true;
    if (ev.startsWith("oo:ball:")) return this.reaches(sim, ev), true;
    if ((ev.startsWith("oo:line:jammed") || ev.startsWith("oo:d:held")) && me) {
      const two = this.grip(sim, oo.me, oo.foe);
      // (That comes with `jam:`.)
      if (two) return true;
      this.press(sim, me, true);
    }
    for (const m of duelMoves(ev, oo.stance, oo.guard)) {
      if (!near && !oo.guard && (m.id === "dlStuck" || m.id === "cbSit")) continue;
      const r = this.rigs.get(oo[m.who]);
      if (m.id === "dlStop" && me && Math.hypot(me.vx, me.vy) > STILL) m.id = "dlGo";
      // (His head is what a person has to see: it goes over whatever he was finishing. The corner's arms wait until he has his feet again: `faces`.)
      if (!r || r.taking || (m.id === "cbTurn" && !!r.doing && r.doing !== "cbTurn" && r.doing !== "cbLoad")) continue;
      // (Each is made to his own left: turned over when that is the other side of the picture.)
      r.show(m.id, { flip: m.who === "foe" ? m.way < 0 : m.way > 0, top: !!m.top, in: 0.09, out: 0.25, hold: m.id === "cbTurn" });
    }
    return true;
  }

  /** Corners in a receiver's route: he plants and goes. */
  private corners(sim: PlaySim, e: Ent, r: Rig) {
    if (r.route === e.wp) return;
    const first = r.route < 0;
    r.route = e.wp;
    const speed = Math.hypot(e.vx, e.vy);
    if (first || speed < 2.5 || r.taking) return;
    // The next leg of it; at its end, round to the quarterback if he settles there.
    const path = sim.routePath(e);
    const to = path[e.wp + 1] ?? (sim.routes[e.role as keyof typeof sim.routes]?.end === "sit" ? ([sim.qb.x, sim.qb.y] as [number, number]) : null);
    if (!to || Math.hypot(to[0] - e.x, to[1] - e.y) < 0.5) return;
    const a = turn(Math.atan2(e.vx, e.vy), Math.atan2(to[0] - e.x, to[1] - e.y));
    if (Math.abs(a) < 0.45) return;
    const sits = !path[e.wp + 2] && sim.routes[e.role as keyof typeof sim.routes]?.end === "sit";
    // (He pulls up nearly the way he was going: his own steps do that. Every cut would have him run on.)
    if (arcadeFootball() && sits && Math.abs(a) <= 1) return;
    const id = cut2(r.about(e), this.when(sim, r), r.last["break"], { turn: a, deep: e.y, sits, again: e.wp > 1 }) ?? breakMove(r.about(e), this.when(sim, r), r.last["break"], a);
    r.last["break"] = id;
    // (Made going to his left.)
    r.show(id, { flip: a > 0, out: 0.22, top: CUT_TOP.has(id), ...(likeOf(id, "nfl") === id ? {} : { in: 0.17 }) });
  }

  /** The moves made whole (football-moves.ts picks which). True if this event has been drawn. */
  private made(sim: PlaySim, ev: string): boolean {
    const car = sim.carrier();
    const run = car && this.rigs.get(car.id);
    const when = (r: Rig) => this.when(sim, r);
    const set = (id: string, slot: string) => (this.anims[id] ? (this.anims[id]![slot] ?? "") : undefined);
    if (ev.startsWith("oo:")) return this.dueled(sim, ev);
    if (ev.startsWith("air:")) return this.jostled(sim, ev);
    if (ev.startsWith("snag:") && sim.oo) this.pressed = sim;
    // Arcade play (play/arcade.ts): the presses the older game doesn't have, with the moves the pack already holds.
    // (Which one, and what it runs on from: runner.ts.)
    const more = (kind: BallKind, base: string, r: Rig, of?: string, goal = false) => {
      const id = runnerMove(kind, base, r.about(car!), when(r), r.last[kind], of, { before: r.before ? { kind: r.before.kind, ago: sim.t - r.before.at } : undefined, goal });
      r.before = { kind: /^stiff/.test(id) ? "stiff" : kind, at: sim.t };
      return (r.last[kind] = id);
    };
    if (ev === "hurdle" && run && car && this.lot(sim) && !this.overhead(sim)) return this.moves(sim, ev, car, run);
    if (ev === "stiff" && run && car && this.lot(sim) && !this.picked(car.id, "power")) return this.moves(sim, ev, car, run);
    if (ev === "hurdle") return !!run && run.show(this.overhead(sim) ? "hurdle4" : more(ev, "hurdle", run), { flip: run.ballArm === 0 });
    if (ev === "stiff") return !!run && run.show(more(ev, "stiff2", run), { flip: run.ballArm === 0 });
    if (ev === "wrap") {
      const r = sim.userDef ? this.rigs.get(sim.userDef) : undefined;
      return !!r && ready("tkReady", "nfl") === "tkReady" && r.show("tkReady", { in: 0.07, out: 0.18, speed: 1.6 });
    }
    // The hit itself is drawn with the end of the play, which comes right behind this.
    if (ev.startsWith("bighit:")) return !!(this.hard = sim);
    // A knockout is drawn there too, but for the one the runner deals out: that tackler goes flying now, and the play goes on.
    if (ev.startsWith("ko:")) {
      const k = readKo(ev);
      if (!k) return false;
      if (k.name !== "koTruck") {
        this.ko = { ...k, sim };
        return true;
      }
      const f = sim.byId.get(k.on);
      const r = this.rigs.get(k.on);
      const by = sim.byId.get(k.by);
      if (!f || !r || !by || !has("koTruck", "nfl")) return false;
      r.lost = true;
      this.laid.add(f.id);
      return r.show("koTruck", { hold: true, in: 0.08, out: 0.3, ground: { x: r.spot[0], y: r.spot[1], face: Math.atan2(by.x - f.x, by.y - f.y) } });
    }
    if (ev.startsWith("pancake:") && sim.o.take?.what === "angry") {
      // Angry Runner (takes/rb.ts): his block puts the man on his back.
      const f = sim.byId.get(ev.slice(8)), r = f && this.rigs.get(f.id), him = this.rigs.get(sim.o.take.by);
      if (!f || !r || !him || !has("koTruck", "nfl")) return false;
      r.lost = true;
      this.laid.add(f.id);
      return r.show("koTruck", { hold: true, in: 0.08, out: 0.3, ground: { x: r.spot[0], y: r.spot[1], face: Math.atan2(him.spot[0] - r.spot[0], him.spot[1] - r.spot[1]) } });
    }
    if (ev.startsWith("drag:")) {
      // Freight Train (takes/rb.ts): the man hangs on to him from behind and comes along, his arms round him and his legs on the grass, for as long as it lasts.
      const [, by, who] = ev.split(":"), r = who ? this.rigs.get(who) : undefined, him = by ? this.rigs.get(by) : undefined;
      if (!r || !him || !has("lyDragb", "nfl")) return false;
      this.sparks.burst(r.spot[0] - HALF, 0.15, -r.spot[1], 16, 4, 0x8fd47f, 0.5, 18);
      this.hype = Math.max(this.hype, 0.8);
      // (Bent forward, his legs working: the front half of the same two-man move, long before his knees go.)
      him.show("lyDrag", { in: 0.1, out: 0.12, speed: 0.4 });
      return r.show("lyDragb", { in: 0.08, out: 0.1, speed: 0.4 });
    }
    if (ev.startsWith("beat:") && !ev.startsWith("beat:dodge:")) {
      const [, by, , who, how] = ev.split(":");
      const f = who ? sim.byId.get(who) : undefined;
      const r = f && this.rigs.get(f.id);
      if (!f || !r) return false;
      // The runner's takeovers (takes/rb.ts): a juke puts him on the ground, whoever stood in front of a power move goes over backward.
      const his = sim.o.take?.by === ev.split(":")[2] ? sim.o.take!.what : undefined;
      if (his === "ankles" && by === "juke" && has("lsRoll", "nfl")) {
        r.lost = true;
        this.laid.add(f.id);
        this.sparks.burst(r.spot[0] - HALF, 0.15, -r.spot[1], 26, 5, 0x8fd47f, 0.6, 20);
        this.hype = 1;
        return r.show((r.last["beaten"] = beatenBy(this.beaten++, r.last["beaten"], "juke")), { flip: !!run && turn(r.heading, Math.atan2(run.spot[0] - r.spot[0], run.spot[1] - r.spot[1])) > 0, in: 0.1, out: 0.25, speed: 1.1 });
      }
      if (his === "dozer" && by === "power" && run && has("koTruck", "nfl")) {
        r.lost = true;
        this.laid.add(f.id);
        this.sparks.burst(r.spot[0] - HALF, 0.4, -r.spot[1], 9, 4, 0xd8c39a, 0.45, 18);
        this.hype = 1;
        return r.show("koTruck", { hold: true, in: 0.08, out: 0.3, ground: { x: r.spot[0], y: r.spot[1], face: Math.atan2(run.spot[0] - r.spot[0], run.spot[1] - r.spot[1]) } });
      }
      if (how !== "2") {
        // Got through, but only just: he is left reaching, on his feet.
        const id = lost2(r.about(f), when(r), r.last["lost"]) ?? "dbLost";
        r.last["lost"] = id;
        r.lost = true;
        return r.show(id, { flip: f.vx * Math.cos(f.dir) > 0, in: 0.1, out: 0.25 });
      }
      // (At the Lot, his side on fire: right over the man's head. Said clean, so it is his by now; the leap goes on from where the hurdle is.)
      const over = by === "hurdle" && this.overhead(sim) && !!run && run.doing === "hurdle4";
      if (over) run!.show("pkOver", { flip: run!.ballArm === 0, in: 0.05, from: 8 / 32 });
      // (Five on five at the Lot, and he came running: down and up again, on his own way. run-after.ts)
      const ran = this.lot(sim) && how === "2" ? lotBeaten(by!, Math.hypot(f.vx, f.vy), this.beaten, r.last["beaten"]) : null;
      if (ran) {
        this.beaten++;
        r.last["miss"] = r.last["beaten"] = ran;
        r.lost = true;
        this.laid.add(f.id);
        return r.show(ran, { flip: !!run && turn(r.heading, Math.atan2(run.spot[0] - r.spot[0], run.spot[1] - r.spot[1])) > 0, in: 0.14, out: 0.25, speed: 1.1 });
      }
      const id = over ? "pkUnder" : ready(beatMove(by!, r.about(f), when(r), r.last["miss"]), "nfl");
      r.last["miss"] = id;
      r.lost = true;
      this.laid.add(f.id);
      const a = run ? turn(run.heading, Math.atan2(r.spot[0] - run.spot[0], r.spot[1] - run.spot[1])) : 0;
      const face = by !== "hurdle" && run ? (this.aside7(id) ? lungeBeside({ x: r.spot[0], y: r.spot[1] }, { x: run.spot[0], y: run.spot[1] }, run.heading) : Math.atan2(run.spot[0] - r.spot[0], run.spot[1] - r.spot[1])) : r.heading;
      return r.show(id, { flip: a > 0, hold: id.startsWith("tkWh"), speed: 1.1, in: 0.1, out: 0.3, ...(over ? { from: 8 / 46 } : {}), ground: { x: r.spot[0], y: r.spot[1], face } });
    }
    if (ev === "juke" || ev === "spin" || ev === "truck" || ev === "dive") {
      if (!car || !run) return false;
      // Laid out already: a button pressed on the way down changes nothing.
      if (/^(dive|slide)/.test(run.doing)) return true;
      let [near, side] = [3, false];
      for (const f of sim.ents) {
        const d = Math.hypot(f.x - car.x, f.y - car.y);
        if (f.side === car.side || f.pose === "down" || d >= near) continue;
        near = d;
        // On the side of his empty hand, not in front of him.
        const a = turn(run.heading, Math.atan2(f.x - car.x, f.y - car.y));
        side = Math.abs(a) > 0.7 && a > 0 === (run.ballArm === 0);
      }
      if ((ev === "juke" || ev === "spin") && this.lot(sim) && !this.picked(car.id, ev)) return this.moves(sim, ev, car, run);
      const own = set(car.id, ev === "truck" ? "power" : ev);
      const goal = 100 - sim.o.los - car.y < 4;
      const id = more(ev, ballMove(ev, run.about(car), when(run), run.last[ev], own, { side, goal }), run, own, goal);
      const flip = run.ballArm === 0;
      if (ev === "truck") return run.show(id, { flip });
      if (ev === "dive") return run.show(id, { flip, hold: true, ground: { x: run.spot[0], y: run.spot[1], face: run.heading } });
      // Which way: the way he was sent, seen from his own eyes.
      const to = ev === "juke" ? (sim.mirrorAct ? 0 : ((sim as unknown as { jukeDir?: number }).jukeDir ?? 0)) || Math.sign(car.vx) || 1 : Math.sign(car.vx) || 1;
      const left = to * Math.cos(run.heading) < 0;
      return run.show(id + (left !== flip ? "L" : "R"), { flip });
    }
    if (ev === "snap") {
      // Back to him from the center: a short flight if he is in the gun.
      const q = this.rigs.get(sim.qb.id);
      const gun = sim.qb.y < -2.5;
      this.hop = { from: this.ball.position.clone(), t: 0, dur: gun ? 0.27 : 0.08, up: gun ? 0.25 : 0 };
      // (Caught in the middle of making something of his takeover, he lets go of that and brings his hands to it: a second move on top would whip them.)
      if (gun && !/^to[A-Z]/.test(q?.doing ?? "")) q?.show(snapOf(q.about(sim.qb), when(q)), { in: 0.08, out: 0.2 });
    }
    if (ev === "fake") {
      const q = this.rigs.get(sim.qb.id);
      const back = sim.ents.find((e) => e.role === "RB");
      const r = back && this.rigs.get(back.id);
      q?.show(fakeOf(q.about(sim.qb), when(q)), { in: 0.14, out: 0.3, flip: !!back && back.x < sim.qb.x });
      if (back && r && Math.hypot(back.x - sim.qb.x, back.y - sim.qb.y) < 6) this.give(sim, back, r);
      return true;
    }
    if (ev === "dodge") {
      // (It has to read in a tenth of a second: straight in, no blend to speak of.)
      const q = this.rigs.get(sim.qb.id);
      if (!q || q.doing.startsWith("th")) return false;
      const by = sim.rusher && sim.byId.get(sim.rusher.id);
      const to = dodgeWay(sim.mirrorArc ? null : sim.dodgeDir, sim.qb.vx, by ? by.x - sim.qb.x : null, sim.qb.x - HALF);
      const { id, flip } = dodgeOf(q.about(sim.qb), when(q), q.last["dodge"], to * Math.cos(q.heading) < 0);
      q.last["dodge"] = id;
      q.slid = to;
      // (On the move already: his legs keep running under it.)
      return q.show(id, { flip, in: 0.04, out: 0.2, top: Math.hypot(sim.qb.vx, sim.qb.vy) > 3 });
    }
    if (ev.startsWith("beat:dodge:")) {
      const [, , , by, how] = ev.split(":");
      const f = by ? sim.byId.get(by) : undefined;
      const r = f && this.rigs.get(f.id);
      return !!r && r.show(whiffOf(r.about(f), when(r), how === "2"), { flip: turn(r.heading, Math.atan2(sim.qb.x - f.x, sim.qb.y - f.y)) < 0, in: 0.08, out: 0.25 });
    }
    if (ev === "handoff") {
      const toss = !!sim.o.play.run?.toss;
      // (Arcade: given away before anybody could be next to anybody, as good as snapped to him: then it is a flip, and takes as long as one.)
      const his = arcadeFootball() && !toss && sim.ball.held ? this.rigs.get(sim.ball.held) : undefined;
      const gap = his ? Math.max(0, his.hand.distanceTo(this.ball.position) - 0.5) : 0;
      this.hop = { from: this.ball.position.clone(), t: 0, dur: toss ? 0.36 : clamp(0.12 + gap * 0.1, 0.12, 0.42), up: toss ? 0.5 : Math.min(0.4, gap * 0.12) };
      return true;
    }
    if (ev.startsWith("throw:") || ev === "away") {
      const r = this.rigs.get(sim.qb.id);
      if (!r) return false;
      const m = r.about(sim.qb);
      let heat = 9;
      for (const f of sim.ents) if (f.side !== sim.qb.side && f.pose !== "down") heat = Math.min(heat, Math.hypot(f.x - sim.qb.x, f.y - sim.qb.y));
      const air = sim.ball.air;
      const far = air ? Math.hypot(air.x1 - air.x0, air.y1 - air.y0) : 0;
      const owned = this.anims[sim.qb.id] ? (this.anims[sim.qb.id]!["throw"] ?? "") : undefined;
      // (His own right is the field's right only when he faces up it.)
      const side = Math.cos(r.heading) < 0 ? -1 : 1;
      const pass = { kind: ev === "away" ? "away" : ev.slice(6), far, across: sim.qb.vx * side, back: -sim.qb.vy, heat, beside: this.heatOn(sim).beside, way: air ? Math.atan2((air.x1 - air.x0) * side, Math.abs(air.y1 - air.y0)) : 0 };
      const mine = (parkField() ? parkPass(owned, pass) : null) ?? passOf(m, when(r), r.last["throw"], owned, pass);
      const id = mine ?? (ev === "away" ? "thAway" : throwMove(m, when(r), r.last["throw"], this.anims[sim.qb.id] ? (this.anims[sim.qb.id]!["throw"] ?? "") : undefined, { kind: ev.slice(6), far, across: sim.qb.vx, back: -sim.qb.vy, heat }));
      r.last["throw"] = id;
      if (ev === "away") this.away = 0;
      // (Arcade: the wind-up and the whip both have to be seen, and the ball goes when his arm comes through.)
      const speed = arcadeFootball() ? RELEASE / 30 / letGo(air?.dur ?? 1) : 1;
      return r.show(id, { in: 0.05, out: 0.25, speed, top: /Run|Away/.test(id) || (!DRIVEN.has(id) && r.going && (!arcadeFootball() || Math.hypot(sim.qb.vx, sim.qb.vy) > 3)), ...(DRIVEN.has(id) ? { ground: { x: r.spot[0], y: r.spot[1], face: r.heading } } : {}) });
    }
    if (ev === "swat") {
      this.userSwat = true;
      return true;
    }
    if (ev === "shed" || ev === "strip") {
      const d = sim.userDef ? sim.byId.get(sim.userDef) : undefined;
      const r = d && this.rigs.get(d.id);
      if (!d || !r) return false;
      if (ev === "strip") {
        const id = strip2(r.about(d), this.when(sim, r), r.last["strip"], !!car && Math.cos(turn(Math.atan2(car.vx, car.vy), Math.atan2(car.x - d.x, car.y - d.y))) > 0.4);
        if (id) r.last["strip"] = id;
        return r.show(id || "stPunch", { top: true, in: id ? 0.12 : 0.06, flip: r.ballArm === 0 });
      }
      const id = rushMove(r.about(d), when(r), r.last["rush"], set(d.id, "rush"));
      r.last["rush"] = id;
      return r.show(id, { top: true, in: 0.06, out: 0.2, flip: r.nth % 2 === 0 });
    }
    // Double Move: the man on him goes for the fake, and at the cut he is on one knee.
    if (sim.o.take?.what === "double" && (ev.startsWith(`lean:${sim.o.take.by}:`) || ev.startsWith("take:double:"))) {
      const d = sim.byId.get(ev.split(":")[2] ?? ""), r = d && this.rigs.get(d.id), down = ev.startsWith("take:");
      if (!d || !r?.real) return true;
      this.sparks.burst(d.x - HALF, 0.15, -d.y, down ? 26 : 12, down ? 5 : 3, 0x3f7a34, 0.45, 9);
      return r.show(down ? "bxKnee" : "cbStumble", { flip: d.bdx * Math.cos(d.dir) > 0, in: 0.08, out: 0.25 });
    }
    // Make Them Miss: turf flies off the turn that got him by. (The spin itself is the one he always has.)
    // The others: turf at his feet where he drags them or is gone. (Nothing up at the ball: take-show.ts has the picture.)
    const burst = sim.o.take && REC_BURST[ev];
    if (burst) {
      const e = sim.byId.get(sim.o.take!.by), [high, n, wide, color] = burst;
      if (e) this.sparks.burst(e.x - HALF, high, -e.y, n, wide, color, 0.45, 9);
      return true;
    }
    if (ev.startsWith("shook:")) {
      const d = sim.byId.get(ev.split(":")[2] ?? "");
      const r = d && this.rigs.get(d.id);
      if (d && r && !r.doing) r.show("dbLost", { flip: d.bdx * Math.cos(d.dir) > 0, in: 0.12, out: 0.25 });
      return true;
    }
    if (ev === "td" || ev === "pick" || ev === "inc" || ev === "sack" || ev === "run" || ev === "pass" || ev === "int" || (ev === "fum" && arcadeFootball())) this.moods(sim, ev);
    if (ev === "td") return true;
    if (ev.startsWith("jam:") && (this.jam(sim, ev) || ev.endsWith(":go"))) return false;
    if (ev === "snap" || ev.startsWith("release:") || ev.startsWith("jam:")) {
      if (sim.t > 0.6) return false;
      const one = ev.split(":")[1];
      for (const e of sim.ents) {
        if (e.side !== "o" || !/^(WR|SLOT|TE)/.test(e.role) || (one && e.id !== one)) continue;
        // (Receiver against corner: that has been shown, the hands on him too.)
        if (sim.oo?.me === e.id && arcadeFootball() && has("cbShade", "nfl")) {
          const r2 = this.rigs.get(e.id);
          if (sim.oo.guard && ev.startsWith("jam:") && !ev.endsWith(":miss")) r2?.show("dlJam", { in: 0.07, out: 0.25 });
          else if (sim.oo.guard && ev.startsWith("jam:")) r2?.show("dlSide", { flip: sim.oo.off.way > 0, in: 0.09, out: 0.25 });
          continue;
        }
        // Only with somebody across from him to get by.
        if (!one && (!sim.targets.includes(e) || !sim.ents.some((d) => d.side === "d" && !d.role.startsWith("DL") && Math.hypot(d.x - e.x, d.y - e.y) < 5))) continue;
        const r = this.rigs.get(e.id);
        if (!r) continue;
        const how = !one ? "free" : ev.startsWith("jam") && !ev.endsWith(":miss") ? "held" : "won";
        const id = release2(r.about(e), when(r), r.last["release"], how) ?? releaseMove(r.about(e), when(r), r.last["release"], how);
        r.last["release"] = id;
        if (how === "held") this.press(sim, e);
        r.show(id, { flip: hash(strHash(e.id) % 977, sim.o.los) < 0.5, in: likeOf(id, "nfl") === id ? 0.1 : 0.2, out: 0.25 });
      }
      return false;
    }
    if (ev === "lunge") {
      const r = sim.userDef ? this.rigs.get(sim.userDef) : undefined;
      if (!r || !sim.userDef) return false;
      this.laid.add(sim.userDef);
      return r.show("miss1", { speed: 1.1, out: 0.4, ground: { x: r.spot[0], y: r.spot[1], face: r.heading } });
    }
    if (ev === "ankles") return true;
    if (ev === "broken") {
      if (!car || !run) return false;
      if (/^(dive|slide)/.test(run.doing)) return true;
      // Whoever just missed him, and how he was beaten.
      let foe: Ent | undefined;
      let near = 3;
      for (const f of sim.ents) {
        const d = Math.hypot(f.x - car.x, f.y - car.y);
        if (f.side !== car.side && (f.stun > 0.7 || (sim.mirrorAct && f.pose === "down")) && d < near) [foe, near] = [f, d];
      }
      const r = foe && this.rigs.get(foe.id);
      const low = !!r && r.doing === "miss1" && r.through < 0.5;
      const a = foe ? turn(run.heading, Math.atan2(foe.x - car.x, foe.y - car.y)) : 0;
      const busy = /^(juke|spin|truck|stiff)/.test(run.doing) && run.through < 0.7;
      const how = { low, side: Math.abs(a) > 0.6 && a > 0 === (run.ballArm === 0) };
      const stag = busy ? "" : staggerSpin(staggerMove(run.about(car), when(run), run.last["stagger"], how), run.about(car), when(run), run.last["stagger"], how);
      // (Hit on the side of his empty hand, that shoulder goes back and the rest of him after it.)
      const id = busy ? run.doing : stag === "spin5" ? "spin5L" : stag;
      if (!busy) {
        run.last["stagger"] = stag;
        run.show(id, { flip: run.ballArm === 0 });
      }
      const ran = foe && r && !low && this.lot(sim) ? lotBeaten(id, Math.hypot(foe.vx, foe.vy), this.beaten, r.last["beaten"]) : null;
      if (ran && foe && r) {
        this.beaten++;
        r.last["miss"] = r.last["beaten"] = ran;
        this.laid.add(foe.id);
        r.show(ran, { flip: a < 0, in: 0.14, out: 0.25, speed: 1.2 });
      } else if (foe && r && !low) {
        const m = missMove(id, r.about(foe), when(r), r.last["miss"]);
        r.last["miss"] = m;
        this.laid.add(foe.id);
        r.show(m, { flip: a > 0, speed: 1.1, out: 0.4, ground: { x: r.spot[0], y: r.spot[1], face: this.aside7(m) ? lungeBeside({ x: r.spot[0], y: r.spot[1] }, { x: run.spot[0], y: run.spot[1] }, run.heading) : Math.atan2(run.spot[0] - r.spot[0], run.spot[1] - r.spot[1]) } });
      }
      return true;
    }
    if (ev === "pass" || ev === "run" || ev === "sack" || ev === "fumble") {
      const res = sim.result;
      const it = sim.byId.get((ev === "sack" ? sim.qb.id : res?.target) ?? "");
      const him = it && this.rigs.get(it.id);
      if (!res || !it || !him) return ev === "fumble";
      if (res.note === "Slides") return him.show(slideOf(him.about(it), this.when(sim, him), him.last["slide"]), { hold: true, ground: { x: him.spot[0], y: him.spot[1], face: him.heading } });
      const by = res.by ? sim.byId.get(res.by) : undefined;
      const foe = by && this.rigs.get(by.id);
      if (!by || !foe) return false;
      // Already going down by himself: whoever got there only touches him.
      if (/^(dive|slide)/.test(him.doing) || it.pose !== "down") return true;
      const ko = this.ko?.sim === sim && this.ko.on === it.id && this.ko.by === by.id ? this.ko : null;
      if (LAID_OUT.has(him.doing) && him.through < 0.7 && !ko) {
        him.stayDown();
        return true;
      }
      const going = Math.hypot(it.vx, it.vy) > 1.5 ? Math.atan2(it.vx, it.vy) : him.heading;
      const [cx, cy] = him.spot;
      const from = turn(going, Math.atan2(foe.spot[0] - cx, foe.spot[1] - cy));
      if (ko) return this.knockout(sim, ko, him, foe, { going, from });
      let help: Ent | undefined;
      let near = 2.6;
      for (const f of sim.ents) {
        const d = Math.hypot(f.x - it.x, f.y - it.y);
        if (f.side === it.side || f === by || f.blk || f.stun > 0 || d >= near) continue;
        if (turn(going, Math.atan2(f.x - it.x, f.y - it.y)) * (from || 1) < 0) [help, near] = [f, d];
      }
      // (Arcade: a third man, if there is one.)
      let more: Ent | undefined;
      if (arcadeFootball() && help) {
        near = 3;
        for (const f of sim.ents) {
          const d = Math.hypot(f.x - it.x, f.y - it.y);
          if (f.side !== it.side && f !== by && f !== help && !f.blk && f.stun <= 0 && d < near && !this.rigs.get(f.id)?.doing) [more, near] = [f, d];
        }
      }
      // (Falling forward only where the ball is clear of both lines he was after: never past one the game says he didn't reach.)
      const short = [this.toGo - it.y, 100 - sim.o.los - it.y].some((left) => left > -0.2 && left < 4.5), close = [this.toGo - it.y, 100 - sim.o.los - it.y].some((left) => left > -0.2 && left < 2.6);
      const load = arcadeFootball() && !short && it.y > -0.5 ? (him.about(it).sk?.of["truck"] ?? 0.5) : 0;
      const first = this.hard === sim ? bigHit(from, !!res.note?.startsWith("Flipped")) : tackleMove({ more: !!more, from, runner: Math.hypot(it.vx, it.vy), tackler: Math.hypot(by.vx, by.vy), sack: ev === "sack", help: !!help, load, close, heavier: (by.p.wt || 210) - (it.p.wt || 210) }, foe.about(by), when(foe) + when(him), him.last["down"], set(by.id, "tackle"));
      // (At the Lot what has just been seen isn't seen again: the big hit or the pile of a moment ago is a tackle by one man now.)
      const said = this.lot(sim) && first === this.lastDown ? tackleMove({ from, runner: Math.hypot(it.vx, it.vy), tackler: Math.hypot(by.vx, by.vy), sack: ev === "sack", load, close, heavier: (by.p.wt || 210) - (it.p.wt || 210), help: false, more: false }, foe.about(by), when(foe) + when(him), first, set(by.id, "tackle")) : first;
      // (At the Lot never the same twice running, whoever it is; and at full speed the ones that go on the way he ran: run-after.ts.)
      const lot = this.lot(sim) && ev !== "sack" && !this.picked(by.id, "tackle") ? lotDown({ from, runner: Math.hypot(it.vx, it.vy), tall: him.tall, lines: [this.toGo - it.y, 100 - sim.o.los - it.y, toSide(cx, going, FIELD_W)], help: !!help, hard: this.hard === sim, said }, this.lastDown, this.tackles) : null;
      const kept = lot ? keepIn(lot, cx, going, him.tall, FIELD_W) : null, id = kept?.t.id ?? said, tow = kept ? this.towed(kept.t, kept.face, him.tall) : undefined;
      if (lot) this.tackles++;
      this.lastDown = him.last["down"] = foe.last["tackle"] = id;
      // Made with the tackler coming from the runner's left.
      const o = { flip: from > 0, hold: true, in: 0.1, ...(lot ? { speed: lot.speed } : {}), keeps: this.lot(sim), ground: { x: cx, y: cy, face: kept?.face ?? going }, ...(tow ? { tow } : {}) };
      him.show(id, o);
      // (Arcade: the further the game has a tackler from where the move starts him, the longer he takes to get into it. Nobody is snapped there.)
      const into = (f: Ent) => (arcadeFootball() ? { in: clamp(0.1 + 0.1 * Math.abs(Math.hypot(f.x - it.x, f.y - it.y) - 1.3), 0.12, 0.28) } : {});
      foe.show(`${id}b`, { ...o, ...into(by), far: him.tall / foe.tall });
      this.laid.add(by.id);
      const two = help && /^(tkGang|lyTwo)/.test(id) ? this.rigs.get(help.id) : undefined;
      const three = more && id === "tkGang2" ? this.rigs.get(more.id) : undefined;
      if (three && more) {
        three.show("tkGang2d", { ...o, ...into(more), far: him.tall / three.tall });
        this.laid.add(more.id);
      }
      if (two && help) {
        two.show(`${id}c`, { ...o, ...into(help), far: him.tall / two.tall });
        this.laid.add(help.id);
      }
      return true;
    }
    return false;
  }

  /** The down's knockout, once the game has called it (`ko:`). */
  private ko: (KoEvent & { sim: PlaySim }) | null = null;
  /** Arcade: a man is absolutely leveled. Which way is the game's say (play/ko.ts); how it lies on the field is knockouts.ts's. */
  private knockout(sim: PlaySim, k: KoEvent, him: Rig, foe: Rig, at: { going: number; from: number }) {
    const third = k.second ? this.rigs.get(k.second) : undefined;
    const id = koMove(k.name === "koPinch" && !third ? "koFlat" : k.name);
    const [x, y] = him.spot;
    const g = koGround(id, { ...at, x, y, los: sim.o.los, tall: him.tall });
    const o = { flip: g.flip, hold: true, ground: { x, y, face: g.face } };
    him.last["down"] = foe.last["tackle"] = id;
    him.show(id, { ...o, in: 0.045, far: g.far });
    // (The further the game has a man from where the move starts him, the longer he takes to get into it.)
    const into = (r: Rig) => clamp(0.05 + 0.08 * Math.abs(Math.hypot(r.spot[0] - x, r.spot[1] - y) - 1.3), 0.05, 0.16);
    foe.show(`${id}b`, { ...o, in: into(foe), far: him.tall / foe.tall });
    this.laid.add(k.by);
    if (third && id === "koPinch") {
      third.show("koPinchc", { ...o, in: into(third), far: him.tall / third.tall });
      this.laid.add(k.second!);
    }
    return true;
  }

  /** Arcade: the whistle has gone, and a blocker or two finish the man they are on. Only a picture: the play is over. */
  private due = false;
  /** The down that ended in a big hit. */
  private hard: PlaySim | null = null;
  private finish(sim: PlaySim) {
    this.due = false;
    const n = Math.round(sim.o.los * 7) + this.toGo * 131;
    let some = 0;
    for (const e of sim.ents) {
      const r = this.rigs.get(e.id);
      if (e.side !== "o" || !e.role.startsWith("OL") || !r?.lock || r.doing || some > 1 || hash(strHash(e.id) % 977, n) > 0.35) continue;
      const foe = sim.byId.get(r.lock.foe);
      const him = foe && this.rigs.get(foe.id);
      if (!foe || !him || him.doing || him.lock?.foe !== e.id || this.laid.has(foe.id) || Math.hypot(foe.x - e.x, foe.y - e.y) > 2) continue;
      // (Only a man who is still up against him: one who has turned to go would be spun round to be knocked down.)
      if (Math.abs(turn(him.heading, Math.atan2(r.spot[0] - him.spot[0], r.spot[1] - him.spot[1]))) > 0.9 || Math.abs(turn(r.heading, Math.atan2(him.spot[0] - r.spot[0], him.spot[1] - r.spot[1]))) > 0.9) continue;
      some++;
      const o = { hold: true, in: 0.14, ground: { x: r.spot[0], y: r.spot[1], face: Math.atan2(him.spot[0] - r.spot[0], him.spot[1] - r.spot[1]) } };
      r.show("pnCake", o);
      him.show("pnCakeb", { ...o, in: 0.22, far: r.tall / him.tall });
      this.laid.add(foe.id);
    }
  }

  /** Which down it is: as the scoreboard was last told, and as it was when they lined up. */
  private told = 0;
  private heard: PlaySim | null = null;
  private toldGo = 0;
  /** The yards to go as the ball was snapped, from the board like the down. (The painted line's own number is 0 between downs.) */
  private need = 0;
  private weighed: PlaySim["result"] = null;
  private down = 0;
  /** What was done about the last big moment, whoever did it. */
  private party: string | undefined;
  /** (Park.) Somebody has been up the fence in this game. */
  private wild = false;
  /** The person's own man. */
  private you = "";
  /** Who has something to be happy (or not) about when the play is over. */
  private moods(sim: PlaySim, ev: string) {
    const res = sim.result;
    if (!res) return;
    this.due = arcadeFootball() && !res.td;
    const give = (id: string | undefined | null, mood: Rig["mood"], at: number) => {
      const r = id ? this.rigs.get(id) : undefined;
      if (r) [r.mood, r.moodAt] = [mood, at];
    };
    if (res.td) {
      const who = res.defTd ? sim.ball.held : (res.target ?? sim.ball.held);
      const side = res.defTd ? "d" : "o";
      for (const e of sim.ents) if (e.side === side && strHash(e.id) % 5 < 3) give(e.id, "score", 0.7 + (strHash(e.id) % 23) / 12);
      give(who, "td", 0.5);
      return;
    }
    // (Kept from getting it on fourth down, whoever did it: that is worth more than how.)
    const fourth = this.down === 4 && res.kind !== "int" && res.kind !== "fum" && res.yards < this.toGo;
    const about: Big | null = !arcadeFootball() ? null : res.kind === "int" ? "pick" : res.kind === "fum" ? "strip" : fourth ? "fourth" : res.kind === "sack" ? "sack" : res.kind === "inc" && res.by ? "broken" : null;
    const luck = hash(strHash(res.by ?? res.target ?? "") % 977, Math.round(sim.o.los) + this.toGo * 13);
    if (ev === "sack" || res.kind === "int" || (res.kind === "inc" && res.by) || (res.by && res.yards <= 0) || (about && (res.by ?? sim.ball.held))) {
      give(res.by ?? sim.ball.held, "stop", ev === "inc" ? 0.6 : 0.8);
      const r = this.rigs.get(res.by ?? sim.ball.held ?? "");
      if (r) r.moment = about;
    }
    else if (this.toGo > 0 && res.yards >= this.toGo && luck < 0.6) give(res.target, "first", 0.9);
    if (res.kind === "inc" && res.by && luck < 0.5) give(res.target, "miss", 0.9);
  }

  /** A man does one move of the catalogue, if it is here (the scene before a game: pregame/opening.tsx). */
  cue(id: string, move: string, o: { flip: boolean; top: boolean; in: number; from?: number }) {
    if (has(move, "nfl")) this.rigs.get(id)?.show(move, { flip: o.flip, top: o.top, in: o.in, out: 0.3, from: o.from ?? 0 });
  }

  /** A kick by hand, from the moment the pull is real (kick-team.ts): how long ago that was, and where the ball lies and comes from. */
  private byHand: { kick: TeamKick; t: number; ball: [number, number]; center: [number, number]; up: boolean; swung: boolean; /** Somebody gets a hand on it (picture only: whoever asks for it has decided that already). */ blocked?: { by: string; hand: [number, number, number] | null; /** Where the one who picks it up stood, and that he has gone down for it. */ from?: [number, number]; took?: boolean } } | null = null;
  /** It has left a foot, this high up: it comes up from there, not out of a hand. */
  private offFoot = 0;
  /** Where the trail of a kick by hand got to. */
  private kickTail: THREE.Vector3 | null = null;
  /** How tall he is drawn (yards); 0 = he isn't here yet. */
  tallOf(id: string): number {
    const r = this.rigs.get(id);
    return r?.real ? r.tall : 0;
  }
  /** The pull is real: snap, hold and run-up all start now, the foot is on the ball at FOOT_AT. False = these moves aren't here (yet): then it is the old kick (`play`). */
  kickTeam(kick: TeamKick, way: KickWay | undefined, yards: number): boolean {
    const sim = this.sim, k = this.rigs.get("K"), move = kickerMove(kick, way, yards);
    if (!sim || !k?.real || !arcadeFootball() || !has(move, "nfl")) return false;
    // (The way the game has him face, not the way he happens to be turned: stepping back to his place he stood with his back to the field, and punted that way.)
    const on = (r: Rig | undefined, id: string | undefined, into: number) => { if (r?.real && id) r.show(id, { ground: { x: r.spot[0], y: r.spot[1], face: sim.byId.get(r === k ? "K" : "H")?.dir ?? r.heading }, in: into, hold: true }); };
    on(k, move, 0.12);
    const others = othersMoves(kick), center = sim.ents.find((e) => e.id === "OL3");
    on(this.rigs.get("H"), others.holder, 0.12);
    if (others.center) this.rigs.get("OL3")?.show(others.center, { in: 0.05, out: 0.2 });
    this.byHand = { kick, t: 0, ball: [sim.ball.x, sim.ball.y], center: [sim.ball.x, (center?.y ?? -0.7) + 0.6], up: false, swung: false };
    return true;
  }
  /** The run back is over: `by` brings the man back down, with `second` if he is there (two or three men in one of the game's own tackles, picked as in every down). */
  kickTackle(by: string, second?: string): boolean {
    const sim = this.sim, it = sim?.byId.get("R"), e = sim?.byId.get(by), him = this.rigs.get("R"), foe = this.rigs.get(by);
    if (!sim || !it || !e || !him?.real || !foe?.real || !arcadeFootball()) return false;
    const [x, y] = him.spot, going = Math.hypot(it.vx, it.vy) > 1.5 ? Math.atan2(it.vx, it.vy) : him.heading, from = turn(going, Math.atan2(foe.spot[0] - x, foe.spot[1] - y));
    // (Only one who comes from the other side of him: the three were made that way.)
    const h = second ? this.rigs.get(second) : undefined, two = h?.real && turn(going, Math.atan2(h.spot[0] - x, h.spot[1] - y)) * (from || 1) < 0 ? h : undefined;
    const id = tackleMove({ from, runner: Math.hypot(it.vx, it.vy), tackler: Math.max(4, Math.hypot(e.vx, e.vy)), sack: false, help: !!two, load: 0.2, heavier: (e.p.wt || 210) - (it.p.wt || 195) }, foe.about(e), Math.round(sim.o.los * 7 + y), foe.last["tackle"], undefined);
    const o = { flip: from > 0, hold: true, in: 0.1, ground: { x, y, face: going } }, into = (r: Rig) => clamp(0.1 + 0.1 * Math.abs(Math.hypot(r.spot[0] - x, r.spot[1] - y) - 1.3), 0.12, 0.28);
    foe.last["tackle"] = id;
    him.show(id, o);
    foe.show(`${id}b`, { ...o, in: into(foe), far: him.tall / foe.tall });
    if (two && /^(tkGang|lyTwo)/.test(id)) two.show(`${id}c`, { ...o, in: into(two), far: him.tall / two.tall });
    return true;
  }
  /** After kickTeam, before the foot: this one is blocked. The ball stays the stage's own to the end; the screen lets it (no `air`). False = nobody is there to do it. */
  kickBlocked(by = "DL3"): boolean {
    const r = this.rigs.get(by);
    if (!this.byHand || !r?.real || !has("kkGot", "nfl")) return false;
    this.byHand.blocked = { by, hand: null };
    return true;
  }
  /** Where the ball is drawn: a blocked one is the stage's own to the end. */
  get ballSeen(): { x: number; y: number; z: number } {
    const p = this.ball.position;
    return { x: p.x + HALF, y: -p.z, z: p.y };
  }
  /** What the kicker and those by him make of it. */
  kickDone(good: boolean, big: boolean) {
    for (const [id, move] of afterKick(good, big, Math.round(this.sim?.o.los ?? 0))) {
      const r = this.rigs.get(id);
      // (Where his run has taken him: the game still has him where he started. In at once: his last pose fades over it anyway, and a slow start showed him back at that place in between.)
      const h = r?.real && has(move, "nfl") ? r.hips(_b1) : null, e = this.sim?.byId.get(id);
      // (And the game has him there too from now on: a move without a place of its own, like the clap after an extra point, showed him back where his run-up began.)
      if (h && e && id === "K") (e.x = h.x + HALF), (e.y = -h.z), (e.vx = e.vy = 0);
      if (r && h) r.show(move, { ground: { x: h.x + HALF, y: -h.z, face: r.placed ? -r.root.rotation.y : r.heading }, in: 0.02, out: 0.3, hold: true });
    }
  }
  /** A blocked ball doesn't lie there: their end man comes round the line, bends down and has it. `t`: seconds after the foot. */
  private picksUp(t: number, got: { hand: [number, number, number] | null; from?: [number, number]; took?: boolean }, foot: [number, number, number]) {
    const e = this.sim?.byId.get(PICKER), r = this.rigs.get(PICKER), who = this.sim?.byId.get(this.byHand!.blocked!.by);
    if (!e || !r?.real || !who || t < -0.35) return;
    got.from ??= [e.x, e.y];
    // (Until the hand is on it, about where it will be: over the one who gets it.)
    const [x, y] = blockedBall(PICKED_AT, foot, got.hand ?? [who.x, who.y, 2.3]), d = Math.hypot(x - got.from[0], y - got.from[1]) || 1;
    // (He stops an arm's length short of it.)
    const at = comesFor(t, got.from, [x + ((got.from[0] - x) / d) * 0.6, y + ((got.from[1] - y) / d) * 0.6]);
    Object.assign(e, at, { pose: "run", dir: at.vx || at.vy ? Math.atan2(at.vx, at.vy) : e.dir });
    if (t < PICKED_AT - FALL_ON) return;
    if (!got.took) (got.took = true), r.take("ctReachIn", "hands", false, false);
    // (As with a ball fallen on: he reaches, and then it is his and goes under his arm.)
    if (t < PICKED_AT + 0.05) r.grab = { kind: "hands", t: t < PICKED_AT ? t - PICKED_AT : 0.001 };
  }
  /** The ball until the foot is on it. */
  private beforeFoot(dt: number, kicker: Rig) {
    const h = this.byHand!;
    h.t += dt;
    if (!h.up && h.kick !== "kickoff" && h.kick !== "onside" && h.t > FOOT_AT - 0.35) {
      // (Up front they go up for it, so that they are at the top as it comes over them.)
      h.up = true;
      if (h.kick !== "punt") for (const i of blockers(this.sim!.o.los)) if (`DL${i}` !== h.blocked?.by) this.rigs.get(`DL${i}`)?.show("kkBlock", { in: 0.1, out: 0.3, flip: i % 2 === 0 });
    }
    const got = h.blocked, who = got && this.rigs.get(got.by);
    if (got && who && !got.hand && h.t >= FOOT_AT + BLOCK_AT - REACH_AT) {
      // (He goes up where he stands; his hand and the ball are there at the same moment.)
      const [x, y] = [who.root.position.x + HALF, -who.root.position.z], [c, s] = [Math.cos(who.heading), Math.sin(who.heading)], H = who.tall;
      got.hand = [x + (REACHES[1] * s - REACHES[0] * c) * H, y + (REACHES[1] * c + REACHES[0] * s) * H, REACHES[2] * H];
      who.show("kkGot", { ground: { x, y, face: who.heading }, in: 0.08, out: 0.3, hold: true });
    }
    if (!h.swung && h.t > FOOT_AT - 0.22) (h.swung = true), this.arena?.kick();
    if (got) this.picksUp(h.t - FOOT_AT, got, [h.ball[0], h.ball[1], h.kick === "punt" ? 0.31 * kicker.tall : 0.17]);
    if (got?.hand && h.t > FOOT_AT) {
      const [x, y, z] = blockedBall(h.t - FOOT_AT, [h.ball[0], h.ball[1], h.kick === "punt" ? 0.31 * kicker.tall : 0.17], got.hand);
      this.ball.position.set(x - HALF, z, -y);
      this.ball.rotation.set(this.spin * 0.35, kicker.root.rotation.y, 0.5);
      // (The last bit of the way it comes up into his hands, and there it stays.)
      const his = got.took ? this.rigs.get(PICKER) : undefined;
      const has_ = h.t - FOOT_AT - PICKED_AT;
      if (his) this.ball.position.lerp(his.hands, smooth(has_ / 0.16 + 1)).lerp(his.hand, smooth((has_ - 0.1) / 0.3));
      return;
    }
    const now = ballBefore(h.kick, Math.min(h.t, FOOT_AT), { ball: h.ball, center: h.center, tall: kicker.tall, ...(this.tallOf("H") ? { holder: this.tallOf("H") } : {}) });
    if ("at" in now) this.ball.position.set(now.at[0] - HALF, now.at[2], -now.at[1]);
    else if ("drop" in now) {
      this.ball.position.lerpVectors(this.dropped, _b1.set(now.to[0] - HALF, now.to[2], -now.to[1]), now.drop);
    } else {
      // (Between both hands, then in his right one alone: the left goes out to the side before he lets it go.)
      const k = smooth((h.t - 0.45) / 0.25);
      this.dropped.copy(kicker.hands);
      if (k > 0 && kicker.right(_b1)) this.dropped.lerp(_b1.setY(_b1.y + 0.12), k);
      this.ball.position.copy(this.dropped);
    }
    // (On its end where it is kicked from, level everywhere else.)
    this.ball.rotation.set("at" in now && (h.kick === "kickoff" || h.kick === "onside" || h.t > 0.6) ? Math.PI / 2 : 0.2, kicker.root.rotation.y, 0);
  }

  /** Start a one-off move on one player (the kick scene uses this; plays use `events`). */
  play(id: string, kind: string, dur: number, v = "") {
    const k = this.rigs.get(id);
    if (kind === "kick") this.arena?.kick();
    if (kind === "kick" && k?.real && this.sim) {
      const fg = this.sim.byId.has("H");
      if (!fg) this.punt = 0;
      const at = this.sim.o.los;
      const plain = fg ? (hash(at, 5) < 0.6 ? "kkGoal" : "kkGoal2") : "kkPunt";
      const kicker = this.sim.byId.get("K");
      // (Up front they go up for it. They never get there: the game has said already what becomes of it.)
      if (fg) for (const i of blockers(at)) this.rigs.get(`DL${i}`)?.show("kkBlock", { in: 0.1, out: 0.3, flip: i % 2 === 0 });
      k.show(arcadeFootball() && kicker ? kickOf(fg ? 117 - at : null, k.about(kicker), at) : plain, { ground: { x: k.spot[0], y: k.spot[1], face: k.heading }, in: 0.05, hold: true });
      return;
    }
    this.rigs.get(id)?.start(kind, dur, 1, v);
  }
  /** A made move shown by name (the watched return). False = it isn't here: then he stays as his pose has him. */
  returnMove(id: string, move: string, secs?: number): boolean {
    const r = this.rigs.get(id);
    // (The wave has a move to stand in for it until its pack has come; the others look wrong as theirs.)
    if (!r?.real || !arcadeFootball() || (move !== "fcWave" && !has(move, "nfl"))) return false;
    return r.show(move, { in: 0.14, out: 0.24, ...(secs ? { secs } : {}), ...(move === "fcWave" ? { top: true } : {}) });
  }
  /**
   * Career: the version of each move a player uses, by player id then slot ("juke", "spin", "power", "dive",
   * "throw", "catch", "rush", "tackle", "cover", "td"). Empty = everybody uses the plain ones.
   */
  anims: Record<string, Partial<Record<string, string>>> = {};
  /** Career: what a player wears beyond the kit, by player id (gear3d.ts). Set it before his first frame. */
  gear: Record<string, Record<string, string>> = {};
  /** A career player is in it: the big game gets the Lot's tackles on a stadium field too. */
  career = false;
  /** Career: a created player's own skin and hair, by player id. Set it before his first frame too. */
  looks: Record<string, HeadLook> = {};
  private style(id: string | undefined | null, slot: string): string {
    return (id && this.anims[id]?.[slot]) || "";
  }
  /** Rushers who had already beaten their blockers on the last frame. */
  private wasFree = new Set<string>();

  private toGo = 0;
  /** What a man's hands are doing besides his job (Rig.want). */
  private hands(sim: PlaySim, e: Ent, rig: Rig, has: boolean) {
    rig.want = null;
    if (e.pose === "down" || sim.phase === "pre" || sim.phase === "motion") return;
    const c = sim.phase === "run" ? sim.carrier() : sim.phase === "live" && sim.ball.held === sim.qb.id && sim.o.play.kind !== "run" ? sim.qb : undefined;
    // Which of his arms is nearer something: left if it is to his left.
    const arm = (x: number, y: number): 0 | 1 => ((x - e.x) * Math.cos(e.dir) - (y - e.y) * Math.sin(e.dir) > 0 ? 1 : 0);
    // (Arcade: how he uses his hands is drawn, and the two stand where it was drawn for.)
    if (arcadeFootball() && rig.lock) return;
    if (rig.lock && rig.held && !rig.doing) {
      const foe = this.rigs.get(rig.lock.foe);
      if (foe?.real) {
        foe.chest(_b1);
        const [dx, dz] = [rig.root.position.x - _b1.x, rig.root.position.z - _b1.z];
        const l = Math.hypot(dx, dz) || 1;
        // (On the front of him, where his pads are.)
        rig.want = { kind: "pads", arm: e.side === "d" ? 1 : 0, x: _b1.x + (dx / l) * 0.1 * rig.tall, y: _b1.y + 0.035 * rig.tall, z: _b1.z + (dz / l) * 0.1 * rig.tall, k: clamp((2.6 - l) / 0.6, 0, 1) };
      }
      return;
    }
    if (e.side === "d" && c && !e.blk && e.stun <= 0) {
      const d = Math.hypot(c.x - e.x, c.y - e.y);
      if (d < 2.7) {
        // Chasing: one hand out for whatever he can get. On him: both arms.
        rig.want = { kind: d < 1.5 ? "both" : "one", arm: arm(c.x, c.y), x: c.x - HALF, y: 1.75, z: -c.y, k: clamp((2.7 - d) / 0.9, 0, 1) };
      }
      return;
    }
    if (has && sim.phase === "run") {
      const goal = 100 - sim.o.los - e.y;
      rig.lunge = goal < 4 || (this.toGo > 0 && Math.abs(this.toGo - e.y) < 2);
      let best = 2.1;
      for (const f of sim.ents) {
        if (f.side !== "d" || f.stun > 0 || f.blk || f.pose === "down") continue;
        const d = Math.hypot(f.x - e.x, f.y - e.y);
        // The free arm is his left: only for a man on that side or square in front.
        const free = (1 - rig.ballArm) as 0 | 1;
        if (d < best && (arm(f.x, f.y) === free || Math.abs(f.x - e.x) < 0.5) && f.y > e.y - 1) {
          best = d;
          rig.want = { kind: "stiff", arm: free, x: f.x - HALF, y: 2.0, z: -f.y, k: clamp((2.1 - d) / 0.6, 0, 1) };
        }
      }
      return;
    }
    // Open, looking back, and nobody has thrown it yet: he lets the quarterback know.
    if (e.side === "o" && sim.phase === "live" && sim.t > 1.7 && sim.rings[e.id] === 2 && (strHash(e.id) + Math.floor(sim.t * 0.8)) % 3 === 0) rig.want = { kind: "wave", arm: e.x > sim.qb.x ? 0 : 1, x: 0, y: 0, z: 0, k: 1 };
  }

  /** Move the camera toward where PlayField wants it. */
  private fenced = 0;
  private atFence: { x: number } | null = null;
  aim(want: CamWant, dt: number, snap = false) {
    // (A touchdown they are glad about together: in on them, from the front. Not when it is a cut: that is the next down already, and the shot would hang in here.)
    const g = this.group;
    if (g && g.id && !snap && g.of === this.sim && g.of.result && !this.ended) {
      const tall = this.rigs.get(g.spots[0]!.id)?.tall ?? 2;
// (Whose ball it is next is told a picture before the next down is there: the side stays till then, or that one picture is from behind them.)
      const side = this.cam.side < 0 ? -1 : 1, front = this.lens(g.of) === side;
      want = { ...want, ...shotOf(g.spots, tall, this.camera.fov, this.camera.aspect), flip: side < 0, ahead: 0, speed: 5, rate: 3.4, orbit: (front ? Math.PI : 0.12) + Math.sin(this.over * 0.9) * (front ? 0.1 : 0.06) };
    }
    // (The Lot: off to the fence, up it and a flip off it. The camera goes with him: fence-cam.ts.)
    let at: ReturnType<Rig["hipsAt"]> = null;
    if (parkField()) for (const r of this.rigs.values()) if (r.wild || r.doing === "clFence") at = r.hipsAt();
    // (And while the score's shot lasts after it, the swing stays on that side: back the other way round would be a whole turn.)
    this.atFence = at;
    if (at) this.fenced = at.x > FIELD_W / 2 ? 1 : -1;
    else if (want.orbit === undefined) this.fenced = 0;
    want = at ? fenceShot(want, at, FIELD_W) : fenceSwing(want, this.fenced);
    // (Free football: he is drawn short of his place in a dive, and the camera is where he is seen.)
    const mine = (this.sim as { me?: { id: string } } | null)?.me?.id, owed = this.sim?.free && mine ? this.rigs.get(mine)?.owes : undefined;
    if (owed && (owed[0] || owed[1])) want = { ...want, fx: want.fx + owed[0], fy: want.fy + owed[1] };
    const c = this.cam;
    const k = snap || !c.set ? 1 : dt * (want.rate ?? want.speed), r = want.rate;
    c.set = true;
    // (A cut to another shot starts sharp.)
    if (snap) this.near = 0;
    c.fx = ease(c.fx, want.fx, k);
    c.fy = ease(c.fy, want.fy, k);
    c.back = ease(c.back, want.back, snap ? 1 : dt * (r ?? 2.6));
    c.height = ease(c.height, want.height + (want.orbit === undefined ? (this.arena?.pile ?? 0) : 0), snap ? 1 : dt * (r ?? 2.6));
    c.ahead = ease(c.ahead, want.ahead, snap ? 1 : dt * (r ?? 2.6));
    c.lift = ease(c.lift, want.lift, snap ? 1 : dt * 6);
    c.side = want.flip ? -1 : 1;
    // (Until it is all the way back.)
    c.round = !!want.round || (c.round && Math.abs(c.orbit) > 0.002);
    c.orbit = ease(c.orbit, want.orbit ?? 0, snap ? 1 : dt * (typeof want.round === "number" ? want.round : (r ?? 2.2)));
    c.pan = ease(c.pan, want.pan ?? 0.55, snap ? 1 : dt * 3);
    c.lookUp = ease(c.lookUp, want.lookUp ?? 0, snap ? 1 : dt * (r ?? 3));
  }

  /** Which of a man's feet are on the grass in the picture: 1 the right, 2 the left; −1 = it doesn't say (for the sound). */
  feetOf(id: string | null): number {
    return (id ? this.rigs.get(id)?.feet : undefined) ?? -1;
  }

  /** The move a man is drawn in ("" = none; for the sound). */
  doingOf(id: string): string {
    return this.rigs.get(id)?.doing ?? "";
  }

  /** How high a man's hips are in the picture, in his own heights; null = it doesn't say (for the sound: whether he is on the ground). */
  hipsOf(id: string): number | null {
    const r = this.rigs.get(id), up = r?.hipsAt()?.up;
    return r && up !== undefined ? up / r.tall : null;
  }

  /** World (yards, height) → screen pixels. The third number is pixels per yard at that spot; the fourth is false when it's behind the camera. */
  project(x: number, y: number, z = 0): [number, number, number, boolean] {
    const v = this.v.set(x - HALF, z, -y);
    const d = v.distanceTo(this.camera.position);
    v.project(this.camera);
    const ppy = (this.h / (2 * Math.tan((this.camera.fov * Math.PI) / 360))) / Math.max(1, d);
    return [(v.x * 0.5 + 0.5) * this.w, (-v.y * 0.5 + 0.5) * this.h, ppy, v.z < 1 && v.z > -1];
  }

  /** Screen pixels → the spot on the grass under them. A touch above the horizon lands far downfield. */
  unproject(px: number, py: number): [number, number] {
    this.v2.set((px / this.w) * 2 - 1, -(py / this.h) * 2 + 1, 0.5);
    this.ray.setFromCamera(new THREE.Vector2(this.v2.x, this.v2.y), this.camera);
    const hit = this.ray.ray.intersectPlane(this.ground, this.v);
    if (!hit) {
      const d = this.ray.ray.direction;
      return [this.camera.position.x + d.x * 200 + HALF, -(this.camera.position.z + d.z * 200)];
    }
    return [hit.x + HALF, -hit.z];
  }

  /** The ball itself on screen. */
  ballAt(): [number, number, number, boolean] {
    const p = this.ball.position;
    return this.project(p.x + HALF, -p.z, p.y);
  }

  /** Top of a player's helmet on screen (for his name). */
  headOf(id: string): [number, number, number, boolean] | null {
    const r = this.rigs.get(id);
    if (!r) return null;
    const p = r.headTop(this.v2);
    return this.project(p.x + HALF, -p.z, p.y);
  }

  /** Where the last screen that used this stadium left its clock: a new screen starts at nought, but the lights and the big
   *  board go by one time, or a celebration would hang there until the new clock caught up. */
  private skew = 0;
  /**
   * Builds off the frame whatever paint the men have that isn't built yet: a man's own, his clothes' or his gear's, a
   * version that only arrives later (career gear comes a moment after him). Returns what to leave out of this picture,
   * or null to leave the picture as it is: before the first picture, and while nobody is running a play, the picture
   * simply waits for the build; in the middle of a play the game goes on and the piece joins it when it is built. A
   * paint counts as new when its material is new or its key (customProgramCacheKey) has changed.
   */
  private aheadOf(sim: PlaySim): THREE.Object3D[] | null {
    // (Nothing can be built while the graphics are gone.)
    if (this.recovers && this.lost) return null;
    const late = this.late;
    late.length = 0;
    const fresh = this.fresh;
    fresh.length = 0;
    this.rigGroup.traverseVisible((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
      if (!m) return;
      let miss = false;
      for (const x of Array.isArray(m) ? m : [m]) {
        const key = Object.hasOwn(x, "customProgramCacheKey") ? x.customProgramCacheKey() : "";
        if (this.painted.get(x) === key) continue;
        miss = true;
        fresh.push([x, key]);
      }
      if (miss) late.push(o);
    });
    // (The first one waits until every man is made, so that it is one build and not three.)
    if (!this.painting && (fresh.length || !this.ready) && (this.ready || !this.toMake.length)) {
      this.painting = true;
      startStep(0.75);
      const began = performance.now();
      const these = fresh.slice(), chip = this.chip;
      const done = () => {
        if (chip !== this.chip) return;
        for (const [x, key] of these) this.painted.set(x, key);
        this.painting = false;
        this.paintSecs += (performance.now() - began) / 1000;
        this.ready = true;
        startStep(0.9);
      };
      // (For the picture it is drawn into first: built for the screen it would be built again. Never for ever.)
      this.renderer.setRenderTarget(this.look.first);
      const built = this.renderer.compileAsync(this.scene, this.camera);
      this.renderer.setRenderTarget(null);
      // (A phone that can't say when a paint is built says at once that it is: that is what `seen` is for.)
      void Promise.race([built, new Promise((ok) => setTimeout(ok, 45000))]).then(done, done);
    }
    if (!this.ready) return null;
    const running = sim.phase !== "pre" && sim.phase !== "motion" && !sim.result;
    return late.length && !running ? null : late;
  }

  /**
   * The old look, before its first picture (play-field.tsx): the men, one at a time with a breath between them, then every paint beside the picture. In the first picture itself all of it stood the page still
   * for seconds. The flat field is there meanwhile and can be played on. `ask`: the down that is on; `live`: whether its screen is still there.
   */
  async buildAhead(ask: () => { sim: PlaySim; kit: Kit; gear: Stage["gear"]; looks: Stage["looks"] } | null, live: () => boolean) {
    const a = ask();
    if (a) {
      [this.gear, this.looks] = [a.gear, a.looks];
      this.applyKit(a.kit);
      this.real = bodiesNow();
      for (const e of a.sim.ents) {
        if (!live()) return;
        if (!this.rigs.has(e.id)) this.put(e, a.kit);
        await new Promise((ok) => setTimeout(ok, 0));
      }
    }
    if (!live()) return;
    // (For the picture it is drawn into first, as in aheadOf. Never for ever.)
    this.renderer.setRenderTarget(this.look.first);
    const built = this.renderer.compileAsync(this.scene, this.camera);
    this.renderer.setRenderTarget(null);
    await Promise.race([built, new Promise((ok) => setTimeout(ok, 15000))]).catch(() => undefined);
  }

  /** Free football only: seconds of the game the clock is past the last whole step (what the loop has left over after its steps). 0 everywhere else. */
  stepPast = 0;
  frame(sim: PlaySim, kit: Kit, o: Overlay, dt: number) {
    if (this.skew) o = { ...o, clock: o.clock + this.skew };
    this.toGo = o.toGo;
    if (sim.phase === "pre" || sim.phase === "motion") (this.down = this.told), (this.need = this.toldGo);
    this.now = o.clock;
    const cut = sim !== this.sim;
    // (The benches: once, on the picture that has the result. Not over a replay.)
    const worth = this.arena && sim.result && !cut && this.weighed !== sim.result ? downJoy(sim.result, this.down, this.need) : null;
    this.weighed = sim.result;
    if (worth && this.arena) (this.hype = Math.max(this.hype, worth.k)), (this.arena.joy = worth.joy);
    this.over = sim.result ? this.over + dt : 0;
    // (Your defense has held on third or fourth down: the stands are up for it.)
    if (sim.result && this.heard !== sim) {
      this.heard = sim;
      if (CROWD_SAYS.stop && this.arena && o.side === "d" && stopped(this.down, this.toGo, sim.result)) this.gladFor("d");
    }
    if (!sim.result) [this.pair, this.paired, this.ways, this.ended, this.twos] = [null, false, null, null, []];
    else if (arcadeFootball() && this.real && sim === this.sim) this.room(sim);
    const kitChanged = this.applyKit(kit);
    if (kitChanged || this.real !== bodiesNow() || sim !== this.sim || this.rigs.size + this.toMake.length !== sim.ents.length) {
      this.cameUp = !!this.sim?.result;
      this.sim = sim;
      this.laid.clear();
      this.wasFree.clear();
      this.loose = this.hop = null;
      this.fum = this.meet = null;
      this.freed = this.traded = this.userSwat = false;
      this.away = this.punt = -1;
      this.byHand = null;
      // (Not one who has put on something else since: his body is made in what he wears now.)
      // The same twenty-two men on another down (or another play on this one) keep their bodies: making them again
      // on every tap of the call sheet was a stutter you could feel.
      if (!kitChanged && this.real === bodiesNow() && this.rigs.size === sim.ents.length && sim.ents.every((e) => this.rigs.has(e.id) && this.wore.get(e.id) === this.woreOf(e))) for (const r of this.rigs.values()) r.reset();
      else this.rebuildRigs(sim, kit);
    }
    if (o.last && this.ended !== o.last && this.real && sim.result) this.lastWhistle(sim, o.last, cut);
    // (Not with a kicker out there, nor while a man walks off between plays: career.)
    this.waiting = arcadeFootball() && this.real && !!o.plain && sim.phase === "pre" && !sim.result && !sim.byId.has("K") && !sim.ents.some((e) => e.pose === "run") ? { up: this.cameUp && !o.star, but: o.star ? o.me : undefined } : null;
    // A few of the men still missing, for as long as this picture can spare. (Once the ball is snapped everybody is there.)
    const spare = sim.phase === "pre" && !sim.result ? 9 : Infinity;
    for (const t0 = performance.now(); this.toMake.length && performance.now() - t0 < spare; ) this.put(this.toMake.shift()!, kit);
    if (!this.ready && sim.ents.length) startStep(0.4 + 0.3 * (1 - this.toMake.length / sim.ents.length));
    this.fieldGroup.position.z = sim.o.los;
    const onD = o.side === "d";
    if (o.out && !this.wayOut) this.scene.add((this.wayOut = new Tunnel(BOW, kit.own?.c ?? kit.oc)).group);
    this.wayOut?.set(o.out);
    this.arena?.hail(o.out?.name ?? null);
    this.hype = o.ovation ? Math.min(1, this.hype + dt * 1.6) : Math.max(0, this.hype - dt * 0.35);
    if (this.arena) (this.arena.focus = this.cam.fy + this.cam.side * 6 + sim.o.los), (this.arena.across = (this.cam.fx - HALF) * 0.6);
    this.stadium.tick(o.clock, this.hype);
    // The floodlight (and its shadows) follows the play.
    // (In whole steps of the shadow picture, or its edges crawl as the camera moves.)
    const cell = 60 / Math.max(512, this.tier.shadow);
    const at = _b1.set(this.cam.fx - HALF, 0, -this.cam.fy);
    for (const a of this.arena?.sunAxes ?? SUN_AXES) at.addScaledVector(a, Math.round(at.dot(a) / cell) * cell - at.dot(a));
    this.sun.target.position.copy(at);
    this.sun.position.copy(at).add(this.arena?.sunAt ?? SUN_AT);
    // A phone that can't keep up gets a lighter picture (pace.ts), and starts there next time.
    const crawls = this.crawl.tick(performance.now());
    // (Not by how it does while it is still loading: a good phone was given the plainest picture for that, and kept it for two weeks.)
    if (this.ahead && arcadeFootball() && (this.painting || !this.ready || !this.up || this.blank || this.toMake.length || this.newPaint())) this.crawl.reset(), this.pace.skip(this.painting && !this.ready ? performance.now() : -1);
    else if (this.owed) {
      // (Not judged meanwhile.)
      this.pace.skip();
      this.held += dt;
      if (calmNow(sim.phase, sim.result ? this.over : 0, this.held, crawls)) this.lighten();
    } else if ((globalThis as { __LOOK?: number }).__LOOK === undefined && this.pace.tick(performance.now()) !== null) {
      saveTier(this.pace.level);
      [this.owed, this.held] = [2, 0];
      // (Only the new look waits for a quiet moment. The Lot has none: it plays on.)
      if (!arcadeFootball() || sim.free) this.lighten(), this.lighten();
    }

    // Camera.
    const c = this.cam;
    const aspect = this.w / this.h;
    // A tall phone gets a tall field of view so the width of the field still fits.
    const hf = aspect < 1 ? 54 : 82;
    const vf = clamp((2 * Math.atan(Math.tan((hf * Math.PI) / 360) / aspect) * 180) / Math.PI, 30, 96);
    const punch = o.punch ?? 0;
    // Speed rush: in the open field the view widens a touch the faster the man with the ball is going. Kept small and
    // slow (it was 11% and came on in a third of a second once a runner got outside and up to speed, which read as
    // the camera changing angle mid-run), and never on a quarterback scramble, which keeps the passing view.
    const fast = (sim.phase === "run" || sim.phase === "ret") && !sim.result && !sim.scramble ? sim.carrier() : undefined;
    const rush = fast ? clamp((Math.hypot(fast.vx, fast.vy) - 5.6) / 3, 0, 1) : 0;
    this.rush = ease(this.rush, rush, dt * 1.2);
    this.camera.fov = vf * (1 - punch * 0.05) * (1 + this.rush * 0.03);
    this.camera.aspect = aspect;
    const swing = Math.abs(c.orbit) > 0.01;
    // (After a play at a Park field the shot swings round the man who did it. The switch below put the camera six yards
    //  across in one frame as the swing began; there it comes on with the swing, slow at both ends: fence-cam.ts.)
    const panX = parkField() && sim.result ? (c.fx - HALF) * swingPan(c.orbit, c.pan) : swing ? c.fx - HALF : (c.fx - HALF) * c.pan;
    const sx = o.shake > 0.2 ? Math.sin(o.clock * 90) * o.shake * 0.03 : 0;
    const sy = o.shake > 0.2 ? Math.cos(o.clock * 70) * o.shake * 0.03 : 0;
    this.camera.position.set(panX + sx + Math.sin(c.orbit) * c.back, c.height + sy, -(c.fy - c.side * Math.cos(c.orbit) * c.back));
    // (At the Lot's fence the camera stays on the field, whatever the shot is doing: fence-cam.ts.)
    if (this.atFence && this.fenced) this.camera.position.x = fenceHold(this.camera.position.x, this.atFence.x - HALF, this.fenced);
    this.camera.up.set(0, 1, 0);
    if (c.round) this.camera.lookAt(panX - Math.sin(c.orbit) * c.ahead, c.lookUp, -(c.fy + c.side * Math.cos(c.orbit) * c.ahead));
    else this.camera.lookAt(panX * 1.0, c.lookUp, -(c.fy + c.side * c.ahead));
    this.spyPile(sim, dt, new THREE.Vector3(panX, c.lookUp, -(c.fy + c.side * c.ahead)));
    const card = this.ended?.clear ? document.querySelector<HTMLElement>(".after-side > div") : null;
    this.beside = this.ended?.clear ? this.beside + (Math.min(0.225, (card?.offsetWidth ?? 0) / this.w / 2) - this.beside) * Math.min(1, dt * 7) : 0;
    if (this.beside > 0.001) this.camera.setViewOffset(this.w, this.h, this.w * this.beside, c.lift, this.w, this.h);
    else if (Math.abs(c.lift) > 0.5) this.camera.setViewOffset(this.w, this.h, 0, c.lift, this.w, this.h);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld(true);

    // Chain crew on the near sideline; officials on both ends of the line and one behind the offense.
    const [s0, s1] = this.sticks as [THREE.Group, THREE.Group];
    s0.position.set(-HALF - 2.6, 0, 0);
    s1.visible = o.toGo > 0 && sim.o.los + o.toGo < 100;
    s1.position.set(-HALF - 2.6, 0, -o.toGo);
    const [r0, r1, r2] = this.refs as [THREE.Group, THREE.Group, THREE.Group];
    // The back judge stands deep, off to one side of the middle.
    // (He backs up when the ball comes his way, so he's never standing in front of a catch.)
    this.judge = ease(this.judge, Math.min(Math.max(27, (sim.ball.air?.y1 ?? (sim.phase === "pre" ? 0 : sim.ball.y)) + 10), 108 - sim.o.los), dt * 3);
    // (He doesn't stand before the men who celebrate either: off to the side.)
    const glad = this.group?.of === sim && this.group.id && sim.result ? this.group.spots[0] : undefined, off = glad ? glad.x - HALF + (glad.x - HALF > 4 ? -13 : 13) : 11;
    this.judgeX = ease(this.judgeX, off, dt * 4);
    r0.position.set(this.judgeX, 0, -this.judge);
    this.arena?.clearBefore?.(glad ? Math.max(0, this.cam.back - 0.6) : 0);
    r0.rotation.y = Math.PI;
    r1.position.set(-HALF - 1.4, 0, -0.2);
    r1.rotation.y = -Math.PI / 2;
    r2.position.set(HALF + 1.4, 0, -0.2);
    r2.rotation.y = Math.PI / 2;

    // The ball is nearly there: the man it's for goes and gets it, and the defender on him goes up with him.
    const coming = comingCatch(sim);
    const fate = this.look2(sim, coming);
    this.throwing(sim);
    // (Arcade: when it is known he won't get near it, he doesn't make as if he had it: he pulls up and watches it go.)
    // (And he makes up his mind which catch it is a little sooner, so that the ball can be on its way to those hands.)
    if (coming && coming.left <= (fate ? 0.5 : CATCH_LEAD) && fate?.end !== "missed") {
      const rig = this.rigs.get(coming.to.id);
      // (He commits to one kind of catch about a fifth of a second out; the call made at the catch has the last word.)
      if (rig) rig.grab = { kind: rig.grab && coming.left < 0.2 ? rig.grab.kind : coming.look, t: -coming.left };
      if (rig && this.real) this.reach(sim, coming.to, rig, coming.look, coming.left);
      const foe = coming.by && coming.by.id !== sim.userDef && coming.left < 0.28 ? this.rigs.get(coming.by.id) : undefined;
      const mine = this.userSwat && sim.userDef ? sim.byId.get(sim.userDef) : undefined;
      const spot = sim.ball.air!;
      for (const d of this.real && coming.left < 0.3 ? [fate?.end === "broken" || fate?.end === "picked" ? null : coming.by && coming.by.id !== sim.userDef ? coming.by : null, mine] : []) {
        const r = d && this.rigs.get(d.id);
        if (d && d === mine && this.hits(sim, d.id)) {
          this.drives(sim, coming.to.id, d.id, coming.left, fate?.end === "broken");
          continue;
        }
        if (!d || !r || r.doing) continue;
        const far = Math.hypot(d.x - spot.x1, d.y - spot.y1);
        if (far > 3.4) continue;
        const behind = Math.abs(turn(rig?.heading ?? 0, Math.atan2(d.x - coming.to.x, d.y - coming.to.y))) > 1.7;
        const own = this.anims[d.id] ? (this.anims[d.id]!["cover"] ?? "") : undefined;
        const id = (own === undefined ? swat2(r.about(d), this.when(sim, r), r.last["swat"], { behind, far }) : null) ?? swatMove(r.about(d), this.when(sim, r), r.last["swat"], own, { behind, far });
        r.last["swat"] = id;
        const flip = turn(r.heading, Math.atan2(spot.x1 - d.x, spot.y1 - d.y)) < 0;
        r.show(id, { flip, in: likeOf(id, "nfl") === id ? 0.08 : 0.13, out: 0.25, ...(id === "swDive" || id === "swFly" ? { ground: { x: r.spot[0], y: r.spot[1], face: Math.atan2(spot.x1 - r.spot[0], spot.y1 - r.spot[1]) } } : {}) });
        if (d === mine) this.userSwat = false;
      }
      if (foe && !foe.act && !foe.real) foe.start("swat", Math.max(0.3, coming.left * 2), 1, this.style(coming.by?.id, "cover"));
      if (rig) rig.catchStyle = this.style(coming.to.id, "catch");
      if (rig) rig.toes = !!sim.feetIn(coming.to.id);
    }

    for (const [id, l] of this.leans) {
      // (And back to where the game has him, over a few steps.)
      const k = Math.exp(-dt * 4);
      if (Math.hypot(l[0], l[1]) < 0.02) this.leans.delete(id);
      else this.leans.set(id, [l[0] * k, l[1] * k]);
    }
    if (fate) this.atBall(sim, fate);
    const pop = fate && this.popping(fate);
    if (pop) {
      const k = smooth(1 - fate.left / 0.4);
      this.leans.set(fate.to, [pop[0] * k, pop[1] * k]);
    }
    // Caught: the game takes him most of the way to where the ball came down in one step, up to a yard and more. He is drawn going there.
    const flew = this.flew;
    this.flew = sim.ball.air ? { sim, to: sim.ball.air.to } : null;
    if (arcadeFootball() && this.real && flew?.sim === sim && !sim.ball.air && sim.ball.held === flew.to) {
      const [e, r] = [sim.byId.get(flew.to), this.rigs.get(flew.to)];
      if (e && r) this.leans.set(flew.to, r.settle(e));
    }
    this.meeting(sim, dt);
    this.scramble(sim, dt);
    this.heap(sim);
    if (arcadeFootball()) this.reached(sim);

    // He went up for it and it never got to him (picked off in front of him, tipped away): he comes down all the same.
    // His own clock only starts when the ball lands in his hands, so without this he hangs in the air.
    if (arcadeOn() && !sim.free) for (const [id, r] of this.rigs) if (r.grab && r.grab.t < 0 && coming?.to.id !== id && !(fate?.end === "picked" && fate.who === id) && this.fum?.who !== id) r.grab.t = 0.001;

    if (this.real) this.exchange(sim);

    // Players.
    this.outOfShot(sim);
    // (The team photo: they hold still for it.)
    if (this.group?.id === "photo" && this.group.of === sim) for (const q of this.group.spots) { const at = this.group.done.get(q.id), r = this.rigs.get(q.id); if (at !== undefined && r?.doing === q.move) r.seek(clamp(posed(this.over - at) / lengthOf(q.move as FootballMove), 0, 1)); }
    const party = !!sim.result?.td;
    const partySide = sim.result?.defTd ? "d" : "o";
    const steps = this.crowd(sim, dt, o.me);
    const star = coming && coming.left <= CATCH_LEAD ? coming.to : sim.ents.find((e) => sim.ball.held === e.id && this.rigs.get(e.id)?.grab && e.pose === "catch");
    const apart9 = this.apart(sim, dt);
    for (const e of sim.ents) {
      const rig = this.rigs.get(e.id);
      if (!rig) continue;
      rig.perks = sim.o.perks?.[e.id];
      const has = (sim.ball.held === e.id && !sim.ball.air) || (!!this.threw1?.has && this.threw1.passer.who === e.id);
      rig.throwsTo = this.threw1?.passer.who === e.id ? this.threw1.way : 0;
      // Two men locked up stand chest to chest, not inside each other: the sim's distances are life size and the
      // bodies are drawn bigger, so each is drawn a little back from the man he's on.
      let [ox, oy] = [0, 0];
      if (sim.phase !== "pre" && e.pose !== "down") {
        let bd = arcadeFootball() && rig.lock ? 2.2 : 1.5;
        for (const x of sim.ents) {
          if (x.side === e.side || x.pose === "down") continue;
          const [dx, dy] = [e.x - x.x, e.y - x.y];
          const d = Math.hypot(dx, dy);
          if (d >= bd) continue;
          bd = d;
          const big = e.pose === "block" || e.pose === "rush" || x.pose === "block";
          // (Arcade: a locked pair are drawn as close as pads let them, and no closer.)
          const tight = arcadeFootball() && rig.lock?.foe === x.id;
          const push = tight ? clamp((1.42 - d) * 0.5, -0.4, 0.75) : Math.max(0, (big ? 1.5 : 1.05) - d) * 0.5;
          const k = d > 0.05 ? push / d : 0;
          [ox, oy] = [dx * k, dy * k];
        }
      }
      // (Arcade: wide men need room, whichever side they are on. Going by where each really is, so nobody chases anybody.)
      if (arcadeFootball() && sim.phase !== "pre" && sim.phase !== "motion" && !rig.grounded && !(has && !sim.result)) {
        const [mx, my] = rig.base;
        for (const x of sim.ents) {
          const him = x === e ? undefined : this.rigs.get(x.id);
          if (!him?.real || rig.lock?.foe === x.id || (!sim.result && (x.side !== e.side || x.pose === "down" || sim.ball.held === x.id))) continue;
          const [hx, hy] = him.grounded ? him.spot : him.base;
          const [dx, dy] = [mx - hx, my - hy];
          const d = Math.hypot(dx, dy);
          const gap = him.grounded ? 1.5 : rig.big && him.big ? 1.75 : rig.big || him.big ? 1.5 : 1.2;
          if (d >= gap) continue;
          const push = (gap - d) * (him.grounded ? 0.9 : 0.5);
          if (d > 0.12) [ox, oy] = [ox + (dx / d) * push, oy + (dy / d) * push];
          else ox += (e.id > x.id ? 1 : -1) * push;
        }
        [ox, oy] = [clamp(ox, -1.3, 1.3), clamp(oy, -1.3, 1.3)];
      }
      // (Arcade: a pocket and not a wall. The outside men give ground, the middle holds, each pair rocks to and fro in its own time.
      // Both men of a pair move alike, so they stay locked; it is a yard at most, and only a picture.)
      if (arcadeFootball() && sim.phase === "live" && rig.lock) {
        const ol = e.side === "o" ? e : sim.byId.get(rig.lock.foe);
        if (ol?.role.startsWith("OL")) {
          const out = Math.abs(Number(ol.role[2] ?? 2) - 2);
          const seed = strHash(ol.id) % 97;
          oy -= smooth(sim.t / 1.4) * (out * 0.32 + 0.24 * Math.sin(o.clock * (1.5 + (seed % 5) * 0.16) + seed));
        }
      }
      // Nobody stands on top of (or between the camera and) the man making a catch: it's the one thing to look at.
      if (star && e !== star && e.pose !== "down" && !this.laid.has(e.id)) {
        const [dx, dy] = [e.x - star.x, e.y - star.y];
        const d = Math.hypot(dx, dy);
        // In front of him from where the camera sits.
        const front = (onD ? dy : -dy) > -0.3;
        const room = front ? 2.3 : 1.7;
        if (d < room) {
          const side = Math.abs(dx) > 0.15 ? Math.sign(dx) : e.id > star.id ? 1 : -1;
          if (front) ox = side * Math.max(0, 1.75 - Math.abs(dx));
          else [ox, oy] = d > 0.05 ? [(dx / d) * (room - d), (dy / d) * (room - d)] : [side * room, 0];
        }
      }
      // A man in motion runs behind his line, and the defender with him stays off it.
      if (sim.phase === "motion" && sim.mover && Math.abs(e.x - HALF) < 6.5) {
        if (e === sim.mover) oy = -1.7;
        else if (e.man === sim.mover.id) oy = 2;
      }
      // A rusher who has just beaten his blocker shows how he did it.
      if (e.side === "d" && e.free && !this.wasFree.has(e.id)) {
        this.wasFree.add(e.id);
        if (sim.phase === "live" && this.real) {
          if (!rig.doing) this.shed(sim, e, rig);
        } else if (sim.phase === "live" && !rig.act) rig.start("rush", 0.45, e.x >= sim.qb.x ? -1 : 1, this.style(e.id, "rush"));
      }
      if (this.real) {
        // Off a block on a run: the same.
        if (e.side === "d" && rig.blocked && !e.blk && e.stun <= 0 && sim.phase === "run" && !rig.doing) this.shed(sim, e, rig);
        rig.blocked = !!e.blk;
        const aims = !!o.aim && sim.phase === "live" && e === sim.qb;
        // (Free football has a quarterback of its own rules: passer.ts.)
        const thrower = (sim as { passer?: Passer | null }).passer;
        if (thrower?.who === e.id && sim.free) this.rushed(sim, rig, e, thrower), this.passing.step(rig, this.slipped8(sim, thrower, e), sim.t, dt, e, (id) => sim.byId.get(id), rig.about(e), this.when(sim, rig), 0, Math.hypot(e.vx, e.vy) > 2, e.vx, this.heatOn(sim).near);
        else if (this.threw1?.passer.who === e.id) this.passing.step(rig, this.threw1.passer, sim.t, dt, e, (id) => sim.byId.get(id), rig.about(e), this.when(sim, rig), this.threw1.way < 0 ? Math.PI : 0, Math.hypot(e.vx, e.vy) > 2), (this.wasPasser = e.id);
        else if (this.wasPasser === e.id) this.passing.rest(rig), (this.wasPasser = null);
        else if (e === sim.qb) (this.step9 = dt), this.pocket(sim, rig, aims);
        if (sim.free && thrower?.open.includes(e.id) && !rig.doing) rig.want = { kind: "wave", arm: e.x > sim.qb.x ? 0 : 1, x: 0, y: 0, z: 0, k: 1 };
        rig.aiming = aims;
        // (Going for a ball on the ground, he has nothing else on his mind.)
        if (this.fum?.who !== e.id || this.fum.is === "his") this.poise(sim, e, rig);
        this.hands(sim, e, rig, has);
      }
      if (this.real && e.side === "o" && !has && sim.phase === "live" && !sim.mirrorAct && /^(WR|SLOT|TE|RB)/.test(e.role)) this.corners(sim, e, rig);
      // A rusher the quarterback has slipped: the game holds him where he missed. He is drawn going on by, wide of him, and then back.
      if (arcadeFootball() && /^wh/.test(rig.doing) && sim.phase === "live") [ox, oy] = pastHim(e.x - sim.qb.x, e.y - sim.qb.y, rig.through, (this.rigs.get(sim.qb.id)?.slid ?? 1) < 0);
      // (Arcade: he has handed it off and the man is stopped right there: he gets out of the way.)
      if (e === sim.qb && this.lot(sim) && (sim.phase === "run" || sim.phase === "done")) {
        const him = sim.ents.find((m) => m.side === "o" && m !== e && /^(ly|tk|ko)/.test(this.rigs.get(m.id)?.doing ?? "")), at = him && this.rigs.get(him.id)!.hipsAt();
        if (at) ox = outOfTheWay(e.x - at.x, e.y - at.y, (this.clears ||= e.x >= at.x ? 1 : -1));
        else if (this.clears) ox = rig.off;
      } else if (e === sim.qb) this.clears = 0;
      const far9 = apart9?.get(e.id);
      if (far9) (ox += far9[0]), (oy += far9[1]);
      // (A new down: everybody is where it starts, nothing left over from the last one.)
      // (Out of the ring he is drawn where it says, at once: eased, one who runs at it would be a yard inside before he stopped.)
      rig.nudge(ox, oy, this.apartOf === sim || !arcadeFootball() ? (this.ring9 && far9 && (far9[0] || far9[1]) ? dt * 4 : dt) : 1, steps?.get(e.id));
      rig.lean2(this.leans.get(e.id));
      rig.airy = !!sim.free;
      // (Only the thumb's own man: the computer's changes his mind all the time, and turned as sharply he would twitch.)
      rig.taut = sim.free && (sim as { me?: { id: string } }).me?.id === e.id ? LOOKS[feelOf(sim)] : null;
      // (The run is over, no thumb waits for his body any more: he turns as in B, whichever tight feel it is.)
      if (rig.taut && (sim as { carry?: { over?: unknown } | null }).carry?.over) rig.taut = LOOKS.B;
      flatOut(!!sim.free);
      rig.owes = NOTHING_OWED;
      if (sim.free) this.airborne(sim, e, rig, dt);
      else {
        const to = this.eyes5(sim, e, rig, has);
        rig.up = 0;
        // (The quarterback's look was settled in `pocket` a moment ago.)
        if (to || !(e === sim.qb && this.lotEyes)) rig.toBall = to;
      }
      rig.update(e, sim, dt, o.clock, has, party && e.side === partySide && !this.real, this.laid.has(e.id));
    }
    this.apartOf = sim;
    if (arcadeFootball() && this.real) this.stepAside(sim, dt, cut);
    this.linePads(sim, dt);

    // Ball.
    const b = sim.ball;
    let size = 1;
    this.spin += dt * 26;
    let holder = b.held && !b.air ? this.rigs.get(b.held) : this.threw1?.has ? this.rigs.get(this.threw1.passer.who) : undefined;
    if (this.away >= 0 && holder && (this.away += dt) > 0.13 && !this.freed) {
      // Out of bounds, over everybody.
      this.freed = true;
      this.loose = { p: holder.hand.clone(), v: new THREE.Vector3(b.x > HALF ? 19 : -19, 9, -9) };
    }
    if (holder?.doing === "clSpike" && holder.through > (arcadeFootball() ? 0.33 : 0.36) && !this.freed) {
      this.freed = true;
      this.loose = { p: holder.hand.clone(), v: new THREE.Vector3(Math.sin(holder.heading) * 3, -17, -Math.cos(holder.heading) * 3) };
    }
    if (this.freed) holder = undefined;
    if (this.fum) holder = this.fum.is === "his" ? this.rigs.get(this.fum.who) : undefined;
    const kicker = this.real && !sim.byId.has("H") ? this.rigs.get("K") : undefined;
    // (Once it has flown it is the ball's own affair, also when it comes down.)
    if (b.air && this.byHand) (this.offFoot = this.ball.position.y), (this.byHand = null);
    if (!b.air) this.offFoot = 0;
    const foot = this.byHand ? this.rigs.get("K") : undefined;
    if (foot) {
      this.beforeFoot(dt, foot);
      size = HELD;
      this.ballShadow.visible = false;
    } else if (kicker && !b.air && !b.held && sim.phase !== ("air" as PlaySim["phase"])) {
      // A punter has it in his hands, then lets it down on to his foot.
      if (this.punt >= 0) this.punt += dt;
      const u = clamp(this.punt / 0.22, 0, 1);
      if (this.punt < 0) this.dropped.copy(kicker.hands);
      this.ball.position.lerpVectors(this.dropped, _b1.set(b.x - HALF, 0.8, -b.y), u);
      this.ball.position.y = this.dropped.y + (0.8 - this.dropped.y) * u * u;
      this.ball.rotation.set(0.2, kicker.root.rotation.y, 0);
      size = HELD;
      this.ballShadow.visible = false;
    } else if (holder && ((sim.phase !== "pre" && sim.phase !== "motion") || this.threw1?.has)) {
      // Caught in his hands first, then brought in.
      holder.inward(this.ball.position);
      // (Free football: out of the air and in to his chest, as his hands bring it.)
      if (sim.free) this.airMen.get(b.held!)?.settle(holder);
      const his = sim.free && this.airMen.get(b.held!)?.ball();
      if (his) this.ball.position.set(...his);
      if (this.real) this.ball.quaternion.slerp(holder.ballTurn, 1 - Math.exp(-dt * 22));
      else this.ball.rotation.set(0.3, holder.root.rotation.y, 0);
      size = this.real ? HELD : 1;
      // (Free football: big as it came, it is still there to be seen in his gloves.)
      if (sim.free) size += (INHAND - size) * smooth(this.airMen.get(b.held!)?.fresh ?? 0);
      const h = this.hop;
      if (h) {
        // On its way from one pair of hands to another.
        h.t += dt;
        const u = smooth(h.t / h.dur);
        const y = this.ball.position.y;
        this.ball.position.lerpVectors(h.from, _b1.copy(this.ball.position), u);
        this.ball.position.y = h.from.y + (y - h.from.y) * u + Math.sin(u * Math.PI) * h.up * PS;
        if (u >= 1) this.hop = null;
      }
      this.ballShadow.visible = false;
    } else if (sim.free?.ball && !b.held && sim.phase !== "pre") {
      // Free football: the ball is where it is, at the height it is.
      // (Half as big again while it is up, so that the eye keeps it.)
      size = sim.free.dead ? 1 : 1.5;
      const f = sim.free.ball, flat = Math.hypot(f.vx, f.vy);
      this.loose = this.hop = null;
      this.fum = this.meet = null;
      // (The last bit of its way into the hands that will have it: air-men.ts.)
      for (const [id, a] of this.airMen) if (this.rigs.has(id)) a.settle(this.rigs.get(id)!);
      const seen = this.airBall.step(sim.free, this.airMen.values(), dt, this.stepPast, this.threw1 && !this.threw1.has && this.threw1.passer.does !== "threw" ? (this.rigs.get(this.threw1.passer.who)?.hand.toArray() as [number, number, number] | undefined) : undefined)!;
      if (!sim.free.dead) size = 1.5 - (1.5 - INHAND) * this.airBall.k;
      this.ball.position.set(seen[0], Math.max(0.17 * PS, seen[1]), seen[2]);
      if (!sim.free.dead || this.leaves9.ball !== f) size = HELD + (size - HELD) * this.leaving(sim, dt);
      this.ball.rotation.order = "YXZ";
      this.ball.rotation.set(Math.atan2(f.vz, Math.max(2, flat)) * 0.8, -Math.atan2(f.vx, f.vy), this.spin);
      this.ballShadow.visible = true;
      const ah = sim.free.dead ? 0 : this.stepPast;
      this.ballShadow.position.set(f.x + f.vx * ah - HALF, 0.04, -(f.y + f.vy * ah));
      const wide = 0.9 + Math.min(1.4, f.z * 0.1);
      this.ballShadow.scale.set(wide, wide, 1);
    } else if (this.fum) {
      this.bounce();
      this.ball.rotation.set(this.spin * 0.4 * clamp(1.4 - this.fum.t, 0, 1), this.ball.rotation.y, 0.4);
      this.ballShadow.visible = true;
      this.ballShadow.position.set(this.ball.position.x, 0.04, this.ball.position.z);
      this.ballShadow.scale.set(0.8, 0.8, 1);
    } else if (b.air) {
      const a = b.air;
      this.loose = this.hop = null;
      this.fum = this.meet = null;
      this.lastBall.set((a.x1 - a.x0) / a.dur, -3, -(a.y1 - a.y0) / a.dur);
      const zh = 1.6 * PS * 0.75 + b.z * 1.15;
      this.ball.position.set(b.x - HALF, this.offFoot ? zh - (1.6 * PS * 0.75 - this.offFoot) * (1 - smooth(a.t / 0.5)) : zh, -b.y);
      if (this.offFoot) size = HELD + (1 - HELD) * smooth(a.t / 0.4);
      // The last few feet it comes into his hands, wherever he has got them to.
      const mitts = fate ? (fate.end === "missed" ? undefined : this.rigs.get(fate.who ?? fate.to)) : coming && coming.left < 0.2 ? this.rigs.get(coming.to.id) : undefined;
      // (Until it leaves his hand it is in it; from there on it is one flight.)
      const thrower = this.rigs.get(sim.qb.id);
      const free = !fate || !thrower || !(thrower.act?.kind === "throw" || thrower.doing.startsWith("th")) || a.t > letGo(a.dur);
      if (fate && (!this.flight || this.flight.air !== a || !free)) this.flight = { air: a, from: (!free ? thrower!.hand : this.ball.position).clone(), at: a.t, to: new THREE.Vector3(), sure: false, all: 0, seen: new THREE.Vector3(), by: new THREE.Vector3(), was: new THREE.Vector3() };
      if (fate) this.fly(sim, fate, mitts, dt);
      else if (mitts && mitts.hands.distanceTo(this.ball.position) < 5) this.ball.position.lerp(mitts.hands, smooth(1 - coming!.left / 0.2));
      const k = clamp(a.t / a.dur, 0, 1);
      // Nose along the flight path: up on the way out, down on the way in.
      const yaw = Math.atan2(a.x1 - a.x0, a.y1 - a.y0);
      const climb = (1 - 2 * k) * Math.min(0.9, (a.peak * 2.3) / Math.max(4, Math.hypot(a.x1 - a.x0, a.y1 - a.y0)));
      this.ball.rotation.order = "YXZ";
      this.ball.rotation.set(climb, -yaw, this.spin);
      if (this.real) {
        // It is still in his hand until his arm comes through, then away.
        const arm = this.rigs.get(sim.qb.id);
        const out = letGo(a.dur);
        if ((arm?.act?.kind === "throw" || arm?.doing.startsWith("th")) && a.t < out * 2.2) {
          const u = smooth((a.t - out) / (out * 1.2));
          if (!fate) this.ball.position.lerpVectors(arm.hand, _b1.copy(this.ball.position), u);
          this.ball.quaternion.slerp(arm.ballTurn, 1 - u);
          size = HELD + (1 - HELD) * u;
        } else if (mitts) size = 1 - (1 - HELD) * smooth(1 - (fate ? fate.left : coming!.left) / 0.2);
      }
      this.ballShadow.visible = true;
      this.ballShadow.position.set(fate ? this.ball.position.x : b.x - HALF, 0.04, fate ? this.ball.position.z : -b.y);
      const s = 0.9 + Math.min(1.2, b.z * 0.08);
      this.ballShadow.scale.set(s, s, 1);
    } else if (this.loose) {
      // Not caught: it pops off his hands, or carries on past him, and bounces.
      const l = this.loose;
      l.v.y -= 20 * dt;
      l.p.addScaledVector(l.v, dt);
      if (l.p.y < 0.2) {
        l.p.y = 0.2;
        l.v.y = Math.abs(l.v.y) > 1.5 ? Math.abs(l.v.y) * 0.45 : 0;
        l.v.x *= 0.6;
        l.v.z *= 0.6;
      }
      this.ball.position.copy(l.p);
      this.ball.rotation.set(this.spin * 0.5 * Math.min(1, l.v.length() / 6), this.ball.rotation.y, 0);
      this.ballShadow.visible = true;
      this.ballShadow.position.set(l.p.x, 0.04, l.p.z);
      this.ballShadow.scale.set(0.8, 0.8, 1);
    } else {
      // On the ground: at the spot before the snap, or loose.
      this.ball.position.set(b.x - HALF, 0.17 * PS, -b.y);
      this.ball.rotation.set(0, 0, 0);
      this.ballShadow.visible = true;
      this.ballShadow.position.set(b.x - HALF, 0.04, -b.y);
      this.ballShadow.scale.set(0.8, 0.8, 1);
      // (On its way back to the quarterback of free football: off the grass and into his hands.)
      const q9 = sim.free && (sim as { passer?: Passer | null }).passer, to9 = q9 && q9.does === "snap" ? this.rigs.get(q9.who) : undefined;
      if (to9 && q9) {
        const u = clamp((sim.t - q9.since) / SNAPS, 0, 1);
        this.ball.position.lerp(to9.hand, u);
        this.ball.position.y += Math.sin(u * Math.PI) * 0.35;
        this.ball.rotation.set(-this.spin * 0.4, 0, 0);
        this.ballShadow.position.set(this.ball.position.x, 0.04, this.ball.position.z);
        size = 1 - (1 - HELD) * u;
      }
    }

    if (sim.free && LOOKS[feelOf(sim)]) this.homes(b.held ?? null, o.wall ?? dt, dt, Math.hypot(sim.free.ball?.vx ?? 0, sim.free.ball?.vy ?? 0, sim.free.ball?.vz ?? 0));
    else this.homing = null;
    this.ball.scale.setScalar(PS * 0.98 * size);
    if (o.kickBall) {
      this.ball.scale.multiplyScalar(1 + o.kickBall);
      const at = this.ball.position, was = this.kickTail ?? at.clone();
      for (let i = 1; i <= 24; i++) this.sparks.emit(was.x + ((at.x - was.x) * ((i % 12) + 1)) / 12, was.y + ((at.y - was.y) * ((i % 12) + 1)) / 12 + (i > 12 ? 0.07 : -0.07), was.z + ((at.z - was.z) * ((i % 12) + 1)) / 12, 0, 0, 0, i > 12 ? 0xffd24a : 0xfff3b0, 0.42, 0);
      this.kickTail = (this.kickTail ?? new THREE.Vector3()).copy(at);
    } else this.kickTail = null;
    // (Pressed together in his hands for a moment as he takes it: free football.)
    if (o.squeeze) this.ball.scale.multiply(_b1.set(1 + 0.22 * o.squeeze, 1 + 0.22 * o.squeeze, 1 - 0.26 * o.squeeze));

    // Paint on the grass.
    const rb = this.ribbons;
    if (this.arena) this.arena.begin(o.clock);
    else rb.begin();
    this.ringN = 0;
    // The broadcast lines: a bright core with a soft glow either side.
    const tv = (y: number, col: number) => {
      if (this.arena) return this.arena.ribbons.across(y, col);
      rb.seg(0, y, FIELD_W, y, 1.5, col, 0.1);
      rb.seg(0, y, FIELD_W, y, 0.8, col, 0.22);
      rb.seg(0, y, FIELD_W, y, 0.3, col, 0.95);
    };
    tv(0, 0x4aa3ff);
    if (o.toGo > 0 && sim.o.los + o.toGo < 100) tv(o.toGo, 0xffd21f);
    const pre = sim.phase === "pre";
    // (Receiver against corner: nothing drawn over the two of them. He goes where he wins.)
    if (pre && !onD && !o.plain && !sim.oo) this.routes(sim);
    // Which of them is his: a ring under that man, until the two of them meet.
    if (sim.oo && !onD && !o.plain && (pre || sim.phase === "motion" || (sim.phase === "live" && !sim.oo.line))) {
      const foe = sim.byId.get(sim.oo.foe);
      if (foe) this.ring(foe.x, foe.y, 1.35, 0xff5a4a, 0.9);
    }
    const me = onD && sim.userDef ? sim.byId.get(sim.userDef) : undefined;
    if (me && (pre || sim.phase === "motion" || sim.phase === "live")) {
      // Your job on defense: the man you have, or the zone you own.
      const man = me.man ? sim.byId.get(me.man) : sim.rushes(me) ? sim.qb : undefined;
      const zone = sim.zoneOf(me);
      if (man) {
        rb.path([[me.x, me.y], [man.x, man.y]], 0.22, 0x78c8ff, 0.9, 0.8);
        this.ring(man.x, man.y, 1.9, 0x78c8ff, 0.9);
      } else if (zone) {
        this.ring(zone[0], zone[1], zone[2] ? 5.5 : 4.5, 0x78c8ff, 0.75);
        this.ring(zone[0], zone[1], zone[2] ? 5.2 : 4.2, 0x78c8ff, 0.12, true);
      }
    }
    if (o.me) this.you = o.me;
    if (o.me && !sim.result) this.careerMarks(sim, o.me, o.clock);
    this.marked(sim, this.markedOf !== sim, dt);
    this.markedOf = sim;
    // The lane he sees (his Vision), as light on the grass.
    const way = o.me && !sim.result && !sim.holeOn && !(sim.gap?.said && sim.t - sim.gap.said.at < 0.5) && arcadeFootball() && this.real ? (sim.lane?.path ?? null) : null;
    if (way && !this.laneLight) this.scene.add((this.laneLight = new LaneLight()).mesh);
    this.laneLight?.tick(way, (o.me && this.rigs.get(o.me)?.spot) || null, HALF, dt, sim.o.take?.what === "daylight");
    // Open / contested / covered under each receiver while the quarterback has it.
    if (sim.phase === "live" && !onD && !sim.free) {
      for (const r of sim.targets) {
        // (Career, as a receiver: only his own ring. Whether the others are open is the quarterback's business.)
        if (o.me && o.me !== sim.qb.id && r.id !== o.me) continue;
        const ring = sim.rings[r.id] ?? 1;
        // (The passer's windows: a man who has just won his cut. The ring bursts out for a beat and stays full while it is open.)
        const won = ring === 2 ? sim.field?.cuts.get(r.id) : undefined;
        const pop = won ? Math.max(0, 1 - (sim.t - won.at) / 0.3) : 0;
        const R = 1.9 + (ring === 2 ? Math.sin(o.clock * 7) * 0.12 : 0) + (won ? 0.5 + pop * 1.6 : 0);
        if (won) this.ring(r.x, r.y, R + 0.7 + pop, 0xffffff, 0.5 + pop * 0.45);
        if (ring === 2) this.ring(r.x, r.y, R * 0.95, RING_COL[ring], won ? 0.5 : 0.28, true);
        this.ring(r.x, r.y, R, RING_COL[ring], ring === 0 ? 0.6 : 0.95);
      }
    }
    // Where the ball is coming down.
    if (b.air) {
      const k = 1 - clamp(b.air.t / b.air.dur, 0, 1);
      if (onD) this.ring(b.air.x1, b.air.y1, 1.0 + k * 1.2, 0xffffff, 0.9);
      else {
        // The catch: a gold target where the ball comes down and a white ring closing onto it. Tap as they meet.
        const left = Math.max(0, b.air.dur - b.air.t);
        // (Receiver against corner: green is the moment itself, not the half second before it.)
        const now = left <= (sim.oo?.me === b.air.to ? 0.22 : 0.5);
        this.ring(b.air.x1, b.air.y1, 1.6, now ? 0x3ddc84 : 0xffd21f, 1);
        this.ring(b.air.x1, b.air.y1, 1.5, now ? 0x3ddc84 : 0xffd21f, now ? 0.45 : 0.15, true);
        this.ring(b.air.x1, b.air.y1, 1.6 + left * 4.2, 0xffffff, 0.95);
      }
      if (onD) {
        const mine = !!sim.oo?.guard && sim.oo.me === b.air.to, now = mine && b.air.dur - b.air.t <= 0.16, col = now ? 0x3ddc84 : 0xffd21f;
        this.ring(b.air.x1, b.air.y1, 2.3 + k * 2.2, col, 0.95);
        this.ring(b.air.x1, b.air.y1, 2.2 + k * 2.2, col, now ? 0.45 : 0.18, true);
        if (me) rb.path([[me.x, me.y], [b.air.x1, b.air.y1]], 0.22, 0xffd21f, 0.9, 0.8);
      }
    }
    // On defense: the man with the ball is the target.
    const bc = onD && !sim.result && sim.phase !== "ret" ? sim.carrier() : undefined;
    if (bc) {
      this.ring(bc.x, bc.y, 1.9 + Math.sin(o.clock * 9) * 0.15, 0xff5a4a, 0.95);
      if (me) rb.path([[me.x, me.y], [bc.x, bc.y]], 0.2, 0xff5a4a, 0.8, 0.8);
    }
    // Who you're controlling.
    // Career: where to plant and cut. A gold mark on the grass and a ring that closes on it; green = press now.
    if (o.cut && o.cut.eta < 1.6) {
      const go = o.cut.eta <= CUT_GOOD;
      this.ring(o.cut.x, o.cut.y, 0.9, go ? 0x3ddc84 : 0xffd21f, 1);
      this.ring(o.cut.x, o.cut.y, 0.8, go ? 0x3ddc84 : 0xffd21f, 0.3, true);
      this.ring(o.cut.x, o.cut.y, 0.9 + o.cut.eta * 3.2, 0xffffff, 0.9);
    }
    const own = o.me && sim.phase !== "done" ? sim.byId.get(o.me) : undefined;
    const mine = own && own.side === "o" ? own : onD ? (sim.phase === "done" ? undefined : (me ?? (sim.free ? own : undefined))) : sim.phase === "live" ? sim.qb : sim.phase === "run" || sim.phase === "ret" ? sim.carrier() : undefined;
    // (The practice has no defender of the game's own: he is the one the thumb is on.)
    // (Not while he jogs off between plays: the ring would run ahead of him.)
    if (mine && !o.star && !o.noRing && !this.byHand && !(o.plain && mine === own && sim.phase === "pre" && own.pose === "run")) {
      // (Brought down after a catch he goes on with the man who has him, and his ring with him: run-after.ts.)
      const own1 = this.rigs.get(mine.id), r = sim.free && /^(ly|tk|ov|mo|up)/.test(own1?.doing ?? "") ? own1!.onGrass() : null, [mx, my] = own1?.owes ?? NOTHING_OWED;
      // (He gets up and runs on from where he is seen: the ring goes with him, it doesn't jump over to where the rules have him.)
      const by = this.ringBy, to = r ? [r.x - mine.x - mx, r.y - mine.y - my] : own1 && sim.free && Math.hypot(...by) > 0.05 ? [own1.spot[0] - mine.x - mx, own1.spot[1] - mine.y - my] : [0, 0], q = this.ringOf === mine.id && Math.hypot(to[0]! - by[0], to[1]! - by[1]) < 6 ? 1 - Math.exp(-Math.min(o.wall ?? 1 / 60, 0.1) * 12) : 1;
      this.ringOf = mine.id;
      by[0] += (to[0]! - by[0]) * q;
      by[1] += (to[1]! - by[1]) * q;
      const at = { x: mine.x + mx + by[0], y: mine.y + my + by[1] };
      this.ring(at.x, at.y, 1.5, onD ? 0x5ad1ff : 0xffffff, 0.95);
      this.ring(at.x, at.y, 1.4, onD ? 0x5ad1ff : 0xffffff, 0.16, true);
    }
    this.paintUnder(own, o.under, o.clock, dt);
    const duel = !!sim.oo && !sim.result && (sim.phase === "pre" || sim.phase === "live" || (sim.phase === "air" && sim.ball.air?.to === sim.oo.me));
    // (The back at the hole: nobody between the camera and him either, his own passer first.)
    const hole = !duel && !o.star && !!sim.gap && !sim.result && sim.phase === "run" && sim.gap.from >= 0 && (!sim.gap.said || sim.t - sim.gap.said.at < 0.6);
    if (hole) this.clear(sim.gap!.me, sim.gap!.foe);
    else this.clear(o.star ? o.me : duel ? sim.oo!.me : undefined, duel && !o.star ? sim.oo!.foe : undefined, duel && !o.star && b.air && b.air.to === sim.oo!.me ? [b.air.x1, b.air.y1] : undefined);
    if (o.me) this.comesOn(sim, o.me, o.plain && !o.star ? undefined : o.comes, !!o.star);
    // Stars: a thin gold ring at their feet.
    if (sim.phase !== "done" && !sim.free) for (const e of sim.ents) if (e.ab && !(o.under && e.id === o.me)) this.ring(e.x, e.y, 1.22, 0xffd21f, 0.7);
    // The slingshot's landing spot.
    if (o.aim && sim.phase === "live") {
      const lob = o.aim.kind !== "bullet";
      // Free aim: the ring is the size of a perfect throw. Put it where he will be.
      const rr = o.aim.free ? freeWindow(o.aim.y) : (o.aim.on ? 0.9 : 1.1) + (1 - o.aim.settle) * (o.aim.on ? 0.7 : 1.6);
      this.ring(o.aim.x, o.aim.y, rr, lob ? 0xffffff : 0xffd640, 0.95);
      this.ring(o.aim.x, o.aim.y, rr * 0.92, lob ? 0xffffff : 0xffd640, 0.2, true);
      const on = o.aim.on ? sim.byId.get(o.aim.on) : undefined;
      if (on) this.ring(on.x, on.y, 2.4, 0xffffff, 1);
    }
    // Shockwaves from hits.
    this.waves = this.waves.filter((wv) => (wv.t += dt) < 0.5);
    for (const wv of this.waves) this.ring(wv.x, wv.y, 0.8 + wv.t * 14, wv.col, (1 - wv.t / 0.5) * 0.8);
    // Arrows marching along the line to gain, pointing the way you're going.
    if (o.toGo > 0 && sim.o.los + o.toGo < 100 && sim.phase !== "done") {
      for (let x = 1.5 + ((o.clock * 2.2) % 4); x < FIELD_W - 1; x += 4) rb.arrow(x, o.toGo - 0.9, x, o.toGo + 0.2, 0.7, 0xffd21f, 0.5);
    }
    this.takeMarks(sim, o.clock);
    for (let i = this.ringN; i < this.rings.length; i++) (this.rings[i] as THREE.Mesh).visible = false;
    if (this.arena) this.arena.end();
    else rb.end();

    // Effects in the air: the ball's glow, sparks, fireworks.
    this.takeTail(sim, o.clock);
    // (Receiver against corner: that ball has a light and a tail of its own, duel-hud.ts.)
    if (b.air && sim.o.take?.what !== "rocket" && b.air.to !== sim.oo?.me && (!arcadeFootball() || b.air.t > letGo(b.air.dur) * 1.4)) this.sparks.emit(b.x - HALF + (hash(Math.floor(o.clock * 240), 3) - 0.5) * 0.2, this.ball.position.y, -b.y, 0, 0, 0, b.air.place === 2 ? 0xffd21f : b.air.kind === "bullet" ? 0xffc84a : 0xcfe4ff, b.air.place === 2 ? 0.5 : 0.32, 0);
    const run = (sim.phase === "run" || sim.phase === "ret") && !sim.result ? sim.carrier() : undefined;
    if (run && this.arena) this.arena.runner(run.x, run.y, Math.hypot(run.vx, run.vy), dt);
    else if (run && Math.hypot(run.vx, run.vy) > 6.4 && hash(Math.floor(o.clock * 60), 9) > 0.45) this.sparks.emit(run.x - HALF, 0.4, -run.y, 0, 0.6, 0, 0xffffff, 0.3, 0);
    if (this.show) {
      const sh = this.show;
      sh.t += dt;
      // Fireworks over the stands and pyro at the back of the end zone, for four seconds.
      while (sh.n < sh.t * 3.2 && sh.n < 13) {
        const k = sh.n++;
        const fx = (hash(k, 71) - 0.5) * 90;
        // All round the bowl, so whichever way the camera is facing there are some in the sky.
        const fz = -sh.y + (k % 2 ? 1 : -1) * (34 + hash(k, 13) * 30);
        const col = [this.flashColor.getHex(), 0xffd21f, 0xffffff, 0xff5a4a][k % 4] as number;
        this.sparks.burst(fx, 44 + hash(k, 5) * 22, fz, 70, 26, col, 1.5, 9);
      }
      if (sh.t < 2.6) for (const px of [-HALF + 2, HALF - 2]) for (let i = 0; i < 2; i++) this.sparks.emit(px, 0.5, -sh.y - 4, (hash(sh.n + i, sh.t * 90) - 0.5) * 3, 17 + hash(i, sh.t * 60) * 9, (hash(i + 5, sh.t * 70) - 0.5) * 3, i ? 0xffd21f : 0xfff3c0, 0.75, 16);
      if (sh.t > 4.6) this.show = null;
    }
    // Heating up: a star whose ability just fired.
    for (const [id, left] of this.hot) {
      const e = sim.byId.get(id);
      if (!e || left <= 0) {
        this.hot.delete(id);
        continue;
      }
      this.hot.set(id, left - dt);
      // A few gold sparks off his feet as he goes: enough to notice, not enough to hide him.
      if (hash(Math.floor(o.clock * 60), 17) > 0.35) {
        const a = hash(Math.floor(o.clock * 120), 91) * Math.PI * 2;
        this.sparks.emit(e.x - HALF + Math.cos(a) * 0.45, 0.15, -e.y + Math.sin(a) * 0.45, Math.cos(a) * 0.8, 2.6, Math.sin(a) * 0.8, 0xffc53a, 0.42, 6);
      }
    }
    // Phone flashes twinkling round the bowl all night, and a wave of them when something happens.
    const tw = 0.25 + this.hype * 2.2;
    for (let i = 0; i < 3; i++) {
      if (hash(Math.floor(o.clock * 60) + i * 17, 23) > tw * 0.35) continue;
      const t = hash(Math.floor(o.clock * 60), i + 31);
      const up = 4 + hash(Math.floor(o.clock * 60), i + 57) * 40;
      const sideX = (hash(Math.floor(o.clock * 60), i + 5) > 0.5 ? 1 : -1) * (HALF + 12 + up * 1.05);
      const endOn = hash(Math.floor(o.clock * 60), i + 77) > 0.7;
      const absY = -30 + t * 160;
      if (endOn) this.sparks.emit((t - 0.5) * 90, up, -(sim.o.los > 50 ? -22 - up : 122 + up) + sim.o.los, 0, 0, 0, 0xffffff, 0.14, 0);
      else this.sparks.emit(sideX, up, -(absY - sim.o.los), 0, 0, 0, 0xffffff, 0.14, 0);
    }
    this.sparks.step(dt);
    // The lights jump on a score or a turnover, then settle.
    this.flash = Math.max(0, this.flash - dt * 1.1);
    this.hemi.intensity = 0.62 + this.flash * 1.4;
    this.hemi.color.setHex(0xcfdcff).lerp(this.flashColor, this.flash * 0.7);
    this.rimLight.target.position.set(this.cam.fx - HALF, 1, -this.cam.fy);
    this.rimLight.position.set(this.cam.fx - HALF + 14, 26, -(this.cam.fy + this.cam.side * 46));

    if (this.arena) {
      // Past the line (never while he is picking his hole), nobody hides the man with the ball.
      const c = (sim.phase === "run" || sim.phase === "ret" || sim.phase === "done") && sim.ball.held ? this.rigs.get(sim.ball.held) : undefined;
      // (Once it is over only for a moment: the men who come running to him are not to be looked through.)
      const on = c && this.real && !sim.result?.td && !(sim.phase === "done" && this.over > 0.8) && (sim.phase !== "run" || (sim.byId.get(sim.ball.held!)?.y ?? 0) > 1.5);
      this.arena.pile = on && sim.phase === "done" ? 2.6 : 0;
      // Cold evenings: one man's breath at a time, before the snap.
      if (this.arena.cold && this.real && sim.phase === "pre" && Math.floor(o.clock * 9) !== Math.floor((o.clock - dt) * 9)) {
        const all = [...this.rigs.values()];
        this.arena.breathe(all[Math.floor(o.clock * 9) % all.length]!.headTop(_b1));
      }
      this.arena.corners?.(this.camera, !!sim.result, o.out); // (A Park field of its own has none.)
      this.arena.seeThrough(this.rigGroup);
      // (A cut to one man: nothing of the last play is still being seen through.)
      // (Nor the men who have him: the ones of the same hit, and a free man who is right on top of him.)
      const does = on ? c.doing : "";
      const free = on && !/^(tk|ly|ko|sack)/.test(does) ? sim.ents.filter((e) => e.side !== sim.byId.get(sim.ball.held!)?.side && !e.blk && e.stun <= 0).map((e) => this.rigs.get(e.id)) : [];
      const hit = !on ? [] : [...this.rigs.values()].filter((r) => r !== c && ((/^(tk|ly|ko|sack|rbDrag)/.test(does) && r.doing.length === does.length + 1 && r.doing.startsWith(does) && /[bcd]$/.test(r.doing) && Math.hypot(r.spot[0] - c.spot[0], r.spot[1] - c.spot[1]) < 5) || (free.includes(r) && Math.hypot(r.spot[0] - c.spot[0], r.spot[1] - c.spot[1]) < 1.6))).map((r) => r.root);
      this.arena.watch(on ? c.root : null, on ? c.chest(_b1) : null, on ? c.headTop(_b2).y : 0, this.camera, o.star ? 9 : dt, hit);
    }
    this.arena?.shine({ sun: this.sun, hemi: this.hemi, rim: this.rimLight }, this.scene, this.flash, this.flashColor);
    // (The shot after a score can look back at him: the back light then stands behind the lens, so it is turned down or it burns white cloth flat.)
    if (arcadeFootball() && sim.result?.td && this.camera.getWorldDirection(_b1).z * this.cam.side > 0) this.rimLight.intensity *= 0.45;

    // Close-ups only (the shot after a score, or a camera right on top of a man): the lens settles on him.
    // Never while somebody plays: from the line-up to the whistle everything is sharp, however close the camera stands (a man he has
    // to read may be the one farther away, as in receiver against corner). Only once the play is over.
    const tight = !duel && !!sim.result && ((c.lookUp > 1 && c.height < 3.4) || c.back < 6.5);
    this.near = ease(this.near, tight ? 1 : 0, dt * 3);
    const man = b.held ? this.rigs.get(b.held)?.root.position : undefined;
    const focus = { at: _b1.copy(man ?? this.ball.position).setY(1.8).sub(this.camera.position).dot(this.camera.getWorldDirection(_b2)), k: this.near };
    // The arcade players' paint takes a phone seconds to build, and built by the picture that first shows it the whole
    // page stood still. So it is built off the frame, and what isn't built yet is not drawn: see aheadOf().
    // (Hems, sleeves and long hair: when everybody is where this picture has him.)
    if (this.lags) for (const r of this.rigs.values()) r.sways(dt, cut);
    this.offTheLens(sim);
    const late = this.ahead && arcadeFootball() ? this.aheadOf(sim) : this.late;
    // (Nothing more is asked of the chip while the first picture is on its way through it.)
    this.blank = !late || this.settling;
    if (!late || this.settling) return;
    for (const o of late) o.visible = false;
    if (this.tier.shadow && this.drawn++ % this.tier.every === 0) this.renderer.shadowMap.needsUpdate = true;
    this.look.render(this.scene, this.camera, focus, 1.2, (this.arena?.glow ?? 1) * (0.6 + this.flash * 0.5 + this.hype * 0.15), o.clock);
    for (const o of late) o.visible = true;
    late.length = 0;
    if (this.ahead && !this.seen && arcadeFootball()) {
      this.settling = true;
      const mine = this.screen;
      void chipDone(this.renderer.getContext() as WebGL2RenderingContext).then(() => void (mine === this.screen && ((this.settling = false), (this.seen = true), keepStage(true), startUp()))); // (Whichever screen shows the field first: the scene in front of it hears it here.)
    }
  }

  /** Career: what the man he is playing needs to see on the grass. His route, his block, the quarterback's eyes, the end he reads. */
  /** What a defender's takeover lets him see (takes/def.ts): the run's way at the snap, run or pass and which side, one man's route, where the ball comes down. */
  private foretells(sim: PlaySim, id: string, clock: number) {
    const t = sim.o.take, rb = this.ribbons, play = sim.o.play, e = sim.byId.get(id);
    if (!t || t.by !== id || !e) return;
    const pre = sim.phase === "pre" || sim.phase === "motion", run = play.run, back = sim.runner ?? sim.ents.find((x) => x.side === "o" && x.role === "RB");
    // (A fake shows what it is meant to show: a run up the middle.)
    const way: [number, number] | null = run ? [run.aim[0], run.aim[1]] : play.pa && back ? [back.x, 3] : null;
    if (t.what === "downhill" && way && back && !pre && sim.t < 1.1 && (sim.phase === "run" || sim.phase === "live")) rb.path([[back.x, Math.min(back.y, 0)], way, [way[0], way[1] + 4]], 0.9, 0xffc933, 0.55, 0.5);
    if (t.what === "sawit" && pre) {
      // (Toward him: up the middle or around a side; a pass is blue and goes deep.)
      const y = 1.4 + Math.sin(clock * 5) * 0.15, side = way && Math.abs(way[0] - sim.qb.sx) >= 2 ? Math.sign(way[0] - sim.qb.sx) : 0, x = sim.qb.sx, col = way ? 0xffc933 : 0x7fd4ff;
      const to: [number, number] = way ? (side ? [x + side * 7, y + 2.6] : [x, y + 5]) : [x, y + 10], from: [number, number] = [x + side * 1.5, y];
      rb.path([from, to], 0.75, col, 0.85);
      rb.arrow(from[0], from[1], to[0] + (to[0] - from[0]) * 0.12, to[1] + (to[1] - from[1]) * 0.12, 2.1, col, 0.95);
    }
    if (t.what === "knows" && pre) {
      // One of them, the one lined up nearest to him. (Not the back: his way is hidden behind the line.)
      const one = sim.targets.filter((r) => r.role !== "RB" && sim.guide(r).length > 1).sort((a, b) => Math.abs(a.x - e.x) - Math.abs(b.x - e.x))[0], g = one ? sim.guide(one) : [];
      if (one && g.length > 1) {
        const [a, b] = [g[g.length - 2]!, g[g.length - 1]!];
        rb.path(g, 0.5, 0xffc933, 0.9);
        rb.arrow(a[0], a[1], b[0], b[1], 1.6, 0xffc933, 0.95);
        this.ring(one.x, one.y, 1.3, 0xffc933, 0.9);
      }
    }
    // (Where the ball comes down everybody sees once it is in the air. He sees where it would, while the passer still has it.)
    const at = t.what === "sees" ? sim.mightLand() : null;
    if (at) {
      this.ring(at[0], at[1], 1.5 + 0.15 * Math.sin(clock * 9), 0xffd21f, 0.95);
      this.ring(at[0], at[1], 0.6, 0xffd21f, 0.45, true);
    }
  }
  private careerMarks(sim: PlaySim, id: string, clock: number) {
    const rb = this.ribbons;
    const e = sim.byId.get(id);
    if (!e) return;
    const pulse = 0.12 * Math.sin(clock * 8);
    if (sim.phase === "live" && sim.userOff === id && !sim.blocking) {
      // The called route from here on: a guide, not a rail.
      const path = sim.oo ? [] : sim.guide(e);
      if (path.length > 1) {
        rb.path(path, 0.2, 0xffffff, 0.5, 0.7);
        const [a, b] = [path[path.length - 2] as [number, number], path[path.length - 1] as [number, number]];
        rb.arrow(a[0], a[1], b[0], b[1], 0.8, 0xffffff, 0.55);
      }
    }
    const man = sim.blockMan();
    if (man) {
      const near = Math.hypot(man.x - e.x, man.y - e.y);
      const held = man.blk === id;
      // Green when the block is there to be thrown.
      const col = held || near <= 1.9 ? 0x3ddc84 : 0xffd21f;
      this.ring(man.x, man.y, 1.35 + pulse, col, 1);
      this.ring(man.x, man.y, 1.25, col, 0.25, true);
      if (!held && near > 1.5) rb.path([[e.x, e.y], [man.x, man.y]], 0.2, col, 0.85, 0.7);
    }
    this.foretells(sim, id, clock);
    // (Lockdown: he and his man, held together by a line as long as he is close enough for it to work.)
    const his = sim.o.take?.what === "lockdown" && sim.o.take.by === id && (sim.phase === "pre" || sim.phase === "live") && e.man ? sim.byId.get(e.man) : undefined;
    if (his) {
      const near = Math.hypot(his.x - e.x, his.y - e.y) < 5.5;
      this.ring(his.x, his.y, 1.3 + pulse, 0x7fd4ff, near ? 0.95 : 0.4);
      if (near) rb.path([[e.x, e.y], [his.x, his.y]], 0.16, 0x7fd4ff, 0.8, 0.6);
    }
    if (sim.solo === id && sim.userDef === id && sim.phase === "live" && !sim.rushes(e) && sim.eyes) {
      const r = sim.byId.get(sim.eyes);
      if (r) {
        rb.path([[sim.qb.x, sim.qb.y], [r.x, r.y]], 0.16, 0xffd21f, 0.6, 0.6);
        this.ring(r.x, r.y, 1.3 + pulse, 0xffd21f, 0.8);
      }
    }
    if (sim.canKeep) {
      const r = sim.byId.get(sim.readMan as string);
      if (r) (this.ring(r.x, r.y, 1.5 + pulse, 0xffd21f, 1), this.ring(r.x, r.y, 1.4, 0xffd21f, 0.25, true));
    }
  }

  /** The play art before the snap: routes, the run path, motion, who's blocking. */
  private routes(sim: PlaySim) {
    const rb = this.ribbons;
    const run = sim.runPath();
    if (run.length > 1) {
      rb.path(run, 0.42, 0xffe259, 0.95);
      const [a, b] = [run[run.length - 2] as [number, number], run[run.length - 1] as [number, number]];
      rb.arrow(a[0], a[1], b[0], b[1], 1.1, 0xffe259, 0.95);
    }
    if (sim.mover && sim.motion) {
      rb.path([[sim.mover.sx, sim.mover.sy], [sim.motion.to[0], sim.motion.to[1]]], 0.28, 0x78c8ff, 0.95, 0.5);
      this.ring(sim.motion.to[0], sim.motion.to[1], 0.5, 0x78c8ff, 0.95, true);
    }
    for (const r of sim.skill) {
      if (r === sim.runner || sim.targets.includes(r)) continue;
      rb.seg(r.x, r.y + 0.6, r.x, r.y + 1.6, 0.22, 0xffffff, 0.75);
      rb.seg(r.x - 0.7, r.y + 1.6, r.x + 0.7, r.y + 1.6, 0.22, 0xffffff, 0.75);
    }
    for (const r of sim.targets) {
      const path = sim.routePath(r);
      if (path.length < 2) continue;
      const first = r.role === sim.o.play.read;
      const col = first ? 0xffe259 : 0xffffff;
      rb.path(path, first ? 0.4 : 0.3, col, first ? 0.95 : 0.8);
      const [a, b] = [path[path.length - 2] as [number, number], path[path.length - 1] as [number, number]];
      if (sim.routes[r.role as keyof typeof sim.routes]?.end === "sit") this.ring(b[0], b[1], 0.55, col, 0.95, true);
      else rb.arrow(a[0], a[1], b[0], b[1], first ? 1.0 : 0.85, col, first ? 0.95 : 0.85);
    }
  }

  /** The next screen is about to use it: nothing left over from the last one but the building, the men and the paint. */
  /** Something of a screen's own on the grass (practice: cones, the sled), and gone with it. Yards from the line, x across: sim coordinates. */
  put3d(o: THREE.Object3D, x: number, y: number) {
    if (o.parent !== this.scene) this.scene.add(o);
    o.position.set(x - HALF, 0, -y);
  }
  /** Into his two hands, level, the way he faces (practice: the bar he presses). False = he isn't there yet. */
  give3d(o: THREE.Object3D, id: string): boolean {
    const r = this.rigs.get(id);
    if (!r?.real) return false;
    if (o.parent !== this.scene) this.scene.add(o);
    o.position.copy(r.hands);
    o.rotation.set(0, r.root.rotation.y, 0);
    return true;
  }
  take3d(o: THREE.Object3D) {
    this.scene.remove(o);
  }
  rest() {
    this.skew = this.now;
    this.seen = this.settling = false;
    this.screen++;
    this.sim = null;
    this.cam.set = false;
    this.loose = this.hop = this.show = this.fum = this.meet = null;
    this.hype = this.over = this.flash = this.rush = 0;
    // (The boards too: TOUCHDOWN! ran on into the extra point and changed to the teams in the middle of it.)
    this.arena?.boardsBack?.();
    this.judge = 27;
    this.waves = [];
    this.marks?.clear();
    this.hot.clear();
    this.anims = this.gear = {};
    this.looks = {};
    this.dropUnder();
  }
  get lost(): boolean {
    return this.renderer.getContext().isContextLost();
  }

  dispose() {
    this.dropUnder();
    this.takeShow?.dispose();
    this.takeWarm?.dispose();
    this.takeReady?.dispose();
    // (While the men are still in the scene: let-go.ts.)
    letSceneGo(this.renderer, this.scene);
    for (const r of [...this.rigs.values(), ...this.closet.values()]) r.dispose();
    this.ribbons.dispose();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && m.geometry && !isShared(m.geometry) && !Object.values(G()).includes(m.geometry as never)) m.geometry.dispose();
    });
    this.fieldMat.map?.dispose();
    this.bump.dispose();
    this.stadium.dispose();
    this.look.dispose();
    this.scene.environment?.dispose();
    releaseMaps();
    this.renderer.dispose();
    // Give the graphics context back now: phones only allow a handful at once, and every down's field and every kick makes one.
    this.renderer.forceContextLoss();
    this.renderer.domElement.width = this.renderer.domElement.height = 1;
  }
}

/** A field with its canvas, for one screen. `back` when the screen goes. */
export interface Lent {
  stage: Stage;
  canvas: HTMLCanvasElement;
  /** The stadium of the screen before, with its last picture still on it. */
  kept: boolean;
  /** `keep`: how long it waits for the next screen (milliseconds). */
  back: (keep?: number) => void;
}
let parked: { stage: Stage; canvas: HTMLCanvasElement; gone: ReturnType<typeof setTimeout> } | null = null;
const clearPark = () => {
  if (!parked) return;
  clearTimeout(parked.gone);
  parked.stage.dispose();
  parked = null;
  keepStage(false);
};
/**
 * Arcade: the field, the fourth-down choice and the kick are three screens in a row, and each used to build the whole stadium
 * again (a third to half a second of nothing moving, four times on one fourth down). Now they hand one on. It has a canvas of
 * its own, put where the screen's is; it is let go a while after the last screen that used it.
 */
export function borrowStage(at: HTMLCanvasElement): Lent {
  if (!arcadeFootball()) {
    const stage = new Stage(at);
    return { stage, canvas: at, kept: false, back: () => stage.dispose() };
  }
  if (parked && (parked.stage.lost || parked.stage.field !== fieldKey())) clearPark();
  const p = parked;
  parked = null;
  if (p) clearTimeout(p.gone);
  const canvas = p?.canvas ?? document.createElement("canvas");
  canvas.className = at.className;
  at.style.display = "none";
  at.parentNode?.insertBefore(canvas, at);
  const stage = p?.stage ?? new Stage(canvas);
  stage.ahead = true;
  // (Only one that has shown a picture: nothing of a field that never came is worth looking at. Set where its picture is seen.)
  const shown = !!p && stageKept();
  if (!shown) keepStage(false);
  if (p) stage.rest();
  let over = false;
  return {
    stage,
    canvas,
    kept: shown,
    back: (keep = 45_000) => {
      if (over) return;
      over = true;
      canvas.remove();
      clearPark();
      parked = { stage, canvas, gone: setTimeout(clearPark, keep) };
    },
  };
}

/** Can this phone draw the 3D field at all? */
let can = false;
export function canStage(): boolean {
  if (can) return true;
  try {
    const cv = document.createElement("canvas");
    const gl = cv.getContext("webgl2") || cv.getContext("webgl");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    cv.width = cv.height = 1;
    return (can = !!gl);
  } catch {
    return false;
  }
}
