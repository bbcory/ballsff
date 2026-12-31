/**
 * Jump In — the field you play a down on: canvas, the 60-a-second loop, and
 * the controls. Used by the practice field and by real games.
 *
 * Throwing is a slingshot: put a finger down anywhere on the field, pull back
 * and let go. The throw goes opposite the pull; the farther the pull, the
 * farther the throw; hold the aim a moment and it's more accurate. It's a lob
 * unless Bullet is on (the button, or a second finger on the field while
 * aiming). Dragging clearly up the field instead makes the quarterback run
 * that way. A throw only ever leaves on a real release of a real pull: a tap,
 * a cancelled touch or a dead-zone drag does nothing.
 *
 * The stick (bottom left) moves the quarterback and steers whoever has the
 * ball; with the ball, dragging on the field steers too, a sideways flick is a
 * juke, up lowers the shoulder, down dives.
 */
import { startMounted, startUp } from "@/lib/rebuild/start-load";
import { painted } from "./painted-field";
import { footballTips, LoadingTip } from "./loading-tip";
import { REC_SAYS } from "@/lib/rebuild/play/takes/rec";
import { isBigPlay } from "./big-play";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Slot } from "@/lib/rebuild/play/design";
import { hapticNow as haptic } from "@/lib/haptics";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { watchScreen, type Watched } from "@/lib/rebuild/phone-report";
import { FootHearing } from "./audio/play";
import { crowdBed, setGameSound, sfx, unlockGameSound } from "./sound";
import { botStep, cpuCarry, DT, isRunDrag, slingshot, type PlayResult, type PlaySim } from "@/lib/rebuild/play/sim";
import { FIELD_W } from "@/lib/rebuild/play/design";
import { drawDuel, drawHole, duelShot, holeShot, inDuel, inHole, overMe, parkWord } from "./duel-hud";
import { drawFrame, fitView, Fx, SHOWS, TAG_WAITS, toWorld, type Kit, type View } from "./draw";
import { arcadeNow, arcadeWord, drawArcade, drawFire, koSays, NOTHING, nowKey, stageWord, type ArcadeNow } from "./arcade-hud";
import { ArcadeMeter, FireCard, tellFire, ArcadePad, DodgeButton } from "./arcade-pad";
import { CareerPad, padOf, type PadMode } from "./career-pad";
import { BeforeSnapLine } from "./first-line";
import { AIM_KEY, camPref, movesPref, type TapThrow } from "./prefs";
import { rushFor, SwipeReader, type Swipe } from "./swipe";
import type { drawOverlay3d } from "./overlay3d";
import { Tape } from "./replay";
import type { Plan } from "./replay-plan";
import { isPaused, isSideways, localDelta, localXY } from "./sideways";
import type { CamWant, HeadLook, Stage } from "./stage3d";
import { footballShow, MOVES } from "./pregame/football-show";
import { useOpening } from "./pregame/opening";
import { Leaving } from "./pregame/leaves";
import { footballLeaves } from "./pregame/football-leaves";
import type { WayOut } from "./pregame/way-out";
import { has } from "../athlete/packs";
import { small } from "@/components/rebuild/gameday/small";
import { stageKept } from "@/components/rebuild/gameday/stage-kept";
import { first, skipFirstPlay, stillTeaching, thumbMoved, waitsForHim } from "@/lib/rebuild/first-play";
import { pullOf, type PullState, pushOf, thumbAt, THUMBS, thumbsToTell } from "@/components/rebuild/gameday/passer-thumbs";
import { readFor } from "@/components/rebuild/gameday/read-time";

/** The parts of a pointer event the field uses. */
type PEvent = { clientX: number; clientY: number; pointerId: number; currentTarget: Element };

export type FieldPhase = "pre" | "live" | "run" | "done";

type Touch =
  | { kind: "aim"; id: number; at: number; x: number; y: number; cx: number; cy: number; dragAt: number; running?: boolean; /** The halves (passer-thumbs.ts): is it a pull yet, or one he has called off. */ pull?: PullState }
  | { kind: "steer"; id: number; at: number; x: number; y: number };

/** Pixels of pull for a full-power throw. */
const FULL_PULL = 150;

/** One line under your thumb saying what the big button is for right now. */
const D_HINT = { shed: "Blocked: tap the right side to get free", swat: "Right side: tap = SWAT, swipe up = PICK", hit: "HIT = sure tackle. STRIP = go for the ball", cover: "Your job: the blue line or ring", ret: "You picked it! Run it back" } as const;

/** Today's sounds; and none, for the arcade look, which has its own ears (audio/). */
const plain = sfx;
const none = Object.fromEntries(Object.keys(sfx).map((k) => [k, () => undefined])) as unknown as typeof sfx;
/** Sound and vibration for one moment of a down. Good and bad depend on which side you're on. */
function react(e: string, s: PlaySim, onD: boolean, buzz: boolean, sfx: typeof plain, crowdBed: (on: boolean) => void) {
  const b = (k: Parameters<typeof haptic>[0]) => buzz && haptic(k);
  const r = s.result;
  const offGood = e === "td" || ((e === "pass" || e === "run") && (r?.yards ?? 0) >= 15);
  const offBad = e === "int" || e === "sack" || e === "fum";
  if (e.startsWith("beat:")) (e.endsWith(":2") ? sfx.star() : sfx.juke(), b(e.endsWith(":2") ? "success" : "light"));
  // (A big hit is a knockout too: that one makes the noise.)
  else if (e.startsWith("bighit:")) b("medium");
  else if (e.startsWith("ko:")) (sfx.knockout(), b("warning"));
  else if (e === "play:perfect" || e.startsWith("fire:")) (sfx.star(), b("success"));
  else if (e === "hurdle" || e === "stiff" || e === "dodge" || e === "wrap") (sfx.juke(), b("light"));
  else if (e === "snap") (sfx.snap(), crowdBed(true), b("light"));
  else if (e.startsWith("throw:")) (sfx.throw(e !== "throw:bullet"), b("light"));
  else if (e === "catch") (sfx.catch(), b("medium"));
  else if (e === "snag:perfect" || e === "snag:good") (sfx.star(), b("success"));
  else if (e === "snag:early") (sfx.tick(), b("light"));
  else if (e === "juke" || e === "spin" || e === "dive" || e === "lunge" || e === "strip" || e === "swat" || e === "shed") (sfx.juke(), b("light"));
  // Career: the presses a man without the ball makes.
  else if (REC_SOUND.has(e.split(":").slice(0, 2).join(":")) && !/^take:spin(:none)?$/.test(e)) (sfx.juke(), sfx.star(), b("success"));
  else if (e === "cut:perfect" || e.startsWith("won:") || e === "fit:2" || e.startsWith("jumpgo:") || e === "read:right") (sfx.star(), b("success"));
  else if (e === "cut:good" || e === "cut:none" || e === "cut:fake" || e.startsWith("drive:") || e === "fit:1") (sfx.juke(), b("light"));
  else if (e.startsWith("pancake:") || e.startsWith("chop:")) (sfx.bigHit(), b("medium"));
  else if (e === "whiff" || e.startsWith("stuffed:") || e.startsWith("burned:") || e.startsWith("call:")) (sfx.tick(), b("light"));
  else if (e === "switch") sfx.tick();
  else if (e === "perfect") (sfx.star(), b("success"));
  else if (e === "ankles" || e === "handoff") sfx.tick();
  else if (e === "truck" || e === "broken") (sfx.bigHit(), b("medium"));
  else if (e.startsWith("star:")) (sfx.star(), b("success"));
  if (e === "pass" || e === "run" || e === "sack") (e === "sack" ? sfx.bigHit() : sfx.hit(), b(e === "sack" ? "warning" : "medium"));
  if (e === "pick" || e === "fumble") (sfx.bigHit(), onD ? sfx.cheer(false) : sfx.groan(), b(onD ? "success" : "warning"));
  if (e === "td" || e === "int" || e === "fum" || e === "pass" || e === "run" || e === "sack" || e === "inc" || e === "away") {
    sfx.whistle();
    if (onD ? offBad : offGood) (sfx.cheer(e === "td" || e === "int" || e === "fum"), b("success"));
    else if (onD ? offGood : offBad) (sfx.groan(), b("warning"));
    crowdBed(false);
  }
}

/** How many times each first-snaps reminder shows on this device. */
const COACH_TIMES = 3;
const COACH_KEY = "bb-jumpin-coach";
type Coach = "pass" | "run" | "swipe" | "rush" | "fake";
function coachCount(kind: Coach): number {
  try {
    const v = JSON.parse(localStorage.getItem(COACH_KEY) ?? "{}") as Record<string, unknown>;
    return typeof v[kind] === "number" ? (v[kind] as number) : 0;
  } catch {
    return COACH_TIMES;
  }
}
function bumpCoach(kind: Coach) {
  try {
    const v = JSON.parse(localStorage.getItem(COACH_KEY) ?? "{}") as Record<string, number>;
    localStorage.setItem(COACH_KEY, JSON.stringify({ ...v, [kind]: (v[kind] ?? 0) + 1 }));
  } catch {
    /* private mode: no reminders */
  }
}

const NO_ANIMS = {};
const NO_LOOKS: Record<string, HeadLook> = {};
/** 0 while the ball is on its way up, 1 as it arrives: the camera closes in on the catch. */
const landing = (s: PlaySim) => (s.ball.air ? Math.max(0, Math.min(1, (s.ball.air.t / s.ball.air.dur - 0.35) / 0.55)) : 0);

/** The camera on a wide screen (the phone turned sideways): low and close behind your team, the way a console game frames it. */
function camWide(s: PlaySim, onD: boolean, h: number, cover: number): CamWant {
  const b = s.ball;
  const me = onD && s.userDef ? s.byId.get(s.userDef) : undefined;
  const flip = onD;
  let w: CamWant;
  // (A tray open at the line lifts the picture, so the formation is always above it.)
  if (s.phase === "pre" || s.phase === "motion") w = { fx: FIELD_W / 2, fy: onD ? 9.5 : -5, back: 13.5, height: onD ? 11 : 8.6, ahead: onD ? 17 : 13, flip, lift: Math.max(0, cover - 66) * 0.72 + (onD ? 34 : 0), speed: 2.6 };
  else if (!onD) {
    if (s.phase === "live") w = { fx: s.qb.x, fy: s.qb.y, back: 13.5, height: 9.4, ahead: 9, flip, lift: 0, speed: 4 };
    // The ball is up: get to where it's coming down, ahead of the ball, so the catch (and who is around it) is on
    // screen the whole flight. Following the ball itself left a fast throw off the top of the picture.
    else if (s.phase === "air") w = { fx: b.x + ((b.air?.x1 ?? b.x) - b.x) * 0.5, fy: b.y + ((b.air?.y1 ?? b.y) - b.y) * 0.5 - 3, back: 12.5 - 3.5 * landing(s), height: 8.6 - 2.8 * landing(s), ahead: 9 - 2 * landing(s), pan: 0.55 + 0.3 * landing(s), flip, lift: 0, speed: 6 };
    else if (s.phase === "ret" || s.result?.kind === "int") w = { fx: b.x, fy: b.y - 8, back: 14, height: 10, ahead: 9, flip, lift: 0, speed: 4 };
    // A quarterback who rolls out and takes off keeps the view he was reading the field with: the camera follows him,
    // it does not drop to the running view the moment he crosses the line (Cory: "the camera angle switches up on you").
    else if (s.phase === "run" && s.scramble) w = { fx: b.x, fy: b.y, back: 13.5, height: 9.4, ahead: 9, flip, lift: 0, speed: 4 };
    else if (s.phase === "run") w = { fx: b.x, fy: b.y, back: 10, height: 6.4, ahead: 7, pan: s.o.play.kind === "pass" ? 0.8 : 0.55, flip, lift: 0, speed: 6 };
    else w = { fx: b.x, fy: b.y, back: 9.5, height: 4.8, ahead: 1, pan: 0.8, flip, lift: 0, speed: 3 };
  } else {
    if (s.phase === "live") w = { fx: ((me?.x ?? b.x) + b.x) / 2, fy: Math.max((me?.y ?? 0) + 1, b.y + 6), back: 13.5, height: 9.4, ahead: 9, flip, lift: 0, speed: 4 };
    else if (s.phase === "air") w = { fx: (b.x + (me?.x ?? b.x)) / 2, fy: Math.max(b.y + 3, (b.air?.y1 ?? b.y) + 3), back: 14, height: 10, ahead: 9, flip, lift: 0, speed: 5 };
    else if (s.phase === "ret") w = { fx: b.x, fy: b.y, back: 11.5, height: 7.5, ahead: 7, flip, lift: 0, speed: 6 };
    else if (s.phase === "run") w = { fx: b.x, fy: b.y + 4, back: 13, height: 9, ahead: 8, flip, lift: 0, speed: 6 };
    else w = { fx: b.x, fy: b.y, back: 9.5, height: 4.8, ahead: 1, flip, lift: 0, speed: 3 };
  }
  // A score: a low hero shot that swings round the man with the ball.
  if (s.result?.td && s.phase === "done") w = { fx: b.x, fy: b.y, back: 10.5, height: 2.4, ahead: 0, flip, lift: 20, speed: 4, lookUp: 2.4, orbit: Math.PI + Math.sin(performance.now() / 1400) * 0.9 };
  const angle = camPref();
  if (s.phase !== "done") {
    if (angle === "zoom") [w.back, w.height] = [w.back * 0.78, w.height * 0.72];
    else if (angle === "wide") [w.back, w.height] = [w.back * 1.35, w.height * 1.3];
    else if (angle === "sky") [w.back, w.height, w.ahead] = [w.back * 0.7, w.height * 2.3, w.ahead * 0.35];
  }
  const camAbs = s.o.los + w.fy - (w.flip ? -1 : 1) * w.back;
  if (camAbs < -24) w.fy += -24 - camAbs;
  if (camAbs > 124) w.fy -= camAbs - 124;
  void h;
  return w;
}

/**
 * Where the 3D camera wants to be for this moment of the down. Behind your own team, high and wide while the
 * quarterback reads the field, then down and in close behind whoever has the ball.
 */
/**
 * Close on one man from in front of him and a little outside; `on` = it has begun, and creeps in. All of him is in the picture, arms up
 * too (a sideways picture is short, so the camera stands farther off and looks higher). The camera, never the men, goes where nobody
 * shows beside him: `others` are everybody else.
 */
