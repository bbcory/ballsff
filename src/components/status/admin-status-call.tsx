import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { ShieldCheck } from "lucide-react";
import { toast } from "sonner";

import { useAuth } from "@/lib/auth";
import { getPlayerInjuryCall, setInjuryCall } from "@/lib/injury-calls.functions";

type Choice = "auto" | "Active" | "Questionable" | "Doubtful" | "Out";
const CHOICES: Array<{ code: Choice; label: string }> = [
  { code: "auto", label: "Auto" },
  { code: "Active", label: "Playing" },
  { code: "Questionable", label: "Q" },
  { code: "Doubtful", label: "D" },
  { code: "Out", label: "Out" },
];

/**
 * Site admin only: the Injury desk for this one player, right on his card. "Out" is the
 * "not playing this week" switch (retirement talk, personal reasons, a team that says it is
 * preparing without him): his tag becomes Out until the week rolls over and the projection
 * rebuild hands his work to teammates. "Auto" gives him back to the normal sources.
 */
export function AdminStatusCall({ playerId, name }: { playerId: string; name: string }) {
  const { ready, isSiteAdmin } = useAuth();
  const qc = useQueryClient();
  const readFn = useServerFn(getPlayerInjuryCall);
  const setFn = useServerFn(setInjuryCall);
  const key = ["admin", "injury-desk", "player", playerId];
  const q = useQuery({ queryKey: key, queryFn: () => readFn({ data: { playerId } }), enabled: ready && isSiteAdmin, staleTime: 15_000 });
  const [busy, setBusy] = useState<Choice | null>(null);
  if (!ready || !isSiteAdmin) return null;

  const call = q.data?.call ?? null;
  const current: Choice = call ? (call.code === "" ? "Active" : call.code) : "auto";

  async function choose(code: Choice) {
    if (code === current || busy) return;
    setBusy(code);
    try {
      await setFn({ data: { playerId, code } });
      toast.success(
        code === "auto"
          ? `${name} is back on automatic updates.`
          : code === "Out"
            ? `${name} is out this week. Projections move his work to teammates within a couple of minutes.`
            : `${name} set to ${code === "Active" ? "playing" : code}. Projections update within a couple of minutes.`,
      );
      await Promise.all([
        qc.invalidateQueries({ queryKey: key }),
        qc.invalidateQueries({ queryKey: ["admin", "injury-desk"] }),
        qc.invalidateQueries({ queryKey: ["engine", "player"] }),
      ]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "That didn't save. Try again.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="rounded-lg border border-border bg-surface-2/60 p-2">
      <div className="mb-1 flex items-center justify-between gap-2">
        <p className="flex items-center gap-1 text-[10px] font-bold uppercase text-muted-foreground">
          <ShieldCheck className="h-3 w-3" /> Admin · status this week{q.data ? ` (Week ${q.data.week})` : ""}
        </p>
        <Link to="/admin/injuries" className="text-[10px] font-semibold text-primary">Injury desk</Link>
      </div>
      <div className="grid grid-cols-5 gap-1">
        {CHOICES.map((c) => {
          const on = current === c.code;
          return (
            <button
              key={c.code}
              type="button"
              disabled={q.isLoading || busy !== null}
              onClick={() => void choose(c.code)}
              aria-pressed={on}
              className={`min-h-9 rounded-md border text-xs font-semibold transition-colors disabled:opacity-60 ${
                on
                  ? c.code === "Out"
                    ? "border-destructive bg-destructive text-destructive-foreground"
                    : "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-surface-1 text-foreground"
              }`}
            >
              {busy === c.code ? "…" : c.label}
            </button>
          );
        })}
      </div>
      <p className="mt-1 text-[10px] text-muted-foreground">
        {call
          ? `Your call stands until the week rolls over. Tag now: ${q.data?.status || "none"}.`
          : `Following the injury report${q.data?.status ? ` (${q.data.status})` : ""}. Out moves his work to teammates.`}
      </p>
    </div>
  );
}
