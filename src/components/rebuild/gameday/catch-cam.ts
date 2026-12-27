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
 * changes it; from then on it means what the picture shows (while it turns: the picture it is turning to). A small move of it meanwhile takes him
 * the way the thumb moved in the picture as it is at that moment (`CatchCam.thumb`). The turn is on a clock of its own (`TURN.secs`), eased at both ends, round the inside of
 * the field, and the camera never rolls.
 */
import type { CamWant } from "./stage3d";

export type CatchView = "behind" | "qb" | "ball";
export const CATCH_VIEWS: readonly CatchView[] = ["behind", "qb", "ball"];
/** What the button says after "Camera:". */
export const VIEW_NAME: Readonly<Record<CatchView, string>> = { behind: "behind", qb: "QB", ball: "ball" };
export const nextView = (v: CatchView): CatchView => CATCH_VIEWS[(CATCH_VIEWS.indexOf(v) + 1) % CATCH_VIEWS.length]!;

/**
 * How long the turn takes (seconds), how far a thumb that is down must move round before it counts as a new direction (radians), and how little is no
 * thumb at all. `open`: the same while he is going for a ball in a picture that has come round under his thumb and stands. There the thumb that
 * meant "ahead" points at the top of the picture and he runs toward its bottom, and a ball that comes short is behind him, at the top: with a quarter
 * turn no thumb could send him back for it (found by Checking, Dec 26, 2026). With the ball in his hands nobody wants back, and a quarter turn it stays.
 * SWITCHED OFF: `open` is a quarter turn, which is the rule without it. Nobody's count showed a gain and mine a small cost. So for now, whoever
 * holds the thumb up in "ball" has to let go once to send him back. If a real thumb stumbles over that: 25 degrees, `(25 * Math.PI) / 180`.
 */
export const TURN = { secs: 0.4, change: Math.PI / 2, open: Math.PI / 2, still: 0.1 };
/**
 * The view from in front of him (the corner's view, air-shot.ts COVER, a little nearer). `back`, `height`, `ahead`: how far off, how high, how far past him
 * it looks, toward the passer. The spot where the ball is to be met lies between him and the camera, so the camera stays at least `past` yards beyond it
 * (up to `most` under a high ball: the ball needs the top of the picture and the spot the bottom) and goes `rise` higher for every yard that takes on top.
 * `toSpot`: how much of the way across to the spot the followed point lies. It looks down `down` with nothing in the air (radians), then just far enough
 * for the spot to be `low` of the way down the lower half of the picture, never so far that the ball is nearer the top than `high` of the upper half;
 * `half`: half the picture's height as an angle on a phone on its side (the narrowest there is). `pace`: how fast all of it gets to its place.
 */
export const FRONT = { back: 11, height: 6.2, ahead: 7, past: 10, most: 16, rise: 0.12, toSpot: 0.5, down: 0.26, low: 0.78, high: 0.82, half: (21.5 * Math.PI) / 180, pace: 7 } as const;
/**
 * When the view from the front comes back: "ball" (`early`) and "QB" (`qbEarly`) can begin this long before the ball is due (seconds). 0, at the
 * catch, is what is used: begun 0.3 s before it, the picture was in the fastest part of its swing just as he timed his jump, and field, fence and
 * crowd rushed past in the one moment this view is for (Checking's film, Dec 26, 2026). My count (scripts/air/cam-run.ts, feel B, points after the
 * catch against "behind") liked the early turn: at the catch "QB" about 10% and "ball" about 30% fewer, 0.3 s early "QB" the same and "ball" 17%
 * fewer; Checking's count saw no difference. (Not `const`: the count tries others.)
 */
export const END = { early: 0, qbEarly: 0 };

/** What a game shows the camera. Field yards; `heading`: which way the picture looks from behind him (radians, 0 = up the field). */
export interface CatchSees {
  me: { x: number; y: number };
  heading: number;
  /** The middle of the ground across: the camera comes round on that side. */
  mid: number;
  /** The ball while it is in the air on its way to HIM: where it is, where it is to be met, and how long until then (seconds). Null otherwise. */
  ball: { x: number; y: number; z: number; aim: { x: number; y: number }; left?: number | undefined } | null;
  /** He has it (caught it, or runs with it). */
  has: boolean;
  /** This ball is over. */
  over: boolean;
  /** He isn't the receiver here (he covers): always the game's own shot. */
  covers?: boolean;
}

