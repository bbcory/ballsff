import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { PageHeader } from "@/components/league/page-header";
import { useActiveLeague } from "@/lib/active-league";
import { warRoomQuery } from "@/lib/war-room.functions";
import { RecordWatchCard } from "@/components/league/record-watch-card";
import { StorylinesCard } from "@/components/league/storylines-card";
import { LoadingLine } from "@/components/loading";

export const Route = createFileRoute("/_league/war-room")({
  head: () => ({
    meta: [
      { title: "Game Day War Room — BB Sports" },
      { name: "description", content: "Every live play from your starters and your opponent's, plus every game you have a player in." },
      { property: "og:title", content: "Game Day War Room — BB Sports" },
      { property: "og:description", content: "Your matchup's plays, live, in one feed." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: WarRoom,
});

type Filter = "all" | "me" | "opp";

function WarRoom() {
  const { activeLeagueId } = useActiveLeague();
  const q = useQuery(warRoomQuery(activeLeagueId));
  const [filter, setFilter] = useState<Filter>("all");
  const d = q.data;

  if (q.isLoading) return <><PageHeader eyebrow="Game day" title="War Room" /><LoadingLine className="panel p-6 text-center text-sm text-muted-foreground">Loading your matchup…</LoadingLine></>;
  if (q.isError || !d) return <><PageHeader eyebrow="Game day" title="War Room" /><p className="panel p-6 text-center text-sm text-muted-foreground">Couldn't load the War Room. <button className="font-semibold text-primary" onClick={() => q.refetch()}>Retry</button></p></>;
  if (!d.supported) return <><PageHeader eyebrow="Game day" title="War Room" /><p className="panel p-6 text-center text-sm text-muted-foreground">The War Room isn’t available for this sport yet.</p></>;
  if (!d.me) return <><PageHeader eyebrow="Game day" title="War Room" /><p className="panel p-6 text-center text-sm text-muted-foreground">You need a team in this league to use the War Room.</p></>;

  const plays = d.plays.filter((p) => filter === "all" || p.hits.some((h) => h.side === filter));
  const gameName = (id: string) => { const g = d.games.find((x) => x.gameId === id); return g ? `${g.away} @ ${g.home}` : ""; };

  return (
    <>
      <PageHeader eyebrow={`Week ${d.week}`} title="War Room" description={d.live ? "Live — updates every 15 seconds." : "No games live right now."} />

      <Link to={d.matchupHome ? "/scores/$week/$home" : "/matchups"} params={d.matchupHome ? { week: String(d.week), home: d.matchupHome } : undefined as never} className="panel mb-4 grid grid-cols-[1fr_auto_1fr] items-center gap-2 p-4">
        <div className="min-w-0"><p className="truncate text-xs font-semibold">{d.me.name}</p><p className="num text-2xl font-black">{d.me.points.toFixed(1)}</p><p className="num text-[10px] text-muted-foreground">proj {d.me.liveProjected.toFixed(1)}</p></div>
        <span className="text-[10px] font-semibold uppercase text-muted-foreground">vs</span>
        <div className="min-w-0 text-right"><p className="truncate text-xs font-semibold">{d.opp?.name ?? "No opponent"}</p><p className="num text-2xl font-black">{d.opp ? d.opp.points.toFixed(1) : "–"}</p>{d.opp && <p className="num text-[10px] text-muted-foreground">proj {d.opp.liveProjected.toFixed(1)}</p>}</div>
      </Link>

      <RecordWatchCard leagueId={activeLeagueId} live={d.live} />
      <StorylinesCard leagueId={activeLeagueId} week={d.week} home={d.matchupHome} />

      {d.games.length > 0 && (
        <section className="mb-4">
          <h2 className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Your games</h2>
          <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
            {d.games.map((g) => (
              <Link key={g.gameId} to="/live/$gameId" params={{ gameId: g.gameId }} search={{ sport: "nfl", date: undefined }} className="panel w-44 shrink-0 p-3">
                <div className="flex items-center justify-between text-[10px] font-semibold uppercase">
                  <span className={g.status === "in" ? "text-destructive" : "text-muted-foreground"}>{g.status === "in" ? "Live" : g.status === "post" ? "Final" : "Upcoming"}</span>
                  <span className="truncate text-muted-foreground">{g.status === "pre" ? g.shortDetail : g.status === "in" ? g.shortDetail : ""}</span>
                </div>
                <p className="num mt-1 text-sm font-bold">{g.away} {g.status !== "pre" ? g.awayScore : ""} · {g.home} {g.status !== "pre" ? g.homeScore : ""}</p>
                {g.mine.length > 0 && <p className="mt-1 truncate text-[10px] text-primary">You: {g.mine.join(", ")}</p>}
                {g.theirs.length > 0 && <p className="truncate text-[10px] text-muted-foreground">Them: {g.theirs.join(", ")}</p>}
              </Link>
            ))}
          </div>
        </section>
      )}

      <div className="mb-3 flex gap-2">
        {(["all", "me", "opp"] as Filter[]).map((f) => (
          <button key={f} onClick={() => setFilter(f)} className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${filter === f ? "border-primary/60 bg-primary/15 text-primary" : "border-border bg-surface text-muted-foreground"}`}>
            {f === "all" ? "All plays" : f === "me" ? "My players" : "Opponent"}
          </button>
        ))}
      </div>

      {plays.length === 0 ? (
        <p className="panel p-6 text-center text-sm text-muted-foreground">{d.games.some((g) => g.status !== "pre") ? "No plays from these starters yet." : "Plays show up here once your players' games kick off."}</p>
      ) : (
        <ul className="space-y-2">
          {plays.map((p) => {
            const mine = p.hits.some((h) => h.side === "me");
            return (
              <li key={p.key} className={`panel border-l-4 p-3 ${mine ? "border-l-primary" : "border-l-muted-foreground/40"}`}>
                <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase text-muted-foreground">
                  <span className="truncate">{gameName(p.gameId)} · Q{p.period} {p.clock}</span>
                  {p.isScoring ? <span className="text-primary">Score</span> : p.isTurnover ? <span className="text-destructive">Turnover</span> : null}
                </div>
                <p className="mt-1 text-sm leading-snug">{p.text}</p>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {p.hits.map((h) => (
                    <span key={h.playerId} className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${h.side === "me" ? "bg-primary/15 text-primary" : "bg-surface-2 text-muted-foreground"}`}>
                      {h.side === "me" ? "Yours" : "Theirs"}: {h.name}
                    </span>
                  ))}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
