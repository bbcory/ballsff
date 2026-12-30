/**
 * City · you, walking: the thumbs, the weight of his body and the camera, ONCE for every street (Cory walked it on a phone: "controls are
 * terrible ... thumbstick should just do the movement and then i move the camera just regularly how you would"). The left half of the screen
 * moves him and nothing else; the right half, dragged, turns the camera, and it stays where it was put. Forward is away from the camera.
 * Nothing swings by itself. What holds him is each street's own (walk-map.ts and the two beside it).
 */
import { CAM, push, turnTo, type Post } from "./walk-map";

/** Up to speed in a quarter of a second, stopped in a fifth. */
export const BODY_PACE = { up: 17 / 0.25, down: 17 / 0.2 };
/** He turns like a person: at most 11 radians a second at a run, 7 standing or walking. */
export const turned = (heading: number, way: number, v: number, dt: number): number => {
  const d = turnTo(heading, way);
  return heading + Math.sign(d) * Math.min(Math.abs(d) * Math.min(1, dt * 14), (v > 9 ? 11 : 7) * dt);
};
/** More than 100 degrees round at a run: he brakes first, then goes. */
export const brakes = (off: number, v: number): boolean => v > 9 && Math.abs(off) > 1.75;
export const quicken = (v: number, want: number, dt: number): number => (want > v ? Math.min(want, v + BODY_PACE.up * dt) : Math.max(want, v - BODY_PACE.down * dt));

/** A thumb's width of drag (60 dots) is an eighth of a turn. Pitch: how far the camera looks down, -5 to 35 degrees. */
export const LOOK = { per: Math.PI / 4 / 60, low: (-5 * Math.PI) / 180, high: (35 * Math.PI) / 180, ease: 0.08, tap: { ms: 200, dots: 10 } };
/** Drag right, the view turns right; drag down, it looks further down. */
export const dragged = (yaw: number, pitch: number, dx: number, dy: number): [number, number] => [yaw - dx * LOOK.per, Math.min(LOOK.high, Math.max(LOOK.low, pitch + dy * LOOK.per * 0.7))];

/** Where a street lets the camera be. */
export interface Seat {
  /** The nearest place to (cx, cz) it may stand, for him at x. */
  hold(cx: number, cz: number, x: number): [number, number];
  /** Something as big as a stand or a house is here: the camera is neither in it nor looks through it. */
  tall(cx: number, cz: number): boolean;
  posts: readonly Post[];
}
/** This much ground is seen under his feet; half the picture's height as an angle (38 degrees high on a phone lying down), a little inside. */
export const FEET = { under: 0.7, half: 0.31, /** The same upright, where the picture is far higher. */ tall: 0.5 };
/** Upright, how far down the point looked at goes (ft, 60 ahead). It was 9.4: half the picture was bare road under his feet. Now he
 * stands a third up from the bottom and the street has the rest. One number for every street. */
export const UP_TIP = 2;
/** His middle, feet up. */
const MID = 3.3;
/** The screen's width over its height (a test names its own; with no screen, a phone lying down). */
const screen_ = (): number => (typeof window === "undefined" || !window.innerHeight ? 2 : window.innerWidth / window.innerHeight);
/**
 * How much of a wide screen's way of standing this screen takes: 1 sideways, 0 upright. Upright the picture is a third as wide (17 degrees to each
 * side on a phone), and a camera that stands to his side loses half of him off the edge: there it stands straight behind him.
 */
export const wideness = (shape: number): number => Math.min(1, Math.max(0, (shape - 0.6) / 0.7));
/**
 * Where the camera stands for how far back: behind him and a little to his right. A wall that will not have it there makes it slide along the
 * wall, never nearer than where all of him is in the picture. `moved`: how far the wall has put it from where it wanted to be.
 */
