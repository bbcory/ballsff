import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Target } from "lucide-react";
import { toast } from "sonner";

import { accuracyPublishedQuery, projectionAccuracyQuery, shadowAccuracyQuery, SOURCE_LABELS } from "@/lib/projection-accuracy-queries";
import type { getShadowAccuracy } from "@/lib/projection-accuracy.functions";
import { runProjectionAccuracy, setAccuracyPublished } from "@/lib/projection-accuracy.functions";
import { Button } from "@/components/ui/button";

/** Owner-only: how close our projections land next to Sleeper and ESPN. */
export function ProjectionAccuracyPanel() {
  const queryClient = useQueryClient();
  const run = useServerFn(runProjectionAccuracy);
  const publish = useServerFn(setAccuracyPublished);
  const [busy, setBusy] = useState(false);

  const { data } = useQuery(projectionAccuracyQuery);
  const { data: published = false } = useQuery(accuracyPublishedQuery);

  const summary = data?.summary ?? null;
  const totals = summary?.season_totals ?? [];

  async function compare() {
    setBusy(true);
    try {
      const result = await run({ data: {} });
      toast.success(
        result.weeksScored.length
          ? `Scored ${result.weeksScored.length} week${result.weeksScored.length === 1 ? "" : "s"}.`
          : "No finished weeks to score yet.",
      );
      if (!result.espnAvailable) toast.message("ESPN's numbers didn't come through this time.");
      await queryClient.invalidateQueries({ queryKey: ["projection-accuracy"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not run the comparison.");
    } finally {
      setBusy(false);
    }
  }

  async function togglePublish() {
    setBusy(true);
    try {
      await publish({ data: { enabled: !published } });
      await queryClient.invalidateQueries({ queryKey: ["site-settings"] });
      toast.success(!published ? "Members can see it now." : "Hidden from members.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="panel space-y-3 p-4">
      <div className="flex items-center gap-2">
        <Target className="h-4 w-4 text-primary" />
        <h2 className="text-sm font-bold">Projection accuracy</h2>
      </div>
      <p className="text-xs text-muted-foreground">
        Scores our projections against Sleeper and ESPN on the same players. A week that still has games left
        is scored too and marked in progress, so you can check yesterday's games without waiting for Monday night.
      </p>

      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={compare} disabled={busy}>
          {busy ? "Working…" : "Run comparison"}
        </Button>
        <Button size="sm" variant={published ? "default" : "outline"} onClick={togglePublish} disabled={busy}>
          {published ? "Published to leagues" : "Publish to leagues"}
        </Button>
      </div>

      {totals.length > 0 ? (
        <div className="space-y-2">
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
          {summary?.weeks.length ? (
            <div className="divide-y divide-border rounded-lg border border-border">
              {summary.weeks.map((w) => (
                <div key={w.week} className="flex items-center justify-between gap-3 px-3 py-2 text-xs">
                  <span className="font-semibold">
                    Week {w.week}
                    {w.partial && <span className="ml-1.5 text-[10px] uppercase text-warning">in progress</span>}
                  </span>
                  <span className="num text-right text-muted-foreground">
                    {w.rows.map((r) => `${SOURCE_LABELS[r.source] ?? r.source} ${r.mae}`).join(" · ")}
                  </span>
                </div>
              ))}
            </div>
          ) : null}
          <p className="text-[11px] text-muted-foreground">
            Average miss per player in PPR points, lower is better. Sample: startable players every source projected.
            Weeks still in progress are listed but left out of the season averages.
          </p>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">No comparison yet — run one to see the numbers.</p>
      )}

      <ShadowModel />
    </div>
  );
}

/**
 * Our model with Sleeper's weekly number switched off, graded on the same players as the live
 * model and Sleeper. The measuring stick for getting off Sleeper; never shown to members.
 */
type ShadowData = Awaited<ReturnType<typeof getShadowAccuracy>>;

const sign = (v: number) => `${v > 0 ? "+" : ""}${v}`;

/** Which version of v2 is graded, and what the last run left undone. */
function ShadowStatus({ data }: { data: ShadowData | null }) {
  if (!data) return null;
  return (
    <div className="space-y-1 rounded-lg border border-border bg-surface-2 px-3 py-2 text-xs">
      <div>
        <span className="font-semibold">Version {data.version}</span>
        <span className="text-muted-foreground"> · when the maths changes, replayed weeks are rebuilt before they count, so the season line is always one version.</span>
      </div>
      {data.waiting.length > 0 && (
        <div className="text-warning">Waiting to rebuild: Week {data.waiting.join(", ")}. Tap Run comparison again ({Math.ceil(data.waiting.length / 3)} more).</div>
      )}
      {data.failed.map((f) => (
        <div key={f.week} className="text-destructive">Week {f.week} not graded: {f.detail}</div>
      ))}
      {Object.keys(data.cal).length > 0 && (
        <div className="text-muted-foreground">
          Learned correction (from earlier weeks only):{" "}
          {(Object.entries(data.cal) as Array<[string, { stretch: number; bias: number; n: number }]>).filter(([, c]) => c.n >= 30).map(([pos, c]) => `${pos} ×${c.stretch} ${sign(c.bias)}`).join(" · ") || "not enough weeks yet"}
        </div>
      )}
    </div>
  );
}

/** Average miss and lean by position, same players and weeks as the season line. */
function ShadowByPosition({ data }: { data: ShadowData | null }) {
  const rows = data?.byPosition ?? [];
  if (!rows.length) return null;
  return (
    <div className="space-y-1">
      <h4 className="pt-1 text-xs font-bold uppercase tracking-wide text-muted-foreground">By position · average miss (runs)</h4>
      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full text-xs">
          <thead className="text-[10px] uppercase text-muted-foreground">
            <tr className="border-b border-border">
              <th className="px-2 py-1.5 text-left">Pos</th>
              <th className="px-2 py-1.5 text-right">v2</th>
              <th className="px-2 py-1.5 text-right">Live</th>
              <th className="px-2 py-1.5 text-right">Sleeper</th>
            </tr>
          </thead>
          <tbody className="num">
            {rows.map((r) => {
              const best = Math.min(r.v2.mae, r.app.mae, r.sleeper.mae);
              const cell = (g: { mae: number; avgBias: number }) => (
                <td className={`px-2 py-1.5 text-right ${g.mae === best ? "font-bold text-primary" : ""}`}>
                  {g.mae} <span className="text-muted-foreground">({sign(g.avgBias)})</span>
                </td>
              );
              return (
                <tr key={r.position} className="border-b border-border last:border-0">
                  <td className="px-2 py-1.5 font-semibold">{r.position} <span className="font-normal text-muted-foreground">{r.sampleSize}</span></td>
                  {cell(r.v2)}{cell(r.app)}{cell(r.sleeper)}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-[11px] text-muted-foreground">Runs = how far high (+) or low (−) the model sits on average. Kickers and defenses in v2 are version 1's numbers.</p>
    </div>
  );
}

/** Version 2's biggest misses in the newest graded week, with Sleeper's number beside it. */
function ShadowMisses({ data }: { data: ShadowData | null }) {
  const m = data?.misses;
  if (!m || !m.rows.length) return null;
  return (
    <div className="space-y-1">
      <h4 className="pt-1 text-xs font-bold uppercase tracking-wide text-muted-foreground">Biggest v2 misses · Week {m.week}</h4>
      <div className="divide-y divide-border rounded-lg border border-border">
        {m.rows.map((r) => (
          <div key={r.id} className="flex items-center justify-between gap-2 px-3 py-1.5 text-xs">
            <span className="min-w-0 truncate"><span className="font-semibold">{r.name}</span> <span className="text-muted-foreground">{[r.position, r.team].filter(Boolean).join(" · ")}</span></span>
            <span className="num shrink-0 text-right text-muted-foreground">v2 <span className="text-foreground">{r.projected}</span> · scored <span className="text-foreground">{r.actual}</span>{r.other !== null ? ` · Sleeper ${r.other}` : ""}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function ShadowModel() {
  const { data } = useQuery(shadowAccuracyQuery);
  const weeks = data?.weeks ?? [];
  const totals = data?.totals ?? null;
  const watch = data?.watch ?? null;
  const sides = [
    { key: "v2" as const, label: "Ours v2, built from the team down" },
    { key: "shadow" as const, label: "Ours v1, player by player" },
    { key: "app" as const, label: "Live model (uses Sleeper)" },
    { key: "sleeper" as const, label: "Sleeper" },
  ];
  const best = totals ? Math.min(...sides.map((s) => totals[s.key].mae)) : null;
  const KIND: Record<string, string> = { gate: "Rebuild refused", jump: "Unexplained move", ceiling: "Capped", market: "Far from Sleeper" };
  return (
    <div className="space-y-2 border-t border-border pt-3">
      <h3 className="text-sm font-bold">Without Sleeper</h3>
      <p className="text-xs text-muted-foreground">
        Every projection update also runs two versions of our model with Sleeper's weekly number switched off and saves them. Run
        comparison grades all four here on the same players. Only you see this.
      </p>
      {totals ? (
        <>
          {sides.map((s) => (
            <div
              key={s.key}
              className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2 ${
                totals[s.key].mae === best ? "border-primary/50 bg-primary/5" : "border-border bg-surface-2"
              }`}
            >
              <span className="text-sm font-semibold">{s.label}</span>
              <span className="num text-right text-xs text-muted-foreground">
                miss {totals[s.key].mae} pts · within 3 {totals[s.key].hitRate3}% · runs {totals[s.key].avgBias > 0 ? "+" : ""}
                {totals[s.key].avgBias}
              </span>
            </div>
          ))}
          <p className="text-[11px] text-muted-foreground">
            {totals.liveOnly
              ? `Season line over ${totals.weeks} finished week${totals.weeks === 1 ? "" : "s"} saved before kickoff.`
              : `Season line over ${totals.weeks} replayed week${totals.weeks === 1 ? "" : "s"}. No week has been saved before kickoff yet, so this is a rough first read.`}{" "}
            Ready to turn Sleeper down: {data?.streak ?? 0} of {data?.need ?? 4} weeks in a row where v2 missed by no more than the
            live model.
          </p>
          <div className="divide-y divide-border rounded-lg border border-border">
            {weeks.map((w) => (
              <div key={w.week} className="px-3 py-2 text-xs">
                <div className="font-semibold">
                  Week {w.week}
                  {w.partial && <span className="ml-1.5 text-[10px] uppercase text-warning">in progress</span>}
                  {w.replay && <span className="ml-1.5 text-[10px] uppercase text-muted-foreground">replay</span>}
                  <span className="ml-1.5 font-normal text-muted-foreground">{w.sampleSize} players</span>
                </div>
                <div className="num text-muted-foreground">
                  v2 {w.v2.mae} · v1 {w.shadow.mae} · live {w.app.mae} · Sleeper {w.sleeper.mae}
                </div>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-muted-foreground">
            Replay = a week from before this was being saved, rebuilt afterwards. Rougher: it assumes everyone who played was
            expected to, and runs without the safeguards. Each run rebuilds up to three more past weeks, oldest first.
          </p>
        </>
      ) : (
        <p className="text-xs text-muted-foreground">Nothing graded yet. Tap Run comparison.</p>
      )}
      <ShadowStatus data={data ?? null} />
      <ShadowByPosition data={data ?? null} />
      <ShadowMisses data={data ?? null} />

      <h3 className="pt-1 text-sm font-bold">Safeguards{watch ? ` · Week ${watch.week}` : ""}</h3>
      {watch ? (
        <>
          {watch.gate && <p className="rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-xs">Last rebuild refused: {watch.gate}. The earlier numbers were kept.</p>}
          {watch.flags.filter((f) => f.id).length ? (
            <div className="divide-y divide-border rounded-lg border border-border">
              {watch.flags.filter((f) => f.id).map((f, i) => (
                <div key={`${f.id}-${f.kind}-${i}`} className="px-3 py-2 text-xs">
                  <div className="font-semibold">
                    {f.name} <span className="font-normal text-muted-foreground">{[f.position, f.team].filter(Boolean).join(" · ")}</span>
                    <span className="ml-1.5 text-[10px] uppercase text-primary">{KIND[f.kind] ?? f.kind}</span>
                  </div>
                  <div className="text-muted-foreground">{f.detail}</div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">Nothing fired on v2's last run.</p>
          )}
          <p className="text-[11px] text-muted-foreground">
            Capped = projected well above anything he has done. Unexplained move = the number jumped with no new game, injury or
            lineup change behind it, so it was held halfway. Far from Sleeper = a big disagreement worth a look; our number is not
            changed to match.
          </p>
        </>
      ) : (
        <p className="text-xs text-muted-foreground">Shows after the next projection update.</p>
      )}
    </div>
  );
}
