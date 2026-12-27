/**
 * Football, arcade: where the camera stands for a RECEIVER while a ball comes to him. Three views, one button ("Camera: …"), kept on the phone:
 *   behind  as it always was: behind him, the ball comes over his shoulder.
 *   qb      the corner's view: from the line-up on he runs toward us, the passer and the ball in sight the whole time.
 *   ball    behind him until the throw, then it comes round in front of him, so that he sees the ball coming at him.
 * Once he has it the camera is behind him again, so that he can run.
 *
 * Pure (no drawing, no storage but the two small functions at the end), and nothing of one game in it: a game says what it sees (`CatchSees`) and hands
 * over its own shot from behind; `CatchCam.shot` gives back the shot to draw, `CatchCam.thumb` what the thumb means. ONE ON ONE calls it through
 * `seesOf` (an AirPractice); TWO ON TWO fills a CatchSees of its own.
 *
 * The thumb: when the view comes round, a direction he is already pushing goes on meaning the same way on the FIELD until he lets go or clearly
 * changes it; from then on it means what the picture shows. A small move of it meanwhile takes him the way the thumb moved in the picture he sees. The turn is on a clock of its own (`TURN.secs`), eased at both ends, round the inside of
 * the field, and the camera never rolls.
 */
import type { CamWant } from "./stage3d";

export type CatchView = "behind" | "qb" | "ball";
export const CATCH_VIEWS: readonly CatchView[] = ["behind", "qb", "ball"];
/** What the button says after "Camera:". */
export const VIEW_NAME: Readonly<Record<CatchView, string>> = { behind: "behind", qb: "QB", ball: "ball" };
export const nextView = (v: CatchView): CatchView => CATCH_VIEWS[(CATCH_VIEWS.indexOf(v) + 1) % CATCH_VIEWS.length]!;

/** How long the turn takes (seconds), and how far a thumb that is down must move round before it counts as a new direction (radians). */
export const TURN = { secs: 0.45, change: Math.PI / 2, still: 0.1 } as const;
/**
 * The view from in front of him. `back`: how far the camera stands from the point it follows at least; `beyond`: how far past the spot where the ball is
 * to be met it stays, so that the spot is never behind it or under the picture's lower edge; `toSpot`: how much of the way from him to that spot the
 * followed point lies; `most`: it never stands farther off than this; `height` and how much more for each yard farther off; `ahead`: how far past the
 * point it looks, toward the passer; `tilt`: how far down it looks with nothing in the air (radians), `half`: how far above and below that the picture
 * shows what matters (a little less than half of what a phone on its side sees); `pace`: how fast it gets to its place once a ball is in the air.
 */
export const FRONT = { back: 13, beyond: 14, toSpot: 0.5, most: 36, height: 5.2, rise: 0.08, ahead: 10, tilt: (11 * Math.PI) / 180, half: (17 * Math.PI) / 180, speed: 7, pace: 6 } as const;

/** What a game shows the camera. Field yards; `heading`: which way the picture looks from behind him (radians, 0 = up the field). */
export interface CatchSees {
  me: { x: number; y: number };
  heading: number;
  /** The middle of the ground across: the camera comes round on that side. */
  mid: number;
  /** The ball while it is in the air on its way to somebody: where it is and where it is to be met. Null otherwise. */
  ball: { x: number; y: number; z: number; aim: { x: number; y: number } } | null;
  /** He has it (caught it, or runs with it). */
  has: boolean;
  /** This ball is over. */
  over: boolean;
  /** He isn't the receiver here (he covers): always the game's own shot. */
  covers?: boolean;
}

/** Does this view look at him from the front right now? */
export function faces(view: CatchView, s: CatchSees): boolean {
  if (view === "behind" || s.covers || s.has) return false;
  // (qb: from the line-up on. ball: from the throw on; a ball that wasn't caught leaves it there until the next line-up, there is nothing to turn back for.)
  return view === "qb" || !!s.ball || s.over;
}

