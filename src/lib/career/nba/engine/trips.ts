/**
 * Career · Basketball engine — "Just the moments", one trip at a time (arcade look; docs: CAREER-MOMENTS.md, Dec 26, 2026).
 *
 * The short game was four stretches of clock with both ends in them: he waited eight seconds for the ball and defended more than half of the
 * time. Here a moment is one trip. Five of his team's, begun with the ball his; one he has to ask for; two on defense, against the man who has
 * it. Two trips a quarter follow each other without a page between them. A trip ends with the basket or when the other side has the ball; a ball
 * he took or blocked himself runs on into the break.
 *
 * Nothing here draws or decides a shot: it says when a trip starts, where the men stand as it does, and when it is over. Pure.
 */
import type { Ent, HoopSim } from "@/lib/rebuild/nba/play/sim";
import { CALLS } from "@/lib/rebuild/nba/play/sim";
import { CT } from "@/lib/rebuild/nba/play/court";
import { clockText } from "./shifts";

export type TripKind = "off" | "ask" | "def";
export interface Trip {
  per: number;
  /** Seconds left in the quarter when it is due (it waits for the right team to have the ball). */
  from: number;
  k: TripKind;
  /** The first of its pair: before it the screen stops, before the other one it doesn't. */
  first: boolean;
}

/** Quarter, part of the quarter left, what kind. Eight: five his team's with the ball his, one he asks for, two on defense. */
const NIGHT: readonly [per: number, part: number, k: TripKind][] = [
  [0, 1, "off"], [0, 0.4, "ask"],
  [1, 0.6, "off"], [1, 0.07, "off"],
  [2, 0.65, "off"], [2, 0.25, "def"],
];
/** The last two: behind or level the last one is his shot, in front it is the stop. */
const END = [0.12, 0.07] as const;
/** The least there has to be left on the clock for a trip to be one. */
const LEAST = 12;

/** Tonight's trips, each as near its time as the coach has him on the floor (`grid`: six slots a quarter). */
export function tripsFor(grid: number[][], idx: number, plen: number): Trip[] {
  const slot = plen / 6;
  const on = (q: number, left: number) => (grid[q * 6 + Math.min(5, Math.floor((plen - left) / slot))] ?? []).includes(idx);
  const out: Trip[] = [];
  for (const [per, part, k] of [...NIGHT, [3, END[0], "def"], [3, END[1], "off"]] as [number, number, TripKind][]) {
    let from = Math.max(24, Math.round(part * plen));
    if (!on(per, from)) {
      const near = Array.from({ length: 40 }, (_, i) => 24 + ((plen - 24) * i) / 39).filter((x) => on(per, x)).sort((a, b) => Math.abs(a - from) - Math.abs(b - from))[0];
      if (near === undefined) continue;
      from = Math.round(near);
    }
    // (Never two on top of each other: the second waits its turn.)
    const last = out[out.length - 1];
    if (last && last.per === per && from > last.from - 20) from = Math.max(20, last.from - 40);
    out.push({ per, from, k, first: !last || last.per !== per });
  }
  return out;
}

/** How the game stands decides the last two (asked as the fourth quarter's first one comes up). */
export function endOf(trips: Trip[], at: number, lead: number): void {
  const [a, b] = [trips[at], trips[at + 1]];
  if (!a || !b || a.per < 3 || a.per !== b.per) return;
  [a.k, b.k] = lead > 0 ? ["off", "def"] : ["def", "off"];
}

const Q = ["first", "second", "third", "fourth"];
/** One line for each: when it is, and what it asks of him. */
export function tripWords(t: { per: number; from: number; k: TripKind }, lead: number, big: boolean): { title: string; note: string } {
  const title = t.per >= 4 ? `Overtime, ${clockText(t.from)}` : `${clockText(t.from)} left in the ${Q[t.per]}`;
  const late = t.per >= 3 && t.from <= 90, by = Math.abs(lead);
  const stands = !late ? "" : lead === 0 ? "Tied. " : by <= 6 ? `${lead > 0 ? "Up" : "Down"} ${by}. ` : "";
  const what = t.k === "off" ? (big ? "This one runs through you. Set the screen or get it down low." : late && lead <= 0 ? "Your ball." : "Your ball. Make something of it.") : t.k === "ask" ? "They have to find you. Cut, or call for it." : late && lead > 0 && by <= 6 ? "One stop." : "Your man has it. Stay in front.";
  return { title, note: stands + what };
}

