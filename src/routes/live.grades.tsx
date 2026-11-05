import { useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";

import { APP_NAME } from "@/lib/app-config";
import { LiveShell } from "@/components/live/live-shell";
import { BBScoreInfo } from "@/components/live/bb-score-info";
import { dailyGradesQuery } from "@/lib/bb-score-queries";
import { BB_SPORTS, bbTier, bbTone, hasBBScore } from "@/lib/bb-score";
import { dayLabel, easternDayKey, SPORTS, type SportKey } from "@/lib/sports-config";
import { LoadingLine } from "@/components/loading";

type SortKey = "score" | "worst" | "name" | "team";

const SORTS: { key: SortKey; label: string }[] = [
  { key: "score", label: "Top score" },
  { key: "worst", label: "Lowest" },
  { key: "name", label: "Name" },
  { key: "team", label: "Team" },
];

function shiftDay(day: string, delta: number) {
  const [y, m, d] = day.split("-").map(Number);
  const dt = new Date(Date.UTC(y ?? 2026, (m ?? 1) - 1, d ?? 1));
  dt.setUTCDate(dt.getUTCDate() + delta);
  return dt.toISOString().slice(0, 10);
}

export const Route = createFileRoute("/live/grades")({
  validateSearch: (search: { sport?: string; date?: string }) => ({
    sport: hasBBScore(String(search["sport"])) ? (search["sport"] as SportKey) : ("nfl" as SportKey),
    date:
      typeof search["date"] === "string" && /^\d{4}-\d{2}-\d{2}$/.test(search["date"])
        ? (search["date"] as string)
        : undefined,
  }),
  head: () => ({
    meta: [
      { title: `Daily BB Score Rankings | ${APP_NAME}` },
      {
        name: "description",
        content:
          "Every graded performance of the day ranked by BB Score, filterable by position and sortable across NFL, CFB, NBA, MLB and NHL.",
      },
      { property: "og:title", content: `Daily BB Score Rankings | ${APP_NAME}` },
      { property: "og:description", content: "Every player, every game, graded 0-100." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: GradesPage,
});

function GradesPage() {
  const { sport, date } = Route.useSearch();
  const navigate = useNavigate({ from: "/live/grades" });
  const day = date ?? easternDayKey();
  const [position, setPosition] = useState<string>("ALL");
  const [sort, setSort] = useState<SortKey>("score");
  const [term, setTerm] = useState("");

  const grades = useQuery(dailyGradesQuery(sport, day));
  const rows = useMemo(() => grades.data?.rows ?? [], [grades.data]);
  const positions = grades.data?.positions ?? [];

  const filtered = useMemo(() => {
    const q = term.trim().toLowerCase();
    let list = rows.filter((r) => (position === "ALL" ? true : r.position === position));
    if (q) list = list.filter((r) => `${r.name} ${r.team}`.toLowerCase().includes(q));
    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sort === "score") return b.score - a.score;
      if (sort === "worst") return a.score - b.score;
      if (sort === "name") return a.name.localeCompare(b.name);
      return a.team.localeCompare(b.team) || b.score - a.score;
    });
    return sorted;
  }, [rows, position, sort, term]);

  const go = (next: { sport?: SportKey; date?: string }) =>
    void navigate({
      search: { sport: next.sport ?? sport, date: next.date ?? day },
      replace: true,
    });

  const leagues = SPORTS.filter((s) => (BB_SPORTS as readonly string[]).includes(s.key));
  const average =
    filtered.length > 0
      ? Math.round((filtered.reduce((a, r) => a + r.score, 0) / filtered.length) * 10) / 10
      : 0;

  return (
    <LiveShell
      title="BB Score board"
      subtitle={`${dayLabel(day)} · ${filtered.length} graded${filtered.length ? ` · avg ${average}` : ""}`}
      back
      backSearch={{ sport, date: day }}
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

        {/* Day nav */}
        <div className="flex items-center justify-between gap-2 border-y border-border/60 py-1.5">
          <button
            type="button"
            aria-label="Previous day"
            onClick={() => go({ date: shiftDay(day, -1) })}
            className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground active:bg-surface-2"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="flex items-center gap-1 text-[12px] font-semibold uppercase">
            {dayLabel(day)} <BBScoreInfo />
          </span>
          <button
            type="button"
            aria-label="Next day"
            onClick={() => go({ date: shiftDay(day, 1) })}
            className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground active:bg-surface-2"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {/* Search */}
        <label className="mt-2 flex items-center gap-2 rounded-md border border-border bg-surface-2 px-2 py-1.5">
          <Search className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          <input
            value={term}
            onChange={(e) => setTerm(e.target.value)}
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
                onClick={() => setPosition(p)}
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

        {/* Sort */}
        <div className="-mx-3 mt-1.5 flex gap-1.5 overflow-x-auto px-3">
          {SORTS.map((s) => (
            <button
              key={s.key}
              type="button"
              onClick={() => setSort(s.key)}
              className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                s.key === sort
                  ? "border-border bg-foreground/10 text-foreground"
                  : "border-border bg-surface-2 text-muted-foreground"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        {/* Rows */}
        <div className="mt-2 border-t border-border/60">
          {grades.isLoading ? (
            <LoadingLine className="py-4 text-[12px] text-muted-foreground">Loading today&apos;s grades…</LoadingLine>
          ) : filtered.length === 0 ? (
            <p className="py-4 text-[12px] text-muted-foreground">
              No graded performances here yet. Scores appear once games get underway.
            </p>
          ) : (
            filtered.map((row, index) => {
              const body = (
                <>
                  <span className="w-5 shrink-0 text-[11px] tabular-nums text-muted-foreground">
                    {index + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold">{row.name}</span>
                    <span className="block truncate text-[10px] uppercase tracking-wide text-muted-foreground">
                      {row.team}
                      {row.position ? ` · ${row.position}` : ""}
                      {row.isFinal ? "" : " · live"}
                      {row.headline ? ` · ${row.headline}` : ""}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span
                      className={`inline-block rounded border px-1.5 py-0.5 text-[12px] font-bold tabular-nums ${bbTone(row.score)}`}
                    >
                      {row.score}
                    </span>
                    <span className="mt-0.5 block text-[10px] text-muted-foreground">
                      {bbTier(row.score)}
                    </span>
                  </span>
                </>
              );
              const className =
                "flex w-full items-center gap-2 border-b border-border/50 py-1.5 text-left";
              return row.gameId ? (
                <Link
                  key={`${row.athleteId}-${row.gameId}`}
                  to="/live/$gameId"
                  params={{ gameId: row.gameId }}
                  search={{ sport, date: day } as never}
                  className={className}
                >
                  {body}
                </Link>
              ) : (
                <div key={row.athleteId} className={className}>
                  {body}
                </div>
              );
            })
          )}
        </div>
      </div>
    </LiveShell>
  );
}