export function standAt(x: number, z: number, yaw: number, back: number, seat: Seat, shape = screen_()): { cx: number; cz: number; moved: number } {
  const [fx, fz] = [Math.sin(yaw), Math.cos(yaw)];
  const side = CAM.side * (0.45 + 0.55 * (back / CAM.back)) * wideness(shape);
  const [wx, wz] = [x - fx * back - fz * side, z - fz * back + fx * side];
  let [cx, cz] = seat.hold(wx, wz, x);
  const moved = Math.hypot(cx - wx, cz - wz);
  const h = Math.hypot(cx - x, cz - z);
  // (Not if that puts a palm or a lamp in front of him: then it stays, and goes up.)
  if (moved > 0.05 && seat.posts.some((p) => Math.hypot(p.x - x, p.z - z) > 1.5 && off(p.x, p.z, cx, cz, x, z) < p.r + 0.1 && Math.hypot(p.x - cx, p.z - cz) > 0.1)) [cx, cz] = seat.hold(wx, wz, x);
  for (let i = 0; i < 40 && seat.tall(cx, cz) && Math.hypot(x - cx, z - cz) > NEAR; i++) {
    const d = Math.hypot(x - cx, z - cz) || 1;
    [cx, cz] = [cx + ((x - cx) / d) * 0.5, cz + ((z - cz) / d) * 0.5];
  }
  // (A corner with no room behind: never straight down on him. The nearest place to the wanted one that has the room.)
  if (Math.hypot(x - cx, z - cz) < NEAR - 0.05) {
    let best = Infinity;
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8, [px, pz] = seat.hold(x + Math.sin(a) * (NEAR + 1.5), z + Math.cos(a) * (NEAR + 1.5), x);
      const d = Math.hypot(px - wx, pz - wz);
      if (Math.hypot(x - px, z - pz) >= NEAR && d < best && !seat.tall(px, pz)) [cx, cz, best] = [px, pz, d];
    }
  }
  return { cx, cz, moved };
}
/** The picture from there: along the player's heading; where a wall has moved the camera, turned as far as it takes to have him in it. */
export function camOf(x: number, y: number, z: number, yaw: number, pitch: number, back: number, seat: Seat, shape = screen_()): { from: [number, number, number]; to: [number, number, number]; /** The way the picture looks: up the screen for the thumb. */ seen: number } {
  const [fx, fz] = [Math.sin(yaw), Math.cos(yaw)];
  const [rx, rz] = [-fz, fx];
  const wide = wideness(shape);
  const { cx, cz, moved } = standAt(x, z, yaw, back, seat, shape);
  const drop = Math.tan(pitch);
  const h = Math.hypot(x - cx, z - cz);
  // (Upright the picture is high enough to hold him from near: by a wall it neither climbs nor tips down onto him. It dived.)
  const fit = NEAR + (FIT - NEAR) * wide, half = FEET.tall + (FEET.half - FEET.tall) * wide;
  // (Never steeper than 35 degrees down to his chest.)
  const high = Math.min(y + MID + Math.max(h, NEAR) * STEEP, Math.max(y + CAM.up - (CAM.back - back) * 0.13 + back * drop, h < fit ? y + MID + Math.sqrt(fit * fit - h * h) : 0));
  // (He stands whole in the picture, the ground under his feet: looking down as far as that takes, however near it stands.)
  const down = Math.min(0.8, Math.atan2(high - y + FEET.under, Math.max(1, h)) - half);
  const far: [number, number, number] = [cx + fx * CAM.ahead - rx * 2.2 * wide, Math.min(CAM.eye - CAM.ahead * drop, high - CAM.ahead * Math.tan(down)), cz + fz * CAM.ahead - rz * 2.2 * wide];
  // (The picture keeps his heading: it turns to him only as far as it takes to have him in it, else the same push walks another way.)
  const off_ = Math.abs(Math.atan2(Math.sin(Math.atan2(x - cx, z - cz) - yaw), Math.cos(Math.atan2(x - cx, z - cz) - yaw)));
  // (A narrow picture has less room to the side: it turns to him sooner.)
  const k = Math.min(1, Math.max(0, (off_ - (0.08 + 0.32 * wide)) / (0.1 + 0.15 * wide)));
  if (!k) return { from: [cx, high, cz], to: far, seen: yaw };
  const d = Math.max(0.3, h);
  const near: [number, number, number] = [cx + ((x - cx) / d) * CAM.ahead, high - ((high - y - MID) / d) * CAM.ahead, cz + ((z - cz) / d) * CAM.ahead];
  const to: [number, number, number] = [far[0] + (near[0] - far[0]) * k, far[1] + (near[1] - far[1]) * k, far[2] + (near[2] - far[2]) * k];
  return { from: [cx, high, cz], to, seen: Math.atan2(to[0] - cx, to[2] - cz) };
}
const off = (x: number, z: number, ax: number, az: number, bx: number, bz: number): number => {
  const [dx, dz] = [bx - ax, bz - az];
  const k = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - ax - dx * k, z - az - dz * k);
};
export const BACKS = [CAM.back, 15, 12.5, 10, 8, 6] as const;
/** All of him is in the picture from no nearer than this; a wall that will not have the camera so far off sends it up instead. */
export const FIT = 11;
/** Never nearer him along the ground than this, and never looking down more steeply than this (the tangent of 35 degrees). */
export const NEAR = 8;
export const STEEP = 0.7;
/** Nobody and nothing nearer the lens than this (feet), or a head fills the picture. */
export const LENS = 3;
/** From here on it is a camera behind him; nearer is only for walls and a crowd at the lens. */
export const FAR = 12.5;
/** The farthest it may stand: inside the walls, nothing big between, no post or person between or at the lens. In a crowd with no such place: where the lens has the most room. */
export function backOf(x: number, z: number, yaw: number, seat: Seat, more: readonly Post[] = [], shape = screen_()): number {
  // (Those beside him, within a step, are not in the way.)
  const things = [...seat.posts, ...more].filter((p) => Math.hypot(p.x - x, p.z - z) > 2.6);
  let [best, room] = [BACKS[BACKS.length - 1]! as number, -Infinity];
  for (const back of BACKS) {
    const { cx, cz } = standAt(x, z, yaw, back, seat, shape);
    // (Up to a step short of him.)
    const len = Math.hypot(x - cx, z - cz) || 1;
    const [ex, ez] = [x + ((cx - x) / len) * 2.6, z + ((cz - z) / len) * 2.6];
    let through = false;
    for (let k = 0; k <= 1 && !through; k += 1 / Math.max(1, Math.ceil(len))) through = seat.tall(cx + (ex - cx) * k, cz + (ez - cz) * k);
    if (through) continue;
    const lens = Math.min(99, ...things.map((p) => Math.hypot(p.x - cx, p.z - cz) - p.r));
    // (Somebody walking past between them is only somebody walking past: the camera does not jump for that.)
    const clear = !things.some((p) => p.name !== "a walker" && off(p.x, p.z, cx, cz, ex, ez) < p.r + 0.7);
    // (In a crowd, first that nobody stands between, even if that is near and over their heads; then the most room at the lens.)
    // Somebody between, from far off, covers part of him; coming near and high to see round them is worse. So: room at the lens, then far, then clear.
    // (A palm or a lamp between hides him altogether, which is worse than anything: then it comes as near as it must.)
    const open = !seat.posts.some((p) => Math.hypot(p.x - x, p.z - z) > 1.5 && off(p.x, p.z, cx, cz, ex, ez) < p.r + 0.1);
    if (open && clear && lens >= LENS && back >= FAR) return back;
    const good = (open ? 200 : 0) + (lens >= LENS ? 100 : lens * 10) + (back >= FAR ? 50 : 0) + (clear ? 20 : 0);
    if (good > room) [best, room] = [back, good];
  }
  return best;
}

