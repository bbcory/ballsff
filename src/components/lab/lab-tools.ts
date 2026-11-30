import {
  Activity, ArrowLeftRight, BarChart3, CalendarDays, CalendarRange, CloudRain, Crosshair, Gauge, Layers, LifeBuoy, Rocket,
  ClipboardList, ListOrdered, Repeat, Scale, Shield, Shuffle, Sparkles, Target, TrendingUp, Trophy, Users, Waves,
} from "lucide-react";

export type ToolGroup = "Key" | "Find players" | "Rankings" | "Matchups" | "Schedule";

export interface LabTool {
  key: string;
  to: string;
  label: string;
  blurb: string;
  group: ToolGroup;
  icon: typeof Users;
  keywords: string[];
}

/** Single source for the home grid, Tools sheet and search. */
export const LAB_TOOLS: LabTool[] = [
  { key: "graphs", to: "/lab/graphs", label: "Fantasy Graphs", blurb: "Explore opportunity & production", group: "Key", icon: BarChart3, keywords: ["graphs", "charts", "scatter", "air yards", "separation", "expected", "red zone", "opportunity"] },
  { key: "compare", to: "/lab/compare", label: "Compare", blurb: "Players side by side", group: "Key", icon: Users, keywords: ["compare", "vs", "versus", "side by side", "head to head", "qb splits", "target share", "stats"] },
  { key: "trends", to: "/lab/trends", label: "Player Trends", blurb: "Follow every player’s usage", group: "Key", icon: Activity, keywords: ["trends", "player", "snap", "compare", "usage"] },
  { key: "td-luck", to: "/lab/td-luck", label: "Touchdown luck", blurb: "Expected TDs vs actual", group: "Find players", icon: Crosshair, keywords: ["touchdown", "td", "luck", "regression", "expected", "xtd", "red zone", "buy low", "sell high"] },
  { key: "trade", to: "/lab/trade", label: "Trade", blurb: "Grade any deal", group: "Key", icon: ArrowLeftRight, keywords: ["trade", "calculator", "deal", "fair", "finder"] },
  { key: "start-sit", to: "/lab/start-sit", label: "Start/Sit", blurb: "Who plays this week", group: "Key", icon: Users, keywords: ["start", "sit", "lineup", "who should i start"] },
  { key: "range", to: "/lab/range", label: "Range", blurb: "Floor, median, ceiling", group: "Matchups", icon: Gauge, keywords: ["range", "floor", "ceiling", "outcomes"] },
  { key: "waivers", to: "/lab/waivers", label: "Waivers", blurb: "Best adds + FAAB", group: "Key", icon: Repeat, keywords: ["waiver", "pickup", "add", "faab", "free agent", "stream"] },
  { key: "breakouts", to: "/lab/breakouts", label: "Breakouts", blurb: "Bold calls, tiered", group: "Find players", icon: Rocket, keywords: ["breakout", "sleeper", "bold", "upside", "long shot"] },
  { key: "risers", to: "/lab/risers", label: "Risers", blurb: "Usage jumps", group: "Find players", icon: TrendingUp, keywords: ["riser", "rising", "usage", "snap", "jump"] },
  { key: "qb-splits", to: "/lab/qb-splits", label: "QB splits", blurb: "Stats with each QB", group: "Find players", icon: Shuffle, keywords: ["qb", "quarterback", "backup", "splits", "with", "injury", "replacement", "starter", "flacco"] },
  { key: "depth-charts", to: "/lab/depth-charts", label: "Depth Charts", blurb: "Who is playing, by team", group: "Find players", icon: ClipboardList, keywords: ["depth", "depth chart", "starter", "backup", "rb1", "wr1", "role", "snaps", "moved"] },
  { key: "handcuffs", to: "/lab/handcuffs", label: "Handcuffs", blurb: "RB backups ranked", group: "Find players", icon: LifeBuoy, keywords: ["handcuff", "backup", "cuff", "rb2"] },
  { key: "trade-targets", to: "/lab/trade-targets", label: "Buy / Sell", blurb: "Buy-low, sell-high", group: "Find players", icon: Scale, keywords: ["buy low", "sell high", "targets", "trade targets"] },
  { key: "over-under", to: "/lab/over-under", label: "Over/Under", blurb: "Misjudged players", group: "Schedule", icon: Layers, keywords: ["overstarted", "understarted", "owned", "sleeper"] },
  { key: "rankings", to: "/lab/rankings", label: "Weekly", blurb: "This week + tiers", group: "Rankings", icon: ListOrdered, keywords: ["rankings", "weekly", "tiers", "compare"] },
  { key: "ros", to: "/lab/ros", label: "Rest of season", blurb: "With weekly moves", group: "Rankings", icon: BarChart3, keywords: ["ros", "rest of season", "dynasty", "value"] },
  { key: "boom-bust", to: "/lab/boom-bust", label: "Boom/Bust", blurb: "Floors and ceilings", group: "Rankings", icon: Activity, keywords: ["boom", "bust", "steady", "volatile", "consistent"] },
  { key: "leaders", to: "/lab/leaders", label: "Leaders", blurb: "Targets and touches", group: "Rankings", icon: Target, keywords: ["targets", "touches", "carries", "air yards", "leaders", "red zone"] },
  { key: "playoffs", to: "/lab/playoffs", label: "Playoffs", blurb: "Your playoff weeks", group: "Schedule", icon: Trophy, keywords: ["playoffs", "championship", "week 15", "week 16", "week 17"] },
  { key: "sos", to: "/lab/sos", label: "Schedule", blurb: "Strength by position", group: "Schedule", icon: CalendarRange, keywords: ["sos", "strength of schedule", "schedule"] },
  { key: "byes", to: "/lab/byes", label: "Byes", blurb: "Plan every week", group: "Schedule", icon: CalendarDays, keywords: ["bye", "byes", "planner"] },
  { key: "points-allowed", to: "/lab/points-allowed", label: "Points allowed", blurb: "By defense", group: "Matchups", icon: Shield, keywords: ["dvp", "points allowed", "matchup"] },
  { key: "defenses", to: "/lab/defenses", label: "D/ST streams", blurb: "Defenses week by week", group: "Matchups", icon: Shield, keywords: ["dst", "d/st", "defense", "stream", "streaming", "def"] },
  { key: "kickers", to: "/lab/kickers", label: "Kicker streams", blurb: "Weekly kicker options", group: "Matchups", icon: Target, keywords: ["kicker", "kickers", "stream", "streaming"] },
  { key: "totals", to: "/lab/totals", label: "Totals", blurb: "Implied points", group: "Matchups", icon: Crosshair, keywords: ["implied", "totals", "vegas", "stack", "odds"] },
  { key: "weather", to: "/lab/weather", label: "Weather", blurb: "Wind, rain, script", group: "Matchups", icon: CloudRain, keywords: ["weather", "wind", "rain", "spread", "script"] },
];

export const TOOL_GROUPS: { group: ToolGroup; icon: typeof Users }[] = [
  { group: "Key", icon: Sparkles },
  { group: "Find players", icon: Waves },
  { group: "Rankings", icon: ListOrdered },
  { group: "Matchups", icon: Crosshair },
  { group: "Schedule", icon: CalendarRange },
];

export function searchTools(q: string) {
  const t = q.toLowerCase().trim();
  if (t.length < 2) return [];
  return LAB_TOOLS.filter((x) => x.label.toLowerCase().includes(t) || x.keywords.some((k) => k.includes(t) || t.includes(k))).slice(0, 4);
}