/** Does this view look at him from the front right now? (Without what `END` adds: that needs to know where the picture was, and is `CatchCam`'s.) */
export function faces(view: CatchView, s: CatchSees): boolean {
  if (view === "behind" || s.covers || s.has) return false;
  // (qb: from the line-up on. ball: from the throw on; a ball that wasn't caught leaves it there until the next line-up, there is nothing to turn back for.)
  return view === "qb" || !!s.ball || s.over;
}

/** The shot from in front of him, before it is swung round (the swing is `CatchCam`'s). */
export function frontShot(s: CatchSees): Omit<CamWant, "orbit" | "round"> {
  const m = s.me, b = s.ball, [dx, dy] = [Math.sin(s.heading), Math.cos(s.heading)];
  // How far ahead of him it comes down, and how far to his side.
  const lead = b ? Math.max(0, Math.min(30, (b.aim.x - m.x) * dx + (b.aim.y - m.y) * dy)) : 0, aside = b ? (b.aim.x - m.x) * dy - (b.aim.y - m.y) * dx : 0;
  // How far beyond the spot the camera has to be. A ball high up there needs the top of the picture, and the spot the bottom: both fit only from farther off.
  let past: number = FRONT.past;
  if (b) {
    const over = Math.atan2(b.z - FRONT.height, Math.max(4, lead + past - ((b.x - m.x) * dx + (b.y - m.y) * dy)));
    past = Math.min(FRONT.most, Math.max(past, FRONT.height / Math.tan(Math.max(0.2, (FRONT.low + FRONT.high) * FRONT.half - Math.max(0, over)))));
  }
  const more = Math.max(0, lead + past - FRONT.back), back = FRONT.back + more * 0.4, height = FRONT.height + more * FRONT.rise;
  // (The camera is `back` beyond the point it follows: with a ball far in front of him the point goes out towards it, and he is small for a moment and comes on.)
  const on = more * 0.6, eye = on + back;
  // How far down it looks: for the spot on the ground in front of it, and for the ball up there beyond him.
  let down: number = FRONT.down;
  if (b) {
    const spot = Math.atan2(height, Math.max(1, eye - lead)), ball = Math.atan2(height - b.z, Math.max(1, eye - ((b.x - m.x) * dx + (b.y - m.y) * dy)));
    down = Math.min(Math.max(down, spot - FRONT.low * FRONT.half), ball + FRONT.high * FRONT.half);
  }
  const side = aside * FRONT.toSpot;
  return { fx: m.x + dx * on + dy * side, fy: m.y + dy * on - dx * side, back, height, ahead: FRONT.ahead, lookUp: height - Math.tan(down) * (back + FRONT.ahead), speed: FRONT.pace, rate: FRONT.pace, flip: false, lift: 0, pan: 1 };
}

const smooth = (u: number) => u * u * (3 - 2 * u);
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const wrap = (x: number) => Math.atan2(Math.sin(x), Math.cos(x));

