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
import { BREAKER, sitsDown } from "./takeovers/playmaking";

export const PLAYS2 = {
  /** Off balance: steps, and how fast he slides away (feet a second). */
  stumble: [48, 12],
  /** On the floor: steps at least and at most, and how fast he slides. */
  broken: [74, 106],
  slide: 16,
  /** A freeze this long is a stumble even for a man who wasn't fooled. */
  hard: 34,
  /** The chance of one for a man who was asked and never answered: when he was set, and of going all the way down when he wasn't. */
  missed: 0.12,
  caught: 0.1,
  /** And of going down when he went the wrong way. */
  wrong: 0.12,
  /**
   * And after a move that set it up (a different one, right before): how big a beat it takes and the chance; or a bigger beat with nothing
   * before it. For a person's handler only, and by how good a handle he has: nothing at `hands[0]`, all of it at `hands[1]`.
   */
  setUp: { beat: 30, p: 0.5 },
  cold: { beat: 34, p: 0.12 },
  hands: [66, 80],
  /** Park goes by what these were. */
  park: { wrong: 0.2, rest: 30 * 60 },
  /** How fast he has to be sliding the other way to count as leaning (feet a second). */
  leans: 5.5,
  /** After a move that caught his man: steps in which the ball is safe, and what is left of a reach for it. */
  safe: 30,
  reachAfter: 0.2,
  /** How often one of the computer's men stumbles where a person would. */
  cpu: 0.35,
  /** What a stumble adds to a shot taken while it lasts, and how long the others take to see it (steps). */
  loose: 0.22,
  seen: 36,
  /** How long the others take to see it (steps): until then nobody comes. */
  help: 44,
  /** What nobody being home for him adds to a shot, on top of being open. */
  free: 0.14,
  /** The same move that broke somebody lately is expected: what is left of the chance, and for how long (steps). */
  again: 0.3,
  memory: 45 * 60,
  /** A man who has been put down is careful for this many steps (five minutes). */
  rest: 5 * 3600,
  /** Poster: how near a man has to be, and how long he is down by how it went. */
  reach: 4.6,
  /** Steps before the top of his jump that they meet (the ball goes through six after it). */
  contact: 10,
  /** How near a man who is set has to be then to take the charge. */
  stood: 5.5,
  /** How often a trip with a drive in it has the computer's help man plant himself for one, and what that adds to his getting it. */
  plants: 0.1,
  meant: 0.5,
  /** The dunker is brought down this far in front of him (feet). */
  bounced: 2.8,
  /** What each man who is home takes off going up through him (the second a little less, and no more than two). */
  through: 0.21,
  /** Room a man on the floor takes up (feet from the middle of him). */
  room: 3.4,
  /** And how far he slides clear of the man with the ball coming over him (feet). */
  under: 2.2,
  /** Most men dunked on keep their feet. */
  laid: 0.36,
  /** How far to the side of his path counts as beside him (0 to 1), and how long a run-up is a fast one (feet). */
  beside: 0.8,
  long: 9,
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
export function putDown(sim: HoopSim, d: Ent, by: Ent, how: Fell, T: number, ux: number, uy: number, speed: number) {
  const l = Math.hypot(ux, uy) || 1;
  d.down = T;
  d.stun = Math.max(d.stun, T);
  d.vx = (ux / l) * speed;
  d.vy = (uy / l) * speed;
  d.mv = d.jump = d.hands = d.load = 0;
  d.z = 0;
  d.dash = null;
  d.react = -1;
  if (how !== "stumble" && how !== "spun") sim.arc!.put = { by: by.i, e: d.i, n: sim.n };
  sim.events.push({ k: "down", n: sim.n, e: d.i, by: by.i, how, dx: ux / l, dy: uy / l, T });
}

/**
 * A move has beaten his man by `beat` steps. How far he is really gone: a stumble, or on the floor when he was going the wrong way (or
 * had just gone for a ball that wasn't there). Returns the steps he is out of it.
 */
export function breakHim(sim: HoopSim, h: Ent, d: Ent, beat: number, wrong: boolean, move: MoveKind, dx: number, dy: number, /** `read`: it was asked of him and he never answered. */ missed = false, /** He was leaning, or had just reached, as the move began: the moment for it. */ caught = false): number {
  const a = sim.arc!;
  const two = sitsDown(sim, h, d, beat, wrong || caught);
  if ((beat < 17 && !missed && !two) || d.down || (dx === 0 && dy === 0)) return beat;
  const was = a.lately.broke[h.team];
  const same = was.move === move && sim.n - was.n < PLAYS2.memory;
  const edge = fineOf(h.pl).hnd - d.pl.a.pdf;
  const rested = sim.n - (a.lately.fell.get(d.pl.id) ?? -99999) > (sim.park ? PLAYS2.park.rest : PLAYS2.rest);
  // (Two of the computer's men: seldom. It is a person's moment.)
  const ours = sim.human[0] && (!sim.career || sim.me() === h) && (!!sim.park || sim.human[h.side]);
  const his = sim.human[1] && sim.ctrl[1] === d.i;
  // (The moment is what it takes: a man who is set and simply slow to answer loses very little.)
  const how = wrong ? (sim.park ? PLAYS2.park.wrong : PLAYS2.wrong) + (caught ? 0.15 : 0) : missed && caught ? PLAYS2.caught : 0;
  const p = how > 0 && (beat >= 20 || missed || caught) && rested ? (his ? 1 : ours ? 0.6 : 0.12) * clamp(how + edge * 0.012 + h.combo * 0.05, 0.05, 0.85) * (same ? PLAYS2.again : 1) : 0;
  // (Set up first, a big enough beat does it whichever way he was leaning: how an ordinary thumb gets one now and then.)
  const up = h.combo > 0 && beat >= PLAYS2.setUp.beat ? PLAYS2.setUp.p : beat >= PLAYS2.cold.beat ? PLAYS2.cold.p : 0;
  const [h0, h1] = PLAYS2.hands;
  const earned = how === 0 && !sim.park && sim.human[h.side] && ours && !his && rested && !same ? up * clamp((fineOf(h.pl).hnd - h0!) / (h1! - h0!), 0, 1) : 0;
  // He goes on the way he was going: away from where the ball went.
  const v = Math.hypot(d.vx, d.vy);
  const on = v > 2 && d.vx * dx + d.vy * dy < 0 ? [d.vx, d.vy] : [-dx, -dy];
  h.burst = Math.max(h.burst, 40);
  if (sim.rng.next() < Math.max(p || earned, two && rested ? two * (same ? PLAYS2.again : 1) : 0)) {
    const T = Math.round(clamp(PLAYS2.broken[0] + 16 + edge * 0.5, PLAYS2.broken[0], PLAYS2.broken[1]));
    a.lately.broke[h.team] = { move, n: sim.n };
    a.lately.fell.set(d.pl.id, sim.n);
    // (Ankle Breaker: he stays down longer. Nobody is home for no longer than ever.)
    putDown(sim, d, h, "ankles", two ? T + BREAKER.stays : T, on[0]!, on[1]!, PLAYS2.slide);
    // Nobody is home for him until somebody leaves his own man to come.
    a.gone = { e: h.i, until: sim.n + T };
    for (const o of sim.ents) if (o.side === d.side && o !== d) o.late = Math.max(o.late, PLAYS2.help);
    return T;
  }
  // Beaten is beaten; it takes more than that to have him off balance.
  // (Asked and never answered, he mostly loses a step, the more often the better the handle is against him.)
  // (One of the computer's men caught leaning keeps his feet more often than not.)
  if (!his && sim.rng.next() > PLAYS2.cpu) return beat;
  if (!wrong && !(missed ? sim.rng.next() < (caught ? 0.45 : clamp(PLAYS2.missed + edge * 0.008, 0.02, 0.3)) : beat >= PLAYS2.hard)) return beat;
  const T = Math.max(beat, PLAYS2.stumble[0]);
  putDown(sim, d, h, "stumble", T, on[0]!, on[1]!, PLAYS2.stumble[1]);
  // A step and a half is worth something: a clean look, or the lane, if he takes it now.
  a.gone = { e: h.i, until: sim.n + T + 8, by: PLAYS2.loose };
  for (const o of sim.ents) if (o.side === d.side && o !== d) o.late = Math.max(o.late, PLAYS2.seen);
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
    // (With his thumb off the stick it is his feet that say it.)
    if (m > 0.25) return (sim.sx[1] * dx + sim.sy[1] * dy) / (l * m) < -0.25;
  }
  return (d.vx * dx + d.vy * dy) / l < -PLAYS2.leans;
}

