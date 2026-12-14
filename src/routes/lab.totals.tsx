import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { Card, Chip, Empty, Loading, ToolPage } from "@/components/lab/lab-ui";
import { getLabTotals } from "@/lib/lab.functions";
import type { TotalsGame, TotalsSide } from "@/lib/lab-totals.server";

export const Route = createFileRoute("/lab/totals")({
  head: () => ({
    meta: [
      { title: "Implied Totals — Lab | BB Sports" },
      { name: "description", content: "Every NFL game's implied team totals by day, with actual scores once games finish." },
      { property: "og:title", content: "Implied Totals — Lab" },
      { property: "og:description", content: "Every NFL game's implied team totals by day, with actual scores once games finish." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TotalsPage,
});

const dayKey = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "America/New_York" });
const dayLabel = (k: string) => new Date(`${k}T12:00:00`).toLocaleDateString([], { weekday: "short", month: "numeric", day: "numeric" });
const kick = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

function TotalsPage() {

  const fn = useServerFn(getLabTotals);
  const [week, setWeek] = useState<number | null>(null);
  const q = useQuery({ queryKey: ["lab-totals", week], queryFn: () => fn({ data: { week } }), staleTime: 60_000, refetchInterval: 120_000 });
  const data = q.data;
  const days = useMemo(() => {
    const m = new Map<string, TotalsGame[]>();
    for (const g of data?.games ?? []) (m.get(dayKey(g.date)) ?? m.set(dayKey(g.date), []).get(dayKey(g.date))!).push(g);
    return [...m.entries()];
  }, [data]);
  const [day, setDay] = useState<string | null>(null);
  useEffect(() => {
    if (!days.length) return;
    if (day && days.some(([k]) => k === day)) return;
    // Open on the first day that still has an unfinished game, else the last day.
    setDay((days.find(([, gs]) => gs.some((g) => g.state !== "post")) ?? days[days.length - 1]!)[0]);
  }, [days, day]);

  if (!data && q.error) return <Loading error="Couldn't load this week's games and lines." onRetry={() => void q.refetch()} />;
  if (q.isLoading || !data) return <Loading standalone />;
  const games = days.find(([k]) => k === day)?.[1] ?? [];
  const cur = data.week;
  const done = data.games.filter((g) => g.state === "post" && g.total !== null);
  const sides = done.flatMap((g) => [g.home, g.away]).filter((s) => s.implied !== null && s.actual !== null);
  const beat = sides.filter((s) => s.actual! > s.implied!).length;
  const avgMiss = sides.length ? Math.round((sides.reduce((a, s) => a + Math.abs(s.actual! - s.implied!), 0) / sides.length) * 10) / 10 : null;

  return (
    <ToolPage title="Implied totals" blurb="Each team's expected points from the game line. Finished games show what they actually scored. Higher totals mean more fantasy chances.">
      <div className="mb-2 flex items-center justify-between rounded-xl border border-border bg-card px-1 py-1">
        <button aria-label="Previous week" disabled={cur <= 1} onClick={() => { setWeek(cur - 1); setDay(null); }} className="grid h-9 w-9 place-items-center rounded-lg disabled:opacity-30"><ChevronLeft className="h-4 w-4" /></button>
        <div className="text-center"><p className="font-display text-base leading-none">Week {cur}</p><p className="text-[10px] text-muted-foreground">{cur === data.currentWeek ? "This week" : cur < data.currentWeek ? "Past week" : "Upcoming"}</p></div>
        <button aria-label="Next week" disabled={cur >= 18} onClick={() => { setWeek(cur + 1); setDay(null); }} className="grid h-9 w-9 place-items-center rounded-lg disabled:opacity-30"><ChevronRight className="h-4 w-4" /></button>
      </div>
      {days.length > 0 && <div className="mb-3 flex gap-1.5 overflow-x-auto">{days.map(([k, gs]) => <Chip key={k} active={k === day} onClick={() => setDay(k)}>{dayLabel(k)} · {gs.length}</Chip>)}</div>}
      {sides.length >= 4 && (
        <p className="mb-3 text-[11px] text-muted-foreground">So far this week: <b className="text-foreground">{beat}/{sides.length}</b> teams beat their total · off by <b className="text-foreground">{avgMiss}</b> pts on average.</p>
      )}
      {!games.length ? <Empty>No games found for this week.</Empty> : (
        <div className="space-y-2">{games.map((g) => <GameCard key={g.id} g={g} />)}</div>
      )}
    </ToolPage>
  );
}

function GameCard({ g }: { g: TotalsGame }) {
  const post = g.state === "post", live = g.state === "in";
  const actualTotal = g.home.actual !== null && g.away.actual !== null ? g.home.actual + g.away.actual : null;
  const max = Math.max(g.home.implied ?? 0, g.away.implied ?? 0, g.home.actual ?? 0, g.away.actual ?? 0, 1);
  const spread = g.spreadHome === null ? null : Math.abs(g.spreadHome);
  return (
    <Card className="!p-3">
      <div className="mb-2 flex items-center justify-between text-[10px] uppercase tracking-wide text-muted-foreground">
        <span>{live ? <span className="font-bold text-destructive">● {g.detail ?? "Live"}</span> : post ? "Final" : kick(g.date)}</span>
        <span>{g.total === null ? "No line yet" : `O/U ${g.total}${spread !== null && g.favorite ? ` · ${g.favorite} -${spread}` : spread === 0 ? " · Pick'em" : ""}`}</span>
      </div>
      <Side s={g.away} max={max} showActual={post || live} fav={g.favorite === g.away.team} />
      <Side s={g.home} max={max} showActual={post || live} fav={g.favorite === g.home.team} home />
      {(post || live) && g.total !== null && actualTotal !== null && (
        <div className="mt-2 flex items-center justify-between border-t border-border pt-2 text-[11px]">
          <span className="text-muted-foreground">Game total</span>
          <span className="tabular-nums"><span className="text-muted-foreground">{g.total} → </span><b className={actualTotal > g.total ? "text-success" : "text-foreground"}>{actualTotal}</b>{post && <span className="ml-1.5 rounded-full bg-surface-2 px-1.5 py-0.5 text-[9px] font-bold uppercase">{actualTotal > g.total ? "Over" : actualTotal < g.total ? "Under" : "Push"}</span>}</span>
        </div>
      )}
    </Card>
  );
}

function Side({ s, max, showActual, fav, home }: { s: TotalsSide; max: number; showActual: boolean; fav: boolean; home?: boolean }) {
  const diff = s.actual !== null && s.implied !== null ? Math.round((s.actual - s.implied) * 10) / 10 : null;
  return (
    <div className={`flex items-center gap-2 py-1 ${home ? "" : ""}`}>
      {s.logo ? <img decoding="async" src={s.logo} alt="" className="h-7 w-7 shrink-0 object-contain" loading="lazy" /> : <span className="h-7 w-7 shrink-0" />}
      <div className="w-14 shrink-0">
        <p className="font-display text-base leading-none">{s.team}{fav && <span className="ml-1 text-[9px] text-primary">FAV</span>}</p>
        <p className="text-[9px] text-muted-foreground">{home ? "home" : "away"}{s.record ? ` · ${s.record}` : ""}</p>
      </div>
      <div className="relative h-2.5 flex-1 overflow-hidden rounded-full bg-surface-2">
        {s.implied !== null && <span className="absolute inset-y-0 left-0 rounded-full bg-lab/50" style={{ width: `${(s.implied / max) * 100}%` }} />}
        {showActual && s.actual !== null && <span className="absolute inset-y-[3px] left-0 rounded-full bg-foreground" style={{ width: `${(s.actual / max) * 100}%` }} />}
      </div>
      <div className="w-[74px] shrink-0 text-right leading-none">
        <span className="font-display text-lg tabular-nums">{showActual && s.actual !== null ? s.actual : s.implied ?? "—"}</span>
        <p className="mt-0.5 text-[9px] tabular-nums text-muted-foreground">
          {showActual && s.actual !== null ? <>proj {s.implied ?? "—"}{diff !== null && <span className={diff > 0 ? "text-success" : diff < 0 ? "text-destructive" : ""}> {diff > 0 ? "+" : ""}{diff}</span>}</> : "implied"}
        </p>
      </div>
    </div>
  );
}
