import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";

import { useLab, useLabIntel } from "@/components/lab/lab-context";
import { BigStat, Card, Chip, Empty, Loading, PlayerLine, PosChips, RankNum, ToolPage } from "@/components/lab/lab-ui";
import * as B from "@/lib/lab-boards";
import { isOut, type LabPlayer } from "@/lib/lab";

export const Route = createFileRoute("/lab/trade-targets")({
  head: () => ({
    meta: [
      { title: "Buy Low / Sell High — Lab | BB Sports" },
      { name: "description", content: "Players whose usage and points are out of sync, for trade targets." },
      { property: "og:title", content: "Buy Low / Sell High — Lab" },
      { property: "og:description", content: "Players whose usage and points are out of sync, for trade targets." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TradeTargetsPage,
});

/** Shared data gate for Lab boards. */
function useBoard() {
  const lab = useLab();
  const intel = useLabIntel();
  return { ...lab, intel: intel.data ?? null, loading: lab.poolLoading || !lab.pool || intel.isLoading };
}

function TradeTargetsPage() {
  const { pool, intel, loading, rostered, league, roster } = useBoard();
  const [side, setSide] = useState<"buy" | "sell">("buy");
  const t = useMemo(() => (pool ? B.tradeTargets(pool.players, intel) : { buy: [], sell: [] }), [pool, intel]);
  if (loading) return <Loading />;
  const mineIds = new Set(roster.map((p) => p.id));
  const list = (side === "buy" ? t.buy.filter((x) => !mineIds.has(x.player.id)) : t.sell).filter((x) => side === "sell" && league ? true : true);
  return (
    <ToolPage title="Buy / Sell" blurb="Buy-low: usage rising, points lagging. Sell-high: points running ahead of usage. The trade calculator is unchanged."
      chips={<><Chip active={side === "buy"} onClick={() => setSide("buy")}>Buy low</Chip><Chip active={side === "sell"} onClick={() => setSide("sell")}>Sell high</Chip></>}>
      {!list.length ? <Empty>Targets appear once there are four or more games of usage.</Empty> : list.map((x) => (
        <Card key={x.player.id} className="!p-2.5">
          <PlayerLine p={x.player} sub={`${x.player.pos} · ${x.player.team}${league ? (mineIds.has(x.player.id) ? " · on your team" : rostered.has(x.player.id) ? " · rostered" : " · free agent") : ""}`} right={<span className="font-display text-lg tabular-nums">{x.player.value}</span>} />
          <div className="mt-1 grid grid-cols-3 gap-1.5">
            <BigStat label="Share before" value={B.dash(x.shareBefore, "%")} />
            <BigStat label="Share now" value={B.dash(x.shareNow, "%")} tone={side === "buy" ? "good" : undefined} />
            <BigStat label="Pts last 3" value={B.dash(x.recent)} tone={side === "sell" ? "good" : undefined} />
          </div>
          <p className="mt-2 text-[12px]">{x.why}</p>
          <Link to="/lab/trade" search={{ give: undefined, get: x.player.id }} className="mt-2 block text-[12px] font-semibold text-primary">Check a trade for {x.player.name} ›</Link>
        </Card>
      ))}
    </ToolPage>
  );
}
