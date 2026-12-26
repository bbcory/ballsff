/**
 * Career · Football · a scripted thumb for one player: how an ordinary person plays him, for tests and for the
 * simulated-careers script. `skill` 0…1 is how well the timed presses are hit (cuts, catches, moves). Uses its own
 * random numbers, never the down's.
 */
import type { Rng } from "@/lib/games/rng";
import { FIELD_W } from "@/lib/rebuild/play/design";
import { DUEL, EDGE } from "@/lib/rebuild/play/duel";
import { botRun, botStep, type PlaySim } from "@/lib/rebuild/play/sim";
import type { CareerDown } from "./down";

export function autoStep(d: CareerDown, skill: number, rng: Rng) {
  const { sim, me } = d;
  if (sim.result) return;
  if (sim.phase === "pre") {
    if (d.job === "skill" && !d.sim.runner) sim.moveMe(0, 1);
    return void sim.snap();
  }
  // A thumb looks up about ten times a second.
  const look = sim.tick % 6 === 0;
  if (d.job === "qb") {
    // The end crashing down is there to be seen; how often he sees it is his skill.
    if (sim.canKeep && sim.t > 0.22 && look) {
      const end = sim.byId.get(sim.readMan as string)!;
      const crashing = end.y < 0.2 && Math.hypot(end.vx, end.vy) > 3;
      if (rng.next() < (crashing ? 0.2 + skill * 0.6 : (1 - skill) * 0.12)) sim.keep();
    }
    if (sim.phase === "live" || (sim.phase === "run" && (sim.scramble || d.mine))) botStep(sim);
    return;
  }
  if (d.job === "skill" && sim.holeOn) return holeStep(sim, skill, rng);
  if (d.job === "skill") return d.mine ? void botRun(sim) : skillStep(d, skill, rng, look);
  if (guardStep(sim, me.id, skill, rng)) return;
  // Defense. Held up: read how the blocker is set and make the move.
  if (sim.lockedBy && look && rng.next() < 0.3 + skill * 0.4) {
    const right = sim.tellNow;
    sim.rushMove(rng.next() < 0.3 + skill * 0.55 ? right : (right + 1 + rng.int(2)) % 3);
  }
  // In coverage he guesses the break now and then, the better he is the closer to when it happens.
  const man = me.man ? sim.byId.get(me.man) : undefined;
  if (sim.phase === "live" && look && !sim.rushes(me)) {
    const eyes = sim.eyes ? sim.byId.get(sim.eyes) : undefined;
    const target = man ?? (eyes && Math.hypot(eyes.x - me.x, eyes.y - me.y) < 12 ? eyes : undefined);
    const good = man ? sim.breaking(man) : !!target && sim.t > 1.4;
    if (target && good && rng.next() < skill * 0.32) sim.jumpRoute();
    else if (man && !good && rng.next() < (1 - skill) * 0.02) sim.jumpRoute();
  }
  // Play the ball when it comes his way, hit the man with the ball when he's there.
  const air = sim.ball.air;
  if (air && Math.hypot(me.x - air.x1, me.y - air.y1) < 2.6 && air.dur - air.t < 0.3 && air.dur - air.t > 0.27 && rng.next() < skill) sim.playBall(rng.next() < 0.25 ? 1 : 0);
  const c = sim.phase === "run" ? sim.carrier() : undefined;
  // Runs to the ball with an angle on it, once he has seen it. The poor thumb looks at the ball late.
  if (c && look && !sim.lockedBy && (sim.ball.held === c.id || skill > 0.8) && sim.t > 0.9 - skill * 0.5) {
    const gap = Math.hypot(c.x - me.x, c.y - me.y);
    const lead = Math.min(1, gap / 9);
    const [tx, ty] = [c.x + c.vx * lead - me.x, c.y + c.vy * lead - me.y];
    const m = Math.hypot(tx, ty) || 1;
    sim.moveDef(tx / m, ty / m);
  } else if (!c && sim.phase !== "live") sim.moveDef(0, 0);
  if (c && Math.hypot(me.x - c.x, me.y - c.y) < 1.4 && rng.next() < skill * 0.2) sim.lunge();
}

