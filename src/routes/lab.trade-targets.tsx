import { StatsStamp } from "@/components/lab/stats-stamp";
import { createFileRoute } from "@tanstack/react-router";

import { useLab, useLabIntel } from "@/components/lab/lab-context";
import { Loading, ToolPage } from "@/components/lab/lab-ui";
import { ForecastBoard } from "@/components/forecast/forecast-board";

export const Route = createFileRoute("/lab/trade-targets")({
  head: () => ({
    meta: [
      { title: "Buy Low / Sell High — Lab | BB Sports" },
      { name: "description", content: "Ranked buy-low and sell-high candidates with usage evidence, teammate workload, quarterback fit and genuine starter value." },
      { property: "og:title", content: "Buy Low / Sell High — Lab" },
      { property: "og:description", content: "Context-aware trade targets backed by workload, quarterback changes and honest evidence coverage." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TradeTargetsPage,
});

function TradeTargetsPage() {
  const lab = useLab();
  const intel = useLabIntel();
  return (
    <ToolPage title="Buy / Sell" blurb="Buy low: his workload says more points are coming. Sell high: a real starter whose recent scoring outruns his role. Backups and handcuffs are never sells.">
      <StatsStamp />
      {lab.poolLoading || !lab.pool || intel.isLoading ? <Loading /> : <ForecastBoard players={lab.pool.players} intel={intel.data ?? null} calls={["buy_low", "sell_high"]} />}
    </ToolPage>
  );
}
