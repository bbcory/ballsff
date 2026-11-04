import { createFileRoute } from "@tanstack/react-router";
import { useLab, useLabIntel } from "@/components/lab/lab-context";
import { Loading, ToolPage } from "@/components/lab/lab-ui";
import { StatsStamp } from "@/components/lab/stats-stamp";
import { ForecastBoard } from "@/components/forecast/forecast-board";

export const Route = createFileRoute("/lab/forecast")({
  head: () => ({
    meta: [
      { title: "Prediction Engine — Lab | BB Sports" },
      { name: "description", content: "Breakout, buy-low and sell-high calls built from usage trends, efficiency, role, game script and schedule — with every piece of evidence shown." },
      { property: "og:title", content: "Prediction Engine — Lab" },
      { property: "og:description", content: "Advanced breakout, buy-low and sell-high forecasts with full evidence and write-ups." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ForecastPage,
});

function ForecastPage() {
  const lab = useLab(), intel = useLabIntel();
  return <ToolPage title="Prediction Engine" blurb="Breakouts, buy-lows and sell-highs from usage, trends, efficiency, role, game script and schedule — with the evidence for and against.">
    <StatsStamp />
    {lab.poolLoading || !lab.pool || intel.isLoading ? <Loading /> : <ForecastBoard players={lab.pool.players} intel={intel.data ?? null} />}
  </ToolPage>;
}
