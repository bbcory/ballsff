/** Kinds, labels and seasons for app and other-sport posts (no dependencies, shared by the plan and the post builders). */
export type DailySport = "nba" | "nhl" | "mlb" | "ncaaf";
export type FanMode = "fan_hot" | "fan_adds" | "fan_breakouts";
export type AppKind = "app_scores" | "app_tonight" | "app_cards" | "app_feature" | "app_moment" | "app_games" | "app_live";

export const APP_KINDS: Record<AppKind, { title: string }> = {
  app_scores: { title: "Last night on BB Sports Live" },
  app_tonight: { title: "Tonight on BB Sports Live" },
  app_cards: { title: "Today's top card pulls" },
  app_feature: { title: "New on BB Sports" },
  app_moment: { title: "Big moment" },
  app_games: { title: "Play BB Sports Games" },
  app_live: { title: "Going live on TikTok" },
};
export const FAN_KINDS: Record<FanMode, { title: string; unit: string }> = {
  fan_hot: { title: "Hottest fantasy players right now", unit: "FPTS/G" },
  fan_adds: { title: "Pickups worth a roster spot", unit: "FPTS/G" },
  fan_breakouts: { title: "Breakout watch", unit: "FPTS/G" },
};
export const SPORT_LABEL: Record<string, string> = { nfl: "NFL", nba: "NBA", nhl: "NHL", mlb: "MLB", ncaaf: "College football", ncaab: "College hoops", ncaam: "College hoops", ncaaw: "Women's college hoops", wnba: "WNBA", soccer: "Soccer", mls: "MLS" };

export const isAppKind = (k: string): k is AppKind => k in APP_KINDS;
export const isFanKind = (k: string): k is FanMode => k in FAN_KINDS;

/** Fantasy seasons (inclusive month-day ranges; wrap across New Year). */
const SEASONS: Record<DailySport | "nfl", [string, string]> = {
  nfl: ["09-04", "01-11"],
  nba: ["10-21", "04-12"],
  nhl: ["10-07", "04-16"],
  mlb: ["03-26", "09-27"],
  ncaaf: ["08-29", "12-06"],
};
export function inSeason(sport: DailySport | "nfl", day: string) {
  const md = day.slice(5);
  const [a, b] = SEASONS[sport];
  return a <= b ? md >= a && md <= b : md >= a || md <= b;
}
