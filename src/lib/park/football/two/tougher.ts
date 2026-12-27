/**
 * TWO ON TWO: after a touchdown another, better pair of corners walks in (pairs.ts); stopped once, it is the first pair again. Off: the same two all the time, as it always was. Off until Cory has played it; turning it on is this one line.
 */
export const TOUGHER = { on: false };
/** (Pages on this PC can look at it early with ?tougher=1; that is not in the app people get.) */
const early = (): boolean => import.meta.env?.DEV === true && typeof window !== "undefined" && window.location.search.includes("tougher=1");
export const tougherOn = (): boolean => TOUGHER.on || early();
