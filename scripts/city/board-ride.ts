/**
 * City · the skateboard, how it rides (BB Players/TRANSPORT.md, step 1). The same left thumb as on foot: where it points he goes. He pushes by himself, two or
 * three times, then glides; leans into wide soft curves; thumb back is the tail brake; thumb gone he rolls out. A kerb slows him and never stops him. Whatever
 * stands in his way, a wall, a car, a bench: at a flat angle he slides along it and rolls on, straight at it he pulls up and stands. Only the button takes him off. Pure: no page, no picture. Feet, seconds, radians (a heading of 0 looks toward +z, + to his left).
 * What it says each picture (`Shot`) is all that whoever draws him needs.
 */
import { TRY } from "./try";
import { turnTo } from "./walk-map";

/** try=skate: no new push in a hard curve (not yet seen to be better). */
const CAREFUL = TRY.has("skate");

/** His run is 17 (walk-map.ts STICK). */
export const BOARD = {
  /** As fast as he goes with the thumb all the way out, and with it hardly out. */
  top: 30, slow: 10,
  /** One push: how long in all, when the foot comes down, how long it stays down at the most, how far the ground goes by under it at the most, and what it gives, over how long: the board gathers a moment longer than the foot is down, or he jolts. (As he is drawn: board-body.ts.) */
  /** So long the thumb keeps on into something he stands before, and he steps off. */
  quits: 0.35,
  push: { long: 0.8, down: 0.3, touch: 0.3, reach: 2.5, gives: 12, over: 0.28 },
  /** So much slower than he wants to be, he pushes again. */
  again: 3.5,
  /** Lost each second: gliding; too fast for where the thumb is; on the tail; with the thumb gone (and so much more for each foot a second). */
  glide: 2.2, scrub: 16, brake: 64, roll: 7, rollMore: 0.5,
  /** The tail takes hold over this long. */
  bite: 0.25,
  /** How hard he may curve (feet a second each second), the most he comes round (radians a second), how fast that begins, and round on the spot. */
  curve: 58, round: 3.4, eases: 16, spot: 5,
  /** Leaning all the way over (24 degrees). */
  lean: 0.42,
  /** The thumb this far round from where he goes is "back". */
  back: 2.2,
  on: 1, off: 1,
  /** Getting on from standing, his other foot gives him this much (feet a second), from and to these seconds. */
  first: { gives: 8, from: 0.6, to: 0.85 },
  /** He hops off at a walk, no faster: till then he is on the tail. */
  walk: 4.6,
  /** A hop: off the ground from and to these seconds, over at the last (as it is drawn: board-body.ts HOP); so late it can still become a flip; and no slower than this. */
  hop: { pop: 0.26, lands: 0.91, ends: 1.3, flips: 0.3, least: 3, up: 1.7 },
  /**
   * An edge to slide along: caught from a hop as he comes down past it, this far to the side of it and this much round from it (43 degrees) at the most, from so far before its
   * beginning, as long as he is no lower than so much under it; a turning board not before `flip`. Drawn onto it over `draws`; no slower than `least`, which he comes to at `gathers` feet a second each second; `sits`: on its
   * trucks the board is so much lower than on its wheels. Off the end he falls `falls` feet a second each second (twice this number is what pulls him).
   */
  grind: { side: 3, round: 0.75, early: 2.5, under: 0.7, over: 0.2, flip: 0.72, draws: 0.26, least: 17, gathers: 30, sits: 0.1, falls: 16,
    /** The button down, a hop goes to the edge in its reach by itself, from this far to the side and this much round, coming round no faster than this (radians a second). */
    aims: 6, aimRound: 0.75, aimTurn: 2.4,
    /** Pressed a little early he is carried the rest, at this speed at the most. */
    carries: 23 },
  /** Hops, flips and edges are one line as long as he rolls no longer than this between two. */
  line: 1.5,
  /** What is left of his speed up a kerb and down one, and never less than this because of it. */
  kerb: { up: 0.72, down: 0.88, least: 8 },
} as const;

