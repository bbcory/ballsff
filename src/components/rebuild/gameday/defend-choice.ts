/**
 * What a defender makes of a ball (CATCH.md, slice D), in the way of catch-choice.ts: the rules have settled where on him it will be and how it ends for him, and of all
 * there is this finds the one whose hand is there anyway. Two men up beside each other come first and are a pair of their own (two-up.ts). Nothing by chance, and nothing
 * here decides anything about the ball. Null: like anybody else, on his feet (catch-choice.ts) or laid out (dives.ts).
 */
import type { Contact } from "@/lib/rebuild/play/contact";
import { DEFEND_AT } from "./defend-at";
import { HANDS_AT, SWAT_AT } from "./hands-at";
import { CONTACT } from "./two-up";

export type AskedD = Pick<Contact, "n" | "stance" | "at3" | "hands" | "ends" | "foe">;
export interface DefendChosen {
  id: string;
  flip: boolean;
  /** (Where he doesn't get it: only from the drawing to the end of his arm. His body stays where it is then, nobody is brought to a ball he misses.)
   *  What is left for his body (ahead, to his right) and his arm (up), in shares of his height. */
  left: { ahead: number; right: number; up: number };
  /** The frame his hand is on it. */
  frame: number;
}
type At = readonly [ahead: number, right: number, up: number];
interface One {
  /** Off his feet, the height is the game's; or on the grass. */
  feet: "jump" | "grass";
  end: "caught" | "knocked";
  at: At;
  frame: number;
  /** Only over a man in front of him: a hand past his shoulder. */
  behind?: true;
  one?: true;
}
const swat = (id: string, feet: One["feet"], more: Partial<One> = {}): One => {
  const [a, r, u, frame] = SWAT_AT[id]!;
  return { feet, end: "knocked", at: [a, r, u], frame, ...more };
};
const up = (id: string, end: One["end"], more: Partial<One> = {}): One => ({ feet: "jump", end, at: DEFEND_AT[id]!, frame: CONTACT, ...more });
export const DEFENDS: Readonly<Record<string, One>> = {
  dfSpike: up("dfSpike", "knocked", { one: true }),
  dfWall: up("dfWall", "knocked"),
  dfCross: up("dfCross", "knocked", { one: true }),
  dfBehind: up("dfBehind", "knocked", { one: true, behind: true }),
  dfBack: up("dfBack", "knocked", { one: true }),
  dfPick: up("dfPick", "caught"),
  dfPickOne: up("dfPickOne", "caught", { one: true }),
  swJab: swat("swJab", "grass", { one: true }),
  swHack: swat("swHack", "grass", { one: true }),
  swHook: swat("swHook", "grass", { one: true, behind: true }),
  ctPickCut: { feet: "grass", end: "caught", at: HANDS_AT["ctPickCut"]!, frame: 11 },
  ctPickLow: { feet: "grass", end: "caught", at: HANDS_AT["ctPickLow"]!, frame: 11 },
};
/** How far his body may be brought and his arm go from where it is drawn (shares of his height). */
const BODY = { grass: 0.24, jump: 0.3 } as const;
const ARM = { grass: 0.24, jump: 0.34 } as const;
/** His shoulder over his soles, and as far from it as a hand comes (shares of his height). */
const SHOULDER = 0.82, REACH = 0.4;
/** Is his hand on it? Also when it hops between the two of them and it is the other one who has let it go. */
export const onIt = (c: AskedD) => c.ends === "caught" || c.ends === "knocked" || c.ends === "bobbled" || (c.ends === "robbed" && c.foe?.ends === "bobbled");
/** A ball he doesn't get to: the place his hand goes instead, towards it as far as it comes. */
export function within(at: AskedD["at3"]): AskedD["at3"] {
  const [x, y, z] = [at.ahead, at.right, at.high - SHOULDER], d = Math.hypot(x, y, z), f = d > REACH ? REACH / d : 1;
  return { ahead: x * f, right: y * f, high: SHOULDER + z * f };
}
/** As good as the best: among these they take turns. */
const AS_GOOD = 0.16;

/** `more` = how much further than it should be, when nothing is nearer: his hand has to be on it, his arm does the rest. */
export function defends(c: AskedD, more = 1): (DefendChosen & { score: number })[] {
  // (Laid out he is like anybody: dives.ts. The older swats in a dive, swDive and swFly, have the yards he flies drawn into them; the game carries him now.)
  if (c.stance === "dive" || c.stance === "stretch") return [];
  const feet = c.stance === "jump" ? "jump" : "grass";
  // (Too late, or somebody was there first: he goes for it all the same, and his hand is short of it.)
  const end = c.ends === "caught" ? "caught" : "knocked";
  const gets = onIt(c), want = gets ? c.at3 : within(c.at3);
  // (Not there anyway: the nearest will do, however far that is. He always goes for it.)
  const room = gets ? more : 9;
  const ahead = !!c.foe && c.foe.far < 1.6;
  const all: (DefendChosen & { score: number })[] = [];
  for (const [id, m] of Object.entries(DEFENDS)) {
    if (m.feet !== feet || m.end !== end || (m.behind && !ahead)) continue;
    for (const flip of [false, true]) {
      const left = { ahead: want.ahead - m.at[0], right: want.right - (flip ? -m.at[1] : m.at[1]), up: want.high - m.at[2] };
      const slide = Math.hypot(left.ahead, left.right);
      if (slide > BODY[feet] * room || Math.abs(left.up) > ARM[feet] * room) continue;
      const odd = (m.one && end === "caught" && c.hands === "both" ? 0.12 : 0) + (!m.one && c.hands !== "both" ? 0.08 : 0) - (m.behind ? 0.05 : 0);
      all.push({ id, flip, left, frame: m.frame, score: slide + Math.abs(left.up) * 0.6 + odd });
    }
  }
  return all.sort((a, b) => a.score - b.score || (a.id < b.id ? -1 : 1));
}
/** The one he makes. `last` = his last few, newest first: never the same twice running if another will do. */
export function chooseDefend(c: AskedD, last: readonly string[]): DefendChosen | null {
  let all = defends(c);
  if (!all.length) all = defends(c, 1.7);
  const best = all[0];
  if (!best) return null;
  // (Each only once, on its better side.)
  const good = all.filter((x, i) => x.score <= best.score + AS_GOOD && all.findIndex((y) => y.id === x.id) === i);
  const ago = (id: string) => (last.indexOf(id) < 0 ? last.length : last.indexOf(id));
  const most = Math.max(...good.map((x) => ago(x.id))), { score: _, ...one } = good.find((x) => ago(x.id) === most)!;
  return one;
}
