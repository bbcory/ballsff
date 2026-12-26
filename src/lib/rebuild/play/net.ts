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
import { makeRng } from "../../games/rng";
import type { How } from "./arcade";
import { callCode, readCall, type DefLook, type Slot } from "./design";
import { applyInput, type Input, type PlayOptions, type PlayResult, type Phase, type Pose, PlaySim } from "./sim";

const POSES: Pose[] = ["set", "run", "block", "rush", "drop", "throw", "catch", "down", "cover"];
const PHASES: Phase[] = ["pre", "motion", "live", "air", "run", "ret", "done"];
const ACTS = ["hit", "shed", "swat"] as const;

export const OFF_ACTIONS = ["snap", "audible", "sendMotion", "moveQb", "steerRun", "steerDir", "juke", "truck", "spin", "grab", "dive", "throwAway", "throwTo", "throwAt", "hurdle", "dodge", "igniteO", "look", "plunge"] as const;
export const DEF_ACTIONS = ["control", "coverage", "moveDef", "switchDef", "shed", "lunge", "strip", "swat", "playBall", "wrap", "igniteD", "rushMove", "jump", "jumpRoute"] as const;
/** Presses that only mean something in the arcade game: refused in any other. */
const ARC_ACTIONS = new Set<string>(["hurdle", "dodge", "igniteO", "look", "wrap", "igniteD", "rushMove", "jump", "jumpRoute"]);
/**
 * Two presses got names of their own on Dec 26, 2026 (the carrier's "dive" is "plunge", the corner's "jump" is "jumpRoute").
 * A phone that has not loaded the new game yet only knows the old words, so they are still what goes over the line; both are
 * taken when they come in. (Send the new words once no old phone can be on the other end.)
 * Until then "jump" and "dive" are still taken on this line: when the jump and the dive of the ball in the air ever go over
 * it, they need words of their own here (not "jump" and "dive"), or an old phone reads them as these two presses.
 */
const OLD_WORD: Record<string, string> = { plunge: "dive", jumpRoute: "jump" };
const HOWS: How[] = ["low", "square", "side", "wrap"];
const CUES = ["cut", "power"] as const;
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
  a?: [x0: number, y0: number, x1: number, y1: number, t: number, dur: number, peak: number, to: number, kind: string, promise?: number, place?: number] | undefined;
  /** Things that happened since the last snapshot (sounds, effects). */
  ev: string[];
  /** Controlled defender's index, pressure ×100, quarterback scrambling. */
  u: number;
  pr: number;
  sc: 0 | 1;
  act: number;
  /** Open/covered rings by receiver index (offense only). */
  r?: number[] | undefined;
  /** The offense's call as the host has it, and how many times it has changed (offense only: the defense never gets the play). */
  c?: [n: number, code: string] | undefined;
  /** What the man sent in motion showed: his slot, and who went with him (offense only). */
  tl?: [slot: string, who: number] | undefined;
  /** The defense's coverage and how many times it has changed (defense only). */
  lk?: [n: number, look: string] | undefined;
  /** The formation is turned around (both sides can see that much). */
  fl?: 1 | undefined;
  res?: PlayResult | undefined;
  /** Arcade only: both meters ×100, who is on fire (1 offense, 2 defense); then for the offense the tackler and the rusher, for the defense the runner's cue, the blocker who has him, how he is set, whether there is a route to jump, the passer's eyes, and how soon his own man meets the runner (−1: he isn't next). */
  ar?: [o: number, d: number, lit: number, ...more: number[]] | undefined;
}
function arcOf(sim: PlaySim, to: "o" | "d", idx: (id: string | null | undefined) => number): Snapshot["ar"] {
  const head = [Math.round(sim.heat.o * 100), Math.round(sim.heat.d * 100), (sim.lit.o ? 1 : 0) + (sim.lit.d ? 2 : 0)] as const;
  if (to === "o") {
    const r = sim.rusher;
    return [...head, idx(sim.duel?.id), sim.duel ? HOWS.indexOf(sim.duel.how) : 0, Math.round((sim.duel?.eta ?? 0) * 100), idx(r?.id), Math.round((r?.eta ?? 0) * 100)];
  }
  return [...head, sim.cue ? CUES.indexOf(sim.cue) : -1, idx(sim.lockedBy?.id), sim.tellNow, sim.canJump ? 1 : 0, idx(sim.eyes), sim.duel && sim.duel.id === sim.userDef ? Math.round(sim.duel.eta * 100) : -1];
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
    a: air ? [air.x0, air.y0, air.x1, air.y1, air.t, air.dur, air.peak, idx(air.to), air.kind, air.promise ?? 0, air.place ?? 0].map((v) => (typeof v === "number" ? Math.round(v * 100) / 100 : v)) as Snapshot["a"] : undefined,
    ev: events,
    u: idx(sim.userDef),
    pr: Math.round(sim.pressure * 100),
    sc: sim.scramble ? 1 : 0,
    act: ACTS.indexOf(sim.defAction),
    r: to === "o" ? sim.targets.map((x) => sim.rings[x.id] ?? 1) : undefined,
    c: to === "o" ? [sim.callN, callCode(sim.call)] : undefined,
    tl: to === "o" && sim.tell ? [sim.tell.slot, idx(sim.tell.who)] : undefined,
    lk: to === "d" ? [sim.lookN, sim.o.look] : undefined,
    fl: sim.o.play.flip ? 1 : undefined,
    res: sim.result ?? undefined,
    ...(sim.arc ? { ar: arcOf(sim, to, idx) } : {}),
  };
}