/**
 * The computer's help man reads a drive early and, now and then, plants himself in its way instead of jumping: he gets there, and stands. If
 * it isn't a dunk, or he isn't there in time, he has helped nobody. Returns where he goes, or null.
 */
export function plants(sim: HoopSim, h: Ent, d: Ent): [number, number] | null {
  const a = sim.arc!;
  const p = a.plant;
  const r = rimDist(h.x, h.y);
  if (p.trip !== sim.trips) {
    if (r < 10 || r > 21) return null;
    // (Once a trip he makes up his mind.)
    p.trip = sim.trips;
    p.e = sim.rng.next() < clamp(PLAYS2.plants + (d.pl.a.iq - 70) * 0.006, 0.02, 0.3) ? d.i : -1;
    const out = 6.5 / (r || 1);
    p.at = [CT.rimX + (h.x - CT.rimX) * out, CT.rimY + (h.y - CT.rimY) * out];
  }
  return p.e === d.i ? p.at : null;
}

/** A dunk is going up: is somebody set in front of him? He takes the charge if he has stood there long enough, and doesn't jump. */
export function charged(sim: HoopSim, e: Ent): Ent | null {
  for (const d of sim.ents) {
    if (d.side === e.side || d.down || d.stun > 0 || d.jump > 0 || d.load || (d.still ?? 0) < (sim.arc!.plant.e === d.i ? 4 : 14)) continue;
    const r = Math.hypot(d.x - e.x, d.y - e.y);
    const ahead = (d.x - e.shot!.gx) * (CT.rimX - e.shot!.gx) + (d.y - e.shot!.gy) * (CT.rimY - e.shot!.gy) > 0;
    if (r > PLAYS2.stood || !ahead || rimDist(d.x, d.y) < CT.restricted - 1) continue;
    // (One who planted himself for it is there on purpose.)
    if (sim.rng.next() < clamp(0.2 + (d.pl.a.iq - 70) * 0.008, 0.06, 0.42) + (sim.arc!.plant.e === d.i ? PLAYS2.meant : 0)) return d;
  }
  return null;
}

