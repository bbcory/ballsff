import { createFileRoute } from "@tanstack/react-router";
import { leagueBundleQuery } from "@/lib/engine-queries";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Flame, Swords } from "lucide-react";

import { PageHeader } from "@/components/league/page-header";
import { TauntButton } from "@/components/taunt-button";
import { useActiveLeague } from "@/lib/active-league";
import { useAuth } from "@/lib/auth";
import { rivalriesQuery } from "@/lib/war-room.functions";
import { buildSeries, fromSide, heatLabel, rivalryHeat, rivalryOfWeek, type RivalryHeat, type Series } from "@/lib/rivalry-series";
import { LoadingLine } from "@/components/loading";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_league/rivalries")({
  head: () => ({
    meta: [
      { title: "Rivalries — BB Sports" },
      { name: "description", content: "All-time head-to-head records, rivalry scores, streaks and the Rivalry of the Week in your league." },
      { property: "og:title", content: "Rivalries — BB Sports" },
      { property: "og:description", content: "Head-to-head series records and rivalry scores for every team in your league." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: RivalriesPage,
});

type View = "mine" | "league";

function RivalriesPage() {
  const { activeLeagueId } = useActiveLeague();
  const { user } = useAuth();
  const q = useQuery(rivalriesQuery(activeLeagueId));
  // The league bundle's myTeamId already counts co-managed teams.
  const bundle = useQuery(leagueBundleQuery(activeLeagueId));
  const myTeam = bundle.data?.myTeamId ?? q.data?.teams.find((t) => t.owner_user_id === user?.id)?.id ?? null;
  const [teamId, setTeamId] = useState<string | null>(null);
  const [view, setView] = useState<View>("mine");
  const focus = teamId ?? myTeam ?? q.data?.teams[0]?.id ?? null;
  const season = q.data?.upcoming?.season;
  const series = useMemo(() => buildSeries(q.data?.games ?? []), [q.data]);
  const heats = useMemo(() => new Map(series.map((s) => [`${s.a}|${s.b}`, rivalryHeat(s, season)])), [series, season]);
  const heatOf = (s: Series) => heats.get(`${s.a}|${s.b}`) ?? { score: 0, reasons: [] };
  const name = (id: string) => q.data?.teams.find((t) => t.id === id)?.name ?? "Team";
  const currentIds = useMemo(() => new Set((q.data?.teams ?? []).filter((t) => t.owner_user_id != null).map((t) => t.id)), [q.data]);

  const mine = series.filter((s) => focus && (s.a === focus || s.b === focus)).sort((x, y) => heatOf(y).score - heatOf(x).score);
  const league = series
    .filter((s) => s.games.length >= 2 && currentIds.has(s.a) && currentIds.has(s.b))
    .sort((x, y) => heatOf(y).score - heatOf(x).score)
    .slice(0, 10);
  const rotw = q.data?.upcoming ? rivalryOfWeek(series, q.data.upcoming.pairs, season) : null;

  return (
    <>
      <PageHeader eyebrow="Season" title="Rivalries" description="Head-to-head records and rivalry scores, from finished weeks." />
      {q.isLoading ? (
        <LoadingLine className="panel p-6 text-center text-sm text-muted-foreground">Loading rivalries…</LoadingLine>
      ) : !q.data || series.length === 0 ? (
        <p className="panel p-6 text-center text-sm text-muted-foreground">No finished matchups yet. Records show up here after Week 1 is final.</p>
      ) : (
        <>
          {rotw ? (
            <RivalryOfWeek
              leagueId={activeLeagueId}
              week={q.data.upcoming!.week}
              s={rotw.series}
              heat={rotw.heat}
              homeId={rotw.pair.homeId}
              awayId={rotw.pair.awayId}
              name={name}
              myTeam={myTeam}
            />
          ) : null}

          <div className="mb-3 grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
            {(["mine", "league"] as const).map((v) => (
              <button key={v} type="button" onClick={() => setView(v)} className={cn("h-9 rounded-lg text-[12px] font-semibold", view === v ? "bg-background text-foreground shadow-sm" : "text-muted-foreground")}>
                {v === "mine" ? "By team" : "Top in the league"}
              </button>
            ))}
          </div>

          {view === "mine" ? (
            <>
              <div className="-mx-1 no-scrollbar mb-4 flex gap-2 overflow-x-auto px-1 pb-1">
                {q.data.teams.filter((t) => series.some((s) => s.a === t.id || s.b === t.id)).map((t) => (
                  <button key={t.id} onClick={() => setTeamId(t.id)} className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold ${focus === t.id ? "border-primary/60 bg-primary/15 text-primary" : "border-border bg-surface text-muted-foreground"}`}>
                    {t.name}{t.id === myTeam ? " (you)" : ""}
                  </button>
                ))}
              </div>
              <div className="space-y-3">
                {mine.map((s) => <SeriesCard key={`${s.a}${s.b}`} s={s} heat={heatOf(s)} focus={focus!} name={name} />)}
              </div>
            </>
          ) : (
            <div className="space-y-3">
              {league.length === 0 ? (
                <p className="panel p-6 text-center text-sm text-muted-foreground">Rivalries rank here once teams have met at least twice.</p>
              ) : league.map((s, i) => <LeagueRow key={`${s.a}${s.b}`} rank={i + 1} s={s} heat={heatOf(s)} name={name} />)}
            </div>
          )}
        </>
      )}
    </>
  );
}

function HeatBar({ heat, className }: { heat: RivalryHeat; className?: string }) {
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <Flame className={cn("h-3.5 w-3.5 shrink-0", heat.score >= 55 ? "text-warning" : "text-muted-foreground")} />
      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
        <span className="block h-full rounded-full bg-gradient-to-r from-primary to-warning" style={{ width: `${Math.max(4, heat.score)}%` }} />
      </span>
      <span className="w-24 shrink-0 text-right text-[10px] font-bold uppercase tracking-wider text-muted-foreground"><span className="tabular-nums text-foreground">{heat.score}</span> · {heatLabel(heat.score)}</span>
    </div>
  );
}

function RivalryOfWeek({ leagueId, week, s, heat, homeId, awayId, name, myTeam }: {
  leagueId: string | null; week: number; s: Series; heat: RivalryHeat; homeId: string; awayId: string; name: (id: string) => string; myTeam: string | null;
}) {
  const h = fromSide(s, homeId);
  const lead = h.wins === h.losses ? `Series tied ${h.wins}–${h.losses}` : `${name(h.wins > h.losses ? homeId : awayId)} leads ${Math.max(h.wins, h.losses)}–${Math.min(h.wins, h.losses)}`;
  const inIt = myTeam === homeId || myTeam === awayId;
  const rival = myTeam === homeId ? awayId : homeId;
  const last = s.games[0];
  return (
    <section className="panel relative mb-4 overflow-hidden border-primary/40 p-4">
      <span aria-hidden className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-warning/15 blur-3xl" />
      <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.22em] text-primary"><Swords className="h-3.5 w-3.5" />Rivalry of the Week · Week {week}</p>
      <div className="mt-2 grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-center">
        <p className="truncate font-display text-xl leading-tight">{name(awayId)}</p>
        <span className="text-[11px] font-bold text-muted-foreground">at</span>
        <p className="truncate font-display text-xl leading-tight">{name(homeId)}</p>
      </div>
      <p className="mt-1 text-center text-[13px] font-semibold">{lead}{h.ties ? `–${h.ties}` : ""}</p>
      <p className="text-center text-[11px] text-muted-foreground">
        {s.games.length} meetings{s.streak.teamId ? ` · ${name(s.streak.teamId)} has won ${s.streak.count} straight` : ""}
        {last ? ` · Last: ${last.season} Week ${last.week}, ${Math.max(last.homePts, last.awayPts).toFixed(1)}–${Math.min(last.homePts, last.awayPts).toFixed(1)}` : ""}
      </p>
      <HeatBar heat={heat} className="mt-3" />
      {heat.reasons.length ? <p className="mt-1.5 text-[11px] text-muted-foreground">{heat.reasons.slice(0, 3).join(" · ")}</p> : null}
      {inIt ? (
        <div className="mt-3 flex items-center justify-between gap-2 border-t border-border/60 pt-3">
          <span className="text-[12px] font-semibold">You're in it this week.</span>
          <TauntButton leagueId={leagueId} targetTeamId={rival} context="matchup" week={week} compact={false} />
        </div>
      ) : null}
    </section>
  );
}

function SeriesCard({ s, heat, focus, name }: { s: Series; heat: RivalryHeat; focus: string; name: (id: string) => string }) {
  const v = fromSide(s, focus);
  const big = s.biggest;
  const close = s.closest;
  return (
    <article className="panel p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="truncate text-sm font-bold">vs {name(v.opponentId)}</h2>
        <span className="num text-lg font-black">{v.wins}-{v.losses}{v.ties ? `-${v.ties}` : ""}</span>
      </div>
      <p className="mt-1 text-[11px] text-muted-foreground">
        {s.streak.teamId ? `${s.streak.teamId === focus ? "You've" : `${name(s.streak.teamId)} has`} won ${s.streak.count} straight` : "Last meeting tied"} · Points {v.pointsFor.toFixed(1)}–{v.pointsAgainst.toFixed(1)}
      </p>
      {s.games.length > 1 && big && close && (
        <p className="mt-1 text-[11px] text-muted-foreground">
          Biggest win: {big.season} Week {big.week}, by {Math.abs(big.homePts - big.awayPts).toFixed(1)} · Closest: {close.season} Week {close.week}, by {Math.abs(close.homePts - close.awayPts).toFixed(1)}
        </p>
      )}
      <HeatBar heat={heat} className="mt-2.5" />
      <div className="mt-2 flex flex-wrap gap-1.5">
        {s.games.map((g) => {
          const my = g.homeId === focus ? g.homePts : g.awayPts;
          const th = g.homeId === focus ? g.awayPts : g.homePts;
          const res = my > th ? "W" : my < th ? "L" : "T";
          return (
            <span key={`${g.season}-${g.week}`} className={`num rounded-md border px-2 py-1 text-[10px] font-semibold ${res === "W" ? "border-primary/40 text-primary" : res === "L" ? "border-destructive/40 text-destructive" : "border-border text-muted-foreground"}`}>
              {g.season} W{g.week}{g.playoff ? " PO" : ""} {res} {my.toFixed(1)}-{th.toFixed(1)}
            </span>
          );
        })}
      </div>
    </article>
  );
}

function LeagueRow({ rank, s, heat, name }: { rank: number; s: Series; heat: RivalryHeat; name: (id: string) => string }) {
  const lead = s.aWins === s.bWins ? `Tied ${s.aWins}–${s.bWins}` : `${name(s.aWins > s.bWins ? s.a : s.b)} leads ${Math.max(s.aWins, s.bWins)}–${Math.min(s.aWins, s.bWins)}`;
  return (
    <article className="panel p-3.5">
      <div className="flex items-start gap-3">
        <span className="font-display text-2xl leading-none text-muted-foreground tabular-nums">{rank}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold">{name(s.a)} <span className="font-normal text-muted-foreground">vs</span> {name(s.b)}</p>
          <p className="text-[11px] text-muted-foreground">{lead}{s.ties ? `–${s.ties}` : ""} · {s.games.length} meetings</p>
          <HeatBar heat={heat} className="mt-2" />
          {heat.reasons.length ? <p className="mt-1 text-[11px] text-muted-foreground">{heat.reasons.slice(0, 2).join(" · ")}</p> : null}
        </div>
      </div>
    </article>
  );
}
