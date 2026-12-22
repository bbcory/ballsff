/**
 * History front page (History 2.0, Dec 21, 2026, Cory: "more user friendly, more easily accessible"):
 * champions by year, every season one tap from its bracket, the all-time table and the headline records.
 */
import { Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { ChevronRight, Crown, Flame, Trophy } from "lucide-react";

import { winPct } from "@/lib/league-lore";
import { GameLink, LoreState, useLore } from "@/components/history/lore";
import { seasonInProgress } from "@/components/history/season-views";
import { seasonBracket } from "@/lib/history-season";

export function HistoryOverview() {
  const q = useLore();
  const data = q.data;
  const seasons = useMemo(() => {
    if (!data) return [];
    return data.seasons.map((s) => {
      const live = seasonInProgress(data.games, s.season);
      const br = seasonBracket(data.games, s.season, live);
      return { season: s.season, champion: br?.champion ?? s.trophies.champion, runnerUp: br?.runnerUp ?? s.trophies.runnerUp, regTop: s.trophies.regTop, size: br?.size ?? 0, live: live && !br?.champion, teams: s.standings.length };
    });
  }, [data]);
  const name = q.name;
  const careers = data?.careers ?? [];
  const games = data?.games.length ?? 0;
  const first = seasons.at(-1)?.season;
  const defending = seasons.find((s) => s.champion);
  const r = data?.records;
  const winStreak = r?.streaks.find((s) => s.kind === "W");
  return (
    <LoreState q={q}>
      <section className="panel mb-4 overflow-hidden">
        <div className="flex items-center gap-3 bg-primary/10 p-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary/20 text-primary"><Trophy className="h-6 w-6" aria-hidden /></div>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold uppercase tracking-widest text-primary">{defending ? `Defending champion · ${defending.season}` : "League history"}</p>
            <p className="truncate text-lg font-black">{defending?.champion ? name(defending.champion) : "Crown still up for grabs"}</p>
            <p className="text-xs text-muted-foreground">{seasons.length} season{seasons.length === 1 ? "" : "s"}{first ? ` since ${first}` : ""} · {games} games · {careers.length} managers</p>
          </div>
        </div>
      </section>

      <div className="mb-2 flex items-baseline justify-between">
        <h2 className="text-sm font-black">Every season</h2>
        <span className="text-[11px] text-muted-foreground">Tap one for its bracket</span>
      </div>
      <div className="mb-5 grid grid-cols-2 gap-2">
        {seasons.map((s) => (
          <Link key={s.season} to="/history/season/$year" params={{ year: String(s.season) }} search={{ view: s.champion ? "bracket" : "standings" }} className="panel flex flex-col p-3 active:bg-surface-2">
            <span className="flex items-baseline justify-between">
              <span className="text-xl font-black">{s.season}</span>
              <span className="text-[10px] text-muted-foreground">{s.teams} teams{s.size ? ` · ${s.size} in` : ""}</span>
            </span>
            {s.champion ? (
              <span className="mt-1 flex items-center gap-1 text-[13px] font-bold"><Crown className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden /><span className="truncate">{name(s.champion)}</span></span>
            ) : (
              <span className="mt-1 text-[13px] font-semibold text-muted-foreground">{s.live ? "In progress" : "No champion on record"}</span>
            )}
            <span className="truncate text-[11px] text-muted-foreground">{s.runnerUp ? `over ${name(s.runnerUp)}` : s.regTop ? `#1 seed ${name(s.regTop)}` : ""}</span>
          </Link>
        ))}
      </div>

      <div className="mb-2 flex items-baseline justify-between">
        <h2 className="text-sm font-black">All-time table</h2>
        <Link to="/history" search={{ tab: "managers" }} className="text-[11px] font-semibold text-primary">All managers</Link>
      </div>
      <section className="panel mb-5 overflow-hidden">
        <div className="grid grid-cols-[minmax(0,1fr)_2.2rem_3.6rem_2.8rem_2.6rem] gap-x-1.5 px-3 py-1.5 text-[10px] font-bold uppercase text-muted-foreground">
          <span>Manager</span><span className="text-center">🏆</span><span className="text-right">W–L</span><span className="text-right">Win%</span><span className="text-right">PO</span>
        </div>
        {careers.slice(0, 8).map((c) => (
          <Link key={c.team} to="/history/manager/$franchise" params={{ franchise: c.team }} className="grid grid-cols-[minmax(0,1fr)_2.2rem_3.6rem_2.8rem_2.6rem] items-center gap-x-1.5 border-t border-border/50 px-3 py-2 active:bg-surface-2">
            <span className="truncate text-[13px] font-semibold">{name(c.team)}</span>
            <span className={`text-center text-[13px] font-black ${c.titles.length ? "text-primary" : "text-muted-foreground"}`}>{c.titles.length}</span>
            <span className="num text-right text-[12px] tabular-nums">{c.w}–{c.l}</span>
            <span className="num text-right text-[12px] tabular-nums">{(winPct(c) * 100).toFixed(0)}%</span>
            <span className="num text-right text-[12px] tabular-nums text-muted-foreground">{c.playoffs}</span>
          </Link>
        ))}
        <p className="border-t border-border/50 px-3 py-2 text-[11px] text-muted-foreground">🏆 titles · PO playoff trips</p>
      </section>

      {r && (
        <>
          <div className="mb-2 flex items-baseline justify-between">
            <h2 className="text-sm font-black">Record book</h2>
            <Link to="/history" search={{ tab: "records" }} className="text-[11px] font-semibold text-primary">Every record</Link>
          </div>
          <div className="mb-5 grid grid-cols-2 gap-2">
            {r.highs[0] && (
              <GameLink game={r.highs[0].game} className="panel block p-3 active:bg-surface-2">
                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Highest score</p>
                <p className="num text-2xl font-black text-primary">{r.highs[0].pts.toFixed(1)}</p>
                <p className="truncate text-[11px] text-muted-foreground">{name(r.highs[0].team)} · {r.highs[0].game.season} W{r.highs[0].game.week}</p>
              </GameLink>
            )}
            {r.lows[0] && (
              <GameLink game={r.lows[0].game} className="panel block p-3 active:bg-surface-2">
                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Lowest score</p>
                <p className="num text-2xl font-black">{r.lows[0].pts.toFixed(1)}</p>
                <p className="truncate text-[11px] text-muted-foreground">{name(r.lows[0].team)} · {r.lows[0].game.season} W{r.lows[0].game.week}</p>
              </GameLink>
            )}
            {r.blowouts[0] && (
              <GameLink game={r.blowouts[0].game} className="panel block p-3 active:bg-surface-2">
                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Biggest blowout</p>
                <p className="num text-2xl font-black">+{(r.blowouts[0].pts - r.blowouts[0].oppPts).toFixed(1)}</p>
                <p className="truncate text-[11px] text-muted-foreground">{name(r.blowouts[0].team)} over {name(r.blowouts[0].opp)}</p>
              </GameLink>
            )}
            {winStreak && (
              <Link to="/history/manager/$franchise" params={{ franchise: winStreak.team }} className="panel block p-3 active:bg-surface-2">
                <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground"><Flame className="h-3 w-3" aria-hidden /> Win streak</p>
                <p className="num text-2xl font-black">{winStreak.len}</p>
                <p className="truncate text-[11px] text-muted-foreground">{name(winStreak.team)} · {winStreak.from} – {winStreak.to}</p>
              </Link>
            )}
          </div>
        </>
      )}

      <div className="grid grid-cols-1 gap-2">
        {[
          ["h2h", "Head-to-head", "Any two managers, every meeting"],
          ["goat", "GOAT Ladder", "The all-time ranking"],
          ["drafts", "Drafts", "Every draft board and how the picks turned out"],
          ["trades", "Trades", "Every deal and who won it"],
          ["awards", "Superlatives", "Season and all-time awards"],
        ].map(([tab, title, sub]) => (
          <Link key={tab} to="/history" search={{ tab: tab as never }} className="panel flex items-center gap-3 p-3 active:bg-surface-2">
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold">{title}</span>
              <span className="block text-xs text-muted-foreground">{sub}</span>
            </span>
            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
          </Link>
        ))}
      </div>
    </LoreState>
  );
}
