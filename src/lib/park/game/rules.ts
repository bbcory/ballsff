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
import { gapOf, type Habit } from "./stand";
import { clamp, CT, isThree, rimDist } from "@/lib/rebuild/nba/play/court";
import type { Ent, HoopSim, TripResult } from "@/lib/rebuild/nba/play/sim";
import { Memory, type Brain } from "./brain";

export { parkBall, parkDefense, parkOffense } from "./brain";

export interface ParkRules {
  /** Points that win it (21), and by how many (2). */
  to?: number;
  by?: number;
  /**
   * The Old Gym: five on five on the WHOLE floor. To 21, win by two, no free throws, and the park's air, style and fence, but
   * two baskets: nothing is taken back, nothing is checked, and the game is the arcade game's own that never stops (`flow`).
   */
  full?: boolean;
  /** A game carried on: how often each man has had the ball at a check so far (man, times). */
  tops?: [number, number][];
  /** Ones and twos in place of twos and threes. */
  ones?: boolean;
  /**
   * One on one: nothing is checked and nobody waits. After a basket the ball is taken out of the net and the game goes on, back past the arc as
   * after a rebound. "loser": the one who was scored on has it. "winner": who scores keeps it.
   */
  run?: "loser" | "winner";
  /** One on one: the one thing the away man always does (stand.ts). */
  habit?: Habit;
  /**
   * Cory's court rules (Dec 26, 2026): gold is in (gold.ts), a check up top after every score, over the line is dead. Not in the Old Gym, and not
   * in games with friends, which play as they did.
   */
  court?: boolean;
  /** After this many steps of play the next basket wins, whoever makes it. */
  last?: number;
  /** The first game somebody ever plays here: the gold on his shot bar is wide until he has made a basket (`WIDE`). The door says so, nobody else. */
  wide?: boolean;
  /** A game carried on: how many steps had been played before (the game underneath counts from 0 again). */
  ago?: number;
  /** Who has it first: 0 home, 1 away. */
  first?: 0 | 1;
  /** How each team's computer players think: home, away. */
  brains: [Brain, Brain];
  /** The home men that people play (their ids). Everybody else is the computer's. */
  persons?: string[];
  /** How many games in a row his team had won before this one. From the setup, never counted in the game. No rule may read it: only the
   *  drawing does (which pass he throws). Missing or 0 changes nothing. */
  wins?: number;
  /** The away men that people play (their ids), when people are on both teams. */
  persons1?: string[];
}

export const PARK = {
  to: 21,
  by: 2,
  /** Seconds to shoot once it is cleared (the arcade game's own), and steps nobody can strip the man taking it out after a basket. */
  shot: 12,
  /** A team of the computer's alone, against people: every second of its trip is somebody's wait. */
  theirs: 9,
  grace: 75,
  /** The check: where the ball starts, and the two wings. */
  top: [25, 30.4] as readonly [number, number],
  wings: [[42.5, 21.5], [7.5, 21.5]] as readonly (readonly [number, number])[],
  /** The cage: how far up the floor anybody goes. */
  deep: 45.5,
} as const;

/**
 * AIR. The park is where people do what nobody can: a man takes off from further out, hangs longer and goes higher than in any
 * other mode, and a team that is ON FIRE (the HEAT bar, filled by style) does it from the free-throw line and beyond. Feet he
 * can dunk from on top of his own legs, extra steps in the air, extra feet of height. It changes where a dunk starts and how
 * long everybody has to meet it up there, never what it is worth: a dunk through men who are home is still a bad idea.
 */
export const AIR = { reach: 3.2, hang: 14, lift: 1.8, fire: { reach: 10.5, hang: 24, lift: 3.6 } } as const;
export const parkAir = (sim: HoopSim, e: Ent) => (sim.arc && sim.n < sim.arc.fire[e.team] ? AIR.fire : AIR);

/**
 * A dunk in the park goes in unless a defender DOES something about it: a jump timed right within reach of him (BLOCK on gold, a
 * chase-down), or a body that was set in his way before he left the floor. Met late or badly, it goes in over him. On fire only
 * the jump stops it. True = nobody did: it is good. (What a met one is worth is the game's own business, as before.)
 */
export function parkSlam(sim: HoopSim, e: Ent, by: Ent | null): boolean {
  // On fire it is good unless it is sent back: a jump timed right can still block it (the game's own chance), but it never
  // simply misses. So a wild one ends in a basket or in a block, and nothing in between.
  if (sim.arc && sim.n < sim.arc.fire[e.team]) return true;
  if (by) return false;
  // Whoever was standing in his way when he took off (he has been run into since, so where he stands now says nothing).
  for (const i of sim.park!.setFor.get(e.i) ?? []) {
    const d = sim.ents[i]!;
    if (!d.down && Math.hypot(d.x - e.x, d.y - e.y) < 6.5) return false;
  }
  return true;
}

/** A dunk has just started: who is set between him and the rim? Standing, on his feet, there before he left the floor. */
function setBodies(sim: HoopSim, e: Ent): number[] {
  const out: number[] = [];
  const far = rimDist(e.x, e.y);
  const [ux, uy] = [(CT.rimX - e.x) / (far || 1), (CT.rimY - e.y) / (far || 1)];
  for (const d of sim.ents) {
    // (Standing: he may be jostled a little, he may not be on the run.)
    if (d.side === e.side || d.down || d.stun > 0 || d.jump > 0 || ((d.still ?? 0) < 15 && Math.hypot(d.vx, d.vy) > 3.5)) continue;
    const along = (d.x - e.x) * ux + (d.y - e.y) * uy;
    const off = Math.abs((d.x - e.x) * uy - (d.y - e.y) * ux);
    if (along > 0.5 && along < far + 1 && off < 4.5) out.push(d.i);
  }
  return out;
}

/** A man broken down by a team on fire: how fast he leaves (feet a second; he slows as he goes, about ten feet in all) and for how long (steps). */
export const SLIDE = { speed: 36, steps: 90, beat: 24 } as const;

/** STYLE: what fills the HEAT bar here on top of the arcade game's own plays. Doing something else than last time is what pays. */
export const STYLE = { fresh: 7, assist: 5, stale: -3 } as const;

