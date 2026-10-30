import { createFileRoute, Link } from "@tanstack/react-router";
import { Trophy } from "lucide-react";

import { PageHeader } from "@/components/league/page-header";
import { DraftBoard, GameLink, LoreState, Section, SuperlativeGrid, TeamLink, TradesTab, useLore } from "@/components/history/lore";

export const Route = createFileRoute("/_league/history_/season/$year")({
  head: ({ params }) => ({
    meta: [
      { title: `${params.year} Season Recap — BB Sports` },
      { name: "description", content: `Standings, champion, playoffs, draft, trades and awards from the ${params.year} season.` },
      { property: "og:title", content: `${params.year} Season Recap — BB Sports` },
      { property: "og:description", content: `Everything that happened in the ${params.year} season.` },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SeasonPage,
});

function SeasonPage() {
  const { year } = Route.useParams();
  const q = useLore();
  const s = q.data?.seasons.find((x) => x.season === Number(year));
  const games = (q.data?.games ?? []).filter((g) => g.season === Number(year));
  const playoffs = games.filter((g) => g.playoff).sort((a, b) => a.week - b.week);
  return (
    <>
      <Link to="/history" search={{ tab: "seasons" }} className="mb-2 inline-block text-xs text-muted-foreground hover:text-foreground">‹ All seasons</Link>
      <PageHeader eyebrow="Season Recap" title={`${year} Season`} description="Standings, the title run, the draft, the deals and the awards." />
      <LoreState q={q}>
        {!s ? <p className="panel p-6 text-center text-sm text-muted-foreground">No games found for {year}.</p> : (
          <>
            <section className="panel mb-4 flex items-center gap-3 p-4">
              <Trophy className="h-8 w-8 text-primary" />
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Champion</p>
                <p className="text-xl font-black">{s.trophies.champion ? <TeamLink id={s.trophies.champion} name={q.name(s.trophies.champion)} /> : "Not decided yet"}</p>
                {s.trophies.runnerUp && <p className="text-xs text-muted-foreground">over {q.name(s.trophies.runnerUp)}</p>}
              </div>
            </section>
            <Section title="Final regular-season standings">
              {s.standings.map((r, i) => (
                <div key={r.team} className="flex items-center justify-between border-b border-border/50 py-1.5 text-sm last:border-0">
                  <span className="min-w-0 truncate"><span className="mr-2 inline-block w-5 text-muted-foreground">{i + 1}</span><TeamLink id={r.team} name={q.name(r.team)} /></span>
                  <span className="shrink-0 font-mono text-xs">{r.w}–{r.l}{r.t ? `–${r.t}` : ""} · {r.pf.toFixed(1)} PF · {r.pa.toFixed(1)} PA</span>
                </div>
              ))}
            </Section>
            {playoffs.length > 0 && (
              <Section title="Playoffs">
                {playoffs.map((g) => (
                  <GameLink key={g.id} game={g} className="flex justify-between border-b border-border/50 py-1.5 text-sm last:border-0">
                    <span className="text-xs text-muted-foreground">W{g.week}</span>
                    <span className={g.homePts > g.awayPts ? "font-bold" : ""}>{q.name(g.homeId)} {g.homePts.toFixed(1)}</span>
                    <span className={g.awayPts > g.homePts ? "font-bold" : ""}>{g.awayPts.toFixed(1)} {q.name(g.awayId)}</span>
                  </GameLink>
                ))}
              </Section>
            )}
            <div className="grid grid-cols-1 gap-x-4 md:grid-cols-2">
              <Section title="Best week">{s.weeks.highs[0] && <GameLink game={s.weeks.highs[0].game} className="text-sm"><b>{q.name(s.weeks.highs[0].team)}</b> {s.weeks.highs[0].pts.toFixed(1)} · W{s.weeks.highs[0].game.week}</GameLink>}</Section>
              <Section title="Worst week">{s.weeks.lows[0] && <GameLink game={s.weeks.lows[0].game} className="text-sm"><b>{q.name(s.weeks.lows[0].team)}</b> {s.weeks.lows[0].pts.toFixed(1)} · W{s.weeks.lows[0].game.week}</GameLink>}</Section>
            </div>
            <h2 className="mb-2 mt-6 text-lg font-black">Awards</h2>
            <SuperlativeGrid list={s.superlatives} name={q.name} />
            <h2 className="mb-2 mt-6 text-lg font-black">Trades</h2>
            <TradesTab season={s.season} />
            {s.draft.picks.length > 0 && (<><h2 className="mb-2 mt-6 text-lg font-black">Draft</h2><DraftBoard draft={s.draft} name={q.name} /></>)}
          </>
        )}
      </LoreState>
    </>
  );
}
