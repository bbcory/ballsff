import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { APP_NAME } from "@/lib/app-config";
import { LiveShell } from "@/components/live/live-shell";
import { useAuth } from "@/lib/auth";
import { myAccuracyQuery, predictionLeaderboardQuery } from "@/lib/predictions-queries";
import { SPORT_KEYS, sportConfig, type SportKey } from "@/lib/sports-config";

export const Route = createFileRoute("/live/leaderboard")({
  head: () => ({
    meta: [
      { title: `Prediction Leaderboard | ${APP_NAME}` },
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
  const { user } = useAuth();
  const board = useQuery(predictionLeaderboardQuery(sport));
  const mine = useQuery(myAccuracyQuery(Boolean(user)));

  const rows = board.data?.rows ?? [];
  const myRows = mine.data?.rows ?? [];
  const myScope = myRows.find((r) => r.scope === (sport ?? "overall"));

  return (
    <LiveShell title="Picks" subtitle="Prediction accuracy across every league">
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
              <span className="w-5 shrink-0 text-center text-[12px] font-semibold text-muted-foreground tabular-nums">
                {i + 1}
              </span>
              <span className="min-w-0 flex-1 truncate text-[14px]">{r.name}</span>
              <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">
                {r.correct}/{r.decided}
              </span>
              <span className="w-12 shrink-0 text-right text-[14px] font-semibold tabular-nums">{r.pct}%</span>
            </li>
          ))}
        </ul>
      )}
    </LiveShell>
  );
}
