/**
 * City · something to do with a basketball on Hoops Street: it lies by the arch. A tap takes it, he dribbles as he walks (the
 * game's own dribble), holds and lets go to shoot at the rim in the arch, somebody calls it and a kid brings it back. Walk off
 * with it and it goes back where it lay. No menu, nothing loaded, and while nobody plays it is one ball and one standing kid.
 */
import * as THREE from "three";
import type { PeopleLight } from "@/components/park/courts/people";
import type { Keep } from "@/components/park/courts/kit";
import type { Athlete } from "@/components/rebuild/athlete/athlete";
import { beat } from "./best";
import { CityFigures, strideOf } from "./figures";
import { FIGURES } from "./people";
import { aim, airTime, BALL, flight, goesIn, gold, meter, RACK, REACH, RIMS, type V } from "./street-ball";

export interface Me {
  x: number;
  z: number;
  heading: number;
}
export interface Ballplay {
  group: THREE.Group;
  /** What the button says now, or null when there is none. */
  offers(me: Me): "Take ball" | "Shoot" | null;
  /** The button went down, and came up again. */
  down(me: Me, t: number): void;
  up(me: Me, t: number): void;
  /** On to the moment `t`, after his body has moved; what to say over the street, or null. */
  tick(me: Me, t: number, dt: number, ath: Athlete): string | null;
  /** The ball is in his hands: his body dribbles. */
  holding(): boolean;
  /** He stands where he is (the shot). */
  still(): boolean;
  /** The bar while the button is held: how far up, and where the gold is. */
  bar(t: number): { at: number; gold: [number, number] } | null;
  /** The rim of the shot that is on its way, from the button going down until just after it lands: the picture turns to it. */
  aimed(t: number): V | null;
  /** Where the kid is, for walking round them. */
  kid(): [number, number];
  /** He has left the street: the ball lies where it lay. */
  reset(): void;
}

/** Where the kid waits. */
const HOME: [number, number] = [-7, -20];
/** How far he may carry the ball from the arch before it goes back. */
const AWAY = 55;
/** The game's jumper: up to the set of the ball, and how long after the release of the button it leaves his hand. */
const SET = 20 / 43, GONE = 0.37, RISE = 0.45;
const RUN = 14;
type State =
  | { is: "lies" }
  | { is: "held" }
  | { is: "charge"; from: number; rim: V }
  | { is: "rise"; at: number; rim: V; bar: number; from: V | null }
  | { is: "loose"; v: V; from: number; kid: boolean }
  | { is: "brought" }
  | { is: "toss"; from: number; start: V };

