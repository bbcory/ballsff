/**
 * The arcade look's switch (docs/arcade-style.md). Off for everybody until Cory says so. A screen asks once, when it is
 * made: `?arcade=1` turns it on for this browser, `?arcade=0` turns it off again.
 */
export const ARCADE_DEFAULT = false;
const KEY = "bb-arcade";
export function arcadeOn(): boolean {
  if (typeof window === "undefined") return ARCADE_DEFAULT;
  try {
    const q = new URLSearchParams(window.location.search).get("arcade");
    if (q === "1" || q === "0") window.localStorage.setItem(KEY, q);
    const v = window.localStorage.getItem(KEY);
    return v === null ? ARCADE_DEFAULT : v === "1";
  } catch {
    return ARCADE_DEFAULT;
  }
}
