import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { APP_NAME } from "@/lib/app-config";
import { LiveShell } from "@/components/live/live-shell";
import { useAuth } from "@/lib/auth";
import { myAccuracyQuery, predictionLeaderboardQuery } from "@/lib/predictions-queries";
import { pickBoardQuery } from "@/lib/daily-picks-queries";
import { miniGameBoardQuery } from "@/lib/mini-games-queries";
import { easternDayKey, SPORT_KEYS, sportConfig, type SportKey } from "@/lib/sports-config";

type Track = "pick5" | "props" | "mini";
type Range = "day" | "week" | "season";

export const Route = createFileRoute("/live/leaderboard")({
  head: () => ({
    meta: [
      { title: `Leaderboards | ${APP_NAME}` },
      {
        name: "description",
        content: "Who calls games best: pick accuracy across football, basketball, baseball and hockey.",
      },
      { property: "og:title", content: `Prediction Leaderboard | ${APP_NAME}` },
      { property: "og:description", content: "Pick accuracy across every league we track." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LeaderboardPage,
});

function LeaderboardPage() {
  const [sport, setSport] = useState<SportKey | null>(null);
  const [track, setTrack] = useState<Track>("pick5");
  const [range, setRange] = useState<Range>("day");
  const { user } = useAuth();
  const today = easternDayKey();
  const board = useQuery(predictionLeaderboardQuery(sport));
  const mine = useQuery(myAccuracyQuery(Boolean(user)));
  const picks = useQuery(pickBoardQuery(sport, range, today));
  const mini = useQuery(miniGameBoardQuery(sport));

  const rows = board.data?.rows ?? [];
  const myRows = mine.data?.rows ?? [];
  const myScope = myRows.find((r) => r.scope === (sport ?? "overall"));
  const pickRows = picks.data?.rows ?? [];
  const miniRows = mini.data?.rows ?? [];

  const tracks: Array<{ key: Track; label: string }> = [
    { key: "pick5", label: "Daily Five" },
    { key: "props", label: "Game picks" },
    { key: "mini", label: "Mini games" },
  ];

  return (
    <LiveShell title="Leaderboards" subtitle="Daily Five scores, game calls and mini games">
      <div className="mb-3 flex rounded-xl border border-border bg-surface-2 p-0.5">
        {tracks.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTrack(t.key)}
            className={`h-8 flex-1 rounded-lg text-[11px] font-semibold uppercase tracking-wide ${
              track === t.key ? "bg-primary/15 text-primary" : "text-muted-foreground"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1">
        {[null, ...SPORT_KEYS].map((key) => {
          const active = sport === key;
          return (
            <button
              key={key ?? "all"}
              type="button"
              onClick={() => setSport(key)}
              className={`h-8 shrink-0 rounded-full border px-3 text-[12px] font-semibold uppercase tracking-wide ${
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
          <div className="mb-3 flex rounded-xl border border-border bg-surface-2 p-0.5">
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
                  className="flex items-center gap-3 border-b border-border bg-surface-2 px-3 py-2.5 last:border-0"
                >
                  <span className="w-5 shrink-0 text-center text-[12px] font-semibold tabular-nums text-muted-foreground">
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[14px]">{r.name}</span>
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
            <section className="mb-3 rounded-2xl border border-border bg-surface-2 p-3">
              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Your accuracy</p>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl font-semibold tabular-nums">{myScope?.pct ?? 0}%</span>
                <span className="text-[12px] text-muted-foreground">
                  {myScope ? `${myScope.correct}-${myScope.incorrect}` : "no graded picks yet"}
                  {myScope?.pending ? ` · ${myScope.pending} pending` : ""}
                </span>
              </div>
            </section>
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
                  className="flex items-center gap-3 border-b border-border bg-surface-2 px-3 py-2.5 last:border-0"
                >
                  <span className="w-5 shrink-0 text-center text-[12px] font-semibold tabular-nums text-muted-foreground">
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[14px]">{r.name}</span>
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
                  className="flex items-center gap-3 border-b border-border bg-surface-2 px-3 py-2.5 last:border-0"
                >
                  <span className="w-5 shrink-0 text-center text-[12px] font-semibold tabular-nums text-muted-foreground">
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[14px]">{r.name}</span>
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
