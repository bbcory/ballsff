import type { Forecast, ForecastCall } from "@/lib/prediction-engine";
import { forecastWriteup } from "@/lib/forecast-narrative";
import { graphicConfigSchema, templateInfo, type GraphicConfig } from "./graphic-model";

/** Explicit creator action only: reuse loaded model evidence without saving or publishing. */
export function forecastDraft(f: Forecast, call: Exclude<ForecastCall, "hold">, preset: string, week: number): GraphicConfig {
  const template = call === "breakout" ? "spotlight" : call;
  const w = forecastWriteup(f, { call });
  const text = [w.thesis, w.evidence[0]].filter(Boolean).join(" ");
  const notes = text.length <= 320 ? text : w.thesis.slice(0, 320);
  return graphicConfigSchema.parse({
    kind: "social_graphic", template, preset, ids: [f.id], headline: templateInfo(template).title,
    caption: "", week, format: "story", layout: "hero", position: f.pos, notes: { [f.id]: notes },
    tags: { [f.id]: call === "breakout" ? "Breakout watch" : call === "buy_low" ? "Buy low" : "Sell high" },
    ratings: {}, qr: false, safe: true, highlights: [], gameId: "", stat: "targets",
  });
}