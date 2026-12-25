/**
 * Which of the quarterback's own moves is shown (pack nfl-quarterback). Arcade only. As football-moves3.ts: it goes by what the game
 * has already decided and by picks both phones in an online game make alike. It changes no throw, no dodge and no time: the ball
 * leaves his hand when it always did. Null = what football-moves.ts has.
 */
import { arcadeFootball } from "../athlete/football-set";
import { ready } from "../athlete/packs";
import { choose, type Choice, type Man } from "./football-moves";

/** Both hands are on it (or it is in his throwing hand: PALM) all through these: the stage must not tuck it under his arm. */
export const CRADLE = new Set(["qbDodgeL", "qbDodgeR", "qbDuck", "qbStepUp", "qbSpinOut", "qbPumpShort", "qbPumpBig", "qbLookL", "qbLookR", "qbSnapHigh", "qbFakeHide"]);
export const PALM = new Set(["qbPumpBig", "qbFakeHide"]);
/** Knocked off his spot as he throws: he goes over the grass by himself. */
export const DRIVEN = new Set(["thHit", "thHitSide"]);

export interface Pass {
  kind: string;
  /** Yards in the air; how fast he goes to his right (− left) and back; the nearest rusher in yards, and whether that one is to his side. */
  far: number;
  across: number;
  back: number;
  heat: number;
  beside: boolean;
  /** Which way the ball goes from him, radians from straight ahead (+ = right). */
  way: number;
}
/** How he throws it. `set` = a throwing motion he owns: that one stays. */
export function passOf(m: Man, when: number, last: string | undefined, set: string | undefined, p: Pass): string | null {
  if (!arcadeFootball() || set !== undefined) return null;
  const pick = (of: readonly Choice[]) => ready(choose(of, m.seed, when, last), "nfl");
  if (p.kind === "away") return pick([["thAway", 0.6], ["thAwayHigh", 1]]);
  if (Math.abs(p.across) > 3) return p.across > 0 ? pick([["thRunR", 0.7], ["thRunFlick", p.far > 24 ? 0 : 1]]) : pick([["thRunL", 0.7], ["thRunWhip", 1]]);
  const soft = p.kind === "lob" || p.kind === "touch";
  // A man on him: he is hit as it goes, or gets it out from under him.
  if (p.heat < 1.5) return !soft && p.far < 9 ? pick([["thShovel", 1], ["thHit", 0.4]]) : pick([[p.beside ? "thHitSide" : "thHit", 1]]);
  if (p.back > 0.8) return pick([["thBack", 1]]);
  if (p.heat < 2.6) return pick([["thBack", 0.6], ["thJump", p.far > 8 ? 0.8 : 0], ["thShovel", !soft && p.far < 9 ? 1 : 0], ["thSide", soft ? 0 : 0.7], ["thQuick", soft ? 0 : 0.5]]);
  if (soft) return p.far > 24 ? pick([["thLob", 1], ["thDeep", 0.6]]) : pick([["thFloat", 1], ["thTouch", 0.8], ["thLob", p.far > 15 ? 0.5 : 0]]);
  if (p.far > 28) return pick([["thDeep", 1], ["thBullet", 0.4]]);
  // (He can only look the other way if he throws to his right.)
  return pick([["thBullet", p.far > 10 ? 1.2 : 0.4], ["thOver", 0.8], ["thQuick", p.far < 12 ? 1 : 0.2], ["thNoLook", p.way > 0.35 && p.far < 18 ? 0.5 : 0], ["thJump", 0.12]]);
}

/** Which way he slips him on the field (1 = right). On the far phone of an online game (`told` null) it goes by the rule sim.ts has. */
export const dodgeWay = (told: number | null, vx: number, fromMe: number | null, fromMiddle: number): number =>
  told ?? (Math.abs(vx) > 2 ? Math.sign(vx) : fromMe !== null && Math.abs(fromMe) > 0.3 ? -Math.sign(fromMe) : fromMiddle > 0 ? -1 : 1);
