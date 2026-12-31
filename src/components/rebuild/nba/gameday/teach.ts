/**
 * Arcade basketball: what the right thumb still has to learn, and what to say about it right now. One thing at a time, at the moment it
 * is some use, until he has done it twice; then never again (Settings can start it over). Pure except for the little store at the bottom.
 */
import { cueFor, onFire } from "@/lib/rebuild/nba/play/arcade";
import { TO_SHOOT } from "@/lib/rebuild/nba/play/career";
import { rimDist } from "@/lib/rebuild/nba/play/court";
import type { Ent, HoopSim, MoveKind } from "@/lib/rebuild/nba/play/sim";
import { circles } from "@/lib/rebuild/nba/play/glass";
import { canGlass } from "@/lib/rebuild/nba/play/stunts";
import { glassSoon, type Act, type Role } from "./thumb";

export type Lesson = "walk" | "shoot" | "guard" | "take" | "attack" | "cross" | "back" | "pass" | "call" | "cut" | "stay" | "steal" | "block" | "glass" | "wall";
/** Four words at the most (but for the two that stay, STAYS), and how the drawn thumb goes. */
export const LESSON: Record<Lesson, { say: string; go: "up" | "side" | "down" | "tap" | "round" }> = {
  walk: { say: "Drag here: walk", go: "side" },
  wall: { say: "Stay between him and the basket. Tap STEAL on gold", go: "side" },
  shoot: { say: "Hold. Let go in the gold", go: "tap" },
  guard: { say: "Drag: stay in front of him", go: "side" },
  take: { say: "When STEAL turns gold, tap it", go: "tap" },
  attack: { say: "Swipe up: attack", go: "up" },
  cross: { say: "Swipe sideways: crossover", go: "side" },
  back: { say: "Swipe down: step back", go: "down" },
  pass: { say: "Tap him: pass", go: "tap" },
  call: { say: "Tap: call for it", go: "tap" },
  cut: { say: "Swipe: cut", go: "up" },
  stay: { say: "Swipe: stay in front", go: "side" },
  steal: { say: "Tap: steal", go: "tap" },
  block: { say: "Swipe up: block", go: "up" },
  glass: { say: "Circle: off the glass", go: "round" },
};
/** Park has one word for one thing: "stay in front of him" is the left thumb's there (guard), so the swipe is called what it does. */
export const sayOf = (k: Lesson, park: boolean): string => (park && k === "stay" ? "Swipe: cut him off" : !park && k === "walk" ? "Slide here to move" : LESSON[k].say);
/** Done this often he knows it. A name of a move shows this often. Shown this often and never done, he doesn't want it. */
export const TEACH = { done: 2, names: 5, most: 10, showMs: 4500, restMs: 5000 };
export type Learned = Record<string, number>;
/** Park, one on one or three on three, somebody's very first game: how he walks and how he shoots. They stand there until he has done it, once is enough, and nothing else is said
 *  before. (Three of three people new to it would have given up over these two: the stick is only seen once it is touched, and SHOOT is held.) */
export const STAYS: readonly Lesson[] = ["walk", "shoot"];
/** The left thumb's: they stand over the stick. */
export const LEFT: readonly Lesson[] = ["walk", "guard", "wall"];
/** Two men on the court: there is nobody to pass to, so nothing may wait until he can. */
const solo = (s: HoopSim) => s.ents.length === 2;
const knows = (l: Learned, k: Lesson) => (l[k] ?? 0) >= (STAYS.includes(k) ? 1 : TEACH.done) || (l[`saw_${k}`] ?? 0) >= TEACH.most;

/** Park, once: his team is on fire and he is alone on his way in. Until he has done it, or been shown it three times. */
export const glassTime = (s: HoopSim, me: Ent, l: Learned): boolean => !!s.park && s.park.clear !== false && onFire(s, me.team) && !l["glass"] && (l["saw_glass"] ?? 0) < 3 && (glassSoon(s, me) || circles(s, me));
/** The ball can be taken from the man who has it, right now: STEAL is gold. */
export const goldSteal = (s: HoopSim, me: Ent): boolean => ((c) => c.steal === 2 && c.what === "strip")(cueFor(s, me));
/** He has seen STEAL gold with the line beside it (or been shown it three times); or he has defended so often, before there were these lines, that he needs none of them.
 *  Until then nothing else is said about defense: "JUMP THE PASS" (STEAL THE PASS by now, as the button says) stood across the picture with it, and both people new to it asked what that wanted. */
