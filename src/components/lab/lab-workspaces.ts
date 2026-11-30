import { ArrowLeftRight, BarChart3, CalendarRange, CloudRain, Repeat, Users } from "lucide-react";
import { LAB_TOOLS } from "./lab-tools";

/**
 * The Lab is organized by the decision you're making (Nov 2026 rework), not by data type.
 * Every tool lives in exactly one section; tool URLs never change. `to` is the section's
 * first screen. The bottom tabs are Home · Week · Pickups · Trades · Find.
 */
export const LAB_WORKSPACES = [
  { key: "week", label: "This week", short: "Week", to: "/lab/start-sit", icon: Users, tools: ["start-sit", "rankings", "range", "boom-bust"], detail: "Who to start, this week's order and each player's range" },
  { key: "pickups", label: "Pickups", short: "Pickups", to: "/lab/waivers", icon: Repeat, tools: ["waivers", "risers", "handcuffs", "defenses", "kickers", "over-under"], detail: "Best adds, usage jumps, handcuffs and streamers" },
  { key: "trades", label: "Trades", short: "Trades", to: "/lab/trade", icon: ArrowLeftRight, tools: ["trade", "trade-targets", "td-luck", "qb-splits"], detail: "Grade a deal, buy-low and sell-high, luck and QB changes" },
  { key: "longterm", label: "Long term", short: "Long term", to: "/lab/ros", icon: CalendarRange, tools: ["ros", "breakouts", "playoffs", "sos", "byes"], detail: "Rest of season, breakouts, playoff schedules and byes" },
  { key: "matchups", label: "Matchups", short: "Matchups", to: "/lab/totals", icon: CloudRain, tools: ["totals", "points-allowed", "weather"], detail: "Team scoring, soft defenses and weather" },
  { key: "stats", label: "Stats", short: "Stats", to: "/lab/leaders", icon: BarChart3, tools: ["leaders", "depth-charts", "trends", "graphs", "compare"], detail: "Leaders, depth charts, usage trends, graphs and side-by-side" },
] as const;

export type LabWorkspace = (typeof LAB_WORKSPACES)[number];

export function workspaceForPath(path: string) {
  return LAB_WORKSPACES.find((w) => w.tools.some((key) => LAB_TOOLS.find((t) => t.key === key)?.to === path));
}

export function workspaceTools(workspace: LabWorkspace) {
  return workspace.tools.flatMap((key) => {
    const tool = LAB_TOOLS.find((t) => t.key === key);
    return tool ? [tool] : [];
  });
}

export const STANDALONE_TOOLS = LAB_TOOLS.filter((t) => !LAB_WORKSPACES.some((w) => w.tools.some((key) => key === t.key)));