export class CatchCam {
  view: CatchView;
  /** The turn's clock, 0 (behind him) to 1 (in front of him), and which way round it goes. */
  private u = 0;
  private side: 1 | -1 = 1;
  /** Where the picture is going: false behind him, true in front of him. */
  private front = false;
  /** The picture has begun to come back before the catch: it stays behind him, caught or not, until the next ball is in the air. */
  private ran = false;
  /**
   * What the thumb means: its direction in the picture (radians) when it was put down or last clearly changed, and how far round the picture it was
   * meant in stands (`turned`). `ahead`: that picture is the one this turn is going to, not the one on the screen yet. Null: let go.
   */
  private meant: { thumb: number; turned: number; ahead: boolean } | null = null;
  private last: number | null = null;
  private has = false;
  constructor(view: CatchView = "behind") {
    this.view = view;
  }
  /** How far round the picture stands from behind him (0 to 1, eased). */
  get round(): number {
    return smooth(this.u);
  }
  /** The same as an angle, with its side (radians): a thumb at angle a in the picture points at a - turned as from behind him. */
  get turned(): number {
    return this.side * Math.PI * smooth(this.u);
  }
  /** Where this turn ends. */
  private get goal(): number {
    return this.front ? this.side * Math.PI : 0;
  }
  private wants(s: CatchSees): boolean {
    if (this.view === "behind" || s.covers) return false;
    // (Coming back before the catch: it is on its way behind him as he gets it, and stays there, caught or not, until the next ball is in the air.)
    const early = this.view === "ball" ? END.early : END.qbEarly, soon = !!s.ball && early > 0 && s.ball.left !== undefined && s.ball.left <= early;
    if (soon) this.ran = true;
    else if (s.ball || (!s.has && !s.over)) this.ran = false;
    if (this.ran) return false;
    return faces(this.view, s);
  }
  /**
   * The shot to draw. `behind`: the game's own shot from behind him, as it would draw it. `cut`: a new line-up, the picture starts where it belongs.
   * Call once a picture, before `thumb`.
   */
  shot(s: CatchSees, behind: CamWant, dt: number, cut = false): CamWant {
    if (cut) this.ran = false;
    const front = this.wants(s);
    if (front !== this.front || cut) {
      // (Round the inside of the field. Running back down the field the picture looks the other way, and so does "inside". In front of him both ways
      //  round are the same picture, so the way back is chosen anew.)
      if (this.u === 0 || this.u === 1 || cut) this.side = (s.me.x > s.mid ? 1 : -1) * (Math.cos(s.heading) < 0 ? -1 : 1) > 0 ? 1 : -1;
      // (A new turn: a thumb that was ahead of the last one is in the picture it was meant in, like any other.)
      if (this.meant) this.meant.ahead = false;
    }
    this.front = front;
    this.has = s.has;
    this.u = cut ? (front ? 1 : 0) : Math.max(0, Math.min(1, this.u + ((front ? 1 : -1) * dt) / TURN.secs));
    // (A new line-up under a thumb that is down: it means what the new picture shows.)
    if (cut && this.meant && this.last !== null) this.meant = { thumb: this.last, turned: this.goal, ahead: false };
    const e = this.round;
    if (e === 0) return behind;
    const f = frontShot(s);
    return {
      ...behind,
      fx: mix(behind.fx, f.fx, e),
      fy: mix(behind.fy, f.fy, e),
      back: mix(behind.back, f.back, e),
      height: mix(behind.height, f.height, e),
      ahead: mix(behind.ahead, f.ahead, e),
      lookUp: mix(behind.lookUp ?? 0, f.lookUp ?? 0, e),
      // (All of it at one pace: a camera that is round him before it is far enough off loses him for a moment.)
      rate: f.rate,
      pan: 1,
      flip: false,
      // (The swing is this clock's own: the stage only has to be there.)
      orbit: (behind.orbit ?? -s.heading) - this.turned,
      round: 30,
    };
  }
  /**
   * The thumb as it is on the picture (right, up; any length) → as the game takes it from behind him (right, up).
   *
   * Where the thumb was put down goes on meaning the same way on the field, however the picture turns under it. What it has moved from there counts
   * the way the picture on the screen shows it at that moment: the same way round while the picture is the one it was put down in, the other way
   * round once he is seen from the other side, and less and less in between (seen from the side there is no left or right of his way). So a roll to
   * the picture's left takes him to the picture's left at every step of a turn. Let go, or moved more than a quarter turn from where it was put
   * down, it means what the picture shows; while the picture turns, the picture it is turning to: whoever puts his thumb somewhere new in a turn is
   * ahead of the picture, not behind it. (TURN.open, switched off, would make that 25 degrees while he goes for a ball in a picture that stands.)
   *
   * Call it when the thumb moves; calling it in every picture while a thumb is down is right too.
   */
  thumb(right: number, up: number): [number, number] {
    const len = Math.hypot(right, up);
    if (len < TURN.still) return (this.meant = null), (this.last = null), [right, up];
    const a = Math.atan2(up, right), now = this.turned;
    this.last = a;
    // (Going for a ball, the picture round and standing: he steers by what he sees much sooner. See TURN.open.)
    const q0 = this.meant, open = !!q0 && !this.has && !q0.ahead && now === this.goal && Math.cos(now - q0.turned) < 0;
    const q = !q0 || Math.abs(wrap(a - q0.thumb)) > (open ? TURN.open : TURN.change) ? (this.meant = { thumb: a, turned: this.goal, ahead: this.goal !== now }) : q0;
    const k = q.ahead ? 1 : Math.cos(now - q.turned);
    // (The picture it was meant in, or the thumb where it was put down: the thumb itself, to the last digit.)
    if (k === 1 || a === q.thumb) return Math.cos(q.turned) < 0 ? [-right, -up] : [right, up];
    const b = q.thumb - q.turned + wrap(a - q.thumb) * k;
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
  free: { t?: number; held: string | null; ball: { x: number; y: number; z: number; aim: { x: number; y: number; t?: number }; loose: boolean } | null };
}): CatchSees {
  const b = s.free.ball, t = s.free.t;
  return {
    me: s.me,
    heading: s.heading,
    mid: (s.room.left + s.room.right) / 2,
    ball: b && s.flying && !b.loose ? { x: b.x, y: b.y, z: b.z, aim: b.aim, left: b.aim.t !== undefined && t !== undefined ? b.aim.t - t : undefined } : null,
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
