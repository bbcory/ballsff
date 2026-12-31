/**
 * The games' Vibration and Sound settings, as kept on the phone. Read fresh. New look: one of each for everything that is played
 * (both sports, the Park, the City); the small games keep their own speaker (games/kit.tsx). Both sports' own stores are kept
 * saying the same, so whoever reads one of them hears the one setting.
 */
import { arcadeOn } from "./rebuild/arcade";

const KEYS = { football: "bb-jumpin-prefs", hoops: "bb-hoop-prefs" } as const;
export type BuzzSport = keyof typeof KEYS;
/** Set once the two have been joined; while a line about it still has to be said, it holds that line. */
const ONE = "bb-one-switch";

function raw(sport: BuzzSport): { buzz?: unknown; sound?: unknown } {
  try {
    return JSON.parse(localStorage.getItem(KEYS[sport]) ?? "{}") as { buzz?: unknown; sound?: unknown };
  } catch {
    return {};
  }
}

/** Writes Sound and Vibration into both sports' stores, leaving the rest of each as it is. */
export function setSwitches(next: { sound?: boolean | undefined; buzz?: boolean | undefined }): void {
  const put = {
    ...(next.sound === undefined ? {} : { sound: next.sound }),
    ...(next.buzz === undefined ? {} : { buzz: next.buzz }),
  };
  for (const sport of Object.keys(KEYS) as BuzzSport[]) {
    try {
      localStorage.setItem(KEYS[sport], JSON.stringify({ ...raw(sport), ...put }));
    } catch {
      // (Private browsing: the choice holds while the screen that made it is open.)
    }
  }
}

/**
 * The first time in the new look: whoever had one sport off keeps quiet (off for both), so nobody suddenly hears or feels
 * anything. Safe to call from anywhere, as often as one likes.
 */
export function joinSwitches(): void {
  if (typeof window === "undefined" || !arcadeOn()) return;
  try {
    if (localStorage.getItem(ONE) !== null) return;
    const [f, h] = [raw("football"), raw("hoops")];
    const sound = f.sound !== false && h.sound !== false;
    const buzz = f.buzz !== false && h.buzz !== false;
    setSwitches({ sound, buzz });
    const off = [sound ? "" : "Sound", buzz ? "" : "Vibration"].filter(Boolean);
    localStorage.setItem(
      ONE,
      off.length ? `${off.join(" and ").replace(" and Vibration", " and vibration")} ${off.length > 1 ? "are" : "is"} off for both sports, as you had ${off.length > 1 ? "them" : "it"}. Change that in Settings.` : "",
    );
  } catch {
    // (No storage: each sport says what it always did.)
  }
}

/** The line about it, the one time there is one to say. */
export function takeSwitchLine(): string {
  try {
    const line = localStorage.getItem(ONE) ?? "";
    if (line) localStorage.setItem(ONE, "");
    return line;
  } catch {
    return "";
  }
}

function kept(sport: BuzzSport): { buzz?: unknown; sound?: unknown } {
  joinSwitches();
  return raw(sport);
}
export const buzzOn = (sport: BuzzSport): boolean => kept(sport)?.buzz !== false;
/** For a screen that plays before its game's own has been up. */
export const soundKept = (sport: BuzzSport): boolean => kept(sport)?.sound !== false;
/** What has no switch of its own (menus, cards, the draft room, the tab bar) is still when either game's Vibration is off. New version only. */
export const buzzOff = (): boolean => arcadeOn() && !(buzzOn("football") && buzzOn("hoops"));
