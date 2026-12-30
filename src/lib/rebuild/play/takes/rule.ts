/**
 * What a takeover's own rule may change in a down. sim.ts asks at these fixed places and nowhere else; a hook left out means the game
 * as it is. One file a position (qb, rb, rec, def), so several hands can work at once.
 *
 * For every hook: no dice of its own (change a number that is rolled for anyway), nothing certain, no new buttons. A rule may keep
 * what it needs between hooks in `ctx.sim.takeMemo`, and tell the screen and the sounds what happened with `ctx.sim.takeSaid`.
 */
import type { Move, How } from "../arcade";
import type { Ent, PlayResult, PlaySim, ThrowKind } from "../sim";

export interface Ctx {
  sim: PlaySim;
  /** The man whose takeover it is. */
  me: Ent;
}

export interface TakeRule {
  /** It is instead of what this takeover was before: the badges that counted twice while it was on don't any more (session.ts `make`). */
  instead?: true;
  // --- how long it stays on (any position; the session asks when a down is over)
  /**
   * The one moment it is for (his pick, a ball knocked loose, a catch at the sideline). With it left out a takeover is on for its usual downs. With it: if the moment hasn't come by then
   * it stays on until it has, once, and at most for twice the usual downs (`STAYS`).
   */
  moment?: (r: PlayResult, ctx: Ctx) => boolean;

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
  /** The same for a break of the route as drawn, that he runs without a press. */
  breaks?: (worth: number, ctx: Ctx) => number;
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
  /** The same past the back of the end zone. */
  back?: number;
  /** Where the passer puts a ball that is meant for him (yards across, and from the line of scrimmage). */
  puts?: (x: number, y: number, ctx: Ctx) => [number, number];
  /** Nobody who presses him gets a hand on him at the snap; the one who tried is this late (seconds). */
  loose?: number;
  /** Caught (CATCH) no farther short of the marker than this, he falls past it and is down. */
  past?: number;
  /** Caught with his toes in, nearer than this (yards) to the sideline or the back line. */
  toes?: { side?: number; back?: number };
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
  /** Held by one man alone, he drags him on while he keeps pushing forward: how fast (yards a second), how long before he goes down if he doesn't, how long pushing alone carries him, how much a tap or a swipe adds and the longest it can last (seconds), and how near a second man ends it (yards). */
  drags?: { speed: number; grace: number; push: number; tap: number; most: number; second: number };
  /** The odds the ball comes out. */
  fumble?: (chance: number, ctx: Ctx) => number;
  /** His top speed and how hard he cuts, this step. */
  run?: (x: { sp: number; accel: number }, ctx: Ctx) => { sp: number; accel: number };
  /** The lane: seconds into the down from which it shows, and whether it shows before he has the ball. */
  lane?: { after?: (secs: number) => number; early?: boolean; /** How far on he sees (seconds; else sight.ts GLANCE). */ sees?: number; /** Still lit so many yards past the line, and so many seconds into the run (else sight.ts LANE_ENDS). */ far?: readonly [yards: number, secs: number] };

  /** Ghosts of the men about to get to him: where each will be in so many seconds if he just keeps running, no farther off than this, so many of them. */
  hunters?: { secs: number; far: number; men: number };
  /** The quarterback looks to him the moment he calls, and gives him the ball with a man on him too. */
  answers?: boolean;

  // --- his block (asked of the man who throws it)
  /** The odds that the man he got to ends up on his back. `fit` = how clean he got to him (0 to 2). */
  flat?: (odds: number, x: { fit: number }, ctx: Ctx) => number;
  /** On a throw to him no deeper than this (yards), so many linemen leave with the ball and run this far ahead of him, this much faster than they do, for so long after the throw (seconds). */
  escort?: { deep: number; men: number; ahead: number; speed: number; secs: number };
  /** Another free man this near the one he blocks (yards) is held up as well, so long (seconds). */
  wide?: { yards: number; secs: number };

