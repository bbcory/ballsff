/**
 * ONE ON ONE, he catches: getting open counts (rebuild/play/open-one.ts). He runs first, the passer throws when he sees him open, and a step won stays won. Off: the ball
 * leaves right after the snap whatever he runs, as it always has. On since Dec 28, 2026 (Cory plays it with the next update); turning it off again is this one line.
 */
export const GET_OPEN = { on: true };
/** (Pages on this PC can look at it early with ?open=1; that is not in the app people get.) */
const early = (): boolean => import.meta.env?.DEV === true && typeof window !== "undefined" && window.location.search.includes("open=1");
export const getOpenOn = (): boolean => GET_OPEN.on || early();
