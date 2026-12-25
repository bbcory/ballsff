/**
 * Rebuild NBA · Gameday — the arcade game's big moments (`ArcadeRules.plays`, off unless it is passed). Pure and seeded like the rest.
 * Every one is something a person does, on purpose, that can work or fail. In plain words, with the numbers: docs/arcade-gameplay-basketball.md.
 *
 * Ankle breakers: a move that beats him leaves him off balance (a stumble) or, when he has earned it by going the wrong way, on the floor.
 * Posters: a dunk over a man who is there, and late or badly placed, puts him down. A man who is set takes the charge.
 * Somebody on the floor (`Ent.down`) is out of the play: nobody runs into him, he bothers no shot, and he isn't handed anybody.
 */
import { fineOf } from "./career";
import { clamp, CT, rimDist } from "./court";
import { type Ent, type HoopSim, type MoveKind } from "./sim";

export const PLAYS2 = {
  /** Off balance: steps, and how fast he slides away (feet a second). */
  stumble: [30, 10],
  /** On the floor: steps at least and at most, and how fast he slides. */
  broken: [74, 106],
  slide: 16,
  /** A freeze this long is a stumble even for a man who wasn't fooled. */
  hard: 31,
  /** How long the others take to see it (steps): until then nobody comes. */
  help: 44,
  /** What nobody being home for him adds to a shot, on top of being open. */
  free: 0.14,
  /** The same move that broke somebody lately is expected: what is left of the chance, and for how long (steps). */
  again: 0.3,
  memory: 45 * 60,
  /** Nobody goes down twice in this many steps. */
  rest: 10 * 60,
  /** Poster: how near a man has to be, and how long he is down by how it went. */
  reach: 4.3,
  /** What each man who is home takes off going up through him (the second a little less, and no more than two). */
  through: 0.21,
  /** Most men dunked on keep their feet. */
  laid: 0.24,
  flat: 84,
  sat: 62,
  spun: 40,
  carried: 72,
} as const;

/** How somebody was put down. */
export type Fell = "stumble" | "ankles" | "flat" | "sat" | "spun" | "carried";
export const playing2 = (sim: HoopSim) => !!sim.arc?.rules.plays;

/** What was done to whom lately. */
export class Lately {
  /** The last move each team's men broke somebody with. */
  readonly broke: [{ move: string; n: number }, { move: string; n: number }] = [{ move: "", n: -99999 }, { move: "", n: -99999 }];
  /** The move each man keeps going to, how many times running, and when. */
  readonly used = new Map<string, { move: string; k: number; n: number }>();
  /** When each man on the floor last went down. */
  readonly fell = new Map<string, number>();
}

/** Off his feet (or nearly): he slides the way he is sent and is out of it for `T` steps. */
function putDown(sim: HoopSim, d: Ent, by: Ent, how: Fell, T: number, ux: number, uy: number, speed: number) {
  const l = Math.hypot(ux, uy) || 1;
  d.down = T;
  d.stun = Math.max(d.stun, T);
  d.vx = (ux / l) * speed;
  d.vy = (uy / l) * speed;
  d.mv = d.jump = d.hands = d.load = 0;
  d.z = 0;
  d.dash = null;
  d.react = -1;
  sim.events.push({ k: "down", n: sim.n, e: d.i, by: by.i, how, dx: ux / l, dy: uy / l, T });
}

/**
 * A move has beaten his man by `beat` steps. How far he is really gone: a stumble, or on the floor when he was going the wrong way (or
 * had just gone for a ball that wasn't there). Returns the steps he is out of it.
 */
export function breakHim(sim: HoopSim, h: Ent, d: Ent, beat: number, wrong: boolean, move: MoveKind, dx: number, dy: number): number {
  const a = sim.arc!;
  if (beat < 17 || d.down || (dx === 0 && dy === 0)) return beat;
  const was = a.lately.broke[h.team];
  const same = was.move === move && sim.n - was.n < PLAYS2.memory;
  const edge = fineOf(h.pl).hnd - d.pl.a.pdf;
  const rested = sim.n - (a.lately.fell.get(d.pl.id) ?? -99999) > PLAYS2.rest;
  // (Two of the computer's men: seldom. It is a person's moment.)
  const ours = sim.human[0] && (!sim.career || sim.me() === h);
  const his = sim.human[1] && sim.ctrl[1] === d.i;
  const p = wrong && beat >= 20 && rested ? (ours || his ? 1 : 0.12) * clamp(0.75 + edge * 0.012 + h.combo * 0.06, 0.12, 0.85) * (same ? PLAYS2.again : 1) : 0;
  // He goes on the way he was going: away from where the ball went.
  const v = Math.hypot(d.vx, d.vy);
  const on = v > 2 && d.vx * dx + d.vy * dy < 0 ? [d.vx, d.vy] : [-dx, -dy];
  h.burst = Math.max(h.burst, 40);
  if (sim.rng.next() < p) {
    const T = Math.round(clamp(PLAYS2.broken[0] + 16 + edge * 0.5, PLAYS2.broken[0], PLAYS2.broken[1]));
    a.lately.broke[h.team] = { move, n: sim.n };
    a.lately.fell.set(d.pl.id, sim.n);
    putDown(sim, d, h, "ankles", T, on[0]!, on[1]!, PLAYS2.slide);
    // Nobody is home for him until somebody leaves his own man to come.
    a.gone = { e: h.i, until: sim.n + T };
    for (const o of sim.ents) if (o.side === d.side && o !== d) o.late = Math.max(o.late, PLAYS2.help);
    return T;
  }
  // Beaten is beaten; it takes more than that to have him off balance.
  if (!wrong && beat < PLAYS2.hard) return beat;
  const T = Math.max(beat, PLAYS2.stumble[0]);
  putDown(sim, d, h, "stumble", T, on[0]!, on[1]!, PLAYS2.stumble[1]);
  return T;
}

