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
  // Never hide without a word: if it can't draw, say why, so a missing chart can be reported and fixed.
  if (!d || teams.length < 2 || weeks.length < 2) {
    const why = q.isError ? `It didn't load: ${q.error instanceof Error ? q.error.message : "unknown error"}.`
      : !d ? "It didn't load."
      : (d.counts?.players ?? 0) === 0 ? "No rostered players were found in this league."
      : (d.counts?.withValues ?? 0) === 0 ? `None of this league's ${d.counts?.players} rostered players has a saved dynasty value yet.`
      : "There isn't enough saved value history yet to draw a line (it needs at least two weeks).";
    return (
      <section className="panel p-3">
        <p className="font-display text-base uppercase leading-none">Roster value by week</p>
        <p className="mt-1.5 text-[12px] text-muted-foreground">{why}</p>
        <button type="button" onClick={() => void q.refetch()} className="mt-2 rounded-lg border border-border px-3 py-1.5 text-[11px] font-semibold">Try again</button>
      </section>
    );
  }
  const on = pick ?? myTeamId ?? teams[0]!.teamId;
  const all = teams.flatMap((t) => t.points.map((p) => p.total));
  const lo = Math.min(...all), hi = Math.max(...all);
  const x = (i: number) => L + (i * (W - L - R)) / (weeks.length - 1);
  const y = (v: number) => H - B - ((v - lo) / Math.max(1, hi - lo)) * (H - T - B);
  const path = (pts: { total: number }[], from = 0, to = pts.length - 1) => pts.slice(from, to + 1).map((p, i) => `${i ? "L" : "M"}${x(from + i).toFixed(1)},${y(p.total).toFixed(1)}`).join(" ");
  // Weeks before the app saved values are estimates: drawn dashed, up to the first real week.
  const realIdx = d.realFrom != null ? Math.max(0, weeks.findIndex((w) => w >= d.realFrom!)) : 0;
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
          {realIdx > 0 && <path d={path(sel.points, 0, realIdx)} fill="none" className="stroke-primary" strokeOpacity={0.65} strokeWidth={2.25} strokeDasharray="4 5" strokeLinecap="round" />}
          <path d={path(sel.points, realIdx)} fill="none" className="stroke-primary" strokeWidth={2.75} strokeLinejoin="round" strokeLinecap="round" />
          {sel.points.map((p, i) => <circle key={p.week} cx={x(i)} cy={y(p.total)} r={2.5} className="fill-primary" fillOpacity={i < realIdx ? 0.5 : 1} />)}
          {realIdx > 0 && <line x1={x(realIdx)} x2={x(realIdx)} y1={T} y2={H - B} className="stroke-border" strokeDasharray="2 3" />}
          {weeks.map((w, i) => (i === 0 || i === weeks.length - 1 || (i % 3 === 0 && weeks.length - 1 - i > 1)) && <text key={w} x={x(i)} y={H - 5} textAnchor={i === 0 ? "start" : i === weeks.length - 1 ? "end" : "middle"} className="fill-muted-foreground" fontSize={9}>{w <= 0 ? "Pre" : `Wk ${w}`}</text>)}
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
        <p className="mt-2 text-[10px] leading-snug text-muted-foreground">Players only: picks aren't counted.{realIdx > 0 && d.realFrom != null ? ` The app started saving values in Week ${d.realFrom}. The dashed weeks before it are estimates: each player's first saved value, moved up or down by as much as 25% for how he was playing at the time.` : ""}</p>
      </div>
    </section>
  );
}
