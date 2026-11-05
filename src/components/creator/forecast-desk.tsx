import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getGuestLab } from "@/lib/guest-lab.functions";
import { SCORING_PRESETS } from "@/lib/lab";
import { ForecastBoard } from "@/components/forecast/forecast-board";
import { forecastDraft } from "./forecast-draft";
import type { GraphicConfig } from "./graphic-model";
import { LoadingLine } from "@/components/loading";

/** Creator recommendations: prediction-engine picks with full evidence and rotating write-ups over the public preset snapshot. */
export default function ForecastDesk({ onDraft }: { onDraft?: ((config: GraphicConfig) => void) | undefined }) {
  const [preset, setPreset] = useState<"ppr" | "half" | "std" | "sf" | "tep">("ppr");
  const q = useQuery({ queryKey: ["guest-lab", preset], queryFn: () => getGuestLab({ data: { preset } }), staleTime: 60_000 });
  return <section className="space-y-4">
    <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase text-dynasty">Recommendations</p><h3 className="text-2xl">Model picks & intel</h3></div>
      <select aria-label="Scoring" value={preset} onChange={(e) => setPreset(e.target.value as typeof preset)} className="h-10 rounded-md border border-border bg-surface px-2 text-sm">{SCORING_PRESETS.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}</select></div>
    {q.isError ? <p role="alert" className="text-destructive">Player data unavailable.</p> : !q.data ? <LoadingLine className="py-8 text-sm text-muted-foreground">Loading players…</LoadingLine> : <><div className="creator-data-strip grid grid-cols-3 divide-x divide-border border-y border-border py-3"><div className="pr-3"><strong className="block font-mono text-xl">W{q.data.pool.week}</strong><span className="text-[10px] uppercase text-muted-foreground">Projection week</span></div><div className="px-3"><strong className="block font-mono text-xl">{q.data.pool.players.length}</strong><span className="text-[10px] uppercase text-muted-foreground">Player pool</span></div><div className="pl-3"><strong className="block font-mono text-xl">W{q.data.intel.lastWeek}</strong><span className="text-[10px] uppercase text-muted-foreground">History through</span></div></div><ForecastBoard players={q.data.pool.players} intel={q.data.intel} onDraft={onDraft ? (f, call) => onDraft(forecastDraft(f, call, preset, q.data?.pool.week ?? 1)) : undefined} /></>}
  </section>;
}
