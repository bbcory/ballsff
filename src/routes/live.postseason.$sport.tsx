/**
 * Postseason hub — one screen for every league's bracket.
 *
 * Rounds run left to right in a swipeable strip, series show their game-by-game
 * record, and college basketball adds region tabs so March Madness fits a phone.
 */

import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";

import { APP_NAME } from "@/lib/app-config";
import { isSportKey, SPORTS, type SportKey } from "@/lib/sports-config";
import { postseasonQuery } from "@/lib/postseason-queries";
import { postseasonTitle } from "@/lib/postseason-labels";
import type { PostseasonGame, PostseasonMatchup } from "@/lib/postseason-types";
import { LiveShell } from "@/components/live/live-shell";

export const Route = createFileRoute("/live/postseason/$sport")({
  head: () => ({
    meta: [
      { title: `Postseason Brackets | ${APP_NAME}` },
      {
        name: "description",
        content:
          "Live playoff brackets for the NFL, college football, NBA, NHL, MLB and March Madness — seeds, series records and results as they finish.",
      },
      { property: "og:title", content: `Postseason Brackets | ${APP_NAME}` },
      {
        property: "og:description",
        content: "Every league's playoff bracket in one place, updating as games go final.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PostseasonPage,
});

function TeamLine({ team, game }: { team: PostseasonGame["home"]; game: PostseasonGame }) {
  const decided = game.status === "post";
  return (
    <div className="flex min-w-0 items-center gap-1.5">
      {team.logo ? (
        <img decoding="async" src={team.logo} alt="" loading="lazy" className="size-4 shrink-0 object-contain" />
      ) : (
        <span className="size-4 shrink-0 rounded-full bg-muted" />
      )}
      {team.seed ? <span className="w-4 shrink-0 text-[10px] tabular-nums text-muted-foreground">{team.seed}</span> : null}
      <span
        className={`min-w-0 flex-1 truncate text-[12px] ${
          decided && !team.winner ? "text-muted-foreground" : "font-semibold text-foreground"
        }`}
      >
        {team.name}
      </span>
      {team.wins != null ? (
        <span className="shrink-0 text-[10px] tabular-nums text-muted-foreground">{team.wins}</span>
      ) : null}
      <span className="w-6 shrink-0 text-right text-[12px] tabular-nums text-foreground">
        {team.score ?? ""}
      </span>
    </div>
  );
}

function MatchupCard({ matchup, sport }: { matchup: PostseasonMatchup; sport: SportKey }) {
  const latest = matchup.games[matchup.games.length - 1]!;
  return (
    <Link
      to="/live/$gameId"
      params={{ gameId: latest.id }}
      search={{ sport, date: undefined }}
      className="block rounded-lg border border-border bg-surface-2/60 p-2"
    >
      <div className="space-y-1">
        <TeamLine team={latest.away} game={latest} />
        <TeamLine team={latest.home} game={latest} />
      </div>
      <p className="mt-1 truncate text-[10px] uppercase tracking-wide text-muted-foreground">
        {matchup.seriesNote || latest.detail || matchup.region}
      </p>
    </Link>
  );
}

function PostseasonPage() {
  const params = Route.useParams();
  const sport: SportKey = isSportKey(params.sport) ? params.sport : "nfl";
  const { data, isLoading } = useQuery(postseasonQuery(sport));
  const [region, setRegion] = useState<string>("");

  const rounds = useMemo(() => {
    const list = data?.rounds ?? [];
    if (!region) return list;
    return list
      .map((r) => ({ ...r, matchups: r.matchups.filter((m) => !m.region || m.region === region) }))
      .filter((r) => r.matchups.length > 0);
  }, [data, region]);

  return (
    <LiveShell title="Postseason" subtitle={postseasonTitle(sport)} back backSearch={{ sport }}>
      <div className="flex gap-1 overflow-x-auto border-y border-border/60 p-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {SPORTS.filter((s) => s.key !== "ufc").map((s) => (
          <Link
            key={s.key}
            to="/live/postseason/$sport"
            params={{ sport: s.key }}
            onClick={() => setRegion("")}
            className={`flex h-7 shrink-0 items-center rounded-md px-2.5 text-[10px] font-semibold uppercase ${
              s.key === sport ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"
            }`}
          >
            {s.label}
          </Link>
        ))}
      </div>

      {(data?.regions.length ?? 0) > 1 ? (
        <div className="flex gap-1 overflow-x-auto px-2 py-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {["", ...(data?.regions ?? [])].map((r) => (
            <button
              key={r || "all"}
              type="button"
              onClick={() => setRegion(r)}
              className={`h-7 shrink-0 rounded-md px-2.5 text-[11px] font-semibold ${
                region === r ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"
              }`}
            >
              {r || "All"}
            </button>
          ))}
        </div>
      ) : null}

      {isLoading && !data ? (
        <div className="space-y-2 p-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-lg border border-border/60 bg-surface-2/50" />
          ))}
        </div>
      ) : rounds.length === 0 ? (
        <p className="m-2 rounded-xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">
          {postseasonTitle(sport)} hasn't started yet. The bracket fills in as soon as the field is set.
        </p>
      ) : (
        <div className="flex gap-2 overflow-x-auto p-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {rounds.map((round) => (
            <section key={round.name} className="w-[210px] shrink-0 space-y-1.5">
              <h2 className="sticky top-0 bg-background/90 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                {round.name}
              </h2>
              {round.matchups.map((m) => (
                <MatchupCard key={m.key + (m.games[0]?.id ?? "")} matchup={m} sport={sport} />
              ))}
            </section>
          ))}
        </div>
      )}
    </LiveShell>
  );
}
