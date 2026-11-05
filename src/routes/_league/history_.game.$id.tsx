import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";

import { PageHeader } from "@/components/league/page-header";
import { useActiveLeague } from "@/lib/active-league";
import { getLoreGame } from "@/lib/league-lore.functions";
import { LoadingLine } from "@/components/loading";

export const Route = createFileRoute("/_league/history_/game/$id")({
  head: () => ({
    meta: [
      { title: "Past Matchup Box Score — BB Sports" },
      { name: "description", content: "Every starter and bench player from a past league matchup." },
      { property: "og:title", content: "Past Matchup Box Score — BB Sports" },
      { property: "og:description", content: "Full box score from the league archive." },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: GamePage,
});

type Side = { name: string; owner: string; players: { name: string; pos: string; slot: string; pts: number }[] };

function GamePage() {
  const { id } = Route.useParams();
  const { activeLeagueId } = useActiveLeague();
  const load = useServerFn(getLoreGame);
  const q = useQuery({ queryKey: ["lore-game", activeLeagueId, id], enabled: Boolean(activeLeagueId), staleTime: Infinity, queryFn: () => load({ data: { leagueId: activeLeagueId!, gameId: id } }) });
  const d = q.data as undefined | { season: number; week: number; playoff: boolean; homePts: number; awayPts: number; home: Side; away: Side };
  return (
    <>
      <Link to="/history" search={{ tab: "h2h" }} className="mb-2 inline-block text-xs text-muted-foreground hover:text-foreground">‹ Head-to-Head</Link>
      <PageHeader eyebrow={d ? `${d.season} · Week ${d.week}${d.playoff ? " · Playoffs" : ""}` : "Archive"} title={d ? `${d.home.name} vs ${d.away.name}` : "Box score"} />
      {q.isLoading ? <LoadingLine className="panel p-6 text-center text-sm text-muted-foreground">Loading box score…</LoadingLine> : q.error || !d ? (
        <p className="panel p-6 text-center text-sm text-muted-foreground">This box score isn't in the archive.</p>
      ) : (
        <>
          <div className="panel mb-3 grid grid-cols-2 p-4 text-center">
            {[[d.home, d.homePts, d.awayPts], [d.away, d.awayPts, d.homePts]].map(([s, p, o], i) => (
              <div key={i}>
                <p className="truncate text-sm font-bold">{(s as Side).name}</p>
                <p className="truncate text-[11px] text-muted-foreground">{(s as Side).owner}</p>
                <p className={`text-3xl font-black ${(p as number) > (o as number) ? "text-primary" : ""}`}>{(p as number).toFixed(1)}</p>
              </div>
            ))}
          </div>
          <Rows title="Starters" home={d.home.players.filter((x) => x.slot !== "BE" && x.slot !== "IR")} away={d.away.players.filter((x) => x.slot !== "BE" && x.slot !== "IR")} slots />
          <Rows title="Bench" home={d.home.players.filter((x) => x.slot === "BE" || x.slot === "IR")} away={d.away.players.filter((x) => x.slot === "BE" || x.slot === "IR")} />
        </>
      )}
    </>
  );
}

function Rows({ title, home, away, slots }: { title: string; home: Side["players"]; away: Side["players"]; slots?: boolean }) {
  const n = Math.max(home.length, away.length);
  if (!n) return null;
  const cell = (p: Side["players"][number] | undefined, right?: boolean) => (
    <div className={`flex min-w-0 items-center gap-1 ${right ? "flex-row-reverse text-right" : ""}`}>
      <div className="min-w-0 flex-1"><p className="truncate text-xs font-semibold">{p?.name ?? ""}</p><p className="text-[10px] text-muted-foreground">{p?.pos}</p></div>
      <span className="shrink-0 font-mono text-xs">{p ? p.pts.toFixed(1) : ""}</span>
    </div>
  );
  return (
    <section className="panel mb-3 p-3">
      <h3 className="mb-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{title}</h3>
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 border-b border-border/40 py-1 last:border-0">
          {cell(home[i])}
          <span className="w-10 text-center text-[10px] font-bold text-muted-foreground">{slots ? home[i]?.slot ?? away[i]?.slot : "BN"}</span>
          {cell(away[i], true)}
        </div>
      ))}
    </section>
  );
}
