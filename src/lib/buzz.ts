/** The Vibration switch in a game's settings, for what buzzes outside the field itself. Read fresh: a buzz is rare. */
import { haptic } from "./haptics";
import { arcadeOn } from "./rebuild/arcade";

const KEYS = { football: "bb-jumpin-prefs", hoops: "bb-hoop-prefs" } as const;
export type BuzzSport = keyof typeof KEYS;

export function buzzOn(sport: BuzzSport): boolean {
  try {
    return (JSON.parse(localStorage.getItem(KEYS[sport]) ?? "{}") as { buzz?: unknown }).buzz !== false;
  } catch {
    return true;
  }
}
export function gameBuzz(sport: BuzzSport, kind?: Parameters<typeof haptic>[0]) {
  // (With the new version only, until Cory has said yes for everybody.)
  if (!arcadeOn() || buzzOn(sport)) haptic(kind);
}

/** And the Sound switch kept beside it, for a screen that plays before its game's own has been up. */
export function soundKept(sport: BuzzSport): boolean {
  try {
    return (JSON.parse(localStorage.getItem(KEYS[sport]) ?? "{}") as { sound?: unknown }).sound !== false;
  } catch {
    return true;
  }
}
