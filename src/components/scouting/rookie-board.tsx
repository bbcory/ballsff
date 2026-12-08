/**
 * Scouting hub: Rookie Board (Phase 2). The class in three orders: Overall, This league
 * (the league's scoring and lineup) and My team (your roster's needs). Gold lines split the
 * list into tiers. Tapping the rank shows what moved the player; tapping the name opens his page.
 * The math is lib/rookie-fit.ts.
 */
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowLeft } from "lucide-react";

import { Headshot } from "@/components/draft-night/parts";
import { LoadingLine } from "@/components/loading";
import { GradeBadge, Problem, Trend } from "@/components/prospects/prospect-bits";
import { RowActions } from "@/components/prospects/prospect-tools";
import { useActiveLeague } from "@/lib/active-league";
import { rookieFitQuery } from "@/lib/dynasty-queries";
import { FIT_POS, type FitPos, type Why } from "@/lib/rookie-fit";
import type { RookieFitRow } from "@/lib/rookie-fit.server";

type View = "league" | "mine" | "overall";
const VIEW_KEY = "bb-rookie-board-view";
const VIEWS: [View, string][] = [["league", "This league"], ["mine", "My team"], ["overall", "Overall"]];
const TAG_TONE: Record<string, string> = { Need: "bg-success/15 text-success", Fit: "bg-surface-2 text-muted-foreground", Luxury: "bg-destructive/10 text-destructive" };

