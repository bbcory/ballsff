import { arcadeOn } from "@/lib/rebuild/arcade";
/**
 * TWO ON TWO with a friend (two phones, the two friends are the two receivers; net/two-mates.ts): the one switch. On for the arcade look only (the site admin).
 * Off: there is no button for it anywhere. Turning it off is this one line.
 */
const ON = true;
/** (Picture pages on this PC can look at it early with ?tf=1; that is not in the app people get.) */
const early = (): boolean => import.meta.env.DEV && typeof window !== "undefined" && window.location.search.includes("tf=1");
export const twoFriendsOn = (): boolean => (ON && arcadeOn()) || early();
/** What the room is told it is for (after room.ts FOOT_ROOM: a room for two). */
export const TWO_ROOM = "two2";