/** The same move for the third time running: everybody has seen it. True = the ball is taken off him. */
export function seenIt(sim: HoopSim, h: Ent, d: Ent | null, move: MoveKind): { taken: boolean; stale: boolean } {
  const u = sim.arc!.lately.used;
  const was = u.get(h.pl.id);
  const k = was && was.move === move && sim.n - was.n < 25 * 60 ? was.k + 1 : 1;
  u.set(h.pl.id, { move, k, n: sim.n });
  if (k < 3 || !d || Math.hypot(d.x - h.x, d.y - h.y) > 5 || d.stun > 0) return { taken: false, stale: false };
  return { taken: sim.rng.next() < clamp(0.1 + (k - 3) * 0.06 + (d.pl.a.stl - fineOf(h.pl).hnd) * 0.005, 0.04, 0.35), stale: true };
}

/** Was he going the wrong way when the move came, or had he just reached at nothing? (A person's thumb says so itself.) */
export function leaning(sim: HoopSim, d: Ent, dx: number, dy: number): boolean {
  if (d.rcd > 14) return true;
  const l = Math.hypot(dx, dy) || 1;
  if (sim.human[1] && sim.ctrl[1] === d.i) {
    const m = Math.hypot(sim.sx[1], sim.sy[1]);
    return m > 0.25 && (sim.sx[1] * dx + sim.sy[1] * dy) / (l * m) < -0.25;
  }
  return (d.vx * dx + d.vy * dy) / l < -2.6;
}

/** A dunk is going up: is somebody set in front of him? He takes the charge if he has stood there long enough, and doesn't jump. */
export function charged(sim: HoopSim, e: Ent): Ent | null {
  for (const d of sim.ents) {
    if (d.side === e.side || d.down || d.stun > 0 || d.jump > 0 || d.load || (d.still ?? 0) < 14) continue;
    const r = Math.hypot(d.x - e.x, d.y - e.y);
    const ahead = (d.x - e.shot!.gx) * (CT.rimX - e.shot!.gx) + (d.y - e.shot!.gy) * (CT.rimY - e.shot!.gy) > 0;
    if (r > 3.4 || !ahead || rimDist(d.x, d.y) < CT.restricted - 1) continue;
    if (sim.rng.next() < clamp(0.2 + (d.pl.a.iq - 70) * 0.008, 0.06, 0.42)) return d;
  }
  return null;
}

/** A dunk has gone in: whoever was in the way, late or badly placed, pays for it. Returns who was dunked on. */
export function poster(sim: HoopSim, e: Ent): number | undefined {
  let who: Ent | null = null;
  let near: number = PLAYS2.reach;
  for (const d of sim.ents) {
    if (d.side === e.side || d.down) continue;
    const r = Math.hypot(d.x - e.x, d.y - e.y);
    if (r < near) [near, who] = [r, d];
  }
  if (!who) return undefined;
  const d = who;
  // The stronger, higher man wins it, and a man in the air has nothing under him.
  const might = (p: Ent) => (p.pl.wt ?? 212) * 0.12 + p.pl.a.ath * 0.5 + p.pl.ht * 0.3;
  const p = clamp(0.14 + (might(e) - might(d)) * 0.012 + (d.jump > 0 ? 0.2 : 0) - (d.big === 2 ? 0.15 : 0) - Math.max(0, near - 2.6) * 0.14, 0.03, 0.7);
  if (sim.rng.next() >= p * PLAYS2.laid) return d.jump > 0 && near < 3.2 ? d.i : undefined;
  const [ux, uy] = [d.x - e.x, d.y - e.y];
  const l = Math.hypot(ux, uy) || 1;
  const rx = CT.rimX - d.x;
  const ry = CT.rimY - d.y;
  const under = (ux * rx + uy * ry) / (l * (Math.hypot(rx, ry) || 1));
  const how: Fell = d.jump > 0 ? (under > 0.35 ? "carried" : "flat") : Math.abs(ux) / l > 0.75 ? "spun" : "sat";
  putDown(sim, d, e, how, PLAYS2[how as "flat"], how === "carried" ? rx : ux, how === "carried" ? ry - 2 : uy, how === "flat" ? 10 : how === "carried" ? 8 : 6);
  return d.i;
}

/** How many of them are home: up on their feet, near him, and between him and the basket. */
export function crowd(sim: HoopSim, e: Ent): number {
  const l = rimDist(e.x, e.y);
  let n = 0;
  for (const d of sim.ents) if (d.side !== e.side && !d.down && d.stun <= 0 && rimDist(d.x, d.y) < l + 0.5 && Math.hypot(d.x - e.x, d.y - e.y) < 6.5) n++;
  return Math.min(n, 1.7);
}

/** One step of being down: he slides to a stop, and gets up when it is over. */
export function layThere(e: Ent) {
  e.down!--;
  const k = 0.94;
  e.vx *= k;
  e.vy *= k;
}
