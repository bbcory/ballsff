import { useRef } from "react";
import { arcadeOn } from "@/lib/rebuild/arcade";

/**
 * A man opened from a team's page: closing him goes back to that page, not to the screen underneath (new look).
 * `player` is what the address says is open ("team:4", a player's id, or nothing); the answer is where his Close leads.
 */
export function useFromClub(player: string | undefined): string | undefined {
  const club = useRef<string | undefined>(undefined);
  if (!player) club.current = undefined;
  else if (player.startsWith("team:") && arcadeOn()) club.current = player;
  return club.current;
}