/** The park game's own state, kept on the sim. */
export class Park {
  /** The ball has been taken back: this team may score. */
  clear = true;
  /** Steps this team has had the ball, and since it was cleared. */
  held = 0;
  since = 0;
  /** Steps the man with the ball has stood there with it, cleared. */
  still = 0;
  /** A basket was just scored: the man taking it out, until he has it. */
  out = -1;
  /** When each person's man last called for the ball, and how many checks each has been given (several people in a squad). */
  readonly calls = new Map<number, number>();
  readonly tops = new Map<number, number>();
  /** Where everybody stood on the last step that was played (a whistle's check starts the walk from there). */
  was: [number, number][] = [];
  /** The ball is being checked after a basket (null = it is in play). */
  check: Check | null = null;
  /** One on one, a basket has just gone in: who takes it out of the net, and for how long it has been (steps). */
  run: { t: number; to: number } | null = null;
  /** And until he has it back past the arc nobody can take it off his dribble: he has only just been scored on. */
  free = false;
  /** One on one: does this team's man stand off (true) or up on him? What went in against him last decides. */
  off: [boolean, boolean] = [true, true];
  /** When the man who keeps reaching last did, and whether the man who always fakes has yet. */
  reached = -999;
  faked = false;
  /** The man who only wants the rim has been left alone out there for so many steps this time: somebody is waiting for him. */
  sagged = 0;
  /** How often he has been stopped this time (or the man who shades wrong-footed), and whether the man who waits has just been waiting. */
  stops = 0;
  /** The next basket wins (`ParkRules.last`): from the step it began. The event `sudden` says so once. */
  sudden = false;
  /** Half of the wide gold, in steps, while it lasts; 0 = the ordinary bar. */
  wide = 0;
  waited = false;
  /** How long a miss has been rolling away from the rim (steps). */
  away = 0;
  /** The step the last check went live. */
  live = -999;
  /** The team whose person has had a finger on the ball this trip (-1 = nobody). */
  finger: -1 | 0 | 1 = -1;
  /** Who won (−1 while it is being played). */
  winner: -1 | 0 | 1 = -1;
  /** Style: the last thing each team did that was worth looking at, and how far the events have been read. */
  readonly last: [string, string] = ["", ""];
  read = 0;
  /** For each man in the middle of a dunk: the defenders who were set in his way when he took off. */
  readonly setFor = new Map<number, number[]>();
  /** A shot at the rim was just sent into the fence: until somebody has it, the nearest man of each team goes after it. */
  swat = false;
  /** What each team has seen the other do (brain.ts). */
  readonly mem: [Memory, Memory] = [new Memory(), new Memory()];
  /** People beyond the first: where each one's stick points, by the man he plays (game.ts). */
  readonly sticks = new Map<number, [number, number]>();
  /** The men people play, by their place on the floor. */
  readonly people = new Set<number>();
  /** When each of them last had his thumb on the stick, and when one of them last cut a drive off (onball.ts). */
  readonly steered = new Map<number, number>();
  walled = -999;
  /** When each of them last slid along with the man with the ball. */
  readonly slid = new Map<number, number>();
  /** And when he was last crossed over while he did. */
  readonly crossed = new Map<number, number>();
  /** People on the away team: the one of them who has that team's buttons right now (his id; "" = nobody). */
  lead1 = "";
  constructor(readonly rules: ParkRules) {}
  /** How this team's computer players think. */
  brain(team: 0 | 1): Brain {
    return this.rules.brains[team];
  }
}

/** What a look is worth to somebody who thinks in twos and threes: with ones and twos a far one is twice a near one, not one and a half times. */
export const worthOf = (sim: HoopSim, three: boolean) => (three ? (sim.park?.rules.ones ? 4 : 3) : 2);
/** What a basket is worth here. */
export const parkPts = (sim: HoopSim, three: boolean) => (sim.park!.rules.ones ? (three ? 2 : 1) : three ? 3 : 2);

/** Has somebody won? */
export function parkWinner(score: readonly [number, number], rules: ParkRules): -1 | 0 | 1 {
  const [to, by] = [rules.to ?? PARK.to, rules.by ?? PARK.by];
  if (Math.max(score[0], score[1]) < to || Math.abs(score[0] - score[1]) < by) return -1;
  return score[0] > score[1] ? 0 : 1;
}

/** The middle of the scoreboard: what it is played to, "POINT" when the next basket can win it for somebody, "WINS" (under NEXT) once the next basket wins it for anybody. */
export function parkBoard(sim: HoopSim): string {
  const r = sim.park!.rules;
  const [to, by] = [r.to ?? PARK.to, r.by ?? PARK.by];
  if (sim.park!.sudden && sim.phase !== "final") return "WINS";
  const most = r.ones ? 2 : 3;
  const [a, b] = sim.score;
  const can = (x: number, y: number) => x + most >= to && x + most - y >= by;
  return sim.phase !== "final" && (can(a, b) || can(b, a)) ? "POINT" : String(to);
}

/**
 * TWO FINGERS. A person who has read them right (gold) and only got a finger on the ball has it with the second one in the same trip, whichever of
 * his men he plays by then. No dice. It is over with the trip. Only a person's: the computer's men never press on time, so they get no fingers on
 * his ball either, only the steals they have always had. Not in the Old Gym, not where people
 * play against people, and not one on one, where a row would get longer.
 */
