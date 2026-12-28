/**
 * Career — which stories a sport has, in the order they get to speak. Each sport's own pack is
 * `src/lib/career/<sport>/tale/index.ts` and exports `PACK`.
 */
import { arcadeOn } from "@/lib/rebuild/arcade";
import type { CareerSport } from "../contract";
import type { TalePack } from "./types";

type Load = () => Promise<TalePack>;
const SPORT: Record<CareerSport, Load | null> = {
  nba: () => import("../nba/tale").then((m) => m.PACK),
  nfl: () => import("../nfl/tale").then((m) => m.PACK),
};
const SHARED: Load = () => import("./shared").then((m) => m.SHARED);
/** The later chapters of the league story, both sports: the arcade look only (the site admin's) until Cory has read them. */
const CHAPTER: Partial<Record<CareerSport, Load[]>> = {
  nba: [() => import("../nba/tale/chair").then((m) => m.CHAIR), () => import("../nba/tale/somebody").then((m) => m.SOMEBODY), () => import("../nba/tale/name").then((m) => m.NAME), () => import("../nba/tale/turn").then((m) => m.TURN), () => import("../nba/tale/again").then((m) => m.AGAIN), () => import("../nba/tale/last").then((m) => m.LAST)],
  nfl: [() => import("../nfl/tale/years").then((m) => m.YEARS), () => import("../nfl/tale/again").then((m) => m.AGAIN_PACK), () => import("../nfl/tale/last").then((m) => m.LAST_PACK)],
};

/** The sport's own story first, then the people both sports share. */
export async function loadPacks(sport: CareerSport): Promise<TalePack[]> {
  return Promise.all([SPORT[sport], SHARED, ...(arcadeOn() ? (CHAPTER[sport] ?? []) : [])].filter((x): x is Load => !!x).map((x) => x()));
}
