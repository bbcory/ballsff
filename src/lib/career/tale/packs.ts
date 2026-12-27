/**
 * Career — which stories a sport has, in the order they get to speak. The joining step fills the two empty places: each sport's own pack is
 * `src/lib/career/<sport>/tale/index.ts` and exports `PACK`.
 */
import type { CareerSport } from "../contract";
import type { TalePack } from "./types";

type Load = () => Promise<TalePack>;
const SPORT: Record<CareerSport, Load | null> = {
  // JOIN: basketball → () => import("../nba/tale").then((m) => m.PACK)
  nba: null,
  // JOIN: football → () => import("../nfl/tale").then((m) => m.PACK)
  nfl: null,
};
const SHARED: Load = () => import("./shared").then((m) => m.SHARED);

/** The sport's own story first, then the people both sports share. */
export async function loadPacks(sport: CareerSport): Promise<TalePack[]> {
  return Promise.all([SPORT[sport], SHARED].filter((x): x is Load => !!x).map((x) => x()));
}
