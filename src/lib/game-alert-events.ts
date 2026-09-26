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
    { id: "final", label: "Final score" },
  ],
  ncaaf: [
    { id: "start", label: "Kickoff" },
    { id: "score", label: "Every score" },
    { id: "turnover", label: "Turnovers" },
    { id: "period_end", label: "End of each quarter" },
    { id: "close", label: "Close game late" },
    { id: "final", label: "Final score" },
  ],
  nba: [
    { id: "start", label: "Tip-off" },
    { id: "period_end", label: "End of each quarter" },
    { id: "close", label: "Close game late" },
    { id: "final", label: "Final score" },
  ],
  nhl: [
    { id: "start", label: "Puck drop" },
    { id: "score", label: "Every goal" },
    { id: "period_end", label: "End of each period" },
    { id: "final", label: "Final score" },
  ],
  mlb: [
    { id: "start", label: "First pitch" },
    { id: "score", label: "Every run" },
    { id: "final", label: "Final score" },
  ],
  soccer: [
    { id: "lineup", label: "Starting lineups" },
    { id: "start", label: "Kickoff" },
    { id: "score", label: "Every goal" },
    { id: "card", label: "Red cards" },
    { id: "period_end", label: "Halftime" },
    { id: "extra_time", label: "Extra time" },
    { id: "penalties", label: "Penalty shootout" },
    { id: "final", label: "Full time" },
  ],
};

export const DEFAULT_GAME_ALERTS: GameAlertEvent[] = ["start", "score", "close", "final"];

export function alertOptionsFor(sport: string) {
  return GAME_ALERT_OPTIONS[sport] ?? GAME_ALERT_OPTIONS["nba"]!;
}
