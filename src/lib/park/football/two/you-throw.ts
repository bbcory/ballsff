/** TWO ON TWO, he is the quarterback himself. On since batch 23 (the lead, Dec 27, 2026). Off: nobody can choose it. Turning it off is this one line. */
export const YOU_THROW = { on: true };
/** (Pages on this PC can look at it early with ?qb=me; that is not in the app people get.) */
const early = (): boolean => import.meta.env?.DEV === true && typeof window !== "undefined" && window.location.search.includes("qb=me");
export const youThrowOn = (): boolean => YOU_THROW.on || early();
