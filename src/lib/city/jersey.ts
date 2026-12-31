/**
 * City · his own jersey: once he is drafted, two people on Coral Street wear his number in his team's colors, and it is his, free, at DRIP SHOP
 * and in the closet. Number only, no name. Said from the career's facts alone (talk.ts told()): story off, or not drafted yet, and there is none.
 */
import { apart, CLOSE } from "@/components/park/clothes/mine";
import type { Outfit } from "@/components/park/clothes/wear";
import type { Told } from "./talk";

export const JERSEY_ID = "jersey";
export interface Jersey {
  name: string;
  num: string;
  /** A tank in basketball, a tee in football; nothing printed on it but his number. */
  set: Partial<Outfit>;
}

export function jerseyOf(told: Told | null | undefined, card: { sport: "nba" | "nfl"; num: string; c: string; c2: string }): Jersey | null {
  if (!told || (told.season !== "rookie" && told.season !== "vet") || !card.num) return null;
  // (A number in a color too near the shirt's would not be seen.)
  const ink = apart(card.c, card.c2) >= CLOSE ? card.c2 : apart(card.c, "#f4f4f2") >= CLOSE ? "#f4f4f2" : "#1b1e26";
  return {
    name: `No. ${card.num} jersey`,
    num: card.num,
    set: { top: card.sport === "nba" ? "tank" : "tee", topA: card.c, topB: ink, topP: "plain", topX: "none", front: "none", back: "none", number: true },
  };
}
