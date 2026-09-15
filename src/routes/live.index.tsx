import { useMemo } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";

import { APP_NAME } from "@/lib/app-config";
import { SPORTS, dateKey, dayLabel, isSportKey, shiftDate, type SportKey } from "@/lib/sports-config";
import { scoreboardQuery } from "@/lib/sports-scores-queries";
import { useScoreboardRealtime } from "@/lib/live-realtime";
import { LiveShell } from "@/components/live/live-shell";
import { ScoreBox } from "@/components/live/score-box";

export const Route = createFileRoute("/live/")({
  validateSearch: (search: Record<string, unknown>) => ({
    sport: isSportKey(search["sport"]) ? (search["sport"] as SportKey) : ("nfl" as SportKey),
    date:
      typeof search["date"] === "string" && /^\d{4}-\d{2}-\d{2}$/.test(search["date"])
        ? (search["date"] as string)
        : undefined,
  }),
  head: () => ({
    meta: [
      { title: `Live Scores — NFL, CFB, NBA, MLB, NHL | ${APP_NAME}` },
      {
        name: "description",
        content:
          "Live scores for NFL, college football, NBA, MLB and NHL with records, spreads and a play-by-play feed that updates as it happens.",
      },
      { property: "og:title", content: `Live Scores | ${APP_NAME}` },
      { property: "og:description", content: "Every game, every league, play by play." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ScoreboardPage,
});

const PAGE_SIZE = 4;

function ScoreboardPage() {
  const { sport, date } = Route.useSearch();
  const navigate = useNavigate({ from: "/live" });
  const today = dateKey(new Date());
  const day = date ?? today;

  const { data, isLoading } = useQuery(scoreboardQuery(sport, day));
  useScoreboardRealtime(sport, day, Boolean(data?.live));

  const games = data?.games ?? [];
  const pages = useMemo(() => {
    const out: (typeof games)[] = [];
    for (let i = 0; i < games.length; i += PAGE_SIZE) out.push(games.slice(i, i + PAGE_SIZE));
    return out;
  }, [games]);

  const days = useMemo(() => [-2, -1, 0, 1, 2].map((d) => shiftDate(today, d)), [today]);

  const set = (next: { sport?: SportKey; date?: string }) =>
    void navigate({
      search: (prev) => ({ ...prev, ...next }),
      replace: true,
    });

  const liveCount = games.filter((g) => g.status === "in").length;

  return (
    <LiveShell
      title="Scores"
      subtitle={liveCount > 0 ? `${liveCount} game${liveCount === 1 ? "" : "s"} live now` : "Today's slate"}
    >
      {/* Leagues */}
      <div className="-mx-4 mb-2 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="flex w-max gap-1.5">
          {SPORTS.map((s) => (
            <button
              key={s.key}
              type="button"
              onClick={() => set({ sport: s.key })}
              className={`h-8 rounded-full px-3.5 text-[11px] font-semibold uppercase tracking-wide transition-colors ${
                s.key === sport
                  ? "bg-primary text-primary-foreground"
                  : "border border-border bg-surface-2 text-muted-foreground"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {/* Days */}
      <div className="-mx-4 mb-3 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="flex w-max gap-1.5">
          {days.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => set({ date: d })}
              className={`h-7 rounded-lg px-2.5 text-[11px] font-semibold uppercase tracking-wide transition-colors ${
                d === day ? "bg-surface-2 text-foreground ring-1 ring-primary/40" : "text-muted-foreground"
              }`}
            >
              {dayLabel(d)}
            </button>
          ))}
        </div>
      </div>

      {isLoading && !data ? (
        <div className="grid gap-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-[86px] animate-pulse rounded-xl border border-border/60 bg-surface-2/50" />
          ))}
        </div>
      ) : games.length === 0 ? (
        <p className="rounded-xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">
          Nothing on the schedule for this day.
        </p>
      ) : (
        <>
          <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {pages.map((page, i) => (
              <div key={i} className="grid w-full shrink-0 snap-start content-start gap-2">
                {page.map((game) => (
                  <ScoreBox key={game.externalId} game={game} />
                ))}
              </div>
            ))}
          </div>
          {pages.length > 1 && (
            <div className="mt-2 flex items-center justify-center gap-1.5">
              {pages.map((_, i) => (
                <span key={i} className="h-1.5 w-1.5 rounded-full bg-muted-foreground/40" />
              ))}
            </div>
          )}
          <p className="mt-2 text-center text-[10px] uppercase tracking-wide text-muted-foreground">
            {pages.length > 1 ? "Slide for more games" : ""}
          </p>
        </>
      )}
    </LiveShell>
  );
}
