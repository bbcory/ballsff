import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { featuredLeagueQuery } from "@/lib/engine-queries";
import { applyEspnRosterSync, previewEspnRosterSync } from "@/lib/espn.functions";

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
            nothing changes until you apply.
          </p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" disabled={!leagueId || busy !== null} onClick={() => run("preview")}>
            {busy === "preview" ? "Checking…" : "Preview"}
          </Button>
          <Button
            size="sm"
            disabled={!leagueId || busy !== null || !plan || plan.totalAdds + plan.totalDrops === 0}
            onClick={() => run("apply")}
          >
            {busy === "apply" ? "Applying…" : "Apply"}
          </Button>
        </div>
      </div>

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
                <p className="text-emerald-400">+ {t.adds.map((a) => `${a.name} (${a.position})`).join(", ")}</p>
              )}
              {t.drops.length > 0 && (
                <p className="text-red-400">− {t.drops.map((d) => `${d.name} (${d.position})`).join(", ")}</p>
              )}
            </div>
          ))}

          {plan.unmatched.length > 0 && (
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-2">
              <p className="text-[11px] font-bold text-amber-300">Skipped — could not match these players</p>
              <p className="text-amber-200/90">
                {plan.unmatched.map((u) => `${u.name} (${u.position} ${u.proTeam}, ${u.team})`).join(", ")}
              </p>
            </div>
          )}

          {plan.unmatchedTeams.length > 0 && (
            <p className="text-amber-300">Teams with no ESPN match: {plan.unmatchedTeams.join(", ")}</p>
          )}
        </div>
      )}
    </div>
  );
}
