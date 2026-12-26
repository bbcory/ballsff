/**
 * Scripted thumbs: how different kinds of people play a down, for tests and for the balance bench
 * (scripts/gameday/arcade-bench.ts). Nothing in the app uses this. Every thumb works from what is on the screen (who is
 * coming, how he is set, the closing ring) and has its own random numbers, never the down's.
 */
import type { Rng } from "../../games/rng";
import { botRun, botStep, cpuCarry, type Ent, type PlaySim } from "./sim";

/** `lazy` never presses a thing; `spam:x` presses x on every step; a number is how well the timed presses are hit, 0 to 1. */
export type Thumb = number | "lazy" | `spam:${string}`;

const gapOf = (a: Ent, b: Ent) => Math.hypot(a.x - b.x, a.y - b.y);
/** The nearest free tackler in front of the runner, and seconds until he gets there. */
export function comer(sim: PlaySim): { e: Ent; eta: number } | null {
  const c = sim.carrier();
  if (!c || sim.ball.held !== c.id) return null;
  let out: { e: Ent; eta: number } | null = null;
  for (const e of sim.ents) {
    if (e.side !== "d" || e.blk || e.stun > 0) continue;
    const d = gapOf(e, c);
    const close = d < 0.01 ? 9 : ((c.vx - e.vx) * (e.x - c.x) + (c.vy - e.vy) * (e.y - c.y)) / d;
    const eta = close > 0.5 ? Math.max(0, d - 0.95) / close : 9;
    if (eta < 0.9 && (!out || eta < out.eta)) out = { e, eta };
  }
  return out;
}
/** Which press beats which kind of tackler (what the marks on the buttons say). */
export const ANSWER = { low: "hurdle", square: "juke", side: "power" } as const;

const SPAM: Record<string, (s: PlaySim, i: number) => void> = {
  juke: (s, i) => void s.juke(i % 2 ? 1 : -1),
  spin: (s) => void s.spin(),
  power: (s) => void s.truck(),
  hurdle: (s) => void s.hurdle?.(),
  dive: (s) => void s.plunge(),
  all: (s, i) => [() => s.juke(1), () => s.spin(), () => s.truck(), () => s.hurdle?.()][i % 4]!(),
};

interface Mind { duel: string; when: number; pick: string; air: number; rush: number; jumped: boolean; hit: string }
const minds = new WeakMap<PlaySim, Mind>();
const mindOf = (s: PlaySim) => {
  let m = minds.get(s);
  if (!m) minds.set(s, (m = { duel: "", when: 0, pick: "", air: -1, rush: 0, jumped: false, hit: "" }));
  return m;
};

/** When this thumb gets its press down, in seconds before the moment. Too late is a miss (0): the moment has gone. */
const press = (k: number, rng: Rng) => {
  const t = 0.13 + rng.normal() * (0.3 - k * 0.22);
  return t < 0.02 ? 0 : t;
};

