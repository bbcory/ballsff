import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";

import { useAuth } from "@/lib/auth";
import { accuracyPublishedQuery, projectionAccuracyQuery, SOURCE_LABELS } from "@/lib/projection-accuracy-queries";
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
    </div>
  );
}
