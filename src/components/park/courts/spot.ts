/**
 * Park · courts — what a place is, as far as the game's drawing (nba/gameday/court3d.ts) cares. A place is scenery: it
 * is told what happened (the same calls the arena takes) and never reads the game. Each place is its own file, brought
 * in only when it is chosen (park-scene.ts).
 */
import { emptied } from "@/components/rebuild/gameday/let-go";
import * as THREE from "three";
import type { ArcadeKit, Colors, Keep } from "./kit";
import type { FloorShine } from "./ground";
import type { Hoops } from "./hoop";

/** What the game is up to, as far as a place cares (the arena's own words). */
export interface Mood {
  show: number;
  late: boolean;
  hush: boolean;
  run: boolean;
  /** The ball has to be taken out past the three-point line (Park, off a defensive rebound): the line lights up. */
  clear?: boolean;
}

/** Who a place belongs to: the boss team's colors, name and corner of the city change it. */
export interface PlaceCtx {
  kit: ArcadeKit;
  k: Colors;
  /** The other side (their fans wear it), if there is one. */
  away: Colors | null;
  /** Bright things may be brighter than white: there is a glow pass. */
  bright: boolean;
  /** A weak phone: half-size paint, fewer people, nothing in the air. */
  lite: boolean;
  aniso: number;
  shine: FloorShine;
  keep: Keep;
  scene: THREE.Scene;
  /** ONE ON ONE at the Cage: how many he has won in a row as this game opens (lib/park/court.ts). Left out = none. */
  row?: number;
  /** After dark (a place that has only one hour doesn't look). */
  night?: boolean;
}

export interface Lights {
  /** The one light with a shadow: color, strength, where it stands (in the picture's own directions unless `fixed`). */
  key: { c: string; i: number; at: [number, number, number] };
  /** The sun stays where it is in the world; lamps hold their place in the picture so both baskets are lit alike. */
  fixed: boolean;
  sky: { up: string; down: string; i: number };
  back: { c: string; i: number; at: [number, number, number] }[];
  fog: { c: THREE.Color; near: number; far: number } | null;
  /** The patch under a man's feet. */
  blob: { c: string; a: number };
  /** The bright edge behind the men (athlete/edge.ts): red, green, blue. */
  edge?: [number, number, number];
}

export interface Made {
  spot: Spot;
  hoops: Hoops;
  lights: Lights;
}

export abstract class Spot {
  readonly group = new THREE.Group();
  mood: Mood = { show: 0, late: false, hush: false, run: false };
  protected readonly u = { t: { value: 0 }, loud: { value: 0 }, hush: { value: 0 } };
  /** 0 to 1: a squad is on fire and the place glows with it (park-scene.ts turns the lights on the players too). */
  heat = 0;
  /** How brightly the three-point line is lit (the ground reads it), and the camera's turn (for what must face it). */
  readonly arcU = { value: 0 };
  private arcK = 0;
  turn = 0;
  protected hype = 0;
  protected winning = 0;
  protected end = 0;
  protected ball = new THREE.Vector2(0, 20);
  protected trash: { dispose(): void }[] = [];
  protected keep: Keep = (o) => {
    this.trash.push(o);
    return o;
  };

  /** A call for the place's boards, if it has any. */
  shout(_text: string, _mine = true) {}
  setScore(_home: number, _away: number, _q: number, _time: string) {}
  get noise() {
    return this.u.loud.value;
  }
  cheer(v: number) {
    this.hype = Math.max(this.hype, v);
  }
  win() {
    this.winning = 14;
    this.cheer(1);
  }
  follow(end: number, x: number, z: number) {
    this.end = end;
    this.ball.set(x, z);
  }
  tick(dt: number, clock: number) {
    const u = this.u;
    u.t.value = clock;
    if (this.winning > 0) {
      this.winning -= dt;
      this.hype = Math.max(this.hype, 0.85);
    }
    this.hype = Math.max(0, this.hype - dt * 0.34);
    u.loud.value += (Math.min(1, this.hype * 1.3) - u.loud.value) * Math.min(1, dt * 6);
    u.hush.value += ((this.mood.hush ? 1 : 0) - u.hush.value) * Math.min(1, dt * 2.2);
    // The line to clear: up fast, breathing while it is wanted, gone the moment the ball is past it.
    const lit = this.mood.clear ? 0.78 + 0.22 * Math.sin(clock * 7) : 0;
    this.arcK += (lit - this.arcK) * Math.min(1, dt * 9);
    // (Only the basket being played: above zero is the near one, below zero the far one.)
    this.arcU.value = this.arcK * (this.end ? -1 : 1);
    this.live(dt, clock);
  }
  protected abstract live(dt: number, clock: number): void;

  // For a phone that can't keep up, dearest first.
  noBeams() {}
  plain() {}
  thin(_part: number) {}

  dispose() {
    for (const o of this.trash) (o.dispose(), emptied(o));
  }
}