export const defends = (l: Learned): boolean => !!l["take"] || (l["saw_take"] ?? 0) >= 3 || (l["steal"] ?? 0) + (l["block"] ?? 0) >= 12 || (l["stay"] ?? 0) >= TEACH.done;
/** Outside Park, how near the basket he has to be before he is told how SHOOT works: as far out as "attack" is said from, so that this always comes before it. */
export const SHOOT_FROM = 30;
/** What everybody has to know before anything else is said, in this order. */
const FIRST: readonly Lesson[] = ["attack", "pass", "cross"];
/** The lesson for this very moment, or null. `mark` = who a tap would go to. (One a possession at the most: thumb-help.tsx.) */
export function lessonFor(s: HoopSim, me: Ent, role: Role, l: Learned, mark: Ent | null, /** Somebody's very first game (lib/rebuild/first-play.ts). */ opening = false): Lesson | null {
  // (Never with the ball in the air, nor in Park while it is being checked.)
  if (s.phase !== "live" || !role || s.ball.state !== "held" || s.park?.check) return null;
  const first = (...ks: (Lesson | false | null)[]) => (ks.find((k) => k && !knows(l, k)) || null) as Lesson | null;
  const alone = solo(s);
  // (In Park with teammates too: whoever only heard "attack" and "pass" there had no basket in his first minute.)
  if (alone || s.park) {
    if (!knows(l, "walk")) return "walk";
    // The first time he defends: what wins, then what to watch for. (Not "tap" in the moment the ball is within reach: that is 0.6 s, gold 0.4, over 30 games;
    // whoever still has to read taps when it is gone, and is told he was early.)
    if (role === "def" && !defends(l)) {
      const h = s.ents[s.ball.holder];
      if (!l["guard"]) return h?.man === me.i ? "guard" : null;
      if (h?.man === me.i && Math.hypot(h.x - me.x, h.y - me.y) < 9) return "take";
    }
    // (Not while he has to take it back: SHOOT is something else then.)
    if (!knows(l, "shoot")) return role === "ball" && s.ball.holder === me.i && me.act === "idle" && s.park?.clear !== false ? "shoot" : null;
  }
  // His very first game: the stick, then SHOOT, and nothing else is said until he has done both.
  if (opening && !alone && !s.park && !knows(l, "shoot")) {
    if (!knows(l, "walk")) return "walk";
    return role === "ball" && s.ball.holder === me.i && me.act === "idle" && rimDist(me.x, me.y) < SHOOT_FROM ? "shoot" : null;
  }
  // A game of five, somebody's first basketball here: the stick before anything (it is only seen once it is touched), and at his first trip on defense
  // one line about that, whatever attack lessons are left.
  if (!alone && !s.park) {
    if (!knows(l, "walk") && !l["shoot"] && !FIRST.some((k) => (l[k] ?? 0) > 0 || (l[`saw_${k}`] ?? 0) > 0)) return "walk";
    if (role === "def" && !defends(l) && !l["wall"] && (l["saw_wall"] ?? 0) < 3) return "wall";
  }
  // A game of five that is his first basketball here (a career game, never Park): SHOOT is held and let go in the gold, and only Park said so.
  // The first time he has the ball within range, before anything else is said; it stands there until he has shot once, as in Park. (Whoever has made a move here before, or been shown one, has shot before: he is not told.)
  if (!alone && !s.park && !knows(l, "shoot") && !FIRST.some((k) => (l[k] ?? 0) > 0 || (l[`saw_${k}`] ?? 0) > 0) && role === "ball" && s.ball.holder === me.i && me.act === "idle" && rimDist(me.x, me.y) < SHOOT_FROM) return "shoot";
  const basics = FIRST.every((k) => (alone && k === "pass") || knows(l, k));
  if (role !== "ball" && !basics) return null;
  if (role === "def") {
    const c = cueFor(s, me);
    // (Park has said "When STEAL turns gold, tap it" by now: not a second time without the gold.)
    return first(!!c.go && "stay", c.big > 0 && "block", c.steal > 0 && !s.park && "steal");
  }
  const rim = rimDist(me.x, me.y);
  if (role === "off") return first(s.openness(me) > 0.1 && "call", rim > 14 && rim < 32 && "cut");
  if (s.ball.holder !== me.i || me.act !== "idle" || canGlass(s, me)) return null;
  const d = s.ents[me.man];
  const near = d ? Math.hypot(d.x - me.x, d.y - me.y) : 99;
  // (The crossover after the other two, the step back after that.)
  const two = knows(l, "attack") && (alone || knows(l, "pass"));
  return first(rim > 10 && rim < 30 && s.post?.e !== me.i && "attack", !!mark && s.openness(mark) > 0.15 && "pass", two && near < 7 && rim > 9 && rim < 30 && "cross", basics && near < 5 && rim > 9 && rim < 27 && "back");
}
/** What he just did, as the lesson it was. */
export function lessonOf(a: Act, role: Role): Lesson | null {
  if (a.k === "move") return a.rim ? "attack" : a.kind === "back" || a.kind === "hesi" ? "back" : a.kind === "spin" ? null : "cross";
  if (a.k === "finish") return "attack";
  if (a.k === "slide") return "stay";
  if (a.k === "jump") return "block";
  if (a.k === "pass") return role === "ball" ? "pass" : null;
  return a.k === "call" || a.k === "cut" || a.k === "steal" ? a.k : null;
}
/** The words by the man after a move. A blow-by and the rest are what the commentators would say; he only has to see that something came of it. */
export const CALLED: Record<MoveKind, string> = { hesi: "Hesitation", cross: "Crossover", burst: "Burst", back: "Step back", between: "Between the legs", behind: "Behind the back", inout: "In and out", spin: "Spin" };

/** The one line about the shot clock, the first time he plays at a level that isn't the pros'. Empty = nothing to say (any more). */
const told = new Set<string>();
export function clockRule(level: "hs" | "college" | "pro" | undefined): string {
  if (!level || level === "pro" || told.has(level)) return "";
  told.add(level);
  const key = `bb-hoop-clock-${level}`;
  try {
    if (localStorage.getItem(key)) return "";
    localStorage.setItem(key, "1");
  } catch {
    return "";
  }
  return `${level === "hs" ? "High school" : "College"}: ${TO_SHOOT[level][0]} seconds to shoot.`;
}

const KEY = "bb-hoop-thumb";
export function readLearned(): Learned {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}") as Learned;
  } catch {
    return {};
  }
}
/** Counts one more, and hands back how often it has been now. */
export function learn(k: string): number {
  const l = readLearned();
  l[k] = (l[k] ?? 0) + 1;
  try {
    localStorage.setItem(KEY, JSON.stringify(l));
  } catch {
    /* private mode */
  }
  return l[k]!;
}
export function startOver() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* private mode */
  }
}
