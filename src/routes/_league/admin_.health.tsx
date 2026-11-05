import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";

import { useAuth } from "@/lib/auth";
import { adminDataHealthQuery, adminHealthQuery, nflRolloverQuery } from "@/lib/admin-insights.functions";
import { AdminShell, timeAgo } from "@/components/admin/admin-shell";
import { LoadingLine } from "@/components/loading";

export const Route = createFileRoute("/_league/admin_/health")({
  head: () => ({
    meta: [
      { title: "System health — BB Sports Admin" },
      { name: "description", content: "Background jobs, data freshness and recent errors." },
      { property: "og:title", content: "System health — BB Sports Admin" },
      { property: "og:description", content: "Background jobs, data freshness and recent errors." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: HealthPage,
});

function HealthPage() {
  const { ready, isSiteAdmin } = useAuth();
  const { data, error, isLoading } = useQuery({ ...adminHealthQuery, enabled: ready && isSiteAdmin, refetchInterval: 30_000 });
  const dh = useQuery({ ...adminDataHealthQuery, enabled: ready && isSiteAdmin });
  const ro = useQuery({ ...nflRolloverQuery, enabled: ready && isSiteAdmin });

  return (
    <AdminShell title="Health" description="Is everything updating like it should?">
      {error && <p className="text-sm text-destructive">{error.message}</p>}
      {isLoading && <LoadingLine className="text-sm text-muted-foreground">Loading…</LoadingLine>}
      {data && (
        <>
          <section className="panel divide-y divide-border">
            <p className="px-3 py-2 text-sm font-bold">Data last updated</p>
            {data.freshness.map((f) => (
              <div key={f.label} className="flex justify-between px-3 py-2 text-xs">
                <span>{f.label}</span>
                <span className="text-muted-foreground">{timeAgo(f.at)}</span>
              </div>
            ))}
          </section>

          <section className="panel divide-y divide-border">
            <p className="px-3 py-2 text-sm font-bold">Football week switchover <span className="font-normal text-muted-foreground">· Tuesday 12 AM ET</span></p>
            {!ro.data && <p className="px-3 py-2 text-xs text-muted-foreground">{ro.isLoading ? "Checking…" : "Hasn't run yet — first switchover is next Tuesday."}</p>}
            {ro.data && (
              <>
                <div className="flex justify-between px-3 py-2 text-xs"><span>Switched to Week {ro.data.week}</span><span className="text-muted-foreground">{timeAgo(ro.data.rolledAt)}</span></div>
                <div className="flex justify-between px-3 py-2 text-xs"><span>6 AM touch-up</span><span className="text-muted-foreground">{ro.data.touchupWeek === ro.data.week ? timeAgo(ro.data.touchupAt) : "pending"}</span></div>
                {ro.data.errors.map((e: string) => <p key={e} className="px-3 py-2 text-xs text-destructive">{e}</p>)}
              </>
            )}
          </section>

          <section className="panel divide-y divide-border">
            <p className="px-3 py-2 text-sm font-bold">Data sources</p>
            {dh.isLoading && <LoadingLine className="px-3 py-2 text-xs text-muted-foreground">Checking sources…</LoadingLine>}
            {dh.data?.sources.map((s) => (
              <div key={s.label} className="flex items-start gap-2 px-3 py-2 text-xs">
                <span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${s.stale ? "bg-destructive" : s.fallback ? "bg-warning" : "bg-success"}`} />
                <span className="min-w-0 flex-1"><span className="block">{s.label}</span><span className="block text-muted-foreground">{s.fallback ? "Backup used" : "Main source"}{s.note ? ` · ${s.note}` : ""}{s.rows !== null ? ` · ${s.rows} rows` : ""}</span></span>
                <span className={`shrink-0 ${s.stale ? "text-destructive" : "text-muted-foreground"}`}>{s.stale ? "stale · " : ""}{timeAgo(s.at)}</span>
              </div>
            ))}
          </section>

          {dh.data && (
            <section className="panel divide-y divide-border">
              <p className="px-3 py-2 text-sm font-bold">Missing player values <span className="font-normal text-muted-foreground">· {dh.data.missing.length} of top {dh.data.checked}</span></p>
              {dh.data.missing.length === 0 && <p className="px-3 py-2 text-xs text-muted-foreground">Every top player has a projection, usage and ESPN link.</p>}
              {["QB", "RB", "WR", "TE"].map((pos) => {
                const rows = dh.data!.missing.filter((m) => m.pos === pos);
                if (!rows.length) return null;
                return (
                  <div key={pos} className="px-3 py-2 text-xs">
                    <p className="mb-1 font-semibold">{pos} · {rows.length}</p>
                    {rows.map((m) => <p key={m.id} className="text-muted-foreground"><span className="text-foreground">{m.name}</span> ({m.team || "FA"}) — {m.why.join(", ")}</p>)}
                  </div>
                );
              })}
            </section>
          )}

          <section className="panel divide-y divide-border">
            <p className="px-3 py-2 text-sm font-bold">Background jobs</p>
            {data.jobs.map((j) => (
              <div key={j.job} className="flex items-center gap-2 px-3 py-2 text-xs">
                <span className={`h-2 w-2 shrink-0 rounded-full ${j.running ? "bg-primary" : j.ok ? "bg-success" : "bg-destructive"}`} />
                <span className="min-w-0 flex-1 truncate">{j.job}</span>
                <span className="shrink-0 text-muted-foreground">
                  {j.running ? "running" : timeAgo(j.lastRun)}
                  {j.ms ? ` · ${(j.ms / 1000).toFixed(1)}s` : ""}
                </span>
              </div>
            ))}
          </section>

          <section className="panel p-4">
            <p className="text-sm font-bold">Recent failed alerts</p>
            {data.recentErrors.length === 0 ? (
              <p className="mt-1 text-xs text-muted-foreground">None.</p>
            ) : (
              <div className="mt-2 space-y-2">
                {data.recentErrors.map((e, i) => (
                  <div key={i} className="text-xs">
                    <p className="font-semibold capitalize">{e.what.replace(/_/g, " ")} <span className="font-normal text-muted-foreground">· {timeAgo(e.at)}</span></p>
                    <p className="text-muted-foreground">{e.error || "No details"}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </AdminShell>
  );
}
