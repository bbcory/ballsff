/**
 * TWO ON TWO: with every touchdown in a row the two corners get better, in ways one sees (rebuild/play/two-on-two.ts HARDER). The first drive is as it always was; stopped once, it
 * is again. Off: every drive as it always was. Off until Cory has played it; turning it on is this one line.
 */
export const TOUGHER = { on: false };
/** (Pages on this PC can look at it early with ?tougher=1; that is not in the app people get.) */
const early = (): boolean => import.meta.env?.DEV === true && typeof window !== "undefined" && window.location.search.includes("tougher=1");
export const tougherOn = (): boolean => TOUGHER.on || early();
