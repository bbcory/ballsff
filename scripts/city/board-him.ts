/**
 * City · he himself on the skateboard, on every street: his moves (board-body.ts) and the board (board.ts) put where the riding (board-ride.ts) says.
 * One board for the town; made the first time it is needed, and he is put on it anew when he has changed his clothes.
 */
import type * as THREE from "three";
import type { Athlete } from "@/components/rebuild/athlete/athlete";
import { BoardBody, type Ride } from "./board-body";
import { type Board, makeBoard } from "./board";
import { EDGES, edgesDrawn } from "./board-edges";
import { BoardDust } from "./board-dust";
import type { Shot } from "./board-ride";
import { BoardSound, happens } from "./board-sound";
import { type Drawn, draws } from "./board-street";
import { softly } from "./soft";
import { takesSun } from "./sun";
import { town } from "./town";

let board: Board | null = null, him: BoardBody | null = null, speed = 0;
/** His body as it is now, whichever street draws him. */
const bodyOf = (who: Drawn): Athlete | null => {
  const b = ((who as { body?: () => unknown }).body ?? (town.you?.() as { body?: () => unknown } | undefined)?.body)?.() as Athlete | { ath: Athlete } | undefined;
  return b ? ("ath" in b ? b.ath : b) : null;
};
function on(who: Drawn, scene: THREE.Object3D): BoardBody | null {
  const ath = bodyOf(who);
  if (!ath) return null;
  if (!board) {
    board = makeBoard((o) => o);
    takesSun(board.root);
    softly(board.root);
  }
  if (him?.ath !== ath) him = new BoardBody(ath, board);
  if (board.root.parent !== scene) scene.add(board.root);
  return him;
}
const sound = new BoardSound(), dust = new BoardDust();
let before: Shot | null = null;
/** What flies and what is heard of one picture's riding. */
function stirs(k: Shot, me: { x: number; z: number; heading: number }, y: number, dt: number, scene: THREE.Object3D) {
  sound.step(k);
  const [fx, fz] = [Math.sin(me.heading), Math.cos(me.heading)], v = k.speed, at = (side: number, on: number, n: number, k2: number, big = 1) => dust.puff(me.x + fz * side + fx * on, y, me.z - fx * side + fz * on, n, fx * v * k2, fz * v * k2, big);
  for (const w of happens(before, k)) {
    // (His foot is on his right, beside the board; a landing throws it out from under the wheels.)
    if (w === "foot") at(-0.75, 0.2, 2, 0.1);
    if (w === "lands") at(0, 0, 6, 0.35, 1.15);
    if (w === "pop" && k.state === "hop") at(0, -1.5, 3, 0.25);
  }
  if (k.state === "brake" && v > 5 && k.t > 0.12 && Math.random() < dt * 34) at(0, -1.6, 1, 0.3);
  // (Off the front truck and the back one, as they come.)
  if (k.state === "grind" && Math.random() < dt * 48) {
    const s = Math.random() < 0.7 ? -0.9 : 0.9;
    dust.sparks(me.x + fx * s, y + (k.high ?? 0) + 0.12, me.z + fz * s, 2, fx * v * 0.5, fz * v * 0.5);
  }
  before = { ...k };
  if (dust.mesh.parent !== scene) scene.add(dust.mesh);
  dust.step(dt);
}
const rides = (k: Shot): Ride => ({ state: k.state, t: k.t, speed: k.speed, lean: k.lean, touch: k.touch, foot: k.foot, trick: k.trick, high: k.high, hit: k.hit });
/** The rail and the bench stand on Coral Street as long as he is there. */
let edges: THREE.Group | null = null;
function stands(scene: THREE.Object3D) {
  if (!EDGES.length) return;
  if (town.on && town.at !== "coral") return void edges?.removeFromParent();
  if (!edges) (edges = edgesDrawn()), takesSun(edges.children[0]!), softly(edges.children[0]!);
  if (edges.parent !== scene) scene.add(edges);
}
draws.it = (k, me, y, dt, who, scene, ground) => {
  stands(scene);
  who.put(me.x, y, me.z, me.heading);
  // (Getting on and off the walk goes on under it; on the board it only stands by.)
  who.step(dt, k.state === "on" || k.state === "leave" ? k.speed : 0);
  speed = k.speed;
  on(who, scene)?.step(dt, { ...rides(k), ground });
  stirs(k, me, y, dt, scene);
};
draws.walks = (dt, who, scene) => {
  // (Off it: nothing rolls, and what still flies settles.)
  if (before) (sound.stop(), (before = null));
  dust.step(dt);
  stands(scene);
  if (!who) return void board?.root.removeFromParent();
  on(who, scene)?.step(dt, { state: "off", t: 0, speed, lean: 0, touch: false, foot: 0 });
};
