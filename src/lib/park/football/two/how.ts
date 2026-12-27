/** How each of the four throws, one line each (the lead's words). Only together with the throws themselves: a line that isn't so must not be shown. */
import type { PasserId } from "@/lib/park/football/lot-looks";

export const HOW: Record<PasserId, string> = {
  calm: "Waits for the open man",
  loud: "Hard and fast",
  old: "High and soft, go up and get it",
  young: "Throws it early, even if you're covered",
};