const holes = new WeakMap<PlaySim, { at: number; when: number; way: -1 | 1 }>();
/** The back at the hole: waits to see whether the hips go too, and goes the other way (a poorer eye goes at the shoulders). */
export function holeStep(sim: PlaySim, skill: number, rng: Rng) {
  const l = sim.gap!.show;
  if (!l) return;
  let h = holes.get(sim);
  if (!h || h.at !== l.at) {
    const react = 0.44 - skill * 0.2, sd = 0.17 - skill * 0.13, knows = rng.next() < 0.35 + skill * 0.57;
    const when = knows ? (l.real ? Math.max(l.sinks + react * 0.75, l.at + react) + rng.normal() * sd * 0.6 : 99) : rng.next() < 0.8 ? l.at + react + rng.normal() * sd : 99;
    holes.set(sim, (h = { at: l.at, when, way: l.way }));
  }
  if (sim.t >= h.when) (h.when = 99), sim.hit(h.way < 0 ? "right" : "left");
}

interface Film {
  seen: { hips: -1 | 0 | 1; since: number; line: boolean }[];
  line: number;
  acted: number;
  press: number;
}
const films = new WeakMap<PlaySim, Film>();
const guards = new WeakMap<PlaySim, { line: number; lean: number; when: number; press: number; plan: 0 | 1 | 2 }>();
/** The corner's side of it: hands as he goes, waits to see whether the hips follow the head (a poorer eye goes with the head), and plays the ball. */
export function guardStep(sim: PlaySim, me: string, skill: number, rng: Rng): boolean {
  const o = sim.oo;
  if (!o?.guard || o.foe !== me || sim.result) return false;
  const react = 0.44 - skill * 0.2, sd = 0.17 - skill * 0.13, read = 0.35 + skill * 0.57;
  let g = guards.get(sim);
  if (!g) guards.set(sim, (g = { line: o.off.at - 0.2 + react * 0.75 - 0.05 + rng.normal() * sd, lean: -1, when: 9, press: Math.max(0.02, 0.12 + rng.normal() * sd), plan: 0 }));
  const go = (w: number) => void sim.answer(w < 0 ? "left" : "right");
  if (sim.phase === "live") {
    if (!o.line) {
      if (sim.t >= g.line) (g.line = 99), go(rng.next() < read ? o.off.way : -o.off.way);
      return true;
    }
    const l = o.lean;
    if (l && g.lean !== l.at) {
      g.lean = l.at;
      // Sees the hips (or that they didn't follow) and knows; or goes with the head.
      const knows = rng.next() < read;
      g.when = knows ? (l.real ? Math.max(l.sinks + react * 0.75, l.at + react) + rng.normal() * sd * 0.6 : 99) : rng.next() < 0.85 ? l.at + react + rng.normal() * sd : 99;
    }
    if (l && !l.answered && sim.t >= g.when) (g.when = 99), go(l.way);
    return true;
  }
  const air = sim.ball.air;
  if (air?.to !== o.me) return false;
  if (air.dur - air.t <= g.press) {
    const f = sim.byId.get(me)!, room = Math.hypot(f.x - air.x1, f.y - air.y1);
    sim.onBall(room < 0.9 && rng.next() < 0.35 ? 1 : room < 1.6 && rng.next() < 0.3 ? 2 : 0);
  }
  return true;
}
/**
 * Receiver against corner (rebuild/play/duel.ts), as a person plays it: he saw before the snap which side the man stands on, sees the hands and the hips a
 * reaction late, reads them wrong now and then, and is off by a little when he presses. Everything it presses is `flick`, `grab` and `grabAs`. True: his step.
 */
export function duelStep(sim: PlaySim, me: string, skill: number, rng: Rng): boolean {
  const o = sim.oo;
  if (!o || o.guard || o.me !== me || sim.result) return false;
  const react = 0.46 - skill * 0.22, sd = 0.2 - skill * 0.15, read = 0.4 + skill * 0.52;
  let f = films.get(sim);
  if (!f) films.set(sim, (f = { seen: [], line: -1, acted: -1, press: Math.max(0.02, 0.11 + rng.normal() * sd) }));
  if (sim.phase === "live") {
    f.seen.push({ hips: o.hips, since: o.since, line: !!o.line });
    const go = (w: number) => void sim.flick(w < 0 ? "left" : "right");
    if (!o.line) {
      if (f.line < 0) f.line = o.stance.side === 0 ? o.punch - DUEL.tell + react * 0.95 + rng.normal() * sd : 0.12 + react * 0.6 + Math.abs(rng.normal()) * sd;
      if (sim.t >= f.line) go(o.stance.side === 0 ? (rng.next() < 0.5 ? -1 : 1) : rng.next() < read ? -o.stance.side : o.stance.side);
      return true;
    }
    const old = f.seen[f.seen.length - 1 - Math.round(react * 60)];
    if (old?.line && old.hips && f.acted !== old.since && sim.t > (o.last?.at ?? o.line.at) + DUEL.gap + 0.02) {
      f.acted = old.since;
      go(rng.next() < read ? -old.hips : old.hips);
    }
    return true;
  }
  const air = sim.ball.air;
  if (air?.to !== me) return false;
  if (air.dur - air.t <= f.press) {
    const [a, b] = [sim.byId.get(me)!, sim.byId.get(o.foe)!], close = Math.hypot(a.x - b.x, a.y - b.y) < 1.6;
    sim.grab(Math.min(air.x1, FIELD_W - air.x1) < EDGE ? 3 : close && rng.next() < read ? 1 : close ? 0 : 2);
  }
  return true;
}

