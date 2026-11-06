import { Activity, ArrowLeftRight, CalendarRange, Gauge, ListOrdered, Shield, Target } from "lucide-react";
import { LAB_TOOLS } from "./lab-tools";

export const LAB_WORKSPACES = [
  { key: "discovery", label: "Player discovery", to: "/lab/breakouts", icon: Activity, tools: ["breakouts", "trade-targets", "risers", "trends", "qb-splits", "td-luck", "handcuffs", "over-under"], detail: "Model picks, usage changes & emerging roles" },
  { key: "schedule", label: "Schedule planner", to: "/lab/sos", icon: CalendarRange, tools: ["sos", "byes", "playoffs"], detail: "Opponent difficulty, bye coverage & playoffs" },
  { key: "outcomes", label: "Player outcomes", to: "/lab/range", icon: Gauge, tools: ["range", "boom-bust"], detail: "Projected ranges & recorded consistency" },
  { key: "streaming", label: "Streaming", to: "/lab/defenses", icon: Shield, tools: ["defenses", "kickers"], detail: "Defense and kicker options, now & ahead" },
  { key: "matchups", label: "Matchup context", to: "/lab/weather", icon: Target, tools: ["weather", "totals", "points-allowed"], detail: "Weather, team scoring & opponent weaknesses" },
  { key: "rankings", label: "Rankings & production", to: "/lab/rankings", icon: ListOrdered, tools: ["rankings", "ros", "leaders"], detail: "Weekly order, season value & stat leaders" },
  { key: "trade", label: "Trade analysis", to: "/lab/trade", icon: ArrowLeftRight, tools: ["trade"], detail: "Deal grades & a path to buy/sell research" },
] as const;

export function workspaceForPath(path: string) {
  return LAB_WORKSPACES.find((w) => w.tools.some((key) => LAB_TOOLS.find((t) => t.key === key)?.to === path));
}

export function workspaceTools(workspace: (typeof LAB_WORKSPACES)[number]) {
  return workspace.tools.flatMap((key) => {
    const tool = LAB_TOOLS.find((t) => t.key === key);
    return tool ? [tool] : [];
  });
}

export const STANDALONE_TOOLS = LAB_TOOLS.filter((t) => !LAB_WORKSPACES.some((w) => w.tools.some((key) => key === t.key)));