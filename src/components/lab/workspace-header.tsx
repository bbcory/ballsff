import { Link, useRouterState } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLab, useLabIntel } from "./lab-context";
import { workspaceForPath, workspaceTools } from "./lab-workspaces";
import { byeWeeks, gameFlags, waiverRisers } from "@/lib/lab-boards";
import { playoffDefenseBoard } from "@/lib/stream-plan";
import { playoffLabel } from "@/lib/lab";

export function WorkspaceHeader() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const workspace = workspaceForPath(path);
  const { pool, roster } = useLab();
  const intel = useLabIntel().data ?? null;
  if (!workspace) return null;
  const tabs = workspaceTools(workspace);
  const bye = pool ? byeWeeks(intel, pool.week)[0] : undefined;
  const riser = pool ? waiverRisers(pool.players, intel)[0] : undefined;
  const defense = pool ? playoffDefenseBoard(pool.players, pool.playoffWeeks)[0] : undefined;
  const facts: [string, string][] = workspace.key === "schedule" ? [["Next bye week", bye ? `W${bye.week} · ${bye.teams.join(", ")}` : "No upcoming byes"], ["Playoff window", playoffLabel(pool?.playoffWeeks)]]
    : workspace.key === "matchups" ? [["Conditions flagged", intel ? `${gameFlags(intel).length} games` : "—"], ["Forecast coverage", intel ? `${intel.weather.length} games` : "—"]]
    : workspace.key === "streaming" ? [["Top playoff schedule", defense ? `${defense.team} · ${defense.schedule}/100` : "—"], ["Planning window", "This week → Playoffs"]]
    : workspace.key === "discovery" ? [["Largest usage jump", riser ? `${riser.player.name} · +${riser.jump}%` : "—"], ["History through", intel ? `Week ${intel.lastWeek}` : "—"]]
    : workspace.key === "outcomes" ? [["Projection week", pool ? `Week ${pool.week}` : "—"], ["Evidence", "Projected range + historical PPR"]]
    : [["Scoring", pool?.scoring ? "Selected league / preset" : "Selected preset"], ["My team", roster.length ? `${roster.length} players` : "Not applied"]];
  return <section className="mb-5 border-b border-border pb-4">
    <div className="flex items-center justify-between gap-3"><div className="flex min-w-0 items-center gap-2"><workspace.icon className="h-5 w-5 shrink-0 text-lab" /><h2 className="text-lg font-semibold">{workspace.label}</h2></div><span className="shrink-0 font-mono text-xs text-muted-foreground">W{pool?.week ?? "—"}</span></div>
    {tabs.length > 1 && <nav aria-label={`${workspace.label} views`} className="mt-3 grid grid-cols-2 gap-1.5 sm:flex sm:flex-wrap">{tabs.map((t) => <Button key={t.key} asChild size="sm" variant={path === t.to ? "secondary" : "ghost"} className="justify-start whitespace-normal text-left"><Link to={t.to} aria-current={path === t.to ? "page" : undefined}><t.icon className="h-3.5 w-3.5 shrink-0" />{t.label}</Link></Button>)}</nav>}
    <div className="mt-3 grid grid-cols-2 gap-3 border-y border-border py-3">{facts.map(([label, value]) => <div key={label} className="min-w-0"><p className="text-[10px] uppercase text-muted-foreground">{label}</p><p className="mt-1 break-words text-xs font-semibold">{value}</p></div>)}</div>
    {workspace.key === "streaming" && <Button asChild variant="link" size="sm" className="mt-1 px-0"><Link to="/lab/playoffs">Playoff stream plan<ChevronRight className="h-3.5 w-3.5" /></Link></Button>}
    {workspace.key === "trade" && <Button asChild variant="link" size="sm" className="mt-1 px-0"><Link to="/lab/trade-targets">Research buy-low / sell-high targets<ChevronRight className="h-3.5 w-3.5" /></Link></Button>}
  </section>;
}