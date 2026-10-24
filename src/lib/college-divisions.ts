import { DEFAULT_SOCCER_COMPETITION, isSoccerCompetition } from "./soccer-competitions";

/**
 * College football divisions. FBS is the default ("" competition) so existing
 * stored games keep working; the rest are scoped like soccer competitions.
 */
export const CFB_DIVISIONS = [
  { id: "", label: "FBS", long: "Division I · FBS" },
  { id: "fcs", label: "FCS", long: "Division I · FCS" },
  { id: "d2", label: "D-II", long: "Division II" },
  { id: "d3", label: "D-III", long: "Division III" },
] as const;

export type CfbDivision = (typeof CFB_DIVISIONS)[number]["id"];

export function isCfbDivision(v: unknown): v is Exclude<CfbDivision, ""> {
  return v === "fcs" || v === "d2" || v === "d3";
}

/** Conference group ids per division (the feed caps each request at 25 games). */
export const CFB_DIVISION_GROUPS: Record<Exclude<CfbDivision, "">, string[]> = {
  fcs: ["81", "20", "48", "32", "22", "24", "21", "25", "179", "27", "28", "29", "30", "31", "177"],
  d2: ["57", "104", "187", "107", "146", "108", "165", "110", "112", "116", "118", "144", "127", "129", "133", "135", "136", "139"],
  d3: ["58", "114", "100", "102", "103", "123", "106", "111", "113", "178", "115", "160", "117", "119", "120", "121", "122", "166", "124", "126", "128", "130", "131", "132", "134", "138", "147", "148", "142", "143", "145"],
};

/** The competition value stored alongside a game for this sport. */
export function scopeCompetition(sport: string, competition = ""): string {
  if (sport === "soccer") return competition;
  if (sport === "ncaaf" && isCfbDivision(competition)) return competition;
  return "";
}

/** Clean an incoming competition: soccer gets a default, CFB a division or FBS. */
export function normalizeCompetition(sport: string, competition: unknown): string {
  if (sport === "soccer") return isSoccerCompetition(competition) ? (competition as string) : DEFAULT_SOCCER_COMPETITION;
  if (sport === "ncaaf" && isCfbDivision(competition)) return competition;
  const series = EVENT_SERIES[sport];
  if (series && typeof competition === "string" && series.includes(competition)) return competition;
  return "";
}

/** Non-default series/tours for the field sports ("" = Cup / PGA / ATP). */
const EVENT_SERIES: Record<string, string[]> = { nascar: ["xfinity", "truck"], golf: ["lpga"], tennis: ["wta"] };

/** True when a search param competition is valid for some sport. */
export function isScopedCompetition(v: unknown) {
  return isSoccerCompetition(v) || isCfbDivision(v) || Object.values(EVENT_SERIES).some((list) => list.includes(v as string));
}
