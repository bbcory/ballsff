import { useEffect, useMemo, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Eye, Flame, Loader2, RotateCcw, Sparkles, Target, Trophy } from "lucide-react";

import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { fmtPct, usePlayoffOdds } from "@/components/league/playoff-odds";
import { gameMeaning, rootingGuide, stakesChip, type GameMeaning, type SideMeaning } from "@/lib/season-implications";
import { remainingScheduleQuery, whatIfQuery } from "@/lib/season-implications.functions";
import { useActiveLeague } from "@/lib/active-league";

/**
 * Season implications: what each matchup means for the playoff race.
 * Everything here reads the playoff-odds query (already cached for Standings /
 * My Team), so the cards cost nothing extra; only the What-if sheet runs new sims.
 */

type Pick = { week: number; winner: string; loser: string };

/** Only the current week has implications; the regular season must still be on. */
export function useWeekImplications(leagueId: string | null, week: number | null, enabled = true) {
  const odds = usePlayoffOdds(enabled ? leagueId : null);
  const d = odds.data;
  const live = Boolean(d && week !== null && d.week === week && !d.regularSeasonOver && d.implications?.length);
  return { odds: live ? d! : null, isLoading: odds.isLoading };
}

export function useGameMeaning(leagueId: string | null, week: number | null, homeId: string | null, awayId: string | null) {
  const { odds } = useWeekImplications(leagueId, week);
  return useMemo(() => (odds && homeId && awayId ? gameMeaning(odds, homeId, awayId) : null), [odds, homeId, awayId]);
}

function signed(n: number) {
  const r = Math.round(n);
  return `${r > 0 ? "+" : ""}${r}`;
}

/* ------------------------------------------------------------------ chip */

/** One-line tag for a scoreboard card: how big the game is, and which way I should root. */
export function ImplicationsChip({ meaning, myTeamId }: { meaning: GameMeaning | null; myTeamId: string | null }) {
  if (!meaning) return null;
  const inGame = myTeamId === meaning.home.id || myTeamId === meaning.away.id;
  const me = !inGame && myTeamId ? meaning.bystanders.find((b) => b.id === myTeamId) : null;
  const big = meaning.stakesLabel === "Huge" || meaning.stakesLabel === "Big";
  if (!big && !(me && me.gain >= 3)) return null;
  return (
    <span className="flex flex-wrap items-center gap-1">
      {big && (
        <span className="inline-flex items-center gap-0.5 rounded-full bg-warning/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-warning">
          <Flame className="h-3 w-3" /> {meaning.stakesRank === 1 ? "Biggest game" : `${meaning.stakesLabel} stakes`}
        </span>
      )}
      {me && me.gain >= 3 && (
        <span className="inline-flex items-center gap-0.5 rounded-full bg-primary/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary">
          <Eye className="h-3 w-3" /> Root for {me.wantsName} · {signed(me.gain)}
        </span>
      )}
    </span>
  );
}

/** Chip for a scoreboard card, reading the active league itself. */
export function GameImplicationsChip({ week, homeId, awayId, myTeamId }: { week: number; homeId: string; awayId: string; myTeamId: string | null }) {
  const { activeLeagueId, activeLeague } = useActiveLeague();
  const meaning = useGameMeaning(activeLeague?.isKnockout ? null : activeLeagueId, week, homeId, awayId);
  return <ImplicationsChip meaning={meaning} myTeamId={myTeamId} />;
}

