/**
 * Arcade basketball, the right thumb: what a swipe or a tap means for whoever he is right now. Only that: it presses the same pad the
 * buttons do (practice.tsx `Pad`), so nothing here can do more than a button could. How a touch becomes a word is football's
 * swipe.ts. Tests: thumb.test.ts.
 *
 *   with the ball     sideways: crossover, between the legs or behind the back, that way     up: burst, then an in and out
 *                     down: step back, then a hesitation     circle: spin     tap: pass (the man under the thumb, or where the stick points)
 *                     all alone on his way in: a circle throws it off the glass to himself; the other swipes do nothing there
 *   off the ball      (career) tap: call for it     down: set a screen     any other swipe: cut
 *   on offense        (career) held still: a teammate comes and sets him a screen, with the ball or without it
 *   on defense        with the arrow showing, a swipe goes just the way the thumb did: along it cuts him off
 *                     no arrow: sideways slides him     up: jump     tap: steal, or take over one of your own men
 */
import { cueFor } from "@/lib/rebuild/nba/play/arcade";
import { CT } from "@/lib/rebuild/nba/play/court";
import { canGlass } from "@/lib/rebuild/nba/play/stunts";
import { MOVES, type Ent, type HoopSim, type MoveKind } from "@/lib/rebuild/nba/play/sim";
import type { Swipe } from "../../gameday/swipe";

export type Role = "ball" | "off" | "def" | "";
export type Act =
  | { k: "move"; kind: MoveKind; /** Which way on the screen; null = the way the stick has him going. */ way: [number, number] | null }
  | { k: "pass"; to: number }
  | { k: "call" }
  | { k: "cut" }
  | { k: "screen" }
  | { k: "slide"; way: [number, number] }
  | { k: "steal" }
  | { k: "take"; i: number }
  | { k: "jump" };

/** How near a tap has to be to a man, in pixels: generous to a teammate you throw to, tight for a man you would switch to instead of reaching. */
export const REACH = { pass: 64, take: 34, clear: 52 };
/**
 * How long a sideways swipe pushes him that way on defense (steps of a sixtieth): a moment, and on until the move it answers is over,
 * because that is when the game looks at which way he was going. Never longer than `most`.
 */
export const SLIDE = { least: 18, most: 36 };
export const slideOver = (s: HoopSim, since: number) => s.n - since >= SLIDE.most || (s.n - since >= SLIDE.least && s.arc?.tell?.k !== "move");

/**
 * Career, off the ball: a cut goes to the rim by itself while the other thumb is off the stick (the game only calls it, and he stood
 * there). The way to go now, on the floor, or null when it is over: he got there, the ball found him, or the thumb has him again.
 */
export function cutWay(s: HoopSim, me: Ent, since: number, steered: boolean): [number, number] | null {
  // (A press reaches the game a step or two later.)
  if (steered || s.phase !== "live" || me.side !== 0 || (s.ball.state === "held" && s.ball.holder === me.i) || (me.cut <= 0 && s.n - since > 5)) return null;
  const [dx, dy] = [CT.rimX - me.x, CT.rimY - me.y];
  const d = Math.hypot(dx, dy);
  return d < 3 ? null : [dx / d, dy / d];
}

const WAY: Record<"left" | "right" | "up" | "down", [number, number]> = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };

export function roleOf(s: HoopSim, me: Ent, career: boolean): Role {
  if (s.phase === "ft") return "";
  if (me.side === 1) return "def";
  if (s.ball.state === "held" && s.ball.holder === me.i) return "ball";
  // (After a basket, before anybody has it: a tap throws it in.)
  if (s.arc?.out && !career) return "ball";
  return career && !s.loose() ? "off" : "";
}

/** The man under a tap. `at` = where a man's chest is on the screen. */
export function manAt(men: Iterable<Ent>, at: (e: Ent) => [number, number] | null, x: number, y: number, reach: number): Ent | null {
  let [best, near]: [Ent | null, number] = [null, reach];
  for (const m of men) {
    const p = at(m);
    const d = p ? Math.hypot(p[0] - x, p[1] - y) : Infinity;
    if (d < near) [best, near] = [m, d];
  }
  return best;
}

/** Held still this long (ms) it is a hold, and never was a tap (swipe.ts lets go of those sooner). `slip` = how far a thumb at rest may wander. */
export const HOLD = { ms: 380, slip: 10 };
/** Career: does a hold mean anything for him now? */
export const holds = (role: Role, career: boolean) => career && (role === "ball" || role === "off");

/** What he did last, while another move still strings onto it. */
const lastMove = (e: Ent): MoveKind | undefined => (e.since2 < 75 ? MOVES[e.mk] : undefined);

export function actFor(w: Swipe, role: Role, s: HoopSim, me: Ent, at: (e: Ent) => [number, number] | null, x: number, y: number, /** Career: he plays one man. */ career = false, /** The way the thumb really went (any length). */ went?: [number, number]): Act | null {
  if (role === "ball") {
    const last = lastMove(me);
    const quick = Math.hypot(me.vx, me.vy);
    if (w === "tap") return { k: "pass", to: manAt(s.side(0).filter((m) => m !== me), at, x, y, REACH.pass)?.i ?? -1 };
    if (s.ball.holder !== me.i) return null;
    // The game reads any dribble move here as the throw off the glass, and a man who only wanted to go faster would lose the ball.
    if (s.arc?.rules.stunts && canGlass(s, me)) return w === "spin" ? { k: "move", kind: "spin", way: null } : null;
    if (w === "spin") return { k: "move", kind: "spin", way: null };
    // (Nobody throws the same one twice in a row, so a second swipe the same way is the next one in the string.)
    const kind: MoveKind = w === "up" ? (last === "burst" || quick > 9 ? "inout" : "burst") : w === "down" ? (last === "back" ? "hesi" : "back") : last === "cross" ? "between" : last === "between" || quick > 8 ? "behind" : "cross";
    return { k: "move", kind, way: WAY[w] };
  }
  if (role === "off") return w === "tap" ? { k: "call" } : w === "down" ? { k: "screen" } : { k: "cut" };
  if (role === "def") {
    const m = went ? Math.hypot(...went) : 0;
    const way = (d: "left" | "right" | "up" | "down"): [number, number] => (went && m > 1 ? [went[0] / m, went[1] / m] : WAY[d]);
    // He is going, and nobody has shot anything: whatever way the swipe is, it is a way to go.
    if (w !== "tap" && w !== "spin" && cueFor(s, me).go) return { k: "slide", way: way(w) };
    if (w === "left" || w === "right") return { k: "slide", way: way(w) };
    if (w === "up") return { k: "jump" };
    if (w !== "tap") return null;
    const own = career ? null : manAt(s.side(1).filter((m) => m !== me), at, x, y, REACH.take);
    const h = s.handler();
    const ball = h ? at(h) : null;
    // A tap by the ball is a reach for it, whoever is standing there.
    return own && !(ball && Math.hypot(ball[0] - x, ball[1] - y) < REACH.clear) ? { k: "take", i: own.i } : { k: "steal" };
  }
  return null;
}

/** Career only, under the others. */
export const HOLD_HINT = "Hold: get a screen";
/** The few words for the first times. */
export const HINT: Record<Exclude<Role, "">, readonly string[]> = {
  ball: ["↔ Crossover · ↑ Burst · ↓ Step back", "⟳ Spin · Tap a man: pass"],
  off: ["Tap: call for it", "↑ Cut · ↓ Set a screen"],
  def: ["Swipe with the arrow: cut him off", "Tap: steal · ↑ Block", "Green: it's coming · Gold: now"],
};
