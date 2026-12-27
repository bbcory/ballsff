/** TWO ON TWO, he is the quarterback himself. Off: nobody can choose it. Turning it on is this one line; Cory plays it first. */
export const YOU_THROW = { on: false };
/** (Pages on this PC can look at it early with ?qb=me; that is not in the app people get.) */
const early = (): boolean => import.meta.env?.DEV === true && typeof window !== "undefined" && window.location.search.includes("qb=me");
export const youThrowOn = (): boolean => YOU_THROW.on || early();