/** Slipping a man, `left` as he sees it. He has a third of a second, so it is the one that reads at once; now and then he ducks as he goes. */
export function dodgeOf(m: Man, when: number, last: string | undefined, left: boolean): { id: string; flip: boolean } {
  const id = choose([[left ? "qbDodgeL" : "qbDodgeR", 1], ["qbDuck", 0.4], ["qbSpinOut", 0.15 + Math.max(0, m.agi - 78) * 0.03]], m.seed, when, last);
  // (Drawn going to his left, and to his right.)
  return { id: ready(id, "nfl"), flip: id === "qbDuck" ? !left : id === "qbSpinOut" && left };
}
/** The rusher he slipped. `clean` = pressed right as he came. */
export const whiffOf = (m: Man, when: number, clean: boolean) => ready(clean ? choose([["whQb", 1], ["whQbLow", 1]], m.seed, when) : "whQb", "nfl");

/** How far off his real spot a beaten rusher is drawn, yards: from (dx, dy) off the quarterback out to his side and a step behind him, and home again. */
export function pastHim(dx: number, dy: number, through: number, right: boolean): [number, number] {
  // (The side he did not go to, unless the man is plainly on the other.)
  const side = Math.abs(dx) > 0.3 ? Math.sign(dx) : right ? 1 : -1;
  const u = Math.max(0, Math.min(1, through / 0.4)) * Math.max(0, Math.min(1, (0.98 - through) / 0.2));
  const k = u * u * (3 - 2 * u);
  // (Round him, not through him: out first, then by.)
  return [(side * Math.max(1.7, Math.abs(dx)) - dx) * Math.min(1, k * 1.6), (-0.7 - dy) * k];
}

/** He had it lined up for `long` seconds and didn't let go. */
export const pumpOf = (long: number): string | null => (!arcadeFootball() || long < 0.22 ? null : ready(long > 0.7 ? "qbPumpBig" : "qbPumpShort", "nfl"));
/** His eyes leave one man for another: the angles are from straight ahead, + = to his right. */
export const lookOf = (from: number, to: number): string | null => (!arcadeFootball() || Math.abs(to - from) < 0.5 ? null : ready(from < to ? "qbLookL" : "qbLookR", "nfl"));

export type Pocket = "easy" | "hot";
/** Up between two of them: `ahead` = how fast he goes toward the line, yards a second. */
export const stepOf = (at: Pocket, ahead: number): string | null => (!arcadeFootball() || at !== "hot" || ahead < 2.2 ? null : ready("qbStepUp", "nfl"));
export const pocketOf = (heat: number, was?: Pocket): Pocket => (heat < (was === "hot" ? 4 : 2.8) ? "hot" : "easy");
/** How he stands in there with it. The same one all down long, unless they are on top of him. */
export function holdOf(m: Man, when: number, at: Pocket): string {
  return ready(at === "hot" ? "pkTight" : choose([["pkHold1", 0.8], ["pkHold2", 0.8], ["pkBounce", 1], ["pkCalm", 0.9]], m.seed, when), "nfl");
}
/** How he drops back, by the core stride it stands in for. */
export const dropOf = (m: Man, when: number, at: Pocket): Readonly<Record<string, string>> => ({ goBack: ready(at === "hot" ? "dpQuick" : choose([["dpDeep", 1], ["dpQuick", 0.6]], m.seed, when), "nfl") });

export const snapOf = (m: Man, when: number) => (arcadeFootball() ? ready(choose([["qbSnap", 1], ["qbSnapHigh", 0.45]], m.seed, when), "nfl") : "qbSnap");
export const fakeOf = (m: Man, when: number) => (arcadeFootball() ? ready(choose([["qbHand", 0.7], ["qbFakeHide", 1]], m.seed, when), "nfl") : "qbHand");
export const slideOf = (m: Man, when: number, last?: string) => (arcadeFootball() ? ready(choose([["slide", 0.8], ["slideTuck", 1]], m.seed, when, last), "nfl") : "slide");