/** A dunk on its way up meets whoever is in the way, late or badly placed. `over`: who; `laid`: he is put down, and then it is good. */
export function poster(sim: HoopSim, e: Ent): { over: number | undefined; laid: boolean } {
  let who: Ent | null = null;
  let near: number = PLAYS2.reach;
  for (const d of sim.ents) {
    if (d.side === e.side || d.down) continue;
    const r = Math.hypot(d.x - e.x, d.y - e.y);
    if (r < near) [near, who] = [r, d];
  }
  if (!who) return { over: undefined, laid: false };
  const d = who;
  // The stronger, higher man wins it, and a man in the air has nothing under him.
  const might = (p: Ent) => (p.pl.wt ?? 212) * 0.12 + p.pl.a.ath * 0.5 + p.pl.ht * 0.3;
  const p = clamp(0.14 + (might(e) - might(d)) * 0.012 + (d.jump > 0 ? 0.2 : 0) - (d.big === 2 ? 0.15 : 0) - Math.max(0, near - 2.6) * 0.14, 0.03, 0.7);
  // (Only as often as it would have gone in anyway.)
  if (sim.rng.next() >= p * PLAYS2.laid * clamp(e.shot?.read.base ?? 0.6, 0.2, 0.95)) return { over: d.jump > 0 && near < 3.2 ? d.i : undefined, laid: false };
  const [ux, uy] = [d.x - e.x, d.y - e.y];
  const l = Math.hypot(ux, uy) || 1;
  const rx = CT.rimX - d.x;
  const ry = CT.rimY - d.y;
  // How it goes is where he was against the way the dunker came, and how fast that was: beside him he is spun off; in front of a man at full
  // speed he is carried along under the rim; up there with him he comes down flat; standing there he is sat down.
  const [gx, gy] = [CT.rimX - (e.shot?.gx ?? e.x), CT.rimY - (e.shot?.gy ?? e.y)];
  const run = Math.hypot(gx, gy) || 1;
  const beside = Math.abs(ux * gy - uy * gx) / (l * run);
  const ahead = (ux * gx + uy * gy) / (l * run);
  const how: Fell = beside > PLAYS2.beside ? (d.jump > 0 && run > PLAYS2.long ? "flat" : "spun") : ahead > 0 && run > PLAYS2.long ? "carried" : d.jump > 0 ? "flat" : "sat";
  putDown(sim, d, e, how, PLAYS2[how as "flat"] + PLAYS2.contact + 6, how === "carried" ? rx : ux, how === "carried" ? ry - 2 : uy, how === "flat" ? 10 : how === "carried" ? 8 : 6);
  return { over: d.i, laid: true };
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