export function starShot(e: { x: number; y: number; role: string }, onD: boolean, on: boolean, wide = false, others: readonly { x: number; y: number }[] = []): CamWant {
  // (A man in the line has another a yard in front of him: him from the side.)
  const line = /^(OL|DL|TE)/.test(e.role);
  const out = e.x < FIELD_W / 2 ? -1 : 1;
  const back = wide ? (on ? 6.2 : 7.2) : on ? 4.6 : 5.6;
  // (Chosen for the nearer stand of the two, so it does not change sides as it creeps in.)
  const turn = starTurn(e, onD, wide ? 6.2 : 4.6, (line ? [1.75, 1.4, 2.1] : [2.6, 2.2, 3, 1.9]).flatMap((a) => [a * out, -a * out]), wide, others);
  return { fx: e.x, fy: e.y, back, height: 2.1, ahead: 0, flip: onD, lift: 0, speed: 3, orbit: turn, pan: 1, lookUp: wide ? 1.4 : 1.1 };
}

/** The first of these angles from which nobody shows beside him; failing that, the one where the least of anybody does. */
function starTurn(e: { x: number; y: number }, onD: boolean, back: number, turns: number[], wide: boolean, others: readonly { x: number; y: number }[]): number {
  // (Half of what the picture takes in across, and half of him with his arms out, in yards at his distance.)
  const view = Math.atan(Math.tan(((wide ? 82 : 54) * Math.PI) / 360));
  let best = turns[0]!;
  let least = Infinity;
  for (const turn of turns) {
    const [cx, cy] = [e.x + Math.sin(turn) * back, e.y - (onD ? -1 : 1) * Math.cos(turn) * back];
    const [dx, dy] = [(e.x - cx) / back, (e.y - cy) / back];
    let bad = 0;
    for (const m of others) {
      const [x, y] = [m.x - cx, m.y - cy];
      const along = x * dx + y * dy;
      const aside = Math.abs(x * dy - y * dx);
      // (Behind the lens; or nearer than him, or right at his back: those are not drawn (stage3d `clear`). Far behind he is only background.)
      if (along < 0.5 || (Math.hypot(x, y) < back + 1.5 && (along < back - 0.6 || aside < 1.3)) || along > back + 9) continue;
      const off = Math.atan2(aside, along);
      if (off < view) bad += Math.max(0, Math.atan(1.3 / back) + Math.atan(0.7 / along) - off);
    }
    if (bad < least) (best = turn), (least = bad);
    if (!bad) break;
  }
  return best;
}

function camFor(s: PlaySim, onD: boolean, cover: number, h: number, wide: boolean): CamWant {
  if (wide) return camWide(s, onD, h, cover);
  const b = s.ball;
  const los = s.o.los;
  const me = onD && s.userDef ? s.byId.get(s.userDef) : undefined;
  let w: CamWant;
  const side = !onD;
  const flip = onD;
  // High and close behind the play, looking well downfield: on a tall phone that keeps the whole width of the
  // field in view at the line and puts whoever you control in the lower third, above your thumbs.
  if (s.phase === "pre" || s.phase === "motion") w = { fx: FIELD_W / 2, fy: side ? -2 : 3, back: 18, height: 27, ahead: 30, flip, lift: cover * 0.36 - 30, speed: 5 };
  else if (side) {
    if (s.phase === "live") w = { fx: s.qb.x, fy: s.qb.y + 1, back: 17, height: 27, ahead: 30, flip, lift: 44, speed: 4 };
    else if (s.phase === "air") w = { fx: b.x + ((b.air?.x1 ?? b.x) - b.x) * 0.5, fy: b.y + ((b.air?.y1 ?? b.y) - b.y) * 0.5 - 3, back: 16, height: 21, ahead: 24, flip, lift: 0, speed: 6 };
    else if (s.phase === "ret" || s.result?.kind === "int") w = { fx: b.x, fy: b.y - 9, back: 16, height: 20, ahead: 22, flip, lift: 0, speed: 4 };
    // A scramble keeps the passing view (same height, same look downfield, same lift) and just follows the quarterback.
    else if (s.phase === "run" && s.scramble) w = { fx: b.x, fy: b.y + 1, back: 17, height: 27, ahead: 30, flip, lift: 44, speed: 4 };
    else if (s.phase === "run") w = { fx: b.x, fy: b.y + 1, back: 13, height: 14, ahead: 17, flip, lift: 0, speed: 6 };
    else w = { fx: b.x, fy: b.y, back: 12.5, height: 9, ahead: 1.5, flip, lift: -20, speed: 3 };
  } else {
    if (s.phase === "live") w = { fx: ((me?.x ?? b.x) + b.x) / 2, fy: Math.max((me?.y ?? 0) + 1, b.y + 5), back: 17, height: 26, ahead: 30, flip, lift: 44, speed: 4 };
    else if (s.phase === "air") w = { fx: (b.x + (me?.x ?? b.x)) / 2, fy: Math.max(b.y + 3, (b.air?.y1 ?? b.y) + 3), back: 16, height: 21, ahead: 24, flip, lift: 0, speed: 5 };
    else if (s.phase === "ret") w = { fx: b.x, fy: b.y - 1, back: 13, height: 14, ahead: 17, flip, lift: 0, speed: 6 };
    else if (s.phase === "run") w = { fx: b.x, fy: b.y + 5, back: 15, height: 17, ahead: 19, flip, lift: 0, speed: 6 };
    else w = { fx: b.x, fy: b.y, back: 12.5, height: 9, ahead: 1.5, flip, lift: -20, speed: 3 };
  }
  // Never back the camera into the stands behind either end zone.
  const camAbs = los + w.fy - (w.flip ? -1 : 1) * w.back;
  if (camAbs < -34) w.fy += -34 - camAbs;
  if (camAbs > 134) w.fy -= camAbs - 134;
  // The camera angle from Controls.
  const angle = camPref();
  if (s.phase !== "done") {
    if (angle === "zoom") [w.back, w.height, w.ahead] = [w.back * 0.82, w.height * 0.7, w.ahead * 0.9];
    else if (angle === "wide") [w.back, w.height] = [w.back * 1.3, w.height * 1.18];
    else if (angle === "sky") [w.back, w.height, w.ahead] = [w.back * 0.45, w.height * 1.35, w.ahead * 0.3];
  }
  w.lift = Math.max(-40, Math.min(w.lift, h * 0.3));
  return w;
}

/** What the right thumb does, for the first few downs: up on the left, clear of the thumb and of the two of them. In the air only the two that fit this ball. */
function DuelHint({ n, air, asks, how, guard }: { n: number; air: boolean; asks: number; how: "off" | "side" | "square"; guard: boolean }) {
  if (n > 8) return null;
  const rows = guard
    ? air
      ? [asks === 1 ? "\u2191 Go for the pick" : "\u2193 Hit him as it comes", "Tap: swat it"]
      : ["Flick with him as he goes", "Head only: a fake. Hips too: go"]
    : air
      ? [["Tap: safe hands", "\u2193 On the run"], ["\u2191 Up over him", "Tap: safe hands"], ["\u2193 On the run", "Tap: safe hands"], ["\u2190 \u2192 Toes in", "Tap: safe hands"]][asks]!
      : how !== "off"
        ? [how === "side" ? "At the line: flick away from him" : "He's square: flick as his hands come", "Then: flick away from his hips"]
        : ["He turns his hips: flick the other way"];
  return (
    <div className="pointer-events-none absolute left-3 top-[84px] z-10 flex flex-col items-start gap-1.5 font-display uppercase leading-none" style={{ marginLeft: "var(--side-l, 0px)" }}>
      {rows.map((r, i) => (
        <div key={r} className={`rounded-xl px-3 py-2 ${air ? (i === 0 ? "bg-primary text-[26px] text-primary-foreground" : "bg-background/85 text-[20px] text-foreground") : "bg-background/85 text-[15px] text-foreground"}`}>
          {r}
        </div>
      ))}
    </div>
  );
}

/** The back at the hole, for the first few of them. */
/** Career, he runs a route and somebody is on him: a cut of his own in his first second. Later he is up the field, where the deep men help (BB Players/GET-OPEN-CAREER.md). */
const EARLY = 1;
const fakes = (s: PlaySim | null, me: string | undefined) => !!s && !!me && s.o.play.kind === "pass" && s.targets.some((e) => e.id === me) && s.ents.some((e) => e.side === "d" && e.man === me);
/** Said over his stick until he has done it once. */
function FakeHint({ up }: { /** The FIRE button is there: above it. */ up: boolean }) {
  return (
    <div className={`pointer-events-none absolute ${up ? "bottom-[190px]" : "bottom-[152px]"} left-3 z-10 rounded-2xl bg-foreground px-4 py-2 font-display text-2xl leading-none text-background`} style={{ marginLeft: "var(--side-l, 0px)" }}>
      Fake early, right off the line
      <i className="absolute -bottom-1.5 left-10 h-4 w-4 rotate-45 bg-foreground" aria-hidden />
    </div>
  );
}
function HoleHint({ n }: { n: number }) {
  if (n > 8) return null;
  return (
    <div className="pointer-events-none absolute left-3 top-[84px] z-10 flex flex-col items-start gap-1.5 font-display text-[15px] uppercase leading-none" style={{ marginLeft: "var(--side-l, 0px)" }}>
      {["Shoulders only: he's faking", "Hips too: flick the other way"].map((r) => (
        <div key={r} className="rounded-xl bg-background/85 px-3 py-2 text-foreground">
          {r}
        </div>
      ))}
    </div>
  );
}

/** The moment of a receiver's takeover (takes/rec.ts). */
/** What stands over him for this (`drag:` is the runner's too, `shook:` everybody's: only with this takeover). */
const recSays = (e: string, what: string) => (e.startsWith("drag:") ? (what === "haul" ? REC_SAYS["drag"] : undefined) : e.startsWith("shook:") ? (what === "gap" ? REC_SAYS["shook"] : undefined) : REC_SAYS[e.startsWith("take:spin") ? e : e.split(":").slice(0, 2).join(":")]);
const REC_SOUND: ReadonlySet<string> = new Set(["take:double", "take:spin", "take:go", "take:sideline", "take:backline", "take:magnet", "take:jump", "take:above", "take:chains", "take:grip", "take:vise", "take:house", "take:flat"]);
/** Nothing has happened yet in this down: before the snap, or the very moment of it (the SNAP button). */
const notYet = (s: PlaySim | null) => !!s && (s.phase === "pre" || s.phase === "motion" || (s.phase === "live" && s.t < 0.05));

