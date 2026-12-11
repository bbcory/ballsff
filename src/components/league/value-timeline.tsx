/**
 * Player card: "Value this season" (Dec 10, 2026; second pass the same day after Cory's review:
 * slow, plain, short history, a scale that didn't read right, weak controls).
 *
 *   - One big Dynasty | Redraft switch on top. Dynasty opens first in a dynasty league.
 *   - The grade now with a plain tier word and his position rank, so the number means something.
 *   - A chart you drag a finger across (or step with the arrows) to read any week, with the
 *     reason under it: what he scored, or what the market and his play did.
 *   - Dynasty covers the whole season; weeks from before the app saved the market are dashed.
 *   - A placeholder holds the space while it loads, and the phone keeps the last copy.
 * Math: lib/value-timeline.ts.
 */
import { useId, useMemo, useState, type PointerEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, ChevronDown, ChevronLeft, ChevronRight, Minus } from "lucide-react";

import { valueGradeTier } from "@/lib/trade-scale";
import { readTimeline, redraftTier } from "@/lib/value-timeline";
import { valueTimelineQuery } from "@/lib/value-timeline.functions";

type Mode = "dynasty" | "redraft";
interface Point { week: number; grade: number; est?: boolean; posRank?: number; pts?: number | null; avg?: number; market?: number; play?: number }
const wk = (w: number) => (w <= 0 ? "Preseason" : `Week ${w}`);
const wkShort = (w: number) => (w <= 0 ? "Pre" : `Wk ${w}`);
const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`);

function Delta({ n, big = false }: { n: number; big?: boolean }) {
  const Icon = n > 0 ? ArrowUp : n < 0 ? ArrowDown : Minus;
  return <span className={`inline-flex items-center gap-0.5 font-bold tabular-nums ${big ? "text-base" : "text-[12px]"} ${n > 0 ? "text-success" : n < 0 ? "text-destructive" : "text-muted-foreground"}`}><Icon className={big ? "h-4 w-4" : "h-3 w-3"} />{Math.abs(n)}</span>;
}

function Seg<T extends string>({ value, options, onPick, small = false }: { value: T; options: { key: T; label: string; off?: boolean }[]; onPick: (k: T) => void; small?: boolean }) {
  return (
    <div className="grid gap-1 rounded-xl border border-border bg-surface-2 p-1" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map((o) => (
        <button key={o.key} type="button" disabled={o.off} aria-pressed={value === o.key} onClick={() => onPick(o.key)} className={`rounded-lg font-bold uppercase tracking-wide transition-colors disabled:opacity-35 ${small ? "h-8 text-[11px]" : "h-10 text-[13px]"} ${value === o.key ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground"}`}>{o.label}</button>
      ))}
    </div>
  );
}

const W = 340, H = 156, L = 26, R = 12, T = 22, B = 20;