const fingers = (sim: HoopSim) => !!sim.park && !sim.park.rules.full && !sim.park.rules.run && !(sim.human[0] && sim.human[1]);
export function parkFirst(sim: HoopSim, d: Ent): boolean {
  if (!fingers(sim)) return false;
  sim.park!.finger = d.team;
  return true;
}
export const parkSecond = (sim: HoopSim, d: Ent): boolean => fingers(sim) && sim.park!.finger === d.team;
/** A trip has ended. True = the park has dealt with it (the game is over, or the ball is already on its way out from under the rim). */
export function parkAfter(sim: HoopSim, r: TripResult): boolean {
  const p = sim.park!;
  p.mem[sim.offTeam === 0 ? 1 : 0].saw(sim, r);
  if (r.k !== "make" && r.k !== "ft") return false;
  // (His first basket: from here on the bar is everybody's.)
  if (p.wide && r.k === "make" && p.people.has(r.e)) p.wide = 0;
  let w = parkWinner(sim.score, p.rules);
  // (Long enough: this basket wins it, however the score stood. It takes him to what the game is played to, so whoever has won is always the one
  // with more, on the board, in the row and in what is kept.)
  if (w < 0 && p.sudden && r.k === "make") {
    w = sim.ents[r.e]!.team;
    sim.score[w] = p.rules.to ?? PARK.to;
  }
  if (w >= 0) {
    p.winner = w;
    sim.phase = "final";
    sim.events.push({ k: "final", n: sim.n });
    return true;
  }
  // (The whole floor: the game's own way on from a basket.)
  if (p.rules.full) return false;
  sim.phase = "live";
  if (p.rules.run && r.k === "make") {
    for (let k = sim.events.length - 1; k >= 0; k--) {
      const ev = sim.events[k]!;
      if (ev.k !== "make") continue;
      p.off[sim.ents[ev.e]!.team === 0 ? 1 : 0] = ev.kind !== "jumper";
      break;
    }
  }
  if (p.rules.run && !p.rules.court) startRun(sim, p.rules.run === "winner");
  else startCheck(sim);
  return true;
}

/**
 * THE CHECK. After every basket the play stops: the basket has its moment, everybody walks to his spot (nobody is put anywhere),
 * the defender at the top gives the ball to the man he guards, and it is live. Loser's out: the team that was scored on has it.
 * Under two seconds, never more than three (a third of a second more after a dunk); a tap from anybody skips the walk. No clock runs meanwhile, and the person on
 * defense is walked to his man like everybody else, so he starts on him.
 */
export const CHECK = {
  /** Steps the basket has to itself before the exchange may begin; the longest the walk may take. */
  moment: 45,
  /** After a dunk: longer, and whoever dunked stays where he came down until then, so there is time to see it (both teams; a tap skips it). */
  dunk: 66,
  walk: 66,
  /** Steps more the walk may take when the two at the top are not there yet; the exchange is that much shorter. */
  more: 60,
  /** Steps of the exchange at the top (the picture of it hangs on the event; the man up top holds the ball in the game throughout). */
  give: 36,
  /** And never shorter than this, however long the walk was. */
  least: 30,
  /** Steps before it is live that the defender steps up to him. */
  close: 26,
  /** Feet between the man up top and his defender during the exchange. */
  apart: 6,
  /** How far from the top a man (and his defender) can be and still walk there in time, feet. */
  reach: 6,
  /** How fast they come back to their spots, feet a second: a jog, a run for a man with a long way to go. */
  pace: [12, 24],
} as const;
/**
 * The same with the court rules. Everybody is on his way while the ball still comes through the net; `give` is the exchange (56 steps: the least in
 * which all five ways of it can be seen), `tap` how soon it is live once somebody has tapped, `ready` how long the computer's man then stands before he goes.
 */
export const QUICK = { moment: 20, dunk: 48, give: 56, tap: 10, ready: 12 } as const;
/**
 * With the court rules the two at the top stand well apart and it is one pass, seen (Cory, Dec 28, 2026: "he hands you the ball very close"). Both
 * get there and stand; the defender passes across; he STAYS until it is caught, they look at each other, and only then he steps up. `apart`: feet
 * between them; `round`: how far round from the straight line to the basket the defender stands, so the man with his back to us doesn't hide the
 * catch; `give`: steps of the whole exchange; `caught`: the step of it the man up top has the ball; `beat`: steps after that before the other one
 * moves; `slide`: how fast he is then told to go, in to where his defense stands when it is live (`gapOf`, as it always has).
 */
export const APART = { apart: 12, round: 0.42, give: 128, caught: 48, beat: 24, slide: 22 } as const;
export interface Check {
  /** Steps into it; the step the exchange began (−1 = still walking); the man at the top and his defender. */
  t: number;
  given: number;
  top: number;
  by: number;
  /** Who takes it out of the net (−1 once it is on its way to the top, or there). */
  gets: number;
  /** The basket was a dunk: whose (−1 = it wasn't). */
  slam?: number;
  /** How long this one's exchange is (steps). */
  give: number;
  /** Somebody tapped: no more waiting for the walk. */
  skip: boolean;
  /** ...and the step of it he did; it is live `tap` steps later. */
  tapped?: number;
  /** Nothing went in (over the line): nobody waits for a basket to be seen. */
  dead?: boolean;
  /** Where each man is going. */
  spots: [number, number][];
}

/** The spot `gap` feet from a man, on the line from him to the basket. */
function before([x, y]: [number, number], gap: number): [number, number] {
  const r = rimDist(x, y) || 1;
  return [x + ((CT.rimX - x) / r) * gap, y + ((CT.rimY - y) / r) * gap];
}

