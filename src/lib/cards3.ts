/**
 * The Cards 3.0 section preview switch. The reworked Cards section (five fixed
 * tabs, Home, one Collection) only shows for the site admin, and only while
 * this device has the preview turned on in the Look Lab. Members always get the
 * current section. A device setting, not a site setting: it changes nothing for
 * anyone else and needs no data.
 */
const KEY = "bb_cards3_preview";
const EVENT = "bb-cards3-preview";

export function cards3PreviewOn(): boolean {
  if (typeof window === "undefined") return false;
  try { return window.localStorage.getItem(KEY) === "1"; } catch { return false; }
}

export function setCards3Preview(on: boolean) {
  if (typeof window === "undefined") return;
  try { if (on) window.localStorage.setItem(KEY, "1"); else window.localStorage.removeItem(KEY); } catch { /* private mode */ }
  window.dispatchEvent(new Event(EVENT));
}

export function onCards3Preview(fn: () => void): () => void {
  if (typeof window === "undefined") return () => undefined;
  window.addEventListener(EVENT, fn);
  return () => window.removeEventListener(EVENT, fn);
}

/**
 * The Card Room (3D room as the Cards Home) is a site-admin test on this device only,
 * switched in the Look Lab. Everyone else gets the normal Home screen.
 */
const ROOM_TEST = "bb_card_room_test";
export function cardRoomTestOn(): boolean {
  if (typeof window === "undefined") return false;
  try { return window.localStorage.getItem(ROOM_TEST) === "1"; } catch { return false; }
}
export function setCardRoomTest(on: boolean) {
  if (typeof window === "undefined") return;
  try { if (on) window.localStorage.setItem(ROOM_TEST, "1"); else window.localStorage.removeItem(ROOM_TEST); } catch { /* private mode */ }
}