/** Where the mirror is heading: the last two snapshots (for each player's speed) and when the last one landed. */
interface Target {
  k: number;
  e: number[];
  /** Yards a second per player (x, y), from the last two snapshots. */
  v: number[];
  /** Host clock of the last snapshot, and seconds of local time since it arrived. */
  t: number;
  age: number;
  /** How long a ball in the air had been flying in that picture. */
  air?: number | undefined;
}
/** What this phone's own player is doing right now: drawn at once, before the host has heard about it. */
interface Local {
  kind: "qb" | "car" | "def";
  dx: number;
  dy: number;
}
interface NetState {
  netTarget?: Target;
  netLocal?: Local;
  /** Men this phone was drawing for itself, on their way back to the exact picture (hostView): how far off they still are. */
  netOff?: Map<string, [x: number, y: number] | null>;
}
// Kept on the down itself (not in a side table): the mirror is handed around as a proxy, and a proxy is a different key.
const net = (sim: PlaySim) => sim as unknown as NetState;
const TARGET = {
  get: (sim: PlaySim): Target | undefined => net(sim).netTarget,
  set: (sim: PlaySim, t: Target) => void (net(sim).netTarget = t),
};

/** Put a snapshot into the mirror. Positions are eased in by `mirrorStep`; everything else is set now. */
export function applySnapshot(sim: PlaySim, s: Snapshot): boolean {
  const prev = TARGET.get(sim);
  if (prev && s.k < prev.k) return false;
  const first = !prev;
  const gap = prev ? s.t - prev.t : 0;
  const v = s.e.map(() => 0);
  if (prev && gap > 0.02 && gap < 0.6) for (let i = 0; i < s.e.length; i += 4) {
    v[i] = ((s.e[i] as number) - (prev.e[i] as number)) / 20 / gap;
    v[i + 1] = ((s.e[i + 1] as number) - (prev.e[i + 1] as number)) / 20 / gap;
  }
  TARGET.set(sim, { k: s.k, e: s.e, v, t: s.t, age: 0, ...(s.a ? { air: s.a[4] } : {}) });
  // The call first (routes and rings hang off it). At the line this phone may be a tap ahead of the host, so an
  // older call is ignored; once the ball is snapped the host's is the one being played.
  const live = PHASES[s.ph] !== "pre";
  if (s.c && (s.c[0] > sim.callN || (live && s.c[1] !== callCode(sim.call)))) {
    const c = readCall(s.c[1]);
    if (c) {
      sim.setCall(c);
      sim.callN = s.c[0];
    }
  }
  if (s.c) sim.tell = s.tl ? { slot: s.tl[0] as Slot, man: s.tl[1] >= 0, who: sim.ents[s.tl[1]]?.id } : null;
  if (s.lk && (s.lk[0] > sim.lookN || (live && s.lk[1] !== sim.o.look))) {
    sim.o = { ...sim.o, look: s.lk[1] as DefLook };
    sim.lookN = s.lk[0];
    sim.reassign();
  }
  // (The defense's phone holds a stand-in play; it only needs to know which way the formation is turned.)
  if (s.lk && !!s.fl !== !!sim.o.play.flip) sim.o = { ...sim.o, play: { ...sim.o.play, flip: !!s.fl } };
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
    const [x0, y0, x1, y1, t, dur, peak, to, kind, promise, place] = s.a;
    // A throw already in flight on this phone keeps its own clock unless it has drifted: no stutter in the air.
    const cur = sim.ball.air;
    const keep = cur && cur.x1 === x1 && cur.y1 === y1 && Math.abs(cur.t - t) < 0.25 ? cur.t : t;
    sim.ball.air = { x0, y0, x1, y1, t: keep, dur, peak, to: sim.ents[to]?.id ?? "", kind: kind as NonNullable<PlaySim["ball"]["air"]>["kind"], promise: promise ?? 0, place: place ?? 0 };
    if (!cur) [sim.ball.x, sim.ball.y] = [s.b[0] / 20, s.b[1] / 20];
  } else {
    sim.ball.air = null;
    if (!sim.ball.held) [sim.ball.x, sim.ball.y] = [s.b[0] / 20, s.b[1] / 20];
  }
  if (s.ar && sim.arc) {
    const [o, d, lit, a = -1, b = -1, c = 0, e = -1, f = -1, g = -1] = s.ar;
    sim.heat = { o: o / 100, d: d / 100 };
    sim.lit = { o: !!(lit & 1), d: !!(lit & 2) };
    const id = (i: number) => sim.ents[i]?.id ?? null;
    if (s.r) {
      sim.duel = id(a) ? { id: id(a) as string, how: HOWS[b] ?? "square", eta: c / 100 } : null;
      sim.mirrorArc = { tell: 0, locked: null, jump: false, rusher: id(e) ? { id: id(e) as string, eta: f / 100 } : null };
    } else {
      sim.cue = CUES[a] ?? null;
      sim.eyes = id(f);
      // His own man is about to meet the runner: that is when the runner's cue shows.
      sim.duel = g >= 0 && sim.userDef ? { id: sim.userDef, how: "square", eta: g / 100 } : null;
      sim.mirrorArc = { tell: (c === 1 || c === 2 ? c : 0) as 0 | 1 | 2, locked: id(b), jump: e === 1, rusher: null };
    }
  }
  if (s.r) sim.targets.forEach((x, i) => (sim.rings[x.id] = (s.r?.[i] ?? 1) as (typeof sim.rings)[string]));
  sim.events.push(...s.ev);
  if (s.res && !sim.result) sim.result = s.res;
  return true;
}