export type State = "off" | "on" | "stand" | "push" | "glide" | "brake" | "hop" | "grind" | "drop" | "leave";
export type Trick = "ollie" | "kickflip";
/** One picture of him. */
export interface Shot {
  /** off: on foot. on: getting on, still going. stand: on it. brake: on the tail (also before he hops off). leave: hopping off, at a walk; and held there if he can't roll. */
  state: State;
  /** Seconds in that state, and how far through it (0 to 1) where it has an end: on, push, leave. */
  t: number;
  part: number;
  speed: number;
  /** How far he leans (radians, + to his left), and how fast he comes round (radians a second). */
  lean: number;
  turn: number;
  /** Pushing: the foot is on the ground just now, and how far behind where it came down the board has gone since (feet: move the foot back by exactly this and it stands still on the ground). */
  touch: boolean;
  foot: number;
  /** How many pushes since he got on (the foot never changes; for what is heard). */
  pushes: number;
  /** Seconds since the last kerb, and whether it was up or down. */
  kerb: number;
  kerbUp: boolean;
  /** Hopping: only up, or with a flip of the board under him. */
  trick: Trick;
  /** How many hops, flips and edges he has strung together. 0: none, or he has rolled too long since. */
  line: number;
  /** He left it because of a wall. */
  hit: boolean;
  /** How high the wheels are over the street: on an edge ("grind"), off its end ("drop"), and in a hop that began on one. */
  high?: number;
}
/** An edge, from end to end: x, height, z. */
export interface Edge {
  a: readonly [number, number, number];
  b: readonly [number, number, number];
}
export interface Rider {
  x: number;
  z: number;
  heading: number;
}
/** What the street says: a step (walk-map.ts `walk`), how high the ground is, and whether what he touches is somebody or a post (he goes round) and no wall. */
export interface Street {
  step(x: number, z: number, dx: number, dz: number, keep: { side: number; clear?: number }): [number, number];
  y(x: number, z: number): number;
  soft?(x: number, z: number): boolean;
  /** What he can slide along. `over`: a step for somebody in the air above those, or on one; they don't hold him then. `clear`: he stands in none of them. */
  edges?: readonly Edge[];
  over?: Street["step"];
  /** A step for somebody who came down where he touches something: that, and nothing else, doesn't hold him till he is clear of it. */
  out?: Street["step"];
  clear?(x: number, z: number): boolean;
}
/** How high a hop is, `t` seconds into it (as it is drawn: board-body.ts hopHeight). */
export const hopUp = (t: number): number => {
  const u = (t - BOARD.hop.pop) / (BOARD.hop.lands - BOARD.hop.pop);
  return u <= 0 || u >= 1 ? 0 : 4 * BOARD.hop.up * u * (1 - u);
};
/** How fast he comes down at the end of one. */
const LANDS = (4 * BOARD.hop.up) / (BOARD.hop.lands - BOARD.hop.pop);
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
/** How fast for how far the thumb is out. */
export const wants = (much: number): number => (much <= 0 ? 0 : BOARD.slow + (BOARD.top - BOARD.slow) * clamp((much - 0.15) / 0.55, 0, 1));

