/**
 * The arcade look's switch (docs/arcade-style.md), "Try the new version" in the app. Off for everybody until turned on. Only the
 * site admin and the people on the tester list can have it: signed in, with their switch turned on, and only on that device.
 * A link can't turn it on.
 * A screen asks once, when it is made. (The test pages on this PC keep `?arcade=1` and `?arcade=0`.)
 */
export const ARCADE_DEFAULT = false;
const KEY = "bb-arcade";
/** Written only while the site admin or a tester is signed in here, and taken away as soon as they are not. (Its old name stays.) */
const ADMIN = "bb-arcade-admin";
/** A test page: this PC, or the page it shares on the home Wi-Fi. Never the app's own address. */
export const isTestHost = (host: string | undefined): boolean => !host || /^(localhost|\[?::1\]?|127\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)$/.test(host);

/** A worker has no page: the page that started it says which look is on (lib/career/off-page.ts). */
let told: boolean | null = null;
export const forceArcade = (on: boolean) => void (told = on);

export function arcadeOn(): boolean {
  if (typeof window === "undefined") return told ?? ARCADE_DEFAULT;
  try {
    const at = window.location;
    if (isTestHost(at.hostname)) {
      const q = new URLSearchParams(at.search).get("arcade");
      if (q === "1" || q === "0") window.localStorage.setItem(KEY, q);
    } else if (window.localStorage.getItem(ADMIN) !== "1") return ARCADE_DEFAULT;
    const v = window.localStorage.getItem(KEY);
    return v === null ? ARCADE_DEFAULT : v === "1";
  } catch {
    return ARCADE_DEFAULT;
  }
}

/**
 * Who is signed in is known now (ArcadeGate). Anybody who isn't the site admin or a tester loses it. `sure` = this really is
 * somebody else, a tester taken off the list, or nobody, so the choice is forgotten too; not sure = their account just hasn't loaded, so it is only locked until it has.
 */
export function arcadeFor(allowed: boolean, sure = true): void {
  try {
    if (isTestHost(window.location.hostname)) return;
    if (allowed) window.localStorage.setItem(ADMIN, "1");
    else for (const k of sure ? [ADMIN, KEY] : [ADMIN]) window.localStorage.removeItem(k);
  } catch {
    /* private mode: it just stays off */
  }
}
/**
 * ArcadeGate's whole step. True = load the page again: it was showing and is really gone now (taken off the list, or signed
 * out), and screens ask only once. A phone that only can't reach the server is locked for next time, not reloaded.
 */
export function arcadeGate(allowed: boolean, sure: boolean): boolean {
  const was = arcadeOn();
  arcadeFor(allowed, sure);
  return was && sure && !allowed && !arcadeOn();
}
/** The switch. The page has to load again after it: screens ask once. */
export function setArcade(on: boolean): void {
  try {
    window.localStorage.setItem(KEY, on ? "1" : "0");
  } catch {
    /* private mode */
  }
}
