import type { SportKey } from "./sports-config";

/** Browser-safe copy of the postseason names, so the page never pulls in the server module. */
export function postseasonTitle(sport: SportKey): string {
  if (sport === "nfl") return "NFL Playoffs";
  if (sport === "ncaaf") return "College Football Playoff";
  if (sport === "nba") return "NBA Playoffs";
  if (sport === "nhl") return "Stanley Cup Playoffs";
  if (sport === "mlb") return "MLB Postseason";
  if (sport === "ncaam") return "March Madness";
  if (sport === "ncaaw") return "Women's March Madness";
  return "Postseason";
}

export function hasPostseason(sport: SportKey) {
  return sport !== "ufc";
}
