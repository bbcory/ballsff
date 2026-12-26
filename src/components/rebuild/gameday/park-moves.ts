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

/** The pitch at the Lot. */
export const parkPitch = (): string => (arcadeFootball() && has("qbPitchLot", "nfl") ? "qbPitchLot" : "qbPitch");