/** A receiver, tight end or back without the ball: runs his route by hand, sells it, cuts, calls, catches, blocks. */
function skillStep(d: CareerDown, skill: number, rng: Rng, look: boolean) {
  const { sim, me } = d;
  if (duelStep(sim, me.id, skill, rng)) return;
  const air = sim.ball.air;
  if (air) {
    sim.moveMe(0, 0);
    if (air.to === me.id && air.dur - air.t < 0.2 && air.dur - air.t > 0.17 && rng.next() < skill) sim.grab(sim.catchIsOpen ? (rng.next() < 0.5 ? 2 : 0) : 1);
    return;
  }
  if (sim.blocking) {
    const m = sim.blockMan();
    if (!m) return void sim.moveMe(0, sim.phase === "run" ? 1 : 0);
    const gap = Math.hypot(m.x - me.x, m.y - me.y) || 1;
    const held = me.eng === m.id;
    if (look) {
      // Get in his way: between him and the ball, not where he is now.
      const c = sim.carrier() ?? sim.qb;
      const k = gap > 2.5 ? 0.25 : 0;
      const [tx, ty] = [m.x + (c.x - m.x) * k + m.vx * 0.15 - me.x, m.y + (c.y - m.y) * k + m.vy * 0.15 - me.y];
      const n = Math.hypot(tx, ty) || 1;
      sim.moveMe(held ? 0 : tx / n, held ? 1 : ty / n);
    }
    // The good thumb waits until he's there; the poor one goes early.
    if (held ? look && rng.next() < 0.25 + skill * 0.4 : gap < (skill > 0.8 ? 1.7 : 1.7 + rng.next() * 1.4) && rng.next() < 0.1 + skill * 0.4) sim.block();
    return;
  }
  if (sim.phase !== "live") return;
  const path = sim.routePath(me);
  const route = (sim.routes as Record<string, { pts: [number, number][]; end: string } | undefined>)[me.role];
  if (!route) return;
  const nb = sim.nextBreak();
  const open = sim.rings[me.id] ?? 0;
  if (nb) {
    const m = Math.hypot(nb.x - me.x, nb.y - me.y) || 1;
    if (nb.eta < 0.16 && rng.next() < 0.1 + skill * 0.35) {
      // Plant on the mark and go where the drawing goes.
      const c = sim.legAfter(me);
      const k = Math.hypot(c[0] - nb.x, c[1] - nb.y) || 1;
      sim.moveMe((c[0] - nb.x) / k, (c[1] - nb.y) / k);
      sim.cut();
    } else if (look) sim.moveMe((nb.x - me.x) / m, (nb.y - me.y) / m);
  } else if (look) {
    const n = path.length;
    const [a, b] = [path[Math.max(0, n - 2)] as [number, number], path[n - 1] as [number, number]];
    const m = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    // Out of route: sit down if it's a sit, or if he's open; keep running otherwise, and never off the field.
    const wall = me.x < 3.5 || me.x > 36.5;
    if (route.end === "sit" || wall || (open === 2 && m > 0 && Math.abs(b[1] - a[1]) < m * 0.5)) sim.moveMe(0, 0);
    else sim.moveMe((b[0] - a[0]) / m, (b[1] - a[1]) / m);
  }
  // He calls when he's open. A poor one calls when he isn't.
  if (look && sim.t > 0.9 && (open === 2 ? rng.next() < 0.08 + skill * 0.3 : rng.next() < (1 - skill) * 0.02)) sim.callBall();
}

/** Play a whole down with the scripted thumb. */
export function autoDown(d: CareerDown, skill: number, rng: Rng) {
  for (let i = 0; i < 60 * 40 && !d.sim.result; i++) {
    autoStep(d, skill, rng);
    d.step();
  }
  return d.report();
}
