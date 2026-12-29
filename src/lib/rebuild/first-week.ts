/**
 * The first week of a first franchise: the words, and when it shows. Pure; components/rebuild/app/tour.tsx
 * points them at the real buttons. Never twice, never for somebody who had a franchise before it existed,
 * and again when asked ("Show me again" in Gameday > You).
 */
export type WeekSport = "nfl" | "nba" | "mlb" | "nhl";

export interface WeekStep {
  say: string;
  /** A tab of the bottom bar, a tab inside the screen, or a button on it. Left out: only the card. */
  tab?: string;
  view?: string;
  button?: string;
  /** He taps it to go on. */
  tap?: boolean;
}

export function firstWeek(sport: WeekSport, noGame = false): WeekStep[] {
  const home = sport === "nfl" ? "Hub" : "Home";
  const lineup = { nfl: "Depth chart", nba: "Rotation", mlb: "Lineup", nhl: "Lines" }[sport];
  const pick = { nfl: "Tap Depth Chart to pick who starts.", nba: "Tap Rotation to pick who plays.", mlb: "Tap Lineup to pick who starts.", nhl: "Tap Lines to pick who plays together." }[sport];
  const trades = sport === "nhl" ? "Trade" : "Trades";
  return [
    { say: `You run this team now. Win games and stay ${sport === "mlb" ? "on budget" : "under the salary cap"}.` },
    { say: "Tap Team to see your players.", tab: "Team", tap: true },
    { say: pick, view: lineup, tap: true },
    ...(sport === "nfl" ? [{ say: "Change it yourself, or let Auto-set do it.", button: "Auto-set the whole" }] : []),
    { say: "Tap Office to see how much money you can spend.", tab: "Office", tap: true },
    { say: `Want a new player? Tap ${trades}.`, view: trades, tap: true },
    { say: noGame ? `Tap ${home}. What to do next is always on this page.` : `Tap ${home} to play your next game, or sim ${sport === "nfl" ? "the week" : "it"}.`, tab: home, tap: true },
    { say: "You're set. See this again any time in You." },
  ];
}

/** Closed in the middle: it comes back once, from the last step that can be reached from anywhere. */
export interface Place {
  i: number;
  back: boolean;
}
export function comeBack(steps: WeekStep[], at: Place | null): { from: number; seen: boolean } {
  if (!at || at.i <= 0) return { from: 0, seen: false };
  if (at.back) return { from: 0, seen: true };
  let from = Math.min(at.i, steps.length - 1);
  while (from > 0 && !steps[from]!.tab) from--;
  return { from, seen: false };
}

/** Decided once: a franchise already saved, the first time this is asked, means he is not new. */
export function newToFranchises(decided: boolean, saved: number, toured: boolean): boolean {
  return decided ? toured : toured || saved > 0;
}