/** Where everybody stands for a check: the man who gets it at the top, a wing each side, a defender on each. */
function checkSpots(sim: HoopSim, walked = false): { top: Ent; spots: [number, number][] } {
  const p0 = sim.park!;
  const o = sim.side(0);
  const handle = (e: Ent) => e.pl.a.hnd * 0.6 + e.pl.a.pas * 0.4;
  // (Several people in the squad take turns at it: whoever has been given it least.)
  const turn = o.filter((e) => p0.people.has(e.i)).sort((x, y) => (p0.tops.get(x.i) ?? 0) - (p0.tops.get(y.i) ?? 0))[0];
  const best = turn ?? o.reduce((x, y) => (handle(y) > handle(x) ? y : x));
  // Who takes it at the top: the person, or their best handler, unless he (or the man who guards him) is so far from there that
  // he couldn't walk it in time. Then it is whoever can.
  const court = !!p0.rules.court;
  const apart = court ? APART.apart : CHECK.apart;
  // (Which side of the straight line he stands: every other time.)
  const side = court && (p0.tops.get(best.i) ?? 0) % 2 ? -APART.round : court ? APART.round : 0;
  const away = (e: Ent) => {
    const d = sim.ents[e.man];
    return Math.max(Math.hypot(e.x - PARK.top[0], e.y - PARK.top[1]), d && d.side !== e.side ? Math.hypot(d.x - PARK.top[0], d.y - PARK.top[1] + apart) : 0);
  };
  const cost = (e: Ent) => Math.max(0, away(e) - CHECK.reach) * 3 + (e === best ? 0 : 6) + (e.down ? 30 : 0);
  const top = walked ? o.reduce((x, y) => (cost(y) < cost(x) ? y : x)) : best;
  const spots: [number, number][] = sim.ents.map((e) => [e.x, e.y]);
  // (Each of the other two takes the wing on the side he is already on, so nobody crosses.)
  const rest = o.filter((e) => e !== top).sort((x, y) => y.x - x.x);
  for (const e of o) {
    const [x, y] = e === top ? PARK.top : PARK.wings[rest.indexOf(e) % 2]!;
    spots[e.i] = [x, y];
    const d = sim.ents[e.man];
    if (!d || d.side === e.side) continue;
    const r = rimDist(x, y) || 1;
    // (The two at the top stand a step further apart than the others, so the ball can be seen going between them.)
    const gap = e === top ? apart : 4, round = e === top ? side : 0;
    const [ux, uy] = [(CT.rimX - x) / r, (CT.rimY - y) / r];
    spots[d.i] = [x + (ux * Math.cos(round) - uy * Math.sin(round)) * gap, y + (ux * Math.sin(round) + uy * Math.cos(round)) * gap];
  }
  return { top, spots };
}

/** Seconds to shoot for the team that has it. */
export const shotOf = (sim: HoopSim): number => {
  const p = sim.park!;
  if (p.rules.run || !p.people.size) return PARK.shot;
  for (const i of p.people) if (sim.ents[i]!.team === sim.offTeam) return PARK.shot;
  return PARK.theirs;
};
/** One on one: how long a basket has to itself, the longest until somebody has it, and how near he has to be (steps, feet); `start`: the ball up top at the start and after a whistle. */
export const RUN = { start: 40, net: 16, most: 54, near: 3.4 } as const;
function startRun(sim: HoopSim, keeps: boolean) {
  const p = sim.park!;
  // (Only the roles change; the ball is still in the net. Who scores and keeps it: round and round again.)
  sim.turnRound();
  if (keeps) sim.turnRound();
  const o = sim.side(0);
  p.free = p.faked = false;
  p.run = { t: 0, to: o.reduce((x, y) => (rimDist(y.x, y.y) < rimDist(x.x, x.y) ? y : x)).i };
  p.clear = false;
  p.held = p.since = p.still = 0;
  sim.arc!.tell = null;
}
/**
 * A miss that rolls away from everybody: the nearest man of each team runs after it. (Under the rim the game's own rebounding does it, which only
 * looks eleven feet far; out by midcourt the ball used to lie there for three seconds and was then simply the defense's.)
 */
export const CHASE = {
  near: 11,
  low: 7,
  /**
   * One on one, a ball that has got away from the rim (so many feet) is nobody's by right: whoever is there first has it. The computer's man takes so
   * long to see it (steps; a 90 at feel for the game a little less), and a person's man runs by himself only when his thumb hasn't by then.
   */
  from: 12,
  sees: 43,
  sleeps: 54,
  /** Seconds he runs ahead of a rolling ball. */
  leads: 0.2,
} as const;
/** Is this a ball for whoever gets there first? */
export const openBall = (sim: HoopSim) => !!sim.park?.rules.run && sim.reb && sim.ball.state === "loose" && rimDist(sim.ball.x, sim.ball.y) > CHASE.from;
export function parkChase(sim: HoopSim) {
  const b = sim.ball;
  if (sim.park!.rules.full || !sim.reb || b.state !== "loose" || (b.z > CHASE.low && b.vz > 0)) return;
  const p = sim.park!;
  const open = openBall(sim);
  p.away = open ? p.away + 1 : 0;
  const off = (e: Ent) => Math.hypot(e.x - b.x, e.y - b.y);
  // (Three on three: only if nobody is anywhere near it.)
  if (!sim.park!.rules.run && sim.ents.some((e) => off(e) < CHASE.near)) return;
  for (const s of [0, 1] as const) {
    const free = sim.side(s).filter((e) => e.act !== "shoot" && e.stun <= 0 && !e.down);
    if (!free.length) continue;
    const e = free.reduce((x, y) => (off(y) < off(x) ? y : x));
    if (open && p.away < (p.people.has(e.i) ? CHASE.sleeps : CHASE.sees - (e.pl.a.iq - 70) * 0.15)) [e.tx, e.ty] = [e.x, e.y];
    // (To where it will be as he gets there: running to where it is, he jogged along behind it.)
    else [e.tx, e.ty] = [b.x + b.vx * CHASE.leads, b.y + b.vy * CHASE.leads];
  }
}
/** One step of it: he goes to the ball (his own thumb may say otherwise), the other one gets between him and the rim. */
export function parkRun(sim: HoopSim) {
  const p = sim.park!;
  const r = p.run!;
  const b = sim.ball;
  const e = sim.ents[r.to]!;
  r.t++;
  sim.ctrl[0] = e.i;
  [e.tx, e.ty] = [b.x, Math.max(b.y, CT.rimY + 2)];
  for (const d of sim.side(1)) {
    const q = rimDist(e.x, e.y) || 1;
    [d.tx, d.ty] = [e.x + ((CT.rimX - e.x) / q) * 3, e.y + ((CT.rimY - e.y) / q) * 3 + (q < 6 ? 5 : 0)];
  }
  const up = e.act !== "idle" || e.z > 0.6 || e.down;
  if (r.t < RUN.net || (r.t < RUN.most && (up || Math.hypot(e.x - b.x, e.y - b.y) > RUN.near))) return;
  if (e.down) e.down = 0;
  e.stun = 0;
  Object.assign(b, { state: "held", holder: e.i, fl: null });
  e.caught = 0;
  sim.clock = shotOf(sim) * 60;
  sim.arc!.pace = shotOf(sim) * 60;
  sim.events.push({ k: "catch", n: sim.n, e: e.i });
  p.run = null;
  p.free = true;
}

