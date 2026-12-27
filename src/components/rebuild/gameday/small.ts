/**
 * Arcade: nothing a player has to read is under 12 points. The classic look keeps its own sizes, so both ways in ask first:
 * `small` for a class in the page, and the mark on the page that styles.css looks for.
 */
import { arcadeOn } from "@/lib/rebuild/arcade";

if (typeof document !== "undefined" && arcadeOn()) document.documentElement.setAttribute("data-arcade-text", "1");

/** The small size a line has in the classic look; 12 points in the arcade one. */
export const small = (was: string) => (arcadeOn() ? "text-[12px]" : was);
