// The City with friends: its switch, alone in a file, so that asking it loads nothing else (city-friends.ts, the room, the wire).

/** The switch. On for the first try on two phones (Cory, Dec 31): the site admin and testers. Off: no button anywhere, and nothing of this is fetched. On: still only the site admin sees it. */
export const CITY_FRIENDS = {
  on: true,
  /** Testers too (the app's own tester list), so that a friend can come on an account of their own. Only with `on`. */
  testers: true,
};
/** (On this PC, ?friends=1 shows it early; that is not in the app people get.) */
export const friendsOn = (siteAdmin: boolean, search = "", dev = false, on: boolean = CITY_FRIENDS.on, tester = false, testers: boolean = CITY_FRIENDS.testers): boolean =>
  (dev && new URLSearchParams(search).get("friends") === "1") || (on && (siteAdmin || (testers && tester)));
