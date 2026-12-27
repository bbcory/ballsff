/**
 * TWO ON TWO with a friend (two phones, the two friends are the two receivers; net/two-mates.ts): the one switch. Off: there is
 * no button for it anywhere, for anybody. The lead turns it on.
 */
const ON = false;
/** (Picture pages on this PC can look at it early with ?tf=1; that is not in the app people get.) */
const early = (): boolean => import.meta.env.DEV && typeof window !== "undefined" && window.location.search.includes("tf=1");
export const twoFriendsOn = (): boolean => ON || early();
/** What the room is told it is for (after room.ts FOOT_ROOM: a room for two). */
export const TWO_ROOM = "two2";
