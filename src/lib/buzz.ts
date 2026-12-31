/** The Vibration switch in a game's settings, for what buzzes outside the field itself. */
import { hapticNow } from "./haptics";
import { arcadeOn } from "./rebuild/arcade";
import { buzzOn, type BuzzSport } from "./switches";

export { buzzOff, buzzOn, soundKept, type BuzzSport } from "./switches";

export function gameBuzz(sport: BuzzSport, kind?: Parameters<typeof hapticNow>[0]) {
  // (With the new version only, until Cory has said yes for everybody.)
  if (!arcadeOn() || buzzOn(sport)) hapticNow(kind);
}