  // --- on defense (asked of the defender)
  /** The odds he brings his man down. */
  hit?: (p: number, ctx: Ctx) => number;
  /** Seconds before he reacts to the ball. */
  react?: (secs: number, ctx: Ctx) => number;
  /** A swipe at his blocker: `move` 0 bull, 1 inside, 2 speed; `right` = it was the answer to how he is set. What it takes off his block (seconds) and how long until the next. */
  swipe?: (x: { move: number; right: boolean; run: boolean; gain: number; wait: number }, ctx: Ctx) => { gain: number; wait: number };
  /** How long the bull pushes (times), and how hard (times). */
  bull?: { long: number; hard: number };
  /** Seconds that a blocker who picks him up on his way in holds him. 0 = he doesn't get hold of him. */
  picked?: (secs: number, ctx: Ctx) => number;
  /** His speed after somebody (times). */
  chase?: (times: number, ctx: Ctx) => number;
  /** Yards added to how far he reaches for the man with the ball. */
  reach?: (runner: Ent, ctx: Ctx) => number;
  /** Seconds on the ground after a dive that got nobody. */
  up?: (secs: number, ctx: Ctx) => number;
  /** A lineman who may be dragged off the line before the snap: standing this deep (yards) he drops into coverage and doesn't rush. */
  drops?: number;
  /** Before the snap he picks the receiver he covers (a tap on the man, sim.ts `travel`); without a tap it is their best one. */
  travels?: boolean;
  /** The quarterback can't step up into the room in front of him. */
  walls?: (ctx: Ctx) => boolean;
  /** The quarterback doesn't count him when he looks who is open. */
  unseen?: (ctx: Ctx) => boolean;
  /** His JUMP is on a ball to anybody this near the man he jumped (yards). */
  jumps?: number;
  /** His JUMP itself: times how long he breaks, and times how fast. */
  leap?: { long: number; fast: number };
  /** Standing this near a receiver at the snap (`from`, yards), man coverage or not: the odds that he gets his hands on him, how long that costs the man (seconds), how far aside it sends him (yards a second), and what it costs himself if he misses. */
  jam?: { from: number; odds: number; slow: number; aside: number; miss: number };
  /** The odds (0 to 1) that the computer's passer looks past his man, as long as the man isn't wide open. */
  hides?: number;
  /** Times his speed at a ball in the air. */
  closes?: number;
  /** Yards more that his SWAT or PICK reaches; and what a miss costs him (seconds on the ground). */
  stretch?: { yards: number; miss: number };
  /** Off the odds of the catch when he goes for the SWAT there; and just for being near a deep ball. */
  rips?: number;
  scares?: { deep: number; near: number; odds: number };
  /** The odds that the ball comes out when he brings the man down. `wrap`, `hit` = what he pressed. */
  jars?: (odds: number, x: { wrap: boolean; hit: boolean; big: boolean }, ctx: Ctx) => number;
  /** The same as he gets to the passer. */
  jarsPasser?: number;
  /** This near the quarterback (yards) as the ball leaves, unblocked: his throw is off so much more (times). */
  rattles?: { near: number; off: number };
  /** After his pick his own men are blockers: seconds longer that the others need to get going. */
  convoy?: number;
  /** On a run nobody comes out to block him. */
  alone?: boolean;
  /** Times how fast he gets to full speed, on the stick. */
  quick?: number;
  /** Once the ball is snapped: his top speed and how fast he gets there. */
  starts?: (x: { top: number; accel: number }, ctx: Ctx) => { top: number; accel: number };
}

/** Times the usual downs that a takeover with a `moment` can last while it waits for it. */
export const STAYS = 2;
/** Downs left after this one. `used` = downs it has been on, this one counted; `usual` = its usual length; `came` = its moment has come since it was lit. */
export const downsLeft = (left: number, used: number, usual: number, waits: boolean, came: boolean): number =>
  left > 1 ? left - 1 : waits && !came && used < usual * STAYS ? 1 : 0;
/** Moments several of them share. */
export const PICKED: NonNullable<TakeRule["moment"]> = (r, { me }) => r.kind === "int" && r.by === me.id;
/** (Whoever fell on it: he knocked it out.) */
export const KNOCKED_LOOSE: NonNullable<TakeRule["moment"]> = (r, { me, sim }) => r.by === me.id && (r.kind === "fum" || sim.events.includes("fumble") || /^Fumbled/.test(r.note));