/** So much of a step has to be left along a wall for him to slide. */
const SLIDES = 0.62;
export class Board {
  state: State = "off";
  v = 0;
  private t = 0;
  private turn = 0;
  private foot = 0;
  private touch = false;
  private gives = 0;
  private lasts = 0;
  private given = 0;
  private pushes = 0;
  private kerb = 99;
  private kerbUp = false;
  /** Speed a kerb still has to take: all at once was a jolt. */
  private owed = 0;
  private up: boolean | null = null;
  private stuck = 0;
  private pressed = 0;
  private hit = false;
  private trick: Trick = "ollie";
  /** He wants off: on the tail until he is slow enough. */
  private wants = false;
  /** Pulling up before something low. */
  private stops = false;
  /** The way he can't go from where he stands (a corner): he doesn't try it again and again. */
  private no: number | null = null;
  private by = 0;
  /** The button is down (or was pressed again in the air): he takes the edge he comes to. */
  held = false;
  /** On an edge: from where, which way, how long it is, how far he is; how far to its side he was and how much higher when he came. */
  private on: { x: number; z: number; dx: number; dz: number; long: number; y: number; at: number; side: number; more: number; head: number } | null = null;
  /** How high he began a hop or a fall (null: from the street), and how fast he was coming down then. */
  private base: number | null = null;
  private down = 0;
  private line = 0;
  private rolled = 0;
  /** How fast he has to be to reach the edge he aims for. */
  private needs = 0;
  /** Off, as soon as he is down. */
  private later = false;
  /** Where he was a moment ago, for how long, and how far he should have come since. */
  private from = { x: 0, z: 0, t: 0, far: 0 };
  private readonly keep = { side: 0, clear: 0 };

  get riding(): boolean {
    return this.state !== "off";
  }
  private go(s: State) {
    [this.state, this.t] = [s, 0];
    if (s !== "brake") this.wants = this.stops = false;
    if (s !== "push") [this.touch, this.foot] = [false, 0];
  }
  /** Onto it, going as fast as he goes. */
  geton(speed: number) {
    if (this.state !== "off") return;
    this.go("on");
    [this.v, this.turn, this.pushes, this.kerb, this.up, this.stuck, this.hit, this.by] = [speed, 0, 0, 99, null, 0, false, 0];
    // (A fresh start: what he stood before when he last got off is forgotten, or he steps off again at once.)
    [this.no, this.pressed] = [null, 0];
    this.owed = 0;
    [this.from.t, this.on, this.base, this.line, this.later] = [0, null, null, 0, false];
  }
  hopoff(hit = false) {
    if (this.state === "off" || this.state === "leave") return;
    if (!hit && (this.state === "grind" || this.state === "drop" || this.state === "hop")) return void (this.later = true);
    if (hit) [this.v, this.turn] = [0, 0];
    this.hit = hit;
    if (hit || this.v <= BOARD.walk) return this.go("leave");
    this.wants = true;
    this.go("brake");
  }
  /** Up. While he rides, not getting on or off, and not standing. A curb under him in the air costs him nothing. */
  hop(): boolean {
    const down = this.state === "hop" && this.t > BOARD.hop.lands && this.base === null;
    if ((!down && this.state !== "push" && this.state !== "glide" && this.state !== "brake" && this.state !== "grind") || this.wants || this.v < BOARD.hop.least) return false;
    // (Off an edge he is still on it until the tail has hit.)
    this.base = this.state === "grind" ? this.on!.y : null;
    this.go("hop");
    this.trick = "ollie";
    this.counts();
    return true;
  }
  /** The button is still held: the board turns under him, if it isn't too late for it. */
  flips(): void {
    if (this.state === "hop" && this.t <= BOARD.hop.flips + 1e-6 && this.trick !== "kickflip") (this.trick = "kickflip"), this.counts();
  }
  private counts() {
    [this.line, this.rolled] = [this.line + 1, 0];
  }
  /** Off the ground just now. */
  get air(): boolean {
    return this.state === "drop" || (this.state === "hop" && this.t > BOARD.hop.pop && this.t < BOARD.hop.lands);
  }
  /** Put somewhere (a door, another room): no hop. */
  away() {
    this.go("off");
    [this.v, this.turn, this.on, this.base, this.line, this.later] = [0, 0, null, null, 0, false];
  }
  /** Round a corner into another street: still going, nothing of the old one kept. */
  over() {
    [this.up, this.stuck, this.by, this.keep.side, this.from.t] = [null, 0, 0, 0, 0];
    if (this.state === "grind" || this.state === "drop" || (this.state === "hop" && this.base !== null)) this.go("glide");
    [this.on, this.base] = [null, null];
  }

