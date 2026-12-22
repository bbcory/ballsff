/**
 * The League menu, built for whatever league is active (pure, tested). Rules:
 *  - one link per screen (tabs of a screen are not separate links; bottom-bar screens
 *    like Trades are not repeated here);
 *  - only what applies to this league's sport and format shows (no dynasty links in a
 *    redraft league, no playoffs in Knockout, War Room only for football);
 *  - order follows the season: before the draft, Draft is first and open; after it,
 *    Draft folds up near the bottom;
 *  - league-wide things and account things are separate groups.
 * Every new league gets its menu from these rules; nothing is tied to a specific league.
 */
export interface MenuItem { key: string; to: string; label: string; hint: string; search?: Record<string, string> }
export interface MenuSection { label: string; items: MenuItem[]; collapsed?: boolean }

export interface MenuInput {
  leagueId: string | null;
  sport: string;
  isDynasty: boolean;
  isKnockout: boolean;
  /** League status is past "setup"/"drafting". */
  drafted: boolean;
  commissioner: boolean;
  formulasPublished: boolean;
}

export function leagueMenu(i: MenuInput): MenuSection[] {
  const football = i.sport === "nfl";
  const season: MenuItem[] = [
    ...(i.isKnockout ? [{ key: "knockout", to: "/knockout", label: "Chopping Block", hint: "Who's on the block, the Graveyard and the Loot Drop" }] : []),
    { key: "standings", to: "/standings", label: "Standings", hint: i.isKnockout ? "Who's still alive and how they've scored" : "Records, streaks and the playoff line" },
    ...(i.isKnockout ? [] : [
      { key: "schedule", to: "/schedule", label: "Schedule", hint: "Every week, every opponent" },
      { key: "playoffs", to: "/playoffs", label: "Playoffs", hint: "Seeds and the bracket" },
    ]),
    { key: "rankings", to: "/rankings", label: "Power Ranks", hint: "Weekly power rankings" },
    // Dec 12, 2026: start/sit accuracy, bench points, luck, scoring, by team and across the league.
    ...(football && !i.isKnockout ? [{ key: "fantasy-stats", to: "/fantasy-stats", label: "Fantasy Stats", hint: "Start/sit accuracy, points left on the bench, luck and league leaders" }] : []),
  ];
  const teams: MenuItem[] = [
    { key: "rosters", to: "/rosters", label: "League Rosters", hint: "Every team's players" },
    { key: "snapshot", to: "/snapshot", label: "League Snapshot", hint: "Copy the whole league in one tap to paste into an AI chat" },
    { key: "position-ranks", to: "/position-ranks", label: "Pos Ranks", hint: "Best group by position" },
    ...(i.isKnockout ? [] : [{ key: "rivalries", to: "/rivalries", label: "Rivalries", hint: "Head-to-head records and streaks" }]),
    ...(football ? [{ key: "war-room", to: "/war-room", label: "War Room", hint: "Live plays from your matchup's starters" }] : []),
    // Dec 11, 2026: Cory looked for the roster value chart here, under Teams, so it has its own screen and entry.
    ...(football && i.isDynasty ? [{ key: "roster-value", to: "/roster-value", label: "Roster Value", hint: "Every team's roster value by week, on one chart" }] : []),
  ];
  const moves: MenuItem[] = [
    { key: "waivers", to: "/waivers", label: "Waivers", hint: "Claims and players on waivers" },
    { key: "trade-calc", to: "/trade-calc", label: "Trade Calc", hint: "Is it fair?" },
    { key: "watchlist", to: "/watchlist", label: "Watchlist", hint: "Tracked players and the trade block" },
  ];
  const league = i.leagueId ?? "";
  const dynasty: MenuItem[] = i.isDynasty ? [
    { key: "dynasty", to: "/dynasty", label: "Dynasty HQ", hint: "Now vs future ranks, 5-year outlook, rookie picks, rookie class, your squad" },
    ...(football ? [{ key: "pick-race", to: "/pick-race", label: "Race to the 1.01", hint: "Who's in line for next year's first rookie pick, live" }] : []),
    { key: "dynasty-rankings", to: "/dynasty-rankings", label: "Dynasty Ranks", hint: "Long-term player values" },
    // Football dynasty leagues have the Scouting hub (it lives on the Trades tab's address and is
    // open all year from here); other sports keep the older Scouting screen.
    football
      ? { key: "scouting", to: "/trades", label: "Scouting", hint: "Your picks, the rookie board for this league, mock drafts, your own board", search: { hub: "home" } }
      : { key: "scouting", to: "/scouting", label: "Scouting", hint: "Rookie mock for your league, weekly mock, risers, class rating", search: { league } },
    { key: "draft-desk", to: "/draft-desk", label: "Draft Desk", hint: "The real draft through your league", search: { league } },
  ] : [];
  const draft: MenuItem[] = [
    { key: "draft", to: "/draft", label: "League Draft", hint: "Your league's live draft room" },
    { key: "draft-order", to: "/draft-order", label: "Draft Setup", hint: "Order and snake board" },
    ...(i.drafted ? [{ key: "draft-recap", to: "/draft-recap", label: "Draft Recap", hint: "Your class, plus grades for every team" }] : []),
    { key: "mock-draft", to: "/mock-draft", label: "Solo Mock", hint: "Draft against the AI" },
    { key: "live-draft", to: "/live-draft", label: "Live Mock", hint: "Mock with the group" },
    ...(i.isDynasty ? [{ key: "dynasty-mock", to: "/dynasty-mock", label: "Dynasty Mock", hint: "Startup mock off the live dynasty rankings" }] : []),
  ];
  const life: MenuItem[] = [
    { key: "history", to: "/history", label: "History", hint: "Every season, bracket & record" },
    { key: "superlatives", to: "/superlatives", label: "Superlatives", hint: "Season awards: best draft, luckiest team and more" },
    { key: "punishment", to: "/punishment", label: "Last Place", hint: "The punishment, who's in danger and the Hall of Shame" },
  ];
  const rules: MenuItem[] = [
    ...(i.commissioner ? [{ key: "commish", to: "/commish", label: "Commissioner", hint: "Lineups, trade review, posts, dues, awards" }] : []),
    { key: "league-settings", to: "/league-settings", label: "League Settings", hint: i.commissioner ? "Roster, scoring, draft, season, waivers, trades" : "Roster, scoring, draft, waivers, trades (view only)" },
    { key: "rules", to: "/rules", label: "Rules", hint: "The rulebook" },
    ...(i.formulasPublished ? [{ key: "formulas", to: "/formulas", label: "How numbers work", hint: "Scoring, projections, value" }] : []),
  ];
  const account: MenuItem[] = [
    { key: "leagues", to: "/leagues", label: "Your Leagues", hint: "Switch, create or join a league" },
    { key: "notifications", to: "/settings/notifications", label: "Notifications", hint: "Which alerts and pushes you get, quiet hours" },
    { key: "safety", to: "/safety", label: "Safety & Privacy", hint: "Blocking, reports and visibility" },
  ];
  const draftSection: MenuSection = { label: "Draft", items: draft, ...(i.drafted ? { collapsed: true } : {}) };
  return [
    ...(i.drafted ? [] : [draftSection]),
    { label: "Season", items: season },
    { label: "Teams", items: teams },
    { label: "Players & trades", items: moves },
    ...(dynasty.length ? [{ label: "Dynasty", items: dynasty }] : []),
    { label: "League life", items: life },
    { label: "Rules & settings", items: rules },
    ...(i.drafted ? [draftSection] : []),
    { label: "Your account", items: account },
  ];
}