/** Over the line: dead, the other side's, and up top. `last` had it or touched it last. */
function overIt(sim: HoopSim, last: Ent) {
  const p = sim.park!;
  const to = last.team === 0 ? 1 : 0;
  sim.events.push({ k: "line", n: sim.n, e: last.i, to });
  const b = sim.ball;
  Object.assign(b, { state: "loose", holder: -1, fl: null, vx: 0, vy: 0, vz: 0, x: clamp(b.x, 1, CT.w - 1), y: clamp(b.y, 1, PARK.deep), z: 0.5 });
  for (const e of sim.ents) if (e.act === "shoot") (e.act = "idle"), (e.shot = null), (e.z = 0);
  sim.reb = false;
  p.swat = false;
  startCheck(sim, sim.offTeam !== to, true);
}
/** How far over the line this man may go (feet): only a person with the ball, where the thumb takes him. */
export function overLine(sim: HoopSim, e: Ent): number {
  const p = sim.park;
  if (!p?.rules.court || p.check || sim.ball.state !== "held" || sim.ball.holder !== e.i || !p.people.has(e.i) || e.act !== "idle") return 0;
  // (Only where he is walking there himself: somebody else's body never puts him out, he stops at the line.)
  const s = p.sticks.get(e.i) ?? [sim.sx[e.side], sim.sy[e.side]];
  const goes = (e.x < 3 && s[0] < -0.2) || (e.x > CT.w - 3 && s[0] > 0.2) || (e.y < 3 && s[1] < -0.2);
  return goes ? 3 : 0;
}
/** Once a step, after everybody and the ball have moved: is it over? */
export function parkLines(sim: HoopSim) {
  const p = sim.park!;
  const b = sim.ball;
  if (!p.rules.court || sim.phase !== "live" || p.check) return;
  const out = (x: number, y: number, by: number) => x < -by || x > CT.w + by || y < -by || y > CT.half + by;
  if (b.state === "held") {
    const h = sim.ents[b.holder]!;
    if (out(h.x, h.y, 0.2)) overIt(sim, h);
    return;
  }
  // (Down on the floor beyond it, or so far beyond that nobody will get it back.)
  if (b.state !== "loose" || !(out(b.x, b.y, 0.4) && (b.z < 1.4 || out(b.x, b.y, 3)))) return;
  for (let k = sim.events.length - 1; k >= 0; k--) {
    const ev = sim.events[k]!;
    const who = ev.k === "block" || ev.k === "tip" ? ev.by : ev.k === "miss" || ev.k === "release" || ev.k === "catch" || ev.k === "reb" || ev.k === "lob" ? ev.e : -1;
    if (who >= 0 && sim.ents[who]) return overIt(sim, sim.ents[who]!);
  }
}

function startCheck(sim: HoopSim, turn = true, dead = false) {
  const p = sim.park!;
  // The other team's ball. (Only the roles change; the ball is still in the net.)
  if (turn) sim.turnRound();
  const { top, spots } = checkSpots(sim, true);
  // (The last basket on the list is the one that has just gone in.)
  let [slam, under] = [-1, -1];
  for (let k = sim.events.length - 1; !dead && k >= 0 && k > sim.events.length - 12; k--) {
    const ev = sim.events[k]!;
    if (ev.k !== "make") continue;
    if (ev.kind === "dunk") slam = ev.e;
    if (ev.call === "over" && p.rules.court) under = ev.under ?? -1;
    break;
  }
  // Whoever of them is nearest takes it out of the net. (Not the one who has just been dunked on, if there is another: he is on the floor, in the picture.)
  const cost = (e: Ent) => rimDist(e.x, e.y) + (e.down || e.i === under ? 40 : 0) + e.stun * 0.1 + (e.act !== "idle" ? 6 : 0);
  const gets = sim.side(0).reduce((x, y) => (cost(y) < cost(x) ? y : x));
  p.check = { t: 0, given: -1, top: top.i, by: top.man, gets: gets.i, give: p.rules.court ? QUICK.give : CHECK.give, skip: false, spots, ...(dead ? { dead } : {}), ...(slam >= 0 ? { slam } : {}) };
  p.clear = false;
  sim.arc!.tell = null;
}

