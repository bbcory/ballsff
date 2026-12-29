/**
 * TWO ON TWO, he catches: the corner on HIM makes something of how he runs (rebuild/play/corner-head.ts), each pair in its own way (pairs.ts `believes`): he goes for a fake and stumbles on past, or
 * sits on it and waits, and he remembers the last one for as long as the drive lasts. The mate's corner, the passer and the catch are as they were. Off: both only shadow, as they always have.
 * Off until Cory has played ONE ON ONE with it; turning it on is this one line.
 */
export const BITES = { on: false };
/** (Pages on this PC can look at it early with ?bites=1; that is not in the app people get.) */
const early = (): boolean => import.meta.env?.DEV === true && typeof window !== "undefined" && window.location.search.includes("bites=1");
export const bitesOn = (): boolean => BITES.on || early();
