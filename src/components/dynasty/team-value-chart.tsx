/**
 * Dynasty > Teams: every team's roster value by week on one chart (value-timeline.ts
 * teamValueLines). Your team is the gold line; tap any team in the list to light its line up.
 * Values are today's rosters traced back, on the dynasty market's scale.
 */
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { teamValuesQuery } from "@/lib/value-timeline.functions";

const W = 340, H = 170, L = 8, R = 8, T = 10, B = 20;

export function TeamValueChart({ leagueId, myTeamId }: { leagueId: string | null; myTeamId: string | null }) {
  const q = useQuery(teamValuesQuery(leagueId));
  const [pick, setPick] = useState<string | null>(null);
  const d = q.data;
  if (q.isLoading) return <div className="panel h-56 animate-pulse" aria-hidden />;
  const teams = (d?.teams ?? []).filter((t) => t.points.length > 0);
  const weeks = teams[0]?.points.map((p) => p.week) ?? [];
  if (!d || teams.length < 2 || weeks.length < 2) return null;
  const on = pick ?? myTeamId ?? teams[0]!.teamId;
  const all = teams.flatMap((t) => t.points.map((p) => p.total));
  const lo = Math.min(...all), hi = Math.max(...all);
  const x = (i: number) => L + (i * (W - L - R)) / (weeks.length - 1);
  const y = (v: number) => H - B - ((v - lo) / Math.max(1, hi - lo)) * (H - T - B);
  const path = (pts: { total: number }[]) => pts.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.total).toFixed(1)}`).join(" ");
  const ranked = [...teams].map((t) => ({ ...t, now: t.points[t.points.length - 1]!.total, start: t.points[0]!.total })).sort((a, b) => b.now - a.now);
  const sel = ranked.find((t) => t.teamId === on) ?? ranked[0]!;
  return (
    <section className="panel overflow-hidden">
      <div className="border-b border-border bg-primary/5 px-3 py-2.5">
        <p className="font-display text-base uppercase leading-none">Roster value by week</p>
        <p className="mt-1 text-[11px] text-muted-foreground">Each team's players today, traced back through the season{d.superflex ? " (superflex values)" : ""}. Tap a team to follow its line.</p>
      </div>
      <div className="p-3">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Roster value by week for every team">
          {teams.filter((t) => t.teamId !== sel.teamId).map((t) => <path key={t.teamId} d={path(t.points)} fill="none" className="stroke-muted-foreground" strokeOpacity={0.3} strokeWidth={1.25} />)}
          <path d={path(sel.points)} fill="none" className="stroke-primary" strokeWidth={2.75} strokeLinejoin="round" strokeLinecap="round" />
          {sel.points.map((p, i) => <circle key={p.week} cx={x(i)} cy={y(p.total)} r={2.5} className="fill-primary" />)}
          {weeks.map((w, i) => (i === 0 || i === weeks.length - 1 || i % 2 === 0) && <text key={w} x={x(i)} y={H - 5} textAnchor={i === 0 ? "start" : i === weeks.length - 1 ? "end" : "middle"} className="fill-muted-foreground" fontSize={9}>{w <= 0 ? "Pre" : `Wk ${w}`}</text>)}
        </svg>
        <ul className="mt-2 divide-y divide-border/60">
          {ranked.map((t, i) => {
            const change = t.start > 0 ? Math.round(((t.now - t.start) / t.start) * 100) : 0;
            return (
              <li key={t.teamId}>
                <button type="button" onClick={() => setPick(t.teamId)} aria-pressed={t.teamId === sel.teamId} className={`flex min-h-10 w-full items-center gap-2 px-1 py-1.5 text-left text-[12px] ${t.teamId === sel.teamId ? "font-bold text-primary" : ""}`}>
                  <span className="num w-5 text-muted-foreground">{i + 1}</span>
                  <span className="min-w-0 flex-1 truncate">{t.name}{t.teamId === myTeamId ? " (you)" : ""}</span>
                  <span className={`num w-12 text-right text-[11px] ${change > 0 ? "text-success" : change < 0 ? "text-destructive" : "text-muted-foreground"}`}>{change > 0 ? "+" : ""}{change}%</span>
                </button>
              </li>
            );
          })}
        </ul>
        <p className="mt-2 text-[10px] leading-snug text-muted-foreground">Players only: picks aren't counted. The app started saving values in mid-November, so the chart starts there and gets longer every week.</p>
      </div>
    </section>
  );
}
