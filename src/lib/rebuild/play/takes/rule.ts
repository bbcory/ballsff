/**
 * What a takeover's own rule may change in a down. sim.ts asks at these fixed places and nowhere else; a hook left out means the game
 * as it is. One file a position (qb, rb, rec, def), so several hands can work at once.
 *
 * For every hook: no dice of its own (change a number that is rolled for anyway), nothing certain, no new buttons. A rule may keep
 * what it needs between hooks in `ctx.sim.takeMemo`, and tell the screen and the sounds what happened with `ctx.sim.takeSaid`.
 */
import type { Move, How } from "../arcade";
import type { Ent, PlaySim, ThrowKind } from "../sim";

export interface Ctx {
  sim: PlaySim;
  /** The man whose takeover it is. */
  me: Ent;
}

export interface TakeRule {
  /** It is instead of what this takeover was before: the badges that counted twice while it was on don't any more (session.ts `make`). */
  instead?: true;
  /** It needs one moment that may not come in a few downs: lit until it has (`takeMemo.came`), at most twice as long as it lasts. */
  waits?: true;
  // --- his throw (asked of the passer)
  /** Yards added to how far he can throw. */
  range?: number;
  /** Times the ball's speed. */
  speed?: number;
  /** Every throw is this one. */
  kind?: ThrowKind;
  /** How high a throw this long goes (yards). */
  peak?: (d: number) => number;
  /** The least seconds a ball is in the air. */
  hang?: number;
  /** At the snap, where the deep men are headed: up this long, for men headed this deep, gold with this much room. */
  ghosts?: { secs: number; deep: number; room: number };
  /** Added to the odds his ball is caught. `at` = seconds into the down that it left (or would leave now). */
  throwOdds?: (x: { depth: number; deep: boolean; at: number }, ctx: Ctx) => number;
  /** Added to his man's edge going up for it. */
  jump?: number;
  /** Added to what each second defender under a deep one costs. */
  crowd?: number;
  /** Times the seconds in the air that the odds hold against a long ball (under 1 = it is meant to hang). */
  trust?: number;
  /** Times the speed of the man who caught his ball, `runT` seconds into his run. */
  stride?: (runT: number) => number;
  /** Seconds longer his blockers hold the rush. */
  hold?: number;
  /** A rusher in his face doesn't spoil his aim. */
  calm?: boolean;
  /** The odds the first rusher to reach him misses (once a down). */
  slip?: number;
  /** A throw no longer than `deep` yards is this much faster, and they break on it this much later (times both). */
  short?: { deep: number; speed: number; late: number };
  /** Times the miss of a ball he drags to his man himself. Tapped throws are as ever. */
  aimed?: number;
  /** Dragging off his man's name puts the ball up to this many yards to that side of him. */
  place?: number;
  /** A tap on a man before the snap changes his route: go, cut in, as drawn. One man at a time. */
  reroute?: boolean;
  /** Once he is this many yards wide of where he started, his men leave their routes for open grass. */
  script?: number;

  // --- his route and his catch (asked of the receiver)
  /** The head fake: how likely the man on him leans, how long and how far, and the speed he keeps. */
  fake?: (
    x: { chance: number; time: number; far: number; keep: number },
    ctx: Ctx,
  ) => { chance: number; time: number; far: number; keep: number };
  /** What a cut is worth against the man on him. */
  cut?: (worth: number, ctx: Ctx) => number;
  /** The ball arriving (or about to leave): how near a defender counts, how many more are under it, and his edge in the air. `pressed` = his catch press, null when none. */
  catching?: (
    x: { reach: number; help: number; jump: number; depth: number; pressed: number | null },
    ctx: Ctx,
  ) => { reach: number; help: number; jump: number };
  /** The most a ball with a man on it is ever caught (sim.ts COVERED), by how many are there and how he pressed. */
  most?: (most: number, x: { men: number; pressed: number | null }, ctx: Ctx) => number;
  /** How far off his hands the ball counts as being. */
  miss?: (off: number, ctx: Ctx) => number;
  /** So many yards past the sideline a ball still comes down in his hands with his feet inside. */
  edge?: number;
  /** The speed he keeps at the catch (times what he had). */
  kept?: (keep: number, ctx: Ctx) => number;
  /** Seconds coming down with it before he can be hit or run. */
  down?: (secs: number, ctx: Ctx) => number;

  // --- with the ball in his hands (asked of the runner)
  /** A move as he makes it: how long until the next, and what it is worth. */
  move?: (
    x: { kind: Move; tired: number; wait: number; worth: number },
    ctx: Ctx,
  ) => { wait: number; worth: number };
  /** Whether this move can beat this tackler: 0 no, 1 helps, 2 the right one. */
  fits?: (
    fits: 0 | 1 | 2,
    x: { move: Move | null; how: How; timed: boolean },
    ctx: Ctx,
  ) => 0 | 1 | 2;
  /** The odds he is brought down, before they are held to their limits. */
  tackle?: (
    p: number,
    x: { move: Move | null; fits: number; how: How; timed: boolean },
    ctx: Ctx,
  ) => number;
  /** He got away: how long the beaten man is out, what he keeps of his speed, how long he stumbles. */
  beaten?: (
    x: { stun: number; keep: number; stumble: number; move: Move | null; clean: boolean },
    ctx: Ctx,
  ) => { stun: number; keep: number; stumble: number };
  /** The odds the ball comes out. */
  fumble?: (chance: number, ctx: Ctx) => number;
  /** His top speed and how hard he cuts, this step. */
  run?: (x: { sp: number; accel: number }, ctx: Ctx) => { sp: number; accel: number };
  /** The lane: seconds into the down from which it shows, and whether it shows before he has the ball. */
  lane?: { after?: (secs: number) => number; early?: boolean };

  // --- on defense (asked of the defender)
  /** The odds he brings his man down. */
  hit?: (p: number, ctx: Ctx) => number;
  /** Seconds before he reacts to the ball. */
  react?: (secs: number, ctx: Ctx) => number;
}
