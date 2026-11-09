import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";

import { useAuth } from "@/lib/auth";
import { adminEngagementQuery } from "@/lib/admin-insights.functions";
import { AdminShell, Bars } from "@/components/admin/admin-shell";
import { LoadingLine } from "@/components/loading";

export const Route = createFileRoute("/_league/admin_/engagement")({
  head: () => ({
    meta: [
      { title: "Engagement — BB Sports Admin" },
      { name: "description", content: "Which features people use and how often they come back." },
      { property: "og:title", content: "Engagement — BB Sports Admin" },
      { property: "og:description", content: "Which features people use and how often they come back." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: EngagementPage,
});

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function EngagementPage() {
  const { ready, isSiteAdmin } = useAuth();
  const { data, error, isLoading } = useQuery({ ...adminEngagementQuery, enabled: ready && isSiteAdmin });
  const maxViews = Math.max(1, ...(data?.features ?? []).map((f) => f.views));

  return (
    <AdminShell title="Engagement" description="Last 30 days. Totals only.">
      {error && <p className="text-sm text-destructive">{error.message}</p>}
      {isLoading && <LoadingLine className="text-sm text-muted-foreground">Loading…</LoadingLine>}
      {data && (
        <>
          <section className="panel p-4">
            <p className="text-sm font-bold">Do people come back?</p>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              {data.retention.map((r) => (
                <div key={r.days} className="rounded-lg bg-surface-2 px-2 py-2">
                  <p className="num text-lg font-extrabold">{r.pct}%</p>
                  <p className="text-[10px] uppercase tracking-wide text-muted-foreground">after {r.days === 1 ? "1 day" : `${r.days} days`}</p>
                  <p className="text-[10px] text-muted-foreground">of {r.eligible}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="panel p-4">
            <p className="text-sm font-bold">Daily active people</p>
            <p className="text-xs text-muted-foreground">{data.active.wau} this week · {data.active.mau} this month · stickiness {data.active.stickiness}% (average day ÷ month)</p>
            <div className="mt-3 flex h-20 items-end gap-[2px]">
              {data.active.days.map((d) => {
                const max = Math.max(1, ...data.active.days.map((x) => x.users));
                return <div key={d.day} title={`${d.day}: ${d.users}`} className="flex-1 rounded-t bg-primary/70" style={{ height: `${Math.max(3, (d.users / max) * 100)}%` }} />;
              })}
            </div>
          </section>

          <section className="panel p-4">
            <p className="text-sm font-bold">Sign-up weeks: who came back</p>
            <p className="text-xs text-muted-foreground">Share of each week's new people seen again after 1, 7 and 30 days.</p>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full text-xs">
                <thead><tr className="text-muted-foreground"><th className="py-1 text-left font-semibold">Week of</th><th className="text-right font-semibold">New</th><th className="text-right font-semibold">1 day</th><th className="text-right font-semibold">7 days</th><th className="text-right font-semibold">30 days</th></tr></thead>
                <tbody>
                  {data.cohorts.map((c) => (
                    <tr key={c.week} className="border-t border-border">
                      <td className="py-1.5">{c.week}</td>
                      <td className="num text-right">{c.signups}</td>
                      {[c.d1, c.d7, c.d30].map((v, i) => <td key={i} className={`num text-right ${v === null ? "text-muted-foreground" : v >= 40 ? "text-success" : v < 15 ? "text-destructive" : ""}`}>{v === null ? "—" : `${v}%`}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {data.firstDays.cohort > 0 && (
            <section className="panel p-4">
              <p className="text-sm font-bold">What people who stayed did first</p>
              <p className="text-xs text-muted-foreground">People who joined 8–30 days ago ({data.firstDays.stayed} stayed, {data.firstDays.left} didn't): share who used each feature in their first 3 days.</p>
              <div className="mt-2 space-y-1.5">
                {data.firstDays.features.map((f) => (
                  <div key={f.feature} className="flex items-center gap-2 text-xs">
                    <span className="min-w-0 flex-1 truncate font-semibold">{f.feature}</span>
                    <span className="num w-20 text-right text-success">stayed {f.stayedPct}%</span>
                    <span className="num w-20 text-right text-muted-foreground">left {f.leftPct}%</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="panel p-4">
            <p className="text-sm font-bold">Features people use</p>
            <p className="text-xs text-muted-foreground">Bar = screen views. % = share of the {data.activeUsers} active people who opened it.</p>
            <div className="mt-3 space-y-2">
              {data.features.map((f) => (
                <div key={f.name}>
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold">{f.name}</span>
                    <span className="num text-muted-foreground">{f.views} views · {f.reach}%</span>
                  </div>
                  <div className="mt-1 h-1.5 rounded-full bg-surface-2">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${(f.views / maxViews) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
            {data.rarelyUsed.length > 0 && (
              <p className="mt-3 rounded-lg bg-surface-2 p-2 text-xs text-muted-foreground">
                Barely opened: <span className="font-semibold text-foreground">{data.rarelyUsed.join(", ")}</span>. Worth improving or moving somewhere easier to find.
              </p>
            )}
          </section>

          {data.sports.length > 0 && (
            <section className="panel p-4">
              <p className="text-sm font-bold">League screens by sport</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {data.sports.map((s) => (
                  <span key={s.sport} className="rounded-full bg-surface-2 px-2 py-1 text-[11px] text-muted-foreground">
                    {s.sport} <span className="num font-semibold text-foreground">{s.views}</span>
                  </span>
                ))}
              </div>
            </section>
          )}

          <section className="panel space-y-3 p-4">
            <div>
              <p className="text-sm font-bold">Busiest hours (New York time)</p>
              <Bars values={data.hours} labels={data.hours.map((_, h) => `${h}:00`)} />
              <div className="flex justify-between text-[10px] text-muted-foreground"><span>12a</span><span>6a</span><span>12p</span><span>6p</span><span>11p</span></div>
            </div>
            <div>
              <p className="text-sm font-bold">Busiest days</p>
              <Bars values={data.weekdays} labels={DAYS} />
              <div className="flex justify-between text-[10px] text-muted-foreground">{DAYS.map((d) => <span key={d}>{d}</span>)}</div>
            </div>
          </section>
        </>
      )}
    </AdminShell>
  );
}
