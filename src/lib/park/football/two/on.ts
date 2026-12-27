/**
 * TWO ON TWO at the Lot: the one switch. Off: there is no door to it anywhere, for anybody. On since batch 15, for
 * whoever has the arcade games. Turning it off is this one line.
 */
export const TWO = { on: true };
/** (Picture pages on this PC can look at it early with ?two=1; that is not in the app people get.) */
const early = (): boolean => import.meta.env.DEV && typeof window !== "undefined" && window.location.search.includes("two=1");
export const twoOn = (): boolean => TWO.on || early();