export function streetBall(o: { light: PeopleLight; keep: Keep; night: boolean }): Ballplay {
  const { keep } = o;
  const found = FIGURES.find((f) => f.id === "twin-a")!;
  const look = { ...found, size: found.size * 1.1, shirt: "#5fb3a1", night: { shirt: "#5fb3a1" } };
  const group = new THREE.Group();
  const figs = new CityFigures([{ look, x: HOME[0], y: 0, z: HOME[1], turn: 0, pose: "walk" }], o.light, keep, o.night, true);
  const ball = new THREE.Mesh(keep(new THREE.SphereGeometry(BALL, 20, 14)), keep(new THREE.MeshBasicMaterial({ color: o.night ? "#9a4a22" : "#c8622b" })));
  const seam = keep(new THREE.TorusGeometry(BALL, 0.014, 5, 28)), ink = keep(new THREE.MeshBasicMaterial({ color: "#2a1a14" }));
  for (const [x, y] of [[0, 0], [Math.PI / 2, 0], [0, Math.PI / 2]] as const) {
    const s = new THREE.Mesh(seam, ink);
    s.rotation.set(x, y, 0);
    ball.add(s);
  }
  const under = new THREE.Mesh(keep(new THREE.CircleGeometry(0.66, 18).rotateX(-Math.PI / 2)), keep(new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false })));
  // (A make shakes the net: a second one, over the hung one, stretches down and swings back.)
  const net = new THREE.Mesh(
    keep(new THREE.CylinderGeometry(0.86, 0.55, 1.6, 12, 4, true).translate(0, -0.8, 0)),
    keep(new THREE.MeshBasicMaterial({ color: o.night ? "#c9d2df" : "#ffffff", wireframe: true })),
  );
  net.visible = false;
  let swished = -10, landed = -10, last: V | null = null;
  group.add(figs.group, ball, under, net);
  const stride = strideOf(look);
  let state: State = { is: "lies" };
  let kid: [number, number] = [...HOME];
  let held: Athlete | null = null;
  let said: string | null = null, until = 0;
  /** Made in a row. */
  let run = 0;
  const say = (words: string, t: number) => ((said = words), (until = t + 1.6));
  const stand = (x: number, z: number, turn: number, gone: number | null) => {
    kid = [x, z];
    figs.walker(0, x, z, turn, gone === null ? -1 : gone / stride, gone === null ? 0 : 1);
  };
  let ran = 0;
  /** The kid a step toward a place; true once there. */
  const goes = (to: [number, number], dt: number, near: number): boolean => {
    const dx = to[0] - kid[0], dz = to[1] - kid[1], far = Math.hypot(dx, dz);
    const step = Math.min(RUN * dt, Math.max(0, far - near));
    const turn = Math.atan2(dx, dz);
    if (step < 0.01) return (stand(kid[0], kid[1], turn, null), true);
    ran += step;
    stand(kid[0] + (dx / far) * step, kid[1] + (dz / far) * step, turn, ran);
    return false;
  };
  const lay = () => (ball.position.set(...RACK), ball.rotation.set(0, 0, 0), under.position.set(RACK[0], 0.05, RACK[2]), (net.visible = false));
  /** Between his two hands, a little out toward what he faces. */
  const inHands = (ath: Athlete, heading: number, out: THREE.Vector3) => {
    const a = ath.palm(0, new THREE.Vector3()), b = ath.palm(1, new THREE.Vector3());
    return out.addVectors(a, b).multiplyScalar(0.5).add(new THREE.Vector3(Math.sin(heading) * 0.15, 0.05, Math.cos(heading) * 0.15));
  };
  const reset = () => {
    if (held?.playing === "j_pure") held.stop();
    held = null;
    state = { is: "lies" };
    stand(HOME[0], HOME[1], 0, null);
    lay();
    said = null;
    last = null;
    run = 0;
  };
  reset();
  // (The rim in front of him; with none there, the nearest, and he turns to it.)
  const rimFor = (me: Me) => aim(me.x, me.z, me.heading) ?? [...RIMS].sort((a, b) => Math.hypot(a[0] - me.x, a[2] - me.z) - Math.hypot(b[0] - me.x, b[2] - me.z)).map((r) => aim(me.x, me.z, Math.atan2(r[0] - me.x, r[2] - me.z), [r]))[0] ?? null;
  const far = (me: Me) => Math.min(...[RACK, ...RIMS].map((r) => Math.hypot(me.x - r[0], me.z - r[2])));
  return {
    group,
    kid: () => kid,
    aimed: (t) => (state.is === "charge" || state.is === "rise" ? state.rim : t - landed < 0.7 ? last : null),
    holding: () => state.is === "held",
    still: () => state.is === "charge" || state.is === "rise",
    bar: (t) => (state.is === "charge" ? { at: meter(t - state.from), gold: gold(Math.hypot(state.rim[0] - ball.position.x, state.rim[2] - ball.position.z)) } : null),
    offers: (me) => {
      if (state.is === "lies") return Math.hypot(me.x - RACK[0], me.z - RACK[2]) < REACH ? "Take ball" : null;
      return state.is === "charge" || (state.is === "held" && rimFor(me)) ? "Shoot" : null;
    },
    down(me, t) {
      if (state.is === "lies" && Math.hypot(me.x - RACK[0], me.z - RACK[2]) < REACH) return void (state = { is: "held" });
      const rim = state.is === "held" ? rimFor(me) : null;
      if (!rim) return;
      me.heading = Math.atan2(rim[0] - me.x, rim[2] - me.z);
      state = { is: "charge", from: t, rim };
    },
    up(me, t) {
      if (state.is !== "charge") return;
      state = { is: "rise", at: t, rim: state.rim, bar: meter(t - state.from), from: null };
      held?.play("j_pure", 0.75, { from: SET, to: 1, in: 0.02, out: 0.25 });
    },
    reset,
    tick(me, t, dt, ath) {
      if (said && t > until) said = null;
      if (state.is === "lies") return said;
      under.visible = true;
      if (state.is === "held") {
        if (held !== ath) ((held = ath), ath.takeBall(1));
        const at = new THREE.Vector3();
        ath.dribble(dt, BALL, at);
        ball.position.copy(at);
        if (far(me) > AWAY) reset();
      } else if (state.is === "charge") {
        me.heading = Math.atan2(state.rim[0] - me.x, state.rim[2] - me.z);
        if (ath.playing !== "j_pure") ath.play("j_pure", RISE, { from: 0, to: SET, in: 0.12, hold: true });
        inHands(ath, me.heading, ball.position);
      } else if (state.is === "rise") {
        const u = t - state.at - GONE;
        if (u < 0) return (inHands(ath, me.heading, ball.position), said);
        if (!state.from) {
          inHands(ath, me.heading, ball.position);
          state.from = [ball.position.x, ball.position.y, ball.position.z];
        }
        const k = u / airTime(state.from, state.rim);
        if (k < 1) {
          ball.position.set(...flight(state.from, state.rim, state.bar, k));
          ball.rotation.x -= dt * 9;
        } else {
          const d = Math.hypot(state.rim[0] - state.from[0], state.rim[2] - state.from[2]) || 1;
          const made = goesIn(state.bar, d), [ax, az] = [(state.rim[0] - state.from[0]) / d, (state.rim[2] - state.from[2]) / d];
          const short = state.bar < gold(d)[0];
          run = made ? run + 1 : 0;
          say(made ? (beat("basket", run) && run > 1 ? `Bucket! Your best: ${run} in a row` : "Bucket!") : short ? "Short!" : "Too long!", t);
          [landed, last] = [t, state.rim];
          if (made) ((swished = t), net.position.set(...state.rim));
          // Through the net it drops; off the iron it comes back, or carries over.
          const v: V = made ? [0, -7, 0] : short ? [-ax * 6, 5, -az * 6] : [ax * 7, 7, az * 7];
          state = { is: "loose", v, from: t, kid: false };
        }
      } else if (state.is === "loose") {
        const v = state.v;
        v[1] -= 32 * dt;
        ball.position.x = Math.min(20, Math.max(-20, ball.position.x + v[0] * dt));
        ball.position.y += v[1] * dt;
        ball.position.z += v[2] * dt;
        if (ball.position.y < BALL) {
          ball.position.y = BALL;
          v[1] = v[1] < -4 ? -v[1] * 0.62 : 0;
          v[0] *= 0.8;
          v[2] *= 0.8;
        }
        ball.rotation.x += v[2] * dt * 2;
        if (t - state.from > 0.6 && goes([ball.position.x, ball.position.z], dt, 0.8)) state = { is: "brought" };
      } else if (state.is === "brought") {
        const turn = Math.atan2(me.x - kid[0], me.z - kid[1]);
        ball.position.set(kid[0] + Math.sin(turn) * 0.7, 2.6, kid[1] + Math.cos(turn) * 0.7);
        if (far(me) > AWAY) reset();
        else if (goes([me.x, me.z], dt, 7)) state = { is: "toss", from: t, start: [ball.position.x, ball.position.y, ball.position.z] };
      } else {
        const k = Math.min(1, (t - state.from) / 0.5);
        const [sx, sy, sz] = state.start;
        ball.position.set(sx + (me.x - sx) * k, sy + (3.6 - sy) * k + 8 * k * (1 - k), sz + (me.z - sz) * k);
        if (k >= 1) ((state = { is: "held" }), (held = null));
      }
      // The kid goes home when there is nothing to fetch.
      if ((state.is === "held" || state.is === "charge" || state.is === "rise") && Math.hypot(HOME[0] - kid[0], HOME[1] - kid[1]) > 0.3 && goes(HOME, dt, 0.2)) stand(kid[0], kid[1], Math.atan2(me.x - kid[0], me.z - kid[1]), null);
      under.position.set(ball.position.x, 0.05, ball.position.z);
      const swing = t - swished;
      net.visible = swing >= 0 && swing < 0.8;
      if (net.visible) {
        const shake = Math.sin(swing * 22) * (1 - swing / 0.8);
        net.scale.set(1 - 0.18 * shake, 1 + 0.4 * Math.abs(shake), 1 - 0.18 * shake);
      }
      return said;
    },
  };
}
