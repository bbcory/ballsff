/**
 * ONE ON ONE at the Lot (BB Players/FEEL.md): him against one corner, four balls a go, one score. Pure: what a ball is worth, how a go
 * stands, when it is over, which ball comes next. The rules of the ball itself are the engine's (rebuild/play/air.ts and air-practice.ts);
 * this only counts what they say happened.
 *
 * Points: a catch 1, a catch over the corner 2, a touchdown 3 on top, and a perfect jump doubles the whole ball: a perfect jump over the
 * corner taken in for a touchdown is a 10, a perfect go 40. The corner's knock-away or pick, a drop or a miss:
 * nothing, and the ball is over at once.
 */
import type { AirEnd, AirMode, Throw } from "@/lib/rebuild/play/air-practice";
import { type Break, BREAKS } from "@/lib/rebuild/play/cover-one";

export const ONE = {
  /** Balls a go. */
  balls: 4,
  catch: 1,
  over: 2,
  /** A perfect jump: the whole ball counts this many times. */
  perfect: 2,
  td: 3,
  /** Seconds at most from the end of one ball to the next snap. */
  gap: 1.5,
  /** How good the corner is on the first ball of a go, how much better for every point he has, and at most (0 to 1). */
  level: { first: 0.2, point: 0.04, most: 0.9 },
  /** Where the balls start at the Lot (its yard line) and how far the ground goes on from there, in yards (two short of the fence behind the far end zone at 110). The one place for it: the way to the end zone decides how many touchdowns there are. */
  ground: { los: 52, far: 56 },
  /** Seconds each ball comes sooner than in the practice, by the feel he plays in, as Football gameplay counts it: else he is at the end zone with it. */
  sooner: { B: 0.6, C: 0.75 },
} as const;

/**
 * He covers: the same four balls, the same most a ball and a go can be. A hand on it 2, an interception 3 and 2 more for taking it back to the end zone, a perfect press doubles; and
 * brought down where he caught it is still 1. Caught and away: nothing. Covered so that the passer threw it out of the field (cover-qb.ts): 2, as a hand on it.
 */
export const COVER = { stop: 1, hand: 2, pick: 3, back: 2, /** Yards after the catch that still are "where he caught it". */ yards: 5 } as const;
/** What the rules say of one ball when it is over (the run after the catch too). */
export interface BallFacts {
  kind: AirEnd["kind"];
  /** Caught over the corner: he went up for it too. */
  over?: boolean | undefined;
  /** The jump was pressed at its best moment. */
  perfect?: boolean | undefined;
  /** He ran it into the end zone. */
  td?: boolean | undefined;
  /** He was the corner in this one. */
  cover?: boolean | undefined;
  /** The receiver caught it and was brought down where he stood. */
  stopped?: boolean | undefined;
  /** He covers: nobody to throw to, it went out of the field. */
  away?: boolean | undefined;
}
/** His, in his hands, however it got there. */
export const caught = (b: BallFacts) => b.kind === "caught" || b.kind === "saved";
export function pointsOf(b: BallFacts): number {
  if (b.cover) {
    const n = b.kind === "picked" ? COVER.pick + (b.td ? COVER.back : 0) : b.kind === "knocked" || b.away ? COVER.hand : caught(b) ? (b.stopped ? COVER.stop : 0) : COVER.stop;
    return n * (b.perfect ? ONE.perfect : 1);
  }
  if (!caught(b)) return 0;
  return ((b.over ? ONE.over : ONE.catch) + (b.td ? ONE.td : 0)) * (b.perfect ? ONE.perfect : 1);
}
/** The most one ball can be worth, and a whole go. */
export const MOST = { ball: (ONE.over + ONE.td) * ONE.perfect, go: (ONE.over + ONE.td) * ONE.perfect * ONE.balls };

/** One go: the balls that are over, oldest first. */
export interface Go {
  balls: readonly BallFacts[];
}
export const newGo = (): Go => ({ balls: [] });
export const goOver = (g: Go) => g.balls.length >= ONE.balls;
export const goScore = (g: Go) => g.balls.reduce((n, b) => n + pointsOf(b), 0);
/** Each ball's points, oldest first: for the end of a go, which shows what every ball was worth. */
export const goPoints = (g: Go): number[] => g.balls.map(pointsOf);
/** How many points short of his best before this go that score is. 0: not short of it (as good, or a new best). */
export const shortOf = (score: number, was: number) => Math.max(0, Math.floor(was) - Math.floor(score));
/** The go after one more ball. A go that is over takes no more. */
export const goAfter = (g: Go, b: BallFacts): Go => (goOver(g) ? g : { balls: [...g.balls, b] });

/** One light a ball, for the top of the screen: nothing to read. */
export type Light = "next" | "none" | "catch" | "over" | "td";
export const lightOf = (b: BallFacts): Light => (b.cover ? (b.kind === "picked" ? (b.td ? "td" : "over") : pointsOf(b) ? "catch" : "none") : !caught(b) ? "none" : b.td ? "td" : b.over ? "over" : "catch");
export const lights = (g: Go): Light[] => Array.from({ length: ONE.balls }, (_, i) => (g.balls[i] ? lightOf(g.balls[i] as BallFacts) : "next"));

/** What the passer throws in a go: only what can be fought for, a different order each go. */
// (Every one of them he can get to: no overthrown ones here any more. Cory, Dec 27.)
const THROWN: readonly Throw[] = ["fade", "short", "deep", "shoulder", "chest", "deep"];
/** The ball that comes next in this go (null: the go is over). `n`: how many goes he has played this visit; it only turns the order. */
export function nextBall(g: Go, n = 0, /** He covers. */ cover = false): { mode: AirMode; kind: Throw; level: number; side: 1 | -1; /** Which way the receiver breaks. */ breaks?: Break } | null {
  if (goOver(g)) return null;
  const k = g.balls.length, L = ONE.level;
  // (Each way once in a go, in another order each go: he can't count on it, and he meets them all.)
  const way = BREAKS[(k * (n % 2 ? 3 : 1) + n + (n >> 2)) % BREAKS.length] as Break;
  return {
    ...(cover ? { breaks: way } : {}),
    mode: cover ? "corner" : "covered",
    kind: THROWN[(k + n * 3) % THROWN.length] as Throw,
    level: Math.min(L.most, L.first + goScore(g) * L.point),
    side: (k + n) % 2 ? 1 : -1,
  };
}
