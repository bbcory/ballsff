import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";

import { APP_NAME } from "@/lib/app-config";
import { LiveShell } from "@/components/live/live-shell";
import { BBScoreInfo } from "@/components/live/bb-score-info";
import { bbLeadersQuery } from "@/lib/bb-leaders-queries";
import { LEADER_RANGES, RANGE_LABELS, isLeaderRange, type LeaderMode, type LeaderRange } from "@/lib/bb-leaders";
import { BB_SPORTS, bbTier, bbTone, hasBBScore } from "@/lib/bb-score";
import { dayLabel, SPORTS, type SportKey } from "@/lib/sports-config";
import { LoadingLine } from "@/components/loading";

const PAGE = 50;

export const Route = createFileRoute("/live/bb-leaders")({
  validateSearch: (search: { sport?: string; range?: string; mode?: string }) => ({
    sport: hasBBScore(String(search["sport"])) ? (search["sport"] as SportKey) : ("nfl" as SportKey),
    range: (isLeaderRange(search["range"]) ? search["range"] : "season") as LeaderRange,
    mode: (search["mode"] === "average" ? "average" : "game") as LeaderMode,
  }),
  head: () => ({
    meta: [
      { title: `BB Score Leaders | ${APP_NAME}` },
      {
        name: "description",
        content:
          "The highest BB Scores on record — single-game explosions and best season averages across NFL, college football, NBA, college basketball, MLB and NHL.",
      },
      { property: "og:title", content: `BB Score Leaders | ${APP_NAME}` },
      { property: "og:description", content: "Top BB Scores by season, hot streaks and all time." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LeadersPage,
});

function LeadersPage() {
  const { sport, range, mode } = Route.useSearch();
  const navigate = useNavigate({ from: "/live/bb-leaders" });
  const [position, setPosition] = useState("ALL");
  const [term, setTerm] = useState("");
  const [page, setPage] = useState(0);

  const leaders = useQuery(bbLeadersQuery(sport, range, mode, position, term, page * PAGE));
  const rows = leaders.data?.rows ?? [];
  const positions = leaders.data?.positions ?? [];
  const minGames = leaders.data?.minGames ?? 0;

  const go = (next: { sport?: SportKey; range?: LeaderRange; mode?: LeaderMode }) => {
    setPage(0);
    void navigate({
      search: { sport: next.sport ?? sport, range: next.range ?? range, mode: next.mode ?? mode },
      replace: true,
    });
  };

  const leagues = SPORTS.filter((s) => (BB_SPORTS as readonly string[]).includes(s.key));

  return (
    <LiveShell
      title="BB Score leaders"
      subtitle={
        mode === "average"
          ? `${RANGE_LABELS[range]} · best averages${minGames ? ` · ${minGames}+ games` : ""}`
          : `${RANGE_LABELS[range]} · best single games`
      }
      back
      backSearch={{ sport }}
    >
      <div className="mx-auto w-full max-w-3xl px-3 pb-6">
        {/* League row */}
        <div className="-mx-3 flex gap-1.5 overflow-x-auto px-3 py-2">
          {leagues.map((s) => (
            <button
              key={s.key}
              type="button"
              onClick={() => go({ sport: s.key })}
              className={`shrink-0 rounded-full border px-3 py-1 text-[12px] font-semibold ${
                s.key === sport
                  ? "border-primary/60 bg-primary/15 text-primary"
                  : "border-border bg-surface-2 text-muted-foreground"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        {/* Span + board type */}
        <div className="flex items-center justify-between gap-2 border-y border-border/60 py-1.5">
          <div className="-mx-1 flex flex-1 gap-1.5 overflow-x-auto px-1">
            {LEADER_RANGES.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => go({ range: r })}
                className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                  r === range
                    ? "border-primary/60 bg-primary/15 text-primary"
                    : "border-border bg-surface-2 text-muted-foreground"
                }`}
              >
                {RANGE_LABELS[r]}
              </button>
            ))}
          </div>
          <BBScoreInfo />
        </div>

        <div className="mt-2 grid grid-cols-2 gap-1.5">
          {(["game", "average"] as LeaderMode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => go({ mode: m })}
              className={`rounded-md border px-2 py-1 text-[12px] font-semibold ${
                m === mode
                  ? "border-border bg-foreground/10 text-foreground"
                  : "border-border bg-surface-2 text-muted-foreground"
              }`}
            >
              {m === "game" ? "Single game" : "Player average"}
            </button>
          ))}
        </div>

        {/* Search */}
        <label className="mt-2 flex items-center gap-2 rounded-md border border-border bg-surface-2 px-2 py-1.5">
          <Search className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          <input
            value={term}
            onChange={(e) => {
              setTerm(e.target.value);
              setPage(0);
            }}
            placeholder="Search player or team"
            className="w-full bg-transparent text-[13px] outline-none placeholder:text-muted-foreground"
          />
        </label>

        {/* Position filter */}
        {positions.length > 1 && (
          <div className="-mx-3 mt-2 flex gap-1.5 overflow-x-auto px-3">
            {["ALL", ...positions].map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => {
                  setPosition(p);
                  setPage(0);
                }}
                className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase ${
                  p === position
                    ? "border-primary/60 bg-primary/15 text-primary"
                    : "border-border bg-surface-2 text-muted-foreground"
                }`}
              >
                {p === "ALL" ? "All positions" : p}
              </button>
            ))}
          </div>
        )}

        {/* Rows */}
        <div className="mt-2 border-t border-border/60">
          {leaders.isLoading ? (
            <LoadingLine className="py-4 text-[12px] text-muted-foreground">Loading leaders…</LoadingLine>
          ) : rows.length === 0 ? (
            <p className="py-4 text-[12px] text-muted-foreground">
              Nothing graded in this span yet.
            </p>
          ) : (
            rows.map((row, index) => (
              <Link
                key={`${row.athleteId}-${row.gameId}-${index}`}
                to="/live/player/$sport/$playerId"
                params={{ sport, playerId: row.athleteId }}
                search={{} as never}
                className="flex w-full items-center gap-2 border-b border-border/50 py-1.5 text-left"
              >
                <span className="w-6 shrink-0 text-[11px] tabular-nums text-muted-foreground">
                  {page * PAGE + index + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-semibold">{row.name}</span>
                  <span className="block truncate text-[10px] uppercase tracking-wide text-muted-foreground">
                    {row.team}
                    {row.position ? ` · ${row.position}` : ""}
                    {mode === "average"
                      ? ` · ${row.games} games · best ${row.best}`
                      : row.date
                        ? ` · ${dayLabel(row.date)}${row.headline ? ` · ${row.headline}` : ""}`
                        : ""}
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <span
                    className={`inline-block rounded border px-1.5 py-0.5 text-[12px] font-bold tabular-nums ${bbTone(row.score)}`}
                  >
                    {row.score}
                  </span>
                  <span className="mt-0.5 block text-[10px] text-muted-foreground">
                    {mode === "average" ? "average" : bbTier(row.score)}
                  </span>
                </span>
              </Link>
            ))
          )}
        </div>

        {/* Paging */}
        {(page > 0 || rows.length === PAGE) && (
          <div className="mt-3 flex items-center justify-between">
            <button
              type="button"
              disabled={page === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="flex items-center gap-1 rounded-md border border-border bg-surface-2 px-2.5 py-1 text-[12px] font-semibold disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" /> Back
            </button>
            <span className="text-[11px] text-muted-foreground">Page {page + 1}</span>
            <button
              type="button"
              disabled={rows.length < PAGE}
              onClick={() => setPage((p) => p + 1)}
              className="flex items-center gap-1 rounded-md border border-border bg-surface-2 px-2.5 py-1 text-[12px] font-semibold disabled:opacity-40"
            >
              More <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    </LiveShell>
  );
}