  /** On by `dt`. `way`: where the thumb points on the ground (null: it is up). Moves `me`. */
  step(me: Rider, dt: number, way: number | null, much: number, s: Street): Shot {
    if (this.state !== "off" && dt > 0) {
      const n = Math.ceil(dt * 60 - 1e-6);
      for (let i = 0; i < n && this.state !== ("off" as State); i++) this.bit(me, dt / n, much > 0 ? way : null, much, s);
    }
    return this.shot();
  }
  /** How high his wheels are over the street, when that isn't nothing or a hop from the street. */
  private get high(): number | undefined {
    if (this.state === "grind") {
      const k = Math.min(1, this.t / BOARD.grind.draws);
      return this.on!.y + this.on!.more * (1 - k) * (1 - k);
    }
    if (this.state === "drop") return Math.max(0, this.base! - this.down * this.t - BOARD.grind.falls * this.t * this.t);
    return this.state === "hop" && this.base !== null ? this.base + hopUp(this.t) : undefined;
  }
  shot(): Shot {
    const high = this.high;
    const ends = this.state === "on" ? BOARD.on : this.state === "leave" ? BOARD.off : this.state === "push" ? BOARD.push.long : this.state === "hop" ? BOARD.hop.ends : 0;
    return {
      state: this.state, t: this.t, part: ends ? Math.min(1, this.t / ends) : 0, speed: this.v, lean: clamp((this.turn * this.v) / BOARD.curve, -1, 1) * BOARD.lean, turn: this.turn,
      touch: this.touch, foot: this.foot, pushes: this.pushes, kerb: this.kerb, kerbUp: this.kerbUp, trick: this.trick, line: this.line, ...(high === undefined ? {} : { high }), hit: this.hit,
    };
  }

