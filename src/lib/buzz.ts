/** The Vibration switch in a game's settings, for what buzzes outside the field itself. */
import { hapticNow } from "./haptics";
import { buzzOn, type BuzzSport } from "./switches";

export { buzzOff, buzzOn, soundKept, type BuzzSport } from "./switches";

export function gameBuzz(sport: BuzzSport, kind?: Parameters<typeof hapticNow>[0]) {
  if (buzzOn(sport)) hapticNow(kind);
}