export function PlayField({
  sim,
  kit,
  toGo,
  onPhase,
  onResult,
  onPick,
  tap = "screens",
  side = "o",
  ready = false,
  sound = true,
  buzz = true,
  autoSwitch = false,
  human = false,
  pair = false,
  onFrame,
  ahead,
  early,
  locked = false,
  bug,
  top,
  panel,
  sheet,
  board,
  calling = false,
  onShown,
  onDark,
  busy = false,
  shownN = 0,
  onLine,
  onReplay,
  career,
  opening,
  park = false,
  throws = false,
}: {
  /** The passer's men have a button each, low on the right (the Lot's): no hard-or-high switch there, and what else stands there stands above them. */
  throws?: boolean;
  /** Park's Lot: its own words for early and late (duel-hud.ts). */
  park?: boolean;
  /** A game about to start (its own key): the short scene before the first snap may play (pregame/opening.tsx). Never given online or in practice. */
  opening?: string | undefined;
  /**
   * Career mode only: the person plays ONE man (`me`, a player id). `step` takes the place of the down's own step
   * and also moves everybody the person isn't (lib/career/nfl/engine/down.ts). A back or receiver gets a stick for
   * his own feet and a CUT button, the ball is snapped for him once `ready` is true, and the run controls only
   * appear when the ball is his. Left out, nothing on this screen changes.
   */
  career?: { me: string; /** The game is over: how they take it, and nothing is pressed any more (last-whistle.ts). */ last?: import("./last-whistle").LastWhistle | null | undefined; /** His last home game is over (pregame/football-leaves.ts). The same object = the same scene; `done` once it has been seen, or can't be shown. */ leaves?: { done: () => void } | undefined; /** Painted on the ground under him while his takeover is on (career/takeover.tsx). */ under?: { key: string; canvas: HTMLCanvasElement; color: string } | undefined; /** The move he makes of it, on the snap it comes on for (comes-on.ts). */ comes?: string | undefined; /** That move on its own, the camera on him, before the play card comes up. */ star?: boolean | undefined; job: "qb" | "skill" | "def"; step: () => void; /** Arcade: nothing the person does matters any more this down, so it is hurried along. */ idle?: (() => boolean) | undefined; /** Which version of each move a player uses (stage3d.ts `anims`). */ anims?: Record<string, Partial<Record<string, string>>> | undefined; /** What players wear beyond the kit, by player id (gear3d.ts). */ gear?: Record<string, Record<string, string>> | undefined; /** Created players' own skin and hair, by player id. */ looks?: Record<string, HeadLook> | undefined; /** His own camera, laid over the field's (Park: close behind him, the man he is against in front). */ cam?: ((sim: PlaySim, want: CamWant) => Partial<CamWant> | undefined) | undefined } | undefined;
  /** The down being played. A new object = a new down. */
  sim: PlaySim | null;
  kit: Kit;
  /** Yards to the first-down line (0 hides it). */
  toGo: number;
  onPhase?: (p: FieldPhase) => void;
  onResult: (r: PlayResult, sim: PlaySim) => void;
  /** Before the snap, a tap on one of your backs or receivers (to give him a hot route) instead of snapping. Null = a tap on empty grass while a tray is open. */
  onPick?: ((slot: Slot | null) => void) | undefined;
  /** Drawn over the top of the field (snap hint, result banner). */
  top?: ReactNode;
  /** Which side the person is on. On defense the computer runs the offense and snaps once `ready` is true. */
  side?: "o" | "d" | undefined;
  ready?: boolean | undefined;
  /** Sound and vibration (from the Controls card). */
  sound?: boolean | undefined;
  buzz?: boolean | undefined;
  /** On defense: switch to the defender nearest the ball by itself. Off unless the setting is on. */
  autoSwitch?: boolean | undefined;
  /** Called when the first picture of the field is there (at once with the classic look; with the arcade look, when the men's paints are built). */
  onShown?: (() => void) | undefined;
  /** The phone dropped the graphics in the middle of the game: the cover is over the field again, until `onShown`. Not against a person in a ranked match, whose clock waits for nobody. */
  onDark?: (() => void) | undefined;
  /** The other side is a person on another phone: no computer offense, no auto-snap. */
  human?: boolean | undefined;
  /** Another person's game on a second phone, shown here (the Lot with a friend): only the picture asks. */
  pair?: boolean | undefined;
  /** Called every frame after the down has been stepped (online: the host sends the field from here). */
  onFrame?: ((sim: PlaySim, events: string[]) => void) | undefined;
  /** For one drawing only (a friend's game on a second phone: its own man ahead of the game). The answer puts the game back. */
  /** Two phones: the moves this phone pressed since the last picture, to be shown now (the game has not said so yet). */
  early?: ((sim: PlaySim) => string[]) | undefined;
  ahead?: ((sim: PlaySim, dt: number) => (() => void) | null) | undefined;
  /** Look, don't touch: the field is a picture (online, while both players are still choosing). */
  locked?: boolean | undefined;
  /** Tap a receiver to throw: never, only at or behind the line, or always. */
  tap?: TapThrow | undefined;
  /** The score bug: floats over the top of the field. */
  bug?: ReactNode;
  /** Floats over the bottom of the field before the snap and after the play (the bar at the line, next-play button). */
  panel: ReactNode;
  /** The call sheet: covers the field, under the score. Nothing on the field can be touched while it's up. */
  sheet?: ReactNode;
  /** Still choosing a play: the field is a view, with nothing drawn on it and nothing to touch. */
  calling?: boolean | undefined;
  /** A tray is open at the line: a tap on the grass closes it (`onPick` with null) instead of snapping the ball. */
  busy?: boolean | undefined;
  /** Something changed before the snap (an audible, a man got set after motion, the coverage shifted). */
  onLine?: (() => void) | undefined;
  /** The instant replay started (true) or ended: a screen that moves on by itself waits for it. */
  onReplay?: ((on: boolean) => void) | undefined;
  /** Counts changes at the line, so the panel is drawn again. */
  shownN?: number | undefined;
  /** The place's own scoreboard, where it has one (a Park field): home, away, down, yards to go. */
  board?: readonly [number, number, number, number] | undefined;
}) {
  const wrap = useRef<HTMLDivElement | null>(null);
  const deck = useRef<HTMLDivElement | null>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  /** The 3D field (stage3d.ts), loaded on demand. Until it's ready, or on a phone that can't draw it, the flat field is used. */
  const glCanvas = useRef<HTMLCanvasElement | null>(null);
  const stage = useRef<Stage | null>(null);
  const over = useRef<typeof drawOverlay3d | null>(null);
  const use3d = true;
  const view = useRef<View>({ w: 390, h: 600, s: 9, camY: 0, anchor: 0.7 });
  const simRef = useRef<PlaySim | null>(sim);
  const touch = useRef<Touch | null>(null);
  /** Defense: a second thumb on the right half of the field is the action thumb (tap = the main move, swipe up = go for the pick). */
  /** The passer's left thumb on the grass (passer-thumbs.ts): where it came down, and when. */
  const walk = useRef<{ id: number; at: number; x: number; y: number; /** It has gone somewhere. */ far: boolean; /** It came down after the snap. */ live: boolean } | null>(null);
  const act = useRef<{ id: number; at: number; x: number; y: number; fired: boolean } | null>(null);
  const bullet = useRef(false);
  /** Free aim: the ball goes exactly where it's pointed instead of locking onto a receiver. Remembered on this phone. */
  const freeAim = useRef(false);
  const [isFree, setIsFree] = useState(false);
  const setFree = (f: boolean) => {
    freeAim.current = f;
    setIsFree(f);
    try {
      localStorage.setItem(AIM_KEY, f ? "free" : "lock");
    } catch {
      /* private mode: it holds until the screen closes */
    }
  };
  useEffect(() => {
    try {
      const f = localStorage.getItem(AIM_KEY) === "free";
      freeAim.current = f;
      setIsFree(f);
    } catch {
      /* private mode: starts locked */
    }
  }, []);
  /** Camera feel: shake, a beat of slow motion, a held frame on a big hit, a zoom punch, and a color wash on a score or a turnover. */
  const fx = useRef({ shake: 0, clock: 0, slow: 0, freeze: 0, /** A knockout's held frame is on its way: seconds until it starts. */ koIn: 0, punch: 0, wash: 0, washColor: "#ffffff" });
  const bits = useRef(new Fx());
  const calm = useRef(false);
  /** A knockout's word, up for just under a second and gone with its down. */
  const koOn = useRef<{ of: PlaySim; on: string } | null>(null);
  const [ko, setKo] = useState<{ text: string; of: PlaySim } | null>(null);
  useEffect(() => {
    if (!ko) return;
    // ("HE FLATTENED YOU" needs longer than one word does.)
    const t = setTimeout(() => setKo(null), arcadeOn() ? Math.max(850, readFor(ko.text) * 1000) : 850);
    return () => clearTimeout(t);
  }, [ko]);
  useEffect(() => {
    const q = typeof window !== "undefined" ? window.matchMedia?.("(prefers-reduced-motion: reduce)") : undefined;
    if (!q) return;
    const set = () => void (calm.current = q.matches);
    set();
    q.addEventListener?.("change", set);
    return () => q.removeEventListener?.("change", set);
  }, []);
  const leaving = useRef(new Leaving<PlaySim, CamWant>());
  const intro = useOpening(opening, "nfl", () => cb.current.sound && sfx.cheer(true), park ? undefined : [career ? career.job : "football"]);
  /** Arcade, before the snap: a finger that came down on a receiver, until it is a tap (snap) or a hold (his hot route). */
  const hold = useRef<{ id: number; timer: ReturnType<typeof setTimeout> } | null>(null);
  useEffect(() => () => void (hold.current && clearTimeout(hold.current.timer)), []);
  /** Downs already reported (kept across re-renders so a result is never sent twice). */
  const camSim = useRef<PlaySim | null>(null);
  /** The down whose first moments are his alone (career, a takeover coming on). */
  const starOf = useRef<PlaySim | null>(null);
  /** The line of scrimmage of a down whose opening camera move is still to come (the call sheet is covering it). */
  const introFor = useRef<number | null>(null);
  /** The tape of this down, and where a replay of it has got to (null = not replaying). */
  const tape = useRef<Tape | null>(null);
  const replayAt = useRef<number | null>(null);
  const plan = useRef<Plan | null>(null);
  /** Where in the tape it is (seconds), while there is a plan. */
  const planAt = useRef(0);
  const [canReplay, setCanReplay] = useState(false);
  const canReplayRef = useRef(false);
  const [replaying, setReplaying] = useState(false);
  const seen = useRef<{ reported: PlaySim | null; run: PlaySim | null }>({ reported: null, run: null });
  void shownN;
  const tellReplay = useRef(onReplay);
  tellReplay.current = onReplay;
  useEffect(() => tellReplay.current?.(replaying), [replaying]);
  const covered = !!sheet;
  const cb = useRef({ ahead, early, onPhase, onResult, onPick, tap, side, ready, buzz, autoSwitch, human, onFrame, locked, busy, covered, calling, onLine, career, sound, onShown, onDark, park, pair });
  cb.current = { ahead, early, onPhase, onResult, onPick, tap, side, ready, buzz, autoSwitch, human, onFrame, locked, busy, covered, calling, onLine, career, sound, onShown, onDark, park, pair };
  /** Career: is the ball in the person's own hands? (Always true outside Career: every ball carrier is yours.) */
  const ballMine = (s: PlaySim) => !cb.current.career || (s.carrier()?.id === cb.current.career.me && s.ball.held === cb.current.career.me);
  /** What the action button does. A career pass rusher is only offered SWAT / PICK on a ball that is coming down near him. */
  const defAct = (s: PlaySim) => {
    const [act, c, air] = [s.defAction, cb.current.career, s.ball.air];
    const m = c && act === "swat" ? s.byId.get(c.me) : undefined;
    return m && air && m.role.startsWith("DL") && Math.hypot(air.x1 - m.x, air.y1 - m.y) > 5 ? "hit" : act;
  };
  /** Career, a back or receiver: his own stick is live (the ball is somebody else's, or nobody's yet). */
  const myFeet = (s: PlaySim) => cb.current.career?.job === "skill" && !ballMine(s);
  const [mineNow, setMineNow] = useState(true);
  const mineRef = useRef(true);
  /** Career: which buttons he has right now (career-pad.tsx), and how the man blocking him is set. */
  const [padMode, setPadMode] = useState<PadMode | null>(null);
  const padRef = useRef<PadMode | null>(null);
  /** Downs of receiver against corner he has played here: the words about the flicks go away after a few. */
  const duels = useRef(0);
  const dueled = useRef<PlaySim | null>(null);
  if ((sim?.oo || sim?.gap) && dueled.current !== sim) (dueled.current = sim), duels.current++;
  /** Arcade: which buttons are up and how full the meter is (arcade-hud.ts). */
  const [arcNow, setArcNow] = useState<ArcadeNow>(NOTHING);
  const arcKey = useRef("");
  const arc = !!sim?.arc;
  const [tell, setTell] = useState<0 | 1 | 2>(0);
  const tellRef = useRef<0 | 1 | 2>(0);
  useEffect(() => setGameSound(sound), [sound]);
  // The arcade look's own ears (audio/): what is heard, from where and how loud. His man: the one he plays, or whoever has the ball.
  const [ears] = useState(() => (arcadeOn() ? new FootHearing() : null));
  const myMan = (s: PlaySim, onD: boolean) => cb.current.career?.me ?? (onD ? (s.phase === "ret" ? s.ball.held : s.userDef) : s.ball.held) ?? null;
  // Leaving the field stops the crowd.
  useEffect(() => () => crowdBed(false), []);
  const readyFor = useRef(0);
  /** On defense: what the one action button does right now, and who you are (for the label). */
  const [dAct, setDAct] = useState<"shed" | "swat" | "hit" | "cover" | "ret">("cover");
  const dActRef = useRef(dAct);

  const [phase, setPhaseState] = useState<FieldPhase>("pre");
  /** First few snaps on offense: a one-line reminder of how to throw or run, then it stays out of the way. */
  const [coach, setCoach] = useState<"pass" | "run" | null>(null);
  const coached = useRef<PlaySim | null>(null);
  /** His first dropbacks with a half of the picture for each thumb (passer-thumbs.ts): said over the field. */
  const [halves, setHalves] = useState(false);
  /** Somebody's very first game: nobody comes until his thumb has moved (lib/rebuild/first-play.ts). */
  const [waiting, setWaiting] = useState(false);
  /** He has brought his pull back to where it began: letting go now throws nothing. */
  const [calledOff, setCalledOff] = useState(false);
  const halvesOf = useRef<PlaySim | null>(null);
  useEffect(() => {
    if (phase !== "live") return setHalves(false);
    // (His very first game: the two lessons stand there until he has done both.)
    if (sim && stillTeaching() && !throws && !park && halved(sim)) return setHalves(true);
    if (!sim || halvesOf.current === sim || throws || park || !halved(sim) || !thumbsToTell()) return;
    halvesOf.current = sim;
    setHalves(true);
    const t = setTimeout(() => setHalves(false), 2800);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, sim]);
  useEffect(() => {
    if (side !== "o" || (phase !== "live" && phase !== "run") || !sim) return;
    const kind = phase === "live" ? "pass" : "run";
    if (coached.current === sim && (kind === "pass" || coach === "run")) return;
    coached.current = sim;
    const n = coachCount(kind);
    if (n >= COACH_TIMES) return setCoach(null);
    bumpCoach(kind);
    setCoach(kind);
    const t = setTimeout(() => setCoach((c) => (c === kind ? null : c)), kind === "pass" ? 3200 : 2600);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, sim, side]);
  /** Arcade: the ball carrier is played with swipes on the right half (swipe.ts), unless the old buttons are picked in settings. */
  const [swipes, setSwipes] = useState(true);
  const swipesRef = useRef(true);
  const flick = useRef<{ id: number; read: SwipeReader } | null>(null);
  /** What to do with that thumb, for the first few runs only. */
  const [hint, setHint] = useState(false);
  const hinted = useRef<PlaySim | null>(null);
  /** He has faked early once: that is never said again. */
  const [faked, setFaked] = useState(() => coachCount("fake") > 0);
  useEffect(() => {
    if (!arc) return;
    // (Settings can change while the field is up: both are read again as each down starts.)
    if (phase === "pre" || phase === "live") {
      setSwipes((swipesRef.current = movesPref() === "swipe"));
      try {
        setFree(localStorage.getItem(AIM_KEY) === "free");
      } catch {
        /* private mode: locked */
      }
    }
    const doing = arcNow.mode === "run" && phase === "run" ? ("swipe" as const) : arcNow.mode === "rush" ? ("rush" as const) : null;
    if (!doing || !swipesRef.current || !sim || hinted.current === sim) return void (!doing && setHint(false));
    hinted.current = sim;
    if (coachCount(doing) >= COACH_TIMES) return;
    bumpCoach(doing);
    setHint(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, sim, arcNow.mode]);
  /** On defense: which way on the screen the ball is from your man (the picture is turned round, so left and right are too). */
  const inward = (s: PlaySim): -1 | 1 => {
    const me = s.userDef ? s.byId.get(s.userDef) : undefined;
    return me && me.x < (s.carrier() ?? s.qb).x ? -1 : 1;
  };
  /** The swipe, as the runner's move (or, on defense, the way past the man blocking him). */
  const doSwipe = (w: Swipe | null) => {
    const s = simRef.current;
    if (!w || !s || s.result) return;
    if (inDuel(s) && s.oo!.guard) {
      // The corner: the picture is turned round, so left on the screen is right on the field.
      const f = w === "left" ? "right" : w === "right" ? "left" : w === "spin" ? "tap" : w;
      const was = s.oo!.said;
      if (s.phase === "pre") f !== "tap" && s.shade(f);
      else if (s.phase === "live") s.answer(f);
      else if (s.phase === "air") s.onBallAs(w === "up" ? 1 : w === "down" ? 2 : 0);
      if (cb.current.buzz && s.oo?.said !== was) haptic(s.oo!.said!.k === "held" || s.oo!.said!.k === "read" ? "medium" : "light");
      return;
    }
    if (s.holeOn && w !== "down") {
      const f = w === "spin" || w === "tap" ? "up" : w;
      if (s.hit(f) && cb.current.buzz) haptic(s.gap!.said!.k === "through" ? "medium" : "light");
      return;
    }
    if (inDuel(s)) {
      if (s.phase === "live") {
        const was = s.oo?.line, had = s.oo?.last;
        s.flick(w === "spin" ? "tap" : w);
        const now = s.oo;
        if (cb.current.buzz && (now?.line !== was || now?.last !== had)) haptic((now?.last !== had ? now?.last?.says === "open" : now?.line?.says === "by") ? "medium" : "light");
      }
      // The ball is coming: the press was when the thumb landed, the way it goes says how he catches it.
      else if (s.phase === "air") s.grabAs(w === "up" ? 1 : w === "down" ? 2 : w === "left" || w === "right" ? 3 : 0);
      return;
    }
    if (cb.current.side === "d") {
      const k = s.lockedBy ? rushFor(w, inward(s)) : null;
      if (k !== null) s.rushMove(k);
      return;
    }
    if (s.phase !== "run") return;
    const n = arcadeNow(s, "o", ballMine(s));
    if (n.mode !== "run") return;
    if (w === "left" || w === "right") s.juke(w === "left" ? -1 : 1);
    else if (w === "spin") s.spin();
    else if (w === "tap") s.truck();
    else if (w === "up") n.down === "dive" ? s.plunge() : s.hurdle();
    // (A quarterback who has taken off gives himself up instead.)
    else n.down === "slide" ? s.plunge() : s.juke(0);
  };
  const [isBullet, setIsBullet] = useState(false);
  /** Offense, ball in the air: the CATCH button is up. */
  const [airNow, setAirNow] = useState(false);
  /** A corner on his receiver, the ball on its way to him: swat, pick or hit. */
  const [theirBall, setTheirBall] = useState(false);
  const theirRef = useRef(false);
  /** Which play on the ball this one asks for, settled as it leaves the hand (sim.ooAsks). */
  const [asks, setAsks] = useState(0);
  /** That throw went to a man who was open: the catch is his, a timed tap only adds a clean catch on the run. */
  const [airOpen, setAirOpen] = useState(false);
  const airRef = useRef(false);
  const catchRing = useRef<HTMLSpanElement | null>(null);
  const [stick, setStick] = useState<[number, number]>([0, 0]);

  const phaseNow = useRef<FieldPhase>("pre");
  const setPhase = (p: FieldPhase) => {
    phaseNow.current = p;
    setPhaseState(p);
    cb.current.onPhase?.(p);
  };
  const setBullet = (b: boolean) => {
    bullet.current = b;
    setIsBullet(b);
  };

  const boardRef = useRef<{ want: typeof board; shown: string }>({ want: board, shown: "" });
  boardRef.current.want = board;
  // A new down.
  useEffect(() => {
    simRef.current = sim;
    touch.current = null;
    view.current.camY = 0;
    setBullet(false);
    setStick([0, 0]);
    bits.current = new Fx();
    tape.current = sim ? new Tape(sim) : null;
    canReplayRef.current = false;
    replayAt.current = null;
    setCanReplay(false);
    setReplaying(false);
    setPhase("pre");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sim]);

  // The 3D field: three.js comes down only when it's wanted, and a phone that can't draw it keeps the flat field.
  const sizeRef = useRef<() => void>(() => {});
  /** The old look: its field is being built beside the flat one; and once it is, what puts it there (between downs). */
  const soon = useRef<Stage | null>(null);
  const swap = useRef<(() => void) | null>(null);
  /** Before the snap the down waits for it, as it did when the page stood still for the building: nobody plays his first one on the flat field. (Never one that is on already, nor with somebody at the
   *  other phone.) A snap asked for meanwhile comes as soon as it is there. */
  const making = () => !!soon.current && !cb.current.human && notYet(simRef.current);
  const snapSoon = useRef<PlaySim | null>(null);
  const kitNow = useRef(kit);
  kitNow.current = kit;
  /** The arcade field is on its way down. */
  const coming = useRef(false);
  /** The stadium is still there from a kick or a card (stage-kept.ts): its last picture stays till the new men are made, as from one down to the next. Not between two phones, where a pick counts from the moment the field is seen. */
  const [kept] = useState(() => arcadeOn() && !human && !park && stageKept());
  const upSaid = useRef(kept);
  useEffect(startMounted, []);
  /** The field can be seen (Stage.up). Until then a cover over it, and nothing runs, unless there is somebody at the other phone. (Never for ever.) */
  const [fieldUp, setFieldUp] = useState(kept);
  useEffect(() => {
    if (kept) cb.current.onShown?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const report = useRef<Watched | null>(null);
  useEffect(() => {
    const w = (report.current = watchScreen(() => `Football, ${cb.current.park ? "five on five" : cb.current.career ? "career" : cb.current.human ? "ranked" : "big game"}`, () => stage.current?.facts() ?? {}));
    return () => w.close();
  }, []);
  const drops = useRef(0);
  useEffect(() => {
    if (fieldUp) return;
    // (Said to whoever waits for it as well: what is there now is all there will be.)
    const t = setTimeout(() => !upSaid.current && ((upSaid.current = true), setFieldUp(true), cb.current.onShown?.()), 60_000);
    return () => clearTimeout(t);
  }, [fieldUp]);
  useEffect(() => {
    if (!use3d) return;
    let dead = false;
    let lent: { stage: Stage; back: () => void } | null = null;
    let made: Promise<void> | null = null;
    coming.current = arcadeOn();
    void Promise.all([import("./stage3d").then((m) => m.stageReady().then(() => m)), import("./overlay3d")])
      .then(([m, o]) => {
        coming.current = false;
        if (dead || !glCanvas.current || !m.canStage()) return;
        const now = (lent = m.borrowStage(glCanvas.current));
        // (It went after all: another field, or the graphics are gone. Then it is a first picture like any other.)
        if (kept && !now.kept) (upSaid.current = false), setFieldUp(false);
        const { stage: st } = lent, up = () => {
          swap.current = soon.current = null;
          stage.current = st;
          over.current = o.drawOverlay3d;
          sizeRef.current();
        };
        if (arcadeOn()) return up();
        soon.current = st;
        sizeRef.current();
        const c9 = () => cb.current.career;
        made = st.buildAhead(() => (simRef.current ? { sim: simRef.current, kit: kitNow.current, gear: c9()?.gear ?? NO_ANIMS, looks: c9()?.looks ?? NO_LOOKS } : null), () => !dead).catch(() => undefined);
        void made.then(() => void (!dead && (swap.current = up)));
      })
      .catch(() => {
        coming.current = false;
        stage.current = null;
      });
    return () => {
      dead = true;
      stage.current = soon.current = swap.current = null;
      // (Not let go of while its paints are still being built.)
      if (made) void made.then(() => lent?.back());
      else lent?.back();
    };
  }, [use3d]);

  // Size the canvas to its box.
  useEffect(() => {
    const box = wrap.current;
    const cv = canvas.current;
    if (!box || !cv) return;
    const fit = () => {
      // Layout size, not the box on the real screen: the game may be drawn turned sideways.
      const dpr = Math.min(3, window.devicePixelRatio || 1);
      const w = Math.max(200, Math.round(box.clientWidth));
      const h = Math.max(200, Math.round(box.clientHeight));
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      cv.style.width = `${w}px`;
      cv.style.height = `${h}px`;
      fitView(view.current, w, h);
      cv.getContext("2d")?.setTransform(dpr, 0, 0, dpr, 0, 0);
      (stage.current ?? soon.current)?.resize(w, h, Math.min(2, dpr));
    };
    sizeRef.current = fit;
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(box);
    // iPhones: keep the long-press menu and text selection from taking a held finger off the field.
    const stop = (ev: Event) => ev.preventDefault();
    cv.addEventListener("touchstart", stop, { passive: false });
    cv.addEventListener("contextmenu", stop);
    return () => {
      ro.disconnect();
      cv.removeEventListener("touchstart", stop);
      cv.removeEventListener("contextmenu", stop);
    };
  }, []);

  /** Where the slingshot is pointing right now, in yards. */
  const aimOf = (s: PlaySim, t: Extract<Touch, { kind: "aim" }>) => {
    // The throw goes opposite to the pull, in any direction except clearly backwards (see slingshot).
    if (t.pull && t.pull !== "pull") return null;
    const sl = slingshot(t.cx - t.x, t.cy - t.y, FULL_PULL);
    if (!sl) return null;
    const d = Math.max(3, sl.power * s.armRange);
    const [rawX, rawY] = [s.qb.x + sl.dx * d, s.qb.y + sl.dy * d];
    // What's drawn is what gets thrown: the same question the throw itself asks (who is this pointing at, and where
    // will the ball meet him), so the arc ends where the ball will land and the man it's going to is lit up.
    const a = s.aimAt(rawX, rawY, bullet.current ? "bullet" : "lob", freeAim.current);
    return { x: a.x, y: a.y, rawX, rawY, on: a.on ? a.to.id : null, kind: a.kind };
  };

  // The loop: fixed 60 steps a second for the play, one drawing per frame.
  useEffect(() => {
    let raf = 0;
    let prev = performance.now();
    let acc = 0;
    // What was drawn somewhere else than the game has it, put back before the frame is over: nothing ever steps from it.
    let unput: (() => void) | null = null;
    const draws = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.max(0, Math.min(0.1, (now - prev) / 1000));
      prev = now;
      const s = simRef.current;
      const c = canvas.current?.getContext("2d");
      // (Never in the middle of a play.)
      if (swap.current && (!s || notYet(s) || s.result)) swap.current();
      if (snapSoon.current && !soon.current) {
        if (snapSoon.current === s && s.phase === "pre" && !cb.current.locked && !cb.current.covered && !cb.current.calling) s.snap();
        snapSoon.current = null;
      }
      const o9 = stage.current;
      if (o9) {
        o9.recovers = !cb.current.human && o9.ahead;
        // (The phone let go of the graphics: all of it has to be built again. The cover, and the play stands still, as when it was first loading.)
        if (o9.chip !== drops.current) {
          drops.current = o9.chip;
          if (upSaid.current) ((upSaid.current = false), setFieldUp(false), cb.current.onDark?.());
        }
      }
      if (!upSaid.current && !coming.current && (stage.current?.up ?? true)) ((upSaid.current = true), stage.current && report.current?.up(), setFieldUp(true), cb.current.onShown?.());
      if (upSaid.current) startUp();
      if (stage.current) report.current?.frame(now);
      if (!s || !c) return;
      const v = view.current;
      fx.current.clock += dt;
      // A beat of slow motion on the big moments (the play itself still takes the same steps).
      fx.current.slow = Math.max(0, fx.current.slow - dt);
      // A held frame on the big hits: the play stops dead for a few hundredths of a second, then carries on.
      fx.current.freeze = Math.max(0, fx.current.freeze - dt);
      if (fx.current.koIn > 0 && (fx.current.koIn -= dt) <= 0) fx.current.freeze = 0.1;
      // A solo game stops while the pause menu is up. (The catch is never slowed down: it has to play the same online.)
      const waits = first.on && waitsForHim(performance.now(), s.phase === "live" && halved(s));
      if (first.on) setWaiting(waits);
      const held = (isPaused() || !upSaid.current || making() || waits) && !cb.current.human;
      acc += fx.current.freeze > 0 || held ? 0 : dt * (fx.current.slow > 0 ? 0.35 : s.arc && cb.current.career?.idle?.() ? 1.5 : 1);
      const onD = cb.current.side === "d";
      if (((onD && !cb.current.human) || cb.current.career?.job === "skill") && s.phase === "pre") {
        // The offense breaks the huddle and snaps it a beat after you say you're ready.
        readyFor.current = cb.current.ready && upSaid.current && !making() ? readyFor.current + dt : 0;
        // The offense is the one who snaps it in a real game, so there's no wait: Ready means go.
        if (readyFor.current > 0.1) {
          s.snap();
          readyFor.current = 0;
          setPhase("live");
        }
      }
      while (acc >= DT) {
        acc -= DT;
        if (cb.current.career) cb.current.career.step();
        else {
          if (onD && !cb.current.human) (s.phase === "run" && s.o.play.kind !== "run" && !s.scramble && s.ball.held !== s.qb.id ? cpuCarry(s) : botStep(s));
          s.step(DT);
        }
      }
      const frameEvents = s.events.splice(0);
      const o0 = stage.current;
      ears?.frame(s, myMan(s, onD), dt, { seen: o0 ? (x, y, z) => { const p = o0.project(x, y, z); return p[3] ? [p[0], p[1]] : null; } : undefined, w: view.current.w, feet: o0?.feetOf(myMan(s, onD)) ?? -1, hips: o0 ? (id) => o0.hipsOf(id) : undefined, paused: held || replayAt.current !== null });
      if (frameEvents.some((e) => e === "motion" || e === "set" || e === "audible" || e === "shift")) cb.current.onLine?.();
      if (arc && cb.current.career?.job === "skill" && s.t < EARLY && frameEvents.some((e) => e === "cut:good" || e === "cut:none") && fakes(s, cb.current.career.me)) bumpCoach("fake"), setFaked(true);
      for (const e of frameEvents) {
        // On defense the screen moves you to the play: the ball's in the air, or somebody just got it.
        if (onD && cb.current.autoSwitch && !cb.current.career && (e.startsWith("throw:") || e === "catch" || e === "handoff" || e === "scramble")) {
          if (s.switchDef(1)) touch.current = null;
        }
        // A beat of slow motion when the ball goes up, so there's time to find it (not online: both phones share one clock).
        if (onD && !cb.current.human && e.startsWith("throw:")) fx.current.slow = Math.max(fx.current.slow, 0.45);
        if (e === "perfect") bits.current.ring(s.ball.x, s.ball.y, "#5ad1ff", 0.6);
        if (e === "sack" || e === "pick" || e === "fumble" || e === "broken") fx.current.shake = 7;
        if (e === "pick") touch.current = null;
        if (e === "catch" || e === "ankles") fx.current.shake = 2.5;
        if (e === "td") fx.current.shake = 5;
        if (e === "td" || e === "pick" || (e === "catch" && !cb.current.human && (s.ball.y > 18 || s.o.los + s.ball.y >= 100))) fx.current.slow = 0.45;
        // A catch he had to work for gets a beat of slow motion and a push in, so you see him bring it down.
        if (/^catch:(dive|jump|onehand|toe|traffic):/.test(e) || e.startsWith("placed:2")) {
          // (Not online: both phones share one clock.)
          if (!cb.current.human) fx.current.slow = Math.max(fx.current.slow, 0.6);
          fx.current.punch = Math.max(fx.current.punch, 0.8);
        }
        // The hit lands: hold the frame (never online, where both phones share one clock) and punch the camera in.
        const solo = !cb.current.human;
        if (e === "sack" || e === "pick" || e === "fumble" || e === "truck" || e === "broken") {
          if (solo && fx.current.koIn <= 0) fx.current.freeze = 0.09;
          fx.current.punch = 1;
        } else if (e === "pass" || e === "run") {
          if (solo && fx.current.koIn <= 0) fx.current.freeze = 0.045;
          fx.current.punch = Math.max(fx.current.punch, 0.45);
        } else if (e === "td") {
          fx.current.punch = 1;
          fx.current.wash = 1;
          fx.current.washColor = s.phase === "ret" || s.result?.kind === "int" || s.result?.kind === "fum" ? "#ffffff" : kit.oc;
        }
        if (e === "pick" || e === "fumble") {
          fx.current.wash = 0.7;
          fx.current.washColor = onD ? "#3ddc84" : "#f04a4a";
        }
        if (e.startsWith("snag:")) {
          // Say how the tap went, over the man it was thrown to.
          const who = s.ball.held ?? s.result?.target ?? "";
          bits.current.tags.push({ id: who, text: e === "snag:perfect" ? "PERFECT TIMING" : e === "snag:good" ? "GOOD TIMING" : cb.current.park ? parkWord("TOO EARLY") : "TOO EARLY", life: 1.3, plain: true });
        }
        if (s.arc) {
          const word = arcadeWord(e);
          if (word) {
            bits.current.tags = bits.current.tags.filter((t) => t.id !== word.id);
            bits.current.tags.push({ id: word.id, text: cb.current.park ? overMe(e, word.text, cb.current.career?.me) : word.text, life: 1.1, plain: !word.big });
          }
          // A clean one stops the world for a blink, the way a big hit does.
          if ((e.startsWith("beat:") && e.endsWith(":2")) || e.startsWith("bighit:")) {
            if (!cb.current.human) fx.current.freeze = 0.06;
            fx.current.punch = 1;
          }
          if (e.startsWith("ko:")) {
            // (Never held online, where both phones share one clock, or with motion turned down.)
            // It starts a few frames in, when both men are in the pose: held on the first one he would still be running.
            if (!cb.current.human && !calm.current) fx.current.koIn = 0.07;
            fx.current.punch = 1;
            fx.current.shake = 12;
            // One big word, in place of the small ones over the two men.
            const [, , by, on] = e.split(":");
            bits.current.tags = bits.current.tags.filter((t) => t.id !== by && t.id !== on);
            // (Park: only what he did or what was done to him, and which of the two it was.)
            const me = cb.current.career?.me, says = koSays(e);
            if (says) (!cb.current.park || by === me ? setKo({ text: says, of: s }) : on === me && setKo({ text: "HE FLATTENED YOU", of: s }));
            // (Not the tackler a runner flattened: that play goes on without him.)
            if (!e.startsWith("ko:koTruck")) koOn.current = { of: s, on: on ?? "" };
          }
          if (e.startsWith("fire:")) {
            fx.current.wash = 0.6;
            fx.current.washColor = "#ffb02e";
          }
        }
        bits.current.on(e, s, kit);
        if (ears) ears.event(e, s, onD, myMan(s, onD));
        react(e, s, onD, cb.current.buzz, ears ? none : plain, ears ? () => undefined : crowdBed);
      }
      // A receiver's takeover at its moment: its name over him, and no second word next to it (takes/rec.ts).
      if (s.o.take) {
        const by = s.o.take.by, e = frameEvents.find((x) => recSays(x, s.o.take!.what)), says = e && recSays(e, s.o.take.what), was = bits.current.tags.find((t) => t.id === by && t.take);
        if (says || was) bits.current.tags = [...bits.current.tags.filter((t) => t.id !== by && t.text !== "SPUN HIM!"), says ? { id: by, text: says, life: TAG_WAITS + SHOWS, take: true } : was!];
      }
      for (const e of cb.current.early?.(s) ?? []) stage.current?.early(s, e);
      stage.current?.events(s, s.arc ? frameEvents.map((e) => stageWord(e, s.o.take)) : frameEvents);
      // The ball is up: show CATCH, with a ring that closes as it comes down (press as the ring meets the button).
      const up = !onD && s.phase === "air" && !!s.ball.air && (!cb.current.career || s.ball.air.to === cb.current.career.me);
      const mine = ballMine(s);
      if (mine !== mineRef.current) setMineNow((mineRef.current = mine));
      const cz0 = cb.current.career;
      if (cz0) {
        const m = mine && cz0.job !== "def" && s.phase === "run" && !s.canKeep ? null : padOf(s, cz0.me, cz0.job);
        if (m !== padRef.current) setPadMode((padRef.current = m));
        if (m === "rush" && s.tellNow !== tellRef.current) setTell((tellRef.current = s.tellNow));
      }
      if (s.arc) {
        const side = cb.current.side ?? "o";
        const n = arcadeNow(s, side, s.phase === "air" ? up : mine);
        if (nowKey(n) !== arcKey.current) (arcKey.current = nowKey(n)), setArcNow(n);
        if (n.mode === "rush" && s.tellNow !== tellRef.current) setTell((tellRef.current = s.tellNow));
      }
      const theirs = onD && s.phase === "air" && inDuel(s) && s.oo!.guard;
      if (theirs !== theirRef.current) {
        setTheirBall((theirRef.current = theirs));
        if (theirs) setAsks(s.ooAsks);
      }
      if (up !== airRef.current) {
        setAirNow((airRef.current = up));
        if (up) setAirOpen(s.catchIsOpen), setAsks(s.ooAsks);
      }
      if ((up || (s.arc && onD && s.phase === "air")) && s.ball.air && catchRing.current) {
        const left = Math.max(0, s.ball.air.dur - s.ball.air.t);
        catchRing.current.style.transform = `scale(${1 + Math.min(0.7, left * 0.9)})`;
        catchRing.current.style.opacity = left <= 0.5 ? "1" : "0.45";
      }
      bits.current.step(dt, s);
      cb.current.onFrame?.(s, frameEvents);
      const tp = tape.current;
      if (tp && tp.sim === s && replayAt.current === null) {
        tp.record(dt, frameEvents);
        if (s.result && tp.big && !canReplayRef.current) setCanReplay((canReplayRef.current = true));
      }
      if (onD) {
        const da = defAct(s);
        const act = s.phase === "ret" ? "ret" : da === "hit" && s.phase !== "run" ? "cover" : da;
        if (act !== dActRef.current) setDAct((dActRef.current = act));
      }
      fx.current.shake *= 0.86;
      fx.current.punch *= Math.pow(0.0025, dt);
      fx.current.wash = Math.max(0, fx.current.wash - dt * 1.1);
      // The ball was snapped somewhere other than this screen's own tap (the other phone, online): show the controls.
      if (!s.result && phaseNow.current === "pre" && s.phase !== "pre" && s.phase !== "motion") setPhase(!onD && s.runner ? "run" : "live");
      if (s.result && seen.current.reported !== s) {
        seen.current.reported = s;
        touch.current = null;
        setPhase("done");
        cb.current.onResult(s.result, s);
      } else if (!onD && !s.result && s.phase === "run" && seen.current.run !== s) {
        seen.current.run = s;
        touch.current = null;
        setPhase("run");
      }
      // Camera: the line before the throw, then the ball.
      // A pick being run back goes the other way, so the camera looks ahead of him that way.
      const back = s.phase === "ret" || s.result?.kind === "int";
      const focus = back ? s.ball.y - 12 : s.phase === "air" ? s.ball.y - 6 : s.phase === "run" || s.phase === "done" ? s.ball.y - 5 : Math.min(0, s.qb.y + 7);
      // The field fills the screen and the HUD floats on it, so the line of scrimmage is kept clear of whatever is
      // open at the bottom (the call sheet before the snap, the controls during the play).
      const cover = deck.current?.offsetHeight ?? 0;
      const wantAnchor = onD ? 0.64 : s.phase === "pre" || s.phase === "motion" ? Math.max(0.4, Math.min(0.76, (v.h - cover - 8.5 * v.s) / v.h)) : 0.76;
      v.anchor += (wantAnchor - v.anchor) * Math.min(1, dt * 7);
      // Follow the ball the whole way: the camera only stops when the back of the end zone is just under the scoreboard
      // (or, going the other way, when the other end zone is at the bottom), so a long touchdown ends in the paint.
      const maxCam = 110 - s.o.los - (v.h * (v.anchor - 0.12)) / v.s;
      const minCam = back ? -s.o.los - 10 + (v.h * (1 - v.anchor - 0.1)) / v.s : -6;
      const want = Math.max(Math.min(minCam, 0), Math.min(maxCam, focus));
      // Ease toward it, quicker when the ball is getting away from the camera.
      const gap = want - v.camY;
      v.camY += gap * Math.min(1, dt * (3.5 + Math.min(4, Math.abs(gap) * 0.25)));
      const t = touch.current;
      const aim = t?.kind === "aim" && s.phase === "live" ? aimOf(s, t) : null;
      const o3 = stage.current;
      const bd = boardRef.current;
      if (o3 && bd.want && bd.shown !== bd.want.join()) (bd.shown = bd.want.join()), o3.score(...bd.want);
      const overlay = {
        clock: fx.current.clock,
        // Phones set to reduce motion get a still camera: no shake, no punch-in, no flash of color.
        shake: calm.current ? 0 : fx.current.shake,
        punch: calm.current ? 0 : fx.current.punch,
        wash: !calm.current && fx.current.wash > 0.01 ? { color: fx.current.washColor, a: fx.current.wash } : undefined,
        toGo,
        fx: bits.current,
        side: cb.current.side,
        plain: cb.current.calling,
        flip: onD,
        me: cb.current.career?.me,
        under: cb.current.career?.under,
        comes: cb.current.career?.comes,
        star: cb.current.career?.star,
        last: cb.current.career?.last,
        cut: cb.current.career?.job === "skill" && s.phase === "live" && !cb.current.calling ? s.nextBreak() : undefined,
        aim: aim && t?.kind === "aim" ? { x: aim.x, y: aim.y, kind: aim.kind, on: aim.on, free: freeAim.current, settle: Math.min(1, (now - t.dragAt) / 450), pull: [t.x, t.y, t.cx, t.cy] as [number, number, number, number] } : undefined,
      };
      // (Before anybody is drawn: the opening makes all the men, and the first down keeps them as they are.)
      if (o3) {
        o3.anims = cb.current.career?.anims ?? NO_ANIMS;
        o3.gear = cb.current.career?.gear ?? NO_ANIMS;
        o3.looks = cb.current.career?.looks ?? NO_LOOKS;
        o3.career = !!cb.current.career;
        // (Two phones: each man is drawn exactly where the other phone has him.)
        o3.twoPhones = cb.current.human || cb.current.pair;
      }
      if (o3 && over.current && tp && replayAt.current !== null) {
        // Instant replay: the tape at half speed from a low side angle that swings as the play develops.
        const at0 = replayAt.current;
        // (New look: from just before the throw or the hole, a long way quickly, eight seconds at most. replay-plan.ts.)
        const pl = plan.current, rate = pl ? pl.rate(planAt.current) : 0.5;
        if (pl && !isPaused()) planAt.current += dt * rate;
        const at1 = pl ? tp.frameAt(planAt.current) : at0 + dt * 60 * 0.5;
        replayAt.current = at1;
        const shown = tp.view(at1);
        for (let i = Math.floor(at0) + 1; i <= Math.floor(at1) && i < tp.frames.length; i++) o3.events(shown, tp.frames[i]?.events ?? []);
        const k = pl ? Math.min(1, (planAt.current - pl.from) / Math.max(0.1, pl.to - pl.from)) : at1 / tp.frames.length;
        const low = tp.koAt >= 0;
        o3.aim({ fx: shown.ball.x, fy: shown.ball.y, back: low ? 6.5 : 11, height: low ? 1.7 : 4.2, ahead: 0, flip: onD, lift: 0, speed: 5, orbit: 1.15 - k * 0.9 }, dt, camSim.current !== shown);
        camSim.current = shown;
        const ov = { clock: fx.current.clock, shake: 0, toGo, side: "d" as const };
        o3.frame(shown, kit, ov, dt * rate);
        over.current(c, o3, v.w, v.h, shown, kit, ov);
        if (pl ? planAt.current >= pl.to + 0.15 : at1 >= tp.frames.length + 20) {
          replayAt.current = null;
          setReplaying(false);
        }
      } else if (o3 && leaving.current.frame(cb.current.career?.leaves, o3, isPaused() ? 0 : dt, () => (cb.current.sound && sfx.cheer(true), footballLeaves(s, cb.current.career!.me, onD ? "d" : "o", v.w / v.h, o3.tallOf(cb.current.career!.me) || undefined)), (shot, cam, _cut, t) => {
        o3.aim(cam, dt, true);
        o3.frame(shot.view, kit, { ...overlay, me: undefined, last: undefined, star: undefined, under: undefined, plain: true, ovation: true, out: (shot as { out?: (t: number) => WayOut }).out?.(t), toGo: 0, shake: 0, side: "o" }, dt);
        c.clearRect(0, 0, v.w, v.h);
      }, () => cb.current.career?.leaves?.done())) {
        camSim.current = null;
      } else if (o3 && intro.frame(o3, isPaused() || !upSaid.current ? 0 : dt, s.phase !== "pre" || !!s.result || covered, () => (MOVES.every((m) => has(m, "nfl")) ? footballShow(s, onD ? "d" : "o") : null), (shot, cam, cut) => {
        // Before the first snap: the scene's own men and camera, or the game's camera for its last shot. Nothing of the game on top.
        const game = camFor(s, onD, 0, v.h, v.w > v.h);
        if (!cam && cut) o3.aim({ ...game, back: game.back * 1.45, height: game.height * 1.7, orbit: onD ? -0.22 : 0.22, speed: 9 }, dt, true);
        else o3.aim(cam ?? game, dt, cut || !!cam);
        o3.frame(shot.view, kit, { ...overlay, plain: true, toGo: 0, shake: 0, side: "o" }, dt);
        c.clearRect(0, 0, v.w, v.h);
      })) {
        camSim.current = null;
      } else if (o3 && over.current) {
        // (The scene ended on this very line-up: the camera is already where a down opens.)
        if (camSim.current === null && intro.landed()) camSim.current = s;
        // 3D: the camera sits behind your team and follows the play; words and thin lines go on the canvas above.
        const want = camFor(s, onD, cover, v.h, v.w > v.h);
        // A knockout that ended the down: in low and close on the man it happened to, so it can be seen through a pile.
        const hit = koOn.current?.of === s && s.result && !calm.current ? s.byId.get(koOn.current.on) : undefined;
        if (hit) Object.assign(want, { fx: hit.x, fy: hit.y, back: 7.4, height: 3.1, ahead: 0, pan: 0.9, speed: 9, lift: Math.max(want.lift, 18) });
        // Career, a back or receiver: the camera is on him until the ball is somebody's.
        const cm = cb.current.career?.job === "skill" ? s.byId.get(cb.current.career.me) : undefined;
        if (cm && (s.phase === "pre" || s.phase === "motion")) want.fx = (want.fx + cm.x) / 2;
        else if (cm && s.phase === "live") Object.assign(want, { fx: cm.x, fy: Math.max(s.qb.y + 3, cm.y - 2), pan: 0.8 });
        // Somebody else has it: he has a block to throw, so keep him and the man he's after in the picture.
        else if (cm && s.phase === "run" && !ballMine(s)) Object.assign(want, { fx: cm.x * 0.6 + s.ball.x * 0.4, fy: Math.min(cm.y - 1, s.ball.y + 6), back: want.back + 3, height: want.height + 5, pan: 0.8 });
        Object.assign(want, cb.current.career?.cam?.(s, want));
        if (cb.current.career?.last) Object.assign(want, o3.lastShot(s, cb.current.career.last));
        // Receiver against corner: close behind him, from the line-up until the ball is somebody's.
        if (cb.current.career && inDuel(s)) Object.assign(want, duelShot(s, v.w > v.h));
        if (cb.current.career && inHole(s)) Object.assign(want, holeShot(s, v.w > v.h));
        // A new down opens on a high, wide shot off to one side and settles in behind your team.
        // (Not when the play on the same down changed: that flew the camera in from the stands on every tap of the sheet.)
        const was = camSim.current;
        const sameDown = !!was && was !== s && !was.result && was.phase === "pre" && was.o.los === s.o.los;
        // Career: his takeover has just come on. A cut to him from the front, a slow push in, and a cut back.
        const star = cb.current.career?.star && !calm.current && s.phase === "pre" ? s.byId.get(cb.current.career.me) : undefined;
        const starred = starOf.current;
        starOf.current = star ? s : null;
        const hidden = cb.current.covered;
        if (hidden) introFor.current = s.o.los;
        if (star) o3.aim(starShot(star, onD, starred === s, v.w > v.h, s.ents.filter((e) => e !== star)), dt, starred !== s);
        else if (starred === s) o3.aim(want, dt, true);
        else if (((was !== s && !sameDown) || (introFor.current !== null && !hidden)) && s.phase === "pre") {
          introFor.current = null;
          o3.aim({ ...want, back: want.back * 1.45, height: want.height * 1.7, orbit: onD ? -0.22 : 0.22, speed: 9 }, dt, true);
        } else o3.aim(want, dt, was !== s && !sameDown);
        camSim.current = s;
        // (Bodies move at the speed the down does: slow motion used to slow the play and not the players' own moves.)
        // (Free football: what the clock has left over after its whole steps. The ball in the air is drawn that much farther on. Every other game: nothing.)
        unput = cb.current.ahead?.(s, dt) ?? null;
        o3.stepPast = s.free ? acc : 0;
        o3.frame(s, kit, overlay, fx.current.freeze > 0 ? dt * 0.1 : fx.current.slow > 0 ? dt * 0.35 : dt);
        over.current(c, o3, v.w, v.h, s, kit, overlay);
        if (s.oo && !cb.current.calling) drawDuel(c, o3, s, v.w, v.h, cb.current.park);
        if (s.gap && !cb.current.calling) drawHole(c, o3, s, v.w, v.h);
        if (s.arc && !cb.current.calling) drawFire(c, o3, s, fx.current.clock);
        if (s.arc && !cb.current.calling && !inDuel(s)) drawArcade(c, o3, s, { swipe: swipesRef.current, side: cb.current.side ?? "o", mine, w: v.w, h: v.h, clock: fx.current.clock });
      } else if (coming.current) {
        // (Arcade look: evening dark for the moment before the field is there, never a flash of the plain flat one.)
        // (With the stadium still there its last picture shows through.)
        if (kept) c.clearRect(0, 0, v.w, v.h);
        else (c.fillStyle = "#0a0f2c"), c.fillRect(0, 0, v.w, v.h);
      } else drawFrame(c, v, s, kit, overlay);
    };
    const frame = (now: number) => {
      try {
        draws(now);
      } finally {
        unput?.();
        unput = null;
      }
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [kit, toGo]);

  // ---- the field
  /** The spot on the grass under a touch (yards). */
  const worldAt = (px: number, py: number): [number, number] => {
    const st = stage.current;
    if (!st) return toWorld(view.current, px, py);
    // `at` turns a defender's touches around for the flat field; the 3D camera is really on that side, so turn them back.
    return cb.current.side === "d" ? st.unproject(view.current.w - px, view.current.h - py) : st.unproject(px, py);
  };
  const at = (e: PEvent): [number, number] => {
    const [lx, ly, w, h] = localXY(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect());
    // On defense the field is drawn turned around, so a touch is turned around too.
    return cb.current.side === "d" ? [w - lx, h - ly] : [lx, ly];
  };
  const onDown = (e: PEvent) => {
    // Arcade: a tap anywhere ends the replay.
    if (replayAt.current !== null && simRef.current?.arc) {
      replayAt.current = null;
      setReplaying(false);
      return;
    }
    const s = simRef.current;
    // (While the coach's card is up a corner picks his side of the receiver; nothing else on the field answers yet.)
    const shading = !!s && s.phase === "pre" && inDuel(s) && s.oo!.guard && cb.current.side === "d";
    if ((cb.current.locked && !shading) || cb.current.covered || cb.current.calling) return;
    if (!s) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const [px, py] = at(e);
    // Receiver against corner, he the corner: the right half is his flicks, before the snap too (which side of him he stands on).
    if (cb.current.side === "d" && inDuel(s) && s.oo!.guard && !flick.current) {
      const [lx, ly, lw] = localXY(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect());
      if (lx > lw * 0.42) {
        if (s.phase === "air") s.onBall(0);
        flick.current = { id: e.pointerId, read: new SwipeReader(performance.now(), lx, ly) };
        return;
      }
    }
    if (cb.current.locked) return;
    if (cb.current.side === "d" && s.phase !== "pre" && !s.result) {
      // During the play the whole right half of the field is the action button, and a quick tap on the left half switches.
      const [lx, ly, lw] = localXY(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect());
      if (lx > lw * 0.5) {
        if (s.arc && swipesRef.current && s.lockedBy) {
          // Held up: the swipe is the way he tries to get past.
          if (!flick.current) flick.current = { id: e.pointerId, read: new SwipeReader(performance.now(), lx, ly) };
          return;
        }
        const a = { id: e.pointerId, at: performance.now(), x: lx, y: ly, fired: false };
        act.current = a;
        // Getting off a block or making the tackle can't wait for the finger to lift. With the ball in the air the
        // lift decides it: a tap swats, a swipe up goes for the interception.
        if (s.phase !== "ret" && defAct(s) !== "swat") {
          if (s.arc && s.lockedBy) void 0;
          else if (s.arc && s.phase === "live" && s.canJump) s.jumpRoute();
          else if (s.arc && s.phase === "live") void 0;
          else if (cb.current.career && padRef.current === "rush") void 0;
          else if (cb.current.career && padRef.current === "cover") s.jumpRoute();
          else if (defAct(s) === "shed") s.shed();
          else s.lunge();
          a.fired = true;
        }
        return;
      }
    }
    if (cb.current.side === "d") {
      // On defense: before the snap a tap picks the defender you'll control; during the play a drag is his stick.
      // Before the snap: a tap on a defender takes him, a drag walks your man to where you want him.
      if (!s.result) touch.current = { kind: "steer", id: e.pointerId, at: performance.now(), x: px, y: py };
      return;
    }
    // Receiver against corner: the right half is the flicks (at the line, the breaks, the catch), the left half his feet.
    if (inDuel(s) && s.phase !== "pre" && !flick.current) {
      const [lx, ly, lw] = localXY(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect());
      if (lx > lw * 0.42) {
        if (s.phase === "air") s.grab(0);
        flick.current = { id: e.pointerId, read: new SwipeReader(performance.now(), lx, ly) };
        return;
      }
    }
    if (s.arc && swipesRef.current && s.phase === "run" && ballMine(s) && !flick.current) {
      // The ball is his: anywhere on the right half is the moves, anywhere on the left half steers.
      const [lx, ly, lw] = localXY(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect());
      if (lx > lw * 0.5) {
        flick.current = { id: e.pointerId, read: new SwipeReader(performance.now(), lx, ly) };
        return;
      }
    }
    const cz = cb.current.career;
    if (cz && cz.job !== "def") {
      // Career: before the snap nothing on the grass is his to touch unless he's the quarterback.
      if (cz.job === "skill" && (s.phase === "pre" || s.phase === "motion")) return;
      if (myFeet(s)) {
        // A back or receiver: a thumb on the grass is his stick; with the ball coming to him it is also the catch.
        if (s.phase === "air" && s.ball.air?.to === cz.me) s.grab();
        touch.current = { kind: "steer", id: e.pointerId, at: performance.now(), x: px, y: py };
        return;
      }
      // The quarterback has handed it off or thrown it: the rest of the play isn't his.
      if (cz.job === "qb" && (s.phase === "air" || (s.phase === "run" && !ballMine(s)))) return;
    }
    // The passer's left half moves him and never throws. (The tap that snaps it counts too: that thumb can stay down and move him.)
    if (halved(s) && (s.phase === "pre" || s.phase === "motion" || s.phase === "live") && !walk.current && touch.current?.id !== e.pointerId) {
      const [lx, ly, lw] = localXY(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect());
      if (thumbAt(lx, lw) === "move") {
        walk.current = { id: e.pointerId, at: performance.now(), x: lx, y: ly, far: false, live: s.phase === "live" };
        if (s.phase === "live") return;
      }
    } else if (halved(s) && s.phase === "live" && walk.current) {
      // (A second finger on the left is nobody's throw either.)
      const [lx, , lw] = localXY(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect());
      if (thumbAt(lx, lw) === "move") return;
    }
    if (s.phase === "air") {
      // The ball's in the air: any touch on the field is the catch button.
      s.grab();
      return;
    }
    if (s.phase === "pre" || s.phase === "motion") {
      // A tap on (or near) one of your backs or receivers picks him for a hot route. How near is measured on the
      // screen, in thumb widths: judged in yards, a tap a hair off a small, far-away receiver used to snap the ball.
      if ((cb.current.onPick || s.o.take?.what === "audible") && s.phase === "pre") {
        const st = stage.current;
        let best: Slot | null = null;
        let bd = 46;
        for (const r of s.skill) {
          let d: number;
          if (st) {
            const [fx0, fy0] = st.project(r.x, r.y, 0);
            const head = st.headOf(r.id);
            // Anywhere on his body counts, not just his feet.
            const ty = head ? Math.max(Math.min(fy0, head[1]), Math.min(Math.max(fy0, head[1]), py)) : fy0;
            d = Math.hypot(fx0 - px, ty - py);
          } else {
            const [wx, wy] = worldAt(px, py);
            d = Math.hypot(r.x - wx, r.y - wy) * view.current.s;
          }
          if (d < bd) [best, bd] = [r.role as Slot, d];
        }
        // (A takeover that changes routes: a tap on a man is that, and a tap on the grass still snaps.)
        if (best && s.o.take?.what === "audible") {
          s.reroute(best);
          if (cb.current.buzz) haptic("light");
          return;
        }
        // Arcade: a quick tap always snaps, wherever it lands; holding on a man is what picks him. (A thumb going for the
        // snap used to give the nearest receiver a new route.) With his tray already open a tap still goes to the next man.
        if (best && s.arc && !cb.current.busy) {
          const slot = best;
          if (hold.current) clearTimeout(hold.current.timer);
          const timer = setTimeout(() => {
            hold.current = null;
            if (simRef.current !== s || s.phase !== "pre" || cb.current.covered || cb.current.calling) return;
            if (cb.current.buzz) haptic("medium");
            cb.current.onPick?.(slot);
          }, 340);
          hold.current = { id: e.pointerId, timer };
          return;
        }
        if (best && cb.current.onPick) return cb.current.onPick(best);
      }
      // With a tray open a tap on the grass only puts it away.
      if (cb.current.busy) return cb.current.onPick?.(null);
      if (making()) return void (snapSoon.current = s);
      s.snap();
      return;
    }
    // A second finger while aiming flips lob / bullet.
    if (touch.current && touch.current.id !== e.pointerId) {
      if (touch.current.kind === "aim") setBullet(!bullet.current);
      return;
    }
    const now = performance.now();
    if (s.phase === "live") touch.current = { kind: "aim", id: e.pointerId, at: now, x: px, y: py, cx: px, cy: py, dragAt: now, ...(halved(s) ? { pull: "none" as const } : {}) };
    else if (s.phase === "run") touch.current = { kind: "steer", id: e.pointerId, at: now, x: px, y: py };
  };
  /** He is the passer and the picture is halved for his thumbs: in the arcade game, and against a person (ranked and online, with either look: Cory, Dec 31). */
  const halved = (s: PlaySim) => THUMBS.halves && !!(s.arc || cb.current.human) && cb.current.side === "o" && !cb.current.pair && (!cb.current.career || cb.current.career.job === "qb") && !inDuel(s);
  /** His left thumb, wherever it is: the stick moves with it. */
  const movedHim = () => {
    first.moved = true;
    thumbMoved();
  };
  const walked = (dx: number, dy: number) => {
    const s = simRef.current;
    setStick([dx, dy]);
    if (dx || dy) movedHim();
    if (s?.phase === "live") s.moveQb(dx, -dy);
    else if (s?.phase === "run" && ballMine(s)) s.steerDir(dx, -dy);
  };
  const onMove = (e: PEvent) => {
    const s = simRef.current;
    const t = touch.current;
    if (walk.current?.id === e.pointerId) {
      const w = walk.current, [lx, ly] = localXY(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect());
      if (Math.hypot(lx - w.x, ly - w.y) >= 10) w.far = true;
      return walked(...pushOf(lx - w.x, ly - w.y));
    }
    if (flick.current?.id === e.pointerId) {
      const [lx, ly] = localXY(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect());
      return doSwipe(flick.current.read.move(lx, ly));
    }
    if (!s || !t || t.id !== e.pointerId) return;
    const [px, py] = at(e);
    if (t.kind === "aim") {
      const was = Math.hypot(t.x - t.cx, t.y - t.cy) < 14;
      t.cx = px;
      t.cy = py;
      if (t.pull) {
        t.pull = pullOf(t.pull, Math.hypot(px - t.x, py - t.y));
        setCalledOff(t.pull === "off");
      }
      if (was) t.dragAt = performance.now();
      // Arcade: the defense sees who he is really pulling toward.
      if (s.arc && s.phase === "live") {
        const to = aimOf(s, t)?.on;
        if (to && to !== s.eyes) s.look(to);
      }
      // Dragging up the field instead of pulling back: the quarterback runs the way the finger is going.
      const dx = px - t.x;
      const dy = py - t.y;
      const len = Math.hypot(dx, dy);
      // (Once he's running, he keeps running until the finger is clearly pulling back again.)
      // (His left thumb is moving him: then this one only throws.)
      if (s.phase === "live" && !walk.current && (isRunDrag(dx, dy) || (t.running && len >= 14 && dy < -len * 0.25))) {
        const k = Math.min(1, len / 60) / len;
        s.moveQb(dx * k, -dy * k);
        t.running = true;
      } else if (t.running) {
        s.moveQb(0, 0);
        t.running = false;
      }
    } else if (cb.current.side === "d") {
      // Before the snap a small wobble is a tap, not a move.
      if (s.phase !== "pre" || Math.hypot(px - t.x, py - t.y) > 12) s.moveDef((px - t.x) / 45, -(py - t.y) / 45);
    }
    else if (myFeet(s)) s.moveMe((px - t.x) / 45, -(py - t.y) / 45);
    else if (performance.now() - t.at > 120 && ballMine(s)) s.steerDir((px - t.x) / 45, -(py - t.y) / 45);
  };
  /** Tap to throw (a setting): a clean, quick tap right on a receiver. With "screens" only a man at or behind the line counts, which is where a pull is clumsiest. */
  const tapThrow = (s: PlaySim, px: number, py: number) => {
    const [wx, wy] = worldAt(px, py);
    let best: string | null = null;
    let bd = 2.8;
    let depth = 0;
    for (const r of s.targets) {
      if (cb.current.tap === "screens" && r.y > 1.5) continue;
      const d = Math.hypot(r.x - wx, r.y - wy);
      if (d < bd) [best, bd, depth] = [r.id, d, Math.hypot(r.x - s.qb.x, r.y - s.qb.y)];
    }
    if (best) (first.threw = true), thumbMoved(), s.throwTo(best, 0, [0, 0], bullet.current ? "bullet" : depth > 18 ? "lob" : "touch");
  };
  const onUp = (e: PEvent) => {
    const s = simRef.current;
    const left = walk.current?.id === e.pointerId ? walk.current : null;
    if (left) {
      walk.current = null;
      padUp();
    }
    if (hold.current?.id === e.pointerId) {
      clearTimeout(hold.current.timer);
      hold.current = null;
      if (s && s.phase === "pre" && !cb.current.locked && !cb.current.covered && !cb.current.calling) making() ? (snapSoon.current = s) : s.snap();
      return;
    }
    const a = act.current;
    if (flick.current?.id === e.pointerId) {
      const [lx, ly] = localXY(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect());
      const w = flick.current.read.up(performance.now(), lx, ly);
      flick.current = null;
      return doSwipe(w);
    }
    if (s && a && a.id === e.pointerId) {
      act.current = null;
      if (!a.fired && !s.result && s.phase !== "pre" && s.phase !== "ret") {
        const [lx, ly] = localXY(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect());
        const up = a.y - ly;
        if (defAct(s) === "swat") s.playBall(up > 34 && up > Math.abs(lx - a.x) ? 1 : 0);
        else if (defAct(s) === "shed") s.shed();
        else s.lunge();
      }
      return;
    }
    if (left) {
      // (A tap on this side throws only for somebody who has set every tap to throw: a thumb on its way to move him is no throw.)
      if (s && halved(s) && s.phase === "live" && !left.far && cb.current.tap === "on" && left.live && performance.now() - left.at < 300) tapThrow(s, left.x, left.y);
      return;
    }
    const t = touch.current;
    if (!s || !t || t.id !== e.pointerId) return;
    touch.current = null;
    setCalledOff(false);
    const [px, py] = at(e);
    const now = performance.now();
    if (t.kind === "aim") {
      if (t.running) s.moveQb(0, 0);
      if (s.phase !== "live") return;
      const aim = aimOf(s, { ...t, cx: px, cy: py });
      // Only a real pull throws. Never a tap, never a drag that ended in the dead zone or while he was running.
      if (aim && !t.running) (first.threw = true), thumbMoved(), s.throwAt(aim.rawX, aim.rawY, bullet.current ? "bullet" : "lob", (now - t.dragAt) / 1000, freeAim.current ? 1 : 0);
      else if (!t.running && cb.current.tap !== "off" && now - t.at < 300 && Math.hypot(px - t.x, py - t.y) < 10) {
        tapThrow(s, t.x, t.y);
      }
    } else if (cb.current.side === "d") {
      s.moveDef(0, 0);
      // A quick tap on the left half during the play: take the defender nearest the ball.
      if (!cb.current.career && s.phase !== "pre" && !s.result && now - t.at < 220 && Math.hypot(px - t.x, py - t.y) <= 12) s.switchDef();
      // (Career, Travels With Him: a tap on a receiver before the snap, and he is his man. A drag walks him as ever.)
      if (s.travels && Math.hypot(px - t.x, py - t.y) <= 12) {
        const [wx, wy] = worldAt(px, py), r = [...s.targets].sort((a, b) => Math.hypot(a.x - wx, a.y - wy) - Math.hypot(b.x - wx, b.y - wy))[0];
        if (r && Math.hypot(r.x - wx, r.y - wy) <= 3) s.travel(r.id);
      }
      if (!cb.current.career && s.phase === "pre" && Math.hypot(px - t.x, py - t.y) <= 12) {
        const [wx, wy] = worldAt(px, py);
        const near = s.ents.filter((x) => x.side === "d").sort((a, b) => Math.hypot(a.x - wx, a.y - wy) - Math.hypot(b.x - wx, b.y - wy))[0];
        if (near && Math.hypot(near.x - wx, near.y - wy) <= 2.6) s.control(near.id);
      }
    } else if (myFeet(s)) s.moveMe(0, 0);
    else {
      s.steerDir(0, 0);
      // Quick flicks: sideways = juke, up = lower the shoulder. (With swipes on, the left thumb only steers.)
      if (now - t.at < 260 && !(s.arc && swipesRef.current)) {
        if (Math.abs(px - t.x) > 30 && Math.abs(px - t.x) > Math.abs(py - t.y)) s.juke(px - t.x);
        else if (t.y - py > 38) s.truck();
        else if (py - t.y > 38) s.plunge();
      }
    }
  };

  /** The system took the touch away (a call, a gesture, a second finger on some phones): drop it, throw nothing. */
  const onCancel = (e: PEvent) => {
    if (hold.current?.id === e.pointerId) {
      clearTimeout(hold.current.timer);
      hold.current = null;
    }
    if (walk.current?.id === e.pointerId) {
      walk.current = null;
      return padUp();
    }
    if (act.current?.id === e.pointerId) act.current = null;
    if (flick.current?.id === e.pointerId) flick.current = null;
    const t = touch.current;
    if (!t || t.id !== e.pointerId) return;
    touch.current = null;
    setCalledOff(false);
    simRef.current?.moveQb(0, 0);
    simRef.current?.steerDir(0, 0);
    if (cb.current.career?.job === "skill") simRef.current?.moveMe(0, 0);
  };

  // ---- the stick
  const padMove = (e: PEvent) => {
    const s = simRef.current;
    const r = e.currentTarget.getBoundingClientRect();
    let [dx, dy] = localDelta(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
    dx /= r.width * 0.36;
    dy /= r.height * 0.36;
    const m = Math.hypot(dx, dy);
    if (m > 1) [dx, dy] = [dx / m, dy / m];
    setStick([dx, dy]);
    if (dx || dy) movedHim();
    if (cb.current.side === "d") s?.moveDef(-dx, dy);
    else if (s && myFeet(s)) s.moveMe(dx, -dy);
    else if (s?.phase === "live") s.moveQb(dx, -dy);
    // (Career: once he has handed it off the runner is not his. A thumb still pulled back from the drop used to send him the wrong way.)
    else if (s?.phase === "run" && ballMine(s)) s.steerDir(dx, -dy);
  };
  const padUp = () => {
    setStick([0, 0]);
    if (cb.current.side === "d") simRef.current?.moveDef(0, 0);
    else {
      simRef.current?.moveQb(0, 0);
      simRef.current?.steerDir(0, 0);
      if (cb.current.career?.job === "skill") simRef.current?.moveMe(0, 0);
    }
  };
  // Leaving the pocket, or keeping it: carry the stick's direction over to the run. Only for a man who is his to run with.
  useEffect(() => {
    const s = simRef.current;
    if (s && phase === "run" && (stick[0] || stick[1]) && ballMine(s)) s.steerDir(stick[0], -stick[1]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, mineNow]);

  // Turned sideways (or on a wide screen) the panels dock to the right so the field stays in view.
  const wideScreen = isSideways() || (typeof window !== "undefined" && window.innerWidth > window.innerHeight);
  const glass = "jp-glass";
  /** Is anybody's body behind this part of the screen? (FIRE goes see-through then.) */
  const behind = (el: HTMLElement): boolean => {
    const s = simRef.current, st = stage.current, field = canvas.current;
    if (!s || !st || !field) return false;
    const box = field.getBoundingClientRect(), b = el.getBoundingClientRect();
    const [ax, ay] = localXY(b.left, b.top, box), [bx, by] = localXY(b.right, b.bottom, box);
    const l = Math.min(ax, bx) - 14, r = Math.max(ax, bx) + 14, t = Math.min(ay, by), low = Math.max(ay, by);
    return s.ents.some((e) => {
      const [x, feet, , seen] = st.project(e.x, e.y, 0), head = st.headOf(e.id)?.[1] ?? feet;
      return seen && x > l && x < r && Math.max(feet, head) > t && Math.min(feet, head) < low;
    });
  };
  const meter = arc && <ArcadeMeter now={arcNow} under={behind} defense={side === "d"} fire={() => (side === "d" ? simRef.current?.igniteD() : simRef.current?.igniteO())} />;
  const stickPad = (
    <div
      className={`pointer-events-auto relative h-[118px] w-[118px] shrink-0 rounded-full ${glass}`}
      style={{ touchAction: "none" }}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        padMove(e);
      }}
      onPointerMove={(e) => (e.buttons || e.pointerType === "touch") && padMove(e)}
      onPointerUp={padUp}
      // The phone took the touch away: he didn't let go, so a receiver keeps running the way he was.
      onPointerCancel={() => (cb.current.career?.job === "skill" ? setStick([0, 0]) : padUp())}
      aria-label={phase === "run" ? "Run" : "Move"}
    >
      <div className="jp-stick-ring" />
      <div className="jp-stick-knob" style={{ transform: `translate(calc(-50% + ${stick[0] * 30}px), calc(-50% + ${stick[1] * 30}px))` }} />
    </div>
  );
  const pad = meter ? (
    <div className="shrink-0">
      {meter}
      {stickPad}
    </div>
  ) : (
    stickPad
  );
  const round = "pointer-events-auto flex items-center justify-center rounded-full font-display leading-none active:scale-95";

  return (
    <div ref={wrap} className="relative min-h-0 flex-1 overflow-hidden" data-opening={intro.on || !!career?.leaves || undefined} onPointerDownCapture={(e) => (unlockGameSound(), intro.touched(), (e.target as Element).closest("button") && thumbMoved())}>
      {intro.layer}
      {career?.leaves && <style>{"[data-opening] > :not(canvas) { visibility: hidden }"}</style>}
      {use3d && <canvas ref={glCanvas} className="absolute inset-0 block h-full w-full" />}
      <canvas ref={canvas} className="relative block" style={{ touchAction: "none", WebkitTouchCallout: "none", WebkitUserSelect: "none" }} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onCancel} />
      {/* (While he chooses a play it lies under the plays; else over everything.) */}
      {!fieldUp && (
        <div className={`absolute inset-0 ${covered && phase === "pre" && !intro.on ? "z-[14]" : "z-[60]"} flex flex-col items-center justify-center gap-3 bg-background px-6`} style={arcadeOn() ? { background: painted(kit.oc) } : undefined} onPointerDown={(e) => e.stopPropagation()}>
          <p role="status" className={arcadeOn() ? "rounded-full bg-background/90 px-4 py-2 text-[15px] font-semibold text-foreground" : "animate-pulse text-sm font-semibold text-muted-foreground"}>Loading the field…</p>
          {/* (The Lot has a loading screen of its own over this one, with its own line.) */}
          {arcadeOn() && !park && !(covered && phase === "pre" && !intro.on) && <div className="[&>span]:rounded-xl [&>span]:bg-background/90 [&>span]:px-4 [&>span]:py-2"><LoadingTip kinds={footballTips({ job: career?.job ?? null, two: !!human || !!pair })} /></div>}
        </div>
      )}
      {/* Heads-up display: everything below floats on the field and lets touches through wherever there's no button. */}
      <div className="pointer-events-none absolute inset-0 z-20 flex flex-col" style={{ paddingLeft: "var(--side-l, 0px)", paddingRight: "var(--side-r, 0px)" }}>
        {bug}
        {!covered && top}
      </div>
      {covered && phase === "pre" && <div className="absolute inset-0 z-[15]">{sheet}</div>}
      {calledOff && phase === "live" && !locked && (
        <div className="pointer-events-none absolute left-3/4 top-[34%] z-10 -translate-x-1/2 rounded-full bg-background/85 px-4 py-2 text-[15px] font-semibold text-foreground">Let go: no throw</div>
      )}
      {waiting && !locked && (
        <button type="button" onClick={() => (skipFirstPlay(), setWaiting(false), setHalves(false))} className="absolute left-1/2 top-[88px] z-20 min-h-11 -translate-x-1/2 rounded-full border border-border bg-background/85 px-5 text-sm font-bold">
          Skip
        </button>
      )}
      {halves && !locked && (
        <div className="pointer-events-none absolute inset-0 z-10 grid grid-cols-2 items-center text-center" aria-live="polite">
          <span className="h-full border-r-2 border-dashed border-foreground/40" />
          <span />
          {!first.moved && <span className="absolute left-1/4 top-[58%] -translate-x-1/2 rounded-full bg-background/85 px-4 py-2 text-[15px] font-semibold text-foreground">{first.on ? "Drag here to move" : "This side moves you"}</span>}
          <span className="absolute left-3/4 top-[58%] -translate-x-1/2 rounded-full bg-background/85 px-4 py-2 text-[15px] font-semibold text-foreground">{arc ? "Pull back here, let go to throw" : "Pull back here to throw"}</span>
        </div>
      )}
      {coach && !halves && !career && !(arc && swipes && coach === "run") && !locked && (phase === "live" || phase === "run") && (
        <div className={`pointer-events-none absolute inset-x-0 ${arc && coach === "run" ? "top-[44px]" : "top-[88px]"} z-10 flex justify-center px-6`}>
          <span className="animate-in fade-in zoom-in-95 rounded-2xl bg-background/85 px-4 py-2 text-center text-sm font-semibold leading-snug shadow-lg duration-200">
            {coach === "pass" ? (
              <>
                {sim && halved(sim) ? "Right half:" : "Put a thumb down anywhere,"} <b>pull back</b> and let go to throw.
                <span className={`mt-0.5 block ${small("text-[11px]")} font-normal text-muted-foreground`}>{sim && halved(sim) ? "The left half moves your quarterback." : "The stick moves your quarterback."}</span>
              </>
            ) : (
              <>
                Steer with the stick.
                <span className={`mt-0.5 block ${small("text-[11px]")} font-normal text-muted-foreground`}>{arc ? "Match the shape over the tackler: ▲ hurdle, ■ juke, ● power. Press just before he gets there." : "Juke just before a tackler gets there. Spin when he's on you. Truck to run through him."}</span>
              </>
            )}
          </span>
        </div>
      )}
      {/* (The result is slammed on in the same place, in the same picture. A big one, a sack say, stands alone; Park has no such banner.) */}
      {ko && ko.of === sim && (!!park || !sim?.result || !isBigPlay(sim.result)) && (
        <div className="pointer-events-none absolute inset-x-0 top-[46px] z-30 flex justify-center">
          <span className="jump-slam jp-result bg-foreground font-display text-[3.2rem] uppercase leading-none text-background">{ko.text}</span>
        </div>
      )}
      {canReplay && phase === "done" && !locked && (
        <button
          type="button"
          onClick={() => {
            if (replayAt.current !== null) {
              replayAt.current = null;
              setReplaying(false);
            } else {
              // A knockout is watched from just before the hit, not from the snap.
              // (Two phones: as it always was there.)
              plan.current = arcadeOn() && !human ? (tape.current?.plan() ?? null) : null;
              planAt.current = plan.current?.from ?? 0;
              replayAt.current = plan.current ? tape.current!.frameAt(planAt.current) : Math.max(0, (tape.current?.koAt ?? 0) - 55);
              setReplaying(true);
            }
          }}
          className={`pointer-events-auto absolute ${arcadeOn() ? "right-3 top-[46px]" : "left-3 top-[120px]"} z-20 rounded-full border border-white/20 bg-background/80 px-3 py-1.5 text-xs font-bold backdrop-blur-md`}
          style={arcadeOn() ? { marginRight: "var(--side-r, 0px)" } : { marginLeft: "var(--side-l, 0px)" }}
        >
          {replaying ? "■ Stop replay" : "▶ Replay"}
        </button>
      )}
      {replaying && <div className={`pointer-events-none absolute right-3 top-[120px] z-20 rounded bg-destructive px-2 py-0.5 ${small("text-[10px]")} font-black uppercase tracking-widest text-destructive-foreground`}>Replay</div>}
      {side === "d" && phase === "live" && <div className="pointer-events-none absolute inset-y-0 right-0 z-[5] w-1/2 border-l border-dashed border-foreground/15" />}
      {inDuel(sim) && (phase === "live" || airNow || theirBall) && <DuelHint n={duels.current} air={airNow || theirBall} asks={asks} guard={!!sim?.oo?.guard} how={!sim?.oo?.stance.up ? "off" : sim.oo.stance.side ? "side" : "square"} />}
      {arc && !faked && career?.job === "skill" && (phase === "pre" || (phase === "live" && !airNow)) && fakes(sim, career.me) && <FakeHint up={arcNow.heat >= 10 || arcNow.lit} />}
      {sim?.gap && !sim.gap.said && phase === "run" && <HoleHint n={duels.current} />}
      {/* (New look, on defense: what nobody is told, once, before a snap. Not where the corner's own hint talks, or the FIRE card.) */}
      {phase === "pre" && !calling && !covered && !locked && arc && sim && side === "d" && !inDuel(sim) && !(arcNow.heat >= 10 && !arcNow.lit && tellFire(sim)) && (
        <BeforeSnapLine
          ball={sim.byId.has(myMan(sim, true) ?? "") && !sim.rushes(sim.byId.get(myMan(sim, true)!)!)}
          at={() => {
            const me = simRef.current && myMan(simRef.current, true), head = me ? stage.current?.headOf(me) : null;
            return head && head[3] ? [head[0], head[1]] : null;
          }}
        />
      )}
      <div ref={deck} className="pointer-events-none absolute inset-x-0 bottom-0 z-10 select-none px-2.5 pb-[calc(0.6rem+var(--safe-bottom,0px))]" style={{ touchAction: "none", paddingLeft: "calc(0.625rem + var(--side-l, 0px))", paddingRight: "calc(0.625rem + var(--side-r, 0px))" }}>
        {phase === "pre" && !calling && !covered && !locked && arc && sim && arcNow.heat >= 10 && !arcNow.lit && tellFire(sim) && <FireCard defense={side === "d"} />}
        {phase === "pre" && !calling && !covered && !locked && (arcNow.heat >= 10 || arcNow.lit) && meter}
        {inDuel(sim) && (phase === "live" || airNow || theirBall) ? (
          <div className="flex items-end justify-between">
            {pad}
          </div>
        ) : arc && !(career && padMode && arcNow.mode !== "tackle") && (phase === "live" || phase === "run") && arcNow.mode && arcNow.mode !== "pass" ? (
          <div className="flex items-end justify-between">
            {pad}
            <ArcadePad inward={sim ? inward(sim) : 1} swipes={swipes} hint={hint} air={airOpen} one={!!career} now={arcNow} tell={tell} sim={() => simRef.current} ring={catchRing} />
          </div>
        ) : career && padMode && (phase === "live" || phase === "run") ? (
          <div className="flex items-end justify-between">
            {pad}
            <CareerPad mode={padMode} swipes={arc && swipes && padMode === "rush" ? { hint, inward: sim ? inward(sim) : 1 } : undefined} tell={tell} sim={() => simRef.current} ring={catchRing} />
          </div>
        ) : side === "d" && phase === "live" ? (
          <div className="flex items-end justify-between">
            {pad}
            <div className="flex flex-col items-end gap-2">
              <span className="pointer-events-none jp-chip">{D_HINT[dAct]}</span>
              <div className="flex items-end gap-1.5 pr-1">
                <button type="button" onPointerDown={() => simRef.current?.switchDef()} className={`${round} ${glass} h-[46px] w-[46px] ${small("text-[9px]")} ${career ? "hidden" : ""}`}>
                  SWITCH
                </button>
                {dAct === "hit" && (
                  <button type="button" onPointerDown={() => simRef.current?.strip()} className={`${round} h-[54px] w-[54px] border-2 border-primary/80 bg-background/75 ${small("text-[11px]")} text-primary`}>
                    STRIP
                  </button>
                )}
                {dAct === "swat" && (
                  <button type="button" onPointerDown={() => simRef.current?.playBall(1)} className={`${round} h-[60px] w-[60px] border-2 border-primary bg-background/80 text-sm text-primary`}>
                    PICK
                  </button>
                )}
                <button
                  type="button"
                  onPointerDown={() => {
                    const x = simRef.current;
                    if (!x) return;
                    if (defAct(x) === "shed") x.shed();
                    else if (defAct(x) === "swat") x.playBall(0);
                    else x.lunge();
                  }}
                  className={`${round} h-[76px] w-[76px] text-lg ${dAct === "swat" ? "bg-foreground text-background" : "bg-primary/95 text-primary-foreground"}`}
                >
                  {dAct === "shed" ? "SHED" : dAct === "swat" ? "SWAT" : dAct === "ret" ? "GO" : "HIT"}
                </button>
              </div>
            </div>
          </div>
        ) : phase === "live" && airNow ? (
          <div className="flex items-end justify-between">
            {pad}
            <button type="button" onPointerDown={() => simRef.current?.grab()} className={`${round} relative h-[92px] w-[92px] flex-col bg-primary text-primary-foreground`}>
              <span ref={catchRing} className="pointer-events-none absolute inset-0 rounded-full border-[3px] border-white" />
              <span className="text-xl">CATCH</span>
              <span className={`mt-1 font-sans ${small("text-[8px]")} font-bold uppercase tracking-wider opacity-80`}>{airOpen ? "tap late: in stride" : "tap late: win it"}</span>
            </button>
          </div>
        ) : career?.job === "skill" && (phase === "live" || phase === "run") && !mineNow ? (
          <div className="flex items-end justify-between">
            {pad}
            
          </div>
        ) : career?.job === "qb" && phase === "run" && !mineNow ? null : phase === "live" ? (
          <div className="flex items-end justify-between">
            {pad}
            <div className={`flex items-end gap-2.5 ${throws ? "mb-[88px] portrait:mb-[172px]" : ""}`}>
              {arc && arcNow.dodge && <DodgeButton sim={() => simRef.current} />}
              {/* (Arcade: never more than two things under this thumb. LOCK aim is in the settings, THROW AWAY comes when it's time.) */}
              {(!arc || (arcNow.away && !arcNow.dodge)) && <button type="button" onClick={() => simRef.current?.throwAway()} className={`${round} ${glass} h-14 w-14 ${small("text-[10px]")} text-foreground/80`}>
                THROW
                <br />
                AWAY
              </button>}
              {!arc && <button type="button" aria-pressed={isFree} onClick={() => setFree(!isFree)} className={`${round} h-16 w-16 flex-col ${isFree ? "bg-foreground text-background" : `${glass} text-foreground/80`}`}>
                <span className="text-sm">{isFree ? "FREE" : "LOCK"}</span>
                <span className={`font-sans ${small("text-[8px]")} font-bold uppercase tracking-wider opacity-70`}>aim</span>
              </button>}
              {!throws && <button type="button" onClick={() => setBullet(!isBullet)} className={`${round} h-[84px] w-[84px] flex-col ${isBullet ? "bg-primary text-primary-foreground" : arc ? "border-2 border-primary/80 bg-background/80 text-foreground shadow-md backdrop-blur-sm" : `${glass} border-2 border-primary/80`}`}>
                <span className="text-lg">{isBullet ? "BULLET" : "LOB"}</span>
                <span className={`mt-1 font-sans ${small("text-[8px]")} font-bold uppercase tracking-wider ${arc ? "opacity-90" : "opacity-70"}`}>{arc ? "switch" : "tap to switch"}</span>
              </button>}
            </div>
          </div>
        ) : phase === "run" ? (
          <div className="flex items-end justify-between">
            {pad}
            <div className="grid grid-cols-3 grid-rows-3 place-items-center" style={{ width: 178, height: 156 }}>
              <button type="button" onPointerDown={() => simRef.current?.truck()} className={`${round} ${glass} col-start-2 row-start-1 h-[50px] w-[50px] ${small("text-[10px]")}`}>
                TRUCK
              </button>
              <button type="button" onPointerDown={() => simRef.current?.juke(-1)} className={`${round} col-start-1 row-start-2 h-[58px] w-[58px] bg-primary/90 text-primary-foreground`} aria-label="Juke left">
                <ChevronLeft className="h-4 w-4" />
                <span className="text-xs">JUKE</span>
              </button>
              <button type="button" onPointerDown={() => simRef.current?.juke(1)} className={`${round} col-start-3 row-start-2 h-[58px] w-[58px] bg-primary/90 text-primary-foreground`} aria-label="Juke right">
                <span className="text-xs">JUKE</span>
                <ChevronRight className="h-4 w-4" />
              </button>
              <button type="button" onPointerDown={() => simRef.current?.spin()} className={`${round} col-start-2 row-start-2 h-[54px] w-[54px] border-2 border-primary/80 bg-background/70 ${small("text-[11px]")} text-primary`}>
                SPIN
              </button>
              <button type="button" onClick={() => simRef.current?.plunge()} className={`${round} ${glass} col-start-2 row-start-3 h-[50px] w-[50px] ${small("text-[10px]")}`}>
                {simRef.current?.scramble ? "SLIDE" : "DIVE"}
              </button>
            </div>
          </div>
        ) : (
          <div className={`pointer-events-auto ${wideScreen && phase === "done" ? "ml-auto w-[min(440px,54%)]" : ""}`}>{!covered && panel}</div>
        )}
      </div>
    </div>
  );
}