export interface You {
  /** The thumb or the keys, as a push (x right, y up the screen). */
  push(): { x: number; y: number; much: number };
  /** The body's speed a moment on, toward `want`. `off`: how far round from where he faces he is being sent. */
  speed(dt: number, want: number, off?: number): number;
  stop(): void;
  /** Both thumbs off (a room or a game opens over the street). */
  release(): void;
  /** The camera looks this way at once: after a door or a corner, where he goes. From then on it is the player's. */
  look(yaw: number): void;
  /** The camera's heading and pitch a moment on. */
  view(dt: number): { yaw: number; pitch: number };
}
const made = new WeakMap<HTMLElement, You>();
/** One for a canvas, however many streets ask. */
export function youWalk(cv: HTMLElement): You {
  const had = made.get(cv);
  if (had) return had;
  const ring = document.createElement("div");
  const knob = document.createElement("div");
  ring.style.cssText = "position:fixed;z-index:8;width:112px;height:112px;margin:-56px 0 0 -56px;border-radius:50%;border:2px solid rgba(255,255,255,.55);background:rgba(0,0,0,.18);display:none;pointer-events:none";
  knob.style.cssText = "position:fixed;z-index:8;width:52px;height:52px;margin:-26px 0 0 -26px;border-radius:50%;background:rgba(255,255,255,.8);display:none;pointer-events:none";
  document.body.append(ring, knob);
  cv.style.touchAction = "none";
  // (null = no finger. An iPhone numbers its fingers as it likes, below zero too: with -1 for "nobody" he then stood still while the camera turned.)
  const thumb = { id: null as number | null, x0: 0, y0: 0, dx: 0, dy: 0 };
  const eye = { id: null as number | null, x: 0, y: 0, at: 0, moved: false };
  const keys = new Set<string>();
  let [v, yaw, pitch, wantYaw, wantPitch] = [0, Math.PI, 0, Math.PI, 0];
  const show = () => {
    ring.style.display = knob.style.display = thumb.id !== null ? "block" : "none";
    const k = Math.min(1, 56 / (Math.hypot(thumb.dx, thumb.dy) || 1));
    [ring.style.left, ring.style.top, knob.style.left, knob.style.top] = [`${thumb.x0}px`, `${thumb.y0}px`, `${thumb.x0 + thumb.dx * k}px`, `${thumb.y0 + thumb.dy * k}px`];
  };
  const down = (e: PointerEvent) => {
    const onCanvas = e.target === undefined || e.target === cv;
    if (e.clientX < window.innerWidth * 0.5) {
      if (thumb.id !== null) return;
      Object.assign(thumb, { id: e.pointerId, x0: e.clientX, y0: e.clientY, dx: 0, dy: 0 });
      if (onCanvas) cv.setPointerCapture(e.pointerId);
      show();
    } else if (eye.id === null) Object.assign(eye, { id: e.pointerId, x: e.clientX, y: e.clientY, at: performance.now(), moved: false });
  };
  cv.addEventListener("pointerdown", down);
  const move = (e: PointerEvent) => {
    if (e.pointerId === thumb.id) {
      [thumb.dx, thumb.dy] = [e.clientX - thumb.x0, e.clientY - thumb.y0];
      // (Begun on a bubble and now a drag: the finger is the street's, and no tap for the bubble.)
      if (e.target !== undefined && e.target !== cv && Math.hypot(thumb.dx, thumb.dy) >= LOOK.tap.dots) cv.setPointerCapture(e.pointerId);
      show();
    }
    if (e.pointerId !== eye.id) return;
    // (A tap is no turn of the camera, and stays a tap.)
    if (!eye.moved) {
      if (Math.hypot(e.clientX - eye.x, e.clientY - eye.y) < LOOK.tap.dots) return;
      eye.moved = true;
      cv.setPointerCapture(e.pointerId);
    }
    [wantYaw, wantPitch] = dragged(wantYaw, wantPitch, e.clientX - eye.x, e.clientY - eye.y);
    [eye.x, eye.y] = [e.clientX, e.clientY];
  };
  cv.addEventListener("pointermove", move);
  // (A finger that starts on a speech bubble over the street walks and looks like any other: the bubble keeps only the tap.)
  const onBubble = (e: PointerEvent) => !!(e.target as Element | null)?.closest?.(".bbs");
  window.addEventListener("pointerdown", (e) => void (onBubble(e) && down(e)), true);
  window.addEventListener("pointermove", (e) => void (onBubble(e) && move(e)), true);
  const up = (e: PointerEvent) => {
    if (e.pointerId === thumb.id) (thumb.id = null), show();
    if (e.pointerId === eye.id) eye.id = null;
  };
  cv.addEventListener("pointerup", up);
  cv.addEventListener("pointercancel", up);
  // (Lifted over something that opened in between: the finger is gone all the same, or he would never walk again.)
  for (const k of ["pointerup", "pointercancel"] as const) window.addEventListener(k, up, true);
  const name = (e: KeyboardEvent) => (e.key.length === 1 ? e.key.toLowerCase() : e.key);
  window.addEventListener("keydown", (e) => keys.add(name(e)));
  window.addEventListener("keyup", (e) => keys.delete(name(e)));
  window.addEventListener("blur", () => keys.clear());
  const held = (a: string, b: string) => (keys.has(a) || keys.has(b) ? 1 : 0);
  const you: You = {
    push() {
      if (thumb.id !== null) return push(thumb.dx, thumb.dy);
      const x = held("ArrowRight", "d") - held("ArrowLeft", "a"), y = held("ArrowUp", "w") - held("ArrowDown", "s"), len = Math.hypot(x, y);
      // (Keys run; with Shift they walk.)
      return len ? { x: x / len, y: y / len, much: keys.has("Shift") ? 0.3 : 1 } : { x: 0, y: 0, much: 0 };
    },
    speed: (dt, want, off = 0) => (v = quicken(v, brakes(off, v) ? 0 : want, dt)),
    stop: () => void (v = 0),
    release() {
      [thumb.id, eye.id, v] = [null, null, 0];
      keys.clear();
      show();
    },
    look: (to) => void (yaw = wantYaw = to),
    view(dt) {
      const k = 1 - Math.exp(-dt / LOOK.ease);
      yaw += turnTo(yaw, wantYaw) * k;
      pitch += (wantPitch - pitch) * k;
      return { yaw, pitch };
    },
  };
  made.set(cv, you);
  return you;
}
