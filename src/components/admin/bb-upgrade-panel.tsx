/**
 * Owner-only: BB Score v2 upgrade. Start it once; it calibrates every sport from
 * real games, then re-grades every stored game and moves Set Cards, Moments,
 * Card XP, Pick 5 and mini games onto the new numbers. It also runs a slice on
 * every grading job, so it finishes on its own; "Keep going" just speeds it up
 * while this page is open.
 */
import { askConfirm } from "@/components/confirm-host";
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Pause, Play, RotateCcw, Zap } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { controlBBUpgrade, getBBCurves, getBBUpgrade } from "@/lib/bb-score.functions";
import { BB_SPORTS } from "@/lib/bb-score";

const STATUS: Record<string, string> = {
  idle: "Not started",
  calibrating: "Calibrating from real games",
  regrading: "Re-grading every stored game",
  paused: "Paused",
  done: "Done: every grade is on v2",
};

export function BBUpgradePanel() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["bb-upgrade"], queryFn: () => getBBUpgrade(), refetchInterval: 15_000 });
  const curves = useQuery({ queryKey: ["bb-curves"], queryFn: () => getBBCurves(), staleTime: 60_000 });
  const [auto, setAuto] = useState(false);
  const busy = useRef(false);
  const act = useMutation({
    mutationFn: (action: "start" | "restart" | "pause" | "resume" | "step") => controlBBUpgrade({ data: { action } }),
    onSuccess: (s) => { qc.setQueryData(["bb-upgrade"], s); void qc.invalidateQueries({ queryKey: ["bb-curves"] }); },
    onError: (e: Error) => { toast.error(e.message); setAuto(false); },
  });

  // "Keep going": one 20-second step after another while the page is open.
  useEffect(() => {
    if (!auto) return;
    let stop = false;
    const loop = async () => {
      while (!stop) {
        const s = qc.getQueryData<Awaited<ReturnType<typeof getBBUpgrade>>>(["bb-upgrade"]);
        if (s && s.status !== "calibrating" && s.status !== "regrading") { setAuto(false); break; }
        if (busy.current) { await new Promise((r) => setTimeout(r, 500)); continue; }
        busy.current = true;
        try { await act.mutateAsync("step"); } catch { break; } finally { busy.current = false; }
      }
    };
    void loop();
    return () => { stop = true; };
  }, [auto]); // eslint-disable-line react-hooks/exhaustive-deps

  const s = q.data;
  if (!s) return <p className="text-sm text-muted-foreground">Loading…</p>;
  const running = s.status === "calibrating" || s.status === "regrading";
  const totalDone = Object.values(s.regraded ?? {}).reduce((a, b) => a + b, 0);
  const totalLeft = Object.values(s.remaining ?? {}).reduce((a, b) => a + b, 0);
  const groupKeys = Object.keys(curves.data?.curves ?? {}).sort();

  return (
    <div className="space-y-3">
      {!s.ready && <p className="rounded-lg bg-destructive/10 p-2 text-[12px] text-destructive">Ask Lovable to "apply pending database migrations" first.</p>}
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-sm font-bold">{STATUS[s.status] ?? s.status}</p>
          <p className="text-[12px] text-muted-foreground">
            {s.status === "calibrating" ? `${s.calibrated.length} of ${BB_SPORTS.length} sports calibrated` : `${totalDone.toLocaleString()} re-graded${totalLeft ? ` · ${totalLeft.toLocaleString()} to go` : ""}`}
            {s.lastError ? ` · last error: ${s.lastError}` : ""}
          </p>
        </div>
        {(act.isPending || auto) && <Loader2 className="h-4 w-4 animate-spin text-primary" />}
      </div>
      <div className="flex flex-wrap gap-2">
        {(s.status === "idle" || s.status === "done") && <Button type="button" size="sm" disabled={!s.ready || act.isPending} onClick={() => act.mutate(s.status === "done" ? "restart" : "start")}><Zap className="h-4 w-4" /> {s.status === "done" ? "Recalibrate and re-grade" : "Start the upgrade"}</Button>}
        {running && <Button type="button" size="sm" variant={auto ? "secondary" : "default"} onClick={() => setAuto(!auto)}>{auto ? <><Pause className="h-4 w-4" /> Stop speeding up</> : <><Play className="h-4 w-4" /> Keep going</>}</Button>}
        {running && <Button type="button" size="sm" variant="outline" disabled={act.isPending} onClick={() => { setAuto(false); act.mutate("pause"); }}><Pause className="h-4 w-4" /> Pause</Button>}
        {s.status === "paused" && <Button type="button" size="sm" disabled={act.isPending} onClick={() => act.mutate("resume")}><Play className="h-4 w-4" /> Resume</Button>}
        {(running || s.status === "paused") && <Button type="button" size="sm" variant="ghost" disabled={act.isPending} onClick={async () => { if (await askConfirm({ title: "Start over from calibration?", description: "Every grade goes back through.", confirmLabel: "Start over", destructive: true })) act.mutate("restart"); }}><RotateCcw className="h-4 w-4" /> Start over</Button>}
      </div>
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
        {BB_SPORTS.map((sport) => (
          <div key={sport} className="rounded-lg bg-surface-2 px-2 py-1.5 text-[11px]">
            <p className="font-bold uppercase">{sport}</p>
            <p className="text-muted-foreground">{s.calibrated.includes(sport) ? "calibrated" : s.queue.includes(sport) ? "waiting" : "—"}</p>
            <p className="tabular-nums">{(s.regraded?.[sport] ?? 0).toLocaleString()} done{s.remaining?.[sport] ? ` · ${s.remaining[sport]!.toLocaleString()} left` : ""}</p>
          </div>
        ))}
      </div>
      {groupKeys.length > 0 && (
        <details className="rounded-lg bg-surface-2 p-2 text-[12px]">
          <summary className="cursor-pointer font-semibold">Calibrated curves ({groupKeys.length} position groups)</summary>
          <div className="mt-2 space-y-1 overflow-x-auto">
            {groupKeys.map((k) => (
              <div key={k} className="whitespace-nowrap tabular-nums">
                <span className="inline-block w-24 font-semibold">{k}</span>
                <span className="text-muted-foreground">{(s.groups?.[k] ?? 0).toLocaleString()} lines · </span>
                {curves.data!.curves[k]!.slice(1).map(([x, y]) => `${y}@${x}`).join("  ")}
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}
