/**
 * Football Park with a friend: the one switch. Off: there is no button for it anywhere, for anybody. The lead turns
 * it on (Cory first has to like the new catching; BB Players/CATCH.md, "Between two friends").
 */
const ON = false;
/** (Picture pages on this PC can look at it early with ?ff=1; that is not in the app people get.) */
const early = (): boolean =>
  import.meta.env.DEV && typeof window !== "undefined" && window.location.search.includes("ff=1");
export const footFriendsOn = (): boolean => ON || early();
