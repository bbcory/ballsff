import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getGuestLab } from "@/lib/guest-lab.functions";
import { SCORING_PRESETS } from "@/lib/lab";
import { ForecastBoard } from "@/components/forecast/forecast-board";

/** Creator recommendations: prediction-engine picks with full evidence and rotating write-ups over the public preset snapshot. */
export default function ForecastDesk() {
  const [preset, setPreset] = useState<"ppr" | "half" | "std" | "sf" | "tep">("ppr");
  const q = useQuery({ queryKey: ["guest-lab", preset], queryFn: () => getGuestLab({ data: { preset } }), staleTime: 60_000 });
  return <section className="space-y-4">
    <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase text-dynasty">Recommendations</p><h3 className="text-2xl">Model picks & intel</h3><p className="mt-1 max-w-2xl text-sm text-muted-foreground">Pick a call type, tap a player, and use the evidence and write-up for your post. “New take” rewrites it without repeating.</p></div>
      <select aria-label="Scoring" value={preset} onChange={(e) => setPreset(e.target.value as typeof preset)} className="h-10 rounded-md border border-border bg-surface px-2 text-sm">{SCORING_PRESETS.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}</select></div>
    {q.isError ? <p role="alert" className="text-destructive">Player data unavailable.</p> : !q.data ? <p className="py-8 text-sm text-muted-foreground">Loading players…</p> : <ForecastBoard players={q.data.pool.players} intel={q.data.intel} />}
  </section>;
}