/**
 * One frame on the mirror.
 *
 * Everyone keeps moving at the speed the host last showed (so nine pictures a
 * second look like sixty), eased onto where that says they should be. The one
 * player this phone controls is different: he moves the instant the stick
 * does, at his own speed, and is only pulled gently toward the host's
 * version, which is hearing about the same stick a moment later. If the two
 * disagree by a lot (he got blocked, or tackled) the host wins quickly.
 */
export function mirrorStep(sim: PlaySim, dt: number, exact?: Float64Array) {
  const tg = TARGET.get(sim);
  if (!tg) return;
  // Once the play is over nobody is running anywhere: stop guessing ahead.
  // (A picture that is exact is not guessed ahead of: it is as old as it says.)
  tg.age = sim.result || exact ? 0 : Math.min(0.25, tg.age + dt);
  // Arcade: what is coming keeps coming between pictures.
  if (sim.arc && !sim.result) {
    if (sim.duel) sim.duel = { ...sim.duel, eta: Math.max(0, sim.duel.eta - dt) };
    const r = sim.mirrorArc?.rusher;
    if (sim.mirrorArc && r) sim.mirrorArc = { ...sim.mirrorArc, rusher: { ...r, eta: Math.max(0, r.eta - dt) } };
  }
  const loc = net(sim).netLocal;
  const moving = !!loc && Math.hypot(loc.dx, loc.dy) >= 0.1 && !sim.result;
  const mine = !moving || !loc ? undefined : loc.kind === "def" ? (sim.userDef ? sim.byId.get(sim.userDef) : undefined) : loc.kind === "qb" ? (sim.phase === "live" ? sim.qb : undefined) : sim.phase === "run" ? sim.carrier() : undefined;
  const k = Math.min(1, dt * 18);
  sim.ents.forEach((x, i) => {
    const tx = (tg.e[i * 4] as number) / 20 + (tg.v[i * 4] as number) * tg.age;
    const ty = (tg.e[i * 4 + 1] as number) / 20 + (tg.v[i * 4 + 1] as number) * tg.age;
    let nx: number;
    let ny: number;
    if (x === mine && loc && x.pose !== "down" && !(loc.kind === "def" && sim.mirrorAct === "shed")) {
      const len = Math.hypot(loc.dx, loc.dy);
      const sp = x.top * (loc.kind === "qb" ? 0.9 : loc.kind === "def" ? 1.03 : 0.97) * Math.min(1, len * 1.25);
      const a = Math.min(1, dt * 9);
      x.vx += ((loc.dx / len) * sp - x.vx) * a;
      x.vy += ((loc.dy / len) * sp - x.vy) * a;
      nx = x.x + x.vx * dt;
      ny = x.y + x.vy * dt;
      const err = Math.hypot(tx - nx, ty - ny);
      const pull = Math.min(1, dt * (err > 2.5 ? 12 : 2.2));
      nx += (tx - nx) * pull;
      ny += (ty - ny) * pull;
      if (loc.kind !== "qb") x.dir = Math.atan2(x.vx, x.vy);
      if (exact) (net(sim).netOff ??= new Map()).set(x.id, null);
    } else if (exact) {
      // The host's own late picture (hostView): every man exactly where he was.
      [nx, ny, x.vx, x.vy, x.dir] = [exact[i * 5]!, exact[i * 5 + 1]!, exact[i * 5 + 2]!, exact[i * 5 + 3]!, exact[i * 5 + 4]!];
      // His own man, no longer steered (a whistle, a let-go stick): from where he was drawn, not in one jump.
      const offs = net(sim).netOff;
      const was = offs?.get(x.id);
      if (offs && was !== undefined) {
        const keep = Math.exp(-dt * 9);
        const o: [number, number] = [(was ? was[0] : x.x - nx) * keep, (was ? was[1] : x.y - ny) * keep];
        if (Math.hypot(o[0], o[1]) < 0.03) offs.delete(x.id);
        else (offs.set(x.id, o), (nx += o[0]), (ny += o[1]));
      }
    } else {
      // Arcade: on with him at the speed he is going, and then ease out only what is left. (Easing alone always drew a running man where
      // he was a fortieth of a second ago, on the far phone and no other.)
      const on = sim.arc && !sim.result && tg.age < 0.25 ? dt : 0;
      const [ax, ay] = [x.x + (tg.v[i * 4] as number) * on, x.y + (tg.v[i * 4 + 1] as number) * on];
      nx = ax + (tx - ax) * k;
      ny = ay + (ty - ay) * k;
      // Speed is only for the running animation.
      x.vx = (nx - x.x) / Math.max(dt, 1e-3);
      x.vy = (ny - x.y) / Math.max(dt, 1e-3);
      let dd = (tg.e[i * 4 + 2] as number) / 100 - x.dir;
      while (dd > Math.PI) dd -= Math.PI * 2;
      while (dd < -Math.PI) dd += Math.PI * 2;
      x.dir += dd * k;
    }
    x.x = nx;
    x.y = ny;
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

/** What a ping says: how many downs that phone has seen finished, plus one. (Phones from before Dec 25, 2026 send a bare 0.) */
export const pingFor = (snap: number) => snap + 1;
/** The down the other phone is on, or null when its ping doesn't say: an older version, which must not be sent anything twice. */
export const pingSnap = (payload: unknown): number | null => (typeof payload === "number" && Number.isInteger(payload) && payload > 0 ? payload - 1 : null);

/** How often a stick that is held the same way is sent (ms), and how soon after the last one a new direction may go (arcade). */
export const STICK_EVERY = 140;
export const STICK_TURN = 60;
const STICKS = new Set(["moveQb", "steerDir", "steerRun", "moveDef"]);
/**
 * What the far phone sends. Buttons and a let-go stick go at once. A stick goes a few times a second, the newest wins; in the
 * arcade game (`quick`) a real change of direction doesn't wait for its turn. Call `tick` often, with the same clock (ms).
 */
export function stickOut(send: (i: NetInput) => void) {
  const wait: Record<string, NetInput> = {};
  const sent: Record<string, { at: number; i: NetInput }> = {};
  const flush = (now: number, quick: boolean) => {
    for (const [k, i] of Object.entries(wait)) {
      const was = sent[k];
      const turned = quick && (!was || Math.hypot(...[1, 2].map((n) => Number(i[n] ?? 0) - Number(was.i[n] ?? 0))) > 0.12);
      if (quick && was && now - was.at < (turned ? STICK_TURN : STICK_EVERY)) continue;
      delete wait[k];
      sent[k] = { at: now, i };
      send(i);
    }
  };
  return {
    push(i: NetInput, now: number, quick: boolean) {
      if (STICKS.has(i[0]) && i.slice(1).some((v) => v !== 0)) {
        wait[i[0]] = i;
        if (quick) flush(now, true);
        return;
      }
      delete wait[i[0]];
      if (STICKS.has(i[0])) sent[i[0]] = { at: now, i };
      send(i);
    },
    tick: flush,
  };
}

const STICK_KIND: Record<string, Local["kind"]> = { moveQb: "qb", steerDir: "car", moveDef: "def" };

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
          // His own stick moves his own player here and now (see mirrorStep).
          const kind = STICK_KIND[prop];
          if (kind) net(target).netLocal = { kind, dx: Number(args[0]) || 0, dy: Number(args[1]) || 0 };
          const flat: (number | string)[] = [];
          for (const a of args) {
            if (Array.isArray(a)) flat.push(...a.map((n) => Math.round(n * 100) / 100));
            else if (a !== undefined) flat.push(typeof a === "number" ? Math.round(a * 100) / 100 : a);
          }
          // A change at the line shows here at once; the host makes the same change when it hears.
          if (prop === "audible") target.audible(String(args[0]));
          if (prop === "coverage") target.coverage(String(args[0]));
          // Arcade: the moment he was looking at goes with it (see PlaySim.seen).
          // For a ball in the air that is how far along the ball was on this screen, which keeps its own clock.
          const seen = TARGET.get(target);
          const ball = target.ball.air && seen?.air !== undefined && (prop === "grab" || prop === "playBall") ? target.ball.air.t - seen.air : null;
          const word = OLD_WORD[prop] ?? prop;
          send(target.arc && seen && !STICK_KIND[prop] ? [word, ...flat, `@${Math.max(0, seen.k + Math.round((ball ?? seen.age) * 60))}`] : [word, ...flat]);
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

/**
 * Arcade online: the down as the host's own phone shows it, `late` steps behind the one it is running (arcade.ts SHARE). It is
 * the far phone's mirror fed from right here: his own man moves the moment he steers, his presses go in at once and are judged
 * at the moment he was looking at. `late` is fixed for the whole down.
 */
export function hostView(real: PlaySim, side: "o" | "d", late: number, onStep: (events: string[]) => void): PlaySim {
  const film: { s: Snapshot; at: Float64Array }[] = [];
  const shoot = (events: string[]) => {
    const at = new Float64Array(real.ents.length * 5);
    real.ents.forEach((e, i) => at.set([e.x, e.y, e.vx, e.vy, e.dir], i * 5));
    film.push({ s: snapshotOf(real, side, events), at });
  };
  // (Dice of its own: setting the picture up rolls some, and the real down must never notice it is being watched.)
  const view = makeMirror({ ...real.o, rng: makeRng(1) }, (i) => {
    acceptInput(real, side, i);
    // (What the far phone's delay is measured from is the far phone's presses, not these.)
    real.farLag = null;
  });
  shoot([]);
  applySnapshot(view, film[0]!.s);
  let own: PlaySim | null = null;
  const step = (dt = 1 / 60) => {
    if (!real.result) real.step();
    const events = real.events.splice(0);
    onStep(events);
    shoot([...events]);
    // Before the snap there is nothing to be late for, and a change at the line shows at once.
    const behind = real.phase === "pre" && film.length <= late + 1 ? 0 : late;
    while (film.length > behind + 1) {
      // A picture that is skipped still hands on what happened in it.
      const f = film.shift()!;
      if (film.length > behind) film[0]!.s.ev.unshift(...f.s.ev);
    }
    const f = film[0]!;
    applySnapshot(own!, f.s);
    f.s.ev = [];
    mirrorStep(own!, dt, f.at);
  };
  return new Proxy(view, {
    get(target, prop, recv) {
      if (prop === "step") {
        own ??= target;
        return step;
      }
      return Reflect.get(target, prop, recv) as unknown;
    },
  });
}

/**
 * How late a press was that came after the whistle (seconds there and back), `since` seconds after it. Those are the slowest ones:
 * leave them out and every hold comes out too short.
 */
export function lateBy(sim: PlaySim, i: NetInput, since: number): number | null {
  const last = i[i.length - 1];
  return sim.arc && typeof last === "string" && /^@\d{1,6}$/.test(last) ? Math.max(0, Math.min(1, (sim.tick - Number(last.slice(1))) / 60 + since)) : null;
}

/** The host takes an action from the other phone, if it's one that side may make. */
export function acceptInput(sim: PlaySim, from: "o" | "d", i: NetInput): boolean {
  const [action, ...args] = i;
  const last = args[args.length - 1];
  const seen = typeof last === "string" && /^@\d{1,6}$/.test(last) ? Number(last.slice(1)) : null;
  if (seen !== null) args.pop();
  if (!(from === "o" ? (OFF_ACTIONS as readonly string[]) : (DEF_ACTIONS as readonly string[])).includes(action)) return false;
  if (ARC_ACTIONS.has(action) && !sim.arc) return false;
  if (args.length > 6 || args.some((a) => (typeof a === "number" ? !Number.isFinite(a) : typeof a !== "string" || a.length > 40))) return false;
  if (seen !== null && sim.arc) sim.seen(seen);
  applyInput(sim, [sim.tick, from, action, ...args] as unknown as Input);
  return true;
}