/** The shot from in front of him, before it is swung round (the swing is `CatchCam`'s). */
export function frontShot(s: CatchSees): Omit<CamWant, "orbit" | "round"> {
  const m = s.me, b = s.ball, [dx, dy] = [Math.sin(s.heading), Math.cos(s.heading)];
  const level = (back: number, height: number, tilt: number) => height - Math.tan(tilt) * (back + FRONT.ahead);
  if (!b) return { fx: m.x, fy: m.y, back: FRONT.back, height: FRONT.height, ahead: FRONT.ahead, lookUp: level(FRONT.back, FRONT.height, FRONT.tilt), speed: FRONT.speed, flip: false, lift: 0, pan: 1 };
  // How far ahead of him it comes down: the camera stands past that spot, and follows a point between him and it.
  const far = Math.max(0, (b.aim.x - m.x) * dx + (b.aim.y - m.y) * dy), k = FRONT.toSpot;
  const back = Math.min(FRONT.most, Math.max(FRONT.back, far * (1 - k) + FRONT.beyond)), height = FRONT.height + (back - FRONT.back) * FRONT.rise;
  const [fx, fy] = [m.x + (b.aim.x - m.x) * k, m.y + (b.aim.y - m.y) * k], [ex, ey] = [fx + dx * back, fy + dy * back];
  // It looks down far enough for the spot on the grass, and never so far that the ball leaves the picture at the top.
  const spot = Math.atan2(height, Math.max(1, Math.hypot(b.aim.x - ex, b.aim.y - ey))), ball = Math.atan2(b.z - height, Math.max(1, Math.hypot(b.x - ex, b.y - ey)));
  const tilt = Math.min(Math.max(FRONT.tilt, spot - FRONT.half), FRONT.half - ball);
  return { fx, fy, back, height, ahead: FRONT.ahead, lookUp: level(back, height, tilt), speed: FRONT.speed, rate: FRONT.pace, flip: false, lift: 0, pan: 1 };
}

const smooth = (u: number) => u * u * (3 - 2 * u);
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

