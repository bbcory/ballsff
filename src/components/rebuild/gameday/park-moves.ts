/**
 * Football at the Lot (Park): the throws a man makes in the street, each because of what is in front of him and never by chance. They only show what the
 * game has already decided: the same throw, let go at the same moment, as anywhere else (quarterback.ts). The pack (nfl-park) comes only when the field is
 * the Lot; until it is here he throws as he always did.
 */
import { has } from "@/components/rebuild/athlete/packs";
import { arcadeFootball } from "@/components/rebuild/athlete/football-set";
import type { Pass } from "./quarterback";

/** On the move to a side (yards a second); a free man this near in front of him, with the ball to go this nearly straight over him (radians), is thrown
 *  over: about one throw in ten, so it stays something; a short throw, with nobody near. */
const [RUNS, OVER, STRAIGHT, SHORT, ALONE] = [2.2, 2.6, 0.4, 13, 2.6];

/** How he throws this one at the Lot, or null: the way he would anywhere. `set` = a motion he owns: that one stays. */
export function parkPass(set: string | undefined, p: Pass): string | null {
  if (!arcadeFootball() || set !== undefined || p.kind === "away") return null;
  const id = which(p);
  return id && has(id, "nfl") ? id : null;
}
function which(p: Pass): string | null {
  if (Math.abs(p.across) > RUNS) {
    // How far the ball goes from where his legs go. (Going to his left everything a right hand throws comes across him.)
    const run = Math.atan2(p.across, -p.back);
    const off = Math.abs(Math.atan2(Math.sin(run - p.way), Math.cos(run - p.way)));
    if (p.across > 0 && off < 1.25) return "thRunSling";
    return p.far <= 26 ? "thRunAcross" : null;
  }
  // (Going forward with it, or already in a man's arms: as anywhere.)
  if (p.back < -2) return null;
  if (!p.beside && p.heat >= 1.1 && p.heat < OVER) return p.far > 6 && p.back < 0.8 && Math.abs(p.way) < STRAIGHT ? "thLeap" : null;
  if (p.heat >= ALONE && p.far < SHORT && Math.abs(p.way) > 0.3 && p.kind !== "lob") return p.way > 0 ? "thPeekR" : "thPeekL";
  return null;
}

/** What a catch at the Lot is up against, as he goes for it. */
export interface Reach {
  /** The kind of catch the game calls it (lib/rebuild/play/catch-look.ts). */
  look: string;
  /** The nearest man of theirs: how far (yards), and how far round from where the ball comes from (radians). */
  man: number;
  off: number;
  /** Yards to the fence beside him, and which side it is on (1 = his right). */
  fence: number;
  line: number;
  /** Where the ball comes down from him, in his heights. */
  ahead: number;
  right: number;
}
/** How he takes it at the Lot, or null: the way he would anywhere. `flip`: made for his right hand, and for a fence on his left. */
export function parkCatch(p: Reach): { id: string; flip: boolean | null } | null {
  if (!arcadeFootball()) return null;
  const to = (id: string, flip: boolean | null) => (has(id, "nfl") ? { id, flip } : null);
  // Over the top of a man who is really between him and it.
  if (p.look === "jump") return p.man < 1.2 && p.off < 1.2 && Math.abs(p.right) < 0.45 && Math.abs(p.ahead) < 0.6 ? to("ctLotOver", p.right < -0.12) : null;
  if (p.look === "toe") return p.fence < 2 ? to("ctLotFence", p.line > 0) : null;
  if (p.look === "dive") return p.ahead > 0.5 && p.ahead < 1.35 && Math.abs(p.right) < 0.45 ? to("ctLotPop", null) : null;
  return null;
}
/** What he does with it when a big one is over and he is on his feet: the very spot for a catch like that, and calm as you like for a long one. */
export function parkAfter(caught: string | undefined, yards: number): string | null {
  const id = /^ctLot/.test(caught ?? "") ? "clLotHere" : yards >= 15 ? "clLotDust" : null;
  return id && arcadeFootball() && has(id, "nfl") ? id : null;
}

/** The pitch at the Lot. */
export const parkPitch = (): string => (arcadeFootball() && has("qbPitchLot", "nfl") ? "qbPitchLot" : "qbPitch");
