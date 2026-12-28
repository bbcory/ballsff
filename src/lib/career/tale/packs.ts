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
/** Later chapters of the league story: the arcade look only, until Cory has read them. */
const CHAPTER: Partial<Record<CareerSport, Load[]>> = { nfl: [() => import("../nfl/tale/again").then((m) => m.AGAIN_PACK), () => import("../nfl/tale/last").then((m) => m.LAST_PACK)] };

/** The sport's own story first, then the people both sports share. */
export async function loadPacks(sport: CareerSport): Promise<TalePack[]> {
  return Promise.all([SPORT[sport], SHARED, ...(arcadeOn() ? (CHAPTER[sport] ?? []) : [])].filter((x): x is Load => !!x).map((x) => x()));
}
