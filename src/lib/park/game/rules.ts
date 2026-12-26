/**
 * Park · three on three at one basket (`SimOptions.park`, off unless it is passed). Pure and seeded like the rest of the game:
 * it reads the floor and the game's own dice, so a replay makes the same decisions. In plain words: docs/park-game.md.
 *
 * The rules of the court:
 *  - One basket. Nothing turns round when the ball changes hands: only who attacks.
 *  - First to 21, win by two. Twos and threes (or ones and twos: `ones`). No quarters, no free throws: a bump on the floor
 *    gives the ball back at the top, and nothing is called on a shot.
 *  - Loser's out. After a basket the other team takes it from under the rim and nothing stops.
 *  - After a basket, a defensive rebound or a steal the ball has to be TAKEN BACK past the arc before that team can score.
 *    An offensive rebound can go straight back up.
 *  - A check at the top starts the game and follows every whistle.
 *
 * sim.ts calls in here at a dozen places, each behind `this.park`. The computer's play for three is in brain.ts.
 */
import { CT, isThree, rimDist } from "@/lib/rebuild/nba/play/court";
import type { Ent, HoopSim, TripResult } from "@/lib/rebuild/nba/play/sim";
import { Memory, type Brain } from "./brain";

export { parkBall, parkDefense, parkOffense } from "./brain";

export interface ParkRules {
  /** Points that win it (21), and by how many (2). */
  to?: number;
  by?: number;
  /** Ones and twos in place of twos and threes. */
  ones?: boolean;
  /** Who has it first: 0 home, 1 away. */
  first?: 0 | 1;
  /** How each team's computer players think: home, away. */
  brains: [Brain, Brain];
  /** The home men that people play (their ids). Everybody else is the computer's. */
  persons?: string[];
}

export const PARK = {
  to: 21,
  by: 2,
  /** Seconds to shoot once it is cleared (the arcade game's own), and steps nobody can strip the man taking it out after a basket. */
  shot: 12,
  grace: 75,
  /** The check: where the ball starts, and the two wings. */
  top: [25, 32.5] as readonly [number, number],
  wings: [[42.5, 21.5], [7.5, 21.5]] as readonly (readonly [number, number])[],
  /** The cage: how far up the floor anybody goes. */
  deep: 45.5,
} as const;

/** The park game's own state, kept on the sim. */
export class Park {
  /** The ball has been taken back: this team may score. */
  clear = true;
  /** Steps this team has had the ball, and since it was cleared. */
  held = 0;
  since = 0;
  /** A basket was just scored: the man taking it out, until he has it. */
  out = -1;
  /** Who won (−1 while it is being played). */
  winner: -1 | 0 | 1 = -1;
  /** What each team has seen the other do (brain.ts). */
  readonly mem: [Memory, Memory] = [new Memory(), new Memory()];
  /** People beyond the first: where each one's stick points, by the man he plays (game.ts). */
  readonly sticks = new Map<number, [number, number]>();
  /** The men people play, by their place on the floor. */
  readonly people = new Set<number>();
  constructor(readonly rules: ParkRules) {}
  /** How this team's computer players think. */
  brain(team: 0 | 1): Brain {
    return this.rules.brains[team];
  }
}

/** What a basket is worth here. */
export const parkPts = (sim: HoopSim, three: boolean) => (sim.park!.rules.ones ? (three ? 2 : 1) : three ? 3 : 2);

/** Has somebody won? */
export function parkWinner(score: readonly [number, number], rules: ParkRules): -1 | 0 | 1 {
  const [to, by] = [rules.to ?? PARK.to, rules.by ?? PARK.by];
  if (Math.max(score[0], score[1]) < to || Math.abs(score[0] - score[1]) < by) return -1;
  return score[0] > score[1] ? 0 : 1;
}

/** A trip has ended. True = the park has dealt with it (the game is over, or the ball is already on its way out from under the rim). */
export function parkAfter(sim: HoopSim, r: TripResult): boolean {
  const p = sim.park!;
  p.mem[sim.offTeam === 0 ? 1 : 0].saw(sim, r);
  if (r.k !== "make") return false;
  const w = parkWinner(sim.score, p.rules);
  if (w >= 0) {
    p.winner = w;
    sim.phase = "final";
    sim.events.push({ k: "final", n: sim.n });
    return true;
  }
  sim.phase = "live";
  takeUnder(sim);
  return true;
}

/** Loser's out, on the run: the nearest man on the team that was scored on takes it out of the net, and has to take it back. */
function takeUnder(sim: HoopSim) {
  const b = sim.ball;
  const cost = (e: Ent) => rimDist(e.x, e.y) + e.stun * 0.15 + (e.down ? 40 : 0) + (e.z > 0.5 ? 3 : 0);
  const him = sim.side(1).reduce((x, y) => (cost(y) < cost(x) ? y : x));
  const [x, y, z] = [b.x, b.y, Math.max(b.z, 2)];
  b.state = "held";
  b.holder = him.i;
  b.fl = null;
  sim.turnRound();
  const far = Math.hypot(him.x - x, him.y - y);
  Object.assign(b, { state: "pass", holder: -1, to: him.i, pt: 0, px: x, py: y, pz: z, pT: Math.max(12, Math.round(far * 1.7)), pick: -1, lob: false });
  const a = sim.arc!;
  // (Nobody jumps this one, and nobody strips him while he turns round with it.)
  a.eye = -1;
  a.safe = { e: him.i, until: sim.n + PARK.grace };
  sim.park!.out = him.i;
}

