/**
 * Which catch for which ball (CATCH.md): the rules have settled where on him the ball will be (rebuild/play/contact.ts), and of all the catches there are this finds the
 * ones whose hands are there anyway. What is left between them and the ball is small enough for his body to be brought and his arms to do. Nothing by chance: the same
 * contact after the same catches is always the same one, on every phone. It decides nothing about the ball.
 */
import type { Contact } from "@/lib/rebuild/play/contact";
import { CATCH_AT } from "./football-moves";
import { HANDS_AT } from "./hands-at";

/** The part of a contact that chooses. */
export type Asked = Pick<Contact, "n" | "stance" | "way" | "side" | "at3" | "hands" | "ends" | "foe">;
export interface Chosen {
  id: string;
  /** Turned over: made with the other side of him. */
  flip: boolean;
  /** What is left for his body to be brought, in shares of his height: ahead of him and to his right. And for his arms: up. */
  left: { ahead: number; right: number; up: number };
  /** The frame his hands have it. */
  frame: number;
}
type Feet = "stand" | "run" | "both";
/** On his feet. `run`: his legs are the game's and it is made from the waist up, or it goes on into a run. */
const ON_FEET: Readonly<Record<string, Feet>> = {
  ctChest: "both", ctPunch: "both", ctBelly: "both", ctSnatch: "both", ctHigh: "both", ctSky: "both", ctPeek: "both", ctFrame: "both", ctLow: "both", ctLace: "both",
  ctReachIn: "both", ctHip: "both", ctAcross: "both", ctPluck: "both", ctUpfield: "run", ctOver: "run", ctBucket: "run", ctTrap: "run", ctShoulder: "run", ctFinger: "run",
  ctDropIn: "run", ctThief: "both", ctStab: "both", ctRake: "both", ctScoop1: "both", ctPin: "both", ctOneRun: "run", ctFarWide: "run", ctFarLow: "run", ctFarOne: "run",
  ctTurnBack: "both", ctTurnLow: "both", ctOutFront: "run", ctOutLow: "run", ctBackHip: "stand", ctTraffic: "both", ctBrace: "both", ctRipAway: "both", ctThread: "both",
};
/** Over the shoulder, his back to where it comes from; and those with a man on him. */
const AWAY = new Set(["ctOver", "ctBucket", "ctTrap", "ctShoulder", "ctFinger", "ctDropIn", "ctOutFront", "ctOutLow", "ctUpfield", "ctStab", "ctOneRun", "ctPin", "ctFarOne", "ctFarWide", "ctFarLow"]);
const NOT_AWAY = new Set(["ctChest", "ctPunch", "ctBelly", "ctSnatch", "ctFrame", "ctBackHip"]);
const FOUGHT = new Set(["ctTraffic", "ctBrace", "ctRipAway", "ctThread"]);
const ONE = new Set(["ctStab", "ctRake", "ctScoop1", "ctPin", "ctOneRun", "ctFarOne"]);
/** How far he may be brought (yards of the rules' 0.6, on a man of 2.9), and how far his arms can go up or down from where they are drawn. */
export const BROUGHT = 0.2;
/** As far as he may be drawn from his place, when nothing has its hands nearer: a ball that comes down his spine as he runs away from it. (air-men.ts `aside`.) */
export const ASIDE = 0.4;
const ARMS = 0.2;

/** Every catch that can be had for it, best first; `score` = how far off it is and how little it suits, in shares of his height. */
export function fits(c: Asked, far: number = BROUGHT): (Chosen & { score: number })[] {
  if (c.stance !== "stand" && c.stance !== "run") return [];
  const all: (Chosen & { score: number })[] = [];
  for (const [id, feet] of Object.entries(ON_FEET)) {
    if (feet !== "both" && feet !== c.stance) continue;
    if (c.way === "away" ? NOT_AWAY.has(id) : AWAY.has(id) && c.way !== "across") continue;
    const near = !!c.foe && c.foe.far < 1.4;
    if (FOUGHT.has(id) && !near) continue;
    const [ahead, right, up] = HANDS_AT[id]!;
    for (const flip of [false, true]) {
      const left = { ahead: c.at3.ahead - ahead, right: c.at3.right - (flip ? -right : right), up: c.at3.high - up };
      const slide = Math.hypot(left.ahead, left.right);
      if (slide > far || Math.abs(left.up) > ARMS) continue;
      // (One hand for a ball both could have is showing off: seldom. With one on him he holds it with everything he has.)
      const odd = (ONE.has(id) && c.hands === "both" ? 0.09 : 0) + (!ONE.has(id) && c.hands !== "both" ? 0.05 : 0) - (near && FOUGHT.has(id) ? 0.06 : 0);
      all.push({ id, flip, left, frame: CATCH_AT, score: slide + Math.abs(left.up) * 0.8 + odd });
    }
  }
  return all.sort((a, b) => a.score - b.score || (a.id < b.id ? -1 : 1));
}
/** The one he makes in the tight feels: what is near his hands, or a step aside; and a ball both hands can have, with a man on him, rather a step aside with both than with one where he is. */
export function tightCatch(c: Asked, last: readonly string[]): Chosen | null {
  const one = chooseCatch(c, last);
  if (!one) return chooseCatch(c, last, ASIDE);
  return ONE.has(one.id) && c.hands === "both" && c.foe && c.foe.far < 1.4 ? (chooseCatch(c, last, ASIDE, true) ?? one) : one;
}
/** The one he is in already, for the same ball settled anew: he goes on with it if it can still be had. */
export const goesOn = (c: Asked, was: Chosen | null): Chosen | null => {
  const one = was && fits(c, ASIDE).find((x) => x.id === was.id && x.flip === was.flip);
  return one ? { id: one.id, flip: one.flip, left: one.left, frame: one.frame } : null;
};
/** As good as the best one, near enough that nobody could tell: among these they take turns. */
const AS_GOOD = 0.13;
/** The one he makes. `last` = his last few, newest first: never the same twice running if another will do, and rather one he hasn't shown for a while. */
export function chooseCatch(c: Asked, last: readonly string[], far: number = BROUGHT, /** Only with both hands. */ both = false): Chosen | null {
  const all = both ? fits(c, far).filter((x) => !ONE.has(x.id)) : fits(c, far), best = all[0];
  if (!best) return null;
  const good = all.filter((x) => x.score <= best.score + AS_GOOD), ago = (id: string) => (last.indexOf(id) < 0 ? last.length : last.indexOf(id));
  const fresh = good.length > 1 ? good.filter((x) => x.id !== last[0]) : good, of = fresh.length ? fresh : good;
  // (Longest not seen; among those equally long the better fit, and which of the closest two goes by the contact's own number.)
  const most = Math.max(...of.map((x) => ago(x.id))), old = of.filter((x) => ago(x.id) === most);
  const { score: _, ...one } = old[old.length > 1 && old[1]!.score - old[0]!.score < 0.04 ? c.n % 2 : 0]!;
  return one;
}
