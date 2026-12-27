import { arcadeOn } from "@/lib/rebuild/arcade";
/**
 * Football Park with a friend: the one switch. On for the arcade look only (the site admin). Off: there is no button for it anywhere. The lead turns
 * it off with this line (BB Players/CATCH.md, "Between two friends").
 */
const ON = true;
/** (Picture pages on this PC can look at it early with ?ff=1; that is not in the app people get.) */
const early = (): boolean =>
  import.meta.env.DEV && typeof window !== "undefined" && window.location.search.includes("ff=1");
export const footFriendsOn = (): boolean => (ON && arcadeOn()) || early();
