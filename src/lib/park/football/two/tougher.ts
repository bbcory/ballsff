/**
 * TWO ON TWO: after a touchdown another, better pair of corners walks in (pairs.ts); stopped once, it is the first pair again. Only where he catches: who throws has steps of his own (rebuild/play/you-throw.ts HARD). Turning it off is this one line: then the same two all the time.
 */
export const TOUGHER = { on: true };
/** (Pages on this PC can look at it early with ?tougher=1; that is not in the app people get.) */
const early = (): boolean => import.meta.env?.DEV === true && typeof window !== "undefined" && window.location.search.includes("tougher=1");
export const tougherOn = (): boolean => TOUGHER.on || early();
