import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { featuredLeagueQuery } from "@/lib/engine-queries";
import { applyEspnRosterSync, getEspnSweepStatus, previewEspnRosterSync, runEspnSweepNow, setEspnSweepOn } from "@/lib/espn.functions";

interface TeamDiff {
  teamId: string;
  teamName: string;
  espnTeamName: string;
  adds: { playerId: string; name: string; position: string }[];
  drops: { playerId: string; name: string; position: string }[];
}

interface Plan {
  teams: TeamDiff[];
  unmatched: { team: string; name: string; position: string; proTeam: string }[];
  unmatchedTeams: string[];
  totalAdds: number;
  totalDrops: number;
  applied?: boolean;
  message?: string;
}

export function EspnRosterSyncPanel() {
  const { data } = useQuery(featuredLeagueQuery);
  const leagueId = data?.league?.id ?? null;
  const preview = useServerFn(previewEspnRosterSync);
  const apply = useServerFn(applyEspnRosterSync);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [busy, setBusy] = useState<"preview" | "apply" | null>(null);
  const [ranAt, setRanAt] = useState<string | null>(null);

  async function run(mode: "preview" | "apply") {
    if (!leagueId) return;
    setBusy(mode);
    try {
      const result = (await (mode === "preview" ? preview : apply)({ data: { leagueId } })) as Plan;
      setPlan(result);
      if (mode === "apply") {
        setRanAt(new Date().toLocaleString());
        toast.success(result.message ?? "Rosters updated from ESPN.");
      } else {
        toast.success(
          result.totalAdds + result.totalDrops === 0
            ? "Rosters already match ESPN."
            : `${result.totalAdds} to add, ${result.totalDrops} to remove.`,
        );
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "ESPN sync failed.");
    } finally {
      setBusy(null);
    }
  }

  const changed = (plan?.teams ?? []).filter((t) => t.adds.length || t.drops.length);

  return (
    <div className="panel space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <RefreshCw className="h-4 w-4 text-primary" /> ESPN roster sync
          </p>
          <p className="text-xs text-muted-foreground">
            Pull the current rosters from your ESPN league into {data?.league?.name ?? "the featured league"}. Preview first —
            applying also copies every team’s ESPN lineup for this week.
          </p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" disabled={!leagueId || busy !== null} onClick={() => run("preview")}>
            {busy === "preview" ? "Checking…" : "Preview"}
          </Button>
          <Button
            size="sm"
            disabled={!leagueId || busy !== null || !plan}
            onClick={() => run("apply")}
          >
            {busy === "apply" ? "Applying…" : "Apply + lineups"}
          </Button>
        </div>
      </div>

      <AutoSweep />
      {ranAt && <p className="text-[11px] text-muted-foreground">Last synced {ranAt}.</p>}

      {plan && (
        <div className="space-y-2 text-xs">
          <p className="font-semibold">
            {plan.totalAdds} to add · {plan.totalDrops} to remove · {plan.unmatched.length} skipped
          </p>

          {changed.length === 0 && <p className="text-muted-foreground">Every roster already matches ESPN.</p>}

          {changed.map((t) => (
            <div key={t.teamId} className="rounded-lg border border-border bg-surface-2/60 p-2">
              <p className="text-[11px] font-bold">{t.teamName}</p>
              {t.adds.length > 0 && (
                <p className="text-success">+ {t.adds.map((a) => `${a.name} (${a.position})`).join(", ")}</p>
              )}
              {t.drops.length > 0 && (
                <p className="text-destructive">− {t.drops.map((d) => `${d.name} (${d.position})`).join(", ")}</p>
              )}
            </div>
          ))}

          {plan.unmatched.length > 0 && (
            <div className="rounded-lg border border-warning/40 bg-warning/10 p-2">
              <p className="text-[11px] font-bold text-warning">Skipped — could not match these players</p>
              <p className="text-warning/90">
                {plan.unmatched.map((u) => `${u.name} (${u.position} ${u.proTeam}, ${u.team})`).join(", ")}
              </p>
            </div>
          )}

          {plan.unmatchedTeams.length > 0 && (
            <p className="text-warning">Teams with no ESPN match: {plan.unmatchedTeams.join(", ")}</p>
          )}
        </div>
      )}
    </div>
  );
}

/** The automatic sweep: every 10 minutes, ESPN trades, pickups/drops and lineup changes come over on their own. */
function AutoSweep() {
  const qc = useQueryClient();
  const status = useServerFn(getEspnSweepStatus), toggle = useServerFn(setEspnSweepOn), runNow = useServerFn(runEspnSweepNow);
  const q = useQuery({ queryKey: ["admin", "espn-sweep"], queryFn: () => status(), refetchInterval: 60_000 });
  const [busy, setBusy] = useState(false);
  const last = q.data?.last;
  async function flip() {
    setBusy(true);
    try { await toggle({ data: { enabled: !q.data?.enabled } }); await qc.invalidateQueries({ queryKey: ["admin", "espn-sweep"] }); } finally { setBusy(false); }
  }
  async function sweep() {
    setBusy(true);
    try {
      const r = (await runNow()) as { skipped?: string; trades?: number; moves?: number; lineups?: number };
      if (r.skipped) toast.message("A sweep is already running.");
      else toast.success(`Synced: ${r.trades ?? 0} trade${r.trades === 1 ? "" : "s"}, ${r.moves ?? 0} roster move${r.moves === 1 ? "" : "s"}, ${r.lineups ?? 0} lineup${r.lineups === 1 ? "" : "s"} updated.`);
      await qc.invalidateQueries({ queryKey: ["admin", "espn-sweep"] });
    } catch (e) { toast.error(e instanceof Error ? e.message : "Sweep failed."); } finally { setBusy(false); }
  }
  return (
    <div className="rounded-lg border border-border bg-surface-2 p-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-semibold">Auto-sync with ESPN {q.data ? (q.data.enabled ? "· On" : "· Off") : ""}</p>
          <p className="text-muted-foreground">Every 10 minutes: trades made on ESPN (graded like app trades), pickups and drops, and any lineup a manager changed on ESPN.</p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" disabled={busy || !q.data} onClick={() => void sweep()}>Sync now</Button>
          <Button size="sm" variant={q.data?.enabled ? "outline" : "default"} disabled={busy || !q.data} onClick={() => void flip()}>{q.data?.enabled ? "Turn off" : "Turn on"}</Button>
        </div>
      </div>
      {last && <p className={`mt-2 ${last.error ? "text-destructive" : "text-muted-foreground"}`}>Last sweep {new Date(last.at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}: {last.error ? last.error : `${last.trades} trades, ${last.moves} roster moves, ${last.lineups} lineups updated.`}</p>}
    </div>
  );
}
