/**
 * Who sees Cards 4 (the sculpted cards, foil packs, boxes and stage; docs/cards-overhaul.md).
 *
 * Site admin only for now, on by default for them; Look Lab has a button to go back to the
 * members' look on that device. To launch it for everyone, set EVERYONE to true and add a
 * What's New line. Everything that draws asks cards4On(), so off means the earlier look
 * everywhere and none of the new art is fetched.
 */
const EVERYONE = false;
const KEY = "bb_cards4_off";
const EVENT = "bb-cards4";

let admin = false;

function off(): boolean {
  try { return window.localStorage.getItem(KEY) === "1"; } catch { return false; }
}

export function cards4On(): boolean {
  if (typeof window === "undefined") return false;
  return EVERYONE || (admin && !off());
}

/** Told by useCards4 whenever sign-in changes. Never kept on the server, where people share a process. */
export function setCards4Admin(is: boolean) {
  if (typeof window !== "undefined") admin = is;
}

/** This device's choice (site admin): the new look, or what members see. */
export function setCards4Preview(on: boolean) {
  if (typeof window === "undefined") return;
  try { if (on) window.localStorage.removeItem(KEY); else window.localStorage.setItem(KEY, "1"); } catch { /* private mode */ }
  window.dispatchEvent(new Event(EVENT));
}

export function onCards4(fn: () => void): () => void {
  if (typeof window === "undefined") return () => undefined;
  window.addEventListener(EVENT, fn);
  return () => window.removeEventListener(EVENT, fn);
}
