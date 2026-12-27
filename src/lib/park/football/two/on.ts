/**
 * TWO ON TWO at the Lot: the one switch. Off: there is no door to it anywhere, for anybody. The lead turns it on
 * (Cory is to be the first to play it, once the lead has looked at it on the page and Park menu's card is there).
 * Turning it on is this one line.
 */
export const TWO = { on: false };
/** (Picture pages on this PC can look at it early with ?two=1; that is not in the app people get.) */
const early = (): boolean => import.meta.env.DEV && typeof window !== "undefined" && window.location.search.includes("two=1");
export const twoOn = (): boolean => TWO.on || early();