/** Pinned "Your matchup" card: what this game does to my playoff odds, in one line. */
export function MyStakesLine({ week, homeId, awayId, myTeamId }: { week: number; homeId: string; awayId: string; myTeamId: string | null }) {
  const { activeLeagueId, activeLeague } = useActiveLeague();
  const meaning = useGameMeaning(activeLeague?.isKnockout ? null : activeLeagueId, week, homeId, awayId);
  if (!meaning || !myTeamId) return null;
  const me = meaning.home.id === myTeamId ? meaning.home : meaning.away.id === myTeamId ? meaning.away : null;
  if (!me) return null;
  const chip = stakesChip(me);
  return (
    <div className="mt-2 border-t border-border/60 pt-2">
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="flex items-center gap-1 font-bold uppercase tracking-widest text-muted-foreground"><Target className="h-3 w-3 text-primary" />Playoff odds</span>
        {chip && <span className="rounded-full bg-warning/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-warning">{chip}</span>}
      </div>
      {me.status === "alive" ? (
        <p className="mt-1 text-[12px]">
          Win → <span className="font-bold text-success">{fmtPct(me.ifWin)}</span> · Lose → <span className="font-bold text-destructive">{fmtPct(me.ifLose)}</span>
          <span className="text-muted-foreground"> (now {fmtPct(me.now)})</span>
        </p>
      ) : (
        me.headline && <p className="mt-1 text-[12px] text-muted-foreground">{me.headline}</p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ range bar */

/** 0–100 track: the stretch between losing and winning, with today's odds marked. */
function OddsRange({ now, ifWin, ifLose, label }: { now: number; ifWin: number; ifLose: number; label: string }) {
  const lo = Math.min(ifWin, ifLose), hi = Math.max(ifWin, ifLose);
  return (
    <div aria-label={`${label}: ${fmtPct(ifLose)} with a loss, ${fmtPct(now)} now, ${fmtPct(ifWin)} with a win`}>
      <div className="relative h-2.5 rounded-full bg-surface-2">
        <div className="absolute inset-y-0 rounded-full bg-gradient-to-r from-destructive/70 to-success/80" style={{ left: `${lo}%`, width: `${Math.max(1.5, hi - lo)}%` }} />
        <div className="absolute top-1/2 h-3.5 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-foreground" style={{ left: `${Math.min(99, Math.max(1, now))}%` }} />
      </div>
      <div className="mt-1 flex justify-between text-[10px] tabular-nums text-muted-foreground">
        <span className="text-destructive">L {fmtPct(ifLose)}</span>
        <span>now {fmtPct(now)}</span>
        <span className="text-success">W {fmtPct(ifWin)}</span>
      </div>
    </div>
  );
}

function SideColumn({ side, you, byes }: { side: SideMeaning; you: boolean; byes: boolean }) {
  const chip = stakesChip(side);
  const showBye = byes && (side.byeIfWin >= 1 || side.byeIfLose >= 1) && Math.abs(side.byeIfWin - side.byeIfLose) >= 1;
  return (
    <div className={`min-w-0 rounded-xl border p-2.5 ${you ? "border-primary/50 bg-primary/5" : "border-border bg-surface-2/40"}`}>
      <div className="flex items-center justify-between gap-1">
        <p className="truncate text-sm font-semibold">{side.name}</p>
        <span className="shrink-0 text-[10px] tabular-nums text-muted-foreground">{side.record}</span>
      </div>
      {chip && <span className="mt-1 inline-block rounded-full bg-warning/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-warning">{chip}</span>}
      <p className="mt-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Playoff odds</p>
      <div className="mt-1"><OddsRange now={side.now} ifWin={side.ifWin} ifLose={side.ifLose} label={`${side.name} playoff odds`} /></div>
      {showBye && (
        <p className="mt-2 text-[11px] text-muted-foreground">
          Bye: <span className="font-semibold text-success">{fmtPct(side.byeIfWin)}</span> with a win · <span className="font-semibold text-destructive">{fmtPct(side.byeIfLose)}</span> with a loss
        </p>
      )}
      {side.status !== "eliminated" && (side.seedIfWin > 0 || side.seedIfLose > 0) && Math.round(side.seedIfWin) !== Math.round(side.seedIfLose) && (
        <p className="mt-1 text-[11px] text-muted-foreground">
          Likely seed: #{Math.round(side.seedIfWin) || "—"} with a win · #{Math.round(side.seedIfLose) || "—"} with a loss
        </p>
      )}
      {side.status !== "eliminated" && Math.abs(side.champIfWin - side.champIfLose) >= 1 && (
        <p className="mt-1 text-[11px] text-muted-foreground">
          Title: {fmtPct(side.champIfWin)} vs {fmtPct(side.champIfLose)}
        </p>
      )}
      {side.headline && <p className="mt-2 text-[12px] leading-snug">{side.headline}</p>}
    </div>
  );
}

/* ------------------------------------------------------------------ matchup page card */

/** Matchup page: both sides' odds under each result, who else is watching, and the what-if machine. */
export function SeasonImplicationsCard({
  leagueId,
  week,
  homeId,
  awayId,
  myTeamId,
  homeLeft = false,
}: {
  leagueId: string | null;
  week: number;
  homeId: string;
  awayId: string | null;
  myTeamId: string | null;
  /** Match the matchup header: home on the left when it's my team. */
  homeLeft?: boolean;
}) {
  const { odds } = useWeekImplications(leagueId, week);
  const meaning = useMemo(() => (odds && awayId ? gameMeaning(odds, homeId, awayId) : null), [odds, homeId, awayId]);
  const [whatIf, setWhatIf] = useState(false);
  if (!odds || !meaning) return null;
  const me = myTeamId && myTeamId !== homeId && myTeamId !== awayId ? meaning.bystanders.find((b) => b.id === myTeamId) : null;
  const meInGame = myTeamId === homeId || myTeamId === awayId;
  const early = odds.weeksLeft >= 6;
  const watchers = meaning.bystanders.filter((b) => b.id !== myTeamId).slice(0, 5);
  return (
    <section className="panel mb-3 overflow-hidden">
      <header className="flex items-center gap-2 border-b border-border px-3 py-2">
        <Target className="h-4 w-4 text-primary" />
        <div className="min-w-0 flex-1">
          <h2 className="text-[11px] font-bold uppercase tracking-[0.16em] text-muted-foreground">Season implications</h2>
          <p className="text-[11px] text-muted-foreground">
            {meaning.stakesRank === 1 ? "Biggest game of the week" : `#${meaning.stakesRank} of ${odds.implications.length} games by stakes`} · {odds.weeksLeft} week{odds.weeksLeft === 1 ? "" : "s"} left · top {odds.fieldSize} make it
          </p>
        </div>
        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${meaning.stakesLabel === "Huge" || meaning.stakesLabel === "Big" ? "bg-warning/15 text-warning" : "bg-surface-2 text-muted-foreground"}`}>
          {meaning.stakesLabel}
        </span>
      </header>
      <div className="grid grid-cols-2 gap-2 p-3">
        {(homeLeft ? [meaning.home, meaning.away] : [meaning.away, meaning.home]).map((sd) => (
          <SideColumn key={sd.id} side={sd} you={sd.id === myTeamId} byes={odds.byes > 0} />
        ))}
      </div>
      {me && (
        <p className="mx-3 mb-2 rounded-lg border border-primary/40 bg-primary/10 px-3 py-2 text-[12px]">
          <Eye className="mr-1 inline h-3.5 w-3.5 text-primary" />
          You want <b>{me.wantsName}</b> to win this one: it's worth <b>{signed(me.gain)} points</b> to your playoff odds.
        </p>
      )}
      {watchers.length > 0 && (
        <div className="border-t border-border px-3 py-2">
          <p className="mb-1.5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{meInGame ? "Who's rooting against you" : "Who else is watching"}</p>
          <ul className="space-y-1">
            {watchers.map((b) => (
              <li key={b.id} className="flex items-center justify-between gap-2 text-[12px]">
                <span className="min-w-0 truncate"><b>{b.name}</b> <span className="text-muted-foreground">wants</span> {b.wantsName}</span>
                <span className="shrink-0 tabular-nums text-muted-foreground">{signed(b.gain)} pts</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {early && <p className="border-t border-border px-3 py-2 text-[11px] text-muted-foreground">Early in the season one game moves the odds less. These swings grow every week.</p>}
      <div className="border-t border-border p-2">
        <button type="button" onClick={() => setWhatIf(true)} className="flex h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-surface-2 text-sm font-semibold text-primary active:opacity-70">
          <Sparkles className="h-4 w-4" /> What if… play out the rest of the season
        </button>
      </div>
      <WhatIfSheet open={whatIf} onOpenChange={setWhatIf} leagueId={leagueId} myTeamId={myTeamId} />
    </section>
  );
}

/* ------------------------------------------------------------------ scores page card */

/** Scoreboard: biggest games this week and, for my team, which way to root in the others. */
export function RootingGuideCard({ leagueId, week, myTeamId }: { leagueId: string | null; week: number | null; myTeamId: string | null }) {
  const { odds } = useWeekImplications(leagueId, week);
  const [whatIf, setWhatIf] = useState(false);
  const picks = useMemo(() => (odds && myTeamId ? rootingGuide(odds, myTeamId) : []), [odds, myTeamId]);
  if (!odds) return null;
  const me = odds.teams.find((t) => t.id === myTeamId) ?? null;
  const name = new Map(odds.teams.map((t) => [t.id, t.name]));
  const biggest = odds.implications.slice(0, 3);
  const useful = picks.filter((p) => p.rootFor);
  return (
    <section className="panel mb-4 overflow-hidden">
      <header className="flex items-center gap-2 border-b border-border px-3 py-2">
        <Eye className="h-4 w-4 text-primary" />
        <h2 className="flex-1 text-[11px] font-bold uppercase tracking-[0.16em] text-muted-foreground">Season implications</h2>
        <span className="text-[11px] text-muted-foreground">{odds.weeksLeft} wk{odds.weeksLeft === 1 ? "" : "s"} left</span>
      </header>
      {me && me.ifWin !== null && me.ifLose !== null && (
        <div className="border-b border-border px-3 py-2.5">
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Your game</p>
          <div className="mt-1.5"><OddsRange now={me.playoffPct} ifWin={me.ifWin} ifLose={me.ifLose} label="Your playoff odds" /></div>
        </div>
      )}
      {me && me.status !== "alive" && (
        <p className="border-b border-border px-3 py-2 text-[12px] text-muted-foreground">
          {me.status === "clinched" ? "You've clinched a playoff spot. Other games only move your seed now." : "You're out of the playoff race, so nothing this week changes your odds."}
        </p>
      )}
      {useful.length > 0 && (
        <div className="border-b border-border px-3 py-2">
          <p className="mb-1.5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Root for</p>
          <ul className="space-y-1.5">
            {useful.slice(0, 5).map((p) => {
              const other = p.rootFor === p.a ? p.bName : p.aName;
              const good = Math.max(p.ifA, p.ifB), bad = Math.min(p.ifA, p.ifB);
              return (
                <li key={`${p.a}-${p.b}`} className="flex items-center justify-between gap-2 text-[12px]">
                  <span className="min-w-0 truncate"><b>{p.rootForName}</b> <span className="text-muted-foreground">over {other}</span></span>
                  <span className="shrink-0 tabular-nums">
                    <span className="text-success">{fmtPct(good)}</span>
                    <span className="text-muted-foreground"> vs </span>
                    <span className="text-destructive">{fmtPct(bad)}</span>
                  </span>
                </li>
              );
            })}
          </ul>
          {picks.length > useful.length && <p className="mt-1.5 text-[11px] text-muted-foreground">{picks.length - useful.length} other game{picks.length - useful.length === 1 ? " doesn't" : "s don't"} move your odds.</p>}
        </div>
      )}
      <div className="border-b border-border px-3 py-2">
        <p className="mb-1.5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Biggest games this week</p>
        <ul className="space-y-1">
          {biggest.map((g, i) => (
            <li key={`${g.a}-${g.b}`} className="flex items-center gap-2 text-[12px]">
              <span className="w-4 shrink-0 text-center font-bold text-muted-foreground">{i + 1}</span>
              <span className="min-w-0 flex-1 truncate">{name.get(g.a)} vs {name.get(g.b)}</span>
              <span className="shrink-0 text-[11px] text-muted-foreground">{Math.round(g.stakes)} pts of odds in play</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="p-2">
        <button type="button" onClick={() => setWhatIf(true)} className="flex h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-surface-2 text-sm font-semibold text-primary active:opacity-70">
          <Sparkles className="h-4 w-4" /> What if… pick the winners
        </button>
      </div>
      <WhatIfSheet open={whatIf} onOpenChange={setWhatIf} leagueId={leagueId} myTeamId={myTeamId} />
    </section>
  );
}

/* ------------------------------------------------------------------ what-if sheet */

/** Pick winners for any remaining games and watch every team's odds move. */
export function WhatIfSheet({ open, onOpenChange, leagueId, myTeamId }: { open: boolean; onOpenChange: (v: boolean) => void; leagueId: string | null; myTeamId: string | null }) {
  const odds = usePlayoffOdds(open ? leagueId : null);
  const sched = useQuery({ ...remainingScheduleQuery(leagueId), enabled: open && Boolean(leagueId) });
  const [picks, setPicks] = useState<Record<string, string>>({}); // gameKey -> winner id
  const [debounced, setDebounced] = useState<Pick[]>([]);
  const games = sched.data?.games ?? [];
  const keyOf = (g: { week: number; a: string; b: string }) => `${g.week}|${g.a}|${g.b}`;
  const pickList = useMemo<Pick[]>(
    () => games.flatMap((g) => {
      const w = picks[keyOf(g)];
      return w ? [{ week: g.week, winner: w, loser: w === g.a ? g.b : g.a }] : [];
    }),
    [games, picks],
  );
  useEffect(() => {
    const t = setTimeout(() => setDebounced(pickList), 350);
    return () => clearTimeout(t);
  }, [pickList]);
  const result = useQuery({ ...whatIfQuery(leagueId, debounced), enabled: open && Boolean(leagueId) && debounced.length > 0, placeholderData: keepPreviousData });

  const byWeek = useMemo(() => {
    const m = new Map<number, typeof games>();
    for (const g of games) m.set(g.week, [...(m.get(g.week) ?? []), g]);
    return [...m.entries()];
  }, [games]);

  const toggle = (g: (typeof games)[number], winner: string) =>
    setPicks((p) => {
      const k = keyOf(g);
      const next = { ...p };
      if (next[k] === winner) delete next[k];
      else next[k] = winner;
      return next;
    });
  const winOut = () =>
    setPicks((p) => {
      const next = { ...p };
      for (const g of games) if (g.a === myTeamId || g.b === myTeamId) next[keyOf(g)] = myTeamId!;
      return next;
    });
  const loseOut = () =>
    setPicks((p) => {
      const next = { ...p };
      for (const g of games) if (g.a === myTeamId || g.b === myTeamId) next[keyOf(g)] = g.a === myTeamId ? g.b : g.a;
      return next;
    });

  const base = new Map((odds.data?.teams ?? []).map((t) => [t.id, t]));
  const rows = debounced.length > 0 && result.data ? result.data.teams : (odds.data?.teams ?? []);
  const sorted = [...rows].sort((a, b) => b.playoffPct - a.playoffPct || a.avgSeed - b.avgSeed);
  const field = odds.data?.fieldSize ?? 0;
  const busy = result.isFetching || pickList.length !== debounced.length;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[90vh] overflow-y-auto rounded-t-2xl pb-[calc(var(--safe-bottom,0px)+1rem)]">
        <SheetHeader className="text-left">
          <SheetTitle className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-primary" /> What if…</SheetTitle>
          <SheetDescription>Tap a team to pick it to win. Tap again to clear. Every team's odds update as you go.</SheetDescription>
        </SheetHeader>

        <section className="mt-3 overflow-hidden rounded-xl border border-border">
          <header className="flex items-center justify-between border-b border-border bg-surface-2/60 px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            <span>Playoff odds {pickList.length ? `with ${pickList.length} pick${pickList.length === 1 ? "" : "s"}` : "today"}</span>
            {busy && pickList.length > 0 ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
          </header>
          <ul className={busy && pickList.length > 0 ? "opacity-60 transition-opacity" : ""}>
            {sorted.map((t, i) => {
              const before = base.get(t.id)?.playoffPct ?? t.playoffPct;
              const d = Math.round(t.playoffPct - before);
              return (
                <li key={t.id} className={`flex items-center gap-2 px-3 py-1.5 text-[12px] ${t.id === myTeamId ? "bg-primary/10" : ""} ${i === field - 1 ? "border-b-2 border-dashed border-primary/40" : "border-b border-border last:border-0"}`}>
                  <span className="w-4 shrink-0 text-center text-[10px] font-bold text-muted-foreground">{i + 1}</span>
                  <span className="min-w-0 flex-1 truncate font-medium">{t.name}</span>
                  {t.status === "clinched" && <span className="shrink-0 rounded bg-success/15 px-1 text-[9px] font-bold uppercase text-success">In</span>}
                  {t.status === "eliminated" && <span className="shrink-0 rounded bg-destructive/15 px-1 text-[9px] font-bold uppercase text-destructive">Out</span>}
                  <span className="w-10 shrink-0 text-right font-bold tabular-nums">{fmtPct(t.playoffPct)}</span>
                  <span className={`flex w-10 shrink-0 items-center justify-end gap-0.5 text-[11px] tabular-nums ${d > 0 ? "text-success" : d < 0 ? "text-destructive" : "text-muted-foreground"}`}>
                    {d > 0 ? <ArrowUp className="h-3 w-3" /> : d < 0 ? <ArrowDown className="h-3 w-3" /> : null}
                    {d === 0 ? "—" : Math.abs(d)}
                  </span>
                </li>
              );
            })}
          </ul>
          {field > 0 && <p className="border-t border-border px-3 py-1.5 text-[10px] text-muted-foreground">Dashed line = playoff cut (top {field}).</p>}
        </section>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {myTeamId && games.some((g) => g.a === myTeamId || g.b === myTeamId) && (
            <>
              <button type="button" onClick={winOut} className="flex h-8 items-center gap-1 rounded-full bg-success/15 px-3 text-[12px] font-semibold text-success"><Trophy className="h-3.5 w-3.5" /> I win out</button>
              <button type="button" onClick={loseOut} className="flex h-8 items-center gap-1 rounded-full bg-destructive/10 px-3 text-[12px] font-semibold text-destructive">I lose out</button>
            </>
          )}
          {pickList.length > 0 && (
            <button type="button" onClick={() => setPicks({})} className="flex h-8 items-center gap-1 rounded-full bg-surface-2 px-3 text-[12px] font-semibold"><RotateCcw className="h-3.5 w-3.5" /> Clear</button>
          )}
        </div>

        {sched.isLoading && <p className="mt-4 text-sm text-muted-foreground">Loading the schedule…</p>}
        {!sched.isLoading && games.length === 0 && <p className="mt-4 text-sm text-muted-foreground">No regular-season games left to pick.</p>}
        {byWeek.map(([wk, list]) => (
          <section key={wk} className="mt-4">
            <h3 className="mb-1.5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Week {wk}{wk === sched.data?.week ? " · this week" : ""}
            </h3>
            <ul className="space-y-1.5">
              {list.map((g) => {
                const k = keyOf(g);
                const mine = g.a === myTeamId || g.b === myTeamId;
                return (
                  <li key={k} className={`grid grid-cols-2 gap-1.5 rounded-xl p-1 ${mine ? "bg-primary/10" : "bg-surface-2/50"}`}>
                    {([[g.a, g.aName], [g.b, g.bName]] as const).map(([id, nm]) => {
                      const on = picks[k] === id;
                      const off = Boolean(picks[k]) && !on;
                      return (
                        <button
                          key={id}
                          type="button"
                          aria-pressed={on}
                          onClick={() => toggle(g, id)}
                          className={`flex h-10 min-w-0 items-center justify-center rounded-lg px-2 text-[12px] font-semibold transition-colors ${on ? "bg-primary text-primary-foreground" : off ? "bg-background text-muted-foreground line-through opacity-60" : "bg-background"}`}
                        >
                          <span className="truncate">{nm}</span>
                        </button>
                      );
                    })}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        <p className="mt-4 text-[11px] text-muted-foreground">
          Picked games always go your way in every simulated season; unpicked games are played out using each team's roster strength and results, {(5000).toLocaleString()} times. Points-for tiebreaks still count.
        </p>
      </SheetContent>
    </Sheet>
  );
}

/** Standalone "What if" button (Playoffs page, Standings). Hidden once the regular season is over. */
export function WhatIfButton({ leagueId, myTeamId, className = "" }: { leagueId: string | null; myTeamId: string | null; className?: string }) {
  const odds = usePlayoffOdds(leagueId);
  const [open, setOpen] = useState(false);
  if (!odds.data || odds.data.regularSeasonOver || !odds.data.teams.length) return null;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={`flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-border bg-surface-2 text-sm font-semibold text-primary active:opacity-70 ${className}`}>
        <Sparkles className="h-4 w-4" /> What if… pick the rest of the season
      </button>
      <WhatIfSheet open={open} onOpenChange={setOpen} leagueId={leagueId} myTeamId={myTeamId} />
    </>
  );
}
