/** How many careers a sport keeps and what each one's address is called. On its own, so that a screen which only lists them
 *  doesn't download the whole career with it. */
import type { CareerSport } from "./contract";

export const SLOTS = 3;
export const slotParam = (sport: CareerSport, slot: number) => `c${sport === "nfl" ? "f" : "b"}${slot}`;
