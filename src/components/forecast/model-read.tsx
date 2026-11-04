import { useMemo } from "react";
import type { LabPlayer } from "@/lib/lab";
import type { LabIntel } from "@/lib/lab-boards";
import { buildForecasts, CALL_LABEL, pickRating, pickTier, type Forecast } from "@/lib/prediction-engine";
import { forecastWriteup } from "@/lib/forecast-narrative";

const CALLS = ["breakout", "buy_low", "sell_high"] as const;

/** Shared prediction-engine forecasts for any creator tool that already loaded the player pool. */
export function useForecasts(players: LabPlayer[] | undefined, intel: LabIntel | null | undefined) {
  return useMemo(() => new Map(buildForecasts(players ?? [], intel ?? null).map((f) => [f.id, f])), [players, intel]);
}

/** Compact model read: strongest call, its rating/tier, and the evidence-led write-up. */
export function ModelRead({ forecast, compact = false }: { forecast: Forecast | undefined; compact?: boolean }) {
  if (!forecast) return <p className="text-xs text-muted-foreground">Not enough recent games for a model read.</p>;
  const best = CALLS.reduce((a, c) => (pickRating(forecast, c) > pickRating(forecast, a) ? c : a), CALLS[0]);
  const rating = pickRating(forecast, best), call = forecast.call === "hold" ? null : forecast.call;
  const w = forecastWriteup(forecast, { call: call ?? best });
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold uppercase">
        <span className="rounded bg-lab/15 px-1.5 py-0.5 text-lab">{call ? CALL_LABEL[call] : "Hold"}</span>
        <span className="rounded bg-surface-2 px-1.5 py-0.5">{CALL_LABEL[best]} rating {rating} · {pickTier(rating)}</span>
        <span className="text-muted-foreground">Confidence {forecast.confidence}</span>
      </div>
      <p className="text-sm">{compact ? w.thesis : w.full}</p>
      {!compact && <div className="grid grid-cols-3 gap-1.5">{CALLS.map((c) => <div key={c} className="rounded bg-surface-2 px-2 py-1.5"><p className="font-mono text-sm font-semibold">{pickRating(forecast, c)}</p><p className="text-[9px] font-bold uppercase text-muted-foreground">{CALL_LABEL[c]}</p></div>)}</div>}
    </div>
  );
}
