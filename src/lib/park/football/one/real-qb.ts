/**
 * ONE ON ONE, he covers: the quarterback looks before he throws (rebuild/play/cover-qb.ts). Covered, he holds it, and the corner has to stay with his man; open, the ball comes as it
 * always did; and how near he is to his man as it leaves is what his hand is worth. Off: the ball leaves at its moment whatever the corner did, as it always has. Off until Cory has played it; turning it on is this one line.
 */
export const REAL_QB = { on: false };
/** (Pages on this PC can look at it early with ?realqb=1; that is not in the app people get.) */
const early = (): boolean => import.meta.env?.DEV === true && typeof window !== "undefined" && window.location.search.includes("realqb=1");
export const realQbOn = (): boolean => REAL_QB.on || early();