  private bit(me: Rider, h: number, way: number | null, much: number, s: Street) {
    this.t += h;
    this.kerb += h;
    if (this.owed > 0) {
      const off = Math.min(this.owed, 60 * h);
      [this.v, this.owed] = [Math.max(0, this.v - off), this.owed - off];
    }
    if (this.state === "leave") {
      this.turn = 0;
      this.move(me, h, s);
      if (this.t >= BOARD.off) this.go("off");
      return;
    }
    if (this.state === "on" && this.t >= BOARD.on) this.go("glide");
    if (this.state === "hop" && this.t >= BOARD.hop.ends) this.go("glide");
    if (this.state === "push" || this.state === "glide" || this.state === "brake" || this.state === "stand") {
      if ((this.rolled += h) > BOARD.line) this.line = 0;
      if (this.later) return (this.later = false), this.hopoff();
    }
    if (this.state === "grind") return this.slides(me, h);
    if (this.state === "hop" && this.base !== null && this.t <= BOARD.hop.pop) {
      this.slides(me, h);
      // (The end of it before his tail has hit: it hits there.)
      if (!this.on) this.t = BOARD.hop.pop;
      return;
    }
    if (this.state === "hop" && this.base !== null && this.t >= BOARD.hop.lands) [this.base, this.down] = [this.base, LANDS], this.go("drop");
    if (this.air && this.takes(me, s)) return this.slides(me, h);
    if (this.state === "drop" && this.high === 0) (this.base = null), this.go("glide");
    const round = way === null ? 0 : turnTo(me.heading, way);

    // ── the tail: the thumb back, until he stands or it points on again ──
    if (this.state !== "on" && this.state !== "hop" && this.state !== "drop" && this.state !== "brake" && way !== null && Math.abs(round) > BOARD.back && this.v > 6) this.go("brake");
    if (this.state === "brake" && this.wants) {
      if (this.v <= BOARD.walk) return this.go("leave");
    } else if (this.state === "brake" && this.stops) {
      // (He stands before it; or the thumb has long been somewhere else.)
      if (this.v < 1) return void ([this.v, this.turn] = [0, 0]), this.go("stand");
      if (way !== null && Math.abs(round) > 0.9 && Math.abs(round) < BOARD.back) this.go("glide");
    } else if (this.state === "brake" && (this.v < 1.5 || way === null || Math.abs(round) < 1.2)) this.go("glide");

    const goal = way === null ? 0 : wants(much) * (1 - 0.45 * Math.min(1, Math.abs(round) / 1.5));
    if (this.state === "on") {
      const f = BOARD.first;
      if (way !== null && this.v < f.gives && this.t > f.from && this.t <= f.to) this.v = Math.min(f.gives, this.v + (f.gives / (f.to - f.from)) * h);
    } else if (this.state === "hop" || this.state === "drop") {
      // (He keeps what he has: nothing drives him and nothing holds him.)
    } else if (this.state === "brake") this.v = Math.max(0, this.v - BOARD.brake * Math.min(1, this.t / BOARD.bite) * h);
    else if (way === null) {
      // (A foot that is on the ground finishes its push.)
      if (this.state === "push" && !this.touch) this.go("glide");
      if (this.state !== "push") this.v = Math.max(0, this.v - (BOARD.roll + BOARD.rollMore * this.v) * h);
    } else if (this.state !== "push") this.v = Math.max(0, this.v - (this.v > goal + 2 ? BOARD.scrub : BOARD.glide) * h);

    // ── something right ahead that he neither goes round nor slides along: up to it, and no further ──
    if (this.v > 6 || (this.no !== null && way !== null && Math.abs(turnTo(this.no, way)) > 0.7)) this.no = null;
    const ahead = this.state !== "on" && this.state !== "hop" && this.state !== "drop" && Math.abs(this.v < 3 ? round : 0) < 0.9 && ((this.no !== null && way !== null && Math.abs(turnTo(this.no, way)) < 0.5) || this.before(me, s, this.v < 3 && way !== null ? way : me.heading));
    if (ahead && this.v > 3 && this.state !== "brake") this.go("brake"), (this.stops = true);

    // (Held against something, he does not stand there crouched on it: a third of a second, and he is off, the board under his arm.)
    this.pressed = this.state === "stand" && ahead ? this.pressed + h : 0;
    if (this.pressed > BOARD.quits) return void this.go("leave");

    // ── pushing ──
    if (!ahead && (this.state === "glide" || this.state === "stand") && way !== null && Math.abs(round) < (CAREFUL ? 0.45 : 0.9) && this.v < goal - BOARD.again) this.pushing(goal);
    if (this.state === "push") {
      const p = BOARD.push, from = p.down;
      if (this.t > from && this.given < this.gives) {
        const more = Math.min(this.gives - this.given, (this.gives / p.over) * h);
        [this.v, this.given] = [this.v + more, this.given + more];
      }
      const left = this.lasts - (this.t - h - from);
      if (this.t > from && left > 0) {
        if (!this.touch) [this.touch, this.foot] = [true, 0];
        // (Only as long as it is down: at full speed one step of the clock is half a foot of ground.)
        this.foot += this.v * Math.min(h, left);
      } else this.touch = false;
      if (this.t >= p.long) {
        this.go("glide");
        if (!ahead && way !== null && Math.abs(round) < (CAREFUL ? 0.45 : 0.9) && this.v < goal - BOARD.again) this.pushing(goal);
      }
    }
    if (this.state === "glide" && (way === null || ahead) && this.v < 1) [this.v, this.turn] = [0, 0], this.go("stand");

    // ── where to: wide at speed, on the spot standing ──
    let to = round;
    // (Once he crouches for a hop he goes where he aimed.)
    if (way !== null && this.v > 8 && this.state !== "brake" && this.state !== "hop") to += this.past(me, s, Math.abs(round) < 0.5);
    const most = this.v < 3 ? BOARD.spot : Math.min(BOARD.round, BOARD.curve / this.v);
    const turn = way === null ? 0 : clamp(to * 5, -most, most) * (this.state === "brake" ? 0.15 : 1);
    // (Nobody steers in the air; but with the button down he jumps at the rail or the bench he can reach.)
    const at = this.state === "hop" && this.held ? this.aims(me, s) : null;
    if (at !== null) {
      this.turn = clamp(turnTo(me.heading, at) * 6, -BOARD.grind.aimTurn, BOARD.grind.aimTurn);
      // (A slow run-up, or the button a little early: he is carried on the way, or he would come down short of it.)
      if (this.v < this.needs) this.v = Math.min(this.needs, this.v + BOARD.grind.gathers * 1.5 * h);
    }
    else this.turn += clamp((this.air ? 0 : turn) - this.turn, -(this.v < 3 ? 30 : BOARD.eases) * h, (this.v < 3 ? 30 : BOARD.eases) * h);
    me.heading += this.turn * h;
    this.move(me, h, s, round);
  }