/** One step of a check (in place of everything else that happens in a live step). */
export function parkCheck(sim: HoopSim) {
  const p = sim.park!;
  const c = p.check!;
  const b = sim.ball;
  c.t++;
  const top = sim.ents[c.top]!;
  const by = sim.ents[c.by] ?? null;
  const far = (e: Ent) => Math.hypot(e.x - c.spots[e.i]![0], e.y - c.spots[e.i]![1]);
  // (Put there, not walked: only for a check somebody has tapped through.)
  const close = (d: Ent, man: Ent) => {
    [d.x, d.y] = before([man.x, man.y], gapOf(sim, d));
    [d.tx, d.ty, d.vx, d.vy] = [d.x, d.y, 0, 0];
  };
  const live = () => {
    // (Court rules, hurried by a tap: he has not had the time to slide in, and nobody gets a free one for tapping.)
    if (court && by && by.side !== top.side && (c.skip || c.tapped !== undefined)) close(by, top);
    // (He slid in from the side: the last few inches put him square between his man and the rim, as he has always been. Off it by a hair,
    // the computer goes round the open side every time, whatever its man's habit is.)
    else if (court && by && by.side !== top.side && c.give === APART.give) {
      const [x, y] = before([top.x, top.y], Math.hypot(by.x - top.x, by.y - top.y));
      if (Math.hypot(x - by.x, y - by.y) < 1) [by.x, by.y, by.tx, by.ty] = [x, y, x, y];
    }
    p.check = null;
    p.clear = true;
    p.live = sim.n;
    // (A new trip: what he always does begins anew. stand.ts looks only once he goes.)
    p.faked = false;
    p.sagged = p.stops = 0;
    p.held = p.since = p.still = 0;
    sim.clock = shotOf(sim) * 60;
    sim.arc!.pace = shotOf(sim) * 60;
    sim.ctrl[0] = top.i;
    if (sim.human[1]) sim.ctrl[1] = top.man;
    for (const e of sim.ents) e.late = 0;
  };
  /** A man on his way to his spot, at a walk (the computer runs a man to where he is told; told to go a step ahead, he walks). */
  const walkTo = (e: Ent, x: number, y: number, v: number) => {
    const d = Math.hypot(x - e.x, y - e.y);
    const k = Math.min(1, v / 5.5 / (d || 1));
    [e.tx, e.ty] = [e.x + (x - e.x) * k, e.y + (y - e.y) * k];
  };
  const court = !!p.rules.court;
  // (With the court rules the defender has it until it is caught across from him.)
  const hold = court && by && by.side !== top.side ? by : top;
  if (c.given >= 0) {
    // The exchange: the two at the top stand. Anybody still on his way goes on walking.
    // (The exchange as it is timed; hurried by a tap, or shorter at the start of a game, the same in proportion.)
    const at = (step: number) => c.given + Math.round((c.give * step) / APART.give);
    if (hold !== top && b.holder === hold.i && (c.t >= at(APART.caught) || (c.tapped !== undefined && c.t >= c.tapped + QUICK.tap - 1))) b.holder = top.i;
    for (const e of sim.ents) {
      if (e === top || e === by) [e.tx, e.ty] = [e.x, e.y];
      else walkTo(e, c.spots[e.i]![0], c.spots[e.i]![1], CHECK.pace[0] + 3);
    }
    // He has given it back: the defender steps up into his stance, so that when it is live he is ON his man, not a step and a
    // half off him. (Nobody gets a free one for having just been handed the ball.)
    // (With the court rules: not before it is caught and they have looked at each other.)
    // (The first check of a game has no pass in it: there he steps up when he always has.)
    const passed = court && c.give === APART.give;
    if (by && c.t >= (passed ? at(APART.caught + APART.beat) : c.given + c.give - CHECK.close)) {
      const r = rimDist(top.x, top.y) || 1;
      // (From across the floor he slides in to where a man used to stand for the check; from there it is the same last steps as ever, so that
      // he is where, and going as, he always was when it is live.)
      const far = passed && c.t < c.given + c.give - CHECK.close;
      const gap = far ? CHECK.apart : gapOf(sim, by);
      walkTo(by, top.x + ((CT.rimX - top.x) / r) * gap, top.y + ((CT.rimY - top.y) / r) * gap, far ? APART.slide : CHECK.pace[0]);
    }
    if (c.t >= c.given + c.give || (p.rules.court && c.tapped !== undefined && c.t >= c.tapped + QUICK.tap)) live();
    return;
  }
  // The walk: everybody to his spot at a walk, a jog for a man with a long way to go. (The computer runs a man to where he is told
  // as fast as he can; told to go a step and a half ahead, he walks.)
  // (Each man is given the pace that has him there a little before the walk may end: nobody is ever short and put there.)
  const slam = c.slam !== undefined;
  const [moment, dunk] = court ? [c.dead ? 0 : QUICK.moment, QUICK.dunk] : [CHECK.moment, CHECK.dunk];
  const most = CHECK.walk + (slam ? dunk - moment : 0);
  const left = Math.max(10, most - 10 - c.t) / 60;
  for (const e of sim.ents) {
    e.cut = 0;
    if (e.i === c.slam && c.t < dunk) {
      [e.tx, e.ty] = [e.x, e.y];
      continue;
    }
    let [x, y] = c.spots[e.i]!;
    // The man taking it out goes to the ball first.
    if (e.i === c.gets && !(court && c.gets === hold.i) && b.state !== "held" && b.state !== "pass") [x, y] = [b.x, Math.max(b.y, CT.rimY + 1)];
    const d = Math.hypot(x - e.x, y - e.y);
    walkTo(e, x, y, Math.min(CHECK.pace[1], Math.max(CHECK.pace[0], d / left)));
  }
  // (Court rules, and he who would have to fetch it is the one who gets it up top: it is sent out to him instead, or he would run there and back.)
  if (court && c.gets === hold.i && c.t >= (c.dead ? 6 : QUICK.moment) && (b.state === "net" || b.state === "loose") && Math.hypot(hold.x - b.x, hold.y - b.y) > 7) {
    Object.assign(b, { state: "pass", holder: -1, to: hold.i, pt: 0, px: b.x, py: b.y, pz: Math.max(2, Math.min(4.6, b.z)), pT: Math.max(14, Math.round(Math.hypot(hold.x - b.x, hold.y - b.y) * 1.1)), pick: -1, lob: false, fl: null });
    sim.arc!.eye = -1;
    c.gets = -1;
  }
  const gets = sim.ents[c.gets] ?? null;
  if (gets && (b.state === "net" || b.state === "loose") && ((Math.hypot(gets.x - b.x, gets.y - b.y) < 3.2 && b.z < 8) || c.t > 40)) {
    // He has it.
    Object.assign(b, { state: "held", holder: gets.i, fl: null });
  }
  if (gets && b.state === "held" && b.holder === gets.i && gets !== hold && (far(hold) < 14 || c.t > most - 24)) {
    // Up to the man at the top (with the court rules, the one who passes it to him), an ordinary pass.
    Object.assign(b, { state: "pass", holder: -1, to: hold.i, pt: 0, px: gets.x, py: gets.y, pz: 4.6, pT: Math.max(10, Math.round(Math.hypot(hold.x - gets.x, hold.y - gets.y) * 1)), pick: -1, lob: false });
    sim.arc!.eye = -1;
    sim.events.push({ k: "pass", n: sim.n, e: gets.i, to: hold.i });
    c.gets = -1;
  }
  const has = b.state === "held" && b.holder === hold.i;
  // (With the court rules they have come to a stand too: nobody catches it on the move.)
  const stands = (e: Ent | null) => !court || !e || Math.hypot(e.vx, e.vy) < 1.5;
  const there = far(top) < 1.2 && (!by || far(by) < 1.6) && stands(top) && stands(by);
  // (A man who is nearly there at the limit gets a few steps more, and the exchange is that much shorter: three seconds in all.)
  if (!(c.skip || (c.t >= (slam ? dunk : moment) && has && there) || c.t >= most + (there ? 0 : CHECK.more))) return;
  // The two of them are in their places (or it has taken long enough, or somebody tapped): anybody who isn't where he should be
  // by now is put there, and the ball is the top man's.
  for (const e of sim.ents) {
    // (Only the two at the top have to be there for it. The others walk on, unless he tapped to get on with it.)
    if (e.act !== "idle" || (e !== top && e !== by && !c.skip)) continue;
    if (far(e) > 1.5) place(e, c.spots[e.i]![0], c.spots[e.i]![1]);
    if (e.down) e.down = 0;
    e.stun = 0;
  }
  if (!has) Object.assign(b, { state: "held", holder: hold.i, fl: null });
  c.gets = -1;
  c.given = c.t;
  p.tops.set(top.i, (p.tops.get(top.i) ?? 0) + 1);
  c.give = court ? (c.skip ? QUICK.tap : APART.give) : Math.min(CHECK.give, Math.max(CHECK.least, most + CHECK.give - c.t));
  sim.events.push({ k: "check", n: sim.n, e: top.i, by: by && by.side !== top.side ? by.i : -1, T: c.give });
}

