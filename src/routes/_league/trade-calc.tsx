import { createFileRoute, useNavigate } from "@tanstack/react-router";

import { TradeCalculator } from "@/components/trade/calc-tab";

export const Route = createFileRoute("/_league/trade-calc")({
  head: () => ({
    meta: [
      { title: "Trade Calculator — BB Sports" },
      { name: "description", content: "Build and grade fantasy trades with league scoring, player value, roster fit and lineup impact." },
      { property: "og:title", content: "Trade Calculator — BB Sports" },
      { property: "og:description", content: "Build and grade trades with your league settings, rankings and lineup impact." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TradeCalcPage,
});

function TradeCalcPage() {
  const navigate = useNavigate();
  return <TradeCalculator onSent={() => void navigate({ to: "/trades" })} />;
}
