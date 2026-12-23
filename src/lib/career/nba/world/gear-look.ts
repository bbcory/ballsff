/**
 * Career · Basketball world — the part of his gear the player model draws by itself. The headband has to be the model's
 * own, because his hair is pressed flat under it; everything else the model would add is switched off here and drawn by
 * `src/components/career/nba/world/gear3d.ts` from the same picks. Pure.
 */
import type { LookPatch } from "@/lib/rebuild/nba/play/appearance";
import type { GearPick } from "../../contract";
import { GEAR_DEFAULT } from "./gear";

export const GOLD = "#d9a92e";
export function gearLook(pick: GearPick): LookPatch {
  const g = (k: string) => pick[k] ?? GEAR_DEFAULT[k] ?? "none";
  const b = g("band");
  return {
    band: { kind: b === "thin" || b === "tie" ? "thin" : b === "wide" || b === "gold" ? "wide" : "none", color: b === "gold" ? GOLD : g("bandC") },
    goggles: false,
    sleeve: "none",
    legSleeve: "none",
    wristband: "none",
    kneePad: "none",
    shoe: g("shoeC"),
    sock: g("sockC"),
  };
}
