import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Swords, Trophy } from "lucide-react";

import { SectionCard } from "@/components/league/section-card";
import { useActiveLeague } from "@/lib/active-league";
import { scoreboardQuery, standingsQuery, weekInfoQuery } from "@/lib/engine-queries";
import { leagueBundleQuery } from "@/lib/engine-queries";

export const Route = createFileRoute("/_league/scores")({
  head: () => ({
    meta: [
      { title: "Scoreboard — BB Fantasy" },
      { name: "description", content: "Live weekly scores and standings for your fantasy football league." },
      { property: "og:title", content: "Scoreboard — BB Fantasy" },
      { property: "og:description", content: "Live weekly scores and standings for your fantasy football league." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ScoresPage,
});

function ScoresPage() {
  const { activeLeagueId } = useActiveLeague();
  const info = useQuery(weekInfoQuery(activeLeagueId));
  const bundle = useQuery(leagueBundleQuery(activeLeagueId));
  const [week, setWeek] = useState<number | null>(null);

  useEffect(() => {
    if (info.data && week === null) setWeek(info.data.week);
  }, [info.data, week]);

  const board = useQuery(scoreboardQuery(activeLeagueId, week));
  const standings = useQuery(standingsQuery(activeLeagueId));
  const myTeamId = bundle.data?.myTeamId ?? null;
  const weeks = info.data?.weeks ?? 14;

  return (
    <div>
      <SectionCard
        title={`Week ${week ?? "—"}`}
        eyebrow="Scoreboard"
        icon={Swords}
        weight="hero"
        action={
          <select
            value={week ?? ""}
            onChange={(e) => setWeek(Number(e.target.value))}
            className="min-h-9 rounded-lg border border-border bg-surface-2 px-2 text-sm"
            aria-label="Choose week"
          >
            {Array.from({ length: weeks }, (_, i) => i + 1).map((w) => (
              <option key={w} value={w}>
                Wk {w}
              </option>
            ))}
          </select>
        }
      >
        {board.isLoading && <p className="text-sm text-muted-foreground">Loading scores…</p>}
        {!board.isLoading && (board.data?.games.length ?? 0) === 0 && (
          <p className="text-sm text-muted-foreground">
            No schedule yet. The commissioner can build one from the commissioner tools.
          </p>
        )}
        <div className="space-y-2">
          {(board.data?.games ?? []).map((g) => (
            <Link
              key={g.id}
              to="/scores/$week/$home"
              params={{ week: String(g.week), home: g.home.id }}
              className="block rounded-xl border border-border bg-surface-2/60 px-3 py-2.5"
            >
              {[g.away, g.home].map((side, i) => (
                <div key={side.id} className={`flex items-center justify-between gap-2 ${i === 0 ? "mb-1.5" : ""}`}>
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="truncate text-sm font-medium">{side.name}</span>
                    {side.id === myTeamId && (
                      <span className="rounded bg-primary/15 px-1.5 text-[10px] font-bold uppercase text-primary">You</span>
                    )}
                  </span>
                  <span className="flex shrink-0 items-baseline gap-2">
                    <span className="text-[11px] text-muted-foreground">{side.projected.toFixed(1)} proj</span>
                    <span className="font-display text-lg tabular-nums">{side.actual.toFixed(1)}</span>
                  </span>
                </div>
              ))}
            </Link>
          ))}
        </div>
      </SectionCard>

      <SectionCard title="Standings" icon={Trophy} collapsible defaultOpen>
        {standings.isLoading && <p className="text-sm text-muted-foreground">Loading standings…</p>}
        <ol className="space-y-1">
          {(standings.data?.standings ?? []).map((t, i) => (
            <li
              key={t.id}
              className={`flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-sm ${
                t.id === myTeamId ? "bg-primary/10" : ""
              }`}
            >
              <span className="flex min-w-0 items-center gap-2">
                <span className="w-5 text-right text-xs text-muted-foreground">{i + 1}</span>
                <span className="truncate">{t.name}</span>
              </span>
              <span className="shrink-0 tabular-nums text-xs text-muted-foreground">
                {t.wins}-{t.losses}
                {t.ties ? `-${t.ties}` : ""} · {t.pointsFor.toFixed(1)} PF
              </span>
            </li>
          ))}
        </ol>
      </SectionCard>
    </div>
  );
}
