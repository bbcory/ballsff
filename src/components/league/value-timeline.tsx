/**
 * Player card: "Value this season" (Dec 10, 2026, Cory: see someone's value and how it changed
 * through the season by week, different for dynasty and redraft). One card above the card's
 * tabs: the grade now, the change since week 1 and over the last four weeks, the season's high
 * and low, a line you can tap week by week, and the full week list behind "Every week".
 * Dynasty opens first in a dynasty league, redraft everywhere else. Math: lib/value-timeline.ts.
 */
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, ChevronDown, Minus } from "lucide-react";

import { readTimeline } from "@/lib/value-timeline";
import { valueTimelineQuery } from "@/lib/value-timeline.functions";

type Mode = "dynasty" | "redraft";
interface Point { week: number; grade: number; posRank?: number; pts?: number | null }
const wk = (w: number) => (w <= 0 ? "Pre" : `Wk ${w}`);

function Delta({ n, big = false }: { n: number; big?: boolean }) {
  const Icon = n > 0 ? ArrowUp : n < 0 ? ArrowDown : Minus;
  return <span className={`inline-flex items-center gap-0.5 font-bold tabular-nums ${big ? "text-sm" : "text-[11px]"} ${n > 0 ? "text-success" : n < 0 ? "text-destructive" : "text-muted-foreground"}`}><Icon className={big ? "h-3.5 w-3.5" : "h-3 w-3"} />{n === 0 ? "0" : Math.abs(n)}</span>;
}

