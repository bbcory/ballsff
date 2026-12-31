/**
 * A call or another app, with a game on the screen (227, new look): against the computer the game stands still and says
 * "Paused" when he is back. With another person on the other phone it goes on: nothing here changes that.
 */
import { arcadeOn } from "./arcade";

export const pausesWhenAway = (hidden: boolean, live: boolean): boolean => hidden && !live && arcadeOn();
