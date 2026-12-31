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
/** The short ending for a career that stops before the last chapter (ending.ts). */
const END: Load = () => import("./ending").then((m) => m.ENDING);
const SHARED: Load = () => import("./shared").then((m) => m.SHARED);
/** The later chapters of the league story, both sports: the arcade look only (the site admin's) until Cory has read them. */
const CHAPTER: Partial<Record<CareerSport, Load[]>> = {
  nba: [() => import("../nba/tale/chair").then((m): TalePack => ({ ...m.CHAIR, chapter: true })), () => import("../nba/tale/somebody").then((m): TalePack => ({ ...m.SOMEBODY, chapter: true })), () => import("../nba/tale/name").then((m): TalePack => ({ ...m.NAME, chapter: true })), () => import("../nba/tale/turn").then((m): TalePack => ({ ...m.TURN, chapter: true })), () => import("../nba/tale/again").then((m): TalePack => ({ ...m.AGAIN, chapter: true })), () => import("../nba/tale/last").then((m): TalePack => ({ ...m.LAST, chapter: true })), () => import("../nba/tale/marked").then((m): TalePack => ({ ...m.MARKED, chapter: true })), () => import("../nba/tale/spare").then((m): TalePack => ({ ...m.SPARE, chapter: true }))],
  nfl: [() => import("../nfl/tale/years").then((m): TalePack => ({ ...m.YEARS, chapter: true })), () => import("../nfl/tale/spare").then((m): TalePack => ({ ...m.SPARE, chapter: true })), () => import("../nfl/tale/recruit").then((m): TalePack => ({ ...m.RECRUIT, chapter: true })), () => import("../nfl/tale/late-rival").then((m): TalePack => ({ ...m.LATE_RIVAL, chapter: true }))],
};

/** The sport's own story first, then the people both sports share. */
export async function loadPacks(sport: CareerSport): Promise<TalePack[]> {
  return Promise.all([SPORT[sport], SHARED, ...(arcadeOn() && CHAPTER[sport] ? [...CHAPTER[sport]!, END] : [])].filter((x): x is Load => !!x).map((x) => x()));
}
