import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { SPORTS, easternDayKey, type SportKey } from "@/lib/sports-config";
import { getMomentDiagnostics, runMomentDetection } from "@/lib/sports-moments-admin.functions";

export function SportsMomentsPanel() {
  const queryClient = useQueryClient();
  const run = useServerFn(runMomentDetection);
  const diagnostics = useQuery({ queryKey: ["admin", "sports-moments"], queryFn: () => getMomentDiagnostics(), staleTime: 30_000 });
  const [sport, setSport] = useState<SportKey>("nfl");
  const [date, setDate] = useState(easternDayKey());
  const [busy, setBusy] = useState(false);
  return <section className="panel space-y-3 p-4">
    <div className="flex items-start gap-2"><Sparkles className="mt-0.5 h-4 w-4 text-primary" /><div><p className="text-sm font-semibold">Live sports moments</p><p className="text-xs text-muted-foreground">Detector health and a safe one-day rerun. Existing moments are deduplicated.</p></div></div>
    <div className="grid grid-cols-4 gap-1">{(diagnostics.data?.rows ?? []).map((row) => <div key={row.sport} className="border border-border bg-surface-2 px-2 py-1.5 text-center"><p className="text-[9px] font-semibold uppercase text-muted-foreground">{row.sport}</p><p className="text-sm font-bold tabular-nums">{row.moments}</p><p className="truncate text-[8px] text-muted-foreground">{row.enabledRules} rules</p></div>)}</div>
    <div className="flex gap-2">
      <select value={sport} onChange={(event) => setSport(event.target.value as SportKey)} className="h-9 rounded-md border border-border bg-background px-2 text-xs">{SPORTS.map((entry) => <option key={entry.key} value={entry.key}>{entry.label}</option>)}</select>
      <input type="date" value={date} onChange={(event) => setDate(event.target.value)} className="h-9 min-w-0 flex-1 rounded-md border border-border bg-background px-2 text-xs" />
      <Button size="sm" disabled={busy} onClick={async () => { setBusy(true); try { const result = await run({ data: { sport, date } }); toast.success(`${result.detected} moments checked`); await queryClient.invalidateQueries({ queryKey: ["admin", "sports-moments"] }); } catch (error) { toast.error(error instanceof Error ? error.message : "Detection failed"); } finally { setBusy(false); } }}>{busy ? "Running…" : "Run"}</Button>
    </div>
  </section>;
}