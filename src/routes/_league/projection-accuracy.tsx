import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { useAuth } from "@/lib/auth";
import { accuracyPublishedQuery, dailyAccuracyQuery, projectionAccuracyQuery, SOURCE_LABELS } from "@/lib/projection-accuracy-queries";
import { CLOSE_PTS } from "@/lib/daily-accuracy";
import { PageHeader } from "@/components/league/page-header";

export const Route = createFileRoute("/_league/projection-accuracy")({
  head: () => ({
    meta: [
      { title: "Projection Accuracy — BB Sports" },
      {
        name: "description",
        content: "Week by week, how close BB Sports projections land compared with Sleeper and ESPN.",
      },
      { property: "og:title", content: "Projection Accuracy — BB Sports" },
      {
        property: "og:description",
        content: "Our weekly projections scored against the big sites on the same players.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AccuracyPage,
});

function AccuracyPage() {
  const { ready, isSiteAdmin } = useAuth();
  const { data: published = false } = useQuery(accuracyPublishedQuery);
  const { data } = useQuery({ ...projectionAccuracyQuery, enabled: ready && (published || isSiteAdmin) });

  if (!ready) return null;

  if (!published && !isSiteAdmin) {
    return (
      <div className="mx-auto max-w-sm pt-10">
        <div className="panel p-6">
          <h1 className="text-xl font-extrabold">Not published yet</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            The projection comparison isn't open to the league right now.
          </p>
        </div>
      </div>
    );
  }

  const summary = data?.summary ?? null;
  const totals = summary?.season_totals ?? [];
  const sources = totals.map((t) => t.source);

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <PageHeader
        eyebrow="Transparency"
        title="Projection accuracy"
        description="Every finished week, our projections scored against the big sites on the same players."
      />

      {totals.length === 0 ? (
        <div className="panel p-6">
          <p className="text-sm text-muted-foreground">Nothing scored yet. Check back after a week finishes.</p>
        </div>
      ) : (
        <>
          <div className="panel space-y-2 p-4">
            <p className="text-sm font-bold">Season so far</p>
            {totals.map((t, i) => (
              <div
                key={t.source}
                className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2 ${
                  i === 0 ? "border-primary/50 bg-primary/5" : "border-border bg-surface-2"
                }`}
              >
                <span className="text-sm font-semibold">
                  {SOURCE_LABELS[t.source] ?? t.source}
                  {i === 0 && <span className="ml-2 text-[10px] uppercase text-primary">closest</span>}
                </span>
                <span className="num text-right text-xs text-muted-foreground">
                  miss {t.mae} pts · within 3 {t.hitRate3}% · best in {t.weeksWon}/{t.weeksScored} wk
                </span>
              </div>
            ))}
          </div>

          <div className="panel overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-2 text-[11px] uppercase tracking-wide text-muted-foreground">
              <span>Week</span>
              <span>{sources.map((s) => SOURCE_LABELS[s] ?? s).join(" · ")}</span>
            </div>
            {(summary?.weeks ?? []).map((w) => {
              const best = w.rows.reduce((a, b) => (b.mae < a.mae ? b : a), w.rows[0]!);
              return (
                <div key={w.week} className="flex items-center justify-between gap-3 border-b border-border px-4 py-2 last:border-0">
                  <span className="text-sm font-semibold">Week {w.week}</span>
                  <span className="num flex flex-wrap justify-end gap-2 text-xs">
                    {w.rows.map((r) => (
                      <span
                        key={r.source}
                        className={r.source === best.source ? "font-bold text-primary" : "text-muted-foreground"}
                      >
                        {SOURCE_LABELS[r.source] ?? r.source} {r.mae}
                      </span>
                    ))}
                  </span>
                </div>
              );
            })}
          </div>

          <p className="text-xs text-muted-foreground">
            Numbers are the average miss per player, in PPR points — lower is better. Only startable players that
            every source projected, and who actually played, are counted, so nobody gets credit for the players the
            others skipped.
          </p>
        </>
      )}
      <DailyAccuracy />
    </div>
  );
}

const DAILY: { key: "nba" | "nhl" | "mlb" | "ncaaf"; label: string }[] = [
  { key: "nba", label: "Basketball" },
  { key: "nhl", label: "Hockey" },
  { key: "mlb", label: "Baseball" },
  { key: "ncaaf", label: "College" },
];

/** Basketball, hockey, baseball and college: our daily projections vs what happened, and vs a plain season average. */
function DailyAccuracy() {
  const [sport, setSport] = useState<(typeof DAILY)[number]["key"]>("nba");
  const { data, isLoading } = useQuery(dailyAccuracyQuery(sport));
  const s = data?.summary ?? null;
  const better = s?.mae != null && s.baseMae != null ? Math.round((1 - s.mae / s.baseMae) * 100) : null;
  return (
    <section className="panel space-y-3 p-4">
      <div>
        <p className="text-sm font-bold">Other sports · last 30 days</p>
        <p className="text-xs text-muted-foreground">Each day's projection is saved before the game starts, then graded against the box score (default scoring). The baseline is the player's plain season average.</p>
      </div>
      <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1">
        {DAILY.map((d) => (
          <button key={d.key} type="button" onClick={() => setSport(d.key)} className={`h-8 shrink-0 rounded-full border px-3 text-[11px] font-semibold ${sport === d.key ? "border-primary bg-primary/15 text-primary" : "border-border bg-surface-2 text-muted-foreground"}`}>{d.label}</button>
        ))}
      </div>
      {isLoading ? <p className="text-sm text-muted-foreground">Loading…</p> : !s || !s.n ? (
        <p className="text-sm text-muted-foreground">Nothing graded yet. Projections are saved before each day's games and graded once they're final.</p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
            <Stat label="Avg miss" value={`${s.mae} pts`} sub={s.baseMae != null ? `baseline ${s.baseMae}` : undefined} />
            <Stat label="vs baseline" value={better == null ? "—" : better === 0 ? "Even" : `${Math.abs(better)}% ${better > 0 ? "closer" : "worse"}`} sub={s.beatBase != null ? `closer on ${s.beatBase}% of games` : undefined} />
            <Stat label={`Within ${CLOSE_PTS[sport]} pts`} value={`${s.closeRate}%`} />
            <Stat label="Lean" value={s.bias == null ? "—" : `${s.bias > 0 ? "+" : ""}${s.bias}`} sub={s.bias == null ? undefined : s.bias > 0 ? "projects high" : s.bias < 0 ? "projects low" : "even"} />
          </div>
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase text-muted-foreground">By position · {s.n} player-games</p>
            {s.byGroup.map((g) => (
              <div key={g.group} className="flex items-center justify-between rounded-lg bg-surface-2 px-3 py-1.5 text-xs">
                <span className="font-semibold">{g.group}</span>
                <span className="num text-muted-foreground">miss {g.mae}{g.baseMae != null ? ` · baseline ${g.baseMae}` : ""} · {g.n}</span>
              </div>
            ))}
          </div>
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase text-muted-foreground">By day</p>
            {s.byDay.slice(0, 14).map((d) => (
              <div key={d.day} className="flex items-center justify-between border-b border-border/50 py-1 text-xs last:border-0">
                <span>{new Date(`${d.day}T12:00:00Z`).toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" })}</span>
                <span className={`num ${d.baseMae != null && d.mae < d.baseMae ? "font-semibold text-primary" : "text-muted-foreground"}`}>miss {d.mae}{d.baseMae != null ? ` · baseline ${d.baseMae}` : ""} · {d.n}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string | undefined }) {
  return (
    <div className="rounded-lg bg-surface-2 px-2 py-2">
      <p className="text-[10px] font-semibold uppercase text-muted-foreground">{label}</p>
      <p className="num text-base font-bold">{value}</p>
      {sub ? <p className="text-[10px] text-muted-foreground">{sub}</p> : null}
    </div>
  );
}
