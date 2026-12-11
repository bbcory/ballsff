/**
 * Public league page: standings and this week's scores for a league whose commissioner turned the
 * page on (public-league.server). No sign-in. Shows team names only; nothing private.
 */
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";

import { publicLeagueQuery } from "@/lib/public-league.functions";

export const Route = createFileRoute("/l/$leagueId")({
  head: () => ({
    meta: [
      { title: "League standings — BB Sports" },
      { name: "description", content: "Standings and this week's scores for a fantasy league on BB Sports." },
      { property: "og:title", content: "League standings — BB Sports" },
      { property: "og:description", content: "Standings and this week's scores, live." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PublicLeague,
});

function PublicLeague() {
  const { leagueId } = Route.useParams();
  const q = useQuery(publicLeagueQuery(leagueId));
  const d = q.data;
  return (
    <main className="mx-auto min-h-dvh w-full max-w-md space-y-3 bg-background px-3 pb-10 pt-6 text-foreground">
      {q.isLoading ? (
        <div className="h-80 animate-pulse rounded-2xl bg-card" aria-hidden />
      ) : !d ? (
        <section className="rounded-2xl border border-border bg-card p-6 text-center">
          <p className="font-display text-xl uppercase">This league's page is private</p>
          <p className="mt-2 text-sm text-muted-foreground">The commissioner hasn't made it public, or the link is wrong.</p>
        </section>
      ) : (
        <>
          <header>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-primary">{d.format === "dynasty" ? "Dynasty league" : d.format === "keeper" ? "Keeper league" : "Fantasy league"} · {d.season}</p>
            <h1 className="font-display text-3xl uppercase leading-tight">{d.name}</h1>
          </header>

          {d.games.length > 0 && (
            <section className="overflow-hidden rounded-2xl border border-border bg-card">
              <p className="border-b border-border bg-primary/5 px-3 py-2 text-[11px] font-bold uppercase tracking-wide">Week {d.week}{d.live ? " · live" : ""}</p>
              <ul>
                {d.games.map((g) => {
                  const hw = g.home.points > g.away.points, aw = g.away.points > g.home.points;
                  return (
                    <li key={g.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 border-b border-border/60 px-3 py-2 text-[13px] last:border-0">
                      <span className={`truncate ${hw ? "font-bold" : ""}`}>{g.home.name}</span><span className={`num text-right tabular-nums ${hw ? "font-bold text-primary" : "text-muted-foreground"}`}>{g.home.points.toFixed(1)}</span>
                      <span className={`truncate ${aw ? "font-bold" : ""}`}>{g.away.name}</span><span className={`num text-right tabular-nums ${aw ? "font-bold text-primary" : "text-muted-foreground"}`}>{g.away.points.toFixed(1)}</span>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          <section className="overflow-hidden rounded-2xl border border-border bg-card">
            <div className="grid grid-cols-[1.5rem_minmax(0,1fr)_3.4rem_3.8rem] gap-2 border-b border-border bg-primary/5 px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              <span>#</span><span>Team</span><span className="text-right">W-L</span><span className="text-right">PF</span>
            </div>
            <ol>
              {d.standings.map((t, i) => (
                <li key={t.id}>
                  {d.field > 0 && i === d.field && <p className="px-3 py-1 text-center text-[9px] font-bold uppercase tracking-[0.18em] text-primary">Playoff line</p>}
                  <div className="grid grid-cols-[1.5rem_minmax(0,1fr)_3.4rem_3.8rem] items-center gap-2 border-b border-border/50 px-3 py-2.5 text-[13px]">
                    <span className={`num font-bold ${i < d.field ? "text-primary" : "text-muted-foreground"}`}>{i + 1}</span>
                    <span className="truncate font-semibold">{t.name}{t.wildcard ? <span className="ml-1 text-[9px] font-bold uppercase text-primary">WC</span> : null}</span>
                    <span className="num text-right font-bold tabular-nums">{t.wins}-{t.losses}{t.ties ? `-${t.ties}` : ""}</span>
                    <span className="num text-right tabular-nums text-muted-foreground">{t.pointsFor.toFixed(1)}</span>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </>
      )}
      <Link to="/" className="block rounded-2xl border border-primary/50 bg-primary/10 p-4 text-center">
        <span className="block font-display text-lg uppercase">Run your league on BB Sports</span>
        <span className="block text-[12px] text-muted-foreground">Live scoring, dynasty tools and trade grades. Free to start.</span>
      </Link>
    </main>
  );
}
