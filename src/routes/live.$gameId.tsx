import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Star } from "lucide-react";

import { APP_NAME } from "@/lib/app-config";
import { isSportKey, periodText, type SportKey } from "@/lib/sports-config";
import { scoreGameQuery } from "@/lib/sports-scores-queries";
import { useGameFeedRealtime } from "@/lib/live-realtime";
import { myFollowsQuery } from "@/lib/live-scores-queries";
import { toggleGameFollow } from "@/lib/live-scores.functions";
import { useAuth } from "@/lib/auth";
import { LiveShell } from "@/components/live/live-shell";

export const Route = createFileRoute("/live/$gameId")({
  validateSearch: (search: { sport?: string; date?: string }) => ({
    sport: isSportKey(search["sport"]) ? (search["sport"] as SportKey) : ("nfl" as SportKey),
    date:
      typeof search["date"] === "string" && /^\d{4}-\d{2}-\d{2}$/.test(search["date"])
        ? (search["date"] as string)
        : undefined,
  }),
  head: () => ({
    meta: [
      { title: `Live Game Tracker | ${APP_NAME}` },
      {
        name: "description",
        content: "Live score, clock and play-by-play for this game, updating as each play lands.",
      },
      { property: "og:title", content: `Live Game Tracker | ${APP_NAME}` },
      { property: "og:description", content: "Score, clock and every play as it happens." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: GameCenterPage,
});

function Team({
  team,
  align,
}: {
  team: { code: string; name: string; logo: string; record: string; score: number };
  align: "left" | "right";
}) {
  return (
    <div className={`flex flex-1 flex-col items-center gap-1 ${align === "left" ? "" : ""}`}>
      {team.logo ? (
        <img src={team.logo} alt="" className="h-10 w-10 object-contain" />
      ) : (
        <span className="h-10 w-10 rounded-full bg-surface-2" />
      )}
      <span className="font-display text-sm uppercase">{team.code}</span>
      <span className="text-[10px] text-muted-foreground">{team.record}</span>
    </div>
  );
}

function GameCenterPage() {
  const { gameId } = Route.useParams();
  const { sport, date } = Route.useSearch();
  const { data } = useQuery(scoreGameQuery(sport, gameId));
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const follows = useQuery({ ...myFollowsQuery, enabled: Boolean(user) });

  const game = data?.game ?? null;
  const plays = data?.plays ?? [];
  const live = game?.status === "in";
  useGameFeedRealtime(sport, gameId, Boolean(game) && game?.status !== "post");

  const following = (follows.data?.games ?? []).includes(gameId);
  const latest = plays[0];

  const statusLine = !game
    ? ""
    : live
      ? `${periodText(sport, game.period, game.periodLabel)} ${game.clock}`.trim()
      : game.status === "post"
        ? "Final"
        : game.statusDetail || "Scheduled";

  return (
    <LiveShell
      title={game ? `${game.away.code} @ ${game.home.code}` : "Game"}
      subtitle={
        game
          ? [
              game.seasonType === "preseason"
                ? "Preseason"
                : game.seasonType === "postseason"
                  ? "Playoffs"
                  : "",
              statusLine,
              game.broadcast,
            ]
              .filter(Boolean)
              .join(" · ")
          : undefined
      }
      back
      backSearch={{ sport, date }}
    >
      {!game ? (
        <p className="rounded-xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">
          Loading the game…
        </p>
      ) : (
        <>
          <section className="rounded-2xl border border-border bg-surface-2 p-4">
            <div className="flex items-center gap-3">
              <Team team={game.away} align="left" />
              <div className="flex flex-col items-center gap-1">
                <div className="flex items-baseline gap-3 tabular-nums">
                  <span className="text-3xl font-semibold">{game.status === "pre" ? "–" : game.away.score}</span>
                  <span className="text-xs text-muted-foreground">@</span>
                  <span className="text-3xl font-semibold">{game.status === "pre" ? "–" : game.home.score}</span>
                </div>
                <span className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  {live && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-destructive" />}
                  {statusLine}
                </span>
              </div>
              <Team team={game.home} align="right" />
            </div>

            {(game.situation || game.spread) && (
              <p className="mt-3 truncate border-t border-border/60 pt-2 text-center text-[11px] text-muted-foreground">
                {live && game.situation
                  ? game.situation
                  : [game.spread, game.overUnder ? `O/U ${game.overUnder}` : ""].filter(Boolean).join(" · ")}
              </p>
            )}

            {user && (
              <button
                type="button"
                onClick={async () => {
                  await toggleGameFollow({ data: { gameId, follow: !following } });
                  await queryClient.invalidateQueries({ queryKey: ["live-follows"] });
                }}
                className={`mt-3 flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border text-[11px] font-semibold uppercase tracking-wide ${
                  following
                    ? "border-primary/50 bg-primary/10 text-primary"
                    : "border-border bg-background text-muted-foreground"
                }`}
              >
                <Star className={`h-3.5 w-3.5 ${following ? "fill-current" : ""}`} />
                {following ? "Following" : "Follow game"}
              </button>
            )}
          </section>

          {latest && (
            <section className="mt-3 rounded-2xl border border-primary/40 bg-primary/5 p-3">
              <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-primary">Latest play</p>
              <p className="text-sm leading-snug">{latest.text}</p>
              <p className="mt-1 text-[10px] uppercase tracking-wide text-muted-foreground">
                {[latest.team, periodText(sport, latest.period, latest.periodLabel), latest.clock]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </section>
          )}

          <section className="mt-3">
            <h2 className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Play by play
            </h2>
            {plays.length === 0 ? (
              <p className="rounded-xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">
                {game.status === "pre" ? "Plays appear once the game kicks off." : "No plays yet."}
              </p>
            ) : (
              <ol className="space-y-1.5">
                {plays.slice(1).map((play) => (
                  <li
                    key={play.sequence}
                    className={`rounded-xl border p-2.5 ${
                      play.isScoring
                        ? "border-primary/40 bg-primary/5"
                        : play.isTurnover
                          ? "border-destructive/40 bg-destructive/5"
                          : "border-border/70 bg-surface-2/60"
                    }`}
                  >
                    <div className="mb-0.5 flex items-center justify-between gap-2 text-[10px] uppercase tracking-wide text-muted-foreground">
                      <span className="truncate">
                        {[play.team, periodText(sport, play.period, play.periodLabel), play.clock]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                      {(play.awayScore > 0 || play.homeScore > 0) && (
                        <span className="tabular-nums">
                          {play.awayScore}-{play.homeScore}
                        </span>
                      )}
                    </div>
                    <p className="text-[13px] leading-snug">{play.text}</p>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </>
      )}
    </LiveShell>
  );
}