  /** The way to the place on an edge where he will come down, if there is one in reach. */
  private aims(me: Rider, s: Street): number | null {
    const g = BOARD.grind, left = (this.trick === "kickflip" ? 0.8 : 0.74) - this.t;
    if (left < 0.04 || this.base !== null) return null;
    let [best, way] = [g.aims as number, null as number | null];
    for (const e of s.edges ?? []) {
      const [ex, ez] = [e.b[0] - e.a[0], e.b[2] - e.a[2]], long = Math.hypot(ex, ez), back = Math.cos(turnTo(Math.atan2(ex, ez), me.heading)) < 0, from = back ? e.b : e.a, sign = back ? -1 : 1;
      const [dx, dz] = [(sign * ex) / long, (sign * ez) / long], [px, pz] = [me.x - from[0], me.z - from[2]];
      const here = px * dx + pz * dz, needs = Math.min(g.carries, Math.max(this.v, g.least, (0.5 - here) / (left * 0.97))), at = here + Math.max(this.v, needs) * left * 0.97, side = Math.abs(px * -dz + pz * dx);
      if (side > best || Math.abs(turnTo(Math.atan2(dx, dz), me.heading)) > g.aimRound || at < -g.early || at > long - 1.5) continue;
      this.needs = needs;
      const to = Math.max(at, 0.5);
      [best, way] = [side, Math.atan2(from[0] + dx * to - me.x, from[2] + dz * to - me.z)];
    }
    return way;
  }
  /** Is there an edge under him now that he takes? */
  private takes(me: Rider, s: Street): boolean {
    const g = BOARD.grind, high = this.high ?? hopUp(this.t);
    // (From one to the next he comes down on it by himself; from the street he has to want it.)
    if ((this.base === null && !this.held) || (this.state === "hop" && this.t < (this.trick === "kickflip" ? g.flip : (BOARD.hop.pop + BOARD.hop.lands) / 2))) return false;
    for (const e of s.edges ?? []) {
      const [ex, ez] = [e.b[0] - e.a[0], e.b[2] - e.a[2]], long = Math.hypot(ex, ez), way = Math.atan2(ex, ez), back = Math.cos(turnTo(way, me.heading)) < 0, from = back ? e.b : e.a, sign = back ? -1 : 1;
      const [dx, dz] = [(sign * ex) / long, (sign * ez) / long], head = Math.atan2(dx, dz), [px, pz] = [me.x - from[0], me.z - from[2]];
      const at = px * dx + pz * dz, side = px * -dz + pz * dx, y = e.a[1] - g.sits;
      if (Math.abs(turnTo(head, me.heading)) > g.round || Math.abs(side) > g.side || at < -g.early || at > long - 1 || high > y + g.over || high < y - g.under) continue;
      this.on = { x: from[0], z: from[2], dx, dz, long, y, at, side, more: high - y, head: turnTo(head, me.heading) };
      this.base = null;
      this.go("grind");
      this.counts();
      this.turn = 0;
      return true;
    }
    return false;
  }
  /** Along the edge he is on; off the end of it he falls. */
  private slides(me: Rider, h: number) {
    const e = this.on!, k = this.state === "grind" ? Math.max(0, 1 - this.t / BOARD.grind.draws) : 0, r = k * k * (3 - 2 * k);
    if (this.state === "grind" && this.v < BOARD.grind.least) this.v = Math.min(BOARD.grind.least, this.v + BOARD.grind.gathers * h);
    e.at += this.v * h;
    [me.x, me.z] = [e.x + e.dx * e.at - e.dz * e.side * r, e.z + e.dz * e.at + e.dx * e.side * r];
    me.heading = Math.atan2(e.dx, e.dz) + e.head * r;
    this.from.t = 0;
    if (e.at < e.long) return;
    this.on = null;
    if (this.state === "grind") [this.base, this.down] = [e.y, 0], this.go("drop");
  }

