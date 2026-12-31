/**
 * City · the skateboard on a street (board-on.ts: switched off, nothing here does anything). How it rides is board-ride.ts; this is what the three streets share:
 * the one board, its button and its camera. How he looks on it is board-him.ts, which puts itself in `draws` and is only loaded with the board.
 */
import { boardOn } from "./board-on";
import type * as THREE from "three";
import { he } from "./notice";
import { didToday } from "@/lib/city/coins";
import { bestLine, boardButton } from "./board-keep";
import { type Rider, BOARD, Board, Sees, type Shot, type Street } from "./board-ride";
import type { Post } from "./walk-map";
import type { You } from "./you-walk";

/** He who is drawn, as each street has him. */
export interface Drawn {
  put(x: number, y: number, z: number, heading: number): void;
  step(dt: number, speed: number): void;
}
/** One picture of him on the board: put him and his board there, `y` the ground under the middle of it. Null: not loaded yet, he only stands. */
export const draws: {
  it: ((k: Shot, me: Rider, y: number, dt: number, who: Drawn, scene: THREE.Object3D, ground: (x: number, z: number) => number) => void) | null;
  /** On foot, the board under his arm: after his own step. `who` null: in a room, a scene, a game; it isn't there. */
  walks: ((dt: number, who: Drawn | null, scene: THREE.Object3D) => void) | null;
} = { it: null, walks: null };
/** How far from the middle of a post or of somebody he is still "at" them (walk-map.ts goes round those). */
const AT = 3;

export interface Skate {
  /** What the round button does: on when he is on foot, off when he rides. */
  press(): void;
  /** Up: tapped an ollie, held on a flip. */
  hop(down: boolean): void;
  /** The street wants a button just now: not in a room, a scene, a game. */
  readonly shown: boolean;
  /** Where his board is. It stays so through a door: in a room he has it under his arm, if he had it with him. */
  readonly has: "none" | "arm" | "riding";
  /** Put away, or in his hand. */
  carry(yes: boolean): void;
  /** On it (or getting on or off): then the street leaves the walking to this. */
  readonly on: boolean;
  readonly speed: number;
  /** Once a picture on every street, riding or not, before he is moved: the button shows. `may`: not in a room or a scene. */
  shows(may: boolean, me: Rider, walking: number): void;
  /** Instead of a step on foot. How fast he went. */
  step(me: Rider, dt: number, way: number | null, much: number, ground: Omit<Street, "soft">, round: readonly Post[]): number;
  /** Instead of `put` and `step` of his body. */
  draw(who: Drawn, scene: THREE.Object3D, me: Rider, y: number, dt: number): void;
  /** After his own step on foot: he has it under his arm. */
  walks(who: Drawn, scene: THREE.Object3D, dt: number): void;
  /** The camera's share: further back, lower, wider. */
  sees(dt: number): { back: number; down: number; wide: number };
  /** Off it at once, no hop: a door, a room, a scene. */
  away(): void;
  /** Into another street, still going. */
  over(): void;
}
let one: Skate | null | undefined;
/** The board, or null when it is switched off (board-on.ts). */
export function skateboard(hand: You): Skate | null {
  if (one !== undefined) return one;
  if (!boardOn()) return (one = null);
  const b = new Board(), eye = new Sees(), lines = bestLine();
  // (Asked for, he has it under his arm from the first picture: it never comes out of nowhere.)
  let [shown, going, last, arm] = [-1e9, 0, null as Shot | null, true];
  let land: (x: number, z: number) => number = () => 0;
  let ways: Omit<Street, "soft"> | null = null;
  // (For our own checks of the live street: the board, and what the street last told it.)
  Object.assign(window, { BOARD: { b, ways: () => ways, last: () => last } });
  const wanted = () => performance.now() - shown < 200;
  const press = () => {
    if (b.riding) b.hopoff();
    else if (wanted()) (b.geton(going), (arm = true));
  };
  window.addEventListener("keydown", (e) => (e.key.toLowerCase() === "b" && !e.repeat ? press() : undefined));
  // The hop (Space on a keyboard), only while he rides. Down: he goes up; still down a quarter of a second on: the board flips.
  let held = false;
  const hop = (down: boolean) => void ((held = down), down && b.hop());
  window.addEventListener("keydown", (e) => (e.key === " " && !e.repeat ? hop(true) : undefined));
  window.addEventListener("keyup", (e) => (e.key === " " ? hop(false) : undefined));
  // (Put somewhere else in the middle of one: what he had strung together still counts.)
  const away = () => (b.away(), lines(0), void (he.board = false));
  // (Both thumbs off is how every street lets go of him: at a door, for a scene, for a game.)
  const release = hand.release.bind(hand);
  hand.release = () => (away(), release());
  one = {
    press,
    hop,
    get shown() {
      return wanted();
    },
    get has() {
      return b.riding ? "riding" : arm ? "arm" : "none";
    },
    carry: (yes) => void (arm = yes),
    get on() {
      return b.riding;
    },
    get speed() {
      return b.v;
    },
    shows(may, _me, walking) {
      going = walking;
      if (may) shown = performance.now();
      else if (b.riding) away();
    },
    step(me, dt, way, much, ground, round) {
      land = ground.y;
      if (held && b.shot().t > BOARD.hop.flips - 0.12) b.flips();
      b.held = held;
      ways = ground;
      last = b.step(me, dt, way, much, { ...ground, soft: (x, z) => round.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + AT) });
      lines(last.line);
      // (Off it he walks on at the speed he has.)
      hand.speed(dt, b.v);
      he.board = b.riding;
      return b.v;
    },
    draw(who, scene, me, y, dt) {
      const k = last ?? b.shot();
      if (draws.it) return draws.it(k, me, y, dt, who, scene, land);
      // (His moves are still on their way: he only stands.)
      who.put(me.x, y, me.z, me.heading);
      who.step(dt, 0);
    },
    walks: (who, scene, dt) => draws.walks?.(dt, arm && wanted() ? who : null, scene),
    sees: (dt) => eye.step(dt, b.riding ? b.v : 0),
    away,
    over: () => (b.riding && didToday("rode:across"), b.over()),
  };
  boardButton(one);
  // (Only now: without the board nobody loads how he looks on it.)
  void import("./board-him").catch(() => undefined);
  return one;
}
