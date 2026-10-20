import { StatsStamp } from "@/components/lab/stats-stamp";
import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";

import { useLab, useLabIntel } from "@/components/lab/lab-context";
import { BigStat, Card, Chip, Empty, GradeChip, Loading, PlayerLine, PosChips, ToolPage } from "@/components/lab/lab-ui";
import * as B from "@/lib/lab-boards";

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
  const { pool, intel, loading, rostered, league, roster, useMyTeam, scoring } = useBoard();
  const [side, setSide] = useState<"buy" | "sell">("buy");
  const [pos, setPos] = useState("ALL");
  const t = useMemo(() => (pool ? B.tradeTargets(pool.players, intel, scoring.teams) : { buy: [], sell: [] }), [pool, intel, scoring.teams]);
  if (loading) return <Loading />;
  const mineIds = new Set(roster.map((p) => p.id));
  const base = side === "buy" ? t.buy.filter((x) => !mineIds.has(x.player.id)) : useMyTeam && roster.length ? [...t.sell].sort((a, b) => Number(mineIds.has(b.player.id)) - Number(mineIds.has(a.player.id))) : t.sell;
  const list = base.filter((x) => pos === "ALL" || x.player.pos === pos);
  return (
    <ToolPage title="Buy / Sell" blurb={side === "buy"
      ? "Buy low: his role is growing or his volume says more points are coming. Fill-ins whose starter is coming back are never listed here."
      : "Relevant starters worth shopping: unsustainable scoring, a returning teammate, or a rank gap against last week’s ROS board."}
      chips={<><Chip active={side === "buy"} onClick={() => setSide("buy")}>Buy low</Chip><Chip active={side === "sell"} onClick={() => setSide("sell")}>Sell high</Chip><span className="mx-1 w-px shrink-0 bg-border" /><PosChips value={pos} onChange={setPos} options={["ALL", "RB", "WR", "TE"]} /></>}>
      <StatsStamp />
      {!list.length ? <Empty>No clear {side === "buy" ? "buy-low" : "sell-high"} spots right now.</Empty> : list.map((x) => (
        <Card key={x.player.id} className="!p-2.5">
          <PlayerLine p={x.player}
            sub={`${x.player.pos} · ${x.player.team}${x.rostered !== null ? ` · ${Math.round(x.rostered)}% rostered` : ""}${league && useMyTeam ? (mineIds.has(x.player.id) ? " · on your team" : rostered.has(x.player.id) ? " · rostered" : " · free agent") : ""}`}
            right={<span className="text-right"><GradeChip score={x.player.value} /><span className={`mt-0.5 block text-[9px] font-bold uppercase ${x.confidence === "High" ? "text-success" : x.confidence === "Medium" ? "text-warning" : "text-muted-foreground"}`}>{x.confidence} confidence</span></span>} />
          {side === "sell" && (x.marketGap ?? 0) >= 12 && <p className="text-xs font-bold text-warning">Sell — the market overrates him</p>}
          <div className="mt-1 grid grid-cols-4 gap-1.5">
            <BigStat label="Share" value={<span className="text-base">{B.dash(x.shareBefore)}→{B.dash(x.shareNow, "%")}</span>} tone={side === "buy" ? "good" : undefined} />
            <BigStat label="Pts last 3" value={<span className="text-base">{B.dash(x.recent)}</span>} />
            <BigStat label="Volume pts" value={<span className="text-base">{B.dash(x.expected)}</span>} />
            <BigStat label="Next 4 sched" value={<span className="text-base">{x.scheduleRank === null ? "—" : `#${x.scheduleRank}`}</span>} tone={x.scheduleRank !== null && x.scheduleRank <= 8 ? "good" : x.scheduleRank !== null && x.scheduleRank >= 25 ? "bad" : undefined} />
          </div>
          {side === "sell" && <p className="mt-2 text-[11px] text-muted-foreground">Last 5: {B.dash(x.recent5 ?? null)} pts · {B.dash(x.expected5 ?? null)} volume-supported · Trade gain index {B.dash(x.tradeValueGain ?? null)}</p>}
          <p className="mt-2 text-[12.5px] font-medium leading-snug">{x.why}</p>
          {x.reasons.length > 0 && <ul className="mt-1 space-y-0.5 text-[12px] text-muted-foreground">{x.reasons.map((r) => <li key={r}>• {r}</li>)}</ul>}
          <p className="mt-1.5 rounded-md bg-primary/10 px-2 py-1 text-[12px] font-semibold text-primary">{x.action}</p>
          <p className="mt-1 text-[10px] text-muted-foreground">Rest of season: {x.player.perWeek} pts/wk · Volume pts = what his targets and carries usually score.</p>
          <Link to="/lab/trade" search={side === "buy" ? { give: undefined, get: x.player.id } : { give: x.player.id, get: undefined }} className="mt-2 block text-[12px] font-semibold text-primary">Check a trade {side === "buy" ? "for" : "of"} {x.player.name} ›</Link>
        </Card>
      ))}
    </ToolPage>
  );
}
