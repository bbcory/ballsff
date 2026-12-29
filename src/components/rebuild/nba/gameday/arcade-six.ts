import { arcadeOn } from "@/lib/rebuild/arcade";

/**
 * The arena's look of Round 6 (Dec 28): the floor in pools of light with the men lying in its lacquer, the stands in blocks of light and dark
 * with faces by the court, spotlights in the show, the home color over everything at a dunk and a win, a bench that lives. Only with the
 * arcade look on. `?arena6=0` shows the arena without it, exactly as it was.
 */
export const six = (): boolean => arcadeOn() && (typeof location === "undefined" || new URLSearchParams(location.search).get("arena6") !== "0");
