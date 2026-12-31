/**
 * Dynasty > Teams: every team's roster value by week on one chart (value-timeline.ts
 * teamValueLines). Your team is the gold line; tap any team in the list to light its line up.
 * Values are today's rosters traced back, on the dynasty market's scale.
 */
import { under100 } from "@/lib/percents";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown } from "lucide-react";

import { useOpenPlayer } from "@/lib/player-sheet";

import { teamValuesQuery } from "@/lib/value-timeline.functions";

const W = 340, H = 170, L = 8, R = 8, T = 10, B = 20;

export function TeamValueChart({ leagueId, myTeamId }: { leagueId: string | null; myTeamId: string | null }) {
  const q = useQuery(teamValuesQuery(leagueId));
  const [pick, setPick] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const openPlayer = useOpenPlayer();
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
        <p className="mt-1 text-[11px] text-muted-foreground">Each team's players today, traced back through the season{d.superflex ? " (superflex values)" : ""}. Tap a team to follow its line and open its breakdown.</p>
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
            const isOpen = open === t.teamId;
            const players = t.players ?? [];
            const movers = [...players].filter((p) => p.change !== 0).sort((a, b) => b.change - a.change);
            const up = movers.filter((p) => p.change > 0).slice(0, 3), down = movers.filter((p) => p.change < 0).slice(-3).reverse();
            return (
              <li key={t.teamId}>
                <button type="button" onClick={() => { setPick(t.teamId); setOpen(isOpen ? null : t.teamId); }} aria-expanded={isOpen} className={`flex min-h-11 w-full items-center gap-2 px-1 py-1.5 text-left text-[12px] ${t.teamId === sel.teamId ? "font-bold text-primary" : ""}`}>
                  <span className="num w-5 text-muted-foreground">{i + 1}</span>
                  <span className="min-w-0 flex-1 truncate">{t.name}{t.teamId === myTeamId ? " (you)" : ""}</span>
                  <span className={`num w-12 text-right text-[11px] ${change > 0 ? "text-success" : change < 0 ? "text-destructive" : "text-muted-foreground"}`}>{change > 0 ? "+" : ""}{change}%</span>
                  <ChevronDown className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${isOpen ? "rotate-180" : ""}`} />
                </button>
                {isOpen && (
                  <div className="mb-2 space-y-3 rounded-xl border border-border bg-surface-2 p-3 font-normal text-foreground">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">Where the value is</p>
                      <div className="mt-1.5 flex h-3 overflow-hidden rounded-full bg-card" aria-hidden>
                        {(t.share ?? []).map((s, k) => <span key={s.pos} className="h-full bg-primary" style={{ width: `${s.pct}%`, opacity: 1 - k * 0.22 }} />)}
                      </div>
                      <div className="mt-1 flex flex-wrap gap-x-3 text-[11px] text-muted-foreground">{(t.share ?? []).map((s, k) => ({ ...s, pct: under100((t.share ?? []).map((x) => x.pct))[k]! })).map((s) => <span key={s.pos}><b className="text-foreground">{s.pos}</b> {s.pct}%</span>)}</div>
                    </div>
                    {(up.length > 0 || down.length > 0) && (
                      <div className="grid grid-cols-2 gap-2">
                        {[{ label: "Biggest risers", list: up }, { label: "Biggest fallers", list: down }].map((g) => (
                          <div key={g.label}>
                            <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">{g.label}</p>
                            {g.list.length === 0 ? <p className="mt-1 text-[11px] text-muted-foreground">None</p> : g.list.map((p) => (
                              <button key={p.id} type="button" onClick={() => openPlayer(p.id)} className="mt-1 flex w-full items-center gap-1 text-left text-[12px]">
                                <span className="min-w-0 flex-1 truncate">{p.name}</span>
                                <span className={`num text-[11px] font-bold ${p.change > 0 ? "text-success" : "text-destructive"}`}>{p.change > 0 ? "+" : ""}{p.change}</span>
                              </button>
                            ))}
                          </div>
                        ))}
                      </div>
                    )}
                    <div>
                      <div className="grid grid-cols-[1.75rem_minmax(0,1fr)_2.5rem_2.5rem] gap-2 text-[9px] font-bold uppercase tracking-wide text-muted-foreground"><span>Pos</span><span>Player</span><span className="text-right">Value</span><span className="text-right">Move</span></div>
                      {players.map((p) => (
                        <button key={p.id} type="button" onClick={() => openPlayer(p.id)} className="grid min-h-8 w-full grid-cols-[1.75rem_minmax(0,1fr)_2.5rem_2.5rem] items-center gap-2 border-t border-border/60 text-left text-[12px]">
                          <span className="text-[11px] font-bold text-primary">{p.pos}</span>
                          <span className="truncate">{p.name}</span>
                          <span className="num text-right font-bold">{p.grade || "–"}</span>
                          <span className={`num text-right text-[11px] ${p.change > 0 ? "text-success" : p.change < 0 ? "text-destructive" : "text-muted-foreground"}`}>{p.change > 0 ? "+" : ""}{p.change || "·"}</span>
                        </button>
                      ))}
                      <p className="mt-2 text-[10px] leading-snug text-muted-foreground">Value is each player's 1 to 99 Value Grade today. Move is how many points it has changed since Week {d.realFrom ?? "?"}, when values were first saved. Tap a player for his card.</p>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        <p className="mt-2 text-[10px] leading-snug text-muted-foreground">Players only: picks aren't counted.{realIdx > 0 && d.realFrom != null ? ` The app started saving values in Week ${d.realFrom}. The dashed weeks before it are estimates: each player's first saved value, moved up or down by as much as 25% for how he was playing at the time.` : ""}</p>
      </div>
    </section>
  );
}
