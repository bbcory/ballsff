/**
 * Arcade basketball, the right thumb: what a swipe or a tap means for whoever he is right now. Only that: it presses the same pad the
 * buttons do (practice.tsx `Pad`), so nothing here can do more than a button could. How a touch becomes a word is football's
 * swipe.ts. Tests: thumb.test.ts.
 *
 *   with the ball     sideways: crossover, between the legs or behind the back, that way     down: step back, then a hesitation
 *                     up: attack. He goes at the basket: round his man if he is in the way (a spin), else a burst, then an in and out
 *                     tap: pass, to the man under the thumb or the nearest one if it is a little off; on empty floor to the man with the ring
 *                     (a circle is a spin too, for those who know it)
 *                     all alone on his way in any swipe is the best finish he has; a circle throws it off the glass
 *   nobody has it     a swipe goes up for the rebound; with the ball on its way to him it waits for the catch
 *   off the ball      (career, Park) tap: call for it     any swipe: cut     the SCREEN button: he sets one
 *   on defense        with the arrow showing, a swipe goes just the way the thumb did: along it cuts him off
 *                     no arrow: sideways slides him     up: jump     tap: steal, or take over one of your own men
 * What teaches it: teach.ts and thumb-help.tsx. The MOVE button's flicks are the same three (`moveFor`).
 */
import { cueFor, onFire } from "@/lib/rebuild/nba/play/arcade";
import { CT } from "@/lib/rebuild/nba/play/court";
import { circles } from "@/lib/rebuild/nba/play/glass";
import { canGlass } from "@/lib/rebuild/nba/play/stunts";
import { MOVES, type Ent, type HoopSim, type MoveKind } from "@/lib/rebuild/nba/play/sim";
import type { Swipe } from "../../gameday/swipe";

export type Role = "ball" | "off" | "def" | "";
export type Act =
  | { k: "move"; kind: MoveKind; /** Which way on the screen; null = the way the stick has him going. */ way: [number, number] | null; /** At the basket, wherever that is on the screen. */ rim?: true }
  | { k: "pass"; to: number }
  | { k: "call" }
  | { k: "cut" }
  | { k: "slide"; way: [number, number] }
  | { k: "steal" }
  | { k: "take"; i: number }
  | { k: "jump" }
  /** All alone on his way in: he goes up when he is there, and it is let go in time (`finishing`). */
  | { k: "finish" }
  /** A ball off the rim: he goes up for it. */
  | { k: "board" };

/** How near a tap has to be to a man, in pixels: generous to a teammate you throw to (the nearest one gets it), tight for a man you would switch to instead of reaching. */
export const REACH = { pass: 110, take: 34, clear: 52 };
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

/** Alone on his way in, still further out than the throw off the glass goes: a circle now is for when he is near enough. */
export function glassSoon(s: HoopSim, me: Ent): boolean {
  if (!s.arc?.rules.stunts || s.phase !== "live" || s.ball.state !== "held" || s.ball.holder !== me.i || me.act !== "idle" || s.park?.check || s.park?.clear === false || circles(s, me)) return false;
  const rim = Math.hypot(me.x - CT.rimX, me.y - CT.rimY);
  if (rim < 14 || rim > 36 || s.toward(me) < 0.6) return false;
  // (Park, on fire: only somebody right in front of him is in the way.)
  if (s.park && onFire(s, me.team)) return !walled(s, me);
  // (Nobody between him and it, or near enough to get there first.)
  return !s.side(1).some((d) => !d.down && d.stun <= 0 && Math.hypot(d.x - CT.rimX, d.y - CT.rimY) < rim + 0.5);
}
/** The ball is on its way to him: what he swipes now is for when he has it. */
export const coming = (s: HoopSim, me: Ent) => me.side === 0 && s.phase === "live" && s.ball.state === "pass" && s.ball.to === me.i;

/** How long a press that can't be done yet is kept (milliseconds): a move made in the middle of another (a quarter of a second; the fourth in a string a bit over half), a move or a shot with the ball still on its way to him. */
export const KEEP = { move: 700, coming: 600 };
/**
 * Can he do this move right now, or is he still in the last one? (The game's own rule, HoopSim.doMove. It used to throw the second swipe away.)
 * Two people against each other: always yes, the move is sent as it is made. There it may turn the first one into another, and the far phone
 * isn't told how long he needs.
 */
export const canMove = (s: HoopSim, me: Ent, kind?: MoveKind): boolean =>
  !s.arc || (s.human[0] && s.human[1]) || me.act !== "idle" || (me.mv <= 0 && (me.cd <= 0 || (me.cd <= 30 && (!kind || kind !== lastMove(me)) && me.combo < 3)));
/** SHOOT with the ball on its way to him is for when he has it. (Up there for a lob it is the finish itself, and two phones send it as it is.) */
export const tooSoon = (s: HoopSim, me: Ent): boolean => !!s.arc && !(s.human[0] && s.human[1]) && coming(s, me) && !s.ball.lob;

/** What he did last, while another move still strings onto it. */
const lastMove = (e: Ent): MoveKind | undefined => (e.since2 < 75 ? MOVES[e.mk] : undefined);