  private pushing(goal: number) {
    this.go("push");
    this.pushes++;
    const p = BOARD.push;
    [this.gives, this.given, this.foot, this.touch] = [Math.min(p.gives, goal - this.v + 1), 0, 0, false];
    // (The faster he already goes, the shorter the foot is down: it never has to reach further than a leg.)
    this.lasts = Math.min(p.touch, p.reach / (this.v + this.gives * 0.4));
  }

  /** Is there something in his way, as near as he needs to stop, that he meets too squarely to slide along? */
  private before(me: Rider, s: Street, way: number): boolean {
    const far = 1.2 + this.v * 0.14 + (this.v * this.v) / (2 * BOARD.brake), [dx, dz] = [Math.sin(way) * 0.6, Math.cos(way) * 0.6];
    const step = (s.clear?.(me.x, me.z) === false ? s.out : null) ?? s.step;
    let [x, z] = [me.x, me.z];
    for (let d = 0; d < far; d += 0.6) {
      const [nx, nz] = step(x, z, dx, dz, { side: 0 }), got = Math.hypot(nx - x, nz - z);
      // (Six tenths of the way left, or more: up to about fifty degrees he slides.)
      if (got < 0.6 * SLIDES) return !s.soft?.(x + dx * 2, z + dz * 2);
      if (Math.hypot(nx - x - dx, nz - z - dz) > 0.02) return false;
      [x, z] = [nx, nz];
    }
    return false;
  }
  /** Somebody or a post is half a second ahead: which way round, a little, long before he is there. (A wall is not gone round: where nothing is free he keeps his way.) */
  private past(me: Rider, s: Street, straight: boolean): number {
    const far = this.v * 0.5;
    const clear = (a: number): boolean => {
      const [dx, dz] = [Math.sin(me.heading + a) * far, Math.cos(me.heading + a) * far];
      // (A rail or a bench he lines up for he is not led round.)
      const [x, z] = (s.over ?? s.step)(me.x, me.z, dx, dz, { side: 0 });
      return Math.hypot(x - me.x - dx, z - me.z - dz) < 0.05;
    };
    if (!straight || clear(0)) return (this.by = 0);
    for (const a of [0.15, 0.3, 0.45]) for (const side of this.by ? [this.by, -this.by] : [1, -1]) if (clear(a * side)) return (this.by = side) * (a + 0.1);
    return (this.by = 0);
  }

  /** He can't get on: he stands there, and doesn't try the same way again. */
  private stands(me: Rider) {
    [this.v, this.turn, this.stuck, this.from.t, this.no] = [0, 0, 0, 0, me.heading];
    if (this.state !== "leave" && this.state !== "hop") this.go("stand");
  }