const isBig = (e: Ent) => e.pl.p === "C" || e.pl.p === "PF";
const isWing = (e: Ent) => e.pl.p === "SF";
function put(e: Ent, x: number, y: number) {
  e.x = e.tx = x;
  e.y = e.ty = y;
  e.vx = e.vy = 0;
}
function swap(a: Ent, b: Ent) {
  const [x, y] = [a.x, a.y];
  put(a, b.x, b.y);
  put(b, x, y);
}

/** Where everybody stands as it begins: the ball is his (a guard at the top, a wing out on the side), or the man he guards has it. */
export function setTrip(h: HoopSim, k: TripKind): void {
  const me = h.me();
  const holds = h.handler();
  if (!me || !holds || h.ball.state !== "held") return;
  if (me.side === 0) {
    if (k !== "off" || isBig(me)) return;
    if (holds !== me) {
      swap(holds, me);
      const [a, b] = [h.ents[holds.man], h.ents[me.man]];
      if (a && b) swap(a, b);
      holds.y = holds.ty = Math.min(holds.y, CT.half - 5);
      h.ball.holder = me.i;
    }
    if (isWing(me)) {
      put(me, CT.rimX + (Math.round(holds.x * 10) % 2 === 0 ? -17 : 17), CT.rimY + 15);
      const d = h.ents[me.man];
      if (d) put(d, CT.rimX + (me.x - CT.rimX) * 0.72, CT.rimY + 10.5);
    }
    h.ball.x = me.x;
    h.ball.y = me.y;
    return;
  }
  const mine = h.ents[me.man];
  if (k !== "def" || !mine || mine === holds || isBig(mine)) return;
  // (A big man's man doesn't bring it up: he is where the screen comes from, which is trouble enough.)
  const other = h.ents[holds.man];
  swap(holds, mine);
  if (other) swap(other, me);
  h.ball.holder = mine.i;
  h.ball.x = mine.x;
  h.ball.y = mine.y;
}

/** What is going on in the trip being played. */
export interface TripState {
  k: TripKind;
  /** The sim's count of trips as it began. */
  n: number;
  /** He took the ball away himself: it goes on into the break. */
  own: boolean;
  seen: number;
}
export const tripState = (h: HoopSim, k: TripKind): TripState => ({ k, n: h.trips, own: false, seen: h.events.length });

/** A big man's trip: his team looks for him, down low one time and off his screen the next, until he has it or it is late. */
export function feedBig(h: HoopSim, s: TripState, at: number): void {
  const me = h.me();
  if (s.k !== "off" || !me || me.side !== 0 || !isBig(me) || h.phase !== "live" || h.handler() === me) return;
  if (h.n === 30 || h.n === 150) h.call(me.team, at % 2 ? CALLS.pick : CALLS.ball);
}

/** Is it over? With the basket (`flow`: nothing stops after one), once the other side has it, at the horn. */
export function tripOver(h: HoopSim, side: 0 | 1, s: TripState): boolean {
  const me = h.me();
  for (; s.seen < h.events.length; s.seen++) {
    const ev = h.events[s.seen]!;
    if (me && (ev.k === "steal" || ev.k === "block") && ev.e === me.i) s.own = true;
  }
  if (h.phase === "final" || !me) return true;
  if (h.phase === "ft" || h.lining || h.ball.state === "shot") return false;
  const ours = h.offTeam === side;
  if (ours !== (s.k !== "def")) return !(s.own && ours && s.k === "def");
  if (h.trips > s.n) return true;
  return !!h.arc?.out && !h.arc.out.taken;
}
/** Who has it when the league's own engine takes over: the side that has it now, or after a basket the other one. */
export const ballAfter = (h: HoopSim): 0 | 1 => ((h.arc?.out && !h.arc.out.taken) || (h.phase === "dead" && !h.lining) ? ((1 - h.offTeam) as 0 | 1) : h.offTeam);
/** Too late in a quarter to begin one. */
export const tooLate = (left: number) => left < LEAST;
