/**
 * Injuries a bit more (Cory, Dec 31): a football franchise halfway to the real league, the career's own man slightly.
 * New franchises and new careers only, new look only. The basketball franchise stays. Pure.
 */
import { arcadeOn } from "@/lib/rebuild/arcade";

export const BUMPS = { on: true };
export const newBumps = () => BUMPS.on && arcadeOn();
export const bumpsOn = (x: { bumps?: true }) => !!x.bumps && newBumps();

/** How many more, where it is on. */
export const FRANCHISE_NFL = 1.5;
export const CAREER_NFL = 1.55;
export const CAREER_NBA = 1.18;