  private move(me: Rider, h: number, s: Street, round = 0) {
    const len = this.v * h;
    // (Standing, a new way begins: what he rolled before counts for nothing.)
    if (len <= 0) return void (this.from.t = 0);
    const [x, z] = ((this.air ? s.over : s.clear?.(me.x, me.z) === false ? s.out : null) ?? s.step)(me.x, me.z, Math.sin(me.heading) * len, Math.cos(me.heading) * len, this.keep);
    const [dx, dz] = [x - me.x, z - me.z], got = Math.hypot(dx, dz);
    if (this.from.t === 0) Object.assign(this.from, { x: me.x, z: me.z, far: 0 });
    [me.x, me.z] = [x, z];
    // (To and fro in a nook, by inches: that is held too.)
    [this.from.t, this.from.far] = [this.from.t + h, this.from.far + len];
    if (this.from.t >= 0.8) {
      const net = Math.hypot(x - this.from.x, z - this.from.z), nowhere = this.from.far > 3 && net < this.from.far * 0.35;
      this.from.t = 0;
      if (nowhere && this.state !== "leave" && !this.air) return this.stands(me);
    }
    // ── a kerb: once each time, up or down ──
    const y = s.y(x, z);
    if (this.up === null) this.up = y > 0.25;
    else if (this.up ? y < 0.1 : y > 0.4) {
      this.up = !this.up;
      [this.kerb, this.kerbUp] = [0, this.up];
      if (!this.air) {
        const left = Math.max(Math.min(this.v, BOARD.kerb.least), this.v * (this.up ? BOARD.kerb.up : BOARD.kerb.down));
        this.owed = this.v - left;
      }
    }
    // ── held: along it if it goes along, off the board if it doesn't ──
    const bent = got > 1e-6 ? turnTo(me.heading, Math.atan2(dx, dz)) : 0;
    if (got > len * 0.98 && Math.abs(bent) < 0.02) return void (this.stuck = Math.max(0, this.stuck - 2 * h));
    if (this.state === "leave") return;
    const soft = !!s.soft?.(x, z), hard = this.v > 9;
    this.stuck = got < len * 0.25 ? this.stuck + h : Math.max(0, this.stuck - 2 * h);
    // (Squarely into it all the same, out of a curve: he has stopped before one sees it, on his board.)
    if (!soft && hard && (this.stuck > 0.03 || Math.abs(bent) > 1.05)) {
      this.v = Math.max(0, this.v - BOARD.brake * 3 * h);
      if (this.stuck < 0.12) return;
    }
    if (this.stuck > 0.12 && (!soft || this.stuck > 0.4)) return this.stands(me);
    me.heading += bent * Math.min(1, h * 12);
    // (The wall has him going the other way than the thumb says: he pulls up and turns round, instead of rolling along it to the end.)
    if (Math.abs(round) > 1.3) this.v = Math.max(0, this.v - BOARD.brake * 0.6 * h);
    this.v = Math.max(Math.min(this.v, soft ? 9 : 2), this.v + (got / h - this.v) * Math.min(1, h * 6));
  }
}

/**
 * How far behind him the camera is a moment on, when something wants it nearer (or no longer does). On foot as ever; on the board it comes in no faster than
 * 12 feet a second: he is past a gate's leg before it is there, and coming all the way in and out again for it was a jerk.
 */
export const follows = (back: number, wants: number, dt: number, rides: boolean): number => {
  const by = (wants - back) * Math.min(1, dt * (wants < back ? 7 : 1.6));
  return back + (rides ? Math.max(by, -12 * dt) : by);
};
/** The camera by how fast he goes: this much further back, lower, and wider (degrees). At a run and slower: as on foot. It never turns by itself. */
export function sees(v: number): { back: number; down: number; wide: number } {
  const k = clamp((v - 17) / (BOARD.top - 17), 0, 1), e = k * k * (3 - 2 * k);
  return { back: 5 * e, down: 1.2 * e, wide: 7 * e };
}
/** The same eased, one for all the streets: it opens in most of a second and never jumps. */
export class Sees {
  private v = 0;
  step(dt: number, v: number) {
    this.v += (v - this.v) * (1 - Math.exp(-dt / 0.5));
    return sees(this.v);
  }
}
