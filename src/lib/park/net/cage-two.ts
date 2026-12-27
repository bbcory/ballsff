/**
 * Park online: ONE ON ONE at the Cage against a friend, two phones. The game is ONE ON ONE's own (lib/park/game/one.ts: to 7 by
 * ones and twos, Cory's court rules: over the line is dead, a check up top after every score, who was scored on has the ball),
 * with a person where the computer's man stands. It runs through the link Park with friends has (park-kit.ts, phone.ts): the
 * phone of whoever made the game runs it, the friend's phone draws a copy and sends its thumbs.
 *
 * Nothing of ONE ON ONE's row is touched: a game against a friend is no win in a row and no loss.
 */
import { arcadeOn } from "@/lib/rebuild/arcade";
import type { PPlayer } from "@/lib/rebuild/nba/play/sim";
import type { ParkSetup } from "@/lib/park/game/game";
import { ONE } from "@/lib/park/game/one";

/** The one switch. On for the arcade look only (the site admin). Off: there is no button for it anywhere. Turning it off is this one line. */
const ON = true;
/** (Picture pages on this PC can look at it early with ?c1=1; that is not in the app people get.) */
const early = (): boolean => import.meta.env.DEV && typeof window !== "undefined" && window.location.search.includes("c1=1");
export const cageTwoOn = (): boolean => (ON && arcadeOn()) || early();
/** What the room is told it is for (room.ts: a room for two, one a side). */
export const CAGE_TWO = "cage1";

/** The game: the maker's man and the friend's, nobody else on the floor. `to`: test pages only, a shorter game. */
export const cageTwoSetup = (you: PPlayer, friend: PPlayer, seed: number, to: number = ONE.to): ParkSetup => ({
  seed,
  squad: [you],
  seats: [0],
  foe: "sunday",
  away: { squad: [friend], seats: [0] },
  ones: true,
  to,
  by: ONE.by,
  last: ONE.last,
  run: "loser",
  // (Cory's court rules, as ONE ON ONE alone has them; games with friends otherwise play the rules from before.)
  old: false,
});