/** One step of a person on offense: throws like the bot, then runs with his own thumb. */
export function offenseThumb(sim: PlaySim, k: Thumb, rng: Rng) {
  if (sim.result) return;
  const m = mindOf(sim);
  if (sim.phase === "live") {
    if (typeof k === "number" && sim.arc) {
      const r = sim.rusher;
      if (r && r.eta < 0.3 && m.hit !== r.id) {
        m.hit = r.id;
        if (rng.next() < k) sim.dodge();
      }
    }
    if (k === "spam:dodge") sim.dodge?.();
    return botStep(sim);
  }
  const air = sim.ball.air;
  if (air) {
    if (typeof k === "number") {
      if (m.air < 0) m.air = press(k, rng);
      if (m.air > 0 && air.dur - air.t <= m.air) sim.grab(sim.arc ? (sim.catchIsOpen ? 2 : 1) : 0);
    } else if (k !== "lazy") sim.grab(0);
    return;
  }
  const c = sim.carrier();
  if (!c || sim.ball.held !== c.id) return botStep(sim);
  if (k === "lazy") return;
  if (typeof k === "string") {
    if (sim.tick % 8 === 0) steer(sim, c);
    return SPAM[k.slice(5)]?.(sim, sim.tick);
  }
  if (sim.tick % 8 === 0) steer(sim, c);
  const w = sim.arc ? sim.duel : comer(sim);
  if (!w) return;
  const id = "e" in w ? w.e.id : w.id;
  if (m.duel !== id) {
    m.duel = id;
    // He means to press a beat before contact; how close he gets is his skill. A poor thumb misses some altogether.
    m.when = press(k, rng);
    const right = "how" in w ? ANSWER[w.how as keyof typeof ANSWER] : rng.next() < 0.5 ? "juke" : "spin";
    m.pick = rng.next() < 0.3 + k * 0.65 ? right : (["juke", "spin", "power", "hurdle"][rng.int(4)] as string);
    if (rng.next() > 0.45 + k * 0.55) m.pick = "";
  }
  if (m.pick && m.when > 0 && w.eta <= m.when) {
    const e = sim.byId.get(id)!;
    if (m.pick === "juke") sim.juke(c.x >= e.x ? 1 : -1);
    else if (m.pick === "spin") sim.spin();
    else if (m.pick === "power") sim.truck();
    else sim.hurdle?.();
    m.pick = "";
  }
}
/** Runs to daylight: away from the nearest free man, up the field otherwise. */
function steer(sim: PlaySim, c: Ent) {
  const run = sim.o.play.run;
  if (run && c.y < run.aim[1] && sim.o.play.kind === "run") return;
  let near: Ent | null = null;
  let nd = 6;
  for (const e of sim.ents) if (e.side === "d" && !e.blk && e.stun <= 0 && e.y > c.y - 0.5 && gapOf(e, c) < nd) [near, nd] = [e, gapOf(e, c)];
  const x = near ? (c.x >= near.x ? 0.6 : -0.6) : 0;
  const side = c.x < 3 && x < 0 ? 0.4 : c.x > 37 && x > 0 ? -0.4 : x;
  const n = Math.hypot(side, 1);
  sim.steerDir(side / n, 1 / n);
}

