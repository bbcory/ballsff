/** Per-game alert choices shown in the Alert me drop-down. Client-safe. */
export type GameAlertEvent =
  | "start"
  | "score"
  | "first_down"
  | "red_zone"
  | "turnover"
  | "card"
  | "lineup"
  | "extra_time"
  | "penalties"
  | "period_end"
  | "close"
  | "final";

export const GAME_ALERT_OPTIONS: Record<string, { id: GameAlertEvent; label: string; teamScoped?: boolean }[]> = {
  nfl: [
    { id: "start", label: "Kickoff" },
    { id: "score", label: "Every score" },
    { id: "first_down", label: "First downs", teamScoped: true },
    { id: "red_zone", label: "Red zone trips", teamScoped: true },
    { id: "turnover", label: "Turnovers" },
    { id: "period_end", label: "End of each quarter" },
    { id: "close", label: "Close game late" },
    { id: "extra_time", label: "Overtime" },
    { id: "final", label: "Final score" },
  ],
  ncaaf: [
    { id: "start", label: "Kickoff" },
    { id: "score", label: "Every score" },
    { id: "red_zone", label: "Red zone trips", teamScoped: true },
    { id: "turnover", label: "Turnovers" },
    { id: "period_end", label: "End of each quarter" },
    { id: "close", label: "Close game late" },
    { id: "extra_time", label: "Overtime" },
    { id: "final", label: "Final score" },
  ],
  nba: [
    { id: "start", label: "Tip-off" },
    { id: "score", label: "Lead changes" },
    { id: "period_end", label: "End of each quarter" },
    { id: "close", label: "Close game late" },
    { id: "extra_time", label: "Overtime" },
    { id: "final", label: "Final score" },
  ],
  nhl: [
    { id: "start", label: "Puck drop" },
    { id: "score", label: "Every goal" },
    { id: "period_end", label: "End of each period" },
    { id: "close", label: "Close game late" },
    { id: "extra_time", label: "Overtime" },
    { id: "final", label: "Final score" },
  ],
  mlb: [
    { id: "start", label: "First pitch" },
    { id: "score", label: "Every run" },
    { id: "period_end", label: "After the 5th and 7th" },
    { id: "close", label: "Close game late" },
    { id: "extra_time", label: "Extra innings" },
    { id: "final", label: "Final score" },
  ],
  // Field sports reuse the same event ids: score = lead change, card = caution / red flag,
  // period_end = stage or round complete.
  nascar: [
    { id: "start", label: "Green flag" },
    { id: "score", label: "Lead changes" },
    { id: "card", label: "Cautions and red flags" },
    { id: "period_end", label: "Stage results" },
    { id: "final", label: "Checkered flag" },
  ],
  f1: [
    { id: "start", label: "Lights out" },
    { id: "score", label: "Lead changes" },
    { id: "card", label: "Safety car and red flags" },
    { id: "final", label: "Chequered flag" },
  ],
  golf: [
    { id: "start", label: "Round starts" },
    { id: "score", label: "New leader" },
    { id: "period_end", label: "End of each round" },
    { id: "final", label: "Winner" },
  ],
  tennis: [
    { id: "start", label: "Play starts" },
    { id: "final", label: "Champion" },
  ],
  soccer: [
    { id: "start", label: "Kickoff" },
    { id: "score", label: "Every goal" },
    { id: "card", label: "Red cards" },
    { id: "period_end", label: "Halftime" },
    { id: "close", label: "Close game late" },
    { id: "extra_time", label: "Extra time" },
    { id: "penalties", label: "Penalty shootout" },
    { id: "final", label: "Full time" },
  ],
};

export const DEFAULT_GAME_ALERTS: GameAlertEvent[] = ["start", "score", "close", "final"];

export function alertOptionsFor(sport: string) {
  return GAME_ALERT_OPTIONS[sport] ?? GAME_ALERT_OPTIONS["nba"]!;
}
