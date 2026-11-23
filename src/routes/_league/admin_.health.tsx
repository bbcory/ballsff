import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { rescoreSeasonWithEspn, syncEspnScoringRules } from "@/lib/espn.functions";

import { useAuth } from "@/lib/auth";
import { adminDataHealthQuery, adminHealthQuery, adminModelHealthQuery, nflRolloverQuery } from "@/lib/admin-insights.functions";
import { AdminShell, timeAgo } from "@/components/admin/admin-shell";
import { LoadingLine } from "@/components/loading";
import { supabase } from "@/integrations/supabase/client";
import { speedReport } from "@/lib/perf.functions";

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
  const mh = useQuery({ ...adminModelHealthQuery, enabled: ready && isSiteAdmin });
  // Stopwatch (docs/fantasy-speed-plan.md, Phase 0): last 24 h by screen.
  const speed = useQuery({ queryKey: ["admin", "speed"], queryFn: () => speedReport(), enabled: ready && isSiteAdmin, refetchInterval: 60_000 });
  // Nightly check that My Team and the Lab show the same projections (cleanup-nightly → projection_check).
  const pc = useQuery({
    queryKey: ["admin", "projection-check"],
    enabled: ready && isSiteAdmin,
    queryFn: async () => {
      const { data } = await supabase.from("site_settings").select("value").eq("key", "projection_check").maybeSingle();
      return (data?.value ?? null) as { week: number; checkedAt: string; compared: number; total: number; diffs: { player: string; myTeam: number; lab: number }[] } | null;
    },
  });
  // Nightly check of the ESPN-linked league's final scores (cleanup-nightly → scoring_check).
  const sc = useQuery({
    queryKey: ["admin", "scoring-check"],
    enabled: ready && isSiteAdmin,
    queryFn: async () => {
      const { data } = await supabase.from("site_settings").select("value").eq("key", "scoring_check").maybeSingle();
      return (data?.value ?? null) as { week: number; checkedAt: string; compared: number; diffs: { teamName: string; espn: number; ours: number; diff: number }[] } | null;
    },
  });

  return (
    <AdminShell title="Health" description="Is everything updating like it should?">
      {error && <p className="text-sm text-destructive">{error.message}</p>}
      {isLoading && <LoadingLine className="text-sm text-muted-foreground">Loading…</LoadingLine>}
      <section className="panel divide-y divide-border">
        <p className="px-3 py-2 text-sm font-bold">Speed <span className="font-normal text-muted-foreground">· last 24 hours</span></p>
        {speed.isLoading && <p className="px-3 py-2 text-xs text-muted-foreground">Loading…</p>}
        {speed.error && <p className="px-3 py-2 text-xs text-destructive">{(speed.error as Error).message}</p>}
        {speed.data && !speed.data.ready && <p className="px-3 py-2 text-xs text-muted-foreground">Waiting on the database update (Publish in Lovable).</p>}
        {speed.data?.ready && speed.data.rows.length === 0 && <p className="px-3 py-2 text-xs text-muted-foreground">No timings yet. They start with the next fantasy screen opened.</p>}
        {speed.data?.ready && speed.data.rows.length > 0 && (
          <>
            <div className="grid grid-cols-[minmax(0,1fr)_auto_auto_auto] gap-x-3 px-3 py-1.5 text-[10px] font-semibold uppercase text-muted-foreground">
              <span>Screen</span><span className="text-right">Typical</span><span className="text-right">Slow end</span><span className="text-right">Count</span>
            </div>
            {speed.data.rows.map((r) => (
              <div key={`${r.source}:${r.screen}`} className="grid grid-cols-[minmax(0,1fr)_auto_auto_auto] gap-x-3 px-3 py-2 text-xs">
                <span className="min-w-0 truncate">
                  {r.source === "phone" ? "Phone · tap to numbers · " : "Server · "}{r.screen}
                  {r.instantShare !== null && <span className="text-muted-foreground"> · {Math.round(r.instantShare * 100)}% ready copy{r.buildP50 !== null ? ` · build ${(r.buildP50 / 1000).toFixed(1)}s` : ""}</span>}
                </span>
                <span className="text-right tabular-nums">{(r.p50 / 1000).toFixed(2)}s</span>
                <span className="text-right tabular-nums text-muted-foreground">{(r.p90 / 1000).toFixed(2)}s</span>
                <span className="text-right tabular-nums text-muted-foreground">{r.samples}</span>
              </div>
            ))}
          </>
        )}
      </section>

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

          <ModelHealth data={mh.data} loading={mh.isLoading} />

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
            <p className="text-sm font-bold">Scores vs ESPN (featured league)</p>
            <MatchEspnScoring />
            {!sc.data ? (
              <p className="mt-1 text-xs text-muted-foreground">Runs nightly once a week has finished.</p>
            ) : sc.data.diffs.length === 0 ? (
              <p className="mt-1 text-xs text-success">Week {sc.data.week}: all {sc.data.compared} team scores match ESPN · checked {timeAgo(sc.data.checkedAt)}</p>
            ) : (
              <div className="mt-2 space-y-1 text-xs">
                <p className="text-destructive">Week {sc.data.week}: {sc.data.diffs.length} team{sc.data.diffs.length === 1 ? "" : "s"} don't match · checked {timeAgo(sc.data.checkedAt)}</p>
                {sc.data.diffs.map((d) => (
                  <p key={d.teamName} className="flex justify-between"><span>{d.teamName}</span><span className="tabular-nums">BB {d.ours} · ESPN {d.espn} ({d.diff > 0 ? "+" : ""}{d.diff})</span></p>
                ))}
              </div>
            )}
          </section>

          <section className="panel p-4">
            <p className="text-sm font-bold">My Team vs Lab projections</p>
            {!pc.data ? (
              <p className="mt-1 text-xs text-muted-foreground">Runs nightly during the season.</p>
            ) : pc.data.total === 0 ? (
              <p className="mt-1 text-xs text-success">Week {pc.data.week}: all {pc.data.compared} players match · checked {timeAgo(pc.data.checkedAt)}</p>
            ) : (
              <div className="mt-2 space-y-1 text-xs">
                <p className={pc.data.total >= 5 ? "text-destructive" : "text-warning"}>Week {pc.data.week}: {pc.data.total} of {pc.data.compared} differ · checked {timeAgo(pc.data.checkedAt)}</p>
                {pc.data.diffs.slice(0, 10).map((d, i) => (
                  <p key={i} className="flex justify-between"><span>{d.player}</span><span className="tabular-nums">My Team {d.myTeam} · Lab {d.lab}</span></p>
                ))}
              </div>
            )}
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

const CALL_NAMES: Record<string, string> = { breakout: "Breakout", buy_low: "Buy low", sell_high: "Sell high" };

type ModelHealthData = Awaited<ReturnType<typeof import("@/lib/admin-insights.functions").getAdminModelHealth>>;

/** App errors, win-chance accuracy and graded Lab calls. */
function ModelHealth({ data, loading }: { data: ModelHealthData | undefined; loading: boolean }) {
  if (loading) return <LoadingLine className="text-sm text-muted-foreground">Checking accuracy…</LoadingLine>;
  if (!data) return null;
  const { errors, calibration: cal, calls } = data;
  const total = errors.reduce((n, e) => n + e.count, 0);
  return (
    <>
      <section className="panel divide-y divide-border">
        <p className="px-3 py-2 text-sm font-bold">App errors <span className="font-normal text-muted-foreground">· last 24 hours · {total}</span></p>
        {errors.length === 0 && <p className="px-3 py-2 text-xs text-muted-foreground">No errors on anyone's screen.</p>}
        {errors.slice(0, 15).map((e) => (
          <details key={`${e.message}|${e.route}`} className="px-3 py-2 text-xs">
            <summary className="flex cursor-pointer gap-2"><span className="w-8 shrink-0 font-mono tabular-nums text-destructive">{e.count}×</span><span className="min-w-0 flex-1 truncate">{e.message}</span><span className="shrink-0 text-muted-foreground">{e.route}</span></summary>
            <p className="mt-1 text-muted-foreground">Last seen {timeAgo(e.last_seen)}{e.user_agent ? ` · ${e.user_agent}` : ""}</p>
            {e.stack && <pre className="mt-1 max-h-40 overflow-auto whitespace-pre-wrap rounded bg-surface-2 p-2 text-[10px] text-muted-foreground">{e.stack}</pre>}
          </details>
        ))}
      </section>

      <section className="panel divide-y divide-border">
        <p className="px-3 py-2 text-sm font-bold">Win-chance accuracy <span className="font-normal text-muted-foreground">· {cal?.matchups ?? 0} finished matchups</span></p>
        {!cal || cal.matchups === 0 ? (
          <p className="px-3 py-2 text-xs text-muted-foreground">Needs finished matchups with saved win history.</p>
        ) : (
          <>
            <p className="px-3 py-2 text-xs text-muted-foreground">
              Opening favorite won {cal.openingHitRate ?? "—"}% of the time. Error score {cal.brier ?? "—"} across every reading ({cal.openingBrier ?? "—"} before games) — lower is better, 0.25 is a coin flip.
            </p>
            {cal.buckets.map((b) => {
              const off = Math.round(b.actual - b.predicted);
              return (
                <div key={b.lo} className="flex items-center gap-2 px-3 py-1.5 text-xs">
                  <span className="w-16 shrink-0 tabular-nums">{b.lo}–{b.hi}%</span>
                  <span className="relative h-2 flex-1 rounded bg-surface-2"><span className="absolute inset-y-0 left-0 rounded bg-primary" style={{ width: `${b.actual}%` }} /><span className="absolute inset-y-[-2px] w-0.5 bg-foreground" style={{ left: `${b.predicted}%` }} /></span>
                  <span className="w-28 shrink-0 text-right tabular-nums text-muted-foreground">won {b.actual}% <span className={Math.abs(off) >= 8 ? "text-warning" : ""}>({off >= 0 ? "+" : ""}{off})</span> · {b.weight}</span>
                </div>
              );
            })}
            <p className="px-3 py-2 text-[11px] text-muted-foreground">Bar = how often that side actually won; line = what the bar said. A gap of 8+ points in a busy row means the win chance is too confident or too timid there.</p>
          </>
        )}
      </section>

      <section className="panel divide-y divide-border">
        <p className="px-3 py-2 text-sm font-bold">Lab call track record <span className="font-normal text-muted-foreground">· {calls?.season ?? ""} season, PPR</span></p>
        {!calls ? <p className="px-3 py-2 text-xs text-muted-foreground">Calls are saved every Tuesday; grading starts once players log games.</p> : (
          <>
            {(["breakout", "buy_low", "sell_high"] as const).map((c) => {
              const s = calls.summary[c];
              return (
                <div key={c} className="flex justify-between px-3 py-2 text-xs">
                  <span>{CALL_NAMES[c]}</span>
                  <span className="text-muted-foreground">{s.hitRate === null ? "not graded yet" : `${s.hitRate}% · ${s.hits} of ${s.graded}`}{s.pending ? ` · ${s.pending} pending` : ""}</span>
                </div>
              );
            })}
            {calls.recent.length > 0 && (
              <details className="px-3 py-2 text-xs">
                <summary className="cursor-pointer font-semibold">Recent graded calls</summary>
                {calls.recent.map((r) => (
                  <p key={`${r.call}:${r.week}:${r.name}`} className="mt-1 flex gap-2">
                    <span className={`w-8 shrink-0 font-semibold ${r.result === "hit" ? "text-success" : "text-destructive"}`}>{r.result === "hit" ? "Hit" : "Miss"}</span>
                    <span className="min-w-0 flex-1 truncate">{r.name} <span className="text-muted-foreground">· {r.pos} · {CALL_NAMES[r.call]} W{r.week}</span></span>
                    <span className="shrink-0 tabular-nums text-muted-foreground">{r.before} → {r.since ?? "—"}</span>
                  </p>
                ))}
              </details>
            )}
          </>
        )}
      </section>
    </>
  );
}

/** Copy ESPN's scoring rules into the featured league (also runs nightly). */
function MatchEspnScoring() {
  const sync = useServerFn(syncEspnScoringRules);
  const [busy, setBusy] = useState(false);
  const [out, setOut] = useState<{ changes: string[]; unsupported: string[]; kept?: string[] } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  async function go() {
    setBusy(true); setErr(null);
    try { setOut(await sync()); } catch (e) { setErr(e instanceof Error ? e.message : "Couldn't reach ESPN."); } finally { setBusy(false); }
  }
  return (
    <div className="mt-2 space-y-1 text-xs">
      <button type="button" disabled={busy} onClick={() => void go()} className="inline-flex min-h-9 items-center rounded-md border border-input bg-background px-3 font-medium disabled:opacity-60">{busy ? "Checking ESPN…" : "Match ESPN scoring"}</button>
      {err && <p className="text-destructive">{err}</p>}
      {out && (out.changes.length ? <><p className="text-success">Updated {out.changes.length} scoring rule{out.changes.length === 1 ? "" : "s"} to match ESPN:</p>{out.changes.map((c) => <p key={c} className="font-mono text-muted-foreground">{c}</p>)}</> : <p className="text-success">Scoring already matches ESPN.</p>)}
      {out?.kept?.map((k) => <p key={k} className="text-warning">{k}</p>)}
      {out && out.unsupported.length > 0 && <p className="text-warning">ESPN also scores: {out.unsupported.join(", ")}. BB can't score these yet.</p>}
      <RescoreSeason />
    </div>
  );
}

/** Re-score this season's weeks that don't match ESPN, then show week by week what's left. */
function RescoreSeason() {
  const run = useServerFn(rescoreSeasonWithEspn);
  const [busy, setBusy] = useState(false);
  const [out, setOut] = useState<Awaited<ReturnType<typeof rescoreSeasonWithEspn>> | null>(null);
  const [err, setErr] = useState<string | null>(null);
  async function go() {
    setBusy(true); setErr(null);
    try { setOut(await run()); } catch (e) { setErr(e instanceof Error ? e.message : "Couldn't reach ESPN."); } finally { setBusy(false); }
  }
  const off = out?.weeks.filter((w) => w.diffs.length) ?? [];
  return (
    <div className="mt-3 border-t border-border pt-3">
      <button type="button" disabled={busy} onClick={() => void go()} className="inline-flex min-h-9 items-center rounded-md border border-input bg-background px-3 font-medium disabled:opacity-60">{busy ? "Re-scoring weeks… (up to a minute)" : "Fix season scores to match ESPN"}</button>
      <p className="mt-1 text-muted-foreground">Copies ESPN's scoring, re-scores every finished week that differs from ESPN, then checks again.</p>
      {err && <p className="text-destructive">{err}</p>}
      {out && (
        <div className="mt-2 space-y-1">
          {out.scoring.changes.map((c) => <p key={c} className="font-mono text-muted-foreground">{c}</p>)}
          <p className={off.length ? "text-warning" : "text-success"}>
            {out.weeks.length} weeks checked · {out.weeks.filter((w) => w.rescored).length} re-scored · {off.length ? `${off.length} still off` : "every week matches ESPN"}
          </p>
          {out.weeks.map((w) => (
            <p key={w.week} className="font-mono text-[11px]">
              Wk {w.week}: {w.rescored ? `${w.before} off → ${w.after} off` : "matched"}
              {w.diffs.slice(0, 3).map((d) => <span key={d.teamId} className="block pl-4 text-warning">{d.teamName}: {d.ours} here, {d.espn} ESPN ({d.diff > 0 ? "+" : ""}{d.diff})</span>)}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
