/**
 * Jump In online — what two phones say to each other during a down.
 *
 * One phone (the host, seat 0) runs the down. It sends the field a dozen
 * times a second (a Snapshot). The other phone holds a mirror of the same
 * down that never steps on its own: it eases toward each snapshot and sends
 * what its player does (a NetInput) back. The host only accepts actions that
 * belong to the other player's side. Phones are not assumed to agree on
 * floating-point math, which is why only one of them runs the down.
 *
 * A snapshot carries only what that side is allowed to see: the open/covered
 * rings go to the offense and never to the defense.
 */
import { applyInput, type Input, type PlayOptions, type PlayResult, type Phase, type Pose, PlaySim } from "./sim";

const POSES: Pose[] = ["set", "run", "block", "rush", "drop", "throw", "catch", "down", "cover"];
const PHASES: Phase[] = ["pre", "motion", "live", "air", "run", "ret", "done"];
const ACTS = ["hit", "shed", "swat"] as const;

export const OFF_ACTIONS = ["snap", "moveQb", "steerRun", "steerDir", "juke", "truck", "dive", "throwAway", "throwTo", "throwAt"] as const;
export const DEF_ACTIONS = ["control", "moveDef", "switchDef", "shed", "lunge", "swat"] as const;
const ALL_ACTIONS = new Set<string>([...OFF_ACTIONS, ...DEF_ACTIONS]);

/** One action from the phone that isn't running the down. */
export type NetInput = [action: string, ...args: (number | string)[]];

export interface Snapshot {
  /** Step count on the host: older snapshots than the last one applied are dropped. */
  k: number;
  ph: number;
  t: number;
  /** Per player, in the down's own order: x×20, y×20, facing×100, pose. */
  e: number[];
  /** Ball: x×20, y×20, height×20, holder's index (−1 = nobody). */
  b: [number, number, number, number];
  /** A throw in flight. */
  a?: [x0: number, y0: number, x1: number, y1: number, t: number, dur: number, peak: number, to: number, kind: string] | undefined;
  /** Things that happened since the last snapshot (sounds, effects). */
  ev: string[];
  /** Controlled defender's index, pressure ×100, quarterback scrambling. */
  u: number;
  pr: number;
  sc: 0 | 1;
  act: number;
  /** Open/covered rings by receiver index (offense only). */
  r?: number[] | undefined;
  res?: PlayResult | undefined;
}

/** Events that have happened but not been sent yet (the host's screen drains sim.events for itself). */
export class EventTap {
  private seen: string[] = [];
  push(events: string[]) {
    this.seen.push(...events);
  }
  take(): string[] {
    return this.seen.splice(0);
  }
}

/** The field right now, for the other phone. `to` is the side that phone is playing. */
export function snapshotOf(sim: PlaySim, to: "o" | "d", events: string[]): Snapshot {
  const idx = (id: string | null | undefined) => (id ? sim.ents.findIndex((x) => x.id === id) : -1);
  const e: number[] = [];
  for (const x of sim.ents) e.push(Math.round(x.x * 20), Math.round(x.y * 20), Math.round(x.dir * 100), POSES.indexOf(x.pose));
  const air = sim.ball.air;
  return {
    k: sim.tick,
    ph: PHASES.indexOf(sim.phase),
    t: Math.round(sim.t * 100) / 100,
    e,
    b: [Math.round(sim.ball.x * 20), Math.round(sim.ball.y * 20), Math.round(sim.ball.z * 20), idx(sim.ball.held)],
    a: air ? [air.x0, air.y0, air.x1, air.y1, air.t, air.dur, air.peak, idx(air.to), air.kind].map((v) => (typeof v === "number" ? Math.round(v * 100) / 100 : v)) as Snapshot["a"] : undefined,
    ev: events,
    u: idx(sim.userDef),
    pr: Math.round(sim.pressure * 100),
    sc: sim.scramble ? 1 : 0,
    act: ACTS.indexOf(sim.defAction),
    r: to === "o" ? sim.targets.map((x) => sim.rings[x.id] ?? 1) : undefined,
    res: sim.result ?? undefined,
  };
}

/** Where the mirror is heading: the last snapshot's positions, eased toward every frame. */
interface Target {
  k: number;
  e: number[];
}
// Kept on the down itself (not in a side table): the mirror is handed around as a proxy, and a proxy is a different key.
const TARGET = {
  get: (sim: PlaySim): Target | undefined => (sim as unknown as { netTarget?: Target }).netTarget,
  set: (sim: PlaySim, t: Target) => void ((sim as unknown as { netTarget?: Target }).netTarget = t),
};

