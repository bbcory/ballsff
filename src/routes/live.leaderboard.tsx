import { lastScoresSport } from "@/lib/scores-sport";
import { PredictGate } from "@/components/predict/predict-gate";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronDown, ChevronRight, CircleMinus, Clock3, X } from "lucide-react";
import { useState } from "react";

import { APP_NAME } from "@/lib/app-config";
import { LiveShell } from "@/components/live/live-shell";
import { useAuth } from "@/lib/auth";
import { myAccuracyQuery, myPickHistoryQuery, predictionLeaderboardQuery } from "@/lib/predictions-queries";
import { pickBoardQuery } from "@/lib/daily-picks-queries";
import { miniGameBoardQuery } from "@/lib/mini-games-queries";
import { easternDayKey, SPORT_KEYS, sportConfig, type SportKey } from "@/lib/sports-config";
import { LoadingLine } from "@/components/loading";

type Track = "pick5" | "props" | "mini";
type Range = "day" | "week" | "season";
type HistoryFilter = "all" | "correct";

export const Route = createFileRoute("/live/leaderboard")({
  head: () => ({
    meta: [
      { title: `Leaderboards | ${APP_NAME}` },
      {
        name: "description",
        content: "Sports leaderboards across football, basketball, baseball and hockey.",
      },
      { property: "og:title", content: `Sports Leaderboards | ${APP_NAME}` },
      { property: "og:description", content: "Sports leaderboards across every league we track." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: GatedLeaderboard,
});

function GatedLeaderboard() {
  return (
    <PredictGate>
      <LeaderboardPage />
    </PredictGate>
  );
}

function LeaderboardPage() {
  const [sport, setSport] = useState<SportKey | null>(null);
  const [track, setTrack] = useState<Track>("pick5");
  const [range, setRange] = useState<Range>("day");
  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>("all");
  const [openGame, setOpenGame] = useState<string | null>(null);
  const { user } = useAuth();
  const today = easternDayKey();
  const board = useQuery(predictionLeaderboardQuery(sport));
  const mine = useQuery(myAccuracyQuery(Boolean(user)));
  const history = useQuery(myPickHistoryQuery(sport, Boolean(user)));
  const picks = useQuery(pickBoardQuery(sport, range, today));
  const mini = useQuery(miniGameBoardQuery(sport));

  const rows = board.data?.rows ?? [];
  const myRows = mine.data?.rows ?? [];
  const myScope = myRows.find((r) => r.scope === (sport ?? "overall"));
  const pickRows = picks.data?.rows ?? [];
  const miniRows = mini.data?.rows ?? [];
  const historyGames = (history.data?.games ?? []).filter(
    (game) => historyFilter === "all" || game.picks.some((pick) => pick.result === "correct"),
  );

  const tracks: Array<{ key: Track; label: string }> = [
    { key: "pick5", label: "Daily Five" },
    { key: "props", label: "Game picks" },
    { key: "mini", label: "Mini games" },
  ];

  return (
    <LiveShell title="Leaderboards" subtitle="Daily Five scores, game calls and mini games" back backSearch={{ sport: lastScoresSport() ?? "nfl" }}>
      <div className="mb-2 flex border-y border-border bg-surface-2/40 p-0.5">
        {tracks.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTrack(t.key)}
            className={`h-7 flex-1 rounded-md text-[10px] font-semibold uppercase ${
              track === t.key ? "bg-primary/15 text-primary" : "text-muted-foreground"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="mb-2 flex gap-1 overflow-x-auto pb-1">
        {[null, ...SPORT_KEYS].map((key) => {
          const active = sport === key;
          return (
            <button
              key={key ?? "all"}
              type="button"
              onClick={() => setSport(key)}
              className={`h-7 shrink-0 rounded-md border px-2.5 text-[10px] font-semibold uppercase ${
                active ? "border-primary/60 bg-primary/10 text-primary" : "border-border bg-surface-2 text-muted-foreground"
              }`}
            >
              {key ? sportConfig(key).label : "All"}
            </button>
          );
        })}
      </div>

      {track === "pick5" && (
        <>
          <div className="mb-2 flex border-y border-border bg-surface-2/40 p-0.5">
            {(["day", "week", "season"] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                className={`h-7 flex-1 rounded-lg text-[11px] font-semibold uppercase tracking-wide ${
                  range === r ? "bg-primary/15 text-primary" : "text-muted-foreground"
                }`}
              >
                {r === "day" ? "Today" : r === "week" ? "This week" : "Season"}
              </button>
            ))}
          </div>
          {pickRows.length === 0 ? (
            <p className="rounded-xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">
              No scored entries yet. Pick five players on a slate and their BB Scores add up here.
            </p>
          ) : (
            <ul className="overflow-hidden rounded-2xl border border-border">
              {pickRows.map((r, i) => (
                <li
                  key={r.userId}
                  className="flex items-center gap-2 border-b border-border bg-surface-2/50 px-2 py-2 last:border-0"
                >
                  <span className="w-5 shrink-0 text-center text-[12px] font-semibold tabular-nums text-muted-foreground">
                    {i + 1}
                  </span>
                  <Link to="/people/$userId" params={{userId:r.userId}} className="min-w-0 flex-1 truncate text-[14px] hover:text-primary">{r.name}</Link>
                  <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">
                    {r.days} {r.days === 1 ? "day" : "days"} · best {r.best}
                  </span>
                  <span className="w-14 shrink-0 text-right text-[14px] font-semibold tabular-nums">{r.total}</span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {track === "props" && (
        <>
          {user && (
            <>
              <section className="mb-2 border-y border-border bg-surface-2/40 px-2 py-2">
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Your accuracy</p>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-2xl font-semibold tabular-nums">{myScope?.pct ?? 0}%</span>
                  <span className="text-[12px] text-muted-foreground">
                    {myScope ? `${myScope.correct}-${myScope.incorrect}` : "no graded picks yet"}
                    {myScope?.pending ? ` · ${myScope.pending} pending` : ""}
                  </span>
                </div>
              </section>

              <section className="mb-3">
                <div className="mb-1.5 flex items-center justify-between gap-2 px-0.5">
                  <h2 className="text-[11px] font-semibold uppercase text-muted-foreground">Your pick history</h2>
                  <div className="flex rounded-md border border-border bg-surface-2 p-0.5">
                    {(["all", "correct"] as const).map((filter) => (
                      <button
                        key={filter}
                        type="button"
                        onClick={() => setHistoryFilter(filter)}
                        className={`h-6 rounded px-2 text-[9px] font-semibold uppercase ${
                          historyFilter === filter ? "bg-primary/15 text-primary" : "text-muted-foreground"
                        }`}
                      >
                        {filter === "all" ? "All" : "Correct"}
                      </button>
                    ))}
                  </div>
                </div>

                {history.isLoading ? (
                  <LoadingLine className="border-y border-border/60 py-3 text-[12px] text-muted-foreground">Loading your picks…</LoadingLine>
                ) : historyGames.length === 0 ? (
                  <p className="border-y border-border/60 py-3 text-[12px] text-muted-foreground">
                    {historyFilter === "correct" ? "No correct picks in this view yet." : "Your game picks will appear here."}
                  </p>
                ) : (
                  <div className="divide-y divide-border/60 border-y border-border/60">
                    {historyGames.map((game) => {
                      const key = `${game.sport}|${game.gameId}`;
                      const open = openGame === key;
                      const correct = game.picks.filter((pick) => pick.result === "correct").length;
                      const decided = game.picks.filter((pick) => pick.result === "correct" || pick.result === "incorrect").length;
                      const pending = game.picks.filter((pick) => pick.result === "pending").length;
                      const visiblePicks = historyFilter === "correct"
                        ? game.picks.filter((pick) => pick.result === "correct")
                        : game.picks;
                      return (
                        <div key={key} className="bg-surface-2/35">
                          <button
                            type="button"
                            onClick={() => setOpenGame(open ? null : key)}
                            aria-expanded={open}
                            className="flex w-full items-center gap-2 px-2 py-2 text-left"
                          >
                            <span className="w-10 shrink-0 text-[9px] font-semibold uppercase text-muted-foreground">
                              {game.sport}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="flex min-w-0 items-center gap-1.5 text-[12px] font-semibold">
                                <span className="truncate">{game.away.code}</span>
                                <span className="text-muted-foreground">@</span>
                                <span className="truncate">{game.home.code}</span>
                              </span>
                              <span className="mt-0.5 block text-[9px] text-muted-foreground">
                                {new Date(`${game.gameDate}T12:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                                {game.status === "post" ? ` · ${game.away.score}-${game.home.score}` : pending ? ` · ${pending} pending` : ""}
                              </span>
                            </span>
                            <span className="shrink-0 text-right">
                              <span className="block text-[12px] font-semibold tabular-nums text-primary">{correct}/{decided || game.picks.length}</span>
                              <span className="block text-[8px] uppercase text-muted-foreground">correct</span>
                            </span>
                            {open ? <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />}
                          </button>

                          {open ? (
                            <div className="border-t border-border/50 bg-background/35 px-2 pb-2">
                              <ul className="divide-y divide-border/40">
                                {visiblePicks.map((pick, index) => {
                                  const ResultIcon = pick.result === "correct" ? Check : pick.result === "incorrect" ? X : pick.result === "push" ? CircleMinus : Clock3;
                                  const tone = pick.result === "correct" ? "text-primary" : pick.result === "incorrect" ? "text-destructive" : "text-muted-foreground";
                                  return (
                                    <li key={`${pick.kind}-${pick.label}-${index}`} className="flex items-start gap-2 py-1.5">
                                      <ResultIcon className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${tone}`} />
                                      <span className="min-w-0 flex-1 text-[11px] leading-snug">{pick.label}</span>
                                      <span className={`shrink-0 text-[9px] font-semibold uppercase ${tone}`}>{pick.result}</span>
                                    </li>
                                  );
                                })}
                              </ul>
                              <Link
                                to="/live/$gameId"
                                params={{ gameId: game.gameId }}
                                search={{ sport: game.sport, date: game.gameDate }}
                                className="mt-1 inline-flex items-center gap-0.5 text-[10px] font-semibold text-primary"
                              >
                                View game <ChevronRight className="h-3 w-3" />
                              </Link>
                            </div>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </>
          )}
          {rows.length === 0 ? (
            <p className="rounded-xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">
              No graded picks yet. Make some calls on upcoming games and check back after they finish.
            </p>
          ) : (
            <ul className="overflow-hidden rounded-2xl border border-border">
              {rows.map((r, i) => (
                <li
                  key={r.userId}
                  className="flex items-center gap-2 border-b border-border bg-surface-2/50 px-2 py-2 last:border-0"
                >
                  <span className="w-5 shrink-0 text-center text-[12px] font-semibold tabular-nums text-muted-foreground">
                    {i + 1}
                  </span>
                  <Link to="/people/$userId" params={{userId:r.userId}} className="min-w-0 flex-1 truncate text-[14px] hover:text-primary">{r.name}</Link>
                  <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">
                    {r.correct}/{r.decided}
                  </span>
                  <span className="w-12 shrink-0 text-right text-[14px] font-semibold tabular-nums">{r.pct}%</span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {track === "mini" && (
        <>
          {miniRows.length === 0 ? (
            <p className="rounded-xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">
              No mini game results yet. Answer a daily question and results land here after games finish.
            </p>
          ) : (
            <ul className="overflow-hidden rounded-2xl border border-border">
              {miniRows.map((r, i) => (
                <li
                  key={r.userId}
                  className="flex items-center gap-2 border-b border-border bg-surface-2/50 px-2 py-2 last:border-0"
                >
                  <span className="w-5 shrink-0 text-center text-[12px] font-semibold tabular-nums text-muted-foreground">
                    {i + 1}
                  </span>
                  <Link to="/people/$userId" params={{userId:r.userId}} className="min-w-0 flex-1 truncate text-[14px] hover:text-primary">{r.name}</Link>
                  <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">
                    {r.streak > 0 ? `${r.streak} streak` : ""}
                  </span>
                  <span className="w-14 shrink-0 text-right text-[14px] font-semibold tabular-nums">
                    {r.wins}/{r.played}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </LiveShell>
  );
}
