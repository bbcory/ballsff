import { StatsStamp } from "@/components/lab/stats-stamp";
import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, Minus, X } from "lucide-react";

import { useLab, useLabIntel } from "@/components/lab/lab-context";
import { Card, Chip, Empty, Loading, Note, PlayerLine, PosChips, ToolPage } from "@/components/lab/lab-ui";
import { BreakoutCard, TierHeader } from "@/components/lab/breakout-card";
import { BACKTEST, dailyBreakouts, footballBreakouts, gradeCall, pickBoard, type BreakoutMode, type BreakoutPick, type BreakoutTier } from "@/lib/breakout-model";
import { getBreakoutCalls, getLabDailyData } from "@/lib/lab.functions";
import { LAB_DAILY_SPORTS, isLabDailySport, usageLabel, type LabDailyPlayer, type LabDailySport } from "@/lib/lab-daily";
import type { LabPlayer } from "@/lib/lab";

type Sport = "nfl" | LabDailySport;

export const Route = createFileRoute("/lab/breakouts")({
  validateSearch: (s: Record<string, unknown>): { sport?: Sport } => (s["sport"] === "nfl" || isLabDailySport(s["sport"]) ? { sport: s["sport"] as Sport } : {}),
  head: () => ({
    meta: [
      { title: "Breakouts — Lab | BB Sports" },
      { name: "description", content: "Bold breakout calls in Safe, Bold and Long shot tiers, built from role growth, efficiency, points due, depth-chart openings and schedule." },
      { property: "og:title", content: "Breakouts — Lab" },
      { property: "og:description", content: "Who's about to outplay his rank — with the reasons, the risks and a running track record." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: BreakoutsPage,
});

const TIERS: BreakoutTier[] = ["safe", "bold", "long"];

function BreakoutsPage() {
  const { sport = "nfl" } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [mode, setMode] = useState<BreakoutMode>("ros");
  const [longs, setLongs] = useState(true);
  return (
    <ToolPage title="Breakouts" blurb="Players about to outplay their rank. Every call shows its reasons, what could go wrong, and how sure the model is."
      chips={<>
        <Chip active={sport === "nfl"} onClick={() => void navigate({ search: {} })}>Football</Chip>
        {LAB_DAILY_SPORTS.map((s) => <Chip key={s.key} active={sport === s.key} onClick={() => void navigate({ search: { sport: s.key } })}>{s.label}</Chip>)}
        <span className="mx-1 w-px shrink-0 bg-border" />
        <Chip active={mode === "next"} onClick={() => setMode("next")}>{sport === "nfl" ? "Next 3 weeks" : "Next 2 weeks"}</Chip>
        <Chip active={mode === "ros"} onClick={() => setMode("ros")}>Rest of season</Chip>
        <Chip active={longs} onClick={() => setLongs(!longs)}>Long shots</Chip>
      </>}>
      <StatsStamp />
      {sport === "nfl" ? <Football mode={mode} longs={longs} /> : <Daily sport={sport} mode={mode} longs={longs} />}
    </ToolPage>
  );
}

function Board<P>({ picks, longs, render, trendLabel }: { picks: BreakoutPick<P>[]; longs: boolean; render: (p: BreakoutPick<P>) => React.ReactNode; trendLabel: string }) {
  const board = useMemo(() => pickBoard(picks), [picks]);
  const tiers = TIERS.filter((t) => longs || t !== "long");
  if (!tiers.some((t) => board[t].length)) return <Empty>No breakout calls yet — the model needs a few games of usage first.</Empty>;
  return <>{tiers.map((t) => board[t].length ? (
    <div key={t}>
      <TierHeader tier={t} count={board[t].length} />
      {board[t].map((p) => <BreakoutCard key={p.id} pick={p} head={render(p)} trendLabel={trendLabel} />)}
    </div>
  ) : null)}</>;
}

function Football({ mode, longs }: { mode: BreakoutMode; longs: boolean }) {
  const lab = useLab();
  const intelQ = useLabIntel();
  const [pos, setPos] = useState("ALL");
  const pool = lab.pool;
  const picks = useMemo(() => (pool ? footballBreakouts(pool.players, intelQ.data ?? null, mode) : []), [pool, intelQ.data, mode]);
  if (lab.poolLoading || !pool || intelQ.isLoading) return <Loading />;
  const freeIds = lab.useMyTeam ? new Set(lab.free.map((p) => p.id)) : null;
  const shown = picks.filter((p) => pos === "ALL" || p.pos === pos);
  const rostered = intelQ.data?.rostered ?? {};
  return (
    <>
      <div className="-mx-3 mb-2 flex gap-1.5 overflow-x-auto px-3"><PosChips value={pos} onChange={setPos} options={["ALL", "WR", "RB", "TE", "QB"]} /></div>
      <Note tone="good">Tested on {BACKTEST.seasons}: of {BACKTEST[mode].samples.toLocaleString()} past calls, a typical candidate broke out {BACKTEST[mode].base}% of the time — the model's top picks hit {BACKTEST[mode].top}%. Each % below is the real hit rate for that score.</Note>
      <TrackRecord sport="nfl" mode={mode} grade={(id, week) => {
        const u = (intelQ.data?.usage[id] ?? []).filter((x) => x.w >= week);
        return u.length ? u.reduce((s, x) => s + x.ppr, 0) / u.length : null;
      }} />
      <Board picks={shown} longs={longs} trendLabel="share trend" render={(p) => (
        <PlayerLine p={p.player as LabPlayer} sub={<>{p.pos} · {p.player.team}{rostered[p.id] !== undefined ? ` · ${Math.round(rostered[p.id]!)}% rostered` : ""}{freeIds?.has(p.id) ? <span className="ml-1 font-bold text-success">· Free agent</span> : null}</>} />
      )} />
    </>
  );
}

function Daily({ sport, mode, longs }: { sport: LabDailySport; mode: BreakoutMode; longs: boolean }) {
  const fn = useServerFn(getLabDailyData);
  const q = useQuery({ queryKey: ["lab", "daily", sport], queryFn: () => fn({ data: { sport } }), staleTime: 10 * 60_000 });
  const picks = useMemo(() => (q.data ? dailyBreakouts(q.data.players, mode, (p) => usageLabel(sport, p)) : []), [q.data, mode, sport]);
  if (q.isLoading) return <Loading />;
  if (!q.data) return <Empty>Couldn't load players right now.</Empty>;
  const byId = new Map(q.data.players.map((p) => [p.id, p]));
  return (
    <>
      <TrackRecord sport={sport} mode={mode} grade={(id) => byId.get(id)?.last5 ?? null} />
      <Board picks={picks} longs={longs} trendLabel={sport === "mlb" ? "playing time" : "minutes"} render={(p) => {
        const pl = p.player as LabDailyPlayer;
        return (
          <Link to="/live/player/$sport/$playerId" params={{ sport, playerId: pl.id }} search={{ date: undefined }} className="flex items-center gap-2">
            {pl.headshot ? <img src={pl.headshot} alt="" loading="lazy" className="h-9 w-9 shrink-0 rounded-full bg-surface-2 object-cover" /> : <span className="h-9 w-9 shrink-0 rounded-full bg-surface-2" />}
            <span className="min-w-0">
              <span className="block truncate text-[13px] font-semibold">{pl.name}</span>
              <span className="block truncate text-[11px] text-muted-foreground">{[pl.pos.join("/"), pl.team, pl.rostered !== null ? `${Math.round(pl.rostered)}% rostered` : null].filter(Boolean).join(" · ")}</span>
            </span>
          </Link>
        );
      }} />
    </>
  );
}

function TrackRecord({ sport, mode, grade }: { sport: Sport; mode: BreakoutMode; grade: (id: string, week: number) => number | null }) {
  const fn = useServerFn(getBreakoutCalls);
  const q = useQuery({ queryKey: ["lab", "breakout-calls", sport, mode], queryFn: () => fn({ data: { sport, mode } }), staleTime: 30 * 60_000 });
  const [open, setOpen] = useState(false);
  const calls = q.data ?? [];
  if (!calls.length) return <Note tone="info">Track record starts with this week's calls — each Tuesday they're saved and graded against what happened.</Note>;
  const graded = calls.map((c) => ({ c, result: gradeCall(c.rate_at_call, c.ceiling_rate, grade(c.player_id, c.week)) }));
  const done = graded.filter((g) => g.result !== "pending");
  const hits = done.filter((g) => g.result === "hit").length;
  const Icon = { hit: Check, miss: X, pending: Minus };
  return (
    <Card title="Last calls" right={<button type="button" onClick={() => setOpen(!open)} className="text-[11px] font-semibold text-lab">{open ? "Hide" : "Show all"}</button>}>
      <p className="text-sm"><span className="font-display text-2xl tabular-nums">{done.length ? Math.round((hits / done.length) * 100) : "—"}{done.length ? "%" : ""}</span> <span className="text-muted-foreground">hit rate · {hits} of {done.length} graded{graded.length > done.length ? `, ${graded.length - done.length} waiting on games` : ""}</span></p>
      <p className="text-[11px] text-muted-foreground">A hit means he's scored at least 20% more per game since the call, or reached 90% of the ceiling.</p>
      {open && <div className="mt-2 divide-y divide-border">{graded.map(({ c, result }) => {
        const I = Icon[result];
        const since = grade(c.player_id, c.week);
        return (
          <div key={c.player_id} className="flex items-center gap-2 py-1.5 text-[12px]">
            <I className={`h-3.5 w-3.5 shrink-0 ${result === "hit" ? "text-success" : result === "miss" ? "text-destructive" : "text-muted-foreground"}`} />
            <span className="min-w-0 flex-1 truncate font-semibold">{c.name} <span className="font-normal text-muted-foreground">· {c.pos} · {c.tier === "long" ? "Long shot" : c.tier === "bold" ? "Bold" : "Safe"}</span></span>
            <span className="shrink-0 tabular-nums text-muted-foreground">{c.rate_at_call} → {since === null ? "—" : Math.round(since * 10) / 10}</span>
          </div>
        );
      })}</div>}
    </Card>
  );
}