export function ValueTimelineCard({ playerId, leagueId, position }: { playerId: string | null; leagueId: string | null; position: string }) {
  const on = ["QB", "RB", "WR", "TE"].includes(position.split("/")[0] ?? "");
  const q = useQuery({ ...valueTimelineQuery(playerId, leagueId), enabled: Boolean(playerId) && on });
  const d = q.data;
  const [picked, setPicked] = useState<Mode | null>(null);
  const [sf, setSf] = useState<boolean | null>(null);
  const [at, setAt] = useState<number | null>(null);
  const [all, setAll] = useState(false);

  const superflex = sf ?? d?.superflex ?? false;
  const has = { dynasty: (d?.dynasty.length ?? 0) > 0, redraft: (d?.redraft.length ?? 0) > 0 };
  const mode: Mode = picked ?? (d?.dynastyLeague && has.dynasty ? "dynasty" : has.redraft ? "redraft" : "dynasty");
  const points: Point[] = useMemo(() => {
    if (!d) return [];
    return mode === "dynasty" ? d.dynasty.map((p) => ({ week: p.week, grade: superflex ? p.sfGrade : p.grade })) : d.redraft.map((p) => ({ week: p.week, grade: p.grade, posRank: p.posRank, pts: p.pts }));
  }, [d, mode, superflex]);
  const read = useMemo(() => readTimeline(points), [points]);
  if (!on || q.isLoading || !d || (!has.dynasty && !has.redraft)) return null;

  const sel = points.find((p) => p.week === at) ?? points[points.length - 1] ?? null;
  const prev = sel ? points[points.indexOf(sel) - 1] ?? null : null;
  // Chart geometry: weeks left to right, grade 1-99 bottom to top, padded to the season's own range.
  const W = 320, H = 96, PX = 8, PY = 10;
  const lo = Math.max(1, Math.min(...points.map((p) => p.grade)) - 6), hi = Math.min(99, Math.max(...points.map((p) => p.grade)) + 6);
  const x = (i: number) => (points.length <= 1 ? W / 2 : PX + (i * (W - 2 * PX)) / (points.length - 1));
  const y = (g: number) => H - PY - ((g - lo) / Math.max(1, hi - lo)) * (H - 2 * PY);
  const line = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.grade).toFixed(1)}`).join(" ");

  return (
    <section className="mt-4 overflow-hidden rounded-2xl border border-primary/40 bg-card">
      <header className="flex items-center gap-2 border-b border-border bg-primary/5 px-3 py-2">
        <p className="min-w-0 flex-1 font-display text-base uppercase leading-none">Value this season</p>
        <div className="grid grid-cols-2 gap-0.5 rounded-lg border border-border bg-surface-2 p-0.5">
          {(["dynasty", "redraft"] as const).map((m) => (
            <button key={m} type="button" disabled={!has[m]} onClick={() => { setPicked(m); setAt(null); }} className={`h-7 rounded-md px-2.5 text-[10px] font-bold uppercase tracking-wide disabled:opacity-35 ${mode === m ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>{m}</button>
          ))}
        </div>
      </header>
      {!read || !sel ? (
        <p className="p-3 text-[12px] text-muted-foreground">{mode === "dynasty" ? "No dynasty value on record for him this season." : "He hasn't played a game this season, so there's no redraft value yet."}</p>
      ) : (
        <div className="p-3">
          <div className="flex items-end gap-3">
            <div className="text-center">
              <p className="num font-display text-5xl leading-none text-primary">{read.now}</p>
              <p className="mt-0.5 text-[9px] font-bold uppercase tracking-wide text-muted-foreground">Value now</p>
            </div>
            <div className="min-w-0 flex-1 space-y-1 pb-0.5 text-[12px]">
              <p className="flex items-center gap-1.5"><Delta n={read.change} big /><span className="text-muted-foreground">since {wk(points[0]!.week)} ({read.start})</span></p>
              {read.last4 != null && <p className="flex items-center gap-1.5"><Delta n={read.last4} /><span className="text-muted-foreground">over the last 4 weeks</span></p>}
              <p className="text-[11px] text-muted-foreground">High <span className="font-bold text-foreground">{read.high.grade}</span> ({wk(read.high.week)}) · Low <span className="font-bold text-foreground">{read.low.grade}</span> ({wk(read.low.week)})</p>
            </div>
          </div>
          <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 w-full text-primary" role="img" aria-label={`${mode} value by week`}>
            <line x1={PX} x2={W - PX} y1={y(read.start)} y2={y(read.start)} stroke="currentColor" strokeOpacity={0.25} strokeDasharray="3 4" />
            <path d={`${line} L${x(points.length - 1).toFixed(1)},${H} L${x(0).toFixed(1)},${H} Z`} fill="currentColor" fillOpacity={0.1} />
            <path d={line} fill="none" stroke="currentColor" strokeWidth={2.25} strokeLinejoin="round" strokeLinecap="round" />
            {points.map((p, i) => (
              <g key={p.week} onClick={() => setAt(p.week)} className="cursor-pointer">
                <rect x={x(i) - Math.max(6, (W - 2 * PX) / Math.max(1, points.length) / 2)} y={0} width={Math.max(12, (W - 2 * PX) / Math.max(1, points.length))} height={H} fill="transparent" />
                <circle cx={x(i)} cy={y(p.grade)} r={p.week === sel.week ? 5 : 2.5} fill="currentColor" stroke="var(--color-card, transparent)" strokeWidth={p.week === sel.week ? 2 : 0} />
              </g>
            ))}
          </svg>
          <div className="flex justify-between px-1 text-[9px] font-bold uppercase tracking-wide text-muted-foreground"><span>{wk(points[0]!.week)}</span><span>Tap a week</span><span>{wk(points[points.length - 1]!.week)}</span></div>

          <div className="mt-2 flex items-center gap-3 rounded-xl border border-border bg-surface-2 px-3 py-2">
            <p className="w-12 shrink-0 font-display text-lg leading-none">{wk(sel.week)}</p>
            <p className="num w-9 shrink-0 text-center font-display text-2xl leading-none text-primary">{sel.grade}</p>
            <div className="min-w-0 flex-1 text-[11px] leading-snug text-muted-foreground">
              {prev ? <p className="flex items-center gap-1"><Delta n={sel.grade - prev.grade} /> from {wk(prev.week)}</p> : <p>His first week on record</p>}
              {mode === "redraft" && <p>{position.split("/")[0]}{sel.posRank} for the rest of the season{sel.pts != null ? ` · scored ${sel.pts.toFixed(1)} that week` : " · didn't play that week"}</p>}
            </div>
          </div>

          {mode === "dynasty" && (
            <div className="mt-2 flex items-center gap-2 text-[11px] text-muted-foreground">
              <span>League type</span>
              <div className="grid grid-cols-2 gap-0.5 rounded-lg border border-border bg-surface-2 p-0.5">
                {([[false, "1 QB"], [true, "Superflex"]] as const).map(([k, label]) => (
                  <button key={label} type="button" onClick={() => setSf(k)} className={`h-6 rounded-md px-2 text-[10px] font-bold uppercase ${superflex === k ? "bg-primary text-primary-foreground" : ""}`}>{label}</button>
                ))}
              </div>
            </div>
          )}
          <p className="mt-2 text-[11px] leading-snug text-muted-foreground">
            {mode === "dynasty"
              ? "Dynasty value is his long-term trade value: where the dynasty market had him at the end of each week. Age, role and draft capital move it, not just last week's score."
              : "Redraft value is what he's worth for the rest of this season, rebuilt each week from his games so far (full PPR). Recent games count a little more, missed weeks pull it down. 25 is the last startable player at his position; 99 is the most valuable player that week."}
          </p>

          <button type="button" onClick={() => setAll((v) => !v)} className="mt-2 flex w-full items-center justify-center gap-1 rounded-lg border border-border py-1.5 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Every week<ChevronDown className={`h-3.5 w-3.5 transition-transform ${all ? "rotate-180" : ""}`} /></button>
          {all && (
            <table className="mt-2 w-full text-[12px]">
              <thead><tr className="text-left text-[9px] uppercase tracking-wide text-muted-foreground"><th className="py-1 font-bold">Week</th><th className="font-bold">Value</th><th className="font-bold">Change</th>{mode === "redraft" && <><th className="font-bold">Rank</th><th className="text-right font-bold">Points</th></>}</tr></thead>
              <tbody>
                {[...points].reverse().map((p) => {
                  const before = points[points.indexOf(p) - 1];
                  return (
                    <tr key={p.week} className="border-t border-border">
                      <td className="py-1.5 font-bold">{wk(p.week)}</td>
                      <td className="num font-display text-base text-primary">{p.grade}</td>
                      <td>{before ? <Delta n={p.grade - before.grade} /> : <span className="text-muted-foreground">·</span>}</td>
                      {mode === "redraft" && <><td className="text-muted-foreground">{position.split("/")[0]}{p.posRank}</td><td className="num text-right">{p.pts != null ? p.pts.toFixed(1) : "–"}</td></>}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}
    </section>
  );
}