/** The game has just turned the floor end for end, as it does for two baskets. Here there is one: turn it back. */
export function parkUnturn(sim: HoopSim) {
  const b = sim.ball;
  for (const e of sim.ents) {
    e.x = CT.w - e.x;
    e.y = CT.len - e.y;
    e.vx = -e.vx;
    e.vy = -e.vy;
    e.dir -= Math.PI;
    e.tx = CT.w - e.tx;
    e.ty = CT.len - e.ty;
    e.cut = 0;
  }
  b.x = CT.w - b.x;
  b.y = CT.len - b.y;
  b.vx = -b.vx;
  b.vy = -b.vy;
  const p = sim.park!;
  p.clear = false;
  p.held = p.since = 0;
  p.out = -1;
}

/** The first of a team's men a person plays, if any. */
export function personOf(sim: HoopSim, side: 0 | 1): Ent | null {
  const p = sim.park!;
  for (const e of sim.ents) if (e.side === side && p.people.has(e.i)) return e;
  return null;
}

/** A check at the top: the game's start, and after every whistle. Three spots, a man on each, the ball up top. */
export function parkIn(sim: HoopSim) {
  const p = sim.park!;
  if (sim.n === 0) {
    const ids = p.rules.persons ?? (sim.career ? [sim.career.id] : []);
    for (const e of sim.ents) if (e.team === 0 && ids.includes(e.pl.id)) p.people.add(e.i);
    if (p.rules.first === 1 && sim.offTeam === 0) sim.turnRound();
  }
  const o = sim.side(0);
  const handle = (e: Ent) => e.pl.a.hnd * 0.6 + e.pl.a.pas * 0.4;
  const top = personOf(sim, 0) ?? o.reduce((x, y) => (handle(y) > handle(x) ? y : x));
  let k = 0;
  for (const e of o) {
    const [x, y] = e === top ? PARK.top : PARK.wings[k++ % 2]!;
    place(e, x, y);
    const d = sim.ents[e.man];
    if (!d || d.side === e.side) continue;
    const r = rimDist(x, y) || 1;
    place(d, x + ((CT.rimX - x) / r) * 4, y + ((CT.rimY - y) / r) * 4);
  }
  const b = sim.ball;
  b.state = "held";
  b.holder = top.i;
  b.fl = null;
  b.x = top.x;
  b.y = top.y;
  sim.ctrl[0] = top.i;
  if (sim.human[1]) sim.ctrl[1] = top.man;
  p.clear = true;
  p.held = p.since = 0;
  p.out = -1;
  sim.phase = "live";
}

function place(e: Ent, x: number, y: number) {
  e.x = e.tx = x;
  e.y = e.ty = y;
  e.vx = e.vy = e.z = 0;
  e.cut = 0;
  e.dir = Math.atan2(CT.rimY - y, CT.rimX - x) + (e.side === 1 ? Math.PI : 0);
}

/**
 * Once a step, just before anybody moves: has the ball been taken back, the cage, and the sticks of people beyond the first
 * (the game itself knows one stick a team; the others are steered from here).
 */
export function parkSteer(sim: HoopSim) {
  const p = sim.park!;
  const b = sim.ball;
  if (sim.phase !== "live") return;
  const h = b.state === "held" ? sim.ents[b.holder] : null;
  if (h && h.side === 0) {
    p.held++;
    if (p.clear) p.since++;
    else if (isThree(h.x, h.y) && h.z < 0.5) {
      p.clear = true;
      p.since = 0;
      // The clock to shoot starts now.
      sim.clock = Math.max(sim.clock, PARK.shot * 60);
      sim.arc!.pace = Math.max(sim.arc!.pace, PARK.shot * 60);
    }
  }
  if (p.out >= 0 && b.state !== "pass") p.out = -1;
  // Until it is cleared nobody is cutting for a lob.
  if (!p.clear) for (const e of sim.ents) if (e.side === 0) e.cut = 0;
  for (const e of sim.ents) {
    if (e.y > PARK.deep) {
      e.y = PARK.deep;
      if (e.vy > 0) e.vy = 0;
    }
    if (e.ty > PARK.deep) e.ty = PARK.deep;
    const s = p.sticks.get(e.i);
    if (!s || !p.people.has(e.i) || e.down || e.act !== "idle") continue;
    const m = Math.hypot(s[0], s[1]);
    // With the ball, or off it on offense, he goes where the thumb says. On defense a thumb that is off the stick leaves his feet to the game.
    if (m > 0.12) [e.tx, e.ty] = [e.x + (s[0] / Math.max(m, 1)) * 9, Math.min(PARK.deep, e.y + (s[1] / Math.max(m, 1)) * 9)];
    else if (e.side === 0) [e.tx, e.ty] = [e.x, e.y];
    if (e.side === 1) {
      // His hands are his own: the computer never jumps or reaches for him.
      if (e.react === 0) e.react = -1;
      e.cd = Math.max(e.cd, 2);
    }
  }
  if (b.state === "loose" && b.y > PARK.deep + 1) {
    b.y = PARK.deep + 1;
    b.vy = -Math.abs(b.vy) * 0.5;
  }
}

/** May this man shoot (or throw it off the glass) right now? Not until his team has taken it back. */
export const mayScore = (sim: HoopSim) => !sim.park || sim.park.clear;
