import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Swords } from "lucide-react";
import { TeamLogo } from "@/components/league/identity";

import { SectionCard } from "@/components/league/section-card";
import { useActiveLeague } from "@/lib/active-league";
import { scoreboardQuery, weekInfoQuery } from "@/lib/engine-queries";
import { leagueBundleQuery } from "@/lib/engine-queries";

export const Route = createFileRoute("/_league/scores/")({
  head: () => ({
    meta: [
      { title: "Scoreboard — BB Sports" },
      { name: "description", content: "Live weekly scores and standings for your fantasy league." },
      { property: "og:title", content: "Scoreboard — BB Sports" },
      { property: "og:description", content: "Live weekly scores and standings for your fantasy league." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ScoresPage,
});

function ScoresPage() {
  const { activeLeagueId } = useActiveLeague();
  const queryClient = useQueryClient();
  const info = useQuery(weekInfoQuery(activeLeagueId));
  const bundle = useQuery(leagueBundleQuery(activeLeagueId));
  const [week, setWeek] = useState<number | null>(null);

  useEffect(() => {
    if (info.data && week === null) setWeek(info.data.week);
  }, [info.data, week]);

  const board = useQuery(scoreboardQuery(activeLeagueId, week));
  const myTeamId = bundle.data?.myTeamId ?? null;
  const weeks = info.data?.weeks ?? 14;
  const shown = board.data?.week ?? null;

  // Warm the neighbouring weeks so stepping through the season feels instant.
  useEffect(() => {
    if (!activeLeagueId || !week) return;
    for (const w of [week - 1, week + 1]) {
      if (w >= 1 && w <= weeks) void queryClient.prefetchQuery(scoreboardQuery(activeLeagueId, w));
    }
  }, [activeLeagueId, week, weeks, queryClient]);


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
        {!board.data && board.isFetching && <p className="text-sm text-muted-foreground">Loading scores…</p>}
        {board.data && shown !== week && board.isFetching && (
          <p className="mb-2 text-xs text-muted-foreground">Loading week {week}…</p>
        )}
        {board.data && !board.isFetching && (board.data.games.length ?? 0) === 0 && (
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
              className="relative block overflow-hidden rounded-lg border border-border bg-surface-2/60 px-3 py-3 shadow-sm before:absolute before:inset-y-0 before:left-0 before:w-1 before:bg-primary"
            >
              <div className="mb-2 flex items-center justify-between border-b border-border/60 pb-1.5 text-[10px] font-bold uppercase text-muted-foreground"><span>{g.home.inPlay || g.away.inPlay ? "Live matchup" : g.home.yetToPlay + g.away.yetToPlay === 0 ? "Final" : "Upcoming"}</span><span>{g.home.inPlay + g.away.inPlay} active</span></div>
              {[g.away, g.home].map((side, i) => (
                <div key={side.id} className={`flex items-center justify-between gap-2 ${i === 0 ? "mb-1.5" : ""}`}>
                  <span className="flex min-w-0 items-center gap-2">
                    <TeamLogo name={side.name} path={side.logo_url ?? null} size={30} />
                    <span className="truncate text-sm font-medium">{side.name}</span>
                    {side.id === myTeamId && (
                      <span className="rounded bg-primary/15 px-1.5 text-[10px] font-bold uppercase text-primary">You</span>
                    )}
                  </span>
                  <span className="flex shrink-0 items-baseline gap-2">
                    <span className="text-[11px] text-muted-foreground">{(side.liveProjected ?? side.projected).toFixed(1)} proj</span>
                    <span className="font-display text-lg tabular-nums">{side.actual.toFixed(1)}</span>
                  </span>
                </div>
              ))}
            </Link>
          ))}
        </div>
      </SectionCard>
    </div>
  );
}