/** Somebody is in his way to the basket: right up on him, on that side, and on his feet. */
export function walled(s: HoopSim, me: Ent): boolean {
  const d = s.ents[me.man];
  if (!d || d.side === me.side || d.stun > 0 || d.down) return false;
  const [dx, dy, rx, ry] = [d.x - me.x, d.y - me.y, CT.rimX - me.x, CT.rimY - me.y];
  const near = Math.hypot(dx, dy);
  return near < 4.4 && dx * rx + dy * ry > 0.4 * near * Math.hypot(rx, ry);
}
/** On his way to that finish: "up" = press SHOOT now, "go" = let it go now, "wait" = not yet, null = it is over, or somebody got back. */
export function finishing(s: HoopSim, me: Ent, since: number, pressed: boolean): "up" | "go" | "wait" | null {
  const sh = me.shot;
  // (A dunk lets itself go at the top.)
  if (pressed) return sh ? (sh.auto || sh.rel >= 0 ? null : sh.t >= sh.ideal ? "go" : "wait") : s.n - since > 6 ? null : "wait";
  if (s.phase !== "live" || s.ball.state !== "held" || s.ball.holder !== me.i || me.act !== "idle" || s.n - since > 90) return null;
  const rim = Math.hypot(me.x - CT.rimX, me.y - CT.rimY);
  // (Somebody is in the way after all: it is his again.)
  if (walled(s, me)) return null;
  return rim < 10 && s.peek(me).kind !== "jumper" ? "up" : "wait";
}
/** A swipe (or a flick of the MOVE button) with the ball. */
export function moveFor(w: Exclude<Swipe, "tap">, s: HoopSim, me: Ent): Extract<Act, { k: "move" | "finish" }> {
  const last = lastMove(me);
  const quick = Math.hypot(me.vx, me.vy);
  // The game reads any dribble move here as the throw off the glass, and a man who only wanted to go faster would lose the ball.
  if (s.arc?.rules.stunts && canGlass(s, me)) return w === "spin" ? { k: "move", kind: "spin", way: null } : { k: "finish" };
  if (w === "spin") return { k: "move", kind: "spin", way: null };
  if (w === "up") return { k: "move", kind: last !== "spin" && walled(s, me) ? "spin" : last === "burst" || quick > 9 ? "inout" : "burst", way: null, rim: true };
  // (Nobody throws the same one twice in a row, so a second swipe the same way is the next one in the string.)
  const kind: MoveKind = w === "down" ? (last === "back" ? "hesi" : "back") : last === "cross" ? "between" : last === "between" || quick > 8 ? "behind" : "cross";
  return { k: "move", kind, way: WAY[w] };
}
/** A small SCREEN button: with the ball, a teammate near enough to come and set one; without it (career), he goes and sets it. */
export function canScreen(s: HoopSim, me: Ent, role: Role): boolean {
  if (s.phase !== "live" || me.side !== 0 || s.park?.check) return false;
  if (role === "off") return s.ball.state === "held" && Math.hypot(me.x - CT.rimX, me.y - CT.rimY) < 36;
  if (role !== "ball" || s.ball.state !== "held" || s.ball.holder !== me.i || me.act !== "idle" || s.play === "pnr") return false;
  const rim = Math.hypot(me.x - CT.rimX, me.y - CT.rimY);
  return rim > 12 && rim < 34 && s.side(0).some((m) => m !== me && Math.hypot(m.x - me.x, m.y - me.y) < 26);
}

export function actFor(w: Swipe, role: Role, s: HoopSim, me: Ent, at: (e: Ent) => [number, number] | null, x: number, y: number, /** Career: he plays one man. */ career = false, /** The way the thumb really went (any length). */ went?: [number, number]): Act | null {
  if (role === "ball") {
    if (w === "tap") return { k: "pass", to: manAt(s.side(0).filter((m) => m !== me), at, x, y, REACH.pass)?.i ?? -1 };
    return s.ball.holder === me.i ? moveFor(w, s, me) : null;
  }
  // A ball off the rim is anybody's: a swipe is a jump for it.
  if (role !== "def" && w !== "tap" && s.phase === "live" && s.loose()) return { k: "board" };
  if (role === "off") return w === "tap" ? { k: "call" } : { k: "cut" };
  if (role === "def") {
    const m = went ? Math.hypot(...went) : 0;
    const way = (d: "left" | "right" | "up" | "down"): [number, number] => (went && m > 1 ? [went[0] / m, went[1] / m] : WAY[d]);
    // He is going, and nobody has shot anything: whatever way the swipe is, it is a way to go.
    if (w !== "tap" && w !== "spin" && cueFor(s, me).go) return { k: "slide", way: way(w) };
    if (w === "left" || w === "right") return { k: "slide", way: way(w) };
    if (w === "up") return { k: "jump" };
    if (w === "down") return { k: "slide", way: way(w) };
    const own = career ? null : manAt(s.side(1).filter((m) => m !== me), at, x, y, REACH.take);
    const h = s.handler();
    const ball = h ? at(h) : null;
    // A tap by the ball is a reach for it, whoever is standing there.
    return own && !(ball && Math.hypot(ball[0] - x, ball[1] - y) < REACH.clear) ? { k: "take", i: own.i } : { k: "steal" };
  }
  return null;
}
