import { useMemo, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays } from "lucide-react";

import { APP_NAME } from "@/lib/app-config";
import { SPORTS, dayLabel, isSportKey, type SportKey } from "@/lib/sports-config";
import { scoreboardQuery } from "@/lib/sports-scores-queries";
import { useScoreboardRealtime } from "@/lib/live-realtime";
import { LiveShell } from "@/components/live/live-shell";
import { ScoreBox } from "@/components/live/score-box";
import { DateCalendar } from "@/components/live/date-calendar";

export const Route = createFileRoute("/live/")({
  validateSearch: (search: { sport?: string; date?: string }) => ({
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
  const navigate = useNavigate({ from: "/live/" });
  const [calendarOpen, setCalendarOpen] = useState(false);

  // No date in the URL means "let the server pick the right day for this league".
  const { data, isLoading } = useQuery(scoreboardQuery(sport, date ?? ""));
  const day = data?.date ?? date ?? "";
  useScoreboardRealtime(sport, day, Boolean(data?.live));

  const games = data?.games ?? [];
  const pages = useMemo(() => {
    const out: (typeof games)[] = [];
    for (let i = 0; i < games.length; i += PAGE_SIZE) out.push(games.slice(i, i + PAGE_SIZE));
    return out;
  }, [games]);

  const days = data?.days?.length ? data.days : day ? [day] : [];
  const liveCount = games.filter((g) => g.status === "in").length;

  const go = (next: { sport?: SportKey; date?: string | undefined; resetDate?: boolean }) =>
    void navigate({
      search: {
        sport: next.sport ?? sport,
        date: next.resetDate ? undefined : (next.date ?? day),
      },
      replace: true,
    });


  const subtitle =
    liveCount > 0
      ? `${liveCount} game${liveCount === 1 ? "" : "s"} live now`
      : data?.seasonOver
        ? "Season over — last game played"
        : games.length > 0
          ? `${games.length} game${games.length === 1 ? "" : "s"} on this day`
          : "No games scheduled";

  return (
    <LiveShell title="Scores" subtitle={subtitle}>
      {/* Leagues */}
      <div className="-mx-4 mb-2 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="flex w-max gap-1.5">
          {SPORTS.map((s) => (
            <button
              key={s.key}
              type="button"
              onClick={() => go({ sport: s.key, date: undefined })}
              className={`h-9 rounded-full px-4 text-[11px] font-semibold uppercase tracking-wide transition-colors ${
                s.key === sport
                  ? "bg-primary text-primary-foreground shadow-[0_2px_10px_hsl(var(--primary)/0.35)]"
                  : "border border-border bg-surface-2 text-muted-foreground"
              }`}
            >
              <span className="flex items-center gap-1.5">
                {s.label}
                {s.key === sport && liveCount > 0 && (
                  <span className="rounded-full bg-primary-foreground/20 px-1.5 text-[9px] tabular-nums">
                    {liveCount}
                  </span>
                )}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Days + calendar */}
      <div className="mb-3 flex items-center gap-2">
        <div className="-ml-1 flex-1 overflow-x-auto pl-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <div className="flex w-max gap-1.5">
            {days.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => go({ date: d })}
                className={`h-8 whitespace-nowrap rounded-lg px-2.5 text-[11px] font-semibold uppercase tracking-wide transition-colors ${
                  d === day
                    ? "bg-surface-2 text-foreground ring-1 ring-primary/50"
                    : "text-muted-foreground active:bg-surface-2/60"
                }`}
              >
                {dayLabel(d)}
              </button>
            ))}
          </div>
        </div>
        <button
          type="button"
          aria-label="Pick a date"
          onClick={() => setCalendarOpen(true)}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-2 text-muted-foreground"
        >
          <CalendarDays className="h-4 w-4" />
        </button>
      </div>

      {isLoading && !data ? (
        <div className="grid gap-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-[96px] animate-pulse rounded-2xl border border-border/60 bg-surface-2/50" />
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
                  <ScoreBox key={game.externalId} game={game} date={day} />
                ))}
              </div>
            ))}
          </div>
          {pages.length > 1 && (
            <p className="mt-2 text-center text-[10px] uppercase tracking-wide text-muted-foreground">
              Slide for more games
            </p>
          )}
        </>
      )}

      {calendarOpen && day && (
        <DateCalendar
          sport={sport}
          selected={day}
          onPick={(picked) => {
            setCalendarOpen(false);
            go({ date: picked });
          }}
          onClose={() => setCalendarOpen(false)}
        />
      )}
    </LiveShell>
  );
}

