/**
 * The arcade look's switch (docs/arcade-style.md). Off for everybody until Cory says so. In the app only the site admin can
 * have it: signed in as admin, with the switch in Site Admin turned on, and only on that device. A link can't turn it on.
 * A screen asks once, when it is made. (The test pages on this PC keep `?arcade=1` and `?arcade=0`.)
 */
export const ARCADE_DEFAULT = false;
const KEY = "bb-arcade";
/** Written only while the site admin is signed in here, and taken away as soon as they are not. */
const ADMIN = "bb-arcade-admin";
/** A test page: this PC, or the page it shares on the home Wi-Fi. Never the app's own address. */
export const isTestHost = (host: string | undefined): boolean => !host || /^(localhost|\[?::1\]?|127\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)$/.test(host);

export function arcadeOn(): boolean {
  if (typeof window === "undefined") return ARCADE_DEFAULT;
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
 * Who is signed in is known now (ArcadeGate). Anybody but the site admin loses it. `sure` = this really is somebody else or
 * nobody, so the choice is forgotten too; not sure = their account just hasn't loaded, so it is only locked until it has.
 */
export function arcadeFor(admin: boolean, sure = true): void {
  try {
    if (isTestHost(window.location.hostname)) return;
    if (admin) window.localStorage.setItem(ADMIN, "1");
    else for (const k of sure ? [ADMIN, KEY] : [ADMIN]) window.localStorage.removeItem(k);
  } catch {
    /* private mode: it just stays off */
  }
}
/** The switch in Site Admin. The page has to load again after it: screens ask once. */
export function setArcade(on: boolean): void {
  try {
    window.localStorage.setItem(KEY, on ? "1" : "0");
  } catch {
    /* private mode */
  }
}