export class CatchCam {
  view: CatchView;
  /** The turn's clock, 0 (behind him) to 1 (in front of him), and which way round it goes. */
  private u = 0;
  private side: 1 | -1 = 1;
  /** Where the picture is going: false behind him, true in front of him. */
  private front = false;
  /** What the thumb means: the direction it had in the picture (radians) when it was last put down or clearly changed, and which picture that was. */
  private meant: { thumb: number; front: boolean } | null = null;
  private last = 0;
  private down = false;
  constructor(view: CatchView = "behind") {
    this.view = view;
  }
  /** How far round the picture stands from behind him (0 to 1, eased). */
  get round(): number {
    return smooth(this.u);
  }
  /**
   * The shot to draw. `behind`: the game's own shot from behind him, as it would draw it. `cut`: a new line-up, the picture starts where it belongs.
   * Call once a picture, before `thumb`.
   */
  shot(s: CatchSees, behind: CamWant, dt: number, cut = false): CamWant {
    const front = faces(this.view, s);
    // (Round the inside of the field, and back the same way: decided as a turn begins.)
    // (Running back down the field the picture looks the other way, and so does "inside".)
    if (this.u === 0 || cut) this.side = (s.me.x > s.mid ? -1 : 1) * (Math.cos(s.heading) < 0 ? -1 : 1) > 0 ? 1 : -1;
    this.front = front;
    this.u = cut ? (front ? 1 : 0) : Math.max(0, Math.min(1, this.u + ((front ? 1 : -1) * dt) / TURN.secs));
    // (No thumb on the screen: the next one means what the picture shows.)
    if (!this.down) this.meant = null;
    else if (cut) this.meant = { thumb: this.last, front };
    const e = this.round;
    if (e === 0) return behind;
    const f = frontShot(s), o = behind.orbit ?? -s.heading;
    return {
      ...behind,
      fx: mix(behind.fx, f.fx, e),
      fy: mix(behind.fy, f.fy, e),
      back: mix(behind.back, f.back, e),
      height: mix(behind.height, f.height, e),
      ahead: mix(behind.ahead, f.ahead, e),
      speed: mix(behind.speed, f.speed, e),
      lookUp: mix(behind.lookUp ?? 0, f.lookUp ?? 0, e),
      // (With a ball in the air it gets to its place at a pace of its own: the spot is in the picture from early on.)
      rate: e === 1 ? f.rate : behind.rate,
      pan: 1,
      flip: false,
      // (The swing is this clock's own: the stage only has to be there.)
      orbit: o + this.side * Math.PI * e,
      round: 30,
    };
  }
  /**
   * The thumb as it is on the picture (right, up; any length) → as the game takes it from behind him (right, up). While the picture turns under a
   * thumb that is down, it keeps the meaning it had, and a small move of it goes the way it went in the picture; let go, or moved more than a quarter
   * turn round, it means what the picture shows (or will show: a turn is short). Call it when the thumb moves; a thumb that stays needs no call.
   */
  thumb(right: number, up: number): [number, number] {
    const len = Math.hypot(right, up);
    this.down = len >= TURN.still;
    if (!this.down) return (this.meant = null), [right, up];
    const a = (this.last = Math.atan2(up, right)), wrap = (x: number) => Math.atan2(Math.sin(x), Math.cos(x));
    // (Its direction when the picture began to turn is the one it had when it was last put down or changed: not the first move after the turn.)
    if (!this.meant || Math.abs(wrap(a - this.meant.thumb)) > TURN.change) this.meant = { thumb: a, front: this.front };
    const q = this.meant, moved = wrap(a - q.thumb);
    // The picture it was meant in is the one he sees, or it hasn't moved since: the thumb itself, to the last digit.
    if (q.front === this.front || moved === 0) return q.front ? [-right, -up] : [right, up];
    // The picture has come round under it. Where it was still means what it meant; what it has moved since is seen from the other side, so it counts
    // the other way round, and he goes the way the thumb went in the picture. (At a quarter turn both meanings are the same: nothing jumps there.)
    const b = q.thumb + (q.front ? Math.PI : 0) - moved;
    return [Math.cos(b) * len, Math.sin(b) * len];
  }
}

/** ONE ON ONE and the catch practice: what an AirPractice shows. (Only the fields read here, so that tests can hand over a plain thing.) */
export function seesOf(s: {
  me: { id: string; x: number; y: number };
  heading: number;
  room: { left: number; right: number };
  flying: boolean;
  end: unknown;
  carry: unknown;
  mode: string;
  free: { held: string | null; ball: { x: number; y: number; z: number; aim: { x: number; y: number }; loose: boolean } | null };
}): CatchSees {
  const b = s.free.ball;
  return {
    me: s.me,
    heading: s.heading,
    mid: (s.room.left + s.room.right) / 2,
    ball: b && s.flying && !b.loose ? b : null,
    has: !!s.carry || s.free.held === s.me.id,
    over: !!s.end,
    covers: s.mode === "corner",
  };
}

/** The choice stays on this phone. */
const KEY = "bb-foot-catch-cam";
const isView = (v: unknown): v is CatchView => v === "behind" || v === "qb" || v === "ball";
export function keptView(): CatchView {
  try {
    // (?cam=qb in the address: for this visit only, for pictures and tests.)
    const asked = typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("cam");
    if (isView(asked)) return asked;
    const v = localStorage.getItem(KEY);
    return isView(v) ? v : "behind";
  } catch {
    return "behind";
  }
}
export function keepView(v: CatchView) {
  try {
    localStorage.setItem(KEY, v);
  } catch {
    // Private mode or storage full: the choice holds until the screen closes.
  }
}