/** The game has just turned the floor end for end, as it does for two baskets. Here there is one: turn it back. */
export function parkUnturn(sim: HoopSim) {
  const b = sim.ball;
  if (sim.park!.rules.full) return;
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

/** Half of the wide gold, in steps of a sixtieth: a release a sixth of a second off is still in it. (About two and a half times a good shooter's.) */
export const WIDE = 10;
/** A check at the top: the game's start, and after every whistle. Three spots, a man on each, the ball up top. */
export function parkIn(sim: HoopSim) {
  const p = sim.park!;
  if (p.rules.full) {
    if (sim.n === 0) for (const e of sim.ents) if (e.team === 0 && (p.rules.persons ?? []).includes(e.pl.id)) p.people.add(e.i);
    return;
  }
  if (sim.n === 0) {
    if (p.rules.wide) p.wide = WIDE;
    const ids = p.rules.persons ?? (sim.career ? [sim.career.id] : []);
    for (const e of sim.ents) if (e.team === 0 && ids.includes(e.pl.id)) p.people.add(e.i);
    for (const e of sim.ents) if (e.team === 1 && p.rules.persons1?.includes(e.pl.id)) p.people.add(e.i);
    for (const [i, times] of p.rules.tops ?? []) if (sim.ents[i]) p.tops.set(i, times);
    if (p.rules.first === 1 && sim.offTeam === 0) sim.turnRound();
  }
  // The same check as after a basket. The game has just stood everybody in a line-up of its own: after a whistle they are put
  // back where they stood and walk from there; at the very start they are in their places already and only the exchange is left.
  let { top, spots } = checkSpots(sim);
  // (One on one nobody walks: the two of them are up top, and it goes on.)
  const walk = !p.rules.run && sim.n > 0 && p.was.length === sim.ents.length;
  if (walk) {
    // (From where they stood: who is nearest the top is asked there too.)
    for (const e of sim.ents) place(e, p.was[e.i]![0], p.was[e.i]![1]);
    ({ top, spots } = checkSpots(sim, true));
  }
  // (At the very start nothing is passed across: his man is where he has always been, not twelve feet off him.)
  const near = sim.ents[top.man];
  if (!walk && p.rules.court && near && near.side !== top.side) spots[near.i] = before(spots[top.i]!, CHECK.apart);
  for (const e of sim.ents) {
    const [x, y] = walk ? p.was[e.i]! : spots[e.i]!;
    place(e, x, y);
  }
  const b = sim.ball;
  const holds = walk && p.rules.court && sim.ents[top.man] && sim.ents[top.man]!.side !== top.side ? sim.ents[top.man]! : top;
  b.state = "held";
  b.holder = holds.i;
  b.fl = null;
  b.x = holds.x;
  b.y = holds.y;
  sim.ctrl[0] = top.i;
  if (sim.human[1]) sim.ctrl[1] = top.man;
  p.clear = false;
  p.held = p.since = 0;
  p.out = -1;
  sim.phase = "live";
  // (At the very start the ball is his already: nothing is passed, so it is no longer than it was.)
  const starts = p.rules.run ? RUN.start : CHECK.give;
  p.check = { t: 0, given: walk ? -1 : 0, top: top.i, by: top.man, gets: -1, give: starts, skip: false, spots };
  // (At the very start the ball is his already: that is a turn at the check too.)
  if (!walk) p.tops.set(top.i, (p.tops.get(top.i) ?? 0) + 1);
  if (!walk) sim.events.push({ k: "check", n: sim.n, e: top.i, by: top.man, T: starts });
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
  style(sim);
  if (sim.phase !== "live" || p.rules.full) return;
  if (p.check || p.run || sim.offTeam === p.finger) p.finger = -1;
  p.was = sim.ents.map((e) => [e.x, e.y]);
  if (p.rules.last && !p.sudden && sim.n + (p.rules.ago ?? 0) >= p.rules.last && sim.ball.state !== "shot" && !p.run) {
    p.sudden = true;
    sim.events.push({ k: "sudden", n: sim.n });
  }
  if (p.check) {
    // Everybody is walked to his spot, whoever plays him (after this step his buttons are his again).
    sim.ctrl[0] = sim.ctrl[1] = -1;
    return;
  }
  const h = b.state === "held" ? sim.ents[b.holder] : null;
  if (h && h.side === 0) {
    p.held++;
    p.still = p.clear && Math.hypot(h.vx, h.vy) < 4 && h.act === "idle" ? p.still + 1 : 0;
    if (p.clear) p.since++;
    else if (isThree(h.x, h.y) && h.z < 0.5) {
      p.clear = true;
      p.free = false;
      p.since = 0;
      // The clock to shoot starts now.
      sim.clock = Math.max(sim.clock, shotOf(sim) * 60);
      sim.arc!.pace = Math.max(sim.arc!.pace, shotOf(sim) * 60);
    }
  }
  if (p.out >= 0 && b.state !== "pass") p.out = -1;
  for (const e of sim.ents) {
    const sh = e.shot;
    if (sh && sh.kind === "dunk" && sh.rel < 0) {
      if (!p.setFor.has(e.i)) p.setFor.set(e.i, setBodies(sim, e));
    } else if (!sh && p.setFor.size) p.setFor.delete(e.i);
  }
  if (p.swat) {
    if (b.state === "held" || b.state === "pass") p.swat = false;
    else if (b.state === "loose") {
      // A race for it: the nearest man of each team, whoever plays him.
      for (const side of [0, 1] as const) {
        const men = sim.side(side).filter((e) => !e.down && e.stun <= 0 && e.act === "idle" && !(sim.human[side] && sim.ctrl[side] === e.i && sim.steering(side)) && !p.sticks.has(e.i));
        if (!men.length) continue;
        const him = men.reduce((x, y) => (Math.hypot(y.x - b.x, y.y - b.y) < Math.hypot(x.x - b.x, x.y - b.y) ? y : x));
        [him.tx, him.ty] = [b.x, Math.min(PARK.deep, b.y)];
      }
    }
  }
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
  if (!p.rules.court && b.state === "loose" && b.y > PARK.deep + 1) {
    b.y = PARK.deep + 1;
    b.vy = -Math.abs(b.vy) * 0.5;
  }
}

/**
 * Style fills the bar: a dunk, a lob, a three, a block, a steal or a man put on the floor is worth more when it isn't what that
 * team did last, and less when it is; and the pass that made a basket counts too. Full, they are on fire (the arcade game's rule).
 */
function style(sim: HoopSim) {
  const p = sim.park!;
  const a = sim.arc!;
  for (; p.read < sim.events.length; p.read++) {
    const ev = sim.events[p.read]!;
    let who: Ent | undefined;
    let what = "";
    if (ev.k === "make") [who, what] = [sim.ents[ev.e], ev.oop ? "oop" : ev.over !== undefined ? "poster" : ev.kind === "dunk" ? "dunk" : ev.pts === (p.rules.ones ? 2 : 3) ? "three" : "two"];
    else if (ev.k === "call" && ev.what === 0) p.calls.set(ev.e, ev.n);
    else if (ev.k === "lob" && ev.how === "slam") {
      // Off the glass to himself by a man whose team is on fire: the same long air as his other dunks then, so that it can be
      // seen going down. (Where his jump began moves with it, so he doesn't drop on the step it changes: he just goes on rising.)
      const e = sim.ents[ev.e];
      const sh = e?.shot;
      const own = sim.events.slice(Math.max(0, p.read - 40), p.read).some((x) => x.k === "glass" && x.to === ev.e && x.e === ev.e);
      if (e && sh && sh.kind === "dunk" && sh.rel < 0 && own && sim.n < a.fire[e.team]) {
        const u = (sh.t - sh.lift) / Math.max(1, sh.ideal - sh.lift);
        sh.ideal += AIR.fire.hang;
        if (u > 0 && u < 1) sh.lift = (sh.t - u * sh.ideal) / (1 - u);
      }
    } else if (ev.k === "block") {
      [who, what] = [sim.ents[ev.by], "block"];
      // Defense's own fire: a shot at the rim that is blocked doesn't drop at his feet, it goes into the fence.
      const f = sim.ball.fl;
      if (f && sim.ball.state === "shot" && f.kind !== "jumper" && ev.how !== "pin" && !f.make) {
        const l = Math.hypot(f.bx, f.by) || 1;
        // (Flat, so that it is still in the picture when it hits.)
        [f.bx, f.by, f.bz] = [(f.bx / l) * 34, (Math.abs(f.by) / l) * 34 + 6, 1.5];
        p.swat = true;
      }
    }
    else if (ev.k === "steal") [who, what] = [sim.ents[ev.by], "steal"];
    else if (ev.k === "down" && ev.how === "ankles") {
      [who, what] = [sim.ents[ev.by], "ankles"];
      // By a man whose team is on fire: the beaten man slides most of the way across the lane, and is out for a second and a
      // half at the most. (The event says where he really goes and for how long.)
      const d = sim.ents[ev.e];
      // ...or by anybody, when it was the best kind: set up and timed against the way his man was going (the game's own "timed" move).
      // (His last move before the fall, within three seconds. A team that is not on fire needs the bigger freeze, so about half
      // of all falls slide and the other falls are still seen.)
      const last = sim.events.slice(Math.max(0, p.read - 40), p.read).filter((x) => x.k === "move" && x.e === ev.by && ev.n - x.n < 180).pop();
      const best = !!last && last.k === "move" && last.timed && last.beat >= SLIDE.beat;
      if (who && d && d.down && (sim.n < a.fire[who.team] || best)) {
        const v = Math.hypot(d.vx, d.vy) || 1;
        [d.vx, d.vy] = [(d.vx / v) * SLIDE.speed, (d.vy / v) * SLIDE.speed];
        d.down = Math.min(d.down, SLIDE.steps);
        d.stun = Math.min(Math.max(d.stun, d.down), SLIDE.steps);
        ev.T = d.down;
        ev.slide = true;
        if (sim.arc!.gone.e === who.i) sim.arc!.gone.until = Math.min(sim.arc!.gone.until, sim.n + SLIDE.steps);
      }
    }
    if (!who || !what || sim.n < a.fire[who.team]) continue;
    const t = who.team;
    let add = what === "two" ? 0 : p.last[t] && p.last[t] !== what ? STYLE.fresh : p.last[t] === what ? STYLE.stale : 0;
    if (ev.k === "make" && who.caught < 115 && sim.ents[who.from]?.team === t) add += STYLE.assist;
    if (what !== "two") p.last[t] = what;
    a.heat[t] = Math.max(0, Math.min(99, a.heat[t] + add));
  }
}

/** May this man shoot (or throw it off the glass) right now? Not until his team has taken it back. */
export const mayScore = (sim: HoopSim) => !sim.park || sim.park.clear;

/**
 * People on both teams. The game underneath pins one team's buttons to one man (the home team's); this does the same for the
 * away team, in whichever role (offense or defense) it has right now. Called wherever the game pins its own.
 */
export function parkPin(sim: HoopSim) {
  const p = sim.park!;
  if (!p.lead1) return;
  const role = sim.offTeam === 1 ? 0 : 1;
  if (!sim.human[role] || p.check) return;
  for (const e of sim.ents) if (e.team === 1 && e.pl.id === p.lead1) sim.ctrl[role] = e.i;
}