export function ValueTimelineCard({ playerId, leagueId, position }: { playerId: string | null; leagueId: string | null; position: string }) {
  const pos = position.split("/")[0] ?? "";
  const on = ["QB", "RB", "WR", "TE"].includes(pos);
  const q = useQuery({ ...valueTimelineQuery(playerId, leagueId, pos), enabled: Boolean(playerId) && on });
  const d = q.data;
  const gid = useId().replace(/:/g, "");
  const [picked, setPicked] = useState<Mode | null>(null);
  const [sf, setSf] = useState<boolean | null>(null);
  const [at, setAt] = useState<number | null>(null);
  const [open, setOpen] = useState<"how" | "weeks" | null>(null);

  const superflex = sf ?? d?.superflex ?? false;
  const has = { dynasty: (d?.dynasty?.length ?? 0) > 0, redraft: (d?.redraft?.length ?? 0) > 0 };
  const mode: Mode = picked ?? (d?.dynastyLeague && has.dynasty ? "dynasty" : has.redraft ? "redraft" : "dynasty");
  const points: Point[] = useMemo(() => (!d ? [] : mode === "dynasty" ? ((superflex ? d.dynastySf : d.dynasty) ?? []) : (d.redraft ?? [])), [d, mode, superflex]);
  const read = useMemo(() => readTimeline(points), [points]);

  if (!on) return null;
  if (q.isLoading) {
    return (
      <section className="mt-4 rounded-2xl border border-primary/40 bg-card p-3" aria-busy="true">
        <p className="font-display text-base uppercase leading-none">Value this season</p>
        <div className="mt-3 h-10 animate-pulse rounded-xl bg-surface-2" />
        <div className="mt-3 h-[72px] animate-pulse rounded-xl bg-surface-2" />
        <div className="mt-3 h-36 animate-pulse rounded-xl bg-surface-2" />
      </section>
    );
  }
  if (!d || (!has.dynasty && !has.redraft)) return null;

  const n = points.length;
  const selIdx = Math.max(0, at == null ? n - 1 : points.findIndex((p) => p.week === at) < 0 ? n - 1 : points.findIndex((p) => p.week === at));
  const sel = points[selIdx] ?? null, prev = selIdx > 0 ? points[selIdx - 1]! : null;
  const last = points[n - 1] ?? null;
  const tier = (g: number) => (mode === "dynasty" ? valueGradeTier(g) : redraftTier(g));
  const rankNow = mode === "dynasty" ? (superflex ? d.dynastySfRank : d.dynastyRank) : last?.posRank ?? null;

  // Chart: weeks left to right, grade bottom to top, zoomed to his own season (at least 20 points tall).
  let lo = 0, hi = 100;
  if (n) {
    lo = Math.floor((Math.min(...points.map((p) => p.grade)) - 5) / 5) * 5; hi = Math.ceil((Math.max(...points.map((p) => p.grade)) + 5) / 5) * 5;
    while (hi - lo < 20) { if (hi < 100) hi += 5; if (hi - lo < 20 && lo > 0) lo -= 5; }
    lo = Math.max(0, lo); hi = Math.min(100, hi);
  }
  const x = (i: number) => (n <= 1 ? (L + W - R) / 2 : L + (i * (W - L - R)) / (n - 1));
  const y = (g: number) => H - B - ((g - lo) / Math.max(1, hi - lo)) * (H - T - B);
  const path = (from: number, to: number) => points.slice(from, to + 1).map((p, i) => `${i ? "L" : "M"}${x(from + i).toFixed(1)},${y(p.grade).toFixed(1)}`).join(" ");
  const firstReal = Math.max(0, points.findIndex((p) => !p.est));
  const hasEst = points.some((p) => p.est);
  const every = n <= 9 ? 1 : n <= 14 ? 2 : 3;
  const scrub = (e: PointerEvent<SVGSVGElement>) => {
    if (n <= 1) return;
    const box = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - box.left) / Math.max(1, box.width)) * W;
    setAt(points[Math.max(0, Math.min(n - 1, Math.round(((px - L) / (W - L - R)) * (n - 1))))]!.week);
  };
  const step = (by: number) => setAt(points[Math.max(0, Math.min(n - 1, selIdx + by))]!.week);

  let why = "";
  if (sel && mode === "redraft") why = sel.pts != null ? `Scored ${sel.pts.toFixed(1)} · averaging ${(sel.avg ?? 0).toFixed(1)} a game · ${pos}${sel.posRank}` : `Didn't play · ${pos}${sel.posRank}`;
  else if (sel) why = sel.est ? "Our estimate from how he was playing" : `Market ${sel.market}${sel.play ? ` · ${signed(sel.play)} for how he's playing` : " · no change for his play"}`;

  return (
    <section className="mt-4 overflow-hidden rounded-2xl border border-primary/40 bg-card">
      <div className="border-b border-border bg-primary/5 p-3">
        <p className="font-display text-base uppercase leading-none">Value this season</p>
        <div className="mt-2">
          <Seg value={mode} onPick={(m) => { setPicked(m); setAt(null); }} options={[{ key: "dynasty", label: "Dynasty", off: !has.dynasty }, { key: "redraft", label: "Redraft", off: !has.redraft }]} />
        </div>
        {mode === "dynasty" && (
          <div className="mt-1.5">
            <Seg small value={superflex ? "sf" : "one"} onPick={(k) => setSf(k === "sf")} options={[{ key: "one", label: "1 QB league" }, { key: "sf", label: "Superflex league" }]} />
          </div>
        )}
      </div>

      {!read || !sel || !last ? (
        <p className="p-3 text-[13px] text-muted-foreground">{mode === "dynasty" ? "No dynasty value on record for him this season." : "No redraft value yet: he hasn't played enough this season to rank."}</p>
      ) : (
        <div className="p-3">
          <div className="flex items-center gap-3">
            <div className="grid h-[76px] w-[76px] shrink-0 place-items-center rounded-2xl border border-primary/50 bg-primary/10">
              <span className="num font-display text-[44px] leading-none text-primary">{read.now}</span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-xl uppercase leading-tight">{tier(read.now)}</p>
              <p className="text-[12px] text-muted-foreground">{rankNow ? `${pos}${rankNow} ${mode === "dynasty" ? "in dynasty" : "for the rest of the season"}` : mode === "dynasty" ? "Long-term trade value" : "Rest-of-season value"}</p>
              <p className="mt-1 flex items-center gap-1.5 text-[12px] text-muted-foreground"><Delta n={read.change} big />since {wkShort(points[0]!.week)}</p>
            </div>
          </div>

          <svg viewBox={`0 0 ${W} ${H}`} className="mt-3 w-full select-none text-primary" style={{ touchAction: "pan-y" }} role="img" aria-label={`${mode} value by week`} onPointerDown={scrub} onPointerMove={(e) => { if (e.pointerType !== "mouse" || e.buttons) scrub(e); }}>
            <defs>
              <linearGradient id={`vt${gid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="currentColor" stopOpacity={0.28} /><stop offset="100%" stopColor="currentColor" stopOpacity={0} /></linearGradient>
            </defs>
            {[lo, (lo + hi) / 2, hi].map((g) => (
              <g key={g}>
                <line x1={L} x2={W - R} y1={y(g)} y2={y(g)} className="stroke-border" strokeWidth={1} />
                <text x={L - 6} y={y(g) + 3} textAnchor="end" className="fill-muted-foreground" fontSize={9}>{Math.round(g)}</text>
              </g>
            ))}
            {points.map((p, i) => (i % every === 0 || i === n - 1) && !(i !== n - 1 && n - 1 - i < every) && (
              <text key={p.week} x={x(i)} y={H - 5} textAnchor="middle" className="fill-muted-foreground" fontSize={9}>{p.week <= 0 ? "Pre" : p.week}</text>
            ))}
            {n > 1 && <path d={`${path(0, n - 1)} L${x(n - 1).toFixed(1)},${H - B} L${x(0).toFixed(1)},${H - B} Z`} fill={`url(#vt${gid})`} />}
            {hasEst && firstReal > 0 && <path d={path(0, firstReal)} fill="none" stroke="currentColor" strokeOpacity={0.6} strokeWidth={2} strokeDasharray="4 5" strokeLinecap="round" />}
            {n > 1 && <path d={path(hasEst ? firstReal : 0, n - 1)} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />}
            {points.map((p, i) => <circle key={p.week} cx={x(i)} cy={y(p.grade)} r={2.25} fill="currentColor" fillOpacity={p.est ? 0.5 : 1} />)}
            <line x1={x(selIdx)} x2={x(selIdx)} y1={T - 4} y2={H - B} stroke="currentColor" strokeOpacity={0.45} strokeWidth={1} />
            <circle cx={x(selIdx)} cy={y(sel.grade)} r={5.5} fill="currentColor" stroke="var(--color-card)" strokeWidth={2.5} />
            <g transform={`translate(${Math.max(L + 14, Math.min(W - R - 14, x(selIdx)))}, 9)`}>
              <rect x={-15} y={-9} width={30} height={17} rx={6} fill="var(--color-primary)" />
              <text textAnchor="middle" y={3.5} fontSize={11} fontWeight={700} fill="var(--color-primary-foreground)">{sel.grade}</text>
            </g>
          </svg>

          <div className="mt-1 flex items-stretch gap-1 rounded-xl border border-border bg-surface-2 p-1">
            <button type="button" aria-label="Earlier week" disabled={selIdx <= 0} onClick={() => step(-1)} className="grid w-11 shrink-0 place-items-center rounded-lg bg-card disabled:opacity-30"><ChevronLeft className="h-5 w-5" /></button>
            <div className="min-w-0 flex-1 py-1 text-center">
              <p className="flex items-center justify-center gap-2 font-display text-base uppercase leading-tight">{wk(sel.week)}<span className="num text-primary">{sel.grade}</span>{prev && <Delta n={sel.grade - prev.grade} />}</p>
              <p className="truncate text-[11px] text-muted-foreground">{why}</p>
            </div>
            <button type="button" aria-label="Later week" disabled={selIdx >= n - 1} onClick={() => step(1)} className="grid w-11 shrink-0 place-items-center rounded-lg bg-card disabled:opacity-30"><ChevronRight className="h-5 w-5" /></button>
          </div>
          <p className="mt-1 text-center text-[10px] text-muted-foreground">Drag across the chart or use the arrows to read any week{hasEst ? ". Dashed weeks are estimates." : "."}</p>

          <div className="mt-2 grid grid-cols-3 gap-1.5 text-center">
            {[
              { label: "Last 4 weeks", node: read.last4 != null ? <Delta n={read.last4} big /> : <span className="text-muted-foreground">·</span> },
              { label: `High · ${wkShort(read.high.week)}`, node: <span className="num font-display text-lg leading-none">{read.high.grade}</span> },
              { label: `Low · ${wkShort(read.low.week)}`, node: <span className="num font-display text-lg leading-none">{read.low.grade}</span> },
            ].map((c) => (
              <div key={c.label} className="rounded-xl border border-border bg-surface-2 px-1 py-2">
                <div className="flex h-5 items-center justify-center">{c.node}</div>
                <p className="mt-1 text-[9px] font-bold uppercase tracking-wide text-muted-foreground">{c.label}</p>
              </div>
            ))}
          </div>

          <div className="mt-2 grid grid-cols-2 gap-1.5">
            {([["how", "What the number means"], ["weeks", "Every week"]] as const).map(([k, label]) => (
              <button key={k} type="button" aria-expanded={open === k} onClick={() => setOpen(open === k ? null : k)} className={`flex h-9 items-center justify-center gap-1 rounded-lg border text-[11px] font-bold uppercase tracking-wide ${open === k ? "border-primary/60 text-foreground" : "border-border text-muted-foreground"}`}>{label}<ChevronDown className={`h-3.5 w-3.5 transition-transform ${open === k ? "rotate-180" : ""}`} /></button>
            ))}
          </div>

          {open === "how" && (
            <div className="mt-2 space-y-2 rounded-xl border border-border bg-surface-2 p-3 text-[12px] leading-snug text-muted-foreground">
              {mode === "dynasty" ? (
                <>
                  <p><span className="font-bold text-foreground">Dynasty value</span> is what he's worth in a trade for years, not weeks. It starts from the dynasty trade market and moves up or down by as much as 8 points for how he's playing this season, so a breakout or a slump shows up even when the market is slow to react.</p>
                  {hasEst && d.marketFrom != null && <p>The app started saving market values in {wk(d.marketFrom)}. Earlier weeks (dashed) are our estimate: that first market value, adjusted for how he was playing at the time.</p>}
                  <p>90+ elite · 80+ every-week starter · 68+ solid starter · 55+ flex · 35+ bench.</p>
                </>
              ) : (
                <>
                  <p><span className="font-bold text-foreground">Redraft value</span> is what he's worth for the rest of this season only. It's rebuilt after every week from his games so far ({d.redraftScoring ?? "full PPR"}): his last three games count a little more than his season average, and missing two or more weeks in a row pulls it down.</p>
                  <p>55 is the last startable {pos} ({pos}{pos === "QB" ? (d.superflex ? 24 : 12) : pos === "TE" ? 12 : pos === "RB" ? 30 : 36}). 99 is the most valuable player in fantasy that week.</p>
                  <p>90+ elite · 78+ every-week starter · 65+ solid starter · 55+ fringe starter · 35+ bench · under 35 waiver wire.</p>
                  <p>It updates once each week's games are final.</p>
                </>
              )}
            </div>
          )}

          {open === "weeks" && (
            <table className="mt-2 w-full text-[12px]">
              <thead><tr className="text-left text-[9px] uppercase tracking-wide text-muted-foreground"><th className="py-1 font-bold">Week</th><th className="font-bold">Value</th><th className="font-bold">Change</th>{mode === "redraft" ? <><th className="font-bold">Rank</th><th className="text-right font-bold">Points</th></> : <><th className="font-bold">Market</th><th className="text-right font-bold">Play</th></>}</tr></thead>
              <tbody>
                {[...points].reverse().map((p) => {
                  const before = points[points.indexOf(p) - 1];
                  return (
                    <tr key={p.week} onClick={() => setAt(p.week)} className={`border-t border-border ${p.week === sel.week ? "bg-primary/5" : ""}`}>
                      <td className="py-2 font-bold">{wkShort(p.week)}{p.est && <span className="ml-1 text-[9px] font-normal uppercase text-muted-foreground">est.</span>}</td>
                      <td className="num font-display text-base text-primary">{p.grade}</td>
                      <td>{before ? <Delta n={p.grade - before.grade} /> : <span className="text-muted-foreground">·</span>}</td>
                      {mode === "redraft"
                        ? <><td className="text-muted-foreground">{pos}{p.posRank}</td><td className="num text-right">{p.pts != null ? p.pts.toFixed(1) : "–"}</td></>
                        : <><td className="num text-muted-foreground">{p.est ? "–" : p.market}</td><td className="num text-right text-muted-foreground">{p.play ? signed(p.play) : "0"}</td></>}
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