/** Put a snapshot into the mirror. Positions are eased in by `mirrorStep`; everything else is set now. */
export function applySnapshot(sim: PlaySim, s: Snapshot): boolean {
  const prev = TARGET.get(sim);
  if (prev && s.k < prev.k) return false;
  const first = !prev;
  TARGET.set(sim, { k: s.k, e: s.e });
  sim.tick = s.k;
  sim.t = s.t;
  sim.phase = PHASES[s.ph] ?? sim.phase;
  sim.pressure = s.pr / 100;
  sim.scramble = !!s.sc;
  sim.userDef = sim.ents[s.u]?.id ?? null;
  sim.mirrorAct = ACTS[s.act] ?? "hit";
  sim.ents.forEach((x, i) => {
    x.pose = POSES[s.e[i * 4 + 3] as number] ?? x.pose;
    if (first) {
      x.x = (s.e[i * 4] as number) / 20;
      x.y = (s.e[i * 4 + 1] as number) / 20;
      x.dir = (s.e[i * 4 + 2] as number) / 100;
    }
  });
  sim.ball.held = sim.ents[s.b[3]]?.id ?? null;
  sim.ball.z = s.b[2] / 20;
  if (s.a) {
    const [x0, y0, x1, y1, t, dur, peak, to, kind] = s.a;
    sim.ball.air = { x0, y0, x1, y1, t, dur, peak, to: sim.ents[to]?.id ?? "", kind: kind as NonNullable<PlaySim["ball"]["air"]>["kind"] };
    sim.ball.x = s.b[0] / 20;
    sim.ball.y = s.b[1] / 20;
  } else {
    sim.ball.air = null;
    if (!sim.ball.held) [sim.ball.x, sim.ball.y] = [s.b[0] / 20, s.b[1] / 20];
  }
  if (s.r) sim.targets.forEach((x, i) => (sim.rings[x.id] = (s.r?.[i] ?? 1) as (typeof sim.rings)[string]));
  sim.events.push(...s.ev);
  if (s.res && !sim.result) sim.result = s.res;
  return true;
}

/** One frame on the mirror: every player eases toward where the host last said he was. */
export function mirrorStep(sim: PlaySim, dt: number) {
  const tg = TARGET.get(sim);
  if (!tg) return;
  const k = Math.min(1, dt * 16);
  sim.ents.forEach((x, i) => {
    const tx = (tg.e[i * 4] as number) / 20;
    const ty = (tg.e[i * 4 + 1] as number) / 20;
    const nx = x.x + (tx - x.x) * k;
    const ny = x.y + (ty - x.y) * k;
    // Speed is only for the running animation.
    x.vx = (nx - x.x) / Math.max(dt, 1e-3);
    x.vy = (ny - x.y) / Math.max(dt, 1e-3);
    x.x = nx;
    x.y = ny;
    let dd = (tg.e[i * 4 + 2] as number) / 100 - x.dir;
    while (dd > Math.PI) dd -= Math.PI * 2;
    while (dd < -Math.PI) dd += Math.PI * 2;
    x.dir += dd * k;
    if (sim.ball.held === x.id && !sim.ball.air) [sim.ball.x, sim.ball.y] = [x.x, x.y];
  });
  // A ball in flight keeps flying between snapshots.
  const air = sim.ball.air;
  if (air && air.t < air.dur) {
    air.t = Math.min(air.dur, air.t + dt);
    const u = air.t / air.dur;
    sim.ball.x = air.x0 + (air.x1 - air.x0) * u;
    sim.ball.y = air.y0 + (air.y1 - air.y0) * u;
    sim.ball.z = air.peak * 4 * u * (1 - u);
  }
}

/**
 * The down as the watching phone holds it: it draws like any other down, but
 * stepping it only eases toward the last snapshot, and anything its player
 * does is sent to the host and not applied here.
 */
export function makeMirror(o: PlayOptions, send: (i: NetInput) => void): PlaySim {
  const real = new PlaySim(o);
  return new Proxy(real, {
    get(target, prop) {
      if (prop === "step") return (dt = 1 / 60) => mirrorStep(target, dt);
      if (typeof prop === "string" && ALL_ACTIONS.has(prop)) {
        return (...args: (number | string | number[] | undefined)[]) => {
          const flat: (number | string)[] = [];
          for (const a of args) {
            if (Array.isArray(a)) flat.push(...a.map((n) => Math.round(n * 100) / 100));
            else if (a !== undefined) flat.push(typeof a === "number" ? Math.round(a * 100) / 100 : a);
          }
          send([prop, ...flat]);
          return true;
        };
      }
      const v = Reflect.get(target, prop, target) as unknown;
      return typeof v === "function" ? (v as (...a: unknown[]) => unknown).bind(target) : v;
    },
    set(target, prop, value) {
      return Reflect.set(target, prop, value, target);
    },
  });
}

/** The host takes an action from the other phone, if it's one that side may make. */
export function acceptInput(sim: PlaySim, from: "o" | "d", i: NetInput): boolean {
  const [action, ...args] = i;
  if (!(from === "o" ? (OFF_ACTIONS as readonly string[]) : (DEF_ACTIONS as readonly string[])).includes(action)) return false;
  if (args.length > 6 || args.some((a) => (typeof a === "number" ? !Number.isFinite(a) : typeof a !== "string" || a.length > 40))) return false;
  applyInput(sim, [sim.tick, from, action, ...args] as unknown as Input);
  return true;
}