/** The computer's offense while a person plays defense (what the field screen does). */
export function theirOffense(sim: PlaySim) {
  if (sim.phase === "run" && sim.o.play.kind !== "run" && !sim.scramble && sim.ball.held !== sim.qb.id) cpuCarry(sim);
  else if (sim.phase === "run" && sim.o.play.kind !== "run") botRun(sim);
  else botStep(sim);
}
/** One step of a person on defense. */
export function defenseThumb(sim: PlaySim, k: Thumb, rng: Rng) {
  const me = sim.userDef ? sim.byId.get(sim.userDef) : undefined;
  if (!me || sim.result || k === "lazy") return;
  const m = mindOf(sim);
  const c = sim.phase === "run" ? sim.carrier() : undefined;
  const air = sim.ball.air;
  const chase = (tx: number, ty: number) => {
    const n = Math.hypot(tx - me.x, ty - me.y) || 1;
    sim.moveDef((tx - me.x) / n, (ty - me.y) / n);
  };
  if (typeof k === "string") {
    const what = k.slice(5);
    if (c && sim.tick % 6 === 0) chase(c.x + c.vx * 0.3, c.y + c.vy * 0.3);
    if (what === "hit") sim.lunge();
    else if (what === "wrap") sim.wrap?.();
    else if (what === "pick") sim.playBall(1);
    else if (what === "swat") sim.playBall(0);
    else if (what === "jump") sim.jumpRoute();
    else if (what === "bull") sim.rushMove(0);
    else if (what === "all") (sim.lunge(), sim.playBall(1), sim.shed(), sim.jumpRoute(), sim.rushMove(sim.tick % 3));
    return;
  }
  // Tied up with a blocker: read how he is set and beat him (or, before, tap in rhythm).
  if (sim.lockedBy || sim.defAction === "shed") {
    if (sim.t >= m.rush) {
      m.rush = sim.t + 0.45 + (1 - k) * 0.5 + rng.next() * 0.2;
      if (sim.arc) sim.rushMove(rng.next() < 0.33 + k * 0.6 ? sim.tellNow : rng.int(3));
      else sim.shed();
    }
  }
  if (sim.phase === "live") {
    if (sim.rushes(me)) {
      if (!sim.lockedBy && sim.tick % 6 === 0) chase(sim.qb.x + sim.qb.vx * 0.3, sim.qb.y);
    } else if (sim.arc && !m.jumped && sim.tick % 6 === 0) {
      // He plays his job hands off and jumps when he reads it.
      const r = me.man ? sim.byId.get(me.man) : sim.eyes ? sim.byId.get(sim.eyes) : undefined;
      const good = !!r && (me.man ? sim.breaking(r) : sim.t > 1.3 && gapOf(r, me) < 11);
      if (r && (good ? rng.next() < k * 0.3 : !!me.man && rng.next() < (1 - k) * 0.02)) (sim.jumpRoute(), (m.jumped = true));
    }
    return;
  }
  if (air) {
    if (m.air < 0) {
      if (gapOf(me, { x: air.x1, y: air.y1 } as Ent) > 9) sim.switchDef();
      m.air = press(k, rng);
    }
    const u = sim.byId.get(sim.userDef!)!;
    if (m.air > 0 && air.dur - air.t <= m.air && Math.hypot(u.x - air.x1, u.y - air.y1) < 3) sim.playBall(rng.next() < 0.3 ? 1 : 0);
    else if (sim.tick % 6 === 0) sim.moveDef(0, 0);
    return;
  }
  if (!c) return;
  const d = gapOf(me, c);
  if (sim.tick % 6 === 0) {
    if (d > 12 && rng.next() < 0.1 + k * 0.2) sim.switchDef();
    const lead = Math.min(1, d / 9);
    chase(c.x + c.vx * lead, c.y + c.vy * lead);
  }
  if (sim.ball.held !== c.id) return;
  if (!sim.arc) {
    if (d < 1.6 && rng.next() < k * 0.25) sim.lunge();
    return;
  }
  // The runner shows what he is about to do. The answer to a cut is to wrap, to a man coming through you, to hit.
  if (d < 2.6 && m.hit !== me.id) {
    if (rng.next() < 0.12 + k * 0.2) {
      m.hit = me.id;
      const right = sim.cue === "cut" ? "wrap" : "hit"; // (a HIT loads for a fifth of a second first)
      const does = rng.next() < 0.5 + k * 0.45 ? right : right === "hit" ? "wrap" : "hit";
      if (does === "hit") sim.lunge();
      else sim.wrap();
    }
  } else if (d > 4) m.hit = "";
}

/**
 * Is there a button worth pressing for the person right now? `press` = yes, `move` = only the stick matters,
 * `none` = nothing he does changes anything. The same question with the option on and off, so the two can be compared.
 */
export function use(sim: PlaySim, side: "o" | "d"): "press" | "move" | "none" {
  if (sim.result) return "none";
  const air = sim.ball.air;
  if (side === "o") {
    if (sim.phase === "live") return sim.t > 0.6 ? "press" : "move";
    if (air) return air.dur - air.t <= 0.5 ? "press" : "none";
    if (sim.phase === "ret") return "none";
    const c = sim.carrier();
    if (!c || sim.ball.held !== c.id) return "none";
    return (sim.arc ? sim.duel : comer(sim)) ? "press" : "move";
  }
  const me = sim.userDef ? sim.byId.get(sim.userDef) : undefined;
  if (!me || me.stun > 0) return "none";
  if (sim.phase === "ret") return "move";
  if (sim.arc ? !!sim.lockedBy : sim.defAction === "shed") return "press";
  if (air) return Math.hypot(me.x - air.x1, me.y - air.y1) < 4 ? "press" : "move";
  if (sim.phase === "live") return sim.arc && !sim.rushes(me) && sim.canJump ? "press" : "move";
  const c = sim.carrier();
  return c && sim.ball.held === c.id && gapOf(me, c) < 3.2 ? "press" : "move";
}
