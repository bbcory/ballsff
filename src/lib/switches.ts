/** The games' Vibration and Sound settings, as kept on the phone. Read fresh. */
import { arcadeOn } from "./rebuild/arcade";

const KEYS = { football: "bb-jumpin-prefs", hoops: "bb-hoop-prefs" } as const;
export type BuzzSport = keyof typeof KEYS;

function kept(sport: BuzzSport): { buzz?: unknown; sound?: unknown } {
  try {
    return JSON.parse(localStorage.getItem(KEYS[sport]) ?? "{}") as { buzz?: unknown; sound?: unknown };
  } catch {
    return {};
  }
}
export const buzzOn = (sport: BuzzSport): boolean => kept(sport)?.buzz !== false;
/** For a screen that plays before its game's own has been up. */
export const soundKept = (sport: BuzzSport): boolean => kept(sport)?.sound !== false;
/** What has no switch of its own (menus, cards, the draft room, the tab bar) is still when either game's Vibration is off. New version only. */
export const buzzOff = (): boolean => arcadeOn() && !(buzzOn("football") && buzzOn("hoops"));
