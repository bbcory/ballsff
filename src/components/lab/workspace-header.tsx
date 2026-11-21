import { useMemo } from "react";
import { Link, useRouterState } from "@tanstack/react-router";

import { useLab, useLabIntel } from "./lab-context";
import { workspaceForPath, workspaceTools } from "./lab-workspaces";
import { byeWeeks, gameFlags, impliedTotals, waiverRisers } from "@/lib/lab-boards";
import { playoffLabel } from "@/lib/lab";

/**
 * Top of every tool screen: which section you're in, its tools as one scrolling switch, and
 * two live facts. Facts come only from data already loaded (pool/intel); never invent them.
 */
export function WorkspaceHeader() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const workspace = workspaceForPath(path);
  const { pool, free, league } = useLab();
  const intel = useLabIntel().data ?? null;
  // Worked out once per data change, not on every render (this header sits on every tool screen).
  const key = workspace?.key ?? null;
  const facts = useMemo<[string, string][]>(() => {
    if (!pool || !key) return [];
    const last = (n?: string) => n?.split(" ").slice(-1)[0] ?? "—";
    if (key === "pickups") {
      const r = waiverRisers(league ? free : pool.players, intel)[0];
      return [["Top usage jump", r ? `${last(r.player.name)} +${r.jump}%` : "—"], ["Pool", league ? "Your free agents" : "All players"]];
    }
    if (key === "longterm") {
      const bye = byeWeeks(intel, pool.week)[0];
      return [["Playoff weeks", playoffLabel(pool.playoffWeeks)], ["Next byes", bye ? `W${bye.week} · ${bye.teams.length} teams` : "None left"]];
    }
    if (key === "matchups") {
      const t = impliedTotals(intel, pool.players)[0];
      return [["Top team total", t ? `${t.team} ${t.implied}` : "—"], ["Weather flags", intel ? `${gameFlags(intel).length} games` : "—"]];
    }
    if (key === "stats") return [["Stats through", intel?.lastWeek ? `Week ${intel.lastWeek}` : "—"], ["Players", `${pool.players.length}`]];
    return [["Scoring", league?.name ?? "Preset"], ["Weeks left", `${pool.weeksLeft}`]];
  }, [pool, key, league, free, intel]);
  if (!workspace) return null;
  const tabs = workspaceTools(workspace);
  return (
    <section className="share-hide mb-4">
      <div className="desk-head mb-2">
        <workspace.icon className="h-3.5 w-3.5 shrink-0 text-lab" />
        <span className="desk-kicker">{workspace.label}</span>
        <span className="desk-rule" aria-hidden="true" />
        <span className="font-mono text-[10.5px] font-bold text-muted-foreground">WK {pool?.week ?? "—"}</span>
      </div>
      {tabs.length > 1 ? (
        <nav aria-label={`${workspace.label} tools`} className="desk-seg">
          {tabs.map((t) => (
            <Link key={t.key} to={t.to as never} aria-current={path === t.to ? "page" : undefined}>{t.label}</Link>
          ))}
        </nav>
      ) : null}
      {facts.length ? (
        <div className="mt-2 flex gap-4 overflow-x-auto font-mono text-[10.5px] text-muted-foreground">
          {facts.map(([k, v]) => <span key={k} className="whitespace-nowrap"><span className="uppercase tracking-wider">{k}</span> <span className="font-bold text-foreground">{v}</span></span>)}
        </div>
      ) : null}
    </section>
  );
}