export function RookieBoard({ onBack }: { onBack: () => void }) {
  const { activeLeagueId } = useActiveLeague();
  const q = useQuery(rookieFitQuery(activeLeagueId));
  const [view, setViewState] = useState<View>(() => { try { const v = sessionStorage.getItem(VIEW_KEY); return v === "mine" || v === "overall" ? v : "league"; } catch { return "league"; } });
  const setView = (v: View) => { setViewState(v); try { sessionStorage.setItem(VIEW_KEY, v); } catch { /* storage unavailable */ } };
  const [pos, setPos] = useState<FitPos | null>(null);
  const [openWhy, setOpenWhy] = useState<string | null>(null);

  const d = q.data;
  const shown: View = view === "mine" && d && !d.hasTeam ? "league" : view;
  const rows = (d?.rows ?? []).filter((r) => !pos || r.pos === pos).sort((a, b) => a.rank[shown] - b.rank[shown]).slice(0, 80);
  const rules = d?.rules;
  const ruleLine = rules ? [rules.superflex ? "Superflex" : "One quarterback", rules.ppr >= 0.9 ? "full point per catch" : rules.ppr <= 0.1 ? "no points per catch" : "half point per catch", rules.tePremium > 0 ? `TE premium +${rules.tePremium}` : null, `${rules.starters.RB} RB, ${rules.starters.WR} WR, ${rules.starters.TE} TE start`].filter(Boolean).join(" · ") : "";

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <button type="button" onClick={onBack} aria-label="Back to Scouting" className="-ml-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted-foreground active:bg-surface-2"><ArrowLeft className="h-5 w-5" /></button>
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-2xl uppercase leading-none">Rookie Board</h1>
          <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{d ? `${d.year} class · ${d.leagueName}` : "Loading the class"}</p>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-1 rounded-xl border border-border bg-surface-2 p-1">
        {VIEWS.map(([k, label]) => (
          <button key={k} type="button" disabled={k === "mine" && d != null && !d.hasTeam} onClick={() => setView(k)} className={`h-9 rounded-lg text-[11px] font-bold uppercase tracking-wide disabled:opacity-40 ${shown === k ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>{label}</button>
        ))}
      </div>
      <div className="flex gap-1.5">
        {([null, ...FIT_POS] as (FitPos | null)[]).map((p) => (
          <button key={p ?? "all"} type="button" onClick={() => setPos(p)} className={`h-8 flex-1 rounded-full border text-[11px] font-bold ${pos === p ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground"}`}>{p ?? "All"}</button>
        ))}
      </div>
      {q.isLoading ? <LoadingLine>Ranking the class for your league…</LoadingLine> : q.error ? <Problem error={q.error} /> : !rows.length ? (
        <p className="panel p-4 text-sm text-muted-foreground">The {d?.year} class isn't loaded yet.</p>
      ) : (
        <>
          <p className="px-1 text-[11px] leading-snug text-muted-foreground">
            {shown === "league" ? `Ranked for this league: ${ruleLine}.` : shown === "mine" ? "Ranked for your roster: thin positions move up, full ones move down." : "The class on its own, in a standard one-quarterback league."} Tap a rank to see why.
          </p>
          <div className="overflow-hidden rounded-2xl border border-border bg-card">
            {rows.map((r, i) => {
              const prev = rows[i - 1];
              const newTier = !pos && prev != null && prev.tier[shown] !== r.tier[shown];
              const why = whyLines(r, shown);
              const open = openWhy === r.id;
              return (
                <div key={r.id} className={i > 0 && !newTier ? "border-t border-border" : ""}>
                  {(newTier || (i === 0 && !pos)) && (
                    <div className={`flex items-center gap-2 px-3 py-1 ${i > 0 ? "border-t-2 border-primary/60" : ""} bg-primary/5`}>
                      <span className="text-[9px] font-black uppercase tracking-[0.18em] text-primary">Tier {r.tier[shown]}</span>
                    </div>
                  )}
                  <div className="flex items-center gap-2 px-2 py-2">
                    <button type="button" onClick={() => setOpenWhy(open ? null : r.id)} aria-label={`Why ${r.name} is ranked here`} className={`num flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-sm font-extrabold ${open ? "bg-primary text-primary-foreground" : r.rank[shown] <= 3 ? "bg-primary/15 text-primary" : "bg-surface-2 text-foreground/80"}`}>{r.rank[shown]}</button>
                    <Link to="/trades" search={{ hub: "player", p: r.id } as never} className="flex min-w-0 flex-1 items-center gap-2.5">
                      <Headshot src={r.headshot} name={r.name} className="h-9 w-9 text-xs" />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5"><span className="truncate text-sm font-bold">{r.name}</span><Trend n={r.trend} /></span>
                        <span className="block truncate text-[11px] text-muted-foreground">{[r.pos, r.school, r.classYear, r.size].filter(Boolean).join(" · ")}</span>
                        <span className="block truncate text-[11px] text-foreground/75">{r.mockPick ? `Mock: pick ${r.mockPick}${r.mockTeam ? `, ${r.mockTeam}` : ""}` : r.boardRank ? `Outside board #${r.boardRank}` : "Outside the mock"}</span>
                      </span>
                      {shown === "mine" && <span className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wide ${TAG_TONE[r.tag]}`}>{r.tag}</span>}
                      {shown !== "overall" && r.rank[shown] !== r.rank.overall && <Moved from={r.rank.overall} to={r.rank[shown]} />}
                      {r.letter && <GradeBadge letter={r.letter} className="h-8 w-8 text-base" />}
                    </Link>
                    {d && <RowActions id={r.id} sport="nfl" year={d.year} />}
                  </div>
                  {open && (
                    <ul className="space-y-1 border-t border-border bg-surface-2/60 px-3 py-2 text-[12px] leading-snug">
                      {r.note && <li className="pb-1 text-[12px] font-semibold text-foreground">{r.note}</li>}
                      {r.stat && r.stat.labels.length > 0 && (
                        <li className="grid grid-cols-4 gap-1 pb-1.5">
                          {r.stat.labels.map((l, k) => <span key={l} className="rounded-md border border-border bg-card py-1 text-center"><span className="num block text-[13px] font-extrabold">{r.stat!.values[k]}</span><span className="block text-[8px] font-bold uppercase tracking-wide text-muted-foreground">{l}</span></span>)}
                        </li>
                      )}
                      {why.map((w) => (
                        <li key={w.text} className="flex items-start gap-2">
                          <span className={`num w-10 shrink-0 text-right font-bold ${w.pct > 0 ? "text-success" : w.pct < 0 ? "text-destructive" : "text-muted-foreground"}`}>{w.pct ? `${w.pct > 0 ? "+" : ""}${w.pct}%` : "·"}</span>
                          <span className="min-w-0 flex-1 text-foreground/90">{w.text}</span>
                        </li>
                      ))}
                      <li className="pt-0.5 text-[11px] text-muted-foreground">Overall #{r.rank.overall} · This league #{r.rank.league}{d?.hasTeam ? ` · My team #${r.rank.mine}` : ""}</li>
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

/** Spots gained or lost against the overall order in the view being shown. */
function Moved({ from, to }: { from: number; to: number }) {
  const n = from - to;
  return <span className={`num shrink-0 text-[10px] font-bold ${n > 0 ? "text-success" : "text-destructive"}`}>{n > 0 ? `+${n}` : n}</span>;
}

function whyLines(r: RookieFitRow, view: View): Why[] {
  const lines = [...r.why.overall];
  if (view !== "overall") lines.push(...r.why.league);
  if (view === "mine") lines.push(...r.why.mine);
  if (view !== "overall" && !r.why.league.length) lines.push({ text: `This league's rules don't move ${r.pos === "QB" ? "quarterbacks" : r.pos === "RB" ? "running backs" : r.pos === "WR" ? "receivers" : "tight ends"}`, pct: 0 });
  if (view === "mine" && !r.why.mine.length) lines.push({ text: `Your ${r.pos} room is set: no move either way`, pct: 0 });
  return lines;
}
